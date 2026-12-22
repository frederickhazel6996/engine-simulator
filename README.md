# Engine simulator

Two engines you can run and take apart in the browser, in React and three.js. Every part was modelled in Blender.

| Route | Page |
|---|---|
| `/` | Pick an engine |
| `/amg` | Mercedes-AMG M178 V8 with AMG's 9-speed MCT planetary gearbox |
| `/raptor` | SpaceX Raptor 3 rocket engine |
| `/prompt` | The prompt for building the V8, and how it was made |

Each route is its own page, so an engine loads only itself.

## Run it

**Quickest:** double-click `dist/index.html`. The pages in `dist` link to each other and work offline.

**To change the code** (needs Node 22 or newer from nodejs.org), open Terminal in this folder:

    npm install
    npm run dev

The app opens in your browser and updates as you edit. `npm run build` makes one self-contained file per page in `dist`.

## The /prompt page

`/prompt` shows the prompt for building an app like this, and how this one was made. It is its own small page (`prompt.html`, `src/prompt/`), so it opens without loading the engine. Edit the text in `src/prompt/prompt.txt`.

## Put it on Netlify

Connect the repository. `netlify.toml` sets the build command, the publish folder and the Node version, and `public/_redirects` makes every route work on refresh. Dragging a folder onto Netlify by hand also works: run `npm run build` and drop `dist`.

## Drive the V8

| Action | Key | On screen |
|---|---|---|
| Start, stop | E | Engine start |
| Reverse, neutral, drive | R N D | selector |
| Accelerate | Space, W or ↑ | right pedal |
| Brake | B, S or ↓ | left pedal |
| Shift down, up | ← → | − and + paddles |
| Back | Esc | Back |

Launch start: in D, hold the brake and the accelerator, then let go of the brake.

## The V8's tabs

- **Parts** opens any component and takes it apart.
- **Flow** turns the engine to glass and shows air, fuel, exhaust, oil and coolant moving with the throttle. Click a stop to fly there.
- **Diagnose** gives you a mystery fault to find from the sound and the readings, or lets you study one of six faults. Each fault has its own sound and visible trouble, and the engine starts and revs by itself so you notice them.
- **Garage** changes boost, turbo size, exhaust and rev limit, and compares power, 0 to 60 and 60 to 130 mph. Push a part past its limit and it breaks.

## Fire the Raptor

| Action | Key | On screen |
|---|---|---|
| Ignition, cutoff | E | round button |
| Throttle, 40 to 100 % | ↑ ↓ | throttle lever |
| Steer | ← → | round pad, drag to aim |
| Back | Esc | Back |

- **Parts** opens any of 17 components and takes it apart.
- **Flow** turns the shells to glass and shows both propellants moving.
- **Start-up** lights the engine in slow motion, step by step.
- **Flight** takes it from the pad to space, and the exhaust spreads as the air thins.

## Where things are

The picker is in `src/home/`, the Raptor in `src/raptor/`, and what both engines share in `src/shared/`. The V8:

- `src/bench/sim.js` engine, gearbox and road model (ratios, torque curves, shift points)
- `src/bench/gearsets.js` how the four planetary gearsets turn in each gear
- `src/bench/stage.js` the 3D scene and all moving parts
- `src/bench/flow.js` the paths that air, fuel, exhaust, oil and coolant follow
- `src/bench/faults.js` the faults, what fixes them, and what breaks when tuned too far
- `src/bench/smoke.js` smoke and steam from failed parts
- `src/bench/sound.js` engine and shift sound, made in code
- `src/bench/parts.js` the text for each component
- `src/bench/store.jsx` links the 3D side to React
- `src/components/` the V8's panels, dials, pedals and shifter
- `src/assets/engine.bin` the Blender geometry, packed

Unofficial teaching model. Power, torque and tyre size are published AMG GT figures. Gear ratios and final drive are the published AMG C 63 S figures. Drag, grip, pressures and temperatures are estimates, and so is everything the Garage and Diagnose tabs change.

For the Raptor, thrust (250 tonnes at sea level), efficiency, mass, mixture and nozzle size are published figures. Chamber pressure is worked out from them. Temperatures and pump power are scaled from a published design study of a similar engine. The inner layout, pipe routes and start-up timing are not public, so those are simplified or estimated. The model is made by the Blender scripts in `raptor-source` beside this folder.
