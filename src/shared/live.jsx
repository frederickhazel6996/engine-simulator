// Shared by every engine: a small store, and the hooks that tie React to a 3D stage.
import { useEffect, useRef, useSyncExternalStore } from 'react';

export function createStore(state) {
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

// store: from createStore. bench: the stage, with `engine` and `onFrame`.
export function connect(store, bench) {
  const useBench = (pick) => useSyncExternalStore(store.subscribe, () => pick(store.get()));

  // Runs a callback on every drawn frame without re-rendering React.
  function useFrame(fn) {
    const ref = useRef(fn);
    useEffect(() => {
      ref.current = fn;
    });
    useEffect(() => bench.onFrame((E) => ref.current(E)), []);
  }

  // Text that follows the running engine.
  function Live({ value, every = 90, as: Tag = 'span', ...rest }) {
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
  return { useBench, useFrame, Live };
}
