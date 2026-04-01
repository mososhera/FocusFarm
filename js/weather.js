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

function drawMoon(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  ctx.imageSmoothingEnabled = false;
  // Full circle
  ctx.fillStyle = '#e8e4c0';
  ctx.beginPath();
  ctx.arc(7, 8, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Punch out inner circle offset up-right to carve the crescent
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(9.5, 6.5, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

function drawMoonCloudy(ctx) {
  ctx.clearRect(0, 0, 16, 16);
  ctx.imageSmoothingEnabled = false;
  // Small crescent in upper-right corner
  ctx.fillStyle = '#e8e4c0';
  ctx.beginPath();
  ctx.arc(10, 4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(11.5, 3, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // Night cloud (slightly darker than day cloud)
  drawCloudShape(ctx, '#5e6470', 5);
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

function getWeatherInfo(code, windspeed, isNight = false) {
  if (windspeed >= 50)  return { label: 'Windy',       draw: drawWindy };
  if (isNight) {
    if (code === 0)     return { label: 'Clear night',  draw: drawMoon };
    if (code <= 2)      return { label: 'Cloudy night', draw: drawMoonCloudy };
  }
  if (code === 0)                                   return { label: 'Sunny',    draw: drawSunny };
  if (code <= 2)                                    return { label: 'Cloudy',   draw: drawPartlyCloudy };
  if (code === 3)                                   return { label: 'Overcast', draw: drawOvercast };
  if (code <= 48)                                   return { label: 'Foggy',    draw: drawFoggy };
  if (code <= 67 || (code >= 80 && code <= 82))     return { label: 'Rainy',   draw: drawRainy };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snowy', draw: drawSnowy };
  return { label: 'Stormy', draw: drawStormy };
}

// ── Sunrise / sunset state ────────────────────────────────────

let _sunriseMs = null;
let _sunsetMs  = null;
let _lastTemp  = null, _lastCode = null, _lastWind = null;

function isNightTime() {
  if (_sunriseMs === null || _sunsetMs === null) return false;
  const now = Date.now();
  return now < _sunriseMs || now > _sunsetMs;
}

// ── DOM ───────────────────────────────────────────────────────

function buildWeatherBoxes() {

  const iconBox = document.createElement('div');
  iconBox.id = 'weather-icon-box';
  const canvas = document.createElement('canvas');
  canvas.id     = 'weather-canvas';
  canvas.width  = 16;
  canvas.height = 16;
  iconBox.appendChild(canvas);
  const panel = document.getElementById('ui-right-panel') || document.body;
  panel.appendChild(iconBox);

  const tempBox = document.createElement('div');
  tempBox.id = 'weather-temp-box';
  tempBox.innerHTML = '<div class="weather-temp">--°</div>';
  panel.appendChild(tempBox);
}

function updateWeatherUI(temp, code, windspeed) {
  _lastTemp = temp; _lastCode = code; _lastWind = windspeed;
  const info   = getWeatherInfo(code, windspeed, isNightTime());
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
    if (data.daily) {
      _sunriseMs = new Date(data.daily.sunrise[0]).getTime();
      _sunsetMs  = new Date(data.daily.sunset[0]).getTime();
    }
    updateWeatherUI(w.temperature, w.weathercode, w.windspeed);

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
  // Refresh icon every minute so it switches at sunrise/sunset without waiting for full weather refresh
  setInterval(() => {
    if (_lastCode !== null) updateWeatherUI(_lastTemp, _lastCode, _lastWind);
  }, 60 * 1000);
}

window.addEventListener('load', initWeather);
