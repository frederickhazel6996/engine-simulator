import { useEffect } from 'react';
import { bench, store } from '../store.jsx';

// E ignition and cutoff, ↑ ↓ throttle, ← → steer while held, Esc back.
export default function useKeys() {
  useEffect(() => {
    const down = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Escape') return bench.back();
      if (e.target.matches?.('select,input')) return;
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        bench.throttle(store.get().throttle + (e.code === 'ArrowUp' ? 3 : -3));
        e.preventDefault();
      } else if (e.repeat) return;
      else if (e.code === 'KeyE') bench.power();
      else if (e.code === 'ArrowLeft') bench.steer(-1, 0);
      else if (e.code === 'ArrowRight') bench.steer(1, 0);
    };
    const rest = (e) => {
      if (!e.code || e.code === 'ArrowLeft' || e.code === 'ArrowRight') bench.steer(0, 0);
    };
    addEventListener('keydown', down);
    addEventListener('keyup', rest);
    addEventListener('blur', rest);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', rest);
      removeEventListener('blur', rest);
    };
  }, []);
}
