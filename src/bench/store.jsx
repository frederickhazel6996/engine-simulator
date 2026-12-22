// Small external store: the 3D stage writes to it, React components subscribe to the slices they show.
import { connect, createStore } from '../shared/live.jsx';
import { createStage } from './stage.js';
import { stockSetup } from './sim.js';

export const store = createStore({
  ready: false,
  progress: 0,
  error: null,
  on: false,
  sel: 'N',
  view: 'solid',
  scope: 'engine',
  unit: null,
  sub: null,
  explode: 0,
  cut: 150,
  speed: 0.05,
  tune: 'gts',
  load: 0,
  sound: true,
  mode: 'parts', // parts, flow, faults or garage
  fluids: { air: true, fuel: true, exhaust: true, oil: true, water: true },
  stop: null,
  fault: null,
  fixed: null,
  setup: stockSetup('gts'),
  dyno: false,
  sprint: null,
  note: null,
  tip: null,
});
export const bench = createStage(store);

export const { useBench, useFrame, Live } = connect(store, bench);
