// ============================================================
// decorations.js — Placeable map decorations (sunflower, etc.)
// ============================================================

const DECO_STORAGE_KEY = 'mapDecorations';
let decoData = JSON.parse(localStorage.getItem(DECO_STORAGE_KEY) || '[]');

function saveDecos() {
  localStorage.setItem(DECO_STORAGE_KEY, JSON.stringify(decoData));
}


// ============================================================
// PLACEMENT MODE
// Ghost element follows cursor; click on map to place.
// Uses capture-phase listener so it intercepts all child clicks.
// ============================================================

let _ghost        = null;
let _placementCtx = null; // { iconSrc, existingId: number|null }

function startPlacementMode(iconSrc, existingId = null) {
  closeDecoBubble();

  const ghost  = document.createElement('img');
  ghost.src    = iconSrc;
  ghost.id     = 'deco-ghost';
  ghost.draggable = false;
  document.body.appendChild(ghost);
  _ghost        = ghost;
  _placementCtx = { iconSrc, existingId };

  document.body.classList.add('placement-active');
  document.addEventListener('mousemove',  _onPlacementMove);
  document.addEventListener('keydown',    _onPlacementEscape);
  // Capture phase so we intercept clicks before barn / chicken / crop handlers
  document.getElementById('viewport').addEventListener('click', _onPlacementClick, true);
}

function _onPlacementMove(e) {
  if (!_ghost) return;
  _ghost.style.left = (e.clientX - 24) + 'px';
  _ghost.style.top  = (e.clientY - 24) + 'px';
}

function _onPlacementClick(e) {
  e.stopPropagation();

  // Convert screen → map coordinates
  const s    = effectiveScale();
  const mapX = (e.clientX - pan.offsetX) / s;
  const mapY = (e.clientY - HEADER_H - pan.offsetY) / s;

  const { iconSrc, existingId } = _placementCtx;

  if (existingId !== null) {
    // Moving an existing decoration — update stored position and recreate element
    const idx = decoData.findIndex(d => d.id === existingId);
    if (idx !== -1) {
      decoData[idx].x = mapX;
      decoData[idx].y = mapY;
      saveDecos();
      _createDecoElement(decoData[idx]);
    }
  } else {
    // Brand-new decoration
    const id = Date.now();
    const d  = { id, iconSrc, x: mapX, y: mapY };
    decoData.push(d);
    saveDecos();
    _createDecoElement(d);
  }

  _endPlacementMode();
}

function _onPlacementEscape(e) {
  if (e.key === 'Escape') {
    // If moving an existing item and user escapes, put it back
    const { existingId, iconSrc } = _placementCtx;
    if (existingId !== null) {
      const d = decoData.find(d => d.id === existingId);
      if (d) _createDecoElement(d);
    }
    _endPlacementMode();
  }
}

function _endPlacementMode() {
  if (_ghost) { _ghost.remove(); _ghost = null; }
  _placementCtx = null;
  document.body.classList.remove('placement-active');
  document.removeEventListener('mousemove',  _onPlacementMove);
  document.removeEventListener('keydown',    _onPlacementEscape);
  document.getElementById('viewport').removeEventListener('click', _onPlacementClick, true);
}


// ============================================================
// DECORATION ELEMENTS
// ============================================================

function _createDecoElement(d) {
  const farmMap = document.getElementById('farm-map');
  const el      = document.createElement('img');
  el.src           = d.iconSrc;
  el.className     = 'deco-item';
  el.draggable     = false;
  el.dataset.id    = String(d.id);
  el.style.left    = (d.x - 24) + 'px';
  el.style.top     = (d.y - 24) + 'px';

  el.addEventListener('click', (e) => {
    e.stopPropagation();
    _openDecoBubble(el, d.id, d.iconSrc);
  });

  farmMap.appendChild(el);
  return el;
}

function _restoreDecorations() {
  decoData.forEach(d => _createDecoElement(d));
}


// ============================================================
// BUBBLE (move / remove)
// ============================================================

let _activeBubble = null;

function _openDecoBubble(el, id, iconSrc) {
  closeDecoBubble();

  const rect   = el.getBoundingClientRect();
  const bubble = document.createElement('div');
  bubble.id    = 'deco-bubble';
  bubble.innerHTML = `
    <button class="deco-bubble-btn" id="deco-move-btn">Move</button>
    <button class="deco-bubble-btn deco-remove-btn" id="deco-remove-btn">Remove</button>
  `;

  // Position above the item; clamp so it stays on screen
  const bw = 160;
  const bh = 44;
  let bx = rect.left + rect.width / 2 - bw / 2;
  let by = rect.top - bh - 10;
  bx = Math.max(8, Math.min(window.innerWidth  - bw - 8, bx));
  by = Math.max(8, Math.min(window.innerHeight - bh - 8, by));
  bubble.style.left  = bx + 'px';
  bubble.style.top   = by + 'px';

  document.body.appendChild(bubble);
  _activeBubble = bubble;

  document.getElementById('deco-move-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    closeDecoBubble();
    el.remove(); // remove from map; will be recreated on drop
    startPlacementMode(iconSrc, id);
  });

  document.getElementById('deco-remove-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    closeDecoBubble();
    _removeDeco(el, id);
  });

  // Click outside closes bubble
  setTimeout(() => {
    document.addEventListener('click', closeDecoBubble, { once: true });
  }, 0);
}

function closeDecoBubble() {
  if (_activeBubble) { _activeBubble.remove(); _activeBubble = null; }
}


// ============================================================
// REMOVE + POOF ANIMATION
// ============================================================

function _removeDeco(el, id) {
  el.classList.add('deco-poof');
  el.addEventListener('animationend', () => el.remove(), { once: true });
  decoData = decoData.filter(d => d.id !== id);
  saveDecos();
}


// ============================================================
// INIT
// ============================================================

window.addEventListener('load', _restoreDecorations);
