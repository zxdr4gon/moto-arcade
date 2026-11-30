# WebMoto Arcade

3D arcade racing in the browser: **3 bikes, 3 cars**, 4 tracks (2 circuits, a stunt arena,
an endless traffic highway). Pure static site: Three.js + Vite, no asset files.

## Run locally
```bash
npm install
npm run dev        # http://localhost:5173
```

## Deploy to GitHub Pages
1. Push this folder to a GitHub repo (branch `main`).
2. Repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push again (or run the workflow manually). The game appears at
   `https://<you>.github.io/<repo>/`.

`vite.config.js` uses `base: './'`, so it works under any repository name.

## Controls
WASD / arrows drive · **Space** drift (charges nitro) · **Shift / E** nitro · **R** respawn ·
**Esc** menu · **M** mute · gamepad (RT/LT, stick, bumpers drift, A nitro, Y respawn) · touch buttons on phones.
In the air: W/S pitch, A/D roll. Land flat for stunt points.

## Project layout
```
src/config.js            all vehicles + tracks (stats, ramps, colors) - edit here
src/vehicleModels.js     procedural bikes/cars/hover (lathe tires, spline bodywork, riders)
src/physics.js           heightfield + spring/damper suspension
src/vehicleController.js arcade driving, drift, nitro, stunts, lean/wheel visuals
src/trackBuilder.js      roads, gates, decor, ramps, boost pads
src/highway.js           endless road + traffic
src/cameraController.js  chase / showroom cameras
src/audioManager.js      synthesized engine, squeal, wind
src/input.js, ui.js, utils.js, main.js
```

## Adding a vehicle
1. Add an entry to `GAME_CONFIG.vehicles` in `config.js` (`model` picks the builder).
2. For a new shape, add a data object in `vehicleModels.js` (see `GT`, `SPORT`) and register it in `DATA`.
The menu cards and stat bars appear automatically.
