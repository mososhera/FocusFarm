# FocusFarm

A productivity app disguised as a farming game. Turn your tasks, habits, and ideas into crops, chickens, and a growing farm — earn in-game money as you complete real work.

![FocusFarm Screenshot](assets/images/barn-3D.png)

## What is it?

FocusFarm merges task management with a Stardew Valley-style farming simulation. Every task you complete earns you coins. Use those coins to expand your farm, buy chickens, and grow your space.

- **Crop Field** — plant timed tasks (pomodoro-style). Set a duration, let the crop grow, harvest when the timer hits zero.
- **Barn** — add learning or recurring tasks. Mark them complete and watch your flock grow.
- **Chicken Pen** — chickens represent exploratory ideas. Drag them around, collect eggs as they mature, sell eggs for coins.
- **Shop** — spend your earnings on new soil plots, decorations, and livestock.
- **Notebook** — a history log of everything you've completed.
- **Weather Widget** — live local weather pulled from Open-Meteo.

## Features

- Timed crop tasks with 3 plant types (tomato, pumpkin, blueberry) that visually grow through stages
- Barn learning tasks that spawn animated chickens
- Draggable chickens with frame-by-frame walk/idle/sleep animations
- Egg-laying mechanic — chickens produce eggs over time that can be sold
- Grey chicken unlock — a second chicken type that categorises different task types
- Expandable crop field — buy 1×5 soil plot extensions from the shop and place them Stardew-style with ghost preview and collision detection
- Pierre-style shop with item descriptions and animated previews
- Money economy — earn coins from harvests and egg sales, spend in the shop
- History notebook — paginated log of completed tasks with running totals
- Real-time weather widget using Open-Meteo API (no API key required)
- Zoom and pan the farm map
- Decorations — place sunflowers anywhere on the map
- Onboarding walkthrough for new farmers
- Sound effects throughout (planting, watering, harvesting, chickens)
- All data persisted in `localStorage` — no backend, no login

## Getting Started

No install. No build step.

```bash
# Option 1: open directly
open index.html

# Option 2: local server (avoids any browser file:// quirks)
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Tech Stack

- Vanilla HTML, CSS, JavaScript — no frameworks, no dependencies
- `localStorage` for all persistence
- [Open-Meteo](https://open-meteo.com/) for live weather data (free, no key)
- [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) font from Google Fonts
- All assets hand-picked pixel art

## File Structure

```
index.html
css/
  style.css
js/
  app.js            — pan, zoom, map setup
  ui.js             — modal helpers
  barn.js           — learning tasks + barn modal
  chicken.js        — chicken lifecycle, drag, eggs, animations
  crops.js          — crop field, plant/water/harvest cycle
  clock.js          — in-game clock widget
  money.js          — coin balance, earn/spend helpers
  shop.js           — shop overlay and purchase logic
  decorations.js    — placeable sunflower decorations
  field-placement.js — Stardew-style ghost placement for new soil plots
  history.js        — notebook / completed task log
  weather.js        — Open-Meteo weather widget
  onboarding.js     — guided walkthrough for new users
  settings.js       — user preferences
assets/
  images/           — sprites, terrain, UI icons
  sound effect/     — audio clips
```

## License

MIT
