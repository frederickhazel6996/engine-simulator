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
  kinds: { oxygen: true, oxgas: true, methane: true, warm: true, rich: true, nitrogen: true },
  stop: null,
  alt: 0,
  climbing: false,
  throttle: 100,
  note: null,
  tip: null,
});
export const bench = createStage(store);
export const { useBench, useFrame, Live } = connect(store, bench);
