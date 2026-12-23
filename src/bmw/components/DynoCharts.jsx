import { useState } from 'react';
import { bench, useBench, useFrame } from '../bench/store.jsx';
import { isStock, TUNES } from '../bench/sim.js';

// other: a second run to compare with, drawn behind in grey
export function Curve({ run, other, field, name, unit, max, step, xMax = 7000 }) {
  const [over, setOver] = useState(null),
    Y = (v) => 132 - (v / max) * 108,
    X = (r) => 38 + ((r - 1500) / (xMax - 1500)) * 284,
    line = (l) => l.map((q, i) => (i ? 'L' : 'M') + X(q.rpm).toFixed(1) + ' ' + Y(q[field]).toFixed(1)).join('');
  const at =
    run.length &&
    (over != null
      ? run.reduce((a, b) => (Math.abs(b.rpm - over) < Math.abs(a.rpm - over) ? b : a))
      : run.reduce((a, b) => (b[field] > a[field] ? b : a)));
  const ticks = [];
  for (let v = 0; v <= max; v += step) ticks.push(v);
  const move = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    setOver(1500 + ((((e.clientX - b.left) / b.width) * 330 - 38) / 284) * (xMax - 1500));
  };
  return (
    <svg
      viewBox="0 0 330 158"
      role="img"
      aria-label={name + ' against engine speed'}
      onPointerMove={move}
      onPointerLeave={() => setOver(null)}
    >
      {ticks.map((v) => (
        <g key={v}>
          <line x1="38" x2="322" y1={Y(v)} y2={Y(v)} stroke="var(--line)" strokeWidth={v ? 0.5 : 1} />
          <text x="32" y={Y(v) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {[2, 3, 4, 5, 6, 7, 8]
        .filter((r) => r * 1000 <= xMax)
        .map((r) => (
          <text key={r} x={X(r * 1000)} y="149" textAnchor="middle">
            {r}
          </text>
        ))}
      {other && <path d={line(other)} fill="none" stroke="var(--dim)" strokeWidth="1.8" strokeDasharray="5 4" />}
      <path d={line(run)} fill="none" stroke="var(--red)" strokeWidth="2.2" strokeLinejoin="round" />
      {at && <circle r="4.5" cx={X(at.rpm)} cy={Y(at[field])} fill="var(--red)" stroke="var(--pan2)" strokeWidth="2" />}
      <text className="v" x="38" y="13">
        {at
          ? `${name}${over != null ? '' : ' peak'} ${Math.round(at[field])} ${unit} at ${(Math.round(at.rpm / 50) * 50).toLocaleString('en')} rpm`
          : name}
      </text>
    </svg>
  );
}

export default function DynoCharts() {
  const setup = useBench((s) => s.setup),
    [run, setRun] = useState(() => [...bench.engine.run]);
  useFrame((E) => {
    if (E.run.length !== run.length) setRun([...E.run]);
  });
  const high = (k) => run.reduce((m, q) => Math.max(m, q[k]), 0),
    xMax = setup.limit > 7000 ? 8000 : 7000;
  return (
    <section>
      <h2>Dyno pull</h2>
      <p className="note">
        {TUNES[setup.base].name}
        {isStock(setup) ? '' : ', tuned'}. Full throttle from 1,500 to {(setup.limit - 150).toLocaleString('en')} rpm.
      </p>
      <Curve
        run={run}
        field="nm"
        name="Torque"
        unit="Nm"
        max={high('nm') > 590 ? 800 : 600}
        step={high('nm') > 590 ? 200 : 100}
        xMax={xMax}
      />
      <Curve
        run={run}
        field="ps"
        name="Power"
        unit="PS"
        max={high('ps') > 390 ? 800 : 400}
        step={high('ps') > 390 ? 200 : 100}
        xMax={xMax}
      />
      <p className="note">Engine speed in thousands of rpm.</p>
    </section>
  );
}
