import { useRef } from 'react';
import { bench, useFrame } from '../bench/store.jsx';
import { FIRE, pressure } from '../bench/sim.js';

const X = (d) => 30 + (d / 720) * 296,
  Y = (v) => 150 - (Math.min(v, 175) / 170) * 130;

export default function PressureChart({ cyl }) {
  const line = useRef(null),
    dot = useRef(null),
    val = useRef(null),
    last = useRef(0);
  useFrame((E) => {
    const t = performance.now();
    if (t - last.current < 60) return;
    last.current = t;
    const firing = E.state === 'running' && !E.cut && E.fuel > 0.45,
      p = (d) => pressure(d - 360, E.charge, firing);
    let path = '';
    for (let a = 0; a <= 720; a += 6) path += (a ? 'L' : 'M') + X(a).toFixed(1) + ' ' + Y(p(a)).toFixed(1);
    line.current.setAttribute('d', path);
    const a = (((bench.theta - FIRE[cyl] + 360) % 720) + 720) % 720;
    dot.current.setAttribute('cx', X(a));
    dot.current.setAttribute('cy', Y(p(a)));
    val.current.textContent = Math.round(p(a)) + ' bar now';
  });
  return (
    <>
      <h3>Cylinder pressure over two turns, simulated</h3>
      <svg viewBox="0 0 330 170" role="img" aria-label="Cylinder pressure over the four strokes">
        {['Intake', 'Squeeze', 'Power', 'Exhaust'].map((t, i) => (
          <g key={t}>
            <text x={X(i * 180 + 90)} y="166" textAnchor="middle">
              {t}
            </text>
            {i > 0 && <line x1={X(i * 180)} x2={X(i * 180)} y1="18" y2="150" stroke="var(--line)" />}
          </g>
        ))}
        {[0, 50, 100, 150].map((b) => (
          <g key={b}>
            <line x1="30" x2="326" y1={Y(b)} y2={Y(b)} stroke="var(--line)" strokeWidth={b ? 0.5 : 1} />
            <text x="24" y={Y(b) + 4} textAnchor="end">
              {b}
            </text>
          </g>
        ))}
        <path ref={line} fill="none" stroke="var(--red)" strokeWidth="2.2" />
        <circle ref={dot} r="5.5" fill="var(--red)" stroke="var(--pan2)" strokeWidth="2" />
        <text ref={val} className="v" textAnchor="end" x="326" y="14" />
      </svg>
      <p className="note">Pressure in bar. The dot is where this piston is now.</p>
    </>
  );
}
