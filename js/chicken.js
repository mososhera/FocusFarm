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

// How far the first/last fence-up tile tucks behind the corner cap (40% of post height).
const CORNER_UP_OVERLAP = Math.round(F_UP_H * 0.4);  // 15px

// ── Bottom corner sprite: fence-up-to-right (native 12×30 at 2× × 0.6) ──────
const F_UTR_W = Math.round(12 * 2 * 0.6);  // 14px — matches F_END_W; layout unchanged
const F_UTR_H = Math.round(30 * 2 * 0.6);  // 36px — slightly taller than top corners

// y of the bottom corner tops. Fence-up tile count is derived dynamically inside
// renderFence so that adjusting SIDE_BOTTOM_Y automatically re-distributes the posts.
// PEN_INTERIOR_H = SIDE_BOTTOM_Y − SIDE_TOP_Y = 697 − 275 = 422px
const SIDE_BOTTOM_Y = 697;

// TR_X = TL_X + F_END_W + 21×F_MID_W = 258+14+399 = 671
const NUM_BOTTOM_MIDS = 21;
const TR_X = TL_X + F_END_W + NUM_BOTTOM_MIDS * F_MID_W;   // 671

// ── Interior bounds (the clickable chicken area) ──────────────────────────────
const PEN_INTERIOR_X = TL_X + F_END_W;               // 272
const PEN_INTERIOR_Y = SIDE_TOP_Y;                   // 275
const PEN_INTERIOR_W = TR_X - PEN_INTERIOR_X;        // 399
const PEN_INTERIOR_H = SIDE_BOTTOM_Y - SIDE_TOP_Y;   // 475

// ── Barn door spawn zone (pen-interior coordinates) ───────────────────────
// Native barn image (704px wide) displayed at 158px. Door spans x≈198–469 native.
// Scale = 158/704. Door in map coords: x≈444–505. Minus PEN_INTERIOR_X(272) = 172–233.
// Door bottom in map y ≈ 287. Minus PEN_INTERIOR_Y(275) = 12.
const DOOR_SPAWN_X_MIN = 172;
const DOOR_SPAWN_X_MAX = 233;
const DOOR_SPAWN_Y     = 12;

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
function makePiece(container, imgName, x, y, w, h, zIndex = 'auto', transform = '') {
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
    ${transform ? `transform: ${transform};` : ''}
  `;
  container.appendChild(div);
}

// ── renderFence ───────────────────────────────────────────────────────────────
//
// Draws a complete fenced enclosure. Reusable for multiple pens on the map.
//
// Parameters:
//   container — parent DOM element
//   x, y      — top-left corner of the enclosure in map coordinates
//   numMids   — number of fence-middle-part tiles per horizontal row
//   bottomY   — y of the top of the bottom corner sprites (= SIDE_BOTTOM_Y)
//               The fence-up tile count is derived automatically from the
//               available space so that changing bottomY adjusts the sides.
//   opts      — optional:
//     opts.barnGap = { left, right }  — x range where the top row opens for a barn
//
// Layout:
//   TOP ROW:    fence-to-right | numMids × fence-middle-part | fence-to-left
//   LEFT SIDE:  fence-up × N, left-edge-aligned to top-left corner, depth-sorted
//   RIGHT SIDE: fence-up × N, right-edge-aligned to top-right corner, depth-sorted
//   BOTTOM ROW: fence-up-to-right | numMids × fence-middle-part | fence-up-to-right (flipped)
//
function renderFence(container, x, y, numMids, bottomY, opts = {}) {
  const cornerOverlap = CORNER_UP_OVERLAP;
  const rightCornerX  = x + F_END_W + numMids * F_MID_W;

  // ── Compute fence-up tile count & step dynamically ─────────────────────────
  //
  // Available span = from (first post top) to (last post bottom):
  //   first post top  = top-corner bottom − cornerOverlap  (tucks under top cap)
  //   last post bottom = bottomY + cornerOverlap            (tucks into bottom cap)
  //
  const sideTopY  = y + F_END_H - cornerOverlap;
  const availSpan = (bottomY + cornerOverlap) - sideTopY;  // total px fence-up must cover

  // Start from 50% overlap, round tile count up, then solve step exactly so
  // the posts fill availSpan with no gap. Step stays within 40–60% of F_UP_H.
  const baseStep   = Math.round(F_UP_H * 0.5);
  const numSideUps = Math.max(2, Math.ceil((availSpan - F_UP_H) / baseStep) + 1);
  const step       = (availSpan - F_UP_H) / (numSideUps - 1);  // adjusted step (≈ 19px)

  // ── TOP ROW — z-index 0 so fence-up tiles always render in front ──────────
  makePiece(container, 'fence-to-right', x, y, F_END_W, F_END_H, 0);

  for (let i = 0; i < numMids; i++) {
    const tileX = x + F_END_W + i * F_MID_W;
    if (opts.barnGap &&
        tileX >= opts.barnGap.left - F_END_W &&
        tileX <  opts.barnGap.right) continue;
    makePiece(container, 'fence-middle-part', tileX, y, F_MID_W, F_MID_H);
  }
  if (opts.barnGap) {
    // Left end-cap: fence-to-left flush against the barn's left wall
    makePiece(container, 'fence-to-left',
      opts.barnGap.left - F_END_W, y, F_END_W, F_END_H, 0);

    // Right end-cap: fence-to-right flush against the first middle tile after the barn.
    // firstRightTileX = x + F_END_W + ceil((barnGap.right − (x + F_END_W)) / F_MID_W) * F_MID_W
    const firstRightTileX = x + F_END_W +
      Math.ceil((opts.barnGap.right - (x + F_END_W)) / F_MID_W) * F_MID_W;
    makePiece(container, 'fence-to-right',
      firstRightTileX - F_END_W, y, F_END_W, F_END_H, 0);
  }
  makePiece(container, 'fence-to-left', rightCornerX, y, F_END_W, F_END_H, 0);

  // ── LEFT SIDE — left edge at x; z-index ascending (lower tiles in front) ──
  for (let i = 0; i < numSideUps; i++) {
    makePiece(container, 'fence-up',
      x, Math.round(sideTopY + i * step), F_UP_W, F_UP_H, i + 1);
  }

  // ── RIGHT SIDE — right edge flush with right corner's right edge ──────────
  const rightPostX = rightCornerX + F_END_W - F_UP_W;
  for (let i = 0; i < numSideUps; i++) {
    makePiece(container, 'fence-up',
      rightPostX, Math.round(sideTopY + i * step), F_UP_W, F_UP_H, i + 1);
  }

  // ── BOTTOM ROW — fence-up-to-right replaces old flat corner sprites ────────
  //   Left:  fence-up-to-right  (left edge at x, matching left-side posts)
  //   Right: fence-up-to-right flipped with scaleX(-1)  (right edge at rightCornerX + F_UTR_W)
  //   F_UTR_W == F_END_W so middle tile positions are identical to the top row.
  makePiece(container, 'fence-up-to-right', x, bottomY - 4, F_UTR_W, F_UTR_H, numSideUps + 1);

  for (let i = 0; i < numMids; i++) {
    const tileX = x + F_UTR_W + i * F_MID_W;
    makePiece(container, 'fence-middle-part', tileX, bottomY, F_MID_W, F_MID_H);
  }

  // Flipped right corner: scaleX(-1) mirrors around its own centre, keeping
  // the bounding box at rightCornerX so the right edge stays at rightCornerX + F_UTR_W.
  makePiece(container, 'fence-up-to-right',
    rightCornerX, bottomY - 4, F_UTR_W, F_UTR_H, numSideUps + 1, 'scaleX(-1)');
}

function buildFence() {
  const pen = document.getElementById('chicken-pen');
  pen.innerHTML = '';

  renderFence(pen, TL_X, TOP_Y, NUM_BOTTOM_MIDS, SIDE_BOTTOM_Y, {
    barnGap: { left: BARN_LEFT, right: BARN_RIGHT },
  });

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

function getSprites(type) {
  const grey = type === 'grey';
  const base = grey
    ? 'assets/images/chicken/chicken-grey/chicken-grey'
    : 'assets/images/chicken/chicken-default/chicken';
  return {
    idle:        `${base}.png`,
    eyeClose:    `${base}-eye-close.png`,
    loaf:        `${base}-loaf.png`,
    loafEyeOpen: `${base}-loaf-eye-open.png`,
    walkFront:   `${base}-walk-front.png`,
    walkBack:    `${base}-walk-back.png`,
    egg:  grey ? 'assets/images/chicken/chicken-grey/grey-egg.png' : 'assets/images/chicken/chicken-default/egg.png',
  };
}

function getDragFrames(type) {
  const prefix = type === 'grey'
    ? 'assets/images/chicken/chicken-grey/chicken-grey'
    : 'assets/images/chicken/chicken-default/chicken';
  const useD1 = Math.random() < (type === 'grey' ? 0.2 : 0.5);
  return useD1
    ? [`${prefix}-D1-01.png`, `${prefix}-D1-02.png`, `${prefix}-D1-03.png`]
    : [`${prefix}-D2-01.png`, `${prefix}-D2-02.png`, `${prefix}-D2-01.png`, `${prefix}-D2-03.png`];
}

// Play a chicken sound effect once (silently ignores autoplay policy blocks)
function _playChickenSound(src) {
  const a = new Audio(src);
  a.play().catch(() => {});
}

// Random number between min and max (inclusive)
function rand(min, max) {
  return min + Math.random() * (max - min);
}

// Pick a random integer from an array of options
function randChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Global registry of all live Chicken instances for collision avoidance
const allChickens = [];
const CHICKEN_SEP = 46; // minimum center-to-center separation (px)

class Chicken {
  constructor(id, x, y, taskText, note = '', type = 'white') {
    this.id       = id;         // unique identifier — used to remove the right chicken
    this.x        = x;
    this.y        = y;
    this.taskText = taskText;
    this.note     = note;
    this.type     = type;
    this.sprites  = getSprites(type);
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
    allChickens.push(this);
    this.scheduleNextState();
  }

  createElement() {
    const div = document.createElement('div');
    div.className = 'chicken';
    div.style.left = this.x + 'px';
    div.style.top  = this.y + 'px';

    const img = document.createElement('img');
    img.src = this.sprites.idle;
    img.alt = 'Chicken';
    img.draggable = false;
    div.appendChild(img);

    const label = document.createElement('div');
    label.className = 'chicken-label';
    label.textContent = this.taskText;
    div.appendChild(label);

    // ── Long-press to drag, short-press to open sell modal ───────────────────
    //
    // After LONG_PRESS_MS milliseconds held down, drag mode activates:
    //   - cursor becomes a grabbing hand
    //   - the chicken's walk animation pauses
    //   - mousemove repositions the chicken within the pen
    // On mouseup:
    //   - if dragging: drop, save new position, resume animation
    //   - if short press: open the sell modal (same as before)
    //
    const LONG_PRESS_MS  = 300;
    const DRAG_FPS       = 12;
    let pressTimer       = null;
    let dragAnimInterval = null;
    let isDragging       = false;
    let dragOffX         = 0;  // grab point inside the chicken element (screen px)
    let dragOffY         = 0;

    const onMove = (e) => {
      if (!isDragging) return;

      // Convert screen coords → pen-interior coords.
      // pan and effectiveScale() come from app.js (loaded after this file,
      // but these handlers only fire at interaction time, when app.js is ready).
      const scale = effectiveScale();
      const mapX  = (e.clientX       - pan.offsetX) / scale;
      const mapY  = (e.clientY - HEADER_H - pan.offsetY) / scale;

      let newX = mapX - PEN_INTERIOR_X - dragOffX / scale;
      let newY = mapY - PEN_INTERIOR_Y - dragOffY / scale;

      // Clamp to pen bounds
      newX = Math.max(this.bounds.left,  Math.min(this.bounds.right,  newX));
      newY = Math.max(this.bounds.top,   Math.min(this.bounds.bottom, newY));

      this.x = newX;
      this.y = newY;
      div.style.left = newX + 'px';
      div.style.top  = newY + 'px';
    };

    const onUp = () => {
      clearTimeout(pressTimer);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup',   onUp);

      if (isDragging) {
        isDragging = false;
        div.style.cursor  = '';
        div.style.zIndex  = '';
        div.style.width   = '';  // restore CSS 46px
        div.style.height  = '';
        // Stop drag animation
        clearInterval(dragAnimInterval);
        dragAnimInterval = null;
        // Persist the new position
        const entry = chickenData.find(d => d.id === this.id);
        if (entry) { entry.x = this.x; entry.y = this.y; saveChickens(); }
        // Resume animation from a stopped state
        this.enterState('stop');
      } else {
        // Short press → sell modal
        if (!window.hasDragged) openSellModal(this);
      }
    };

    // Prevent clicks on the chicken from bubbling to pen-interior (which would
    // open the "add chicken" modal). The sell/drag logic runs via mousedown/mouseup.
    div.addEventListener('click', (e) => e.stopPropagation());

    div.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation(); // don't trigger pen-interior's "add chicken" handler

      isDragging = false;

      // Record where inside the chicken div we clicked (for accurate dragging)
      const rect = div.getBoundingClientRect();
      dragOffX = e.clientX - rect.left;
      dragOffY = e.clientY - rect.top;

      pressTimer = setTimeout(() => {
        isDragging = true;
        this.state = 'dragging'; // prevents stop/loaf anonymous timeouts from overriding the drag sprite
        div.style.cursor = 'grabbing';
        div.style.zIndex  = '30';  // float above other chickens (normally z-index:20)
        div.style.width   = '55px'; // 46px × 1.2
        div.style.height  = '55px';
        // Pause walk so it doesn't fight the drag position updates
        clearInterval(this.walkInterval);
        clearTimeout(this.timer);
        this.walkInterval = null;
        this.timer = null;

        // Pick drag animation sequence by probability:
        //   50% → D1 sequence (3 frames)
        //   50% → D2 sequence (4 frames, D2-01 repeated as bridge)
        const frames = getDragFrames(this.type);
        _playChickenSound(frames.length === 3
          ? 'assets/sound effect/Chicken-D1.mp3'
          : 'assets/sound effect/Chicken.mp3');
        const fps    = frames.length === 3 ? DRAG_FPS : 2;
        let frameIdx = 0;
        const imgEl  = div.querySelector('img');

        imgEl.src = frames[0];
        dragAnimInterval = setInterval(() => {
          frameIdx = (frameIdx + 1) % frames.length;
          imgEl.src = frames[frameIdx];
        }, Math.round(1000 / fps));

        document.addEventListener('mousemove', onMove);
      }, LONG_PRESS_MS);

      document.addEventListener('mouseup', onUp);
    });

    document.getElementById('pen-interior').appendChild(div);
    return div;
  }

  // Update the sprite image
  setSprite(spriteName) {
    this.el.querySelector('img').src = this.sprites[spriteName];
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
      // After stopping: grey chicken loafs 50% more often (60% loaf vs 40% default)
      const roll = Math.random();
      if (this.type === 'grey') {
        if (roll < 0.20) return 'walk-left';
        if (roll < 0.40) return 'walk-right';
        return 'loaf';
      }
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
  // delayForState(X) = how long the *current* state lasts before transitioning to X
  delayForState(state) {
    if (this.type === 'grey') {
      switch (state) {
        case 'walk-left':
        case 'walk-right':
          // Coming from loaf: stay loafed for full 3-phase sequence (22–72s)
          // Coming from anywhere else: normal walk lead-up (2–6s)
          return this.state === 'loaf' ? rand(22000, 72000) : rand(2000, 6000);
        case 'stop': return rand(600, 1500);   // walk is short, 0.6–1.5s
        case 'loaf': return rand(600, 1500);   // stop briefly before loafing
        default:     return rand(500, 1500);
      }
    }
    switch (state) {
      case 'walk-left':
      case 'walk-right': return rand(2000, 6000);
      case 'stop':       return rand(1500, 4000);
      case 'loaf':       return rand(4000, 10000);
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
      if (this.type === 'grey') {
        // Phase 1: loaf (eye closed) for 4–8 seconds
        this.setSprite('loaf');
        const phase1 = rand(15000, 60000);
        const phase2 = rand(4000, 8000);
        const flickerMs = rand(3000, 4000);
        setTimeout(() => {
          if (this.state !== 'loaf') return;
          // Phase 2: loaf-eye-open for 15–60 seconds
          this.setSprite('loafEyeOpen');
          setTimeout(() => {
            if (this.state !== 'loaf') return;
            // Phase 3: flicker loaf ↔ loaf-eye-open at 3fps for 3–4 seconds
            let flickerFrame = 0;
            const flickerFrames = ['loaf', 'loafEyeOpen', 'loaf'];
            const flickerInterval = setInterval(() => {
              if (this.state !== 'loaf') { clearInterval(flickerInterval); return; }
              flickerFrame = (flickerFrame + 1) % flickerFrames.length;
              this.setSprite(flickerFrames[flickerFrame]);
            }, 333);
            setTimeout(() => clearInterval(flickerInterval), flickerMs);
          }, phase2);
        }, phase1);
      } else {
        // White chicken: sit, then open eyes after 3s
        this.setSprite('loaf');
        setTimeout(() => {
          if (this.state === 'loaf') this.setSprite('loafEyeOpen');
        }, 3000);
      }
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

      // Separation: never overlap another chicken
      for (const other of allChickens) {
        if (other === this) continue;
        const dx   = (this.x + 23) - (other.x + 23);
        const dy   = (this.y + 23) - (other.y + 23);
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < CHICKEN_SEP && dist > 0) {
          // Undo the move and deflect away
          this.x -= this.speedX;
          this.y -= this.speedY;
          if (Math.abs(dx) >= Math.abs(dy)) {
            this.speedX = dx >= 0 ? Math.abs(this.speedX) : -Math.abs(this.speedX);
          } else {
            this.speedY = dy >= 0 ? Math.abs(this.speedY) : -Math.abs(this.speedY);
          }
          break;
        }
      }

      this.el.style.left = this.x + 'px';
      this.el.style.top  = this.y + 'px';

    }, this.type === 'grey' ? 333 : 200); // grey: 3fps, white: 5fps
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
  const greyOwned = !!localStorage.getItem('owned_grey-chicken');
  const greyOption = greyOwned ? `
    <button class="chicken-type-btn" data-type="grey">
      <img src="assets/images/chicken/chicken-grey/chicken-grey.png" draggable="false">
      <span>Grey Chicken</span>
    </button>
  ` : '';

  UI.show({
    title: '🐔 What\'s on your mind?',
    body: `
      <p style="color:#c8a87a; font-size:12px; font-family:sans-serif; line-height:1.8; margin-bottom:0;">
        Your chickens will roam the field while you focus.
      </p>

      <label class="modal-label">Choose chicken type:</label>
      <div class="chicken-type-options">
        <button class="chicken-type-btn selected" data-type="white">
          <img src="assets/images/chicken/chicken-default/chicken.png" draggable="false">
          <span>White Chicken</span>
        </button>
        ${greyOption}
      </div>

      <label class="modal-label">What can wait until later?</label>
      <input
        type="text"
        id="chicken-task-input"
        class="modal-input"
        placeholder="e.g. Book that restaurant, text mum back, check the scores..."
        maxlength="60"
      >

      <label class="modal-label">Any notes? <span style="color:#7a6050; font-size:6px;">(optional)</span></label>
      <textarea
        id="chicken-note-input"
        class="modal-input modal-textarea"
        placeholder="Extra details, context, or whatever's in your head..."
        maxlength="300"
      ></textarea>

      <div class="modal-actions">
        <button class="btn-confirm" id="chicken-add-btn">Let The Chicken Out</button>
        <button class="btn-cancel"  id="chicken-cancel-btn">Never Mind</button>
      </div>
    `,
    onOpen() {
      // Auto-focus so the user can type immediately
      document.getElementById('chicken-task-input').focus();

      document.querySelectorAll('.chicken-type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.chicken-type-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });

      // Inject the ? help button into the modal box corner
      const modalBox = document.getElementById('modal-box');
      const helpBtn  = document.createElement('button');
      helpBtn.className = 'modal-help-btn';
      helpBtn.setAttribute('aria-label', 'What are chickens?');
      helpBtn.textContent = '?';
      const tooltip = document.createElement('div');
      tooltip.className = 'modal-tooltip';
      tooltip.textContent = 'Chickens represent the thoughts that pull you away from focus — the random to-dos, daydreams, and "oh I should..." moments. Field them here so your brain can let go and you can come back to them later.';
      helpBtn.appendChild(tooltip);
      modalBox.appendChild(helpBtn);

      document.getElementById('chicken-add-btn').addEventListener('click', addChicken);
      document.getElementById('chicken-task-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter')  addChicken();
        if (e.key === 'Escape') UI.hide();
      });
      document.getElementById('chicken-cancel-btn').addEventListener('click', UI.hide);
    }
  });
}

function addChicken() {
  const input = document.getElementById('chicken-task-input');
  const text  = input.value.trim();
  if (!text) return;

  const note = document.getElementById('chicken-note-input').value.trim();
  const type = document.querySelector('.chicken-type-btn.selected')?.dataset.type || 'white';

  // Spawn at the barn door — try up to 20 times to find a non-overlapping spot
  let x, y, attempts = 0;
  do {
    x = Math.floor(rand(DOOR_SPAWN_X_MIN, DOOR_SPAWN_X_MAX));
    y = Math.floor(rand(DOOR_SPAWN_Y, DOOR_SPAWN_Y + 10));
    attempts++;
  } while (attempts < 20 && allChickens.some(c => {
    const dx = (c.x + 23) - (x + 23);
    const dy = (c.y + 23) - (y + 23);
    return Math.sqrt(dx * dx + dy * dy) < CHICKEN_SEP;
  }));

  // Save the data
  const id   = Date.now(); // unique ID for this chicken
  const data = { id, x, y, taskText: text, note, type };
  chickenData.push(data);
  saveChickens();

  // Spawn the chicken on the map
  new Chicken(id, x, y, text, note, type);
  _playChickenSound('assets/sound effect/Chicken.mp3');

  // Brief confirmation flash before closing
  const body = document.getElementById('modal-body');
  body.innerHTML = '<div class="pen-confirm">🐔 Off to the field!</div>';
  setTimeout(UI.hide, 1000);
}

// Restore chickens from localStorage when the page loads
function restoreChickens() {
  chickenData.forEach(data => {
    new Chicken(data.id, data.x, data.y, data.taskText, data.note || '', data.type || 'white');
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
      <p style="font-family:sans-serif; color:#f5e6d0; font-size:18px; line-height:1.6; margin-bottom:16px;">
        <strong>${chicken.taskText}</strong>
      </p>
      ${chicken.note ? `
      <div style="background:#1a0e08; border:2px solid #5a3020; padding:10px 14px; margin-bottom:16px; font-family:sans-serif; color:#c8a87a; font-size:13px; line-height:1.7; white-space:pre-wrap;">${chicken.note}</div>
      ` : ''}
      <div class="modal-actions">
        <button class="btn-confirm" id="sell-confirm-btn">Send back to barn</button>
        <button class="btn-cancel"  id="sell-cancel-btn">Maybe later</button>
      </div>
    `,
    onOpen() {
      // ? tooltip in top-right corner
      const modalBox = document.getElementById('modal-box');
      const helpBtn  = document.createElement('button');
      helpBtn.className = 'modal-help-btn';
      helpBtn.setAttribute('aria-label', 'What does this do?');
      helpBtn.textContent = '?';
      const tooltip = document.createElement('div');
      tooltip.className = 'modal-tooltip';
      tooltip.textContent = 'Send this chicken back to the barn to mark the task as done and remove from the field.';
      helpBtn.appendChild(tooltip);
      modalBox.appendChild(helpBtn);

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
  // Stop all running timers so the chicken freezes for the farewell animation
  clearTimeout(chicken.timer);
  clearInterval(chicken.walkInterval);
  chicken.timer        = null;
  chicken.walkInterval = null;

  // Remove from data immediately so it won't restore on reload
  chickenData = chickenData.filter(d => d.id !== chicken.id);
  saveChickens();
  addHistoryEntry('chicken', chicken.taskText);

  const div = chicken.el;
  const img = div.querySelector('img');

  // ── Place egg behind the chicken ──────────────────────────────────────────
  const penInterior = document.getElementById('pen-interior');
  const eggEl = document.createElement('img');
  eggEl.src = chicken.sprites.egg;
  eggEl.draggable = false;
  eggEl.style.cssText = `
    position: absolute;
    left: ${chicken.x + 1}px;
    top:  ${chicken.y + 2}px;
    width: 44px;
    height: 44px;
    image-rendering: pixelated;
    z-index: 15;
    cursor: pointer;
  `;
  penInterior.appendChild(eggEl);

  eggEl.addEventListener('click', (e) => {
    e.stopPropagation();
    earnMoney(5);
    const eggLeft = parseInt(eggEl.style.left);
    const eggTop  = parseInt(eggEl.style.top);
    const mapX = PEN_INTERIOR_X + eggLeft + 22; // centre of 44px egg
    const mapY = PEN_INTERIOR_Y + eggTop;        // top of egg
    showPenFloatAnimation(mapX, mapY, '+$5');
    _playChickenSound('assets/sound effect/cash in.mp3');
    eggEl.remove();
  });

  // ── Step 1: Farewell blink at 2 FPS (500ms per frame) ────────────────────
  // eye-close → loaf → eye-close
  const farewellFrames = [
    chicken.sprites.eyeClose,
    chicken.sprites.loaf,
    chicken.sprites.eyeClose,
  ];
  let frameIdx = 0;
  img.src = farewellFrames[0];
  div.classList.remove('facing-right'); // face left while blinking

  const farewellInterval = setInterval(() => {
    frameIdx++;
    if (frameIdx >= farewellFrames.length) {
      clearInterval(farewellInterval);
      // ── Step 2: Walk toward the barn door then vanish ──────────────────
      walkChickenToBarn(chicken, div, img, chicken.sprites);
      return;
    }
    img.src = farewellFrames[frameIdx];
  }, 500);
}

// Floating text animation on the farm-map (reused for egg collect)
function showPenFloatAnimation(mapX, mapY, text) {
  const farmMap = document.getElementById('farm-map');
  const el = document.createElement('div');
  el.className  = 'earn-float';
  el.textContent = text;
  el.style.left  = mapX + 'px';
  el.style.top   = mapY + 'px';
  farmMap.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

// Walk the chicken from its current position to the barn door, then remove it
function walkChickenToBarn(chicken, div, img, sprites) {
  const targetX = Math.floor(rand(DOOR_SPAWN_X_MIN, DOOR_SPAWN_X_MAX));
  const targetY = DOOR_SPAWN_Y;
  const SPEED   = 1.5; // px per tick
  let walkFrame = 0;

  const walkInterval = setInterval(() => {
    const dx   = targetX - chicken.x;
    const dy   = targetY - chicken.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist <= SPEED + 1) {
      clearInterval(walkInterval);
      const idx = allChickens.indexOf(chicken);
      if (idx !== -1) allChickens.splice(idx, 1);
      div.remove();
      return;
    }

    // Move one step toward the door
    chicken.x += (dx / dist) * SPEED;
    chicken.y += (dy / dist) * SPEED;
    div.style.left = chicken.x + 'px';
    div.style.top  = chicken.y + 'px';

    // Face the direction of travel
    if (dx > 0) {
      div.classList.add('facing-right');
    } else {
      div.classList.remove('facing-right');
    }

    // Alternate walk sprites
    walkFrame = 1 - walkFrame;
    img.src = sprites[walkFrame === 0 ? 'walkFront' : 'walkBack'];
  }, 200); // 5 fps — matches the normal walk animation tick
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
