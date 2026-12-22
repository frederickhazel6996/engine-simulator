// Small external store: the 3D stage writes to it, React components subscribe to the slices they show.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createStage } from './stage.js';
import { stockSetup } from './sim.js';

function createStore(state) {
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      if (Object.keys(patch).every((k) => Object.is(state[k], patch[k]))) return;
      state = { ...state, ...patch };
      subs.forEach((f) => f());
    },
    subscribe(f) {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}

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

export const useBench = (pick) => useSyncExternalStore(store.subscribe, () => pick(store.get()));

// Runs a callback on every drawn frame without re-rendering React.
export function useFrame(fn) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => bench.onFrame((E) => ref.current(E)), []);
}

// Text that follows the running engine.
export function Live({ value, every = 90, as: Tag = 'span', ...rest }) {
  const el = useRef(null),
    last = useRef(0),
    fn = useRef(value);
  useEffect(() => {
    fn.current = value;
    el.current.textContent = value(bench.engine);
  });
  useFrame((E) => {
    const t = performance.now();
    if (t - last.current < every) return;
    last.current = t;
    const s = fn.current(E);
    if (el.current.textContent !== s) el.current.textContent = s;
  });
  return <Tag ref={el} {...rest} />;
}
