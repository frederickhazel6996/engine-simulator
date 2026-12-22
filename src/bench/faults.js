// Faults you can set, find and repair, and what happens when a tuned part goes past its limit.
export const FAULTS = {
  misfire: {
    name: 'Misfire',
    say: 'It shakes at idle, misses a beat, and feels weak.',
    hear: 'A beat is missing over and over, with an electric crackle and pops from the exhaust.',
    see: 'The engine jolts on every missed beat, and sparks jump from the dead coil.',
    tag: (f) => `Dead coil, cylinder ${f.cyl + 1}`,
    what: (f) =>
      `The ignition coil on cylinder ${f.cyl + 1} has died. That cylinder gets air and fuel but no spark, so one beat in eight is missing.`,
    look: 'Seven cylinders pull evenly and one shows nothing. Boost, oil and fuel pressure are normal.',
    fix: 'coils',
    done: 'All eight cylinders fire again.',
  },
  leak: {
    name: 'Boost leak',
    say: 'It feels flat when I accelerate, and something hisses under the bonnet.',
    hear: 'A hiss at idle that turns into a loud rush of air when you accelerate.',
    see: 'Air shoots out of the split pipe, and the pipe shudders.',
    tag: (f) => `Split pipe, bank ${f.bank + 1}`,
    what: (f) =>
      `The cold charge pipe on bank ${f.bank + 1} has split. The turbos work as hard as ever, but the air escapes before it reaches the engine.`,
    look: 'Boost is low while the turbos spin at full speed. That means the air is made, then lost. The hiss follows the boost.',
    fix: 'pipe',
    done: 'The pipe is sealed, so full boost reaches the engine.',
  },
  wastegate: {
    name: 'Wastegate stuck open',
    say: 'It feels flat when I accelerate, and something tinny rattles when it idles.',
    hear: 'A tinny rattle at idle and when you lift off. It fades while you accelerate.',
    see: 'The flap shakes on its seat, and exhaust gas slips past it.',
    tag: (f) => `Loose wastegate, bank ${f.bank + 1}`,
    what: (f) => `The wastegate on bank ${f.bank + 1} is stuck open. Exhaust gas slips past the turbine instead of spinning it.`,
    look: 'Boost is low and the turbos are slow as well. A leak would leave them spinning fast.',
    fix: 'wastegate',
    done: 'The wastegate closes again, so the turbo comes up to speed.',
  },
  oil: {
    name: 'Failing oil pump',
    say: 'It ticks and knocks, and a red light came on.',
    hear: 'Fast ticking from the cams and a dull knock from below. Both speed up with the revs.',
    see: 'Blue smoke curls off the cam covers, and the engine trembles.',
    tag: () => 'Worn oil pump',
    what: () => 'The gears in the oil pump are worn out. Oil barely reaches the cams and bearings, so metal starts to touch metal.',
    look: 'Oil pressure stays below 1.5 bar even when you rev it. Keep the revs low, because the bearings will seize if you push on.',
    fix: 'oilpump',
    done: 'Oil pressure is back and the ticking stops.',
  },
  water: {
    name: 'Broken water pump',
    say: 'Something scrapes and squeals at the front, and the temperature keeps climbing.',
    hear: 'Scraping and squealing from the front of the engine. Later, the hiss of steam.',
    see: 'The pump wobbles and drips coolant. Steam rises as the engine overheats.',
    tag: () => 'Broken water pump',
    what: () =>
      'The water pump’s impeller has come loose from its shaft. The belt still turns the pulley, but the impeller scrapes in its housing and the coolant stands still.',
    look: 'Coolant climbs past 100 °C and does not come back down. Above 118 °C the engine cuts its own power.',
    fix: 'waterpump',
    done: 'Coolant moves again and the temperature falls.',
  },
  fuel: {
    name: 'Weak fuel pump',
    say: 'The idle wanders up and down, and it coughs when I put my foot down.',
    hear: 'The idle wanders. When you accelerate, the engine cuts out, coughs and bangs.',
    see: 'The engine lurches with every cough, and flames and smoke puff out of the exhaust.',
    tag: () => 'Worn fuel pump',
    what: () => 'The high-pressure fuel pump is worn. It barely feeds the engine at idle, and cannot keep up when much fuel is needed.',
    look: 'Fuel pressure starts near normal, then collapses at full throttle. Boost is normal, so there is plenty of air.',
    fix: 'fuelpump',
    done: 'Fuel pressure holds at full throttle.',
  },
};
// Parts you can replace. bank: the part must be on the bank that has the fault.
export const SUSPECTS = {
  coils: { comp: 'cover', sub: 'coils', name: 'ignition coils', bank: 1 },
  pipe: { comp: 'cooler', sub: 'cold_pipe', name: 'cold charge pipe', bank: 1 },
  wastegate: { comp: 'turbo', sub: 'wastegate', name: 'wastegate', bank: 1 },
  oilpump: { comp: 'sump', sub: 'pressure', name: 'oil pump' },
  waterpump: { comp: 'waterpump', sub: 'impeller', name: 'water pump' },
  fuelpump: { comp: 'fuel', sub: 'pump', name: 'fuel pump' },
};
export const bankOf = (f) => (f.id === 'misfire' ? (f.cyl > 3 ? 1 : 0) : f.bank);

export const BREAKS = {
  piston: {
    name: 'A piston melted',
    text: (f) =>
      `Too much boost made the fuel burn too early in cylinder ${f.cyl + 1}. The heat burnt a hole in the piston, so that cylinder is dead.`,
    tip: 'Lower the boost, or fit the large turbo, which heats the air less.',
    comp: 'piston',
    sub: 'crown',
  },
  valve: {
    name: 'Bent valves',
    text: (f) =>
      `The engine turned so fast that the springs could not close the valves in time. Pistons hit them in cylinders ${f.cyl + 1} and ${((f.cyl + 2) % 8) + 1}.`,
    tip: 'Lower the rev limit.',
    comp: 'head',
    sub: 'intake_valves',
  },
  turbo: {
    name: 'A turbo failed',
    text: () => 'The turbo spun past its safe speed and its wheel touched the housing. It now makes almost no boost.',
    tip: 'Lower the boost, or fit a larger turbo, which moves the same air at a lower speed.',
    comp: 'turbo',
    sub: 'comp_wheel',
  },
  clutch: {
    name: 'The start clutch burnt out',
    text: () => 'The engine made more torque than the plates can grip. They slipped, overheated and lost their lining.',
    tip: 'Lower the boost. The large turbo also makes its torque later and more gently.',
    comp: 'clutch',
    sub: 'friction',
  },
  bearing: {
    name: 'The engine seized',
    text: () => 'Without oil pressure, the crank bearings ran dry, overheated and welded themselves to the shaft.',
    tip: 'Stop the engine as soon as the oil pressure drops.',
    comp: 'crank',
    sub: 'bearings',
  },
};
