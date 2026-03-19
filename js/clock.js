// ============================================================
// clock.js — Date & Time Display Box
// ============================================================
//
// Renders a live clock on the farm map sized to 3×2 soil patches
// (142×91px). Updates every second.
//
// Format:
//   Line 1: Year          e.g. "2026"
//   Line 2: DD/MM Weekday e.g. "19/03 Thursday"
//   Line 3: 12-hour time  e.g. "2:34 PM"
// ============================================================

const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function buildClockBox() {
  const farmMap = document.getElementById('farm-map');

  const box = document.createElement('div');
  box.id = 'clock-box';
  farmMap.appendChild(box);

  updateClock();
  setInterval(updateClock, 1000);
}

function updateClock() {
  const box = document.getElementById('clock-box');
  if (!box) return;

  const now = new Date();

  const year    = now.getFullYear();
  const day     = String(now.getDate()).padStart(2, '0');
  const month   = String(now.getMonth() + 1).padStart(2, '0');
  const weekday = DAYS[now.getDay()];

  let   hours = now.getHours();
  const mins  = String(now.getMinutes()).padStart(2, '0');
  const ampm  = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;

  box.innerHTML = `
    <div class="clock-year">${year}</div>
    <div class="clock-date">${day}/${month} ${weekday}</div>
    <div class="clock-time">${hours}:${mins} ${ampm}</div>
  `;
}

window.addEventListener('load', buildClockBox);
