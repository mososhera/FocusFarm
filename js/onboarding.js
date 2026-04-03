// ============================================================
// onboarding.js — First-run tutorial & ? button walkthrough
// ============================================================

const ONBOARD_KEY = 'onboardingDone';

// The single soil patch used for the demo crop throughout onboarding
const OB_PATCH_INDEX = 0;

// Fenced pen map coordinates (mirrors chicken.js fence constants)
const OB_PEN_MAP_X = 258;   // TL_X
const OB_PEN_MAP_Y = 243;   // TOP_Y = BARN_BOTTOM
const OB_PEN_MAP_W = 413;   // TR_X(671) − TL_X(258)
const OB_PEN_MAP_H = 454;   // SIDE_BOTTOM_Y(697) − TOP_Y(243)

// Barn map coordinates (mirrors CSS #barn left/top/width/height)
const OB_BARN_MAP_X = 400;
const OB_BARN_MAP_Y = 118;
const OB_BARN_MAP_W = 158;
const OB_BARN_MAP_H = 175;

// Demo chicken Chicken instance (steps 7b–7e)
let _obDemoChicken = null;

// ID of the demo barn task added in step 8b; cleaned up on finish/exit
let _obDemoBarnTaskId = null;

// Navigation history stack — each entry is a function to re-show the previous step
let _obNavStack = [];

// Holds whatever was at OB_PATCH_INDEX before the demo was planted.
// undefined  = save never taken (demo was never planted)
// null       = patch was empty before the demo
// object     = deep copy of the original crop
let _obSavedCrop = undefined;

// Crop field map coordinates — mirrors crops.js constants
const OB_FIELD_MAP_X = 880;
const OB_FIELD_MAP_Y = 280;
const OB_FIELD_W     = 245;  // GRID_COLS(5) × CELL_W(49)
const OB_FIELD_H     = 314;

// Watering can home position — mirrors CAN_HOME_MAP_X/Y in crops.js
const OB_CAN_MAP_X = 1147;
const OB_CAN_MAP_Y = 205;

// Where the can should hover to water the demo patch (map coords)
const OB_CAN_WATER_MAP_X = OB_FIELD_MAP_X + 10;
const OB_CAN_WATER_MAP_Y = OB_FIELD_MAP_Y - 20;


// ============================================================
// ENTRY POINT
// ============================================================

function startOnboarding() {
  window.obActive = true;
  _obNavStack = [];
  clearOnboarding();
  _obApplyGlobalHide();
  showStep1();
}

// Persistent hide — not an ob-el, so it survives clearOnboarding() calls.
// Hides all user task content (chickens, barn lights, crop content) for the
// entire duration of onboarding so the demo plays on a clean map.
function _obApplyGlobalHide() {
  if (document.getElementById('ob-global-hide')) return;
  const s = document.createElement('style');
  s.id = 'ob-global-hide';
  s.textContent = `
    .chicken,
    .barn-pane,
    .soil-patch .crop-sprite,
    .soil-patch .crop-label,
    .soil-patch .crop-timer { visibility: hidden !important; }
    .task-list { display: none !important; }
  `;
  document.head.appendChild(s);
}

// Un-hides the demo patch on top of the global hide.
// Applied from step 4d onwards so the seeded/growing/done demo crop is visible.
function _obShowDemoPatch() {
  if (document.getElementById('ob-show-demo')) return;
  const s = document.createElement('style');
  s.id = 'ob-show-demo';
  s.textContent = `
    .soil-patch[data-index="${OB_PATCH_INDEX}"] .crop-sprite,
    .soil-patch[data-index="${OB_PATCH_INDEX}"] .crop-label,
    .soil-patch[data-index="${OB_PATCH_INDEX}"] .crop-timer { visibility: visible !important; }
  `;
  document.head.appendChild(s);
}

function _obRemoveGlobalHide() {
  ['ob-global-hide', 'ob-show-demo'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.remove();
  });
}

function clearOnboarding() {
  document.querySelectorAll('.ob-el').forEach(el => el.remove());
}

function markOnboardingDone() {
  localStorage.setItem(ONBOARD_KEY, '1');
}

// Called on skip path. Removes the demo crop and restores the original one (if any).
function _obCleanupDemoCrop() {
  if (typeof cropData === 'undefined') return;
  if (_obSavedCrop === undefined) return; // demo was never planted
  cropData[OB_PATCH_INDEX] = _obSavedCrop; // null if patch was empty; original crop otherwise
  saveCropData();
  updateCropSprite(OB_PATCH_INDEX);
  _obSavedCrop = undefined;
}

function exitOnboarding() {
  window.obActive = false;
  setZoomDisabled(false);
  clearOnboarding();
  _obRemoveGlobalHide();
  UI.hide();
  markOnboardingDone();
  _obCleanupDemoCrop();
  _obCleanupDemoChicken();
  _obCleanupDemoBarnTask();
  document.querySelectorAll('#pen-interior img[src*="egg"]').forEach(el => el.remove());
  const can = document.getElementById('watering-can');
  if (can && typeof returnCanToStump === 'function') returnCanToStump(can);
}


// ============================================================
// STEP 1 — Welcome
// ============================================================

function showStep1() {
  const ov = document.createElement('div');
  ov.className = 'ob-el';
  ov.style.cssText = `
    position: fixed; top: 0; left: 0;
    width: 100%; height: 100%;
    background: rgba(0,0,0,0.85);
    z-index: 95;
    display: flex; align-items: center; justify-content: center;
  `;
  ov.innerHTML = `
    <div id="ob-welcome">
      <div class="ob-welcome-emoji">🌾</div>
      <h2 class="ob-welcome-title">Welcome farmer!</h2>
      <p class="ob-welcome-text">
        We're going to walk you through<br>the map of this farm.
      </p>
      <button class="ob-btn-primary" id="ob-step1-next">Let's go <span class="ob-btn-arrow">→</span></button>
      <button class="ob-btn-exit" id="ob-step1-exit">OK, skip tour</button>
    </div>
  `;
  document.body.appendChild(ov);

  document.getElementById('ob-step1-next').addEventListener('click', () => {
    _obNavStack.push(showStep1);
    ov.remove();
    showStep2();
  });
  document.getElementById('ob-step1-exit').addEventListener('click', exitOnboarding);
}


// ============================================================
// STEP 2 — Crop field spotlight (bare soil only)
// ============================================================

function setZoomDisabled(disabled) {
  window.obLockMap = disabled;
  ['zoom-in-btn', 'zoom-out-btn', 'zoom-slider'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = disabled;
  });
}

function showStep2() {
  setZoomDisabled(true);

  // Pan to centre on the crop field
  const midX = OB_FIELD_MAP_X + OB_FIELD_W / 2;
  const midY = OB_FIELD_MAP_Y + OB_FIELD_H / 2;
  const s    = effectiveScale();
  pan.offsetX = window.innerWidth  / 2 - midX * s;
  pan.offsetY = (window.innerHeight - HEADER_H) / 2 - midY * s;
  clampPan();
  applyPan();

  setTimeout(() => {
    const r = getFieldScreenRect();

    document.body.appendChild(makeSoftRectOverlay(r, 95));

    const spot = document.createElement('div');
    spot.className = 'ob-el';
    spot.style.cssText = `
      position: fixed;
      left: ${r.x - 8}px; top: ${r.y - 8}px;
      width: ${r.w + 16}px; height: ${r.h + 16}px;
      z-index: 96; pointer-events: none; border-radius: 4px;
    `;
    document.body.appendChild(spot);

    const bx = Math.max(12, r.x - 268);
    const by = r.y + r.h / 2 - 90;
    const bubble = makeBubble(bx, by, 230, `
      In the soil patches, you can plant a seed (literally) of a task
      you want to complete within a certain time frame.
    `, 'right', 'ob-step2-next');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);
    _obAddSkipButton(bubble, () => { setZoomDisabled(false); showStep5(); }, showStep2);

    document.getElementById('ob-step2-next').addEventListener('click', () => {
      _obNavStack.push(() => { UI.hide(); showStep2(); });
      setZoomDisabled(false);
      clearOnboarding();
      showStep3();
    });
  }, 450);
}


// ============================================================
// STEP 3 — Open plant modal; spotlight task input
// ============================================================

function showStep3() {
  // Prefer OB_PATCH_INDEX; fall back to any empty patch
  const patches = [...document.querySelectorAll('.soil-patch')];
  const target  = patches.find(p =>
    parseInt(p.dataset.index) === OB_PATCH_INDEX && !p.querySelector('.crop-sprite')
  ) || patches.find(p => !p.querySelector('.crop-sprite'));

  const modalOverlay = document.getElementById('modal-overlay');
  let triggered = false;

  function triggerSpotlight() {
    if (triggered) return;
    triggered = true;
    observer.disconnect();
    setTimeout(showStep3Spotlight, 100);
  }

  const observer = new MutationObserver(() => {
    if (!modalOverlay.classList.contains('hidden')) triggerSpotlight();
  });
  observer.observe(modalOverlay, { attributes: true, attributeFilter: ['class'] });

  if (target) target.click();
  if (!modalOverlay.classList.contains('hidden')) triggerSpotlight();
}

function showStep3Spotlight() {
  const input = document.getElementById('crop-task-input');
  if (!input) return;

  _obFreezeModalBody();

  const r  = input.getBoundingClientRect();
  document.body.appendChild(makeGlowRing(r, 200));

  const bx = r.left;
  const by = r.bottom + 16;
  const bubble = makeBubble(bx, by, 260, `
    Type your <strong>task name</strong> here —
    what are you working on today?
  `, 'up', 'ob-step3-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step3-next').addEventListener('click', () => {
    _obNavStack.push(showStep3Spotlight);
    clearOnboarding();
    showStep4();
  });
}


// ============================================================
// STEP 4 — Plant type (disabled, view only)
// ============================================================

function showStep4() {
  const plantOptions = document.querySelector('.plant-options');
  if (!plantOptions) return;

  _obFreezeModalBody();

  const r  = plantOptions.getBoundingClientRect();
  document.body.appendChild(makeGlowRing(r, 200));

  const bx = r.left;
  const by = Math.min(r.bottom + 16, window.innerHeight - 180);
  const bubble = makeBubble(bx, by, 280, `
    Choose a crop based on <strong>how long the task will take</strong>.
    Longer, harder tasks sell for more money when harvested!
  `, 'up', 'ob-step4-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step4-next').addEventListener('click', () => {
    _obNavStack.push(showStep4);
    clearOnboarding();
    showStep4b();
  });
}


// ============================================================
// STEP 4b — Time options (disabled, view only)
// ============================================================

function showStep4b() {
  const timeContainer = document.getElementById('time-options-container');
  if (!timeContainer) return;

  _obFreezeModalBody();

  const r          = timeContainer.getBoundingClientRect();
  const spaceBelow = window.innerHeight - r.bottom;
  document.body.appendChild(makeGlowRing(r, 200));

  const bx     = r.left;
  const bubble = spaceBelow >= 160
    ? makeBubble(bx, r.bottom + 16, 280, `
        Pick a <strong>preset time frame</strong> that matches your task,
        or choose <strong>Custom</strong> to enter your own duration.
      `, 'up', 'ob-step4b-next')
    : makeBubble(bx, r.top - 130, 280, `
        Pick a <strong>preset time frame</strong> that matches your task,
        or choose <strong>Custom</strong> to enter your own duration.
      `, 'down', 'ob-step4b-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step4b-next').addEventListener('click', () => {
    _obNavStack.push(showStep4b);
    clearOnboarding();
    showStep4c();
  });
}


// ============================================================
// STEP 4c — Notes / checklist (disabled, view only)
// Then plants a demo crop and closes the modal.
// ============================================================

function showStep4c() {
  const notesSection = document.querySelector('.notes-section');
  if (!notesSection) return;

  _obFreezeModalBody();

  const r  = notesSection.getBoundingClientRect();
  document.body.appendChild(makeGlowRing(r, 200));

  const bx = Math.max(8, r.left - 290);
  const by = r.top + r.height / 2 - 80;
  const bubble = makeBubble(bx, by, 270, `
    Use <strong>Notes</strong> to add context, links, or thoughts.<br><br>
    Switch to <strong>Checklist</strong> to break your task into
    smaller steps you can tick off as you go!
  `, 'right', 'ob-step4c-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step4c-next').addEventListener('click', () => {
    _obNavStack.push(() => { openCropInfoModal(OB_PATCH_INDEX); _obFreezeModalBody(); setTimeout(showStep4c, 120); });
    clearOnboarding();

    // Save whatever is already at this patch so we can restore it later
    _obSavedCrop = (typeof cropData !== 'undefined' && cropData[OB_PATCH_INDEX])
      ? JSON.parse(JSON.stringify(cropData[OB_PATCH_INDEX]))
      : null;

    // Plant a demo crop at OB_PATCH_INDEX (10 min so the timer looks realistic)
    cropData[OB_PATCH_INDEX] = {
      type:      'turnip',
      taskText:  'Focus session',
      totalMs:   10 * 60 * 1000,
      startTime: null,
      stageIndex: 0,
      done:      false,
      watered:   false,
      note:      '',
      checklist: [],
    };
    saveCropData();
    updateCropSprite(OB_PATCH_INDEX);
    activePatchIndex = OB_PATCH_INDEX;

    UI.hide();
    setTimeout(showStep4d, 400);
  });
}


// ============================================================
// STEP 4d — Watering can spotlight; then auto-animate drag
// Only the demo patch (with seed) is visible during this step.
// ============================================================

function showStep4d() {
  setZoomDisabled(true);

  // Reveal the demo patch (global hide suppresses all others)
  _obShowDemoPatch();

  // Pan to show both the watering can and the demo patch
  const midX = (OB_CAN_MAP_X + OB_FIELD_MAP_X + 22) / 2;
  const midY = (OB_CAN_MAP_Y + OB_FIELD_MAP_Y + 22) / 2;
  const s    = effectiveScale();
  pan.offsetX = window.innerWidth  / 2 - midX * s;
  pan.offsetY = (window.innerHeight - HEADER_H) / 2 - midY * s;
  clampPan();
  applyPan();

  setTimeout(() => {
    const can = document.getElementById('watering-can');
    if (!can) { _showStep4eFallback(); return; }

    const r      = can.getBoundingClientRect();
    const cx     = r.left + r.width  / 2;
    const cy     = r.top  + r.height / 2;
    const radius = Math.max(r.width, r.height) / 2 + 24;

    document.body.appendChild(makeCircularOverlay(cx, cy, radius, 95));
    document.body.appendChild(makeCircularGlowRing(cx, cy, radius, 96));

    const bx = Math.max(8, cx - radius - 272);
    const by = Math.max(8, cy - 80);
    const bubble = makeBubble(bx, by, 252, `
      This is your <strong>watering can</strong>.<br><br>
      Drag it onto a planted crop to water the seed and kick off your task!
    `, 'right', 'ob-step4d-next');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step4d-next').addEventListener('click', () => {
      _obNavStack.push(showStep4d);
      clearOnboarding();
      _obAnimateCanToPatch();
    });
  }, 450);
}

// Smoothly move the can from its stump to above the demo patch,
// then open the water modal.
function _obAnimateCanToPatch() {
  const can = document.getElementById('watering-can');
  if (!can) { _showStep4eFallback(); return; }

  can.style.transition = 'left 1.0s ease-in-out, top 1.0s ease-in-out, transform 0.8s ease-in-out';
  can.style.left      = OB_CAN_WATER_MAP_X + 'px';
  can.style.top       = OB_CAN_WATER_MAP_Y + 'px';
  can.style.transform = 'rotate(-30deg)';
  can.style.zIndex    = '50';

  setTimeout(() => {
    can.style.transition = '';
    if (!cropData[OB_PATCH_INDEX]) { _showStep4eFallback(); return; }
    openWaterModal(OB_PATCH_INDEX, can);
    setTimeout(_showStep4eSpotlight, 120);
  }, 1100);
}


// ============================================================
// STEP 4e — Spotlight "Yes, let's grow!" button with › to trigger it
// ============================================================

function _showStep4eSpotlight() {
  const yesBtn = document.getElementById('water-yes-btn');
  if (!yesBtn) { _showStep4eFallback(); return; }

  // Disable both water-modal buttons — only exit / › can advance
  const btnFreeze = document.createElement('style');
  btnFreeze.className = 'ob-el';
  btnFreeze.textContent = '#water-yes-btn, #water-later-btn { pointer-events: none !important; }';
  document.head.appendChild(btnFreeze);

  const r  = yesBtn.getBoundingClientRect();
  document.body.appendChild(makeGlowRing(r, 210));

  const bw     = 280;
  const bx     = Math.max(8, r.left + r.width / 2 - bw / 2);
  const bubble = makeBubble(bx, r.bottom + 16, bw, `
    Water your crop to <strong>start the timer</strong> and begin growing.
  `, 'up', 'ob-step4e-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step4e-next').addEventListener('click', () => {
    _obNavStack.push(() => { UI.hide(); showStep4d(); });
    clearOnboarding();
    // Programmatically water the crop, then wait for the animation to finish
    const btn = document.getElementById('water-yes-btn');
    if (btn) btn.click();
    setTimeout(showStep4f, 1400);
  });
}

function _showStep4eFallback() {
  const bx = Math.max(8, window.innerWidth  / 2 - 160);
  const by = Math.max(8, window.innerHeight / 2 - 110);
  const bubble = makeBubble(bx, by, 320, `
    Dropping the can on a planted crop opens a window.<br><br>
    Hit <strong>Yes, let's grow!</strong> to start the timer and begin growing.
  `, 'none', 'ob-step4e-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step4e-next').addEventListener('click', () => {
    _obNavStack.push(() => showStep4d());
    clearOnboarding();
    showStep4f();
  });
}


// ============================================================
// STEP 4f — Watered patch with timer: "once started a timer…"
// ============================================================

function showStep4f() {
  const runIdx = (typeof cropData !== 'undefined')
    ? cropData.findIndex(c => c && c.timerEnabled && !c.done && c.watered !== false)
    : -1;

  if (runIdx >= 0) {
    const s = effectiveScale();
    pan.offsetX = window.innerWidth  / 2 - (OB_FIELD_MAP_X + OB_FIELD_W / 2) * s;
    pan.offsetY = (window.innerHeight - HEADER_H) / 2 - (OB_FIELD_MAP_Y + OB_FIELD_H / 2) * s;
    clampPan();
    applyPan();

    setTimeout(() => {
      const patch   = document.querySelector(`.soil-patch[data-index="${runIdx}"]`);
      const timerEl = patch && patch.querySelector('.crop-timer');
      const target  = timerEl || patch;
      if (!target) { _showStep4fFallback(); return; }

      const r = target.getBoundingClientRect();
      document.body.appendChild(makeSoftRectOverlay(r, 95));
      document.body.appendChild(makeGlowRing(r, 96));

      const bx = Math.max(8, r.left - 272);
      const by = Math.max(8, r.top + r.height / 2 - 80);
      const bubble = makeBubble(bx, by, 252, `
        This countdown runs while your task is active.<br><br>
        Click it to <strong>pause</strong> for a break —
        click again to <strong>resume</strong> anytime!
      `, 'right', 'ob-step4f-next');
      document.body.appendChild(bubble);
      _obAddBackButton(bubble);

      document.getElementById('ob-step4f-next').addEventListener('click', () => {
        _obNavStack.push(showStep4f);
        clearOnboarding();
        showStep4f2();
      });
    }, 450);
  } else {
    _showStep4fFallback();
  }
}

function _showStep4fFallback() {
  const bx = Math.max(8, window.innerWidth  / 2 - 160);
  const by = Math.max(8, window.innerHeight / 2 - 110);
  const bubble = makeBubble(bx, by, 320, `
    Once started with a timer, a countdown appears on the crop.<br><br>
    Click it to <strong>pause</strong> for a break —
    click again to <strong>resume</strong> anytime. Your time is safe!
  `, 'none', 'ob-step4f-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step4f-next').addEventListener('click', () => {
    _obNavStack.push(showStep4f);
    clearOnboarding();
    showStep4f2();
  });
}


// ============================================================
// STEP 4f2 — "+" button: add time explanation
// ============================================================

function showStep4f2() {
  const runIdx = (typeof cropData !== 'undefined')
    ? cropData.findIndex(c => c && c.timerEnabled && !c.done && c.watered !== false)
    : -1;

  if (runIdx >= 0) {
    setTimeout(() => {
      const patch   = document.querySelector(`.soil-patch[data-index="${runIdx}"]`);
      const addBtn  = patch && patch.querySelector('.crop-timer-add');
      if (!addBtn) { _showStep4f2Fallback(); return; }

      const r = addBtn.getBoundingClientRect();
      document.body.appendChild(makeSoftRectOverlay(r, 95));
      document.body.appendChild(makeGlowRing(r, 96));

      const bx = Math.max(8, r.left - 272);
      const by = Math.max(8, r.top + r.height / 2 - 60);
      const bubble = makeBubble(bx, by, 252, `
        Click <strong>+</strong> to add more time to your task.<br><br>
        By default it adds <strong>10 minutes</strong> —
        you can change this in <strong>Settings</strong>.
      `, 'right', 'ob-step4f2-next');
      document.body.appendChild(bubble);
      _obAddBackButton(bubble);

      document.getElementById('ob-step4f2-next').addEventListener('click', () => {
        _obNavStack.push(showStep4f2);
        clearOnboarding();
        showStep4g();
      });
    }, 300);
  } else {
    _showStep4f2Fallback();
  }
}

function _showStep4f2Fallback() {
  const bx = Math.max(8, window.innerWidth  / 2 - 160);
  const by = Math.max(8, window.innerHeight / 2 - 80);
  const bubble = makeBubble(bx, by, 300, `
    Click <strong>+</strong> on the timer to add more time to your task.<br><br>
    By default it adds <strong>10 minutes</strong> —
    you can change this in <strong>Settings</strong>.
  `, 'none', 'ob-step4f2-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step4f2-next').addEventListener('click', () => {
    _obNavStack.push(showStep4f2);
    clearOnboarding();
    showStep4g();
  });
}


// ============================================================
// STEP 4g — Harvest-ready crop; "once your task is done…"
// Forces the demo crop to its final stage for the showcase.
// ============================================================

function showStep4g() {
  // Force the demo crop to its completed / final state with timer at 0:00
  if (typeof cropData !== 'undefined' && cropData[OB_PATCH_INDEX]) {
    const c   = cropData[OB_PATCH_INDEX];
    c.startTime = Date.now() - (c.totalMs + 1000); // elapsed > totalMs → 0:00
    c.pausedMs  = 0;
    c.paused    = false;
    c.done      = true;
    saveCropData();
    updateCropSprite(OB_PATCH_INDEX);
    updateCropTimer(OB_PATCH_INDEX);
  }

  const doneIdx = (typeof cropData !== 'undefined')
    ? cropData.findIndex(c => c && c.done === true)
    : -1;

  if (doneIdx >= 0) {
    const s = effectiveScale();
    pan.offsetX = window.innerWidth  / 2 - (OB_FIELD_MAP_X + OB_FIELD_W / 2) * s;
    pan.offsetY = (window.innerHeight - HEADER_H) / 2 - (OB_FIELD_MAP_Y + OB_FIELD_H / 2) * s;
    clampPan();
    applyPan();

    setTimeout(() => {
      const patch = document.querySelector(`.soil-patch[data-index="${doneIdx}"]`);
      if (!patch) { _showStep4gFallback(); return; }

      const r = patch.getBoundingClientRect();
      document.body.appendChild(makeSoftRectOverlay(r, 95));
      document.body.appendChild(makeGlowRing(r, 96));

      const bx = Math.max(8, r.left - 280);
      const by = Math.max(8, r.top + r.height / 2 - 80);
      const bubble = makeBubble(bx, by, 260, `
        Once your task is done, the crop is <strong>fully grown</strong>!<br><br>
        Click it, then hit <strong>Harvest</strong> to collect your reward and earn money.
      `, 'right', 'ob-step4g-next');
      document.body.appendChild(bubble);
      _obAddBackButton(bubble);

      document.getElementById('ob-step4g-next').addEventListener('click', () => {
        _obNavStack.push(showStep4g);
        clearOnboarding();
        _obDoHarvest();
        setTimeout(showStep5, 1200);
      });
    }, 450);
  } else {
    _showStep4gFallback();
  }
}

function _showStep4gFallback() {
  const bx = Math.max(8, window.innerWidth  / 2 - 160);
  const by = Math.max(8, window.innerHeight / 2 - 100);
  const bubble = makeBubble(bx, by, 320, `
    Once your task is done, the crop is <strong>fully grown</strong>!<br><br>
    Click it, then hit <strong>Harvest</strong> to collect your reward and earn money.
  `, 'none', 'ob-step4g-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step4g-next').addEventListener('click', () => {
    _obNavStack.push(showStep4g);
    clearOnboarding();
    _obDoHarvest();
    setTimeout(showStep5, 1200);
  });
}

// Harvest the demo crop: plays animation, adds money, removes it from the patch,
// then restores whatever crop was there before onboarding started.
function _obDoHarvest() {
  if (typeof clearCrop === 'function') {
    clearCrop(OB_PATCH_INDEX, true); // plays harvest + earn animations, calls earnMoney, clears patch
  }
  // Hide the demo-patch show-override so the restored crop stays hidden until
  // onboarding fully exits (ob-global-hide is still in effect during step 5).
  const showDemo = document.getElementById('ob-show-demo');
  if (showDemo) showDemo.remove();
  // Restore the original crop (or null if the patch was empty before onboarding)
  if (typeof cropData !== 'undefined' && _obSavedCrop !== undefined) {
    cropData[OB_PATCH_INDEX] = _obSavedCrop;
    saveCropData();
    updateCropSprite(OB_PATCH_INDEX);
    _obSavedCrop = undefined;
  }
}


// ============================================================
// STEP 5 — Spotlight money box
// ============================================================

function showStep5() {
  const moneyBox = document.getElementById('money-box');
  if (!moneyBox) { markOnboardingDone(); return; }
  const r = moneyBox.getBoundingClientRect();

  document.body.appendChild(makeSoftRectOverlay(r, 95));
  document.body.appendChild(makeGlowRing(r, 96));

  const bw = 260;
  const bx = Math.max(8, r.left - bw - 20);
  const by = r.top + r.height / 2 - 80;
  const bubble = makeBubble(bx, by, bw, `
    Money earned from harvests can be used to
    <strong>upgrade your farm animals</strong>,
    decorate them, and unlock more features in the future!
  `, 'right', 'ob-step5-done');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);
  _obAddSkipButton(bubble, () => showStep6(), showStep5);

  document.getElementById('ob-step5-done').addEventListener('click', () => {
    _obNavStack.push(showStep5);
    clearOnboarding();
    showStep6();
  });
}


// ============================================================
// STEP 6a — Spotlight the shop button
// ============================================================

function showStep6() {
  const shopBox = document.getElementById('shop-box');
  if (!shopBox) { _obFinish(); return; }

  const r = shopBox.getBoundingClientRect();
  document.body.appendChild(makeSoftRectOverlay(r, 95));
  document.body.appendChild(makeGlowRing(r, 96));

  const bw = 260;
  const bx = Math.max(8, r.left - bw - 16);
  const by = Math.max(8, r.top + r.height / 2 - 60);
  const bubble = makeBubble(bx, by, bw, `
    This is the <strong>Shop</strong> — click it anytime to browse
    what's available for your farm.
  `, 'right', 'ob-step6a-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);
  _obAddSkipButton(bubble, () => showStep7a(), showStep6);

  document.getElementById('ob-step6a-next').addEventListener('click', () => {
    _obNavStack.push(showStep6);
    clearOnboarding();
    showStep6b();
  });
}


// ============================================================
// STEP 6b — Open shop, spotlight item list
// ============================================================

function showStep6b() {
  // Open the shop (obActive=true so all items are shown regardless of owned state)
  if (typeof openShop === 'function') openShop();

  // Disable the shop's own close button and backdrop click during onboarding
  const obShopGuard = document.createElement('style');
  obShopGuard.className = 'ob-el';
  obShopGuard.textContent = '#shop-close, #shop-overlay { pointer-events: none !important; }';
  document.head.appendChild(obShopGuard);

  setTimeout(() => {
    const list = document.getElementById('shop-item-list');
    if (!list) { _obFinish(); return; }

    const r = list.getBoundingClientRect();
    // z-index must exceed #shop-overlay (110) so elements appear above it
    document.body.appendChild(makeGlowRing(r, 115));

    const bw = 280;
    const panelRight = (document.getElementById('shop-panel')?.getBoundingClientRect().right) ?? window.innerWidth;
    const bx = Math.min(r.right + 16, panelRight - bw - 8);
    const by = Math.max(8, r.top + r.height / 2 - 90);
    // makeBubble sets z-index:201 — already above the shop overlay
    const bubble = makeBubble(bx, by, bw, `
      Browse and <strong>buy items</strong> here to decorate your farm,
      add new types of farm features, and
      <strong>categorise your tasks</strong> — with more coming in the future!
    `, 'left', 'ob-step6b-done');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step6b-done').addEventListener('click', () => {
      _obNavStack.push(showStep6b);
      clearOnboarding();
      if (typeof closeShop === 'function') closeShop();
      showStep7a();
    });
  }, 120);
}


// ============================================================
// SHARED EXIT
// ============================================================

function _obFinish() {
  window.obActive = false;
  setZoomDisabled(false);
  _obRemoveGlobalHide();
  // Remove any demo egg left in the pen from the chicken farewell animation
  document.querySelectorAll('#pen-interior img[src*="egg"]').forEach(el => el.remove());
  markOnboardingDone();
}


// ============================================================
// STEP 7a — Spotlight fenced coop area
// ============================================================

function _obPenScreenRect() {
  const s = effectiveScale();
  return {
    x: OB_PEN_MAP_X * s + pan.offsetX,
    y: OB_PEN_MAP_Y * s + pan.offsetY + HEADER_H,
    w: OB_PEN_MAP_W * s,
    h: OB_PEN_MAP_H * s,
  };
}

function showStep7a() {
  const s = effectiveScale();
  pan.offsetX = window.innerWidth  / 2 - (OB_PEN_MAP_X + OB_PEN_MAP_W / 2) * s;
  pan.offsetY = (window.innerHeight - HEADER_H) / 2 - (OB_PEN_MAP_Y + OB_PEN_MAP_H / 2) * s;
  clampPan();
  applyPan();

  setTimeout(() => {
    const r  = _obPenScreenRect();
    document.body.appendChild(makeSoftRectOverlay(r, 95));
    document.body.appendChild(makeGlowRing(r, 96));

    const bw = 270;
    const bx = Math.max(8, Math.min(r.x + r.w + 20, window.innerWidth - bw - 8));
    const by = Math.max(8, r.y + r.h / 2 - 90);
    const bubble = makeBubble(bx, by, bw, `
      In the <strong>yard</strong>, you can add a chicken representing
      small thoughts or random ideas that don't need to be completed
      in any particular timeframe — things you want to
      <strong>research or explore later</strong>.
    `, 'left', 'ob-step7a-next');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);
    _obAddSkipButton(bubble, () => showStep8a());

    document.getElementById('ob-step7a-next').addEventListener('click', () => {
      _obNavStack.push(showStep7a);
      clearOnboarding();
      showStep7b();
    });
  }, 450);
}


// ============================================================
// STEP 7b — Open add-chicken modal, demo chicken spawns on >
// ============================================================

function showStep7b() {
  if (typeof openChickenModal === 'function') openChickenModal();

  // Freeze modal inputs — user watches; only the > bubble button advances
  _obFreezeModalBody();

  // Hide grey chicken option so only white chicken is shown
  const hideGrey = document.createElement('style');
  hideGrey.className = 'ob-el';
  hideGrey.textContent = '.chicken-type-btn[data-type="grey"] { display: none !important; }';
  document.head.appendChild(hideGrey);

  setTimeout(() => {
    const modalBox = document.getElementById('modal-box');
    if (!modalBox) { clearOnboarding(); _obSpawnDemoChicken(); showStep7c(); return; }

    const r  = modalBox.getBoundingClientRect();
    const bw = 260;
    const bx = Math.max(8, r.left - bw - 16);
    const by = Math.max(8, r.top + r.height / 2 - 80);
    const bubble = makeBubble(bx, by, bw, `
      <strong>What can wait until later?</strong><br><br>
      Tasks you don't have to do right now but want to
      <strong>explore later</strong>. Add notes too!
    `, 'right', 'ob-step7b-next');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step7b-next').addEventListener('click', () => {
      _obNavStack.push(showStep7b);
      clearOnboarding();
      UI.hide();
      _obSpawnDemoChicken();
      setTimeout(showStep7c, 700);
    });
  }, 120);
}

function _obSpawnDemoChicken() {
  if (typeof Chicken === 'undefined' || typeof chickenData === 'undefined') return;
  const id   = Date.now();
  const x    = 190;
  const y    = 18;
  const task = 'Something to research later...';
  chickenData.push({ id, x, y, taskText: task, note: '', type: 'white' });
  if (typeof saveChickens === 'function') saveChickens();
  _obDemoChicken = new Chicken(id, x, y, task, '', 'white');
  // Override the global hide so only this chicken is visible
  _obDemoChicken.el.style.setProperty('visibility', 'visible', 'important');
}

function _obCleanupDemoChicken() {
  if (!_obDemoChicken || typeof allChickens === 'undefined') return;
  clearTimeout(_obDemoChicken.timer);
  clearInterval(_obDemoChicken.walkInterval);
  const idx = allChickens.indexOf(_obDemoChicken);
  if (idx !== -1) allChickens.splice(idx, 1);
  if (typeof chickenData !== 'undefined') {
    chickenData = chickenData.filter(d => d.id !== _obDemoChicken.id);
    if (typeof saveChickens === 'function') saveChickens();
  }
  if (_obDemoChicken.el && _obDemoChicken.el.parentNode) _obDemoChicken.el.remove();
  _obDemoChicken = null;
}


// ============================================================
// STEP 7c — Field with one chicken, circular spotlight
// ============================================================

function showStep7c() {
  const s = effectiveScale();
  pan.offsetX = window.innerWidth  / 2 - (OB_PEN_MAP_X + OB_PEN_MAP_W / 2) * s;
  pan.offsetY = (window.innerHeight - HEADER_H) / 2 - (OB_PEN_MAP_Y + OB_PEN_MAP_H / 2) * s;
  clampPan();
  applyPan();

  setTimeout(() => {
    const chicken = _obDemoChicken;
    if (!chicken || !document.body.contains(chicken.el)) {
      _showStep7cFallback();
      return;
    }

    const r0 = chicken.el.getBoundingClientRect();
    const cx0 = r0.left + r0.width  / 2;
    const cy0 = r0.top  + r0.height / 2;
    const circOverlay = makeCircularOverlay(cx0, cy0, 46, 95);
    const circGlow    = makeCircularGlowRing(cx0, cy0, 46, 96);
    document.body.appendChild(circOverlay);
    document.body.appendChild(circGlow);

    // Keep overlay centred on the chicken as it roams
    const _obCircRadius = 46;
    const _obCircFade   = 24;
    const _obChickenTrackInterval = setInterval(() => {
      const chicken = _obDemoChicken;
      if (!chicken || !document.body.contains(chicken.el)) { clearInterval(_obChickenTrackInterval); return; }
      const cr  = chicken.el.getBoundingClientRect();
      const ncx = cr.left + cr.width  / 2;
      const ncy = cr.top  + cr.height / 2;
      const grad = `radial-gradient(circle at ${ncx}px ${ncy}px, transparent ${_obCircRadius - _obCircFade}px, black ${_obCircRadius + _obCircFade}px)`;
      circOverlay.style.webkitMaskImage = grad;
      circOverlay.style.maskImage       = grad;
      circGlow.style.left = (ncx - _obCircRadius) + 'px';
      circGlow.style.top  = (ncy - _obCircRadius) + 'px';
    }, 100);

    const bw = 270;
    const bx = Math.max(8, Math.min(cx0 + 62, window.innerWidth - bw - 8));
    const by = Math.max(8, cy0 - 80);
    const bubble = makeBubble(bx, by, bw, `
      Once a chicken is added, it will <strong>not go away</strong>
      unless you ask it to.
    `, 'left', 'ob-step7c-next');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step7c-next').addEventListener('click', () => {
      clearInterval(_obChickenTrackInterval);
      _obNavStack.push(showStep7c);
      clearOnboarding();
      showStep7d();
    });
  }, 450);
}

function _showStep7cFallback() {
  const r  = _obPenScreenRect();
  const bw = 270;
  const bx = Math.max(8, Math.min(r.x + r.w + 16, window.innerWidth - bw - 8));
  const by = Math.max(8, r.y + r.h / 2 - 60);
  const bubble = makeBubble(bx, by, bw, `
    Once a chicken is added, it will <strong>not go away</strong>
    unless you ask it to.
  `, 'left', 'ob-step7c-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);
  document.getElementById('ob-step7c-next').addEventListener('click', () => {
    _obNavStack.push(showStep7c);
    clearOnboarding();
    showStep7d();
  });
}


// ============================================================
// STEP 7d — Sell modal: instruction to send back to barn
// ============================================================

function showStep7d() {
  const chicken = _obDemoChicken;
  if (!chicken || typeof openSellModal !== 'function') {
    showStep7e();
    return;
  }

  openSellModal(chicken);

  setTimeout(() => {
    _obFreezeModalBody();

    const modalBox = document.getElementById('modal-box');
    if (!modalBox) { showStep7e(); return; }

    const sellBtn = document.getElementById('sell-confirm-btn');
    const bw = 260;
    let bx, by;
    if (sellBtn) {
      const sr = sellBtn.getBoundingClientRect();
      bx = Math.max(8, Math.min(sr.left + sr.width / 2 - bw / 2, window.innerWidth - bw - 8));
      by = sr.bottom + 12;
    } else {
      const r = modalBox.getBoundingClientRect();
      bx = Math.max(8, Math.min(r.left + r.width / 2 - bw / 2, window.innerWidth - bw - 8));
      by = r.bottom + 12;
    }
    const bubble = makeBubble(bx, by, bw, `
      You can <strong>send the chicken back to the barn</strong>
      anytime once you've finished exploring that thought.
    `, 'up', 'ob-step7d-next');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step7d-next').addEventListener('click', () => {
      _obNavStack.push(showStep7d);
      clearOnboarding();
      // Trigger the sell — plays farewell blink + walk-to-barn animation
      const sellBtn = document.getElementById('sell-confirm-btn');
      if (sellBtn) sellBtn.click();
      else if (typeof sellChicken === 'function') { sellChicken(chicken); UI.hide(); }
      _obDemoChicken = null; // already being cleaned up by sellChicken
      showStep7e();
    });
  }, 200);
}


// ============================================================
// STEP 7e — Egg reward instruction (plays over sell animation)
// ============================================================

function showStep7e() {
  const s = effectiveScale();
  pan.offsetX = window.innerWidth  / 2 - (OB_PEN_MAP_X + OB_PEN_MAP_W / 2) * s;
  pan.offsetY = (window.innerHeight - HEADER_H) / 2 - (OB_PEN_MAP_Y + OB_PEN_MAP_H / 2) * s;
  clampPan();
  applyPan();

  // Wait for pan to settle then query the egg's actual screen position
  setTimeout(() => {
    const bw  = 280;
    const bodyHtml = `
      Once you send a chicken back to the barn, it will
      <strong>lay an egg</strong> — that's your reward!<br><br>
      Click the egg to <strong>sell it</strong> and generate more income.
    `;

    const eggEl = document.querySelector('#pen-interior img[src*="egg"]');
    let bx, by, arrowDir;

    if (eggEl) {
      const er = eggEl.getBoundingClientRect();
      // Prefer placing the bubble to the right of the egg; fall back to below
      if (er.right + 20 + bw < window.innerWidth - 8) {
        bx = er.right + 20;
        by = Math.max(8, er.top + er.height / 2 - 90);
        arrowDir = 'left';
      } else {
        bx = Math.max(8, er.left + er.width / 2 - bw / 2);
        by = er.bottom + 16;
        arrowDir = 'up';
      }
    } else {
      // Fallback: right of pen
      const r = _obPenScreenRect();
      bx = Math.max(8, Math.min(r.x + r.w + 16, window.innerWidth - bw - 8));
      by = Math.max(8, r.y + r.h / 2 - 90);
      arrowDir = 'left';
    }

    const bubble = makeBubble(bx, by, bw, bodyHtml, arrowDir, 'ob-step7e-done');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step7e-done').addEventListener('click', () => {
      // Trigger the egg sell animation (same as clicking it manually)
      const eggEl = document.querySelector('#pen-interior img[src*="egg"]');
      if (eggEl) eggEl.click();
      _obNavStack.push(showStep7e);
      clearOnboarding();
      showStep8a();
    });
  }, 300);
}


// ============================================================
// STEP 8a — Spotlight barn with hover-style shine (no dark overlay)
// ============================================================

function _obBarnScreenRect() {
  const s = effectiveScale();
  return {
    x: OB_BARN_MAP_X * s + pan.offsetX,
    y: OB_BARN_MAP_Y * s + pan.offsetY + HEADER_H,
    w: OB_BARN_MAP_W * s,
    h: OB_BARN_MAP_H * s,
  };
}

function showStep8a() {
  const s = effectiveScale();
  pan.offsetX = window.innerWidth  / 2 - (OB_BARN_MAP_X + OB_BARN_MAP_W / 2) * s;
  pan.offsetY = (window.innerHeight - HEADER_H) / 2 - (OB_BARN_MAP_Y + OB_BARN_MAP_H / 2) * s;
  clampPan();
  applyPan();

  setTimeout(() => {
    // Apply hover shine directly (no dark overlay — barn shines on its own)
    const shine = document.createElement('style');
    shine.className = 'ob-el';
    shine.textContent = '#barn img { filter: brightness(1.18) drop-shadow(0 0 10px rgba(255, 200, 50, 0.75)) !important; }';
    document.head.appendChild(shine);

    const r  = _obBarnScreenRect();
    document.body.appendChild(makeGlowRing(r, 96));

    const bw = 270;
    const bx = Math.max(8, Math.min(r.x + r.w + 20, window.innerWidth - bw - 8));
    const by = Math.max(8, r.y + r.h / 2 - 90);
    const bubble = makeBubble(bx, by, bw, `
      In the <strong>barn</strong>, you can add your learning goals and tasks —
      so you always know what you're working towards.
    `, 'left', 'ob-step8a-next');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);
    _obAddSkipButton(bubble, () => showStep9a());

    document.getElementById('ob-step8a-next').addEventListener('click', () => {
      _obNavStack.push(showStep8a);
      clearOnboarding();
      showStep8b();
    });
  }, 450);
}


// ============================================================
// STEP 8b — Open barn modal, show task input + frequency choice
// ============================================================

function showStep8b() {
  if (typeof openBarnModal === 'function') openBarnModal();

  setTimeout(() => {
    _obFreezeModalBody();
    const modalBox = document.getElementById('modal-box');
    if (!modalBox) { _obAddDemoBarnTask(); setTimeout(showStep8c, 300); return; }

    const r  = modalBox.getBoundingClientRect();
    const bw = 270;
    const bx = Math.max(8, Math.min(r.right + 16, window.innerWidth - bw - 8));
    const by = Math.max(8, r.top + r.height / 2 - 100);
    const bubble = makeBubble(bx, by, bw, `
      Add a task here — it'll show up in the list for you to check off.<br><br>
      Choose <strong>one-time only</strong>, or set it to <strong>recurring</strong>
      so it reappears automatically on your schedule.
    `, 'left', 'ob-step8b-next');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step8b-next').addEventListener('click', () => {
      _obNavStack.push(showStep8b);
      clearOnboarding();
      // Reveal recurring options so the next step can spotlight them
      const recurringBtn = document.getElementById('barn-type-recurring');
      const oneTimeBtn   = document.getElementById('barn-type-onetime');
      const recurOptions = document.getElementById('barn-recur-options');
      if (recurringBtn) recurringBtn.classList.add('selected');
      if (oneTimeBtn)   oneTimeBtn.classList.remove('selected');
      if (recurOptions) recurOptions.style.display = '';
      setTimeout(showStep8b2, 80);
    });
  }, 200);
}


// ============================================================
// STEP 8b2 — Spotlight recurring sub-options (daily/weekly/monthly)
// ============================================================

function showStep8b2() {
  _obFreezeModalBody();

  setTimeout(() => {
    const modalBox = document.getElementById('modal-box');
    if (!modalBox) { _obAddDemoBarnTask(); if (typeof UI !== 'undefined') UI.hide(); setTimeout(showStep8c, 300); return; }

    const r  = modalBox.getBoundingClientRect();
    const bw = 270;
    const bx = Math.max(8, Math.min(r.right + 16, window.innerWidth - bw - 8));
    const by = Math.max(8, r.top + r.height / 2 - 100);
    const bubble = makeBubble(bx, by, bw, `
      For recurring tasks, pick how often it should come back —
      <strong>daily</strong>, <strong>weekly</strong>, or <strong>monthly</strong>.<br><br>
      Once you check it off, it reappears automatically on that schedule.
    `, 'left', 'ob-step8b2-next');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step8b2-next').addEventListener('click', () => {
      _obNavStack.push(showStep8b2);
      clearOnboarding();
      _obAddDemoBarnTask();
      if (typeof UI !== 'undefined') UI.hide();
      setTimeout(showStep8c, 400);
    });
  }, 80);
}

function _obAddDemoBarnTask() {
  if (typeof barnTasks === 'undefined') return;
  _obDemoBarnTaskId = Date.now();
  barnTasks.push({ id: _obDemoBarnTaskId, text: 'Read for 20 minutes', done: false, recurrence: null, nextOccurrence: null });
  if (typeof saveBarnTasks === 'function') saveBarnTasks();
  if (typeof updateBarnLight === 'function') updateBarnLight();
}

function _obCleanupDemoBarnTask() {
  if (_obDemoBarnTaskId === null || typeof barnTasks === 'undefined') return;
  barnTasks = barnTasks.filter(t => t.id !== _obDemoBarnTaskId);
  _obDemoBarnTaskId = null;
  if (typeof saveBarnTasks === 'function') saveBarnTasks();
  if (typeof updateBarnLight === 'function') updateBarnLight();
}


// ============================================================
// STEP 8c — Back to map, barn windows lit, explain the signal
// ============================================================

function showStep8c() {
  const s = effectiveScale();
  pan.offsetX = window.innerWidth  / 2 - (OB_BARN_MAP_X + OB_BARN_MAP_W / 2) * s;
  pan.offsetY = (window.innerHeight - HEADER_H) / 2 - (OB_BARN_MAP_Y + OB_BARN_MAP_H / 2) * s;
  clampPan();
  applyPan();

  setTimeout(() => {
    // Override the global hide so barn panes are visible for this step
    const showPanes = document.createElement('style');
    showPanes.className = 'ob-el';
    showPanes.textContent = '.barn-pane { visibility: visible !important; }';
    document.head.appendChild(showPanes);

    // Hover shine again so the barn remains highlighted
    const shine = document.createElement('style');
    shine.className = 'ob-el';
    shine.textContent = '#barn img { filter: brightness(1.18) drop-shadow(0 0 10px rgba(255, 200, 50, 0.75)) !important; }';
    document.head.appendChild(shine);

    const r  = _obBarnScreenRect();
    document.body.appendChild(makeGlowRing(r, 96));

    const bw = 270;
    const bx = Math.max(8, Math.min(r.x + r.w + 20, window.innerWidth - bw - 8));
    const by = Math.max(8, r.y + r.h / 2 - 90);
    const bubble = makeBubble(bx, by, bw, `
      Once you add a task, the <strong>barn windows light up</strong> —
      your reminder to drop in and check on your learning goals.
    `, 'left', 'ob-step8c-done');
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step8c-done').addEventListener('click', () => {
      _obNavStack.push(showStep8c);
      clearOnboarding();
      _obCleanupDemoBarnTask();
      showStep9a();
    });
  }, 450);
}


// ============================================================
// STEP 9a — Spotlight the info button
// ============================================================

function showStep9a() {
  const infoBox = document.getElementById('info-box');
  if (!infoBox) { showStep10(); return; }

  const r  = infoBox.getBoundingClientRect();
  document.body.appendChild(makeSoftRectOverlay(r, 95));
  document.body.appendChild(makeGlowRing(r, 96));

  const bw = 270;
  const bx = Math.max(8, r.left - bw - 16);
  const by = Math.max(8, r.top + r.height / 2 - 80);
  const bubble = makeBubble(bx, by, bw, `
    The <strong>info button</strong> is your farm's notebook — history,
    alerts, and settings all in one place.
  `, 'right', 'ob-step9a-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);
  _obAddSkipButton(bubble, () => showStep9ab());

  document.getElementById('ob-step9a-next').addEventListener('click', () => {
    _obNavStack.push(showStep9a);
    clearOnboarding();
    showStep9ab();
  });
}


// ============================================================
// STEP 9ab — Notebook overview bubble (before opening it)
// ============================================================

function showStep9ab() {
  const infoBox = document.getElementById('info-box');
  const r  = infoBox ? infoBox.getBoundingClientRect() : null;
  const bw = 270;
  const bx = r ? Math.max(8, r.left - bw - 16) : Math.max(8, window.innerWidth - bw - 24);
  const by = r ? Math.max(8, r.top + r.height / 2 - 90) : Math.max(8, window.innerHeight / 2 - 90);
  const bubble = makeBubble(bx, by, bw, `
    Inside the notebook you'll find three tabs:<br><br>
    <strong>History</strong> — every crop, chicken, and learning task you've completed.<br><br>
    <strong>Alerts</strong> — notifications and reminders.<br><br>
    <strong>Settings</strong> — display and timer preferences.
  `, r ? 'right' : 'none', 'ob-step9ab-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);
  _obAddSkipButton(bubble, () => {
    if (typeof closeNotebook === 'function') closeNotebook();
    showStep10();
  });

  document.getElementById('ob-step9ab-next').addEventListener('click', () => {
    _obNavStack.push(showStep9ab);
    clearOnboarding();
    showStep9b();
  });
}


// ============================================================
// STEP 9b — Open notebook → History tab
// ============================================================

function showStep9b() {
  if (typeof openNotebook === 'function') openNotebook('history');

  // Prevent user from closing the notebook during guided steps
  const freeze = document.createElement('style');
  freeze.className = 'ob-el';
  freeze.textContent = '#history-close-btn { pointer-events: none !important; opacity: 0 !important; } #history-overlay { pointer-events: none !important; }';
  document.head.appendChild(freeze);

  setTimeout(() => {
    const nb = document.getElementById('history-notebook');
    if (!nb) { showStep10(); return; }

    const r  = nb.getBoundingClientRect();
    const bw = 270;
    const bx = Math.max(8, r.left - bw - 20);
    const by = Math.max(8, r.top + r.height / 2 - 90);
    const bubble = makeBubble(bx, by, bw, `
      The <strong>History</strong> tab shows everything you've completed —
      crops harvested, chickens retired, and learning goals ticked off.
    `, 'right', 'ob-step9b-next');
    // Re-allow pointer on bubble itself
    bubble.style.pointerEvents = 'auto';
    document.body.appendChild(bubble);
    _obAddBackButton(bubble);

    document.getElementById('ob-step9b-next').addEventListener('click', () => {
      clearOnboarding();
      // Keep notebook open; switch to alerts tab
      const freeze2 = document.createElement('style');
      freeze2.className = 'ob-el';
      freeze2.textContent = '#history-close-btn { pointer-events: none !important; opacity: 0 !important; } #history-overlay { pointer-events: none !important; }';
      document.head.appendChild(freeze2);
      const alertsTab = document.querySelector('.nb-tab[data-tab="alerts"]');
      if (alertsTab) alertsTab.click();
      setTimeout(showStep9c, 80);
    });
  }, 250);
}


// ============================================================
// STEP 9c — Alerts tab
// ============================================================

function showStep9c() {
  const nb = document.getElementById('history-notebook');
  if (!nb) { showStep10(); return; }

  const r  = nb.getBoundingClientRect();
  const bw = 270;
  const bx = Math.max(8, r.left - bw - 20);
  const by = Math.max(8, r.top + r.height / 2 - 90);
  const bubble = makeBubble(bx, by, bw, `
    In <strong>Alerts</strong>, control when you get notified —
    set reminders for crops ready to harvest, chickens waiting, and more.
  `, 'right', 'ob-step9c-next');
  bubble.style.pointerEvents = 'auto';
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step9c-next').addEventListener('click', () => {
    _obNavStack.push(showStep9c);
    clearOnboarding();
    const freeze = document.createElement('style');
    freeze.className = 'ob-el';
    freeze.textContent = '#history-close-btn { pointer-events: none !important; opacity: 0 !important; } #history-overlay { pointer-events: none !important; }';
    document.head.appendChild(freeze);
    const settingsTab = document.querySelector('.nb-tab[data-tab="settings"]');
    if (settingsTab) settingsTab.click();
    setTimeout(showStep9d, 80);
  });
}


// ============================================================
// STEP 9d — Settings tab
// ============================================================

function showStep9d() {
  const nb = document.getElementById('history-notebook');
  if (!nb) { showStep10(); return; }

  const r  = nb.getBoundingClientRect();
  const bw = 270;
  const bx = Math.max(8, r.left - bw - 20);
  const by = Math.max(8, r.top + r.height / 2 - 90);
  const bubble = makeBubble(bx, by, bw, `
    In <strong>Settings</strong>, choose how dates and times display,
    and set the default minutes added each time you press
    <strong>+</strong> on a crop timer.
  `, 'right', 'ob-step9d-next');
  bubble.style.pointerEvents = 'auto';
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step9d-next').addEventListener('click', () => {
    _obNavStack.push(showStep9d);
    clearOnboarding();
    if (typeof closeNotebook === 'function') closeNotebook();
    setTimeout(showStep10, 200);
  });
}


// ============================================================
// STEP 10 — Zoom widget
// ============================================================

function showStep10() {
  const topEl    = document.getElementById('zoom-in-btn');
  const bottomEl = document.getElementById('zoom-label');
  if (!topEl || !bottomEl) { showStep11(); return; }

  // Rect spanning exactly from + button to 20% label
  const tr = topEl.getBoundingClientRect();
  const br = bottomEl.getBoundingClientRect();
  const r  = {
    x: Math.min(tr.left, br.left),
    y: tr.top,
    w: Math.max(tr.right, br.right) - Math.min(tr.left, br.left),
    h: br.bottom - tr.top,
  };
  document.body.appendChild(makeSoftRectOverlay(r, 95));
  document.body.appendChild(makeGlowRing(r, 96));

  const bw = 270;
  const bx = Math.max(8, r.x - bw - 16);
  const by = Math.max(8, r.y + r.h / 2 - 90);
  const bubble = makeBubble(bx, by, bw, `
    Use the <strong>zoom bar</strong> to zoom in and out of your farm.
    The default is 20%.<br><br>
    You can also <strong>pinch with two fingers</strong> on a trackpad
    or touchscreen to zoom.
  `, 'right', 'ob-step10-next');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);
  _obAddSkipButton(bubble, () => showStep11());

  document.getElementById('ob-step10-next').addEventListener('click', () => {
    _obNavStack.push(showStep10);
    clearOnboarding();
    showStep11();
  });
}


// ============================================================
// STEP 11 — Final step: point to ? button
// ============================================================

function showStep11() {
  const qBox = document.getElementById('question-box');
  if (!qBox) { _obFinish(); return; }

  const r  = qBox.getBoundingClientRect();
  document.body.appendChild(makeSoftRectOverlay(r, 95));
  document.body.appendChild(makeGlowRing(r, 96));

  const bw = 270;
  const bx = Math.max(8, r.left - bw - 16);
  const by = Math.max(8, r.top + r.height / 2 - 80);
  const bubble = makeBubble(bx, by, bw, `
    That's everything! If you ever want to revisit these instructions,
    just tap the <strong>? button</strong> anytime.
  `, 'right', 'ob-step11-done', '✓');
  document.body.appendChild(bubble);
  _obAddBackButton(bubble);

  document.getElementById('ob-step11-done').addEventListener('click', () => {
    clearOnboarding();
    showStepFinal();
  });
}


// ============================================================
// FINAL SPLASH — Congratulations screen
// ============================================================

function showStepFinal() {
  const ov = document.createElement('div');
  ov.className = 'ob-el';
  ov.style.cssText = `
    position: fixed; top: 0; left: 0;
    width: 100%; height: 100%;
    background: rgba(0,0,0,0.85);
    z-index: 95;
    display: flex; align-items: center; justify-content: center;
  `;
  ov.innerHTML = `
    <div id="ob-welcome">
      <div class="ob-welcome-emoji">🌾</div>
      <h2 class="ob-welcome-title">You're all set!</h2>
      <p class="ob-welcome-text">
        You now know how the farm works.<br>Time to build your own!
      </p>
      <button class="ob-btn-primary" id="ob-final-btn">Let's start building <span class="ob-btn-arrow">→</span></button>
    </div>
  `;
  document.body.appendChild(ov);

  document.getElementById('ob-final-btn').addEventListener('click', () => {
    ov.remove();
    _obFinish();
  });
}


// ============================================================
// HELPERS
// ============================================================

// Insert a "skip" button to the left of the exit button in a bubble.
// onSkip() is called after clearOnboarding() so the next step starts clean.
function _obAddSkipButton(bubble, onSkip, currentFn) {
  const footer  = bubble.querySelector('.ob-bubble-footer');
  const exitBtn = footer.querySelector('.ob-btn-exit');
  const skipBtn = document.createElement('button');
  skipBtn.className   = 'ob-btn-skip';
  skipBtn.textContent = 'skip';
  skipBtn.addEventListener('click', () => {
    if (currentFn) _obNavStack.push(currentFn);
    clearOnboarding();
    onSkip();
  });
  // Group exit + skip side-by-side with a hair of space between them
  const group = document.createElement('div');
  group.style.cssText = 'display:flex; gap:4px; align-items:center;';
  footer.insertBefore(group, exitBtn);
  group.appendChild(exitBtn);
  group.appendChild(skipBtn);
}

function _obGoBack() {
  const fn = _obNavStack.pop();
  if (fn) fn();
}

// Insert a ‹ button to the left of › in a bubble, using the nav stack.
// Only renders if there is history to go back to.
function _obAddBackButton(bubble) {
  if (_obNavStack.length === 0) return;
  const nextBtn = bubble.querySelector('.ob-btn-next');
  if (!nextBtn) return;
  const backBtn = document.createElement('button');
  backBtn.className = 'ob-btn-back';
  backBtn.textContent = '‹';
  backBtn.addEventListener('click', () => {
    clearOnboarding();
    _obGoBack();
  });
  const group = document.createElement('div');
  group.style.cssText = 'display:flex; gap:1px; align-items:center;';
  nextBtn.parentNode.insertBefore(group, nextBtn);
  group.appendChild(backBtn);
  group.appendChild(nextBtn);
}

// Freeze all interactions inside the plant modal body (inputs, buttons).
// Called at the start of each modal-spotlight step.
// Removed automatically by clearOnboarding() (it carries the ob-el class).
function _obFreezeModalBody() {
  const s = document.createElement('style');
  s.className = 'ob-el';
  s.textContent = '#modal-body { pointer-events: none !important; }';
  document.head.appendChild(s);
}

// Soft rectangular dark overlay with a transparent window over `rect`.
function makeSoftRectOverlay(rect, zIndex) {
  const fade = 18;
  const l  = rect.left  ?? rect.x;
  const t  = rect.top   ?? rect.y;
  const rr = rect.right  ?? (rect.x + rect.w);
  const b  = rect.bottom ?? (rect.y + rect.h);

  const hGrad = `linear-gradient(to right, black, black ${l - fade}px, transparent ${l + fade}px, transparent ${rr - fade}px, black ${rr + fade}px, black)`;
  const vGrad = `linear-gradient(to bottom, black, black ${t - fade}px, transparent ${t + fade}px, transparent ${b - fade}px, black ${b + fade}px, black)`;

  const overlay = document.createElement('div');
  overlay.className = 'ob-el';
  overlay.style.cssText = `
    position: fixed; top: 0; left: 0;
    width: 100%; height: 100%;
    background: rgba(0,0,0,0.82);
    z-index: ${zIndex};
    pointer-events: none;
    -webkit-mask-image: ${hGrad}, ${vGrad};
    -webkit-mask-composite: source-over;
    mask-image: ${hGrad}, ${vGrad};
    mask-composite: add;
  `;
  return overlay;
}

// Pulsing golden glow ring around `rect`.
function makeGlowRing(rect, zIndex) {
  const l = rect.left ?? rect.x;
  const t = rect.top  ?? rect.y;
  const w = rect.width  ?? rect.w;
  const h = rect.height ?? rect.h;

  const ring = document.createElement('div');
  ring.className = 'ob-el ob-glow-ring';
  ring.style.cssText = `
    position: fixed;
    left: ${l - 4}px; top: ${t - 4}px;
    width: ${w + 8}px; height: ${h + 8}px;
    z-index: ${zIndex};
    pointer-events: none;
    border-radius: 6px;
  `;
  return ring;
}

// Circular dark overlay with a soft transparent circle at (cx, cy).
function makeCircularOverlay(cx, cy, radius, zIndex) {
  const fade = 24;
  const ov   = document.createElement('div');
  ov.className = 'ob-el';
  ov.style.cssText = `
    position: fixed; top: 0; left: 0;
    width: 100%; height: 100%;
    background: rgba(0,0,0,0.82);
    z-index: ${zIndex};
    pointer-events: none;
    -webkit-mask-image: radial-gradient(circle at ${cx}px ${cy}px, transparent ${radius - fade}px, black ${radius + fade}px);
    mask-image: radial-gradient(circle at ${cx}px ${cy}px, transparent ${radius - fade}px, black ${radius + fade}px);
  `;
  return ov;
}

// Circular pulsing glow ring.
function makeCircularGlowRing(cx, cy, radius, zIndex) {
  const ring = document.createElement('div');
  ring.className = 'ob-el ob-glow-ring';
  ring.style.cssText = `
    position: fixed;
    left: ${cx - radius}px; top: ${cy - radius}px;
    width: ${radius * 2}px; height: ${radius * 2}px;
    border-radius: 50%;
    z-index: ${zIndex};
    pointer-events: none;
  `;
  return ring;
}

// Speech bubble.
// arrowDir: 'right' | 'up' | 'down' | 'none'
// btnId: string for the › button id, or null for no › button (exit only).
function makeBubble(x, y, width, bodyHtml, arrowDir, btnId, btnLabel = '›') {
  const arrowClass = arrowDir === 'up'   ? 'ob-bubble-arrow ob-bubble-arrow-up'
                   : arrowDir === 'down' ? 'ob-bubble-arrow ob-bubble-arrow-down'
                   : arrowDir === 'left' ? 'ob-bubble-arrow ob-bubble-arrow-left'
                   : arrowDir === 'none' ? ''
                   : 'ob-bubble-arrow'; // default = right-pointing (bubble is left of target)
  const arrowHtml  = arrowClass ? `<div class="${arrowClass}"></div>` : '';
  const nextHtml   = btnId
    ? `<button class="ob-btn-next" id="${btnId}">${btnLabel}</button>`
    : '';

  const bubble = document.createElement('div');
  bubble.className = 'ob-el';
  bubble.style.cssText = `
    position: fixed;
    left: ${x}px; top: ${y}px;
    width: ${width}px;
    z-index: 201;
  `;
  bubble.innerHTML = `
    <div class="ob-bubble-inner">
      <p class="ob-bubble-text">${bodyHtml}</p>
      <div class="ob-bubble-footer">
        <button class="ob-btn-exit">exit</button>
        ${nextHtml}
      </div>
      ${arrowHtml}
    </div>
  `;
  bubble.querySelector('.ob-btn-exit').addEventListener('click', exitOnboarding);
  return bubble;
}

function getFieldScreenRect() {
  const s = effectiveScale();
  return {
    x: OB_FIELD_MAP_X * s + pan.offsetX,
    y: OB_FIELD_MAP_Y * s + pan.offsetY + HEADER_H,
    w: OB_FIELD_W * s,
    h: OB_FIELD_H * s,
  };
}


// ============================================================
// INIT
// ============================================================

window.addEventListener('load', () => {
  const qBox = document.getElementById('question-box');
  if (qBox) {
    qBox.style.cursor = 'pointer';
    qBox.addEventListener('click', () => { if (!window.obActive) startOnboarding(); });
    const qImg = qBox.querySelector('img');
    if (qImg) qImg.style.pointerEvents = 'none';
  }

  if (!localStorage.getItem(ONBOARD_KEY)) {
    setTimeout(startOnboarding, 800);
  }
});
