// ============================================================
// app.js — Main Entry Point
// ============================================================
//
// Controls (Figma-style trackpad):
//   Two-finger drag  → pan   (wheel event, ctrlKey = false)
//   Two-finger pinch → zoom  (wheel event, ctrlKey = true)
//
// Zoom widget (bottom-right corner):
//   "+" button       → zoom in 10%  (centred on viewport)
//   Vertical slider  → drag to any zoom level
//
// All three inputs share the same setUserZoom() function so zoom
// state is always in sync.
// ============================================================


// ============================================================
// SECTION 1: DOM REFERENCES & CONSTANTS
// ============================================================

const mapWorld = document.getElementById('map-world');
const farmMap  = document.getElementById('farm-map');
const viewport = document.getElementById('viewport');

const HEADER_H = 56;   // must match #header height in style.css
const MAP_W    = 1640; // must match #farm-map CSS width
const MAP_H    = 1750; // must match #farm-map CSS height


// ============================================================
// SECTION 2: SCALE & PAN STATE
// ============================================================

//
// baseScale — computed on load/resize so the map covers the full
//             viewport (like CSS cover). Recalculated on resize.
//
// userZoom  — multiplier the user controls (pinch / button / slider).
//             Range [MIN_ZOOM … MAX_ZOOM].
//             MIN_ZOOM = 1  →  map just covers the screen  (slider 0%)
//             MAX_ZOOM = 5  →  maximum zoom-in             (slider 100%)
//
// effectiveScale() = baseScale × userZoom
//
let baseScale = 1;
let userZoom  = 1;

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

function effectiveScale() { return baseScale * userZoom; }

// Convert between the slider's 0–100 range and the userZoom value
function pctToZoom(pct) { return MIN_ZOOM + (pct / 100) * (MAX_ZOOM - MIN_ZOOM); }
function zoomToPct(zoom) { return (zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM) * 100; }

// pan.offsetX/Y: translation (screen pixels) of the map's top-left corner
const pan = { offsetX: 0, offsetY: 0 };

// Always false — no click-drag panning, so barn/chicken/crop click guards
// never need to fire. Kept so those files don't break.
window.hasDragged = false;


// ============================================================
// SECTION 3: APPLY / CLAMP
// ============================================================

function applyPan() {
  const s = effectiveScale();
  // transform-origin: 0 0 (CSS) means scale anchors to top-left,
  // keeping offsetX/Y as plain screen-pixel values.
  mapWorld.style.transform = `translate(${pan.offsetX}px, ${pan.offsetY}px) scale(${s})`;
}

function clampPan() {
  const viewW   = window.innerWidth;
  const viewH   = window.innerHeight - HEADER_H;
  const scaledW = MAP_W * effectiveScale();
  const scaledH = MAP_H * effectiveScale();
  // Map must always cover the viewport — no background bleed
  pan.offsetX = Math.min(0, Math.max(viewW - scaledW, pan.offsetX));
  pan.offsetY = Math.min(0, Math.max(viewH - scaledH, pan.offsetY));
}


// ============================================================
// SECTION 4: UNIFIED ZOOM SETTER
// ============================================================

//
// setUserZoom(newZoom, pivotX, pivotY)
//
// The single function all zoom inputs call.
// pivotX/Y is the screen point that should stay fixed during the zoom
// (cursor for pinch, viewport centre for button/slider).
//
// Fixed-point zoom math:
//   A point on the map at screen position (px, py) satisfies:
//     px = offsetX + mapX * scale
//   After scale change, to keep px unchanged:
//     newOffsetX = px - (px - offsetX) * (newScale / oldScale)
//
function setUserZoom(newZoom, pivotX, pivotY) {
  const oldScale = effectiveScale();
  userZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, newZoom));
  const ratio = effectiveScale() / oldScale;

  pan.offsetX = pivotX - (pivotX - pan.offsetX) * ratio;
  pan.offsetY = pivotY - (pivotY - pan.offsetY) * ratio;

  clampPan();
  applyPan();
  syncZoomWidget();
}

// Returns the centre of the map viewport (used by button & slider)
function viewCentre() {
  return {
    x: window.innerWidth / 2,
    y: (window.innerHeight - HEADER_H) / 2,
  };
}


// ============================================================
// SECTION 5: ZOOM WIDGET SYNC
// ============================================================

//
// syncZoomWidget() pushes the current userZoom into the slider.
// Called after every zoom change so the slider always reflects reality.
// The null-check lets centreMap() call this before the DOM is ready.
//
function syncZoomWidget() {
  const pct = Math.round(zoomToPct(userZoom));
  const slider = document.getElementById('zoom-slider');
  const label  = document.getElementById('zoom-label');
  if (slider) slider.value = pct;
  if (label)  label.textContent = pct + '%';
}


// ============================================================
// SECTION 6: WHEEL EVENT (TRACKPAD PAN + PINCH ZOOM)
// ============================================================

viewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (window.obLockMap) return;

  if (e.ctrlKey) {
    // PINCH → zoom toward the cursor
    // macOS reports pinch-out (zoom in) as negative deltaY
    const zoomFactor = 1 - e.deltaY * 0.008;
    setUserZoom(
      userZoom * zoomFactor,
      e.clientX,
      e.clientY - HEADER_H,
    );
  } else {
    // TWO-FINGER DRAG → pan (deltaX/Y are already in screen pixels)
    pan.offsetX -= e.deltaX;
    pan.offsetY -= e.deltaY;
    clampPan();
    applyPan();
  }

}, { passive: false });


// ============================================================
// SECTION 7: ZOOM WIDGET EVENT LISTENERS
// ============================================================

window.addEventListener('load', () => {
  const zoomInBtn = document.getElementById('zoom-in-btn');
  const zoomSlider = document.getElementById('zoom-slider');

  // "+" button — step zoom in by 10% of the slider range
  zoomInBtn.addEventListener('click', () => {
    const c = viewCentre();
    setUserZoom(pctToZoom(zoomToPct(userZoom) + 10), c.x, c.y);
  });

  // "−" button — step zoom out by 10% of the slider range
  document.getElementById('zoom-out-btn').addEventListener('click', () => {
    const c = viewCentre();
    setUserZoom(pctToZoom(zoomToPct(userZoom) - 10), c.x, c.y);
  });

  // Slider — live update as the thumb is dragged
  zoomSlider.addEventListener('input', () => {
    const c = viewCentre();
    setUserZoom(pctToZoom(Number(zoomSlider.value)), c.x, c.y);
  });
});


// ============================================================
// SECTION 8: INITIALISE / RESIZE
// ============================================================

// Default view: 20% on the slider, centred between the barn and the crop field.
// Barn centre ≈ map (479, 205)  Crops centre ≈ map (1002, 440)  → midpoint (740, 322)
const DEFAULT_ZOOM    = 1.8;   // pctToZoom(20) = 1 + 0.2 × 4 = 1.8
const DEFAULT_FOCUS_X = 740;   // map-space x to keep at viewport centre
const DEFAULT_FOCUS_Y = 322;   // map-space y to keep at viewport centre

function centreMap() {
  const viewW = window.innerWidth;
  const viewH = window.innerHeight - HEADER_H;

  baseScale = Math.max(viewW / MAP_W, viewH / MAP_H);
  userZoom  = DEFAULT_ZOOM;

  // Pan so DEFAULT_FOCUS lands at the viewport centre
  pan.offsetX = viewW / 2 - DEFAULT_FOCUS_X * effectiveScale();
  pan.offsetY = viewH / 2 - DEFAULT_FOCUS_Y * effectiveScale();
  clampPan();
  applyPan();
  syncZoomWidget();
}

// Scale the fixed UI panel (clock/money/weather/zoom) with browser window width.
// Reference width is 1440px (full size). Clamps between 0.5 and 1.
function updateUIScale() {
  const scale = Math.min(1, Math.max(0.5, window.innerWidth / 1440));
  document.documentElement.style.setProperty('--ui-scale', scale);
}

window.addEventListener('load', () => { centreMap(); updateUIScale(); });
window.addEventListener('resize', () => { centreMap(); updateUIScale(); });


// ============================================================
// SECTION 9: TOOLTIP POSITIONING
// ============================================================
//
// .modal-tooltip uses position:fixed to escape the modal's
// overflow:auto clipping. We set its coordinates on hover so it
// always appears just below and to the right of the ? button.
//
document.addEventListener('mouseover', (e) => {
  const btn = e.target.closest('.modal-help-btn');
  if (!btn) return;
  const tooltip = btn.querySelector('.modal-tooltip');
  if (!tooltip) return;
  const rect = btn.getBoundingClientRect();
  tooltip.style.top  = (rect.bottom + 8) + 'px';
  tooltip.style.left = rect.left + 'px';
});
