# AMG V8 engine bench

A Mercedes-AMG M178 V8 with AMG's 9-speed MCT planetary gearbox, in React and three.js. Every part was modelled in Blender.

## Run it

**Quickest:** double-click `dist/index.html`. It is one self-contained file and works offline.

**To change the code** (needs Node 22 or newer from nodejs.org), open Terminal in this folder:

    npm install
    npm run dev

The app opens in your browser and updates as you edit. `npm run build` makes a new `dist/index.html` and `dist/prompt.html`.

## The /prompt page

`/prompt` shows the prompt for building an app like this, and how this one was made. It is its own small page (`prompt.html`, `src/prompt/`), so it opens without loading the engine. Edit the text in `src/prompt/prompt.txt`.

## Put it on Netlify

Connect the repository. `netlify.toml` sets the build command, the publish folder and the Node version, and makes `/prompt` work on refresh. Dragging a folder onto Netlify by hand also works: run `npm run build` and drop `dist`.

## Drive it

| Action | Key | On screen |
|---|---|---|
| Start, stop | E | Engine start |
| Reverse, neutral, drive | R N D | selector |
| Accelerate | Space, W or ↑ | right pedal |
| Brake | B, S or ↓ | left pedal |
| Shift down, up | ← → | − and + paddles |
| Back | Esc | Back |

Launch start: in D, hold the brake and the accelerator, then let go of the brake.

## Where things are

- `src/bench/sim.js` engine, gearbox and road model (ratios, torque curves, shift points)
- `src/bench/gearsets.js` how the four planetary gearsets turn in each gear
- `src/bench/stage.js` the 3D scene and all moving parts
- `src/bench/sound.js` engine and shift sound, made in code
- `src/bench/parts.js` the text for each component
- `src/bench/store.jsx` links the 3D side to React
- `src/components/` the panels, dials, pedals and shifter
- `src/assets/engine.bin` the Blender geometry, packed

Unofficial teaching model. Power, torque and tyre size are published AMG GT figures. Gear ratios and final drive are the published AMG C 63 S figures. Drag, grip, pressures and temperatures are estimates.
