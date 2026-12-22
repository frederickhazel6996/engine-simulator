import { useEffect } from 'react';
import { bench, store } from '../store.jsx';

// E start and stop, ↑ ↓ thrust, R reverse, Esc back.
export default function useKeys() {
  useEffect(() => {
    const down = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Escape') return bench.back();
      if (e.target.matches?.('select,input')) return;
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        bench.lever(store.get().lever + (e.code === 'ArrowUp' ? 4 : -4));
        e.preventDefault();
      } else if (e.repeat) return;
      else if (e.code === 'KeyE') bench.power();
      else if (e.code === 'KeyR') bench.reverse();
    };
    addEventListener('keydown', down);
    return () => removeEventListener('keydown', down);
  }, []);
}
