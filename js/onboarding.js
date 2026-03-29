// ============================================================
// onboarding.js — First-run tutorial & ? button walkthrough
// ============================================================

const ONBOARD_KEY = 'onboardingDone';

// Crop field map coordinates — mirrors crops.js constants
const OB_FIELD_MAP_X = 880;
const OB_FIELD_MAP_Y = 280;
const OB_FIELD_W     = 245;  // GRID_COLS(5) × CELL_W(49)
const OB_FIELD_H     = 314;  // 2 × GRID_ROWS(3) × CELL_H(48) + GROUP_GAP(30) − PATCH_GAP(5)


// ============================================================
// ENTRY POINT
// ============================================================

function startOnboarding() {
  window.obActive = true;
  clearOnboarding();
  showStep1();
}

function clearOnboarding() {
  document.querySelectorAll('.ob-el').forEach(el => el.remove());
}

function markOnboardingDone() {
  localStorage.setItem(ONBOARD_KEY, '1');
}

function exitOnboarding() {
  window.obActive = false;
  setZoomDisabled(false);
  clearOnboarding();
  UI.hide();
  markOnboardingDone();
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
    ov.remove();
    showStep2();
  });
  document.getElementById('ob-step1-exit').addEventListener('click', exitOnboarding);
}


// ============================================================
// STEP 2 — Crop field spotlight with soft-edge mask + bubble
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

  // Pan the map to centre on the crop field
  const midX = OB_FIELD_MAP_X + OB_FIELD_W / 2;
  const midY = OB_FIELD_MAP_Y + OB_FIELD_H / 2;
  const s    = effectiveScale();
  pan.offsetX = window.innerWidth  / 2 - midX * s;
  pan.offsetY = (window.innerHeight - HEADER_H) / 2 - midY * s;
  clampPan();
  applyPan();

  setTimeout(() => {
    const r = getFieldScreenRect();

    // ── 1. Dark overlay with soft rectangular mask ──────────
    const overlay = makeSoftRectOverlay(r, 95);
    document.body.appendChild(overlay);

    // ── 2. Pulsing glow ring over the crop field ─────────────
    const spot = document.createElement('div');
    spot.id = 'ob-spotlight';
    spot.className = 'ob-el';
    spot.style.cssText = `
      position: fixed;
      left:   ${r.x - 8}px;
      top:    ${r.y - 8}px;
      width:  ${r.w + 16}px;
      height: ${r.h + 16}px;
      z-index: 96;
      pointer-events: none;
      border-radius: 4px;
    `;
    document.body.appendChild(spot);

    // ── 3. Speech bubble ─────────────────────────────────────
    const bx = Math.max(12, r.x - 268);
    const by = r.y + r.h / 2 - 90;
    const bubble = makeBubble(bx, by, 230, `
      In the soil patches, you can plant a seed (literally) of a task
      you want to complete within a certain time frame.
    `, 'right', 'ob-step2-next');
    document.body.appendChild(bubble);

    document.getElementById('ob-step2-next').addEventListener('click', () => {
      setZoomDisabled(false);
      clearOnboarding();
      showStep3();
    });
  }, 450);
}


// ============================================================
// STEP 3 — Open plant modal, spotlight task input field
// ============================================================

function showStep3() {
  const firstEmpty = [...document.querySelectorAll('.soil-patch')]
    .find(p => !p.querySelector('.crop-sprite'));

  const modalOverlay = document.getElementById('modal-overlay');
  let triggered = false;

  function triggerSpotlight() {
    if (triggered) return;
    triggered = true;
    observer.disconnect();
    setTimeout(showStep3Spotlight, 100);
  }

  // Observe BEFORE clicking so we don't miss the synchronous class change
  const observer = new MutationObserver(() => {
    if (!modalOverlay.classList.contains('hidden')) triggerSpotlight();
  });
  observer.observe(modalOverlay, { attributes: true, attributeFilter: ['class'] });

  if (firstEmpty) firstEmpty.click();

  // Fallback: modal may have opened synchronously before observer could fire
  if (!modalOverlay.classList.contains('hidden')) triggerSpotlight();
}

function showStep3Spotlight() {
  const input = document.getElementById('crop-task-input');
  if (!input) return;
  const r = input.getBoundingClientRect();

  document.body.appendChild(makeGlowRing(r, 200));

  const bx = r.left;
  const by = r.bottom + 16;
  const bubble = makeBubble(bx, by, 260, `
    Type your <strong>task name</strong> here —
    what are you working on today?
  `, 'up', 'ob-step3-next');
  document.body.appendChild(bubble);

  document.getElementById('ob-step3-next').addEventListener('click', () => {
    clearOnboarding();
    showStep4();
  });
}


// ============================================================
// STEP 4 — Spotlight plant type buttons
// ============================================================

function showStep4() {
  const plantOptions = document.querySelector('.plant-options');
  if (!plantOptions) return;
  const r = plantOptions.getBoundingClientRect();

  document.body.appendChild(makeGlowRing(r, 200));

  const bx = r.left;
  const by = Math.min(r.bottom + 16, window.innerHeight - 180);
  const bubble = makeBubble(bx, by, 280, `
    Choose a crop based on <strong>how long the task will take</strong>.
    Longer, harder tasks sell for more money when harvested!
  `, 'up', 'ob-step4-next');
  document.body.appendChild(bubble);

  document.getElementById('ob-step4-next').addEventListener('click', () => {
    clearOnboarding();
    showStep4b();
  });
}


// ============================================================
// STEP 4b — Spotlight time options
// ============================================================

function showStep4b() {
  const timeContainer = document.getElementById('time-options-container');
  if (!timeContainer) return;
  const r = timeContainer.getBoundingClientRect();

  document.body.appendChild(makeGlowRing(r, 200));

  // Bubble above if too close to bottom, otherwise below
  const spaceBelow = window.innerHeight - r.bottom;
  const bx = r.left;
  let bubble;
  if (spaceBelow >= 160) {
    bubble = makeBubble(bx, r.bottom + 16, 280, `
      Pick a <strong>preset time frame</strong> that matches your task,
      or choose <strong>Custom</strong> to enter your own duration.
    `, 'up', 'ob-step4b-next');
  } else {
    bubble = makeBubble(bx, r.top - 130, 280, `
      Pick a <strong>preset time frame</strong> that matches your task,
      or choose <strong>Custom</strong> to enter your own duration.
    `, 'down', 'ob-step4b-next');
  }
  document.body.appendChild(bubble);

  document.getElementById('ob-step4b-next').addEventListener('click', () => {
    clearOnboarding();
    showStep4c();
  });
}


// ============================================================
// STEP 4c — Spotlight notes / checklist section
// ============================================================

function showStep4c() {
  const notesSection = document.querySelector('.notes-section');
  if (!notesSection) return;
  const r = notesSection.getBoundingClientRect();

  document.body.appendChild(makeGlowRing(r, 200));

  const spaceBelow = window.innerHeight - r.bottom;
  const bx = Math.max(8, r.left - 290);
  const by = r.top + r.height / 2 - 80;
  const bubble = makeBubble(bx, by, 270, `
    Use <strong>Notes</strong> to add context, links, or thoughts.<br><br>
    Switch to <strong>Checklist</strong> to break your task into
    smaller steps you can tick off as you go!
  `, 'right', 'ob-step4c-next');
  document.body.appendChild(bubble);

  document.getElementById('ob-step4c-next').addEventListener('click', () => {
    clearOnboarding();
    UI.hide();
    setTimeout(showStep5, 400);
  });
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

  // Bubble to the left of the money box
  const bw = 260;
  const bx = Math.max(8, r.left - bw - 20);
  const by = r.top + r.height / 2 - 80;
  const bubble = makeBubble(bx, by, bw, `
    Money earned from harvests can be used to
    <strong>upgrade your farm animals</strong>,
    decorate them, and unlock more features in the future!
  `, 'right', 'ob-step5-done', '✓');
  document.body.appendChild(bubble);

  document.getElementById('ob-step5-done').addEventListener('click', () => {
    window.obActive = false;
    clearOnboarding();
    markOnboardingDone();
  });
}


// ============================================================
// HELPERS
// ============================================================

// Soft rectangular dark overlay with a transparent window over `rect`.
// rect can be either { x, y, w, h } or a DOMRect { left, top, right, bottom }.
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
    left:   ${l - 4}px;
    top:    ${t - 4}px;
    width:  ${w + 8}px;
    height: ${h + 8}px;
    z-index: ${zIndex};
    pointer-events: none;
    border-radius: 6px;
  `;
  return ring;
}

// Speech bubble. arrowDir: 'right' | 'up' | 'down'
function makeBubble(x, y, width, bodyHtml, arrowDir, btnId, btnLabel = '›') {
  const arrowClass = arrowDir === 'up'   ? 'ob-bubble-arrow ob-bubble-arrow-up'
                   : arrowDir === 'down' ? 'ob-bubble-arrow ob-bubble-arrow-down'
                   : 'ob-bubble-arrow';
  const bubble = document.createElement('div');
  bubble.className = 'ob-el';
  bubble.style.cssText = `
    position: fixed;
    left: ${x}px;
    top:  ${y}px;
    width: ${width}px;
    z-index: 201;
  `;
  bubble.innerHTML = `
    <div class="ob-bubble-inner">
      <p class="ob-bubble-text">${bodyHtml}</p>
      <div class="ob-bubble-footer">
        <button class="ob-btn-exit">exit</button>
        <button class="ob-btn-next" id="${btnId}">${btnLabel}</button>
      </div>
      <div class="${arrowClass}"></div>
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
