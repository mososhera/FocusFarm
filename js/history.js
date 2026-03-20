// ============================================================
// history.js — Completed Task History Log
// ============================================================
//
// Logs every completed task (crop harvest, chicken return, barn tick)
// and keeps entries for up to 7 days. Triggered by clicking #info-box.
// ============================================================


// ============================================================
// SECTION 1: DATA
// ============================================================

let historyLog = JSON.parse(localStorage.getItem('historyLog') || '[]');

function saveHistory() {
  localStorage.setItem('historyLog', JSON.stringify(historyLog));
}

// Called by crops.js, chicken.js, and barn.js on task completion.
// type: 'crop' | 'chicken' | 'barn'
function addHistoryEntry(type, text) {
  const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
  const cutoff     = Date.now() - SEVEN_DAYS;

  // Prune old entries before adding
  historyLog = historyLog.filter(e => e.completedAt >= cutoff);
  historyLog.push({ id: Date.now(), type, text, completedAt: Date.now() });
  saveHistory();
}


// ============================================================
// SECTION 2: FORMATTING HELPERS
// ============================================================

function formatEntryDate(timestamp) {
  const d         = new Date(timestamp);
  const today     = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (d.toDateString() === today.toDateString())     return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatEntryTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
}

const TYPE_ICON = { crop: '🌾', chicken: '🐔', barn: '📚' };


// ============================================================
// SECTION 3: BUILD NOTEBOOK CONTENT
// ============================================================

function buildNotebookContent() {
  const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
  const cutoff     = Date.now() - SEVEN_DAYS;
  const recent     = historyLog
    .filter(e => e.completedAt >= cutoff)
    .sort((a, b) => b.completedAt - a.completedAt);

  // ── Left page: summary ───────────────────────────────────────
  const cropCount    = recent.filter(e => e.type === 'crop').length;
  const chickenCount = recent.filter(e => e.type === 'chicken').length;
  const barnCount    = recent.filter(e => e.type === 'barn').length;

  const leftHTML = `
    <div class="nb-title">Task Log</div>
    <div class="nb-subtitle">Last 7 days</div>
    <div class="nb-divider"></div>
    <div class="nb-stat">🌾 Crops harvested &nbsp;<strong>${cropCount}</strong></div>
    <div class="nb-stat">🐔 Returned to barn &nbsp;<strong>${chickenCount}</strong></div>
    <div class="nb-stat">📚 Learning tasks &nbsp;<strong>${barnCount}</strong></div>
    <div class="nb-divider"></div>
    <div class="nb-total">Total &nbsp;<strong>${recent.length}</strong> tasks</div>
  `;

  // ── Right page: entries grouped by date ────────────────────
  let rightHTML = '';

  if (recent.length === 0) {
    rightHTML = '<div class="nb-empty">Nothing completed yet.<br>Get to work! 🌱</div>';
  } else {
    // Group by formatted date label
    const groups = {};
    recent.forEach(e => {
      const key = formatEntryDate(e.completedAt);
      if (!groups[key]) groups[key] = [];
      groups[key].push(e);
    });

    Object.entries(groups).forEach(([date, entries]) => {
      rightHTML += `<div class="nb-date-group">${date}</div>`;
      entries.forEach(e => {
        rightHTML += `
          <div class="nb-entry">
            <span class="nb-entry-icon">${TYPE_ICON[e.type]}</span>
            <span class="nb-entry-text">${e.text}</span>
            <span class="nb-entry-time">${formatEntryTime(e.completedAt)}</span>
          </div>`;
      });
    });
  }

  return { leftHTML, rightHTML };
}


// ============================================================
// SECTION 4: OPEN / CLOSE
// ============================================================

function openHistoryModal() {
  const overlay  = document.getElementById('history-overlay');
  const leftPage = document.getElementById('history-left-page');
  const rightPage= document.getElementById('history-right-page');

  const { leftHTML, rightHTML } = buildNotebookContent();
  leftPage.innerHTML  = leftHTML;
  rightPage.innerHTML = rightHTML;

  overlay.classList.remove('hidden');
}

function closeHistoryModal() {
  document.getElementById('history-overlay').classList.add('hidden');
}


// ============================================================
// SECTION 5: BUILD DOM & WIRE UP
// ============================================================

window.addEventListener('load', () => {
  // Build the notebook overlay once
  const overlay = document.createElement('div');
  overlay.id        = 'history-overlay';
  overlay.className = 'hidden';
  overlay.innerHTML = `
    <div id="history-notebook">
      <button id="history-close-btn" title="Close">✕</button>

      <!-- Left page -->
      <div class="notebook-page" id="history-left-page"></div>

      <!-- Book spine: three vertical lines -->
      <div class="notebook-spine">
        <div class="spine-line" style="background:#cbbc87;"></div>
        <div class="spine-line" style="background:#f1da8c; flex:2;"></div>
        <div class="spine-line" style="background:#cbbc87;"></div>
      </div>

      <!-- Right page -->
      <div class="notebook-page" id="history-right-page"></div>
    </div>
  `;
  document.body.appendChild(overlay);

  // Close when clicking the dark backdrop
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeHistoryModal();
  });
  document.getElementById('history-close-btn').addEventListener('click', closeHistoryModal);

  // Wire up the info-box button
  const infoBox = document.getElementById('info-box');
  if (infoBox) {
    infoBox.style.cursor = 'pointer';
    infoBox.addEventListener('click', openHistoryModal);
  }
});
