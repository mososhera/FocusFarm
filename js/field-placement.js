// ============================================================
// field-placement.js — 1×5 soil plot purchase & grid placement
// ============================================================
//
// When the user buys a 1×5 Soil Plot from the shop, startFieldPlacement()
// activates a Stardew-style ghost preview that follows the cursor.
//
// The ghost snaps to the same 49×48 cell grid as the existing crop
// field and turns green/red based on collision with static objects,
// previously placed groups, and decorations.
//
// On click (green only) the group is persisted to localStorage under
// 'extraFields' and 5 new .soil-patch elements are appended directly
// to #farm-map.  They share the full crop lifecycle with the original
// 30 patches — same plant / water / harvest code, same cropData array.
//
// DATA:
//   localStorage 'extraFields':
//     [ { id, mapX, mapY, baseIndex }, ... ]
//   cropData (crops.js): extended beyond index 29 as needed.
// ============================================================

const EXTRA_FIELDS_KEY = 'extraFields';

// Ghost is 5 patches wide and 1 patch tall — matches the existing field cell size.
// Re-uses constants from crops.js: PATCH_W(44), PATCH_H(43), PATCH_GAP(5),
// CELL_W(49), CELL_H(48), FIELD_MAP_X(880), FIELD_MAP_Y(280), TOTAL_PATCHES(30).

const FP_COLS    = 5;
const FP_GHOST_W = FP_COLS * PATCH_W + (FP_COLS - 1) * PATCH_GAP; // 240px
const FP_GHOST_H = PATCH_H;                                          // 43px

// Minimum gap between the ghost and any obstacle (px, map coords)
const FP_PAD = 8;

// Static obstacles in farm-map coordinates {x, y, w, h}
// Derived from CSS (#barn) and chicken.js constants.
const FP_OBSTACLES = [
  { x: 400,  y: 118, w: 158, h: 175 }, // Barn
  { x: 258,  y: 243, w: 427, h: 490 }, // Chicken pen + fence
  { x: 880,  y: 280, w: 240, h: 313 }, // Existing crop field (2 groups)
  { x: 1140, y: 210, w:  78, h: 116 }, // Wood stump
];

let _fpGhost = null;
let _fpSnapX = 0;
let _fpSnapY = 0;
let _fpValid = false;


// ── Grid snap ─────────────────────────────────────────────────────────────────
// Aligns to the same 49×48 grid as the built-in crop field so new plots
// line up with existing columns when placed adjacent.

function _fpSnap(rawX, rawY) {
  const col = Math.round((rawX - FIELD_MAP_X) / CELL_W);
  const row = Math.round((rawY - FIELD_MAP_Y) / CELL_H);
  return { x: FIELD_MAP_X + col * CELL_W, y: FIELD_MAP_Y + row * CELL_H };
}


// ── Collision detection ───────────────────────────────────────────────────────

function _fpOverlaps(ax, ay, aw, ah, bx, by, bw, bh) {
  return !(ax + aw + FP_PAD <= bx || bx + bw + FP_PAD <= ax ||
           ay + ah + FP_PAD <= by || by + bh + FP_PAD <= ay);
}

function _fpIsValid(x, y) {
  const w = FP_GHOST_W, h = FP_GHOST_H;

  // Must be inside the map
  if (x < 0 || y < 0 || x + w > 1640 || y + h > 1750) return false;

  // Static objects
  for (const o of FP_OBSTACLES) {
    if (_fpOverlaps(x, y, w, h, o.x, o.y, o.w, o.h)) return false;
  }

  // Previously placed extra fields
  const saved = JSON.parse(localStorage.getItem(EXTRA_FIELDS_KEY) || '[]');
  for (const g of saved) {
    if (_fpOverlaps(x, y, w, h, g.mapX, g.mapY, FP_GHOST_W, FP_GHOST_H)) return false;
  }

  // Placed decorations (decoData is the live array from decorations.js)
  if (typeof decoData !== 'undefined') {
    for (const d of decoData) {
      // deco elements are centred at (d.x, d.y), rendered as 48×48
      if (_fpOverlaps(x, y, w, h, d.x - 24, d.y - 24, 48, 48)) return false;
    }
  }

  return true;
}


// ── Ghost element ─────────────────────────────────────────────────────────────
// Lives inside #farm-map so the CSS transform (pan + zoom) positions it
// correctly in map space without any manual screen→map conversion.

function _fpMakeGhost() {
  const ghost = document.createElement('div');
  ghost.id = 'fp-ghost';
  // Flex row of 5 soil-patch cells
  ghost.style.cssText = `
    position: absolute;
    width:  ${FP_GHOST_W}px;
    height: ${FP_GHOST_H}px;
    display: flex;
    gap: ${PATCH_GAP}px;
    pointer-events: none;
    z-index: 60;
    box-sizing: content-box;
  `;

  // Colour-tint overlay (sits above the cells via z-index)
  const ov = document.createElement('div');
  ov.id = 'fp-ghost-ov';
  ov.style.cssText = 'position:absolute; inset:0; pointer-events:none; z-index:10;';
  ghost.appendChild(ov);

  for (let i = 0; i < FP_COLS; i++) {
    const cell = document.createElement('div');
    cell.style.cssText = `
      width:  ${PATCH_W}px;
      height: ${PATCH_H}px;
      background-image: url('assets/images/terrain/soil-patch.png');
      background-size: 100% 100%;
      image-rendering: pixelated;
      flex-shrink: 0;
      opacity: 0.85;
    `;
    ghost.appendChild(cell);
  }

  document.getElementById('farm-map').appendChild(ghost);
  return ghost;
}

function _fpTint(valid) {
  if (!_fpGhost) return;
  const ov = document.getElementById('fp-ghost-ov');
  if (valid) {
    _fpGhost.style.outline = '2px solid rgba(80,220,80,0.9)';
    if (ov) ov.style.background = 'rgba(80,220,80,0.18)';
  } else {
    _fpGhost.style.outline = '2px solid rgba(220,60,60,0.9)';
    if (ov) ov.style.background = 'rgba(220,60,60,0.32)';
  }
}


// ── Event handlers ─────────────────────────────────────────────────────────────

function _fpOnMove(e) {
  if (!_fpGhost) return;
  const s    = effectiveScale();
  // Centre the ghost on the cursor in map space, then snap
  const rawX = (e.clientX           - pan.offsetX) / s - FP_GHOST_W / 2;
  const rawY = (e.clientY - HEADER_H - pan.offsetY) / s - FP_GHOST_H / 2;
  const { x, y } = _fpSnap(rawX, rawY);
  _fpSnapX = x;
  _fpSnapY = y;
  _fpGhost.style.left = x + 'px';
  _fpGhost.style.top  = y + 'px';
  _fpValid = _fpIsValid(x, y);
  _fpTint(_fpValid);
}

function _fpOnClick(e) {
  e.stopPropagation();
  if (!_fpValid) return; // red = blocked

  const saved     = JSON.parse(localStorage.getItem(EXTRA_FIELDS_KEY) || '[]');
  const baseIndex = TOTAL_PATCHES + saved.length * FP_COLS;
  const group     = { id: Date.now(), mapX: _fpSnapX, mapY: _fpSnapY, baseIndex };

  saved.push(group);
  localStorage.setItem(EXTRA_FIELDS_KEY, JSON.stringify(saved));

  _fpBuildGroup(group);
  _fpEnd();
}

function _fpOnKey(e) {
  if (e.key === 'Escape') _fpEnd();
}


// ── Start / end ───────────────────────────────────────────────────────────────

function startFieldPlacement() {
  _fpGhost = _fpMakeGhost();
  document.body.classList.add('placement-active');
  document.addEventListener('mousemove', _fpOnMove);
  document.addEventListener('keydown',   _fpOnKey);
  document.getElementById('viewport').addEventListener('click', _fpOnClick, true);

  const hint = document.createElement('div');
  hint.id = 'fp-hint';
  hint.textContent = 'Click to place your soil plot  •  Escape to cancel';
  document.body.appendChild(hint);
}

function _fpEnd() {
  if (_fpGhost) { _fpGhost.remove(); _fpGhost = null; }
  document.getElementById('fp-hint')?.remove();
  document.body.classList.remove('placement-active');
  document.removeEventListener('mousemove', _fpOnMove);
  document.removeEventListener('keydown',   _fpOnKey);
  document.getElementById('viewport')?.removeEventListener('click', _fpOnClick, true);
}


// ── Build DOM for one placed group ────────────────────────────────────────────

function _fpBuildGroup(group) {
  // Extend cropData so indices baseIndex…baseIndex+4 exist
  const needed = group.baseIndex + FP_COLS;
  while (cropData.length < needed) cropData.push(null);
  saveCropData();

  const farmMap = document.getElementById('farm-map');

  for (let col = 0; col < FP_COLS; col++) {
    const idx  = group.baseIndex + col;
    const mapX = group.mapX + col * CELL_W; // CELL_W = patch + gap = 49px
    const mapY = group.mapY;

    const patch = document.createElement('div');
    patch.className        = 'soil-patch';
    patch.dataset.index    = String(idx);
    patch.style.left       = mapX + 'px';
    patch.style.top        = mapY + 'px';
    patch.style.backgroundImage = "url('assets/images/terrain/soil-patch.png')";

    const dark = document.createElement('div');
    dark.className = 'soil-dark-overlay';
    patch.appendChild(dark);

    patch.addEventListener('click', () => {
      if (window.hasDragged) return;
      handlePatchClick(idx, patch);
    });

    farmMap.appendChild(patch);

    // Restore any saved crop on this patch
    if (cropData[idx]) {
      updateCropSprite(idx);
      if (cropData[idx].timerEnabled) updateCropTimer(idx);
    }
  }
}


// ── Restore on page load ──────────────────────────────────────────────────────

function _fpRestore() {
  const saved = JSON.parse(localStorage.getItem(EXTRA_FIELDS_KEY) || '[]');
  saved.forEach(_fpBuildGroup);
}

window.addEventListener('load', _fpRestore);
