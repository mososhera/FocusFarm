// ============================================================
// crops.js — Crop Field & Growth Timer System
// ============================================================
//
// This file handles:
//   1. Laying out a grid of soil patches on the map
//   2. Clicking a patch opens a modal: choose plant type + task name + time
//   3. Each planted crop grows through stages based on elapsed time
//   4. When the timer completes, the crop reaches its final stage
//
// GROWTH SYSTEM:
//   - Turnip:      3 stages after seed: sprout → growth → FINAL (fastest)
//   - Cauliflower: 4 stages after seed: sprout → growth-1 → growth-2 → FINAL
//   - Watermelon:  4 stages after seed: sprout → growth-01 → growth-02 → FINAL
//
//   The user picks a total duration. Each stage = total / numStages.
//   A setInterval checks every 10 seconds and advances the stage when due.
// ============================================================


function _playSound(src) {
  const a = new Audio(src);
  a.play().catch(() => {});
}

// ============================================================
// SECTION 1: PLANT DEFINITIONS
// ============================================================

const PLANTS = {
  turnip: {
    label: 'Parsnip',
    cost:       15,
    sellPrice:  30,
    stages: [
      'assets/images/crops/parsnip/parsnip-seed.png',
      'assets/images/crops/parsnip/parsnip-sprout.png',
      'assets/images/crops/parsnip/parsnip-growth.png',
      'assets/images/crops/parsnip/parsnip-final.png',
    ],
    growStages: 3,
  },
  cauliflower: {
    label: 'Cauliflower',
    cost:       25,
    sellPrice:  100,
    stages: [
      'assets/images/crops/cauliflower/cauliflower-seed.png',
      'assets/images/crops/cauliflower/cauliflower-sprout.png',
      'assets/images/crops/cauliflower/cauliflower-growth-1.png',
      'assets/images/crops/cauliflower/cauliflower-growth-2.png',
      'assets/images/crops/cauliflower/cauliflower-final.png',
    ],
    growStages: 4,
  },
  watermelon: {
    label: 'Watermelon',
    cost:       30,
    sellPrice:  120,
    stages: [
      'assets/images/crops/watermelon/watermelon-seed.png',
      'assets/images/crops/watermelon/watermelon-sprout.png',
      'assets/images/crops/watermelon/watermelon-growth-01.png',
      'assets/images/crops/watermelon/watermelon-growth-02.png',
      'assets/images/crops/watermelon/watermelon-final.png',
    ],
    growStages: 4,
  }
};

// Time options for the crop timer (in minutes) — legacy, kept for reference
const TIME_OPTIONS = [
  { label: '25 min',   minutes: 25  },
  { label: '50 min',   minutes: 50  },
  { label: '1h 30m',   minutes: 90  },
  { label: '2 hours',  minutes: 120 },
  { label: '4 hours',  minutes: 240 },
];

// Per-crop time presets shown in the planting modal
const CROP_TIME_OPTIONS = {
  turnip: [
    { label: '30 sec', minutes: 0.5 },
    { label: '5 min',  minutes: 5  },
    { label: '10 min', minutes: 10 },
    { label: '15 min', minutes: 15 },
    { label: '20 min', minutes: 20 },
    { label: '25 min', minutes: 25 },
  ],
  cauliflower: [
    { label: '30 sec', minutes: 0.5 },
    { label: '45 min', minutes: 45  },
    { label: '50 min', minutes: 50  },
    { label: '1h',     minutes: 60  },
    { label: '1h 30m', minutes: 90  },
    { label: '2h',     minutes: 120 },
  ],
  watermelon: [
    { label: '30 sec', minutes: 0.5 },
    { label: '1 hour',  minutes: 60  },
    { label: '2 hours', minutes: 120 },
    { label: '3 hours', minutes: 180 },
    { label: '4 hours', minutes: 240 },
  ],
};

// Custom input config per crop type
const CROP_CUSTOM_CONFIG = {
  turnip:      { min: 1,  max: 30,  unit: 'min',   toMinutes: v => v       },
  cauliflower: { min: 30, max: 120, unit: 'min',   toMinutes: v => v       },
  watermelon:  { min: 1,  max: 12,  unit: 'hours', toMinutes: v => v * 60  },
};


// ============================================================
// SECTION 2: SOIL PATCH GRID
// ============================================================

// ── Grid layout ──────────────────────────────────────────────────────────────
//
// The reference image shows TWO groups of patches on the right side of the map:
//   Group 0 (top):    indices  0–14
//   Group 1 (bottom): indices 15–29
// Each group is 5 columns × 3 rows = 15 patches. Total: 30 patches.
//
// Patch size: soil-patch.png native 49×48 → displayed at 1.5× = 74×72px.
//
const GRID_COLS    = 5;
const GRID_ROWS    = 3;   // rows per group
const PATCH_W      = 44;  // 74px × 0.6 ≈ 44px
const PATCH_H      = 43;  // 72px × 0.6 ≈ 43px
const PATCH_GAP    = 5;   // 8px × 0.6 ≈ 5px
const GROUP_GAP_PX = 30;  // 50px × 0.6 = 30px

const CELL_W       = PATCH_W + PATCH_GAP;  // 82px
const CELL_H       = PATCH_H + PATCH_GAP;  // 80px

const TOTAL_PATCHES = 2 * GRID_COLS * GRID_ROWS; // 30

// ── Watering can home position (farm-map coordinates) ─────────────────────
// #crop-field is at left:880, top:280 in farm-map.
// Can sits centred on the stump: field x=267, field y=-75 → map x=1147, y=205.
const FIELD_MAP_X    = 880;
const FIELD_MAP_Y    = 280;
const CAN_HOME_MAP_X = FIELD_MAP_X + GRID_COLS * CELL_W - PATCH_GAP + 27;
const CAN_HOME_MAP_Y = FIELD_MAP_Y - 75;

function buildWateringCan() {
  const farmMap = document.getElementById('farm-map');
  const canEl   = document.createElement('img');
  canEl.id        = 'watering-can';
  canEl.src       = 'assets/images/miscellaneous/watering-can.png';
  canEl.draggable = false;
  canEl.style.cssText = `
    position: absolute;
    left: ${CAN_HOME_MAP_X}px;
    top:  ${CAN_HOME_MAP_Y}px;
    width:  64px;
    height: 64px;
    image-rendering: pixelated;
    z-index: 5;
    cursor: pointer;
  `;
  farmMap.appendChild(canEl);
  initWateringCan(canEl);
}

function returnCanToStump(canEl) {
  canEl.style.transition = 'left 0.5s ease, top 0.5s ease, transform 0.5s ease';
  canEl.style.left      = CAN_HOME_MAP_X + 'px';
  canEl.style.top       = CAN_HOME_MAP_Y + 'px';
  canEl.style.transform = 'rotate(0deg)';
  canEl.style.cursor    = 'pointer';
  canEl.style.zIndex    = '5';
  setTimeout(() => { canEl.style.transition = ''; }, 500);
}

function initWateringCan(canEl) {
  const LONG_PRESS_MS = 300;
  let pressTimer = null;
  let isDragging = false;
  let dragOffX   = 0;
  let dragOffY   = 0;

  const onMove = (e) => {
    if (!isDragging) return;
    const scale = effectiveScale();
    const mapX  = (e.clientX       - pan.offsetX) / scale;
    const mapY  = (e.clientY - HEADER_H - pan.offsetY) / scale;
    canEl.style.left = (mapX - dragOffX) + 'px';
    canEl.style.top  = (mapY - dragOffY) + 'px';
  };

  const onUp = (e) => {
    clearTimeout(pressTimer);
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup',   onUp);
    if (!isDragging) return;
    isDragging = false;
    canEl.style.cursor = 'pointer';

    // Find what's under the cursor (hide can temporarily so it doesn't block)
    canEl.style.pointerEvents = 'none';
    const el = document.elementFromPoint(e.clientX, e.clientY);
    canEl.style.pointerEvents = '';

    const patch = el && (el.classList.contains('soil-patch') ? el : el.closest?.('.soil-patch'));
    if (patch) {
      const index = parseInt(patch.dataset.index);
      const crop  = cropData[index];
      if (crop && !crop.watered) {
        openWaterModal(index, canEl);
        return;
      }
    }
    returnCanToStump(canEl);
  };

  canEl.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const scale = effectiveScale();
    const mapX  = (e.clientX       - pan.offsetX) / scale;
    const mapY  = (e.clientY - HEADER_H - pan.offsetY) / scale;
    dragOffX = mapX - parseFloat(canEl.style.left);
    dragOffY = mapY - parseFloat(canEl.style.top);

    pressTimer = setTimeout(() => {
      isDragging = true;
      canEl.style.cursor     = 'grabbing';
      canEl.style.zIndex     = '50';
      canEl.style.transition = '';
    }, LONG_PRESS_MS);

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup',   onUp);
  });
}

function startWaterDrops(canEl) {
  const farmMap = document.getElementById('farm-map');
  function spawnDrop() {
    const canX = parseFloat(canEl.style.left);
    const canY = parseFloat(canEl.style.top);
    const drop = document.createElement('div');
    drop.className = 'water-drop';
    drop.style.left = (canX + 6 + Math.random() * 12) + 'px';
    drop.style.top  = (canY + 44 + Math.random() * 6)  + 'px';
    farmMap.appendChild(drop);
    drop.addEventListener('animationend', () => drop.remove());
  }
  spawnDrop();
  return setInterval(spawnDrop, 180);
}

function stopWaterDrops(intervalId) {
  clearInterval(intervalId);
  document.querySelectorAll('.water-drop').forEach(d => d.remove());
}

function openWaterModal(index, canEl) {
  canEl.style.transform = 'rotate(-30deg)';
  const crop  = cropData[index];
  const plant = PLANTS[crop.type];
  UI.show({
    title: '💧 Start this task?',
    body: `
      <p style="font-family:sans-serif; color:#f5e6d0; font-size:18px; line-height:1.6; margin-bottom:12px;">
        <strong>${crop.taskText}</strong>
      </p>
      <p style="font-family:sans-serif; color:#c8a87a; font-size:14px; line-height:1.7;">
        Watering this ${plant.label} starts your task and kicks off the timer — your crop will grow as you work.<br><br>
        You can <strong style="color:#f5e6d0;">pause</strong> the timer anytime and <strong style="color:#f5e6d0;">resume</strong> when you're ready to continue.
      </p>
      <div class="modal-actions">
        <button class="btn-confirm" id="water-yes-btn">Yes, let's grow!</button>
        <button class="btn-cancel"  id="water-later-btn">Maybe later</button>
      </div>
    `,
    onOpen() {
      document.getElementById('water-yes-btn').addEventListener('click', () => {
        _playSound('assets/sound effect/watering.mp3');
        cropData[index].watered      = true;
        cropData[index].startTime    = Date.now();
        cropData[index].timerEnabled = true;
        cropData[index].pauseEnabled = true;
        cropData[index].pausedMs     = 0;
        cropData[index].paused       = false;
        cropData[index].pausedAt     = null;
        saveCropData();
        updateCropSprite(index);
        updateCropTimer(index);
        if (typeof onCropStarted === 'function') onCropStarted(crop.taskText);
        UI.hide();
        const dropInterval = startWaterDrops(canEl);
        setTimeout(() => {
          stopWaterDrops(dropInterval);
          returnCanToStump(canEl);
        }, 800);
      });
      document.getElementById('water-later-btn').addEventListener('click', () => {
        UI.hide();
        returnCanToStump(canEl);
      });
    }
  });
}

function buildCropField() {
  const field = document.getElementById('crop-field');

  for (let i = 0; i < TOTAL_PATCHES; i++) {
    const patchesPerGroup = GRID_COLS * GRID_ROWS; // 15
    const group           = Math.floor(i / patchesPerGroup); // 0 or 1
    const indexInGroup    = i % patchesPerGroup;
    const row             = Math.floor(indexInGroup / GRID_COLS);
    const col             = indexInGroup % GRID_COLS;

    //
    // y position: normal row offset PLUS an extra GROUP_GAP_PX for the second group.
    // This pushes group 1 down by (3 rows × 80px + 50px gap) = 290px below group 0.
    //
    const x = col * CELL_W;
    const y = row * CELL_H + group * (GRID_ROWS * CELL_H + GROUP_GAP_PX);

    const patch = document.createElement('div');
    patch.className = 'soil-patch';
    patch.dataset.index = i;
    patch.style.left = x + 'px';
    patch.style.top  = y + 'px';
    patch.style.backgroundImage = "url('assets/images/terrain/soil-patch.png')";

    // Dark overlay — filtered separately so the crop sprite is unaffected
    const darkOverlay = document.createElement('div');
    darkOverlay.className = 'soil-dark-overlay';
    patch.appendChild(darkOverlay);

    patch.addEventListener('click', () => {
      if (window.hasDragged) return;
      handlePatchClick(i, patch);
    });

    field.appendChild(patch);
  }

  // ── Wood stump — decorative, 20px right of the top-right patch ───────────
  // Far right patch edge: GRID_COLS(5) × CELL_W(49) - PATCH_GAP(5) = 240px
  // Display at 60px wide (native 784px → 7.6%), height proportional = 89px
  const stump = document.createElement('img');
  stump.src       = 'assets/images/miscellaneous/wood-stump.png';
  stump.draggable = false;
  stump.style.cssText = `
    position: absolute;
    left: ${GRID_COLS * CELL_W - PATCH_GAP + 20}px;
    top:  -70px;
    width:  78px;
    height: 116px;
    image-rendering: pixelated;
    pointer-events: none;
  `;
  field.appendChild(stump);

}


// ============================================================
// SECTION 3: CROP DATA & GROWTH
// ============================================================

// Each index in this array corresponds to a soil patch on the grid.
// null = empty patch. Otherwise it's a crop object.
let cropData = JSON.parse(localStorage.getItem('cropData') || 'null');

// Initialise array if nothing is saved yet
if (!cropData) {
  // Array(30).fill(null) creates an array of 30 empty slots (one per soil patch)
  cropData = Array(TOTAL_PATCHES).fill(null);
}

function saveCropData() {
  localStorage.setItem('cropData', JSON.stringify(cropData));
}

//
// A crop object looks like this:
// {
//   type:        'turnip' | 'cauliflower' | 'watermelon',
//   taskText:    'Finish the report',
//   totalMs:     5400000,   // total duration in milliseconds
//   startTime:   1710600000000, // Date.now() when planted
//   stageIndex:  1,         // which stage sprite to show (0 = seed, max = final)
//   done:        false,     // has the crop reached its final stage?
// }
//

// Returns elapsed ms, accounting for any pause time
function getElapsed(crop) {
  if (!crop.startTime) return 0;
  let pausedMs = crop.pausedMs || 0;
  if (crop.paused && crop.pausedAt) pausedMs += Date.now() - crop.pausedAt;
  return Date.now() - crop.startTime - pausedMs;
}

// Format remaining milliseconds as M:SS (or Xh Ym for long durations)
function formatRemaining(ms) {
  if (ms <= 0) return '0:00';
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// Calculate which stage a crop should be at, given elapsed time
function calculateStage(crop) {
  if (crop.done) return PLANTS[crop.type].stages.length - 1; // force final stage
  if (crop.watered === false || !crop.startTime) return 0; // seed until watered
  const plant       = PLANTS[crop.type];
  const elapsed     = getElapsed(crop);
  const totalStages = plant.stages.length - 1; // stages after seed = total - 1
  const msPerStage  = crop.totalMs / totalStages;

  // How many stages have passed?
  const stagesPassed = Math.floor(elapsed / msPerStage);

  // Clamp to max stage index (can't go past final)
  return Math.min(stagesPassed, totalStages);
}

// Update a crop's visual sprite on screen
function updateCropSprite(index) {
  const crop  = cropData[index];
  const patch = document.querySelector(`.soil-patch[data-index="${index}"]`);
  if (!crop || !patch) return;

  const stageIndex = calculateStage(crop);
  cropData[index].stageIndex = stageIndex;

  // Find or create the crop sprite element
  let sprite = patch.querySelector('.crop-sprite');
  if (!sprite) {
    sprite = document.createElement('img');
    sprite.className = 'crop-sprite';
    sprite.draggable = false;
    patch.appendChild(sprite);
  }

  // Find or create the label
  let label = patch.querySelector('.crop-label');
  if (!label) {
    label = document.createElement('div');
    label.className = 'crop-label';
    patch.appendChild(label);
  }

  const plant    = PLANTS[crop.type];
  sprite.src     = plant.stages[stageIndex];
  sprite.alt     = plant.label;
  label.textContent = crop.taskText;

  // Darken the patch once the timer is running
  if (crop.watered !== false) {
    patch.classList.add('watered');
  } else {
    patch.classList.remove('watered');
  }

  // If we've reached the final stage, mark as done
  const finalStageIndex = plant.stages.length - 1;
  if (stageIndex >= finalStageIndex && !cropData[index].done) {
    cropData[index].done = true;
    patch.classList.add('crop-complete');
    saveCropData();
  }

  // Update the timer box if this crop has one
  if (crop.timerEnabled) updateCropTimer(index);
}

// Restore all saved crops to their current stage on page load
function restoreCrops() {
  cropData.forEach((crop, index) => {
    if (crop) {
      updateCropSprite(index);
      if (crop.timerEnabled && !crop.timerHidden && crop.watered !== false) updateCropTimer(index);
    }
  });
}

// Global growth ticker: checks all crops every 10 seconds
function startGrowthTicker() {
  setInterval(() => {
    cropData.forEach((crop, index) => {
      if (crop && !crop.done && crop.watered !== false) {
        updateCropSprite(index);
        saveCropData();
      }
    });
  }, 10000); // 10,000ms = every 10 seconds
}

// Create or update the timer box floating above a crop patch
function updateCropTimer(index) {
  const crop  = cropData[index];
  const patch = document.querySelector(`.soil-patch[data-index="${index}"]`);
  if (!crop || !patch || !crop.timerEnabled) return;

  // Timer was hidden by user — remove the box if it exists and bail
  if (crop.timerHidden) {
    const existing = patch.querySelector('.crop-timer');
    if (existing) existing.remove();
    return;
  }

  let timerEl = patch.querySelector('.crop-timer');
  if (!timerEl) {
    timerEl = document.createElement('div');
    timerEl.className = 'crop-timer';
    patch.appendChild(timerEl);

    // Left: time display (vertically centred)
    const displayEl = document.createElement('div');
    displayEl.className = 'crop-timer-display';
    timerEl.appendChild(displayEl);

    // Right column: + on top, pause/play on bottom
    const btns = document.createElement('div');
    btns.className = 'crop-timer-btns';
    timerEl.appendChild(btns);

    const addBtn = document.createElement('button');
    addBtn.className = 'crop-timer-add';
    addBtn.textContent = '+';
    addBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const mins = (typeof appSettings !== 'undefined' && appSettings.addTimeMin) || 10;
      cropData[index].totalMs += mins * 60 * 1000;
      if (cropData[index].done) {
        cropData[index].done = false;
        cropData[index].timerHidden = false;
        cropData[index].thresholdAlerted = false;
        patch.classList.remove('crop-complete');
      }
      saveCropData();
      updateCropTimer(index);
      updateCropSprite(index);
    });
    btns.appendChild(addBtn);

    if (crop.pauseEnabled) {
      timerEl.classList.add('pausable');
      const pauseBtn = document.createElement('button');
      pauseBtn.className = 'crop-timer-pause';
      pauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (cropData[index] && cropData[index].paused) resumeCrop(index);
        else pauseCrop(index);
      });
      btns.appendChild(pauseBtn);
    }
  }

  const elapsed   = getElapsed(crop);
  const remaining = Math.max(0, crop.totalMs - elapsed);
  const displayEl = timerEl.querySelector('.crop-timer-display');
  if (displayEl) displayEl.textContent = formatRemaining(remaining);

  const pauseBtn = timerEl.querySelector('.crop-timer-pause');
  if (pauseBtn) pauseBtn.textContent = crop.paused ? '⏸' : '▶';

  timerEl.classList.toggle('paused', !!crop.paused);
  timerEl.classList.toggle('done',   crop.done === true);
}

function pauseCrop(index) {
  const crop = cropData[index];
  if (!crop || crop.paused) return;
  crop.paused   = true;
  crop.pausedAt = Date.now();
  saveCropData();
  updateCropTimer(index);
}

function resumeCrop(index) {
  const crop = cropData[index];
  if (!crop || !crop.paused) return;
  crop.pausedMs = (crop.pausedMs || 0) + (Date.now() - (crop.pausedAt || Date.now()));
  crop.paused   = false;
  crop.pausedAt = null;
  saveCropData();
  updateCropTimer(index);
}

// 1-second ticker to update all visible crop timers
function startTimerTicker() {
  setInterval(() => {
    cropData.forEach((crop, index) => {
      if (crop && crop.timerEnabled && !crop.timerHidden && !crop.done && crop.watered !== false) {
        // If time is up, advance to final stage immediately rather than waiting
        // for the 10-second growth ticker
        if (getElapsed(crop) >= crop.totalMs) {
          updateCropSprite(index);
          saveCropData();
        }
        updateCropTimer(index);
        if (!crop.thresholdAlerted && typeof checkCropThresholdAlert === 'function') {
          checkCropThresholdAlert(crop);
          if (crop.thresholdAlerted) saveCropData();
        }
      }
    });
  }, 1000);
}


// ============================================================
// SECTION 4: MODAL — Click a Patch
// ============================================================

// Which patch index is currently being interacted with
let activePatchIndex = null;

function handlePatchClick(index, patchEl) {
  const existing = cropData[index];

  if (existing) {
    // Patch is already planted — show info
    openCropInfoModal(index);
  } else {
    // Empty patch — open planting form
    activePatchIndex = index;
    openPlantModal();
  }
}

// --- Info modal for an already-planted crop ---
function openCropInfoModal(index) {
  const crop      = cropData[index];
  const plant     = PLANTS[crop.type];
  const stage     = calculateStage(crop);
  const isDone    = stage >= plant.stages.length - 1;
  const isWatered = crop.watered !== false;

  // ── Status line ──────────────────────────────────────────
  let statusHtml;
  if (isDone) {
    statusHtml = `<p class="info-status">✅ Complete! Great work.</p>`;
  } else if (!isWatered) {
    statusHtml = `<p class="info-status">💧 Not started — drag the watering can here to begin.</p>`;
  } else if (crop.timerEnabled && !crop.timerHidden) {
    const rem = Math.max(0, crop.totalMs - getElapsed(crop));
    statusHtml = `<p class="info-status" id="info-timer">⏱ ${formatRemaining(rem)}</p>`;
  } else {
    statusHtml = `<p class="info-status">▶ In progress</p>`;
  }

  const showHideTimerBtn = crop.timerEnabled && !crop.timerHidden && !isDone && isWatered;

  let tickerId = null;

  UI.show({
    title: `🌱 ${plant.label}`,
    body: `
      <input type="text" id="info-task-name-input" class="modal-input" maxlength="60"
             placeholder="Task name...">

      ${statusHtml}

      <div class="notes-section">
        <div class="tab-switcher">
          <button class="tab-btn active" data-tab="notes">Notes</button>
          <button class="tab-btn" data-tab="checklist">Checklist</button>
        </div>
        <div id="tab-notes" class="tab-panel">
          <textarea id="info-note-input" class="modal-input modal-textarea"
            placeholder="Any context, links, or thoughts about this task..."></textarea>
        </div>
        <div id="tab-checklist" class="tab-panel" style="display:none;">
          <div id="info-checklist-items"></div>
          <button class="checklist-add-btn" id="info-checklist-add-btn">+ Add item</button>
        </div>
      </div>

      <div class="modal-actions">
        ${isDone
          ? '<button class="btn-confirm" id="crop-done-btn">Harvest</button>'
          : '<button class="btn-uproot" id="crop-done-btn">Uproot</button>'}
        <button class="btn-cancel" id="crop-close-btn">Close</button>
      </div>
      ${showHideTimerBtn ? `
        <button class="btn-hide-timer" id="crop-hide-timer-btn">✓ Task completed — remove timer</button>
      ` : ''}
    `,
    onOpen() {
      // ── Pre-fill editable fields ──────────────────────────
      document.getElementById('info-task-name-input').value = crop.taskText || '';
      document.getElementById('info-note-input').value      = crop.note     || '';

      // ── Default tab: checklist-only → show checklist; otherwise notes ──────
      const hasNote      = !!(crop.note && crop.note.trim());
      const hasChecklist = !!(crop.checklist && crop.checklist.length);
      if (hasChecklist && !hasNote) {
        document.querySelectorAll('.tab-btn').forEach(b =>
          b.classList.toggle('active', b.dataset.tab === 'checklist'));
        document.getElementById('tab-notes').style.display     = 'none';
        document.getElementById('tab-checklist').style.display = '';
      }

      // ── Auto-save helper ─────────────────────────────────
      function saveEdits() {
        const nameInput = document.getElementById('info-task-name-input');
        const newName   = nameInput ? nameInput.value.trim() : '';
        if (newName) cropData[index].taskText = newName;

        const noteInput = document.getElementById('info-note-input');
        if (noteInput) cropData[index].note = noteInput.value;

        cropData[index].checklist = [
          ...document.querySelectorAll('#info-checklist-items .checklist-item')
        ].map(row => ({
          text: row.querySelector('.checklist-text-input').value.trim(),
          done: row.querySelector('.checklist-check').checked,
        })).filter(item => item.text);

        saveCropData();

        // Keep the on-patch label in sync
        const patch = document.querySelector(`.soil-patch[data-index="${index}"]`);
        const label = patch && patch.querySelector('.crop-label');
        if (label && cropData[index].taskText) label.textContent = cropData[index].taskText;
      }

      document.getElementById('info-task-name-input').addEventListener('input', saveEdits);
      document.getElementById('info-note-input').addEventListener('input', saveEdits);

      // ── Tab switcher ─────────────────────────────────────
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const tab = btn.dataset.tab;
          document.getElementById('tab-notes').style.display     = tab === 'notes'     ? '' : 'none';
          document.getElementById('tab-checklist').style.display = tab === 'checklist' ? '' : 'none';
        });
      });

      // ── Checklist rows ────────────────────────────────────
      function addInfoChecklistItem(text = '', done = false) {
        const list = document.getElementById('info-checklist-items');
        const row  = document.createElement('div');
        row.className = 'checklist-item';

        const check = document.createElement('input');
        check.type      = 'checkbox';
        check.className = 'checklist-check';
        check.checked   = done;

        const textInput = document.createElement('input');
        textInput.type        = 'text';
        textInput.className   = 'checklist-text-input';
        textInput.value       = text;
        textInput.placeholder = 'Item...';
        if (done) {
          textInput.style.textDecoration = 'line-through';
          textInput.style.color          = '#7a6050';
        }

        const removeBtn = document.createElement('button');
        removeBtn.className   = 'checklist-remove-btn';
        removeBtn.textContent = '✕';

        check.addEventListener('change', () => {
          textInput.style.textDecoration = check.checked ? 'line-through' : '';
          textInput.style.color          = check.checked ? '#7a6050'      : '';
          saveEdits();
        });
        textInput.addEventListener('input',   saveEdits);
        textInput.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); addInfoChecklistItem(); }
        });
        removeBtn.addEventListener('click', () => { row.remove(); saveEdits(); });

        row.appendChild(check);
        row.appendChild(textInput);
        row.appendChild(removeBtn);
        list.appendChild(row);
        if (!text) textInput.focus();
      }

      // Populate existing checklist items
      (crop.checklist || []).forEach(item => addInfoChecklistItem(item.text, item.done));

      document.getElementById('info-checklist-add-btn').addEventListener('click', () => addInfoChecklistItem());

      // ── ? help tooltip ───────────────────────────────────
      const modalBox = document.getElementById('modal-box');
      const helpBtn  = document.createElement('button');
      helpBtn.className = 'modal-help-btn';
      helpBtn.setAttribute('aria-label', 'About this window');
      helpBtn.textContent = '?';
      const tooltip = document.createElement('div');
      tooltip.className = 'modal-tooltip';
      tooltip.innerHTML =
        'Water the crop to start the task — a timer will appear automatically on top of the crop.<br><br>' +
        'Check back here anytime to see the live timer, tick off checklist items, or read your notes.<br><br>' +
        '<strong>Uproot</strong> — cancels the task. No harvest, no income.<br><br>' +
        '<strong>Task completed</strong> — marks the task done and sends the crop straight to its final stage, ready to harvest.';
      helpBtn.appendChild(tooltip);
      modalBox.appendChild(helpBtn);

      // "Task completed — remove timer" button
      if (showHideTimerBtn) {
        document.getElementById('crop-hide-timer-btn').addEventListener('click', () => {
          saveEdits();
          cropData[index].timerHidden      = true;
          cropData[index].thresholdAlerted = true;
          cropData[index].done             = true;
          saveCropData();
          updateCropSprite(index);
          updateCropTimer(index);
          clearInterval(tickerId);
          UI.hide();
        });
      }

      // Live countdown
      if (crop.timerEnabled && !crop.timerHidden && !isDone && isWatered) {
        tickerId = setInterval(() => {
          const el = document.getElementById('info-timer');
          if (!el) { clearInterval(tickerId); return; }
          const rem = Math.max(0, cropData[index].totalMs - getElapsed(cropData[index]));
          el.textContent = `⏱ ${formatRemaining(rem)}`;
        }, 1000);
      }

      document.getElementById('crop-done-btn').addEventListener('click', () => {
        saveEdits();
        clearInterval(tickerId);
        clearCrop(index, isDone);
        UI.hide();
      });
      document.getElementById('crop-close-btn').addEventListener('click', () => {
        saveEdits();
        clearInterval(tickerId);
        UI.hide();
      });
    }
  });
}

// Harvest images per crop type
const HARVEST_IMAGES = {
  turnip:      'assets/images/crops/parsnip/parsnip-crop.png',
  cauliflower: 'assets/images/crops/cauliflower/cauliflower-final.png',
  watermelon:  'assets/images/crops/watermelon/watermelon-crop.png',
};

// Remove a crop from a patch, optionally playing the harvest animation
function clearCrop(index, animate = true) {
  const type     = cropData[index] ? cropData[index].type     : null;
  const taskText = cropData[index] ? cropData[index].taskText : null;

  const patch = document.querySelector(`.soil-patch[data-index="${index}"]`);

  // Launch animation before removing elements so we can read patch position
  if (animate && patch && type) {
    const fieldEl  = document.getElementById('crop-field');
    const fieldX   = parseInt(fieldEl.style.left  || getComputedStyle(fieldEl).left);
    const fieldY   = parseInt(fieldEl.style.top   || getComputedStyle(fieldEl).top);
    const patchX   = parseInt(patch.style.left);
    const patchY   = parseInt(patch.style.top);
    const mapX     = (isNaN(fieldX) ? 880 : fieldX) + patchX + 22; // centre of 44px patch
    const mapY     = (isNaN(fieldY) ? 280 : fieldY) + patchY;
    showHarvestAnimation(mapX, mapY, HARVEST_IMAGES[type]);
    const sellPrice = PLANTS[type].sellPrice;
    earnMoney(sellPrice);
    showEarnAnimation(mapX + 34, mapY, sellPrice);
    _playSound('assets/sound effect/cash in.mp3');
    addHistoryEntry('crop', taskText);
  }

  cropData[index] = null;
  saveCropData();

  if (patch) {
    patch.classList.remove('crop-complete');
    patch.classList.remove('watered');
    const sprite = patch.querySelector('.crop-sprite');
    const label  = patch.querySelector('.crop-label');
    const timer  = patch.querySelector('.crop-timer');
    const addBtn = patch.querySelector('.crop-timer-add');
    if (sprite)  sprite.remove();
    if (label)   label.remove();
    if (timer)   timer.remove();
    if (addBtn)  addBtn.remove();
  }
}

// Floating "+$amount" text animation on harvest
function showEarnAnimation(mapX, mapY, amount) {
  const farmMap = document.getElementById('farm-map');
  const el      = document.createElement('div');
  el.className  = 'earn-float';
  el.textContent = `+$${amount}`;
  el.style.left  = mapX + 'px';
  el.style.top   = mapY + 'px';
  farmMap.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

// Floating crop image animation on harvest (mirrors chicken's dollar animation)
function showHarvestAnimation(mapX, mapY, imgSrc) {
  const farmMap = document.getElementById('farm-map');
  const el      = document.createElement('img');
  el.src              = imgSrc;
  el.className        = 'harvest-float';
  el.style.left       = mapX + 'px';
  el.style.top        = mapY + 'px';
  el.draggable        = false;
  farmMap.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

// Rebuild the time-button row when the selected crop type changes
function renderCropTimeOptions(type, onSelect) {
  const container = document.getElementById('time-options-container');
  const cfg       = CROP_CUSTOM_CONFIG[type];

  container.style.opacity    = '0';
  container.style.transition = 'opacity 0.15s';

  setTimeout(() => {
    container.innerHTML = '';

    CROP_TIME_OPTIONS[type].forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'time-btn';
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.time-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        const wrap = container.querySelector('.custom-time-wrap');
        if (wrap) wrap.style.display = 'none';
        onSelect(opt.minutes);
      });
      container.appendChild(btn);
    });

    // Custom button
    const customBtn = document.createElement('button');
    customBtn.className = 'time-btn';
    customBtn.textContent = 'Custom';
    customBtn.addEventListener('click', () => {
      container.querySelectorAll('.time-btn').forEach(b => b.classList.remove('selected'));
      customBtn.classList.add('selected');
      const wrap = container.querySelector('.custom-time-wrap');
      wrap.style.display = 'flex';
      wrap.querySelector('.custom-time-input').focus();
    });
    container.appendChild(customBtn);

    // Custom input row (hidden until Custom is clicked)
    const wrap = document.createElement('div');
    wrap.className = 'custom-time-wrap';
    wrap.style.display = 'none';

    const numInput = document.createElement('input');
    numInput.type        = 'number';
    numInput.className   = 'custom-time-input';
    numInput.min         = cfg.min;
    numInput.max         = cfg.max;
    numInput.placeholder = `${cfg.min}–${cfg.max}`;
    numInput.addEventListener('input', () => {
      const val = parseInt(numInput.value);
      onSelect((!isNaN(val) && val >= cfg.min && val <= cfg.max)
        ? cfg.toMinutes(val) : null);
    });

    const unitLabel = document.createElement('span');
    unitLabel.className   = 'custom-time-unit';
    unitLabel.textContent = cfg.unit;

    wrap.appendChild(numInput);
    wrap.appendChild(unitLabel);
    container.appendChild(wrap);

    container.style.opacity = '1';
  }, 80);
}

// --- Planting modal ---
function openPlantModal() {
  let selectedType    = 'turnip';
  let selectedMinutes = null;

  UI.show({
    title: '🌾 Plant a Crop',
    body: `
      <p style="color:#c8a87a; font-size:13px; font-family:sans-serif; line-height:1.8; margin-bottom:0;">
        Choose a crop that matches how long you'll focus.
      </p>

      <label class="modal-label">Task name:</label>
      <input type="text" id="crop-task-input" class="modal-input"
             placeholder="e.g. Finish the report..." maxlength="60">

      <label class="modal-label">Choose plant type:</label>
      <div class="plant-options">
        <button class="plant-btn selected" data-type="turnip">
          <div class="plant-img-wrap"><img src="assets/images/crops/parsnip/parsnip-crop.png" alt=""></div>
          <span class="plant-name">Parsnip</span>
          <span class="plant-desc">🌱 Quick</span>
          <span class="plant-price">$15 → $30</span>
        </button>
        <button class="plant-btn" data-type="cauliflower">
          <div class="plant-img-wrap"><img src="assets/images/crops/cauliflower/cauliflower-final.png" alt=""></div>
          <span class="plant-name">Cauliflower</span>
          <span class="plant-desc">🌿 Medium</span>
          <span class="plant-price">$25 → $100</span>
        </button>
        <button class="plant-btn" data-type="watermelon">
          <div class="plant-img-wrap"><img src="assets/images/crops/watermelon/watermelon-crop.png" alt=""></div>
          <span class="plant-name">Watermelon</span>
          <span class="plant-desc">🍈 Deep</span>
          <span class="plant-price">$30 → $120</span>
        </button>
      </div>

      <label class="modal-label">How long is this task?</label>
      <div id="time-options-container" class="time-options"></div>

      <div class="notes-section">
        <div class="tab-switcher">
          <button class="tab-btn active" data-tab="notes">Notes</button>
          <button class="tab-btn" data-tab="checklist">Checklist</button>
        </div>
        <div id="tab-notes" class="tab-panel">
          <textarea id="crop-note-input" class="modal-input modal-textarea"
            placeholder="Any context, links, or thoughts about this task..."></textarea>
        </div>
        <div id="tab-checklist" class="tab-panel" style="display:none;">
          <div id="checklist-items"></div>
          <button class="checklist-add-btn" id="checklist-add-btn">+ Add item</button>
          <button class="checklist-add-btn checklist-add-btn-extra" id="checklist-add-btn-extra">+</button>
        </div>
      </div>

      <div class="modal-actions">
        <button class="btn-confirm" id="plant-confirm-btn">Plant Seed</button>
        <button class="btn-cancel"  id="plant-cancel-btn">Cancel</button>
      </div>
    `,

    onOpen() {
      // ── ? help button ────────────────────────────────────────────────────────
      const modalBox = document.getElementById('modal-box');
      const helpBtn  = document.createElement('button');
      helpBtn.className = 'modal-help-btn';
      helpBtn.setAttribute('aria-label', 'About crops');
      helpBtn.textContent = '?';
      const tooltip = document.createElement('div');
      tooltip.className = 'modal-tooltip';
      tooltip.innerHTML =
        'Crops represent your real work for the day — the focused tasks that move things forward.<br><br>' +
        'Choose a crop based on how long the task will take:<br>' +
        '🌱 Parsnip — quick tasks, up to 30 minutes<br>' +
        '🌿 Cauliflower — medium tasks, 30 minutes to 2 hours<br>' +
        '🍈 Watermelon — deep work, up to 12 hours<br><br>' +
        'Your crop grows as you work and harvests when you\'re done.';
      helpBtn.appendChild(tooltip);
      modalBox.appendChild(helpBtn);

      // Auto-focus
      document.getElementById('crop-task-input').focus();

      // Initial time buttons for default crop
      renderCropTimeOptions('turnip', mins => { selectedMinutes = mins; });

      // ── Plant type selection ──────────────────────────────────────────────
      document.querySelectorAll('.plant-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.plant-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          selectedType    = btn.dataset.type;
          selectedMinutes = null;
          renderCropTimeOptions(selectedType, mins => { selectedMinutes = mins; });
        });
      });

      // ── Tab switcher ──────────────────────────────────────────────────────
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const tab = btn.dataset.tab;
          document.getElementById('tab-notes').style.display     = tab === 'notes'     ? '' : 'none';
          document.getElementById('tab-checklist').style.display = tab === 'checklist' ? '' : 'none';
        });
      });

      // ── Checklist ─────────────────────────────────────────────────────────
      function addChecklistItem(text = '', done = false) {
        const list = document.getElementById('checklist-items');
        const row  = document.createElement('div');
        row.className = 'checklist-item';

        const check = document.createElement('input');
        check.type      = 'checkbox';
        check.className = 'checklist-check';
        check.checked   = done;

        const textInput = document.createElement('input');
        textInput.type        = 'text';
        textInput.className   = 'checklist-text-input';
        textInput.value       = text;
        textInput.placeholder = 'Item...';
        if (done) {
          textInput.style.textDecoration = 'line-through';
          textInput.style.color          = '#7a6050';
        }

        const removeBtn = document.createElement('button');
        removeBtn.className   = 'checklist-remove-btn';
        removeBtn.textContent = '✕';

        check.addEventListener('change', () => {
          textInput.style.textDecoration = check.checked ? 'line-through' : '';
          textInput.style.color          = check.checked ? '#7a6050'      : '';
        });
        textInput.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); addChecklistItem(); }
        });
        removeBtn.addEventListener('click', () => row.remove());

        row.appendChild(check);
        row.appendChild(textInput);
        row.appendChild(removeBtn);
        list.appendChild(row);
        textInput.focus();
      }

      document.getElementById('checklist-add-btn').addEventListener('click', () => addChecklistItem());
      document.getElementById('checklist-add-btn-extra').addEventListener('click', () => addChecklistItem());

      // ── Confirm planting ──────────────────────────────────────────────────
      function flashError(el) {
        if (!el) return;
        el.classList.remove('field-error');
        void el.offsetWidth; // force reflow so animation restarts
        el.classList.add('field-error');
        el.addEventListener('animationend', () => el.classList.remove('field-error'), { once: true });
        const box = document.getElementById('modal-box');
        if (box) {
          box.classList.remove('modal-shake');
          void box.offsetWidth;
          box.classList.add('modal-shake');
          box.addEventListener('animationend', () => box.classList.remove('modal-shake'), { once: true });
        }
      }

      document.getElementById('plant-confirm-btn').addEventListener('click', () => {
        const taskText = document.getElementById('crop-task-input').value.trim();
        if (!taskText) {
          flashError(document.getElementById('crop-task-input'));
          document.getElementById('crop-task-input').focus();
          return;
        }
        if (!selectedMinutes) {
          flashError(document.getElementById('time-options-container'));
          document.getElementById('time-options-container').scrollIntoView({ block: 'nearest' });
          return;
        }

        const note      = document.getElementById('crop-note-input').value.trim();
        const checklist = [...document.querySelectorAll('.checklist-item')].map(row => ({
          text: row.querySelector('.checklist-text-input').value.trim(),
          done: row.querySelector('.checklist-check').checked,
        })).filter(item => item.text);

        const cost = PLANTS[selectedType].cost;
        if (!spendMoney(cost)) {
          flashError(document.getElementById('plant-confirm-btn'));
          return;
        }

        plantCrop(activePatchIndex, selectedType, taskText, selectedMinutes, note, checklist);
        UI.hide();
      });

      document.getElementById('plant-cancel-btn').addEventListener('click', UI.hide);
    }
  });
}

// --- Actually plant the crop ---
function plantCrop(index, type, taskText, minutes, note = '', checklist = []) {
  const crop = {
    type,
    taskText,
    totalMs:    minutes * 60 * 1000, // convert minutes → milliseconds
    startTime:  null,   // set when watered
    stageIndex: 0,
    done:       false,
    watered:    false,  // must be watered before timer starts
    note,
    checklist,
  };

  cropData[index] = crop;
  saveCropData();
  updateCropSprite(index);
  _playSound('assets/sound effect/seeding.mp3');
}


// ============================================================
// SECTION 5: INITIALISE
// ============================================================

buildCropField();
restoreCrops();
startGrowthTicker();
startTimerTicker();
window.addEventListener('load', buildWateringCan);
