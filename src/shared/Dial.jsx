import { useRef } from 'react';

const D = Math.PI / 180,
  A0 = -225,
  A1 = 45;
const pol = (a, r) => [95 + r * Math.cos(a * D), 92 + r * Math.sin(a * D)];
const arc = (a, b, r) => `M${pol(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${pol(b, r)}`;

// Round instrument. useFrame comes from the engine it reads. The needle is moved directly on each frame, so React does not re-render.
export default function Dial({ useFrame, id, label, max, major, minor = 2, red, value, read, unit, text = (v) => v }) {
  const needle = useRef(null),
    out = useRef(null),
    n = Math.round(max / major) * minor;
  const ang = (v) => A0 + ((A1 - A0) * Math.min(v, max)) / max;
  useFrame((E) => {
    const v = value(E),
      t = read(v);
    needle.current.setAttribute('transform', `rotate(${ang(v) + 90} 95 92)`);
    if (out.current.textContent !== t) out.current.textContent = t;
  });
  return (
    <svg id={id} className="dial" viewBox="0 0 190 150" role="img" aria-label={label}>
      <path d={arc(A0, A1, 80)} fill="none" stroke="var(--line)" strokeWidth="3" />
      {red && <path d={arc(ang(red), A1, 80)} fill="none" stroke="var(--red)" strokeWidth="7" />}
      {Array.from({ length: n + 1 }, (_, i) => {
        const a = A0 + ((A1 - A0) * i) / n,
          big = i % minor === 0,
          p = pol(a, 80),
          q = pol(a, big ? 69 : 74),
          w = pol(a, 56);
        return (
          <g key={i}>
            <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="var(--ink)" strokeWidth={big ? 2.4 : 1.2} />
            {big && (
              <text x={w[0]} y={w[1] + 5} textAnchor="middle" fontSize="14.5" fontWeight="600">
                {text((i / minor) * major)}
              </text>
            )}
          </g>
        );
      })}
      <text ref={out} x="95" y="134" textAnchor="middle" fontSize="20" fontWeight="600">
        0
      </text>
      <text x="95" y="149" textAnchor="middle" fontSize="13">
        {unit}
      </text>
      <path ref={needle} d="M91 92L94 22h2L99 92z" fill="var(--red)" transform={`rotate(${A0 + 90} 95 92)`} />
      <circle cx="95" cy="92" r="9" fill="var(--ink)" />
    </svg>
  );
}
