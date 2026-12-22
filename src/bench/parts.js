// What each component is, what it does, and what its pieces are. live() rows read the running engine.
const n = (v, d = 0) => v.toLocaleString('en', { minimumFractionDigits: d, maximumFractionDigits: d });
import { RATIO, FINAL, REV } from './sim.js';
import { LOCKED } from './gearsets.js';
const on = (E) => E.state === 'running',
  axleRpm = (E) => ((Math.abs(E.v) / 0.342) * 30) / Math.PI,
  mph = (E) => n(E.kmh / 1.609) + ' mph',
  name = (g) => (g === REV ? 'Reverse' : String(g));
export const COMPS = {
  turbo: {
    name: 'Turbocharger',
    group: 'Air and boost',
    text: 'Two of these sit inside the V, between the cylinder banks. That “hot inside V” keeps the path from exhaust valve to turbine very short, so boost arrives sooner. Exhaust gas spins the turbine, the turbine spins the compressor on the same shaft, and the compressor packs more air into the engine.',
    live: [
      ['Shaft speed', (E) => n(E.turbo * 1000) + ' rpm'],
      ['Boost', (E) => n(E.boost * E.tune.boost, 2) + ' bar'],
      ['Exhaust gas', (E) => n(E.egt) + ' °C'],
    ],
    subs: {
      comp_housing: [
        'Compressor housing',
        'A cast aluminium snail. Air enters the round mouth, leaves the wheel at very high speed, and slows down in the widening scroll. Slowing the air is what turns its speed into pressure.',
      ],
      comp_wheel: [
        'Compressor wheel',
        'Six full blades and six shorter splitter blades. The splitters add flow at the rim without choking the inlet. The tips curve backwards to keep the airflow stable.',
      ],
      centre: [
        'Bearing housing',
        'Holds the shaft, feeds it with engine oil and coolant, and keeps turbine heat away from the compressor.',
      ],
      bearings: [
        'Journal and thrust bearings',
        'The shaft floats on a thin film of oil, so metal never touches metal at speed. The copper-coloured thrust ring stops it moving end to end.',
      ],
      shaft: ['Shaft', 'Joins turbine to compressor. At full boost it turns at up to 186,000 rpm, about 3,100 turns every second.'],
      turb_wheel: [
        'Turbine wheel',
        'Works in the full exhaust stream, so it is made from a heat-resistant nickel alloy. The gas enters at the rim and leaves along the axis, giving up energy as it turns.',
      ],
      turb_housing: [
        'Twin-scroll turbine housing',
        'Two separate channels feed the wheel. Each takes exhaust pulses from two cylinders, so pulses do not interfere with one another and the turbo responds faster at low revs.',
      ],
      wastegate: [
        'Wastegate actuator',
        'An electric or pneumatic arm that opens a bypass around the turbine. It is how the engine limits boost.',
      ],
      shield: ['Heat shield', 'Keeps radiant heat off wiring, hoses and the bonnet.'],
      clamps: ['V-band clamps', 'Hold the three housings together and allow them to be rotated to line up with the pipes.'],
    },
  },
  cooler: {
    name: 'Charge-air cooler',
    group: 'Air and boost',
    text: 'Compressing air heats it, and hot air is thin. Water-cooled cores bring the charge temperature back down between turbo and throttle, so each cylinder gets more oxygen and is less likely to knock.',
    live: [
      ['Air in, about', (E) => n(28 + E.boost * 118) + ' °C'],
      ['Air out, about', (E) => n(28 + E.boost * 17) + ' °C'],
      ['Boost', (E) => n(E.boost * E.tune.boost, 2) + ' bar'],
    ],
    subs: {
      core: [
        'Cooler core',
        'Stacked plates carry coolant, and folded fins between them carry the air. The fins multiply the area that heat can cross.',
      ],
      tanks: ['End tanks', 'Spread the air evenly over the whole face of the core, then gather it again.'],
      water: ['Coolant hoses', 'A separate low-temperature water circuit, cooler than the one that serves the engine block.'],
      hot_pipe: ['Hot charge pipe', 'Carries compressed air from the turbo down to the cooler.'],
      cold_pipe: ['Cold charge pipe', 'Carries cooled air up to the throttle body.'],
    },
  },
  intake: {
    name: 'Intake manifold',
    group: 'Air and boost',
    text: 'With the exhaust inside the V, the intake moves to the outside. Each bank has its own plenum and throttle. The plenum is a calm reservoir, so all four cylinders breathe the same air.',
    live: [
      ['Manifold pressure', (E) => n(E.map, 2) + ' bar abs'],
      ['Throttle', (E) => n(E.throttle * 100) + ' %'],
    ],
    subs: {
      plenum: [
        'Plenum and runners',
        'Four short runners feed the ports. Short runners suit a turbocharged engine, because boost fills the cylinders without needing long tuned pipes.',
      ],
      flange: ['Port flange', 'Seals the manifold against the cylinder head.'],
      throttle_body: [
        'Throttle body',
        'An electric motor turns the plate. The accelerator pedal only sends a request to the engine computer.',
      ],
      throttle_plate: ['Throttle plate', 'A brass-coloured disc on a spindle. Press the accelerator and watch it swing open.'],
      sensor: ['Pressure sensor', 'Tells the engine computer how much air is in the manifold, so it can meter the right fuel.'],
    },
  },
  exhaust: {
    name: 'Exhaust manifold',
    group: 'Exhaust',
    text: 'Collects gas from four exhaust ports and pairs them into the two channels of the twin-scroll turbine. It is the hottest fixed part of the engine. Hold the load up and it begins to glow.',
    live: [
      ['Exhaust gas', (E) => n(E.egt) + ' °C'],
      ['Load', (E) => n(E.boost * 100) + ' % boost'],
    ],
    subs: {
      runners: ['Runners', 'Four pipes, joined in pairs so that pulses from paired cylinders arrive one after another.'],
      collector: ['Turbine flange', 'Bolts straight to the twin-scroll housing. The divider keeps both gas streams apart.'],
      flanges: ['Port flanges', 'One for each cylinder. Separate flanges let the hot pipes grow without bending the head.'],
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
      shell: ['Steel shell', 'Holds the brittle ceramic in place behind a layer of matting.'],
      monolith: [
        'Ceramic monolith',
        'A honeycomb with a precious-metal coating. The real part has hundreds of channels per square inch. Ours is coarser so you can see them.',
      ],
      outlet: ['Outlet pipe', 'Leads down to the rest of the exhaust under the car.'],
      sensor: ['Oxygen sensor', 'Reads leftover oxygen, which lets the engine computer trim the fuel many times a second.'],
    },
  },
  cover: {
    name: 'Cam cover and coils',
    group: 'Top end',
    text: 'Seals the oil in above the camshafts and carries one ignition coil for each cylinder.',
    live: [['Sparks per second', (E) => n(E.state === 'running' ? E.rpm / 15 : 0)]],
    subs: {
      cover: ['Cover', 'A thin casting, ribbed for stiffness so that it does not ring like a drum.'],
      coils: ['Ignition coils', 'Each steps battery voltage up to tens of thousands of volts, right on top of its own spark plug.'],
      bolts: ['Cover bolts', 'Tightened from the middle outwards so the gasket is squeezed evenly.'],
      gasket: ['Gasket', 'A rubber seal that follows the edge of the head.'],
      oilcap: ['Oil filler cap', 'Fitted on both banks in this model.'],
    },
  },
  head: {
    name: 'Cylinder head',
    group: 'Top end',
    text: 'Closes the top of four cylinders. Each has two intake valves, two exhaust valves, a spark plug and a fuel injector in the centre. Two camshafts per head open the valves at exactly the right moment, once every two turns of the crank.',
    live: [
      ['Valve openings per second', (E) => n((E.rpm / 120) * 16)],
      ['Camshaft speed', (E) => n(E.rpm / 2) + ' rpm'],
    ],
    subs: {
      casting: [
        'Head casting',
        'Aluminium with zirconium added for strength at high temperature. Intake ports are on the outside, exhaust ports face into the V.',
      ],
      gasket: ['Head gasket', 'Layers of steel that hold back combustion pressure while oil and water pass through beside it.'],
      intake_valves: [
        'Intake valves',
        'Eight per head, larger than the exhaust valves because air going in needs more help than gas going out.',
      ],
      exhaust_valves: [
        'Exhaust valves',
        'Smaller, darker and much hotter. They shed most of their heat through the seat each time they close.',
      ],
      springs: [
        'Valve springs',
        'Close the valves and keep them following the cam. If they were too weak, the valves would float at high revs.',
      ],
      followers: ['Cam followers', 'Small levers between lobe and valve. They keep friction low and take up clearance by themselves.'],
      cam_in: [
        'Intake camshaft',
        'Egg-shaped lobes push the followers. An adjuster can turn the whole shaft earlier or later while the engine runs.',
      ],
      cam_ex: ['Exhaust camshaft', 'Turns at half crank speed, and opens its valves just before the piston reaches the bottom.'],
      cam_caps: ['Cam bearing caps', 'Hold each camshaft in five places with a film of oil.'],
      injectors: [
        'Piezo injectors',
        'A crystal stack that changes length when voltage is applied. It can fire several tiny, precise sprays in a single stroke.',
      ],
      plugs: ['Spark plugs', 'The spark jumps the small gap at the tip and lights the mixture shortly before top dead centre.'],
    },
  },
  fuel: {
    name: 'High-pressure fuel system',
    group: 'Top end',
    text: 'Petrol is injected directly into the cylinders. Published figures for this engine give a variable fuel pressure of 100 to 200 bar.',
    live: [
      ['Rail pressure, about', (E) => n(E.state === 'running' ? 100 + E.throttle * 60 + E.boost * 40 : 0) + ' bar'],
      ['Fuel flow', (E) => n(E.fuel, 1) + ' L/h'],
    ],
    subs: {
      rail: ['Fuel rail', 'A thick steel tube that stores fuel at pressure for all four injectors.'],
      lines: ['Injector lines', 'Short, stiff steel pipes. Any flex would blur the timing of the spray.'],
      pump: ['High-pressure pump', 'A single-piston pump pushed by a cam.'],
      plunger: ['Pump plunger', 'Moves up and down with the camshaft and squeezes the fuel.'],
      feed: ['Rail feed pipe', 'Carries pressurised fuel from pump to rail.'],
    },
  },
  piston: {
    name: 'Piston and connecting rod',
    group: 'Bottom end',
    text: 'Combustion pushes the piston down, and the rod turns that push into rotation. Every piston stops and restarts twice per turn of the crank.',
    live: [
      ['Mean piston speed', (E) => n((2 * 0.092 * E.rpm) / 60, 1) + ' m/s'],
      ['Peak acceleration, about', (E) => n((0.046 * ((E.rpm * Math.PI) / 30) ** 2 * 1.31) / 9.81) + ' g'],
      ['Strokes per second', (E) => n(E.rpm / 30)],
    ],
    subs: {
      crown: [
        'Piston',
        '83 mm across. The pockets in the crown clear the open valves. The dark patches on the skirt are a low-friction coating.',
      ],
      rings: [
        'Piston rings',
        'Two compression rings seal the gas. The third scrapes oil back down the wall. The gaps are placed at different angles so they never line up.',
      ],
      pin: ['Wrist pin', 'A hollow steel pin, free to turn in both piston and rod, held by a wire clip at each end.'],
      rod: [
        'Connecting rod',
        'Forged steel with an I-shaped section, which is stiff in the direction it is pushed and light everywhere else.',
      ],
      cap: ['Rod cap', 'Clamps the big end round the crankpin. Rod and cap are made as a matched pair.'],
      shells: [
        'Bearing shells',
        'Thin half-rings that ride on pressurised oil. They are soft on purpose, so they wear instead of the crank.',
      ],
      bolts: [
        'Rod bolts',
        'Carry the whole pull of the piston at top dead centre. They are among the most highly stressed bolts in the engine.',
      ],
    },
  },
  crank: {
    name: 'Crankshaft',
    group: 'Bottom end',
    text: 'A forged steel shaft with four crankpins set 90 degrees apart. This cross-plane layout makes the two banks fire unevenly, which is where the deep V8 burble comes from.',
    live: [
      ['Speed', (E) => n(E.rpm) + ' rpm'],
      ['Torque at the brake', (E) => n(E.torque) + ' Nm'],
      ['Power strokes per second', (E) => n(E.state === 'running' ? E.rpm / 15 : 0)],
    ],
    subs: {
      shaft: [
        'Crankshaft',
        'Five main journals run in the block. Four crankpins each carry two rods. The heavy webs opposite the pins balance the pistons, and the small holes feed oil to the rod bearings.',
      ],
      bearings: ['Main bearings', 'Half-shells above and below each journal. Oil enters through the block.'],
      trigger: ['Trigger wheel', 'Sixty teeth with two missing. The gap tells the engine computer exactly where the crank is.'],
      flywheel: ['Flywheel and ring gear', 'Smooths the pulses between firings. The starter motor bites into its outer teeth.'],
      damper: ['Vibration damper', 'A rubber ring between hub and rim soaks up twisting vibration. It also drives the belt.'],
    },
  },
  block: {
    name: 'Engine block',
    group: 'Bottom end',
    text: 'Sand-cast aluminium with a closed deck, so the tops of the cylinders are tied to the outer walls. Bore 83 mm, stroke 92 mm, 90 degrees between the banks, 3,982 cc in all. The dry engine weighs 209 kg.',
    live: [
      ['Coolant', (E) => n(E.water) + ' °C'],
      ['Oil', (E) => n(E.oil) + ' °C'],
    ],
    subs: {
      casting: [
        'Block casting',
        'Holds the crank, the cylinders and the passages for water and oil. Look for the slots around the bores, where coolant passes up into the head.',
      ],
      cooler: ['Valley cover', 'Closes off the floor of the V beneath the turbos.'],
      liners: [
        'NANOSLIDE bores',
        'An iron-carbon coating only a fraction of a millimetre thick, sprayed on and polished like a mirror. AMG says it is twice as hard as a cast-iron liner. Shown here as separate sleeves so you can see it.',
      ],
      caps: ['Main bearing caps', 'Five steel caps that hold the crank down against combustion.'],
    },
  },
  sump: {
    name: 'Dry sump and oil pumps',
    group: 'Lubrication',
    text: 'A normal engine keeps its oil in a deep pan. Here pumps pull oil out of a shallow pan and send it to a separate 12-litre tank, so the engine can sit lower and never runs short of oil in hard corners.',
    live: [
      ['Oil pressure', (E) => n(E.oilP, 1) + ' bar'],
      ['Oil', (E) => n(E.oil) + ' °C'],
      ['Scavenge flow, up to', (E) => n(Math.min(250, (E.rpm / 7200) * 250)) + ' L/min'],
    ],
    subs: {
      pan: ['Oil pan', 'Shallow, because it only catches oil. Fins shed heat and add stiffness.'],
      tray: ['Windage tray', 'Stops the spinning crank whipping oil into foam.'],
      pump_body: ['Pump housing', 'Two pumps in line, driven together.'],
      scavenge: [
        'Suction stage',
        'The larger pair of gears. It moves far more than the pressure stage needs, because it also pulls up air.',
      ],
      pressure: ['Pressure stage', 'Sends clean oil from the tank to the bearings, cams, turbos and piston cooling jets.'],
      pickup: ['Pickup and strainer', 'A mesh keeps debris out of the pump.'],
      filter: ['Oil filter', 'All oil passes through here before it reaches a bearing.'],
    },
  },
  timing: {
    name: 'Timing drive',
    group: 'Front end',
    text: 'Chains link crank to camshafts, so valves and pistons can never meet. The cam sprockets have twice as many teeth, which makes the cams turn at half speed.',
    live: [
      ['Crank', (E) => n(E.rpm) + ' rpm'],
      ['Cams', (E) => n(E.rpm / 2) + ' rpm'],
    ],
    subs: {
      sprocket: ['Crank sprockets', 'Twenty teeth each, one for each bank.'],
      chain: ['Timing chains', 'Count the links as they pass in slow motion. Two turns of the crank make one turn of the cams.'],
      adj_in: [
        'Intake cam adjusters',
        'Oil pressure turns the inner rotor against the sprocket, moving valve timing while the engine runs.',
      ],
      adj_ex: [
        'Exhaust cam adjusters',
        'Work the same way on the exhaust side. Together they control how long both sets of valves are open at once.',
      ],
      magnets: ['Adjuster solenoids', 'Push a small oil valve in the nose of each adjuster.'],
      guides: ['Guide rails', 'Low-friction rails that stop the chain whipping.'],
    },
  },
  front: {
    name: 'Front cover',
    group: 'Front end',
    text: 'Encloses the chain drive and seals the front of the engine. Remove it and the timing drive is right behind.',
    live: [],
    subs: {
      casting: ['Cover casting', 'The crossed ribs keep a wide, thin plate quiet.'],
      seal: ['Crank seal', 'A rubber lip that lets the crank turn while the oil stays in.'],
    },
  },
  belt: {
    name: 'Accessory belt',
    group: 'Front end',
    text: 'One ribbed belt takes power from the crank to the alternator, water pump and air-conditioning compressor.',
    live: [['Belt speed', (E) => n(((E.rpm * Math.PI) / 30) * 0.0565, 1) + ' m/s']],
    subs: { belt: ['Ribbed belt', 'Six V-shaped ribs grip the pulleys, so a narrow belt can carry a lot of power.'] },
  },
  waterpump: {
    name: 'Water pump',
    group: 'Front end',
    text: 'Pushes coolant through the block and heads to carry waste heat to the radiators.',
    live: [
      ['Impeller', (E) => n((E.rpm * 0.565) / 0.365) + ' rpm'],
      ['Coolant', (E) => n(E.water) + ' °C'],
    ],
    subs: {
      housing: ['Pump housing', 'The curved outlet guides water away from the rim of the impeller.'],
      impeller: ['Impeller', 'Curved vanes throw water outwards.'],
      shaft: ['Shaft and bearing', 'Runs in a sealed bearing.'],
      pulley: ['Pulley', 'Its size sets how fast the pump turns.'],
    },
  },
  alternator: {
    name: 'Alternator',
    group: 'Front end',
    text: 'Turns some of the engine’s work into electricity for the car and battery.',
    live: [
      ['Rotor', (E) => n((E.rpm * 0.565) / 0.245) + ' rpm'],
      ['Output, about', (E) => (E.rpm > 500 && E.state === 'running' ? '14.2' : '0') + ' V'],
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
    live: [['Shaft', (E) => n((E.rpm * 0.565) / 0.305) + ' rpm']],
    subs: {
      body: ['Body', 'Holds the pressure side of the refrigerant circuit.'],
      swash: ['Swash plate and pistons', 'A tilted disc. As it turns, it pushes seven small pistons back and forth.'],
      clutch: ['Pulley and clutch', 'Lets the compressor rest when it is not needed.'],
    },
  },
  starter: {
    name: 'Starter motor',
    group: 'Bottom end',
    text: 'Works for about a second. Press start and watch its pinion jump into the flywheel’s teeth.',
    live: [
      ['State', (E) => (E.state === 'cranking' ? 'Cranking' : 'Resting')],
      ['Crank', (E) => n(E.rpm) + ' rpm'],
    ],
    subs: {
      motor: ['Motor', 'Small, but it draws hundreds of amps for a moment.'],
      solenoid: ['Solenoid', 'Closes the heavy contacts and throws the pinion forward.'],
      pinion: ['Pinion', 'Eleven teeth against the flywheel’s 132, a 12 to 1 reduction.'],
    },
  },

  gearbox: {
    name: '9-speed gearbox',
    group: 'Driveline',
    text: 'The AMG SPEEDSHIFT MCT 9G bolts straight to the engine. It has no pairs of gears that slide in and out. Four planetary gearsets sit in one line, and their teeth never come apart. To change gear, it only chooses which three of six clutches and brakes hold. Rings that are holding light up red.',
    live: [
      ['Gear', (E) => (E.shift ? `${E.shift.from} to ${E.shift.to}` : E.sel === 'N' ? 'Neutral' : name(E.gear))],
      ['Holding now', (E) => (LOCKED[E.shift ? E.shift.to : E.gear] || 'None').split('').join(E.gear ? ', ' : '')],
      ['Ratio, engine to wheels', (E) => (E.gear ? n(RATIO[E.gear] * FINAL, 2) + ' to 1' : 'None')],
      ['Output shaft', (E) => n(axleRpm(E) * FINAL) + ' rpm'],
    ],
    subs: {
      casing: ['Gearbox case', 'One aluminium casting. The wide front end covers the start clutch and bolts to the engine.'],
      input: [
        'Input shaft',
        'Brings the drive from the start clutch. It turns the first sun gear, and runs right through the middle to the fourth planet carrier.',
      ],
      set1: [
        'Gearset 1',
        'A sun gear in the middle, four planets around it on a carrier, and a ring with teeth on the inside. The sun has 46 teeth and the ring 98. The input shaft drives this sun.',
      ],
      set2: ['Gearset 2', 'Sun 44 teeth, ring 100. Its carrier is joined to the ring of set 1, and its ring drives the sun of set 3.'],
      set3: [
        'Gearset 3',
        'Sun 37 teeth, ring 83. Its carrier is the way out of the gearbox: whatever the gears do, this carrier turns the output shaft.',
      ],
      set4: [
        'Gearset 4',
        'Sun 34 teeth, ring 86. Used from fourth gear up. It shares its sun shaft with set 3, and the input shaft turns its carrier.',
      ],
      brakeA: ['Brake A', 'Holds the sun of set 2 still. In use in gears 1, 3, 5, 7, 9 and reverse.'],
      brakeB: ['Brake B', 'Holds the ring of set 3 still. In use in gears 1 to 4 and reverse, where the car needs pulling power.'],
      brakeC: [
        'Brake C',
        'Holds the carrier of set 1 still. In use in gears 8, 9 and reverse. With A and B it turns the direction around for reverse.',
      ],
      clutchD: ['Clutch D', 'Joins the ring of set 4 to the output. In use from gear 4 up.'],
      clutchE: ['Clutch E', 'Joins the carrier of set 1 to the ring of set 2. In use in gears 1, 2, 6, 7 and 8.'],
      clutchF: ['Clutch F', 'Joins the sun and the carrier of set 1, so the whole set turns as one block. In use in gears 2 to 6.'],
      output: [
        'Output drum and shaft',
        'A drum that reaches around set 4 to the carrier of set 3, and takes the drive out to the propeller shaft.',
      ],
      mechatronic: [
        'Control unit and valves',
        'Electric valves send oil pressure to the six clutches and brakes. For most shifts one lets go while another takes hold.',
      ],
      pan: ['Oil pan', 'Holds the oil that cools the gears and squeezes the clutches. The fins shed heat.'],
    },
  },
  clutch: {
    name: 'Wet start clutch',
    group: 'Driveline',
    text: 'Most automatics start off through a torque converter, where oil passes the drive along. AMG fits this stack of plates instead, running in oil. It is lighter and answers the accelerator sooner. It slips as you pull away, then locks.',
    live: [
      ['Clutch', (E) => (!on(E) || !E.gear ? 'Open' : E.locked || E.shift ? 'Closed' : E.clutch ? 'Slipping' : 'Open')],
      ['Grip, about', (E) => n(on(E) && E.gear ? E.clutch * 100 : 0) + ' %'],
      ['Engine side', (E) => n(E.rpm) + ' rpm'],
      ['Gearbox side', (E) => n(E.gear ? axleRpm(E) * FINAL * RATIO[E.gear] : 0) + ' rpm'],
    ],
    subs: {
      drum: ['Clutch drum', 'Bolted to the flywheel, so it always turns with the engine. Its slots carry the steel plates.'],
      steel: ['Steel plates', 'Turn with the engine.'],
      friction: [
        'Friction plates',
        'Sit between the steel plates and turn with the gearbox. Oil flows between them to carry the heat away.',
      ],
      hub: ['Hub', 'Carries the friction plates and passes the drive on.'],
      piston: ['Piston', 'Oil pressure pushes this ring against the stack. It turns red as the clutch grips.'],
      damper: ['Damper springs', 'Soak up the pulse of each firing cylinder before it reaches the gears.'],
    },
  },
  driveshaft: {
    name: 'Propeller shaft',
    group: 'Driveline',
    text: 'Carries the drive from the gearbox at the front to the final drive between the rear wheels. It turns slower than the engine in low gears, and faster than the engine in the top three. It is shortened here so that everything fits in view.',
    live: [
      ['Shaft speed', (E) => n(axleRpm(E) * FINAL) + ' rpm'],
      ['Torque carried, about', (E) => n(E.gear && E.locked ? Math.max(0, E.torque) * RATIO[E.gear] : 0) + ' Nm'],
    ],
    subs: {
      shaft: ['Shaft tube', 'A hollow tube is nearly as strong as a solid bar, and much lighter.'],
      coupling: ['Flexible couplings', 'Rubber discs that take the sharp edge off changes in drive.'],
      bearing: ['Centre bearing', 'Hangs in rubber from the floor of the car and keeps the shaft from whipping.'],
    },
  },
  diff: {
    name: 'Final drive and locking differential',
    group: 'Driveline',
    text: 'Turns the drive through a right angle and slows it by 2.82 to 1. The differential lets the outer wheel turn faster in a bend. Clutch plates inside can lock both sides together when one wheel starts to spin.',
    live: [
      ['Wheel speed', (E) => n(axleRpm(E)) + ' rpm'],
      ['Torque at the axle, about', (E) => n(E.gear && E.locked ? Math.max(0, E.torque) * RATIO[E.gear] * FINAL * 0.9 : 0) + ' Nm'],
      ['Traction control', (E) => (E.tcs > 0.04 ? 'Holding back power' : 'Not needed')],
    ],
    subs: {
      pinion: ['Drive pinion', 'The small bevel gear, driven by the propeller shaft.'],
      ring: ['Ring gear', 'The large bevel gear. Together with the pinion it sets the final drive ratio.'],
      carrier: ['Carrier', 'Bolted to the ring gear. It holds the small gears that share out the drive.'],
      spiders: ['Spider gears', 'Stay still on their pin when driving straight, and roll when one wheel must turn faster.'],
      side_gears: ['Side gears', 'One for each half shaft.'],
      lock: ['Locking clutch packs', 'On this car an electronic control presses them together. More pressure means more lock.'],
      housing: ['Housing', 'A separate aluminium case, filled with its own oil.'],
    },
  },
  halfshaft: {
    name: 'Half shaft',
    group: 'Driveline',
    text: 'Takes the drive from the differential to one rear wheel. The joints at each end keep turning smoothly while the wheel moves up and down over bumps.',
    live: [
      ['Speed', (E) => n(axleRpm(E)) + ' rpm'],
      ['Torque, about', (E) => n(E.gear && E.locked ? Math.max(0, E.torque) * RATIO[E.gear] * FINAL * 0.45 : 0) + ' Nm'],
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
    text: 'The end of the line. All the work of the engine reaches the road through two patches of rubber, each about the size of a hand. Press the brake to slow the car.',
    live: [
      ['Road speed', mph],
      ['Wheel speed', (E) => n(axleRpm(E)) + ' rpm'],
      ['Brake', (E) => n(E.brake * 100) + ' %'],
    ],
    subs: {
      tyre: ['Tyre', '295/30 R20, the rear size of the AMG GT S. Its grip is what limits the first seconds of a full-throttle start.'],
      rim: ['Wheel rim', 'Ten pairs of thin spokes leave room for air to reach the brake.'],
      disc: ['Brake disc', 'Two faces with air channels between them. The drilled holes help water and gas escape.'],
      caliper: ['Brake caliper', 'Pistons on both sides squeeze the pads against the disc. It does not turn with the wheel.'],
      pads: ['Brake pads', 'Friction blocks on steel plates. They wear away so the disc does not.'],
      hub: ['Wheel hub and bearing', 'Joins wheel, disc and half shaft, and carries the weight of the car.'],
    },
  },

  airbox: {
    name: 'Air filter box',
    group: 'Air and boost',
    text: 'The first stop for air on its way to the turbo. One box for each side of the engine.',
    live: [['Air drawn in, about', (E) => n(on(E) ? (E.rpm / 60) * 2 * 0.95 * E.map * 1.0 : 0) + ' L/s']],
    subs: {
      lid: ['Lid and inlet', 'Takes in cool air from the front of the car.'],
      filter: ['Filter element', 'Folded paper. The folds give a large area in a small box.'],
      base: ['Base and turbo pipe', 'Leads the clean air to the mouth of the compressor.'],
      sensor: ['Air sensor', 'Reports on the incoming air to the engine computer.'],
    },
  },
  oiltank: {
    name: 'Dry-sump oil tank',
    group: 'Bottom end',
    text: 'The engine keeps its oil in this separate tank, not in a deep pan underneath. That lets the engine sit lower, and the pump never sucks air in a hard bend.',
    live: [
      ['Oil temperature', (E) => n(E.oil) + ' °C'],
      ['Oil pressure', (E) => n(E.oilP, 1) + ' bar'],
    ],
    subs: {
      shell: ['Tank', 'Tall and narrow, so the pick-up at the bottom always stays covered.'],
      swirl: ['Swirl pot', 'Returning oil is foamy. Spinning it down the wall separates the air from the oil.'],
      baffles: ['Baffles', 'Plates with holes that stop the oil from sloshing.'],
      cap: ['Filler cap and dipstick', 'Check the level here with the engine warm.'],
      hoses: ['Oil hoses', 'One brings oil back from the scavenge pumps, one feeds the pressure pump.'],
    },
  },
  mounts: {
    name: 'Engine mount',
    group: 'Bottom end',
    text: 'Carries the weight of the engine and keeps its shaking out of the cabin. On some AMG GT models the mounts hold a fluid that stiffens when a magnetic field is switched on: soft for comfort, firm for hard driving.',
    live: [['Firing pulses', (E) => n(on(E) ? E.rpm / 15 : 0) + ' per second']],
    subs: {
      bracket: ['Engine bracket', 'Bolts to the side of the block.'],
      rubber: ['Rubber cushion', 'Soaks up the small, quick vibrations.'],
      core: ['Coil and piston', 'The coil makes the magnetic field that thickens the fluid.'],
      body: ['Mount body', 'Fixed to the frame of the car.'],
    },
  },
  radiator: {
    name: 'Radiator and fans',
    group: 'Front end',
    text: 'Gets rid of the heat that the coolant picks up in the engine. At speed the wind is enough. When the car is slow, the fans pull the air through.',
    live: [
      ['Coolant', (E) => n(E.water) + ' °C'],
      ['Fans', (E) => (on(E) ? (E.water > 92 ? 'Fast' : 'Slow') : 'Off')],
    ],
    subs: {
      core: ['Core', 'Flat tubes carry the coolant, and thin fins between them pass the heat to the air.'],
      tanks: ['Side tanks', 'Share the coolant over all of the tubes.'],
      shroud: ['Fan shroud', 'Makes the fans pull through the whole core, not only the part in front of them.'],
      fans: ['Electric fans', 'Run when the engine computer asks for them, even at a standstill.'],
      hoses: ['Coolant hoses', 'Hot coolant goes in at the top, and cooler coolant returns to the pump.'],
    },
  },
  ecu: {
    name: 'Engine computer',
    group: 'Control',
    text: 'Reads the sensors and decides on throttle, fuel, spark and boost for every single firing. When you press the accelerator here, you are only asking it for more torque.',
    live: [
      ['Decisions, about', (E) => n(on(E) ? E.rpm / 15 : 0) + ' firings per second'],
      ['Rev limiter', (E) => (E.cut ? 'Cutting fuel' : 'Not active')],
      ['Traction control', (E) => (E.tcs > 0.04 ? 'Holding back power' : 'Not needed')],
    ],
    subs: {
      case: ['Case', 'The ribs carry heat away from the electronics.'],
      board: ['Circuit board', 'The large chip is the processor. The parts along the edge switch the injectors and coils.'],
      plugs: ['Connectors', 'Gold-coloured pins for the sensors, injectors, coils and throttles.'],
      loom: ['Wiring loom', 'Joins the computer to the rest of the engine.'],
    },
  },
};
