import { useEffect, useRef } from 'react';
import { useFrame } from '../bench/store.jsx';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Hold to press. Pressing lower on the pad pushes the pedal deeper.
export default function Pedal({ kind, children, onPress, depth }) {
  const el = useRef(null),
    held = useRef(false);
  useFrame((E) => el.current.style.setProperty('--t', depth(E).toFixed(3)));
  useEffect(() => {
    const stop = (e) => e.preventDefault(),
      b = el.current;
    b.addEventListener('contextmenu', stop);
    return () => b.removeEventListener('contextmenu', stop);
  }, []);
  const at = (e) => {
    const b = el.current.getBoundingClientRect();
    return clamp(0.35 + ((e.clientY - b.top) / b.height) * 0.95, 0.35, 1);
  };
  const off = () => {
    if (held.current) {
      held.current = false;
      onPress(0);
    }
  };
  return (
    <button
      ref={el}
      className={'pedal ' + kind}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = true;
        onPress(at(e));
      }}
      onPointerMove={(e) => {
        if (held.current) onPress(at(e));
      }}
      onPointerUp={off}
      onPointerCancel={off}
      onLostPointerCapture={off}
    >
      <span className="pad" />
      {children}
    </button>
  );
}
