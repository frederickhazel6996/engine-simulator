// What each component is, what it does, and what its pieces are. live() rows read the running engine.
import { RATIO, FINAL, REV } from './sim.js';
import { LOCKED } from './gearsets.js';
const n = (v, d = 0) => v.toLocaleString('en', { minimumFractionDigits: d, maximumFractionDigits: d });
const on = (E) => E.state === 'running',
  axleRpm = (E) => ((Math.abs(E.v) / 0.33) * 30) / Math.PI,
  mph = (E) => n(E.kmh / 1.609) + ' mph',
  name = (g) => (g === REV ? 'Reverse' : String(g)),
  belt = (r) => (E) => n((E.rpm * 0.62) / r) + ' rpm',
  carried = (E, k) => n(E.gear ? Math.max(0, E.torque) * E.multiply * RATIO[E.gear] * k : 0) + ' Nm';
export const COMPS = {
  // ---------- air and boost
  turbo: {
    name: 'Twin-scroll turbocharger',
    group: 'Air and boost',
    text: 'One turbo feeds all six cylinders. Exhaust gas spins the turbine, the turbine spins the compressor on the same shaft, and the compressor packs more air into the engine. The turbine housing has two separate channels, one for cylinders 1 to 3 and one for 4 to 6, so the pulses of one group never disturb the other. That is why the full 450 Nm arrives at only 1,380 rpm.',
    live: [
      ['Shaft speed, about', (E) => n(E.turbo * 1000) + ' rpm'],
      ['Boost', (E) => n(E.bar, 2) + ' bar'],
      ['Exhaust gas', (E) => n(E.egt) + ' °C'],
    ],
    subs: {
      comp_housing: [
        'Compressor housing',
        'A cast aluminium snail. Air enters the round mouth, leaves the wheel at very high speed, and slows down in the widening scroll. Slowing the air is what turns its speed into pressure.',
      ],
      comp_wheel: [
        'Compressor wheel',
        'Six full blades and six shorter ones between them, which add flow at the rim without choking the inlet.',
      ],
      centre: [
        'Bearing housing',
        'Holds the shaft, feeds it with engine oil and coolant, and keeps turbine heat away from the compressor.',
      ],
      bearings: ['Shaft bearings', 'The shaft floats on a thin film of oil, so metal never touches metal at speed.'],
      shaft: ['Shaft', 'Joins turbine to compressor.'],
      turb_wheel: [
        'Turbine wheel',
        'Works in the full exhaust stream. The gas enters at the rim and leaves along the axis, giving up energy as it turns.',
      ],
      turb_housing: ['Twin-scroll turbine housing', 'Two channels side by side, one for each group of three cylinders.'],
      wastegate: [
        'Electric wastegate',
        'A flap that lets exhaust gas slip past the turbine. A small electric motor moves it, not air pressure, so the engine computer can set the boost exactly and open the flap at any moment.',
      ],
      shield: ['Heat shield', 'Keeps radiant heat off wiring, hoses and the bonnet.'],
      clamps: ['Clamps', 'Hold the three housings together.'],
    },
  },
  chargepipe: {
    name: 'Charge pipe',
    group: 'Air and boost',
    text: 'Carries the squeezed air from the turbo on one side, across the front of the engine, to the throttle on the other side. The air is still hot here. It is cooled later, inside the intake manifold.',
    live: [
      ['Pressure inside', (E) => n(1 + E.bar, 2) + ' bar abs'],
      ['Air temperature, about', (E) => n(28 + E.bar * 105) + ' °C'],
    ],
    subs: {
      hot_pipe: ['Metal pipe', 'The first stretch sits close to the hot turbo.'],
      cold_pipe: ['Plastic pipe', 'Light, but it has to hold full boost. If it cracks, the boost blows away before it reaches the engine.'],
      sensor: ['Boost pressure sensor', 'Tells the engine computer how much pressure the turbo is making.'],
    },
  },
  intake: {
    name: 'Intake manifold',
    group: 'Air and boost',
    text: 'A plastic box that spreads the air over six short pipes. BMW built the charge-air cooler right into it, so the way from turbo to cylinder is short and the engine answers sooner.',
    live: [
      ['Manifold pressure', (E) => n(E.map, 2) + ' bar abs'],
      ['Throttle', (E) => n(E.throttle * 100) + ' %'],
    ],
    subs: {
      plenum: ['Inner shell and runners', 'Six short runners feed the ports.'],
      outer: [
        'Outer shell',
        'The air arrives here and spreads out before it crosses the cooler. The ribs stop the wide wall from bulging under boost.',
      ],
      flange: ['Port flange', 'Seals the manifold against the cylinder head.'],
      throttle_body: [
        'Throttle body',
        'An electric motor turns the plate. The accelerator pedal only sends a request to the engine computer.',
      ],
      throttle_plate: [
        'Throttle plate',
        'On this engine it helps with starting and safety. The valves themselves do most of the metering.',
      ],
      sensor: ['Pressure sensor', 'Tells the engine computer how much air is waiting in the manifold.'],
    },
  },
  cooler: {
    name: 'Water-cooled charge cooler',
    group: 'Air and boost',
    text: 'Compressing air heats it, and hot air is thin. This core sits inside the intake manifold. Coolant from its own, colder circuit runs through it and takes the heat out, so each cylinder gets more oxygen and is less likely to knock.',
    live: [
      ['Air in, about', (E) => n(28 + E.bar * 105) + ' °C'],
      ['Air out, about', (E) => n(28 + E.bar * 16) + ' °C'],
      ['Boost', (E) => n(E.bar, 2) + ' bar'],
    ],
    subs: {
      core: ['Cooler core', 'Stacked plates carry coolant, and folded fins between them touch the air.'],
      frame: ['Frame', 'Makes all the air pass through the core and none go around it.'],
      tanks: ['End plate and water box', 'The core slides into the manifold from the back and is bolted shut here.'],
      water: ['Coolant hoses', 'Come from the low-temperature radiator at the front of the car.'],
      sensor: ['Air temperature sensor', 'Measures how well the cooler is working.'],
    },
  },
  airbox: {
    name: 'Air filter box',
    group: 'Air and boost',
    text: 'The first stop for air on its way to the turbo.',
    live: [['Air drawn in, about', (E) => n(E.air) + ' kg/h']],
    subs: {
      lid: ['Lid and inlet', 'Takes in cool air from the front of the car.'],
      filter: ['Filter element', 'Folded paper. The folds give a large area in a small box.'],
      base: ['Base and turbo pipe', 'Leads the clean air to the mouth of the compressor.'],
      sensor: ['Air sensor', 'Reports on the incoming air to the engine computer.'],
    },
  },
  // ---------- exhaust
  exhaust: {
    name: 'Exhaust manifold',
    group: 'Exhaust',
    text: 'Six pipes that end in two channels. Cylinders 1 to 3 share one and 4 to 6 share the other, so in each channel the pulses arrive evenly, well apart. Hold the load up and it begins to glow.',
    live: [
      ['Exhaust gas', (E) => n(E.egt) + ' °C'],
      ['Load', (E) => n(E.boost * 100) + ' % boost'],
    ],
    subs: {
      runners: ['Pipes', 'One for each cylinder, joined in two groups of three.'],
      collector: ['Turbine flange', 'Bolts straight to the twin-scroll housing. The divider keeps both gas streams apart.'],
      flanges: ['Port flanges', 'Separate flanges let the hot pipes grow without bending the head.'],
      gaskets: ['Exhaust gaskets', 'Thin metal seals that stay springy at high temperature.'],
    },
  },
  cat: {
    name: 'Catalytic converter',
    group: 'Exhaust',
    text: 'Placed right behind the turbo so it heats up quickly after a cold start. It turns carbon monoxide, unburned fuel and nitrogen oxides into carbon dioxide, water and nitrogen.',
    live: [['Gas entering', (E) => n(E.egt * 0.88) + ' °C']],
    subs: {
      inlet: ['Inlet cone', 'Spreads gas from the turbine over the whole face of the ceramic block.'],
      shell: ['Steel shell', 'Holds the brittle ceramic in place.'],
      monolith: [
        'Ceramic block',
        'A honeycomb with a precious-metal coating. Ours is coarser than the real one so you can see the channels.',
      ],
      outlet: ['Outlet pipe', 'Leads down to the rest of the exhaust under the car.'],
      sensor: [
        'Oxygen sensors',
        'One before and one after the converter. The first trims the fuel, the second checks that the converter still works.',
      ],
    },
  },
  // ---------- top end
  topcover: {
    name: 'Engine cover',
    group: 'Top end',
    text: 'The first thing you see when you open the bonnet. It keeps noise and heat in. It is only shown with the whole powertrain, so that the engine view stays open.',
    live: [],
    subs: {
      cover: ['Cover', 'Pulls straight up off its rubber mounts.'],
      foam: ['Sound foam', 'Soaks up the ticking of the injectors.'],
      grommets: ['Rubber mounts', 'Hold the cover without letting it rattle.'],
    },
  },
  cover: {
    name: 'Valve cover and coils',
    group: 'Top end',
    text: 'Seals the oil in above the camshafts and carries one ignition coil for each cylinder. It is taller on one side, because Valvetronic sits there.',
    live: [['Sparks per second', (E) => n(on(E) ? E.rpm / 20 : 0)]],
    subs: {
      cover: ['Cover', 'A light casting, ribbed for stiffness so that it does not ring like a drum.'],
      coils: ['Ignition coils', 'Each steps battery voltage up to tens of thousands of volts, right on top of its own spark plug.'],
      bolts: ['Cover bolts', 'Tightened from the middle outwards so the gasket is squeezed evenly.'],
      gasket: ['Gasket', 'A rubber seal that follows the edge of the head.'],
      oilcap: ['Oil filler cap', 'Fresh oil goes in here.'],
      breather: [
        'Oil separator',
        'Gas that leaks past the pistons carries oil mist. Here the oil drops out and the gas goes back to be burnt.',
      ],
    },
  },
  valvetronic: {
    name: 'Valvetronic',
    group: 'Top end',
    text: 'BMW’s way of controlling power. Most petrol engines choke the air with a throttle. This one changes how far the intake valves open: barely at idle, fully when you ask for power. The engine no longer has to suck against a closed throttle, which saves fuel. Press the accelerator and watch the shaft turn and the levers swing.',
    live: [
      ['Intake valve opening', (E) => n(E.vvt * 100) + ' % of full lift'],
      ['Accelerator', (E) => n(E.throttle * 100) + ' %'],
      ['Manifold pressure', (E) => n(E.map, 2) + ' bar abs'],
    ],
    subs: {
      motor: ['Electric motor', 'Turns the worm. It swings the shaft from idle to full lift in a fraction of a second.'],
      worm: ['Worm', 'A screw that drives the toothed segment. It cannot be pushed back, so the shaft stays where the motor left it.'],
      eccentric: ['Eccentric shaft', 'Its round pads sit off-centre. As the shaft turns, they push the tops of the levers.'],
      levers: [
        'Intermediate levers',
        'One for each intake valve. The camshaft rocks the lever, and the curved foot presses the valve open. Where the top of the lever sits decides which part of the foot is used, and so how far the valve opens.',
      ],
      springs: ['Lever springs', 'Keep each lever pressed against the camshaft.'],
      gates: ['Guide blocks', 'Hold the levers in line.'],
    },
  },
  head: {
    name: 'Cylinder head',
    group: 'Top end',
    text: 'Closes the top of all six cylinders. Each has two intake valves, two exhaust valves, a spark plug and a fuel injector in the centre. Two camshafts open the valves at exactly the right moment, once every two turns of the crank.',
    live: [
      ['Valve openings per second', (E) => n((E.rpm / 120) * 24)],
      ['Camshaft speed', (E) => n(E.rpm / 2) + ' rpm'],
    ],
    subs: {
      casting: ['Head casting', 'Aluminium. Air comes in on one side and exhaust leaves on the other, straight across.'],
      gasket: ['Head gasket', 'Layers of steel that hold back combustion pressure while oil and water pass beside it.'],
      intake_valves: ['Intake valves', 'Twelve, larger than the exhaust valves. How far they open depends on Valvetronic.'],
      exhaust_valves: ['Exhaust valves', 'Twelve, smaller, darker and much hotter. They always open the full way.'],
      springs: ['Valve springs', 'Close the valves. If they were too weak, the valves would float at high revs.'],
      followers: ['Roller followers', 'Small levers with a roller. They keep friction low and take up clearance by themselves.'],
      cam_in: ['Intake camshaft', 'Does not touch the valves. It rocks the Valvetronic levers, and they open the valves.'],
      cam_ex: ['Exhaust camshaft', 'Turns at half crank speed. Three extra lobes at its front end drive the fuel pump.'],
      cam_caps: ['Cam bearing caps', 'Hold each camshaft in seven places with a film of oil.'],
      injectors: ['Injectors', 'Solenoid valves with six tiny holes. They spray up to 200 bar straight into the cylinder.'],
      plugs: ['Spark plugs', 'The spark jumps the small gap at the tip and lights the mixture shortly before top dead centre.'],
    },
  },
  fuel: {
    name: 'High-pressure fuel system',
    group: 'Top end',
    text: 'Petrol is injected directly into the cylinders at up to 200 bar.',
    live: [
      ['Rail pressure, about', (E) => n(E.fuelP) + ' bar'],
      ['Fuel flow', (E) => n(E.fuel, 1) + ' L/h'],
    ],
    subs: {
      rail: ['Fuel rail', 'A thick steel tube that stores fuel at pressure for all six injectors.'],
      lines: ['Injector lines', 'Short, stiff steel pipes. Any flex would blur the timing of the spray.'],
      pump: ['High-pressure pump', 'A single-piston pump that sits on the valve cover.'],
      plunger: ['Pump plunger', 'Three strokes for every turn of the camshaft.'],
      triple: ['Triple cam', 'Three bumps on the end of the exhaust camshaft push the plunger.'],
      feed: ['Rail feed pipe', 'Carries pressurised fuel from pump to rail.'],
    },
  },
  // ---------- bottom end
  piston: {
    name: 'Piston and connecting rod',
    group: 'Bottom end',
    text: 'Combustion pushes the piston down, and the rod turns that push into rotation. The stroke is longer than the bore, which suits strong pull at low revs.',
    live: [
      ['Mean piston speed', (E) => n((2 * 0.0946 * E.rpm) / 60, 1) + ' m/s'],
      ['Peak acceleration, about', (E) => n((0.0473 * ((E.rpm * Math.PI) / 30) ** 2 * 1.32) / 9.81) + ' g'],
      ['Strokes per second', (E) => n(E.rpm / 30)],
    ],
    subs: {
      crown: [
        'Piston',
        '82 mm across. The pockets in the crown clear the open valves. The dark patches on the skirt are a low-friction coating.',
      ],
      rings: ['Piston rings', 'Two seal the gas. The third scrapes oil back down the wall.'],
      pin: ['Wrist pin', 'A hollow steel pin, held by a wire clip at each end.'],
      rod: ['Connecting rod', 'Drop-forged steel. The big end is cracked apart on purpose, so rod and cap fit back together perfectly.'],
      cap: ['Rod cap', 'Clamps the big end round the crankpin.'],
      shells: ['Bearing shells', 'Thin half-rings that ride on pressurised oil. They wear instead of the crank.'],
      bolts: ['Rod bolts', 'Carry the whole pull of the piston at top dead centre.'],
    },
  },
  crank: {
    name: 'Crankshaft',
    group: 'Bottom end',
    text: 'A forged steel shaft with six crankpins, set in three pairs 120 degrees apart. Whenever one piston moves up, another moves down in the same way, so the forces cancel out. That is why a straight six runs so smoothly without any balance shafts.',
    live: [
      ['Speed', (E) => n(E.rpm) + ' rpm'],
      ['Torque', (E) => n(E.torque) + ' Nm'],
      ['Power strokes per second', (E) => n(on(E) ? E.rpm / 20 : 0)],
    ],
    subs: {
      shaft: ['Crankshaft', 'Seven main journals run in the block. The front half mirrors the back half.'],
      bearings: ['Main bearings', 'Half-shells above and below each of the seven journals. Oil enters through the block.'],
      trigger: ['Trigger wheel', 'Two teeth are missing. The gap tells the engine computer exactly where the crank is.'],
      flywheel: ['Drive plate and ring gear', 'Bolts the engine to the torque converter. The starter motor bites into its outer teeth.'],
      damper: ['Vibration damper', 'A rubber ring soaks up the twisting of the long shaft. It also drives the belt.'],
    },
  },
  block: {
    name: 'Engine block',
    group: 'Bottom end',
    text: 'Six cylinders in one row, cast in aluminium with a closed deck: the tops of the cylinders are tied solidly to the outer walls. It is one reason why tuners like this engine. Bore 82 mm, stroke 94.6 mm, 2,998 cc in all, compression 11 to 1.',
    live: [
      ['Coolant', (E) => n(E.water) + ' °C'],
      ['Oil', (E) => n(E.oil) + ' °C'],
    ],
    subs: {
      casting: [
        'Block casting',
        'Holds the crank, the cylinders and the passages for water and oil. The closed deck leaves only small holes for coolant.',
      ],
      liners: [
        'Cylinder bores',
        'A very thin sprayed iron coating, polished like a mirror. Shown here as separate sleeves so you can see it.',
      ],
      caps: ['Main bearing caps', 'Seven caps that hold the crank down against combustion.'],
      knock: ['Knock sensors', 'Tiny microphones that listen for fuel burning too early.'],
    },
  },
  sump: {
    name: 'Oil pan',
    group: 'Bottom end',
    text: 'Holds the engine’s oil. The deep part sits where the pickup can always reach it.',
    live: [
      ['Oil', (E) => n(E.oil) + ' °C'],
      ['Oil pressure', (E) => n(E.oilP, 1) + ' bar'],
    ],
    subs: {
      pan: ['Pan', 'Aluminium, with fins that shed heat.'],
      tray: ['Windage tray', 'Stops the spinning crank whipping oil into foam.'],
      pickup: ['Pickup and strainer', 'A mesh keeps debris out of the pump.'],
      level: ['Oil level sensor', 'Measures the oil electronically.'],
    },
  },
  oilpump: {
    name: 'Oil and vacuum pump',
    group: 'Bottom end',
    text: 'Two pumps in one housing, driven by their own chain from the crank. One sends oil round the engine. The other makes vacuum, which helps your foot on the brake. The engine computer can lower the oil pressure when little is needed, which saves fuel.',
    live: [
      ['Oil pressure', (E) => n(E.oilP, 1) + ' bar'],
      ['Pump speed, about', (E) => n(E.rpm) + ' rpm'],
    ],
    subs: {
      pump_body: ['Pump housing', 'Bolted under the block, close to the oil.'],
      gears: ['Oil pump gears', 'Carry oil round the outside in the gaps between their teeth.'],
      vacuum: ['Vacuum chamber', 'A round room with the rotor set off-centre.'],
      vane: ['Rotor and vane', 'The vane slides through the rotor and sweeps the air out.'],
      valve: ['Pressure control valve', 'An electric valve that sets the oil pressure from the computer’s map.'],
      sprocket: ['Sprocket and shaft', 'Turned by a chain from the back of the crank.'],
    },
  },
  oilfilter: {
    name: 'Oil filter and oil cooler',
    group: 'Bottom end',
    text: 'All oil passes this filter before it reaches a bearing. The small stack of plates next to it lets coolant carry the oil’s heat away, and warms the oil after a cold start.',
    live: [
      ['Oil', (E) => n(E.oil) + ' °C'],
      ['Coolant', (E) => n(E.water) + ' °C'],
    ],
    subs: {
      housing: ['Housing', 'Bolts to the side of the block.'],
      element: ['Filter element', 'Folded paper in a cage. This is the piece you change at a service.'],
      cap: ['Cap', 'Unscrews from above.'],
      cooler: ['Oil cooler', 'Oil and coolant pass in thin layers, one above the other, and never mix.'],
    },
  },
  starter: {
    name: 'Starter motor',
    group: 'Bottom end',
    text: 'Works for about a second. Press start and watch its pinion jump into the teeth of the drive plate.',
    live: [
      ['State', (E) => (E.state === 'cranking' ? 'Cranking' : 'Resting')],
      ['Crank', (E) => n(E.rpm) + ' rpm'],
    ],
    subs: {
      motor: ['Motor', 'Small, but it draws hundreds of amps for a moment.'],
      solenoid: ['Solenoid', 'Closes the heavy contacts and throws the pinion forward.'],
      pinion: ['Pinion', 'Eleven teeth against 132, a 12 to 1 reduction.'],
    },
  },
  mounts: {
    name: 'Engine mount',
    group: 'Bottom end',
    text: 'Carries the weight of the engine and keeps its shaking out of the cabin.',
    live: [['Firing pulses', (E) => n(on(E) ? E.rpm / 20 : 0) + ' per second']],
    subs: {
      bracket: ['Engine bracket', 'Bolts to the side of the block.'],
      rubber: ['Rubber cushion', 'Soaks up the small, quick vibrations.'],
      core: ['Inner piston', 'Pushes through a fluid, which calms the larger movements.'],
      body: ['Mount body', 'Fixed to the frame of the car.'],
    },
  },
  // ---------- back end
  timing: {
    name: 'Timing chains and VANOS',
    group: 'Timing, at the back',
    text: 'On most engines the timing chain sits at the front. BMW put it at the back, next to the gearbox, where the crank twists least. One chain climbs from the crank to a shaft halfway up, a second one from there to both camshafts. VANOS, in the camshaft sprockets, turns each camshaft a little earlier or later while the engine runs.',
    live: [
      ['Crank', (E) => n(E.rpm) + ' rpm'],
      ['Camshafts', (E) => n(E.rpm / 2) + ' rpm'],
    ],
    subs: {
      sprocket: ['Crank sprockets', 'One for the lower timing chain and one for the oil pump chain.'],
      inter: ['Intermediate shaft', 'Two sprockets of different size. The two steps together make the camshafts turn at half crank speed.'],
      chain: ['Chains', 'Lower timing chain, upper timing chain and oil pump chain. Watch the links pass in slow motion.'],
      adj_in: ['Intake VANOS', 'Oil pressure turns the inside of this unit against its sprocket, and the camshaft with it.'],
      adj_ex: ['Exhaust VANOS', 'Does the same for the exhaust valves.'],
      magnets: ['VANOS solenoids', 'Push a small oil valve in the nose of each unit.'],
      guides: ['Guide rails', 'Low-friction plastic rails that stop the chains whipping.'],
      tensioners: ['Chain tensioners', 'Small pistons, pushed out by oil pressure, keep the chains tight.'],
    },
  },
  rear: {
    name: 'Timing cover',
    group: 'Timing, at the back',
    text: 'Closes the chain drive at the back of the engine, between the block and the gearbox. The gearbox has to come off before you can reach the chains.',
    live: [],
    subs: {
      casting: ['Cover', 'The wide lower part meets the gearbox.'],
      seal: ['Crank seal', 'Lets the crank turn while the oil stays in.'],
    },
  },
  // ---------- front end
  front: {
    name: 'Front cover',
    group: 'Front end',
    text: 'A plain plate that seals the front of the block. There is no chain behind it.',
    live: [],
    subs: {
      casting: ['Cover', 'The ribs keep it quiet.'],
      seal: ['Crank seal', 'A rubber lip that lets the crank turn while the oil stays in.'],
    },
  },
  belt: {
    name: 'Accessory belt',
    group: 'Front end',
    text: 'One ribbed belt takes power from the crank to the coolant pump, the alternator and the air-conditioning compressor.',
    live: [['Belt speed', (E) => n(((E.rpm * Math.PI) / 30) * 0.062, 1) + ' m/s']],
    subs: { belt: ['Ribbed belt', 'V-shaped ribs grip the pulleys, so a narrow belt can carry a lot of power.'] },
  },
  tensioner: {
    name: 'Belt tensioner',
    group: 'Front end',
    text: 'A sprung arm that keeps the belt tight as it stretches and wears.',
    live: [['Roller', belt(0.195)]],
    subs: {
      arm: ['Arm and housing', 'Swings to follow the belt.'],
      spring: ['Spring', 'Pushes the arm against the belt.'],
      roller: ['Roller', 'A smooth pulley that only guides the belt.'],
    },
  },
  waterpump: {
    name: 'Coolant pump',
    group: 'Front end',
    text: 'Pushes coolant through the block and head to carry waste heat to the radiator. The belt drives it.',
    live: [
      ['Impeller', belt(0.365)],
      ['Coolant', (E) => n(E.water) + ' °C'],
    ],
    subs: {
      housing: ['Pump housing', 'The curved outlet guides water away from the rim of the impeller.'],
      impeller: ['Impeller', 'Curved vanes throw water outwards.'],
      shaft: ['Shaft and bearing', 'Runs in a sealed bearing.'],
      pulley: ['Pulley', 'Its size sets how fast the pump turns.'],
    },
  },
  heatmodule: {
    name: 'Heat management module',
    group: 'Front end',
    text: 'Older engines have a thermostat that opens by itself. This one has a turning valve with openings, moved by a small electric motor. The engine computer decides where the coolant goes: round and round until the engine is warm, then to the radiator, the heater and the oil cooler.',
    live: [
      ['Way to the radiator', (E) => n(Math.min(1, Math.max(0, (E.water - 76) / 14)) * 100) + ' % open'],
      ['Coolant', (E) => n(E.water) + ' °C'],
    ],
    subs: {
      housing: ['Housing', 'Each stub leads to a different part of the cooling system.'],
      slide: ['Rotary valve', 'A drum with windows. Turning it lines the windows up with the openings.'],
      motor: ['Electric motor', 'Turns the drum, and reports its position.'],
      hose: ['Hose to the pump', 'Brings the coolant back round.'],
    },
  },
  alternator: {
    name: 'Alternator',
    group: 'Front end',
    text: 'Turns some of the engine’s work into electricity for the car and battery.',
    live: [
      ['Rotor', belt(0.245)],
      ['Output, about', (E) => (E.rpm > 500 && on(E) ? '14.2' : '0') + ' V'],
    ],
    subs: {
      housing: ['Housing', 'Slots let cooling air through.'],
      stator: ['Stator', 'Copper windings in a laminated iron ring. Current is made here.'],
      rotor: ['Claw-pole rotor', 'Six claws from each end make a ring of alternating magnetic poles.'],
      pulley: ['Pulley', 'Small, so that the rotor spins quickly even at idle.'],
    },
  },
  accomp: {
    name: 'Air-conditioning compressor',
    group: 'Front end',
    text: 'Squeezes refrigerant for the cabin’s air conditioning.',
    live: [['Shaft', belt(0.305)]],
    subs: {
      body: ['Body', 'Holds the pressure side of the refrigerant circuit.'],
      swash: ['Swash plate and pistons', 'A tilted disc. As it turns, it pushes seven small pistons back and forth.'],
      clutch: ['Pulley', 'Brings in the drive from the belt.'],
    },
  },
  // ---------- cooling
  radiator: {
    name: 'Radiator and fans',
    group: 'Cooling',
    text: 'Gets rid of the heat that the coolant picks up in the engine. At speed the wind is enough. When the car is slow, the fans pull the air through.',
    live: [
      ['Coolant', (E) => n(E.water) + ' °C'],
      ['Fans', (E) => (on(E) ? (E.water > 92 ? 'Fast' : 'Slow') : 'Off')],
    ],
    subs: {
      core: ['Core', 'Flat tubes carry the coolant, and thin fins between them pass the heat to the air.'],
      tanks: ['Side tanks', 'Share the coolant over all of the tubes.'],
      shroud: ['Fan shroud', 'Makes the fans pull through the whole core.'],
      fans: ['Electric fans', 'Run when the engine computer asks for them, even at a standstill.'],
      hoses: ['Coolant hoses', 'Hot coolant goes in at the top, and cooler coolant returns to the pump.'],
    },
  },
  ltcooler: {
    name: 'Low-temperature circuit',
    group: 'Cooling',
    text: 'A second, separate cooling system that only serves the charge-air cooler. It stays much colder than the engine’s own coolant. An electric pump keeps it moving.',
    live: [
      ['Coolant here, about', (E) => n(32 + E.bar * 14) + ' °C'],
      ['Electric pump', (E) => (on(E) ? (E.bar > 0.1 ? 'Fast' : 'Slow') : 'Off')],
    ],
    subs: {
      core: ['Low-temperature radiator', 'Sits in front of the main radiator, where the air is coldest.'],
      tanks: ['Side tanks', 'Share the coolant over the tubes.'],
      pump: ['Electric pump', 'Runs as fast as the boost requires, whatever the engine speed.'],
      hoses: ['Hoses', 'Run back along the engine to the intake manifold.'],
    },
  },
  expansion: {
    name: 'Coolant expansion tank',
    group: 'Cooling',
    text: 'Coolant swells as it warms up. This tank gives it room, holds the pressure, and lets bubbles escape.',
    live: [['Coolant', (E) => n(E.water) + ' °C']],
    subs: {
      tank: ['Tank', 'See-through on the real car, so you can check the level.'],
      cap: ['Pressure cap', 'Holds the system under pressure so the coolant boils later. Never open it hot.'],
      hoses: ['Hoses', 'One brings in bubbles from the top, one feeds coolant back at the bottom.'],
      sensor: ['Level sensor', 'Warns you when coolant is low.'],
    },
  },
  // ---------- driveline
  gearbox: {
    name: '8-speed gearbox',
    group: 'Driveline',
    text: 'The ZF 8HP. Four planetary gearsets sit in one line, and their teeth never come apart. To change gear, the box only chooses which three of five clutches and brakes hold. Rings that are holding light up red. With just one swapped for every step, shifts are quick and smooth.',
    live: [
      ['Gear', (E) => (E.shift ? `${E.shift.from} to ${E.shift.to}` : E.sel === 'N' ? 'Neutral' : name(E.gear))],
      ['Holding now', (E) => (LOCKED[E.shift ? E.shift.to : E.gear] || 'None').split('').join(E.gear ? ', ' : '')],
      ['Ratio, engine to wheels', (E) => (E.gear ? n(RATIO[E.gear] * FINAL, 2) + ' to 1' : 'None')],
      ['Output shaft', (E) => n(axleRpm(E) * FINAL) + ' rpm'],
    ],
    subs: {
      casing: ['Gearbox case', 'One aluminium casting. The wide front end covers the torque converter and bolts to the engine.'],
      input: ['Input shaft', 'Brings the drive from the torque converter to the planet carrier of set 2 and to clutch C.'],
      oilpump: ['Oil pump', 'Makes the oil pressure that closes the clutches and brakes.'],
      set1: [
        'Gearset 1',
        'A sun gear in the middle, planets around it on a carrier, and a ring with teeth on the inside. Sun 48 teeth, ring 96. The long drum joins its carrier to the ring of set 4.',
      ],
      set2: ['Gearset 2', 'Sun 54 teeth, ring 96, and three planets. The input shaft turns its carrier in every gear.'],
      set3: ['Gearset 3', 'Sun 60 teeth, ring 96. Its sun is joined to the ring of set 2.'],
      set4: [
        'Gearset 4',
        'Sun 24 teeth, ring 96. Its carrier is the way out of the gearbox: whatever the gears do, this carrier turns the output shaft.',
      ],
      brakeA: ['Brake A', 'Holds the suns of sets 1 and 2 still. In use in gears 1, 2, 7, 8 and reverse.'],
      brakeB: ['Brake B', 'Holds the ring of set 1 still. In use in gears 1 to 5 and reverse.'],
      clutchC: ['Clutch C', 'Joins the input shaft to the sun of set 4. In use in gears 1, 3, 5, 6 and 7.'],
      clutchD: ['Clutch D', 'Joins the carrier of set 3 to the output. In use in gears 4 to 8 and reverse.'],
      clutchE: ['Clutch E', 'Locks set 3 together. In use in gears 2, 3, 4, 6 and 8.'],
      output: ['Output shaft', 'Takes the drive from the carrier of set 4 to the propeller shaft.'],
      park: ['Parking gear', 'A pawl drops between these teeth when you select P, and locks the wheels.'],
      mechatronic: ['Control unit and valves', 'Electric valves send oil pressure to the five clutches and brakes.'],
      pan: ['Oil pan', 'Holds the oil that cools the gears and squeezes the clutches.'],
    },
  },
  converter: {
    name: 'Torque converter',
    group: 'Driveline',
    text: 'Joins engine and gearbox with oil instead of a solid link. The pump throws oil at the turbine, which turns the gearbox. That lets the engine idle while the car stands still, and gives extra pull as you set off. Once the car rolls, a clutch inside closes and nothing slips any more.',
    live: [
      ['State', (E) => (!on(E) || !E.gear ? 'No load' : E.locked || E.shift ? 'Locked' : E.clutch > 0.05 ? 'Locking up' : 'Oil drive')],
      ['Extra pull', (E) => (on(E) && E.gear ? '×' + E.multiply.toFixed(2) : '×1.00')],
      ['Engine side', (E) => n(E.rpm) + ' rpm'],
      ['Gearbox side', (E) => n(E.gear ? axleRpm(E) * FINAL * RATIO[E.gear] : 0) + ' rpm'],
    ],
    subs: {
      cover: ['Cover', 'Bolted to the drive plate, so it always turns with the engine.'],
      pump: ['Pump', 'Welded to the cover. Its blades fling oil outwards and into the turbine.'],
      turbine: ['Turbine', 'Catches the oil and turns the gearbox’s input shaft.'],
      stator: [
        'Stator',
        'Stands still at first and turns the returning oil round, so that it helps the pump. This is where the extra pull comes from. At speed it spins along freely.',
      ],
      lockup: ['Lock-up clutch', 'Friction plates that join engine and gearbox directly.'],
      piston: ['Lock-up piston', 'Oil pressure pushes it against the plates. It turns red as the clutch grips.'],
      damper: ['Damper springs', 'Soak up the pulse of each firing cylinder before it reaches the gears.'],
    },
  },
  driveshaft: {
    name: 'Propeller shaft',
    group: 'Driveline',
    text: 'Carries the drive from the gearbox at the front to the final drive between the rear wheels. It is shortened here so that everything fits in view.',
    live: [
      ['Shaft speed', (E) => n(axleRpm(E) * FINAL) + ' rpm'],
      ['Torque carried, about', (E) => carried(E, 1)],
    ],
    subs: {
      shaft: ['Shaft tube', 'A hollow tube is nearly as strong as a solid bar, and much lighter.'],
      coupling: ['Flexible couplings', 'Rubber discs that take the sharp edge off changes in drive.'],
      bearing: ['Centre bearing', 'Hangs in rubber from the floor of the car and keeps the shaft from whipping.'],
    },
  },
  diff: {
    name: 'Final drive and differential',
    group: 'Driveline',
    text: 'Turns the drive through a right angle and slows it once more, here by 2.81 to 1. The differential lets the outer wheel turn faster in a bend. It does not lock. If one wheel spins, the car’s electronics brake it.',
    live: [
      ['Wheel speed', (E) => n(axleRpm(E)) + ' rpm'],
      ['Torque at the axle, about', (E) => carried(E, FINAL * 0.9)],
      ['Traction control', (E) => (E.tcs > 0.04 ? 'Holding back power' : 'Not needed')],
    ],
    subs: {
      pinion: ['Drive pinion', 'The small bevel gear, driven by the propeller shaft.'],
      ring: ['Ring gear', 'The large bevel gear. Together with the pinion it sets the final drive ratio.'],
      carrier: ['Carrier', 'Bolted to the ring gear. It holds the small gears that share out the drive.'],
      spiders: ['Spider gears', 'Stay still on their pin when driving straight, and roll when one wheel must turn faster.'],
      side_gears: ['Side gears', 'One for each half shaft.'],
      housing: ['Housing', 'A separate case, filled with its own oil.'],
    },
  },
  halfshaft: {
    name: 'Half shaft',
    group: 'Driveline',
    text: 'Takes the drive from the differential to one rear wheel. The joints at each end keep turning smoothly while the wheel moves up and down over bumps.',
    live: [
      ['Speed', (E) => n(axleRpm(E)) + ' rpm'],
      ['Torque, about', (E) => carried(E, FINAL * 0.45)],
    ],
    subs: {
      shaft: ['Shaft', 'A steel bar that twists a tiny amount under full load.'],
      inner_joint: ['Inner joint', 'Bolted to the differential. It can also slide in and out a little.'],
      outer_joint: ['Outer joint', 'Its splined end passes through the wheel hub.'],
      balls: ['Balls and cage', 'Six balls roll in curved grooves, so both sides always turn at the same speed.'],
      boots: ['Rubber boots', 'Keep the grease in and the dirt out.'],
    },
  },
  wheel: {
    name: 'Rear wheel and brake',
    group: 'Driveline',
    text: 'The 540i drives its rear wheels only. All the work of the engine reaches the road through two patches of rubber, each about the size of a hand. Press the brake to slow the car.',
    live: [
      ['Road speed', mph],
      ['Wheel speed', (E) => n(axleRpm(E)) + ' rpm'],
      ['Brake', (E) => n(E.brake * 100) + ' %'],
    ],
    subs: {
      tyre: ['Tyre', '245/45 R18. Its grip is what limits the first seconds of a full-throttle start.'],
      rim: ['Wheel rim', 'Thin spokes leave room for air to reach the brake.'],
      disc: ['Brake disc', 'Two faces with air channels between them.'],
      caliper: ['Brake caliper', 'Squeezes the pads against the disc. It does not turn with the wheel.'],
      pads: ['Brake pads', 'Friction blocks on steel plates. They wear away so the disc does not.'],
      hub: ['Wheel hub and bearing', 'Joins wheel, disc and half shaft, and carries the weight of the car.'],
    },
  },
  ecu: {
    name: 'Engine computer',
    group: 'Control',
    text: 'Reads the sensors and decides on valve lift, fuel, spark and boost for every single firing. When you press the accelerator here, you are only asking it for more torque.',
    live: [
      ['Decisions, about', (E) => n(on(E) ? E.rpm / 20 : 0) + ' firings per second'],
      ['Rev limiter', (E) => (E.cut ? 'Cutting fuel' : 'Not active')],
      ['Traction control', (E) => (E.tcs > 0.04 ? 'Holding back power' : 'Not needed')],
    ],
    subs: {
      case: ['Case', 'The ribs carry heat away from the electronics.'],
      board: ['Circuit board', 'The large chip is the processor. The parts along the edge switch the injectors and coils.'],
      plugs: ['Connectors', 'Pins for the sensors, injectors, coils and motors.'],
      loom: ['Wiring loom', 'Joins the computer to the rest of the engine.'],
    },
  },
};
