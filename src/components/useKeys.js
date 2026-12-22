import { useEffect } from 'react';
import { bench } from '../bench/store.jsx';

const GAS = ['Space', 'ArrowUp', 'KeyW'],
  BRAKE = ['ArrowDown', 'KeyS', 'KeyB'];

// Keyboard driving: Space or ↑ accelerate, B or ↓ brake, ← → paddles, R N D selector, E start, Esc back.
export default function useKeys() {
  useEffect(() => {
    const down = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Escape') return bench.back();
      if (e.target.matches?.('select,input')) return;
      if (e.code === 'Space' && e.target.closest?.('button:not(.pedal)')) return; // let Space press the focused button
      if (GAS.includes(e.code)) {
        bench.gas(1);
        e.preventDefault();
      } else if (BRAKE.includes(e.code)) {
        bench.brake(1);
        e.preventDefault();
      } else if (e.repeat) return;
      else if (e.code === 'ArrowRight') bench.paddle(1);
      else if (e.code === 'ArrowLeft') bench.paddle(-1);
      else if (e.code === 'KeyE') bench.power();
      else if (['KeyR', 'KeyN', 'KeyD'].includes(e.code)) bench.select(e.code[3]);
    };
    const up = (e) => {
      if (GAS.includes(e.code)) bench.gas(0);
      if (BRAKE.includes(e.code)) bench.brake(0);
    };
    const rest = () => {
      bench.gas(0);
      bench.brake(0);
    };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', rest);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', rest);
    };
  }, []);
}
