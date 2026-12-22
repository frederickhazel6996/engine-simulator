import { connect, createStore } from '../shared/live.jsx';
import { createStage } from './stage.js';

export const store = createStore({
  ready: false,
  progress: 0,
  error: null,
  state: 'off',
  step: -1,
  view: 'solid',
  unit: null,
  sub: null,
  explode: 0,
  slow: false,
  sound: true,
  mode: 'parts', // parts, flow, start or flight
  kinds: {
    bypass: true,
    core: true,
    fuel: true,
    gas: true,
    bleed: true,
    oil: true,
  },
  stop: null,
  phase: 'gate',
  alt: 0,
  lever: 0,
  rev: false,
  note: null,
  tip: null,
});
export const bench = createStage(store);
export const { useBench, useFrame, Live } = connect(store, bench);
