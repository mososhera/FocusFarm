// ============================================================
// chicken.js — Chicken Pen & Animation System
// ============================================================
//
// This file handles:
//   1. Building the fenced chicken pen on the map
//   2. The Chicken class — each chicken has its own animation loop
//   3. Click handler to add a new chicken/task
//
// ANIMATION CONCEPT:
//   Each chicken is a small "state machine". At any moment it's in
//   one of these states:
//     WALK_LEFT  → walking left, alternating walk-front/walk-back sprites
//     WALK_RIGHT → same images, but CSS flips them horizontally
//     STOP       → standing still: first chicken.png, then eye-close.png
//     LOAF       → resting a long time: loaf.png, then loaf-eye-open.png
//
//   After a random amount of time in each state, it transitions to another.
// ============================================================


// ============================================================
// SECTION 1: BUILD THE FENCE PEN
// ============================================================
//
// The fence path (following the reference image exactly):
//
//   [fence-to-left] adjacent to barn's bottom-left edge
//   6× [fence-middle-part] going LEFT
//   [fence-to-right] — top-left corner
//   12× [fence-up] going DOWN — left side
//   [fence-to-right] — bottom-left corner
//   21× [fence-middle-part] going RIGHT — bottom
//   [fence-up] — bottom-right corner
//   12× [fence-up] going UP — right side
//   [fence-to-right] — top-right corner
//   6× [fence-middle-part] going LEFT — back to barn's right edge
//
// The barn sits in the GAP in the top fence row.
// All pieces are individually placed with absolute coordinates so
// nothing overlaps and each piece is exactly adjacent to the next.
//
// ── Piece sizes at 2× display scale ─────────────────────────────────────────
//   fence-middle-part  native 16×27 → display 32×54
//   fence-to-left      native 12×27 → display 24×54   (post on right, rail left)
//   fence-to-right     native 12×27 → display 24×54   (post on left,  rail right)
//   fence-up           native  9×31 → display 18×62   (vertical post, no rail)
// ─────────────────────────────────────────────────────────────────────────────

// All components scaled to 60% of original size.
// Fence piece display sizes (native px × display scale × 0.6):
const F_MID_W  = 19;  // 16 × 2 × 0.6 ≈ 19px
const F_MID_H  = 32;  // 27 × 2 × 0.6 ≈ 32px
const F_END_W  = 14;  // 12 × 2 × 0.6 ≈ 14px
const F_END_H  = 32;  // 27 × 2 × 0.6 ≈ 32px
const F_UP_W   = 11;  //  9 × 2 × 0.6 ≈ 11px
const F_UP_H   = 37;  // 31 × 2 × 0.6 ≈ 37px

// ── Barn anchor ───────────────────────────────────────────────────────────────
// BARN_LEFT kept at 400 so the barn stays in the same map region.
// Width/height scaled to 60%: 264→158, 292→175.
// BARN_RIGHT  = BARN_LEFT + 158 = 558
// BARN_BOTTOM = barn CSS top(18) + height(175) - 50px overlap = 143
const BARN_LEFT   = 400;
const BARN_RIGHT  = 558;
const BARN_BOTTOM = 243;  // 143 + 100px downward shift

// ── Derived fence coordinates ─────────────────────────────────────────────────
const TOP_Y = BARN_BOTTOM;  // 143

// TL_X = BARN_LEFT - F_END_W - 6×F_MID_W - F_END_W = 400-14-114-14 = 258
const TL_X  = BARN_LEFT - F_END_W - 6 * F_MID_W - F_END_W;  // 258

const SIDE_TOP_Y = TOP_Y + F_END_H;  // 175

// ── Fence-up overlap (40%) ────────────────────────────────────────────────────
const F_UP_STEP    = Math.round(F_UP_H * 0.6);  // 22px — 40% overlap

// Fence height scaled to 60% of original (740px → 444px).
// ceil(444 / 22) = 21 pieces needed.
const NUM_SIDE_UPS  = 21;
const SIDE_BOTTOM_Y = SIDE_TOP_Y + NUM_SIDE_UPS * F_UP_STEP;  // 175 + 462 = 637

// TR_X = TL_X + F_END_W + 21×F_MID_W = 258+14+399 = 671
const NUM_BOTTOM_MIDS = 21;
const TR_X = TL_X + F_END_W + NUM_BOTTOM_MIDS * F_MID_W;   // 671

// ── Interior bounds (the clickable chicken area) ──────────────────────────────
const PEN_INTERIOR_X = TL_X + F_END_W;               // 272
const PEN_INTERIOR_Y = SIDE_TOP_Y;                   // 175
const PEN_INTERIOR_W = TR_X - PEN_INTERIOR_X;        // 399
const PEN_INTERIOR_H = SIDE_BOTTOM_Y - SIDE_TOP_Y;   // 462

// ── Helper: create one fence piece div ───────────────────────────────────────
//
// Each fence piece is an absolutely-positioned div with a background image.
// We pass the image name (without folder/extension), its x/y position on
// the map, and the display width/height.
//
// Why not use <img> tags? Because background-image + background-size lets us
// set exact display dimensions without affecting layout flow. Each piece is
// taken out of document flow (position:absolute) so pieces don't push each other.
//
function makePiece(container, imgName, x, y, w, h, zIndex = 'auto') {
  const div = document.createElement('div');
  div.style.cssText = `
    position: absolute;
    left:   ${x}px;
    top:    ${y}px;
    width:  ${w}px;
    height: ${h}px;
    background-image: url('assets/images/fence/${imgName}.png');
    background-size:  ${w}px ${h}px;
    background-repeat: no-repeat;
    image-rendering: pixelated;
    image-rendering: crisp-edges;
    z-index: ${zIndex};
  `;
  container.appendChild(div);
}

function buildFence() {
  const pen = document.getElementById('chicken-pen');
  pen.innerHTML = '';

  // ── TOP-LEFT ROW ─────────────────────────────────────────────────────────
  // fence-to-left  adjacent to barn's left edge (rail points LEFT into row)
  makePiece(pen, 'fence-to-left',
    BARN_LEFT - F_END_W, TOP_Y, F_END_W, F_END_H);

  // 6 × fence-middle going LEFT from the fence-to-left
  for (let i = 1; i <= 6; i++) {
    makePiece(pen, 'fence-middle-part',
      BARN_LEFT - F_END_W - i * F_MID_W, TOP_Y, F_MID_W, F_MID_H);
  }

  // fence-to-right — top-left CORNER (post faces inward/right)
  makePiece(pen, 'fence-to-right', TL_X, TOP_Y, F_END_W, F_END_H);

  // ── LEFT SIDE (going DOWN) ────────────────────────────────────────────────
  // 12 × fence-up stacked below the top-left corner.
  // Each piece uses F_UP_STEP (not F_UP_H) so consecutive posts overlap by
  // F_UP_OVERLAP pixels, preventing any gap from transparent image edges.
  for (let i = 0; i < NUM_SIDE_UPS; i++) {
    makePiece(pen, 'fence-up',
      TL_X, SIDE_TOP_Y + i * F_UP_STEP, F_UP_W, F_UP_H);
  }

  // fence-to-right — bottom-left CORNER
  makePiece(pen, 'fence-to-right', TL_X, SIDE_BOTTOM_Y, F_END_W, F_END_H);

  // ── BOTTOM ROW (going RIGHT) ──────────────────────────────────────────────
  // 21 × fence-middle starting just right of the bottom-left corner
  for (let i = 0; i < NUM_BOTTOM_MIDS; i++) {
    makePiece(pen, 'fence-middle-part',
      TL_X + F_END_W + i * F_MID_W, SIDE_BOTTOM_Y, F_MID_W, F_MID_H);
  }

  // fence-to-left — bottom-right CORNER (matches bottom-left corner style, front layer)
  makePiece(pen, 'fence-to-left', TR_X, SIDE_BOTTOM_Y, F_END_W, F_END_H, 5);

  // ── RIGHT SIDE (going UP) ─────────────────────────────────────────────────
  // Same logic as the left side — use F_UP_STEP to close gaps.
  for (let i = 0; i < NUM_SIDE_UPS; i++) {
    makePiece(pen, 'fence-up',
      TR_X, SIDE_TOP_Y + i * F_UP_STEP, F_UP_W, F_UP_H);
  }

  // fence-to-right — top-right CORNER
  makePiece(pen, 'fence-to-right', TR_X, TOP_Y, F_END_W, F_END_H);

  // ── TOP-RIGHT ROW (going LEFT, back to barn's right edge) ────────────────
  // Rightmost piece (flush against the top-right corner): fence-to-left
  makePiece(pen, 'fence-to-left', TR_X - F_END_W, TOP_Y, F_END_W, F_END_H);
  // Remaining 5 × fence-middle going left toward the barn
  for (let i = 1; i <= 5; i++) {
    makePiece(pen, 'fence-middle-part',
      TR_X - F_END_W - i * F_MID_W, TOP_Y, F_MID_W, F_MID_H);
  }

  // ── PEN INTERIOR (the clickable chicken area) ─────────────────────────────
  const interior = document.createElement('div');
  interior.id = 'pen-interior';
  interior.style.cssText = `
    position: absolute;
    left:   ${PEN_INTERIOR_X}px;
    top:    ${PEN_INTERIOR_Y}px;
    width:  ${PEN_INTERIOR_W}px;
    height: ${PEN_INTERIOR_H}px;
    cursor: pointer;
    z-index: 1;
  `;
  interior.title = 'Click to add a chicken task';
  interior.addEventListener('click', () => {
    if (window.hasDragged) return;
    openChickenModal();
  });
  pen.appendChild(interior);
}


// ============================================================
// SECTION 2: CHICKEN CLASS
// ============================================================

// Sprite image paths (relative to the HTML file)
const CHICKEN_SPRITES = {
  idle:          'assets/images/chicken/chicken.png',
  eyeClose:      'assets/images/chicken/chicken-eye-close.png',
  loaf:          'assets/images/chicken/chicken-loaf.png',
  loafEyeOpen:   'assets/images/chicken/chicken-loaf-eye-open.png',
  walkFront:     'assets/images/chicken/chicken-walk-front.png',
  walkBack:      'assets/images/chicken/chicken-walk-back.png',
};

// Random number between min and max (inclusive)
function rand(min, max) {
  return min + Math.random() * (max - min);
}

// Pick a random integer from an array of options
function randChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

class Chicken {
  constructor(id, x, y, taskText) {
    this.id       = id;         // unique identifier — used to remove the right chicken
    this.x        = x;
    this.y        = y;
    this.taskText = taskText;
    this.state    = 'idle';
    this.facing   = 'left';
    this.walkFrame = 0;
    this.speedX   = 0;
    this.speedY   = 0;

    this.bounds = {
      left:   0,
      right:  PEN_INTERIOR_W - 46,
      top:    0,
      bottom: PEN_INTERIOR_H - 46,
    };

    this.el = this.createElement();
    this.scheduleNextState();
  }

  createElement() {
    const div = document.createElement('div');
    div.className = 'chicken';
    div.style.left = this.x + 'px';
    div.style.top  = this.y + 'px';

    const img = document.createElement('img');
    img.src = CHICKEN_SPRITES.idle;
    img.alt = 'Chicken';
    img.draggable = false;
    div.appendChild(img);

    const label = document.createElement('div');
    label.className = 'chicken-label';
    label.textContent = this.taskText;
    div.appendChild(label);

    //
    // Click the chicken itself → open a "sell" modal for that specific chicken.
    // e.stopPropagation() prevents the click from also triggering the pen-interior
    // click handler (which would open the "add chicken" modal instead).
    //
    div.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.hasDragged) return;
      openSellModal(this);
    });

    document.getElementById('pen-interior').appendChild(div);
    return div;
  }

  // Update the sprite image
  setSprite(spriteName) {
    this.el.querySelector('img').src = CHICKEN_SPRITES[spriteName];
  }

  // Move to the next animation state after a random delay
  scheduleNextState() {
    const nextState = this.chooseNextState();
    const delay     = this.delayForState(nextState); // milliseconds

    //
    // setTimeout(fn, ms) runs fn after ms milliseconds.
    // We store the timer ID so we could cancel it later if needed.
    //
    this.timer = setTimeout(() => {
      this.enterState(nextState);
    }, delay);
  }

  // Decide which state comes next (with weighted randomness)
  chooseNextState() {
    if (this.state === 'walk-left' || this.state === 'walk-right') {
      // After walking, always stop
      return 'stop';
    }
    if (this.state === 'stop') {
      // After stopping: 60% chance to walk, 40% chance to loaf
      const roll = Math.random();
      if (roll < 0.30) return 'walk-left';
      if (roll < 0.60) return 'walk-right';
      return 'loaf';
    }
    if (this.state === 'loaf') {
      // After loafing: walk in a random direction
      return Math.random() < 0.5 ? 'walk-left' : 'walk-right';
    }
    // Initial idle state → start walking
    return Math.random() < 0.5 ? 'walk-left' : 'walk-right';
  }

  // How long to stay in each state (in milliseconds)
  delayForState(state) {
    switch (state) {
      case 'walk-left':
      case 'walk-right': return rand(2000, 6000);  // walk for 2–6 seconds
      case 'stop':       return rand(1500, 4000);  // stop for 1.5–4 seconds
      case 'loaf':       return rand(4000, 10000); // loaf for 4–10 seconds
      default:           return rand(500, 1500);
    }
  }

  // Enter a new animation state
  enterState(newState) {
    this.state = newState;

    // Clear any existing walk animation interval
    if (this.walkInterval) {
      clearInterval(this.walkInterval);
      this.walkInterval = null;
    }

    if (newState === 'walk-left') {
      this.facing = 'left';
      this.speedX = -rand(20, 45) / 10; // negative = moving left, ~2–4.5 px per tick
      this.speedY = rand(-30, 30) / 10; // -3 to +3 px per tick (diagonal or straight)
      this.el.classList.remove('facing-right');
      this.startWalkAnimation();

    } else if (newState === 'walk-right') {
      this.facing = 'right';
      this.speedX = rand(20, 45) / 10;  // positive = moving right
      this.speedY = rand(-30, 30) / 10;
      this.el.classList.add('facing-right');
      this.startWalkAnimation();

    } else if (newState === 'stop') {
      this.speedX = 0;
      this.setSprite('idle');
      // After a short pause, close eyes
      setTimeout(() => {
        if (this.state === 'stop') this.setSprite('eyeClose');
      }, 800);

    } else if (newState === 'loaf') {
      this.speedX = 0;
      this.setSprite('loaf');
      // After a bit, switch to "loaf eye open" (resting deeply)
      setTimeout(() => {
        if (this.state === 'loaf') this.setSprite('loafEyeOpen');
      }, 3000);
    }

    this.scheduleNextState();
  }

  // Walk animation: alternates between walk-front and walk-back every 200ms
  // AND moves the chicken's position each tick
  startWalkAnimation() {
    this.setSprite('walkFront');
    this.walkFrame = 0;

    //
    // setInterval(fn, ms) repeatedly calls fn every ms milliseconds.
    // Unlike setTimeout which runs once, setInterval keeps running until cleared.
    //
    this.walkInterval = setInterval(() => {
      if (this.state !== 'walk-left' && this.state !== 'walk-right') return;

      // Alternate sprite frame
      this.walkFrame = 1 - this.walkFrame; // toggles 0 → 1 → 0 → 1...
      this.setSprite(this.walkFrame === 0 ? 'walkFront' : 'walkBack');

      // Move the chicken in both axes
      this.x += this.speedX;
      this.y += this.speedY;

      // Bounce off left / right walls → flip horizontal direction
      if (this.x <= this.bounds.left) {
        this.x = this.bounds.left;
        this.enterState('walk-right');
        return;
      }
      if (this.x >= this.bounds.right) {
        this.x = this.bounds.right;
        this.enterState('walk-left');
        return;
      }

      // Bounce off top / bottom walls → reverse vertical speed only,
      // keeping the same horizontal state so the sprite flip doesn't change.
      if (this.y <= this.bounds.top) {
        this.y = this.bounds.top;
        this.speedY = Math.abs(this.speedY); // ensure we move downward
      }
      if (this.y >= this.bounds.bottom) {
        this.y = this.bounds.bottom;
        this.speedY = -Math.abs(this.speedY); // ensure we move upward
      }

      this.el.style.left = this.x + 'px';
      this.el.style.top  = this.y + 'px';

    }, 200); // Update every 200ms = 5 fps for the walk cycle
  }
}


// ============================================================
// SECTION 3: CHICKEN DATA & MODAL
// ============================================================

// Load saved chickens from localStorage
let chickenData = JSON.parse(localStorage.getItem('chickens') || '[]');

function saveChickens() {
  // We only save the data (x, y, taskText), not the actual DOM elements or timers.
  // DOM elements are rebuilt on page load; timers can't be serialised anyway.
  localStorage.setItem('chickens', JSON.stringify(chickenData));
}

function openChickenModal() {
  UI.show({
    title: '🐔 Add a Task',
    body: `
      <p style="color:#c8a87a; font-size:10px; font-family:sans-serif; line-height:1.6; margin-bottom:12px;">
        Each chicken represents one task.<br>They'll roam the pen while you work!
      </p>

      <label class="modal-label">What's the task?</label>
      <input
        type="text"
        id="chicken-task-input"
        class="modal-input"
        placeholder="e.g. Reply to emails..."
        maxlength="60"
      >

      <div class="modal-actions">
        <button class="btn-confirm" id="chicken-add-btn">Add Chicken</button>
        <button class="btn-cancel"  id="chicken-cancel-btn">Cancel</button>
      </div>
    `,
    onOpen() {
      document.getElementById('chicken-add-btn').addEventListener('click', addChicken);
      document.getElementById('chicken-task-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') addChicken();
      });
      document.getElementById('chicken-cancel-btn').addEventListener('click', UI.hide);
    }
  });
}

function addChicken() {
  const input = document.getElementById('chicken-task-input');
  const text  = input.value.trim();
  if (!text) return;

  // Place the new chicken at a random position inside the pen
  const x = Math.floor(rand(10, PEN_INTERIOR_W - 56));
  const y = Math.floor(rand(10, PEN_INTERIOR_H - 56));

  // Save the data
  const id   = Date.now(); // unique ID for this chicken
  const data = { id, x, y, taskText: text };
  chickenData.push(data);
  saveChickens();

  // Spawn the chicken on the map
  new Chicken(id, x, y, text);

  UI.hide();
}

// Restore chickens from localStorage when the page loads
function restoreChickens() {
  chickenData.forEach(data => {
    new Chicken(data.id, data.x, data.y, data.taskText);
  });
}


// ============================================================
// SECTION 3b: SELL CHICKEN
// ============================================================

// --- Open a modal for the clicked chicken ---
function openSellModal(chicken) {
  UI.show({
    title: '🐔 Task Chicken',
    body: `
      <p style="font-family:sans-serif; color:#f5e6d0; font-size:13px; line-height:1.6; margin-bottom:16px;">
        <strong>${chicken.taskText}</strong>
      </p>
      <p style="font-family:sans-serif; color:#c8a87a; font-size:12px; line-height:1.6; margin-bottom:4px;">
        Sell this chicken to mark the task as done and remove it from the pen.
      </p>
      <div class="modal-actions">
        <button class="btn-confirm" id="sell-confirm-btn">Sell Chicken 💰</button>
        <button class="btn-cancel"  id="sell-cancel-btn">Keep Working</button>
      </div>
    `,
    onOpen() {
      document.getElementById('sell-confirm-btn').addEventListener('click', () => {
        sellChicken(chicken);
        UI.hide();
      });
      document.getElementById('sell-cancel-btn').addEventListener('click', UI.hide);
    }
  });
}

// --- Remove a chicken from the pen ---
function sellChicken(chicken) {
  // 1. Stop all timers
  clearTimeout(chicken.timer);
  clearInterval(chicken.walkInterval);

  // 2. Get the chicken's screen position BEFORE removing the element,
  //    so we can launch the dollar animation from the right spot.
  //    The chicken div is inside #pen-interior which is inside #chicken-pen
  //    which is at (0,0) inside #farm-map.
  //    Pen interior offset: (PEN_INTERIOR_X, PEN_INTERIOR_Y) in farm-map coords.
  const animX = PEN_INTERIOR_X + chicken.x + 23; // horizontal centre of 46px sprite
  const animY = PEN_INTERIOR_Y + chicken.y;       // top of the chicken

  // 3. Remove the DOM element
  chicken.el.remove();

  // 4. Remove from the data array and save
  chickenData = chickenData.filter(d => d.id !== chicken.id);
  saveChickens();

  // 5. Play the dollar animation at the chicken's map position
  showDollarAnimation(animX, animY);
}

// --- Floating dollar sign animation ---
//
// We create a div directly on #farm-map so it moves with the map during panning.
// A CSS animation (defined in style.css) makes it float upward and fade out.
//
function showDollarAnimation(mapX, mapY) {
  const farmMap = document.getElementById('farm-map');

  const el = document.createElement('div');
  el.className = 'dollar-float';
  el.textContent = '$';
  el.style.left = mapX + 'px';
  el.style.top  = mapY + 'px';

  farmMap.appendChild(el);

  // Remove the element once the CSS animation completes (1.2 seconds)
  el.addEventListener('animationend', () => el.remove());
}

// BACKLOG: money bar — a UI strip showing accumulated "coins" earned from sold
// chickens. Clicking it would open an upgrades/rewards panel. Each sold chicken
// adds +1 coin. Coins could unlock cosmetic upgrades (new chicken skins, map
// decorations, seasonal events). Tracked in localStorage('coins').


// ============================================================
// SECTION 4: INITIALISE
// ============================================================

// Build the fence, then restore any saved chickens
buildFence();
restoreChickens();
