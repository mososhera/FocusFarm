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
  clearOnboarding();
  showStep1();
}

function clearOnboarding() {
  document.querySelectorAll('.ob-el').forEach(el => el.remove());
}

function markOnboardingDone() {
  localStorage.setItem(ONBOARD_KEY, '1');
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
// STEP 2 — Crop field spotlight with soft-edge mask + bubble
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

  setTimeout(() => {
    const r  = getFieldScreenRect();

    // ── 1. Dark overlay with soft rectangular mask ──────────
    // Two linear gradients (horizontal + vertical) combined with mask-composite: add.
    // Each gradient is opaque outside the field rect and fades to transparent just inside.
    // The union (add) of both punches a soft-edged rectangular hole over the crop field.
    const fade = 18;  // px of soft-edge fade on each side
    const l = r.x, t = r.y, rr = r.x + r.w, b = r.y + r.h;
    const hGrad = `linear-gradient(to right, black, black ${l - fade}px, transparent ${l + fade}px, transparent ${rr - fade}px, black ${rr + fade}px, black)`;
    const vGrad = `linear-gradient(to bottom, black, black ${t - fade}px, transparent ${t + fade}px, transparent ${b - fade}px, black ${b + fade}px, black)`;

    const overlay = document.createElement('div');
    overlay.className = 'ob-el';
    overlay.style.cssText = `
      position: fixed; top: 0; left: 0;
      width: 100%; height: 100%;
      background: rgba(0,0,0,0.82);
      z-index: 95;
      pointer-events: none;
      -webkit-mask-image: ${hGrad}, ${vGrad};
      -webkit-mask-composite: source-over;
      mask-image: ${hGrad}, ${vGrad};
      mask-composite: add;
    `;
    document.body.appendChild(overlay);

    // ── 2. Pulsing glow ring over the crop field ─────────────
    // Separate element so it sits above the mask and is never clipped.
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
    const bx     = Math.max(12, r.x - 268);
    const by     = r.y + r.h / 2 - 90;
    const bubble = document.createElement('div');
    bubble.id = 'ob-bubble';
    bubble.className = 'ob-el';
    bubble.style.cssText = `
      position: fixed;
      left: ${bx}px;
      top:  ${by}px;
      width: 230px;
      z-index: 97;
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
    document.body.appendChild(bubble);

    document.getElementById('ob-step2-next').addEventListener('click', () => {
      clearOnboarding();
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

  // Watch for modal open → inject hint; watch for modal close → finish onboarding
  const modalOverlay = document.getElementById('modal-overlay');
  let hintInjected   = false;

  const observer = new MutationObserver(() => {
    if (!modalOverlay.classList.contains('hidden')) {
      if (!hintInjected) {
        hintInjected = true;
        const hint = document.createElement('p');
        hint.id = 'ob-modal-hint';
        hint.className = 'ob-el';
        hint.textContent = '👋 Pick a crop, set a duration, then click Plant Seed to begin.';
        document.getElementById('modal-body')?.appendChild(hint);
      }
    } else {
      observer.disconnect();
      markOnboardingDone();
    }
  });

  observer.observe(modalOverlay, { attributes: true, attributeFilter: ['class'] });
}


// ============================================================
// HELPERS
// ============================================================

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
    qBox.addEventListener('click', startOnboarding);
    const qImg = qBox.querySelector('img');
    if (qImg) qImg.style.pointerEvents = 'none';
  }

  if (!localStorage.getItem(ONBOARD_KEY)) {
    setTimeout(startOnboarding, 800);
  }
});
