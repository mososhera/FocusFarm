// ============================================================
// weather.js — Live weather widget (Open-Meteo + Geolocation)
// Two stacked boxes left of the clock: pixel art icon + °C
// ============================================================

const WEATHER_REFRESH_MS = 10 * 60 * 1000; // refresh every 10 min

// ── Pixel art helpers (16×16 canvas, scaled to 44×44 via CSS) ──

function pxFill(ctx, rects, color) {
  ctx.fillStyle = color;
  rects.forEach(([x, y, w = 1, h = 1]) => ctx.fillRect(x, y, w, h));
}

// Cloud shape at a vertical offset. Used by several icons.
function drawCloudShape(ctx, color, yo = 0) {
  pxFill(ctx, [
    [5, 2 + yo, 4, 2],   // left bump
    [8, 1 + yo, 4, 3],   // right bump (taller)
    [3, 4 + yo, 10, 4],  // wide body
    [4, 8 + yo, 8,  1],  // bottom taper
  ], color);
}

function drawSunny(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  // Body (6×6, corners trimmed)
  pxFill(ctx, [[5, 5, 6, 6]], '#f5c842');
  ctx.clearRect(5, 5, 1, 1); ctx.clearRect(10, 5, 1, 1);
  ctx.clearRect(5, 10, 1, 1); ctx.clearRect(10, 10, 1, 1);
  // Cardinal rays
  pxFill(ctx, [
    [7, 2, 2, 2], [7, 12, 2, 2],
    [2, 7, 2, 2], [12, 7, 2, 2],
  ], '#f5c842');
  // Diagonal ray pixels
  pxFill(ctx, [[3, 3], [12, 3], [3, 12], [12, 12]], '#f5c842');
}

function drawPartlyCloudy(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  // Small sun top-right
  pxFill(ctx, [[10, 1, 4, 4]], '#f5c842');
  ctx.clearRect(10, 1, 1, 1); ctx.clearRect(13, 1, 1, 1);
  ctx.clearRect(10, 4, 1, 1); ctx.clearRect(13, 4, 1, 1);
  pxFill(ctx, [[12, 0], [15, 3]], '#f5c842'); // tiny rays
  // Cloud (light grey, overlaps sun)
  drawCloudShape(ctx, '#ccc6bc', 5);
}

function drawOvercast(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  // Back cloud (darker)
  pxFill(ctx, [
    [2, 6, 12, 5], [4, 5, 5, 2], [9, 4, 4, 3],
  ], '#6a6e72');
  // Front cloud
  drawCloudShape(ctx, '#8e9296', 1);
}

function drawFoggy(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  pxFill(ctx, [
    [1, 3, 14, 2], [2, 7, 12, 2], [1, 11, 13, 2],
  ], '#9a9ea2');
  pxFill(ctx, [
    [3, 5, 10, 1], [2, 9, 11, 1],
  ], '#bcc0c4');
}

function drawRainy(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  drawCloudShape(ctx, '#5e6a78', 0);
  // Diagonal rain drops
  pxFill(ctx, [
    [2, 11], [3, 12], [4, 13], [5, 14],
    [6, 10], [7, 11], [8, 12], [9, 13],
    [11, 10], [12, 11], [13, 12],
  ], '#5b9bd5');
}

function drawSnowy(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  drawCloudShape(ctx, '#7e8e9e', 0);
  // Snowflakes as + shapes
  const S = '#c8e4f5';
  [[3, 11], [8, 12], [13, 11], [5, 14], [11, 14]].forEach(([x, y]) => {
    pxFill(ctx, [[x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]], S);
  });
}

function drawStormy(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  drawCloudShape(ctx, '#383844', 0);
  // Lightning bolt
  pxFill(ctx, [
    [8, 9, 2, 1],
    [7, 10, 2, 1],
    [6, 11, 4, 1],
    [8, 12, 2, 1],
    [7, 13, 1, 1],
    [8, 14, 1, 1],
  ], '#f5c842');
}

function drawWindy(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  pxFill(ctx, [
    [1, 3, 11, 2], [1, 7, 9, 2], [1, 11, 7, 2],
  ], '#b0bcc8');
  // Curved tips
  pxFill(ctx, [
    [12, 3], [13, 4], [10, 7], [11, 8], [8, 11], [9, 12],
  ], '#d0dce8');
}

// ── WMO weather code → icon + label ──────────────────────────

function getWeatherInfo(code, windspeed) {
  if (windspeed >= 50)                              return { label: 'Windy',    draw: drawWindy };
  if (code === 0)                                   return { label: 'Sunny',    draw: drawSunny };
  if (code <= 2)                                    return { label: 'Cloudy',   draw: drawPartlyCloudy };
  if (code === 3)                                   return { label: 'Overcast', draw: drawOvercast };
  if (code <= 48)                                   return { label: 'Foggy',    draw: drawFoggy };
  if (code <= 67 || (code >= 80 && code <= 82))     return { label: 'Rainy',   draw: drawRainy };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snowy', draw: drawSnowy };
  return { label: 'Stormy', draw: drawStormy };
}

// ── Day / night cycle ─────────────────────────────────────────

let _sunriseMs = null;
let _sunsetMs  = null;
const TRANSITION_MS = 45 * 60 * 1000; // 45-min fade window

function updateDayNightCycle() {
  const overlay = document.getElementById('day-night-overlay');
  if (!overlay || _sunriseMs === null || _sunsetMs === null) return;

  const now = Date.now();
  let opacity = 0;

  const beforeDawn  = _sunriseMs - TRANSITION_MS;
  const afterDawn   = _sunriseMs + TRANSITION_MS;
  const beforeDusk  = _sunsetMs  - TRANSITION_MS;
  const afterDusk   = _sunsetMs  + TRANSITION_MS;

  if (now <= beforeDawn || now >= afterDusk) {
    opacity = 0.6; // full night
  } else if (now >= afterDawn && now <= beforeDusk) {
    opacity = 0;   // full day
  } else if (now > beforeDawn && now < afterDawn) {
    // dawn: fade out
    opacity = 0.6 * (1 - (now - beforeDawn) / (TRANSITION_MS * 2));
  } else {
    // dusk: fade in
    opacity = 0.6 * ((now - beforeDusk) / (TRANSITION_MS * 2));
  }

  overlay.style.opacity = opacity.toFixed(3);
}

// ── DOM ───────────────────────────────────────────────────────

function buildWeatherBoxes() {
  // Day/night overlay — sits above the map (z-index 35), below header (50) and modals (100)
  const overlay = document.createElement('div');
  overlay.id = 'day-night-overlay';
  document.body.appendChild(overlay);

  const iconBox = document.createElement('div');
  iconBox.id = 'weather-icon-box';
  const canvas = document.createElement('canvas');
  canvas.id     = 'weather-canvas';
  canvas.width  = 16;
  canvas.height = 16;
  iconBox.appendChild(canvas);
  document.body.appendChild(iconBox);

  const tempBox = document.createElement('div');
  tempBox.id = 'weather-temp-box';
  tempBox.innerHTML = '<div class="weather-temp">--°</div>';
  document.body.appendChild(tempBox);
}

function updateWeatherUI(temp, code, windspeed) {
  const info   = getWeatherInfo(code, windspeed);
  const canvas = document.getElementById('weather-canvas');
  const tempEl = document.querySelector('.weather-temp');
  if (!canvas || !tempEl) return;

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  info.draw(ctx);

  tempEl.textContent = `${Math.round(temp)}°C`;
}

async function fetchWeather(lat, lon) {
  try {
    const url  = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=sunrise,sunset&timezone=auto&forecast_days=1`;
    const res  = await fetch(url);
    const data = await res.json();
    const w    = data.current_weather;
    updateWeatherUI(w.temperature, w.weathercode, w.windspeed);

    if (data.daily) {
      _sunriseMs = new Date(data.daily.sunrise[0]).getTime();
      _sunsetMs  = new Date(data.daily.sunset[0]).getTime();
      updateDayNightCycle();
    }
  } catch (_) {
    // silently fail — widget shows -- if offline
  }
}

function initWeather() {
  buildWeatherBoxes();
  if (!navigator.geolocation) return;

  function update() {
    navigator.geolocation.getCurrentPosition(
      pos  => fetchWeather(pos.coords.latitude, pos.coords.longitude),
      _err => {} // permission denied — leave widget at default
    );
  }

  update();
  setInterval(update, WEATHER_REFRESH_MS);
  setInterval(updateDayNightCycle, 60 * 1000);
}

window.addEventListener('load', initWeather);

// TEMP PREVIEW — remove after review
window.addEventListener('load', () => {
  setTimeout(() => {
    const overlay = document.getElementById('day-night-overlay');
    if (!overlay) return;
    overlay.style.transition = 'opacity 3s linear';
    overlay.style.opacity = '0.6';
    setTimeout(() => {
      overlay.style.transition = 'opacity 5s linear';
      overlay.style.opacity = '0';
      setTimeout(() => { overlay.style.transition = 'opacity 120s linear'; }, 5000);
    }, 30000);
  }, 1000);
});
