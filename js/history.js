// ============================================================
// history.js — 3-Tab Settings / History / Alerts Notebook
// Triggered by clicking #info-box.
// ============================================================


// ============================================================
// SECTION 1: HISTORY DATA
// ============================================================

let historyLog = JSON.parse(localStorage.getItem('historyLog') || '[]');

function saveHistory() {
  localStorage.setItem('historyLog', JSON.stringify(historyLog));
}

// Called by crops.js, chicken.js, and barn.js on task completion.
function addHistoryEntry(type, text) {
  const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
  const cutoff     = Date.now() - SEVEN_DAYS;
  historyLog = historyLog.filter(e => e.completedAt >= cutoff);
  historyLog.push({ id: Date.now(), type, text, completedAt: Date.now() });
  saveHistory();
}


// ============================================================
// SECTION 2: HISTORY FORMATTING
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
// SECTION 3: TAB CONTENT BUILDERS
// ============================================================

function buildHistoryContent() {
  if (window.obActive) {
    return {
      leftHTML:  `<div class="nb-title">Task Log</div><div class="nb-subtitle">Last 7 days</div><div class="nb-divider"></div><div class="nb-stat">🌾 Crops harvested &nbsp;<strong>0</strong></div><div class="nb-stat">🐔 Returned to barn &nbsp;<strong>0</strong></div><div class="nb-stat">📚 Learning tasks &nbsp;<strong>0</strong></div><div class="nb-divider"></div><div class="nb-total">Total &nbsp;<strong>0</strong> tasks</div>`,
      rightHTML: '<div class="nb-empty">Nothing completed yet.<br>Get to work! 🌱</div>',
    };
  }
  const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
  const cutoff     = Date.now() - SEVEN_DAYS;
  const recent     = historyLog
    .filter(e => e.completedAt >= cutoff)
    .sort((a, b) => b.completedAt - a.completedAt);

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

  let rightHTML = '';
  if (recent.length === 0) {
    rightHTML = '<div class="nb-empty">Nothing completed yet.<br>Get to work! 🌱</div>';
  } else {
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

const ADD_TIME_PRESETS = [5, 10, 15, 30];

function buildSettingsHTML() {
  const s   = typeof appSettings !== 'undefined' ? appSettings : {};
  const df  = s.dateFormat || 'DMY';
  const tf  = s.timeFormat || '12h';
  const atm = s.addTimeMin != null ? s.addTimeMin : 10;
  const isCustom = !ADD_TIME_PRESETS.includes(atm);
  return `
    <div class="nb-title">Settings</div>
    <div class="nb-subtitle">Display preferences</div>
    <div class="nb-divider"></div>
    <div class="nb-settings-grid">
      <div class="nb-settings-section">
        <div class="nb-settings-heading">Date Format</div>
        <label class="nb-radio-row">
          <input type="radio" name="dateFormat" value="DMY" ${df === 'DMY' ? 'checked' : ''}>
          <span>DD / MM &nbsp;<em>e.g. 25/03</em></span>
        </label>
        <label class="nb-radio-row">
          <input type="radio" name="dateFormat" value="MDY" ${df === 'MDY' ? 'checked' : ''}>
          <span>MM / DD &nbsp;<em>e.g. 03/25</em></span>
        </label>
      </div>
      <div class="nb-settings-section">
        <div class="nb-settings-heading">Time Format</div>
        <label class="nb-radio-row">
          <input type="radio" name="timeFormat" value="12h" ${tf === '12h' ? 'checked' : ''}>
          <span>12-hour &nbsp;<em>2:34 PM</em></span>
        </label>
        <label class="nb-radio-row">
          <input type="radio" name="timeFormat" value="24h" ${tf === '24h' ? 'checked' : ''}>
          <span>24-hour &nbsp;<em>14:34</em></span>
        </label>
      </div>
    </div>
    <div class="nb-divider"></div>
    <div class="nb-settings-section">
      <div class="nb-settings-heading">Add Time Amount</div>
      <div class="nb-addtime-row">
        ${ADD_TIME_PRESETS.map(m => `
          <button class="nb-addtime-btn${atm === m && !isCustom ? ' selected' : ''}" data-mins="${m}">${m} min</button>
        `).join('')}
        <button class="nb-addtime-btn${isCustom ? ' selected' : ''}" id="nb-addtime-custom-btn">Custom</button>
      </div>
      <div id="nb-addtime-custom-wrap" style="display:${isCustom ? 'flex' : 'none'};">
        <input type="number" id="nb-addtime-input" class="nb-addtime-input"
          min="1" max="120" value="${atm}"> <span class="nb-addtime-unit">min</span>
      </div>
    </div>
  `;
}

function wireSettingsInputs() {
  document.querySelectorAll('input[name="dateFormat"]').forEach(r => {
    r.addEventListener('change', () => {
      appSettings.dateFormat = r.value;
      saveAppSettings();
      if (typeof updateClock === 'function') updateClock();
    });
  });
  document.querySelectorAll('input[name="timeFormat"]').forEach(r => {
    r.addEventListener('change', () => {
      appSettings.timeFormat = r.value;
      saveAppSettings();
      if (typeof updateClock === 'function') updateClock();
    });
  });

  // Add time presets
  document.querySelectorAll('.nb-addtime-btn[data-mins]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nb-addtime-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      document.getElementById('nb-addtime-custom-wrap').style.display = 'none';
      appSettings.addTimeMin = parseInt(btn.dataset.mins);
      saveAppSettings();
    });
  });

  // Custom button
  const customBtn  = document.getElementById('nb-addtime-custom-btn');
  const customWrap = document.getElementById('nb-addtime-custom-wrap');
  const customInput = document.getElementById('nb-addtime-input');
  if (customBtn) {
    customBtn.addEventListener('click', () => {
      document.querySelectorAll('.nb-addtime-btn').forEach(b => b.classList.remove('selected'));
      customBtn.classList.add('selected');
      customWrap.style.display = 'flex';
      customInput.focus();
    });
  }
  if (customInput) {
    customInput.addEventListener('input', () => {
      const v = parseInt(customInput.value);
      if (!isNaN(v) && v >= 1 && v <= 120) {
        appSettings.addTimeMin = v;
        saveAppSettings();
      }
    });
  }
}

function buildAlertsHTML() {
  const a = typeof alertSettings !== 'undefined' ? alertSettings : {
    barn:    { enabled: true, onetime: true, daily: true, weekly: true, monthly: true },
    chicken: { enabled: true, onStart: true },
    crop:    { enabled: true, onWater: true, threshold: true, thresholdMin: 30 },
  };

  function toggleChk(category) {
    return `<input type="checkbox" class="nb-toggle" data-category="${category}" ${a[category].enabled ? 'checked' : ''}>`;
  }
  function optChk(category, key, label) {
    const dis = !a[category].enabled;
    return `<label class="nb-check-row${dis ? ' nb-disabled' : ''}">
      <input type="checkbox" class="nb-alert-chk" data-category="${category}" data-key="${key}"
        ${a[category][key] ? 'checked' : ''} ${dis ? 'disabled' : ''}>
      <span>${label}</span>
    </label>`;
  }

  const threshDis = !a.crop.enabled || !a.crop.threshold;

  return `
    <div class="nb-title">Alerts</div>
    <div class="nb-subtitle">Notification preferences</div>
    <div class="nb-divider"></div>

    <div class="nb-alert-section">
      <div class="nb-alert-header">
        ${toggleChk('barn')}
        <span class="nb-alert-icon">📚</span>
        <span class="nb-alert-label">Barn Tasks</span>
      </div>
      <div class="nb-alert-opts" id="barn-alert-opts">
        ${optChk('barn', 'onetime', 'One-time tasks (daily reminder)')}
        ${optChk('barn', 'daily',   'Daily recurring tasks')}
        ${optChk('barn', 'weekly',  'Weekly tasks (on respawn)')}
        ${optChk('barn', 'monthly', 'Monthly tasks (on respawn)')}
      </div>
    </div>

    <div class="nb-divider"></div>

    <div class="nb-alert-section">
      <div class="nb-alert-header">
        ${toggleChk('chicken')}
        <span class="nb-alert-icon">🐔</span>
        <span class="nb-alert-label">Chicken Tasks</span>
      </div>
      <div class="nb-alert-opts" id="chicken-alert-opts">
        ${optChk('chicken', 'onStart', 'Remind on app start')}
      </div>
    </div>

    <div class="nb-divider"></div>

    <div class="nb-alert-section">
      <div class="nb-alert-header">
        ${toggleChk('crop')}
        <span class="nb-alert-icon">🌾</span>
        <span class="nb-alert-label">Crop Tasks</span>
      </div>
      <div class="nb-alert-opts" id="crop-alert-opts">
        ${optChk('crop', 'onWater',   'Alert when task starts (watered)')}
        ${optChk('crop', 'threshold', 'Alert when time is running low')}
        <label class="nb-check-row nb-threshold-row${threshDis ? ' nb-disabled' : ''}">
          <span>Threshold:</span>
          <input type="number" id="nb-threshold-input" class="nb-threshold-input"
            min="5" max="240" value="${a.crop.thresholdMin}"
            ${threshDis ? 'disabled' : ''}>
          <span>min</span>
        </label>
      </div>
    </div>
  `;
}

function wireAlertsInputs() {
  // Main category toggles
  document.querySelectorAll('.nb-toggle').forEach(chk => {
    chk.addEventListener('change', () => {
      const cat = chk.dataset.category;
      alertSettings[cat].enabled = chk.checked;
      saveAlertSettings();
      const opts = document.getElementById(`${cat}-alert-opts`);
      if (opts) {
        opts.querySelectorAll('.nb-alert-chk').forEach(el => { el.disabled = !chk.checked; });
        opts.querySelectorAll('.nb-check-row').forEach(row => row.classList.toggle('nb-disabled', !chk.checked));
        if (cat === 'crop') _syncThresholdState();
      }
    });
  });

  // Individual option checkboxes
  document.querySelectorAll('.nb-alert-chk').forEach(chk => {
    chk.addEventListener('change', () => {
      const cat = chk.dataset.category;
      alertSettings[cat][chk.dataset.key] = chk.checked;
      saveAlertSettings();
      if (cat === 'crop' && chk.dataset.key === 'threshold') _syncThresholdState();
    });
  });

  // Threshold minutes input
  const ti = document.getElementById('nb-threshold-input');
  if (ti) {
    ti.addEventListener('change', () => {
      const v = parseInt(ti.value);
      if (!isNaN(v) && v >= 5 && v <= 240) {
        alertSettings.crop.thresholdMin = v;
        saveAlertSettings();
      }
    });
  }
}

function _syncThresholdState() {
  const row   = document.querySelector('.nb-threshold-row');
  const input = document.getElementById('nb-threshold-input');
  if (!row || !input) return;
  const on = alertSettings.crop.enabled && alertSettings.crop.threshold;
  row.classList.toggle('nb-disabled', !on);
  input.disabled = !on;
}


// ============================================================
// SECTION 4: NOTEBOOK OPEN / CLOSE / TABS
// ============================================================

let _activeNbTab = 'settings';

function openNotebook(tab) {
  _activeNbTab = tab || _activeNbTab;
  document.getElementById('history-overlay').classList.remove('hidden');
  _renderTab(_activeNbTab);
  document.querySelectorAll('.nb-tab').forEach(b =>
    b.classList.toggle('active', b.dataset.tab === _activeNbTab));
}

function closeNotebook() {
  document.getElementById('history-overlay').classList.add('hidden');
}

function _renderTab(tab) {
  // Hide all sections
  document.querySelectorAll('.nb-page-section').forEach(p => {
    p.style.display = (p.dataset.tab === tab) ? '' : 'none';
  });

  if (tab === 'settings') {
    const pg = document.getElementById('nb-settings-page');
    pg.innerHTML = buildSettingsHTML();
    wireSettingsInputs();
  } else if (tab === 'history') {
    const { leftHTML, rightHTML } = buildHistoryContent();
    document.getElementById('history-left-page').innerHTML  = leftHTML;
    document.getElementById('history-right-page').innerHTML = rightHTML;
  } else if (tab === 'alerts') {
    const pg = document.getElementById('nb-alerts-page');
    pg.innerHTML = buildAlertsHTML();
    wireAlertsInputs();
  }
}


// ============================================================
// SECTION 5: BUILD DOM & WIRE UP
// ============================================================

window.addEventListener('load', () => {
  const overlay = document.createElement('div');
  overlay.id        = 'history-overlay';
  overlay.className = 'hidden';
  overlay.innerHTML = `
    <div id="history-notebook">
      <button id="history-close-btn" title="Close">✕</button>

      <div id="nb-tab-bar">
        <button class="nb-tab active" data-tab="history">History</button>
        <button class="nb-tab"        data-tab="alerts">Alerts</button>
        <button class="nb-tab"        data-tab="settings">Settings</button>
      </div>

      <div id="nb-body">

        <!-- Settings -->
        <div class="nb-page-section nb-page-full" data-tab="settings" id="nb-settings-page"></div>

        <!-- History (existing left/spine/right layout) -->
        <div class="nb-page-section nb-page-history" data-tab="history" style="display:none;">
          <div class="notebook-page" id="history-left-page"></div>
          <div class="notebook-spine">
            <div class="spine-line" style="background:#cbbc87;"></div>
            <div class="spine-line" style="background:#f1da8c; flex:2;"></div>
            <div class="spine-line" style="background:#cbbc87;"></div>
          </div>
          <div class="notebook-page" id="history-right-page"></div>
        </div>

        <!-- Alerts -->
        <div class="nb-page-section nb-page-full" data-tab="alerts" id="nb-alerts-page" style="display:none;"></div>

      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.addEventListener('click', e => { if (e.target === overlay) closeNotebook(); });
  document.getElementById('history-close-btn').addEventListener('click', closeNotebook);
  document.querySelectorAll('.nb-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      _activeNbTab = btn.dataset.tab;
      _renderTab(_activeNbTab);
      document.querySelectorAll('.nb-tab').forEach(b =>
        b.classList.toggle('active', b.dataset.tab === _activeNbTab));
    });
  });

  // Render initial settings tab
  _renderTab('settings');

  // Backward-compat alias
  window.openHistoryModal = () => openNotebook('history');

  // Wire up the info-box button — opens to settings tab by default
  const infoBox = document.getElementById('info-box');
  if (infoBox) {
    infoBox.style.cursor = 'pointer';
    infoBox.addEventListener('click', () => { if (!window.obActive) openNotebook('history'); });
  }
});
