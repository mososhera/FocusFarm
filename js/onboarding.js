// ============================================================
// onboarding.js — First-run tutorial & ? button walkthrough
// ============================================================
//
// Triggered automatically on first visit (no 'onboardingDone' key),
// or manually via the ? box at any time.
//
// Steps:
//   1. Welcome modal
//   2. Spotlight on crop field + speech bubble
//   3. Plant-a-crop modal opens with onboarding hint injected inside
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
  // Clear any existing onboarding elements
  document.getElementById('onboard-overlay')?.remove();
  document.getElementById('ob-hint')?.remove();
  showStep1();
}

function markOnboardingDone() {
  localStorage.setItem(ONBOARD_KEY, '1');
}


// ============================================================
// STEP 1 — Welcome
// ============================================================

function showStep1() {
  const ov = makeOverlay('rgba(0,0,0,0.85)');
  ov.innerHTML = `
    <div id="ob-welcome">
      <div class="ob-welcome-emoji">🌾</div>
      <h2 class="ob-welcome-title">Welcome, Farmer!</h2>
      <p class="ob-welcome-text">
        We're going to walk you through<br>the map of this farm.
      </p>
      <button class="ob-btn-primary" id="ob-step1-next">Let's go &nbsp;→</button>
    </div>
  `;
  document.body.appendChild(ov);

  document.getElementById('ob-step1-next').addEventListener('click', () => {
    ov.remove();
    showStep2();
  });
}


// ============================================================
// STEP 2 — Crop field spotlight + speech bubble
// ============================================================

function showStep2() {
  // Pan the map to centre on the crop field
  const midX = OB_FIELD_MAP_X + OB_FIELD_W / 2;
  const midY = OB_FIELD_MAP_Y + OB_FIELD_H / 2;
  const s    = effectiveScale();
  pan.offsetX = window.innerWidth  / 2 - midX * s;
  pan.offsetY = (window.innerHeight - HEADER_H) / 2 - midY * s;
  clampPan();
  applyPan();

  // Wait for the pan to settle before drawing the spotlight
  setTimeout(() => {
    const r  = getFieldScreenRect();
    const ov = makeOverlay('transparent');
    ov.style.pointerEvents = 'none';

    // Spotlight — huge box-shadow darkens everything outside it
    const spot = document.createElement('div');
    spot.id = 'ob-spotlight';
    spot.style.cssText = `
      position: fixed;
      left:   ${r.x - 10}px;
      top:    ${r.y - 10}px;
      width:  ${r.w + 20}px;
      height: ${r.h + 20}px;
      pointer-events: none;
    `;

    // Speech bubble — positioned to the left of the crop field
    const bx = Math.max(12, r.x - 268);
    const by = r.y + r.h / 2 - 90;
    const bubble = document.createElement('div');
    bubble.id = 'ob-bubble';
    bubble.style.cssText = `
      position: fixed;
      left: ${bx}px;
      top:  ${by}px;
      width: 230px;
      pointer-events: all;
    `;
    bubble.innerHTML = `
      <div class="ob-bubble-inner">
        <p class="ob-bubble-text">
          In here you can input your
          <strong>work of the day</strong> —
          plant a crop for every task you're focusing on today.
        </p>
        <div class="ob-bubble-footer">
          <button class="ob-btn-next" id="ob-step2-next">›</button>
        </div>
        <div class="ob-bubble-arrow"></div>
      </div>
    `;

    ov.appendChild(spot);
    ov.appendChild(bubble);
    document.body.appendChild(ov);

    document.getElementById('ob-step2-next').addEventListener('click', () => {
      ov.remove();
      showStep3();
    });
  }, 450);
}


// ============================================================
// STEP 3 — Open plant modal with onboarding hint inside
// ============================================================

function showStep3() {
  // Click the first empty soil patch to open the plant modal
  const firstEmpty = [...document.querySelectorAll('.soil-patch')]
    .find(p => !p.querySelector('.crop-sprite'));
  if (firstEmpty) firstEmpty.click();

  // Watch for the modal to open, then inject guidance; watch for close to finish
  const modalOverlay = document.getElementById('modal-overlay');
  let hintInjected   = false;

  const observer = new MutationObserver(() => {
    if (!modalOverlay.classList.contains('hidden')) {
      // Modal opened — inject the hint row once
      if (!hintInjected) {
        hintInjected = true;
        const hint = document.createElement('p');
        hint.id = 'ob-modal-hint';
        hint.textContent = '👋 Pick a crop, set a duration, then click Plant Seed to begin.';
        document.getElementById('modal-body')?.appendChild(hint);
      }
    } else {
      // Modal closed — onboarding complete
      observer.disconnect();
      markOnboardingDone();
    }
  });

  observer.observe(modalOverlay, { attributes: true, attributeFilter: ['class'] });
}


// ============================================================
// HELPERS
// ============================================================

function makeOverlay(bg) {
  const el = document.createElement('div');
  el.id = 'onboard-overlay';
  el.style.cssText = `
    position: fixed;
    top: 0; left: 0;
    width: 100%; height: 100%;
    background: ${bg};
    z-index: 95;
    display: flex;
    align-items: center;
    justify-content: center;
  `;
  return el;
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
  // Wire up the ? box
  const qBox = document.getElementById('question-box');
  if (qBox) {
    qBox.style.cursor = 'pointer';
    qBox.addEventListener('click', startOnboarding);
    // Restrict click to box area, not the overflowing image
    const qImg = qBox.querySelector('img');
    if (qImg) qImg.style.pointerEvents = 'none';
  }

  // Auto-start on first visit (after map finishes rendering)
  if (!localStorage.getItem(ONBOARD_KEY)) {
    setTimeout(startOnboarding, 800);
  }
});
