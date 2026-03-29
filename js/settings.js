// ============================================================
// settings.js — App Settings & Alert Notification System
// ============================================================

// ── App Settings ───────────────────────────────────────────
const DEFAULT_APP_SETTINGS = {
  dateFormat: 'DMY', // 'DMY' = DD/MM, 'MDY' = MM/DD
  timeFormat: '12h', // '12h' | '24h'
  addTimeMin: 10,    // minutes added per + click on a crop timer
};

let appSettings = Object.assign(
  {}, DEFAULT_APP_SETTINGS,
  JSON.parse(localStorage.getItem('appSettings') || '{}')
);

function saveAppSettings() {
  localStorage.setItem('appSettings', JSON.stringify(appSettings));
}


// ── Alert Settings ─────────────────────────────────────────
const DEFAULT_ALERT_SETTINGS = {
  barn:    { enabled: true, onetime: true, daily: true, weekly: true, monthly: true },
  chicken: { enabled: true, onStart: true },
  crop:    { enabled: true, onWater: true, threshold: true, thresholdMin: 30 },
};

let alertSettings = JSON.parse(localStorage.getItem('alertSettings') || 'null');
if (!alertSettings) {
  alertSettings = JSON.parse(JSON.stringify(DEFAULT_ALERT_SETTINGS));
} else {
  ['barn', 'chicken', 'crop'].forEach(k => {
    alertSettings[k] = Object.assign({}, DEFAULT_ALERT_SETTINGS[k], alertSettings[k]);
  });
}

function saveAlertSettings() {
  localStorage.setItem('alertSettings', JSON.stringify(alertSettings));
}


// ============================================================
// ALERT NOTIFICATION STACK
// ============================================================

function ensureAlertStack() {
  if (!document.getElementById('alert-stack')) {
    const stack = document.createElement('div');
    stack.id = 'alert-stack';
    document.body.appendChild(stack);
  }
}

const FLAG_FRAMES = [
  'assets/images/alert/flag-01.png',
  'assets/images/alert/flag-02.png',
  'assets/images/alert/flag-03.png',
  'assets/images/alert/flag-04.png',
  'assets/images/alert/flag-05.png',
];

function showAlert(taskName, message) {
  ensureAlertStack();
  const stack = document.getElementById('alert-stack');

  const el = document.createElement('div');
  el.className = 'alert-flag';
  el.innerHTML = `
    <img class="alert-flag-icon" src="${FLAG_FRAMES[0]}" alt="" draggable="false">
    <div class="alert-flag-content">
      <span class="alert-flag-task">${taskName}</span><span class="alert-flag-msg"> ${message}</span>
    </div>
    <button class="alert-flag-close" title="Dismiss">✕</button>
  `;

  // Animate flag at 3fps, play once and stop at final frame
  const img = el.querySelector('.alert-flag-icon');
  let frameIdx = 0;
  const animTimer = setInterval(() => {
    frameIdx++;
    if (frameIdx >= FLAG_FRAMES.length) {
      clearInterval(animTimer);
      return;
    }
    if (img.isConnected) img.src = FLAG_FRAMES[frameIdx];
    else clearInterval(animTimer);
  }, 333);
  el._animTimer = animTimer;

  el.querySelector('.alert-flag-close').addEventListener('click', () => dismissAlert(el));
  stack.appendChild(el);

  // No auto-dismiss — only removed when user clicks ✕
}

function dismissAlert(flag) {
  clearInterval(flag._animTimer);
  flag.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
  flag.style.opacity    = '0';
  flag.style.transform  = 'translateX(16px)';
  setTimeout(() => flag.remove(), 300);
}


// ============================================================
// BARN ALERTS
// ============================================================

function checkBarnAlerts() {
  if (!alertSettings.barn.enabled) return;
  const today = new Date().toDateString();
  if (localStorage.getItem('barnAlertDate') === today) return;
  localStorage.setItem('barnAlertDate', today);

  setTimeout(() => {
    if (typeof barnTasks === 'undefined') return;
    let delay = 0;
    barnTasks.forEach(task => {
      if (task.done) return;
      const rec = task.recurrence;
      const shouldAlert =
        (!rec && alertSettings.barn.onetime)             ||
        (rec === 'daily'   && alertSettings.barn.daily)  ||
        (rec === 'weekly'  && alertSettings.barn.weekly) ||
        (rec === 'monthly' && alertSettings.barn.monthly);
      if (shouldAlert) {
        setTimeout(() => showAlert(task.text, 'has spawned overnight, want to get started?'), delay);
        delay += 300;
      }
    });
  }, 600);
}


// ============================================================
// CHICKEN ALERTS
// ============================================================

function checkChickenAlerts() {
  if (!alertSettings.chicken.enabled || !alertSettings.chicken.onStart) return;
  const today = new Date().toDateString();
  if (localStorage.getItem('chickenAlertDate') === today) return;
  localStorage.setItem('chickenAlertDate', today);

  setTimeout(() => {
    const raw = JSON.parse(localStorage.getItem('chickens') || '[]');
    let delay = 0;
    raw.forEach(c => {
      setTimeout(() => showAlert(c.taskText, 'is still running around, want to check it out soon?'), delay);
      delay += 300;
    });
  }, 1200);
}


// ============================================================
// CROP ALERT HELPERS  (called from crops.js)
// ============================================================

function onCropStarted(taskText) {
  if (!alertSettings.crop.enabled || !alertSettings.crop.onWater) return;
  showAlert(taskText, 'timer has started, come back later to check the growth — go do your thing!');
}

function checkCropThresholdAlert(crop) {
  if (!alertSettings.crop.enabled || !alertSettings.crop.threshold) return;
  if (crop.done || !crop.timerEnabled || !crop.startTime) return;
  if (crop.thresholdAlerted) return;

  const pausedMs  = crop.pausedMs || 0;
  const pausedNow = (crop.paused && crop.pausedAt) ? Date.now() - crop.pausedAt : 0;
  const elapsed   = Date.now() - crop.startTime - pausedMs - pausedNow;
  const remaining = crop.totalMs - elapsed;
  const threshMs  = (alertSettings.crop.thresholdMin || 30) * 60 * 1000;

  if (crop.totalMs <= threshMs) return; // task shorter than or equal to threshold — skip
  if (remaining > 0 && remaining <= threshMs) {
    crop.thresholdAlerted = true;
    showAlert(crop.taskText, `will be ready to harvest in ${alertSettings.crop.thresholdMin} minutes, do you need more time?`);
  }
}


function _formatRespawnDate(ts) {
  const d        = new Date(ts);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (d.toDateString() === tomorrow.toDateString()) return 'tomorrow';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

// Called from barn.js when a task is added
function onBarnTaskCreated(text, recurrence) {
  if (!alertSettings.barn.enabled) return;
  const ok =
    (!recurrence          && alertSettings.barn.onetime) ||
    (recurrence === 'daily'   && alertSettings.barn.daily)   ||
    (recurrence === 'weekly'  && alertSettings.barn.weekly)  ||
    (recurrence === 'monthly' && alertSettings.barn.monthly);
  if (ok) showAlert(text, 'created.');
}

// Called from barn.js when a recurring task is checked off
function onBarnTaskCompleted(task) {
  if (!alertSettings.barn.enabled || !task.recurrence || !task.nextOccurrence) return;
  const ok =
    (task.recurrence === 'daily'   && alertSettings.barn.daily)   ||
    (task.recurrence === 'weekly'  && alertSettings.barn.weekly)  ||
    (task.recurrence === 'monthly' && alertSettings.barn.monthly);
  if (!ok) return;
  const when = _formatRespawnDate(task.nextOccurrence);
  showAlert(task.text, `has been completed! It'll respawn again ${when}.`);
}


// ============================================================
// INIT
// ============================================================

window.addEventListener('load', () => {
  ensureAlertStack();
  checkBarnAlerts();
  checkChickenAlerts();
});
