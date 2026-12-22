import { useRef } from 'react';
import Dial from '../../shared/Dial.jsx';
import { bench, Live, useBench, useFrame } from '../store.jsx';

const n0 = (v) => Math.round(v).toLocaleString('en');
const GAUGES = [
  ['Propellant flow', (E) => n0(E.flow), 'kg/s', (E) => E.flow / 800],
  ['Oxygen pump', (E) => n0(E.ox * 100), '%', (E) => E.ox],
  ['Methane pump', (E) => n0(E.fuel * 100), '%', (E) => E.fuel],
  ['Efficiency', (E) => n0(E.isp), 's', (E) => E.isp / 380],
  ['Burn time', (E) => E.burn.toFixed(1), 's', (E) => (E.burn % 60) / 60],
  ['Propellant burned', (E) => (E.used / 1000).toFixed(1), 't', (E) => (E.used / 45000) % 1],
];

function Gauge({ name, read, unit, level }) {
  const bar = useRef(null);
  useFrame((E) => bar.current.style.setProperty('--v', Math.min(1, Math.max(0, level(E))).toFixed(3)));
  return (
    <div className="g">
      {name}
      <b>
        <Live value={read} /> <small>{unit}</small>
      </b>
      <i ref={bar} />
    </div>
  );
}

// Drag to aim the engine. It swings back to centre when you let go.
function Steer() {
  const pad = useRef(null),
    dot = useRef(null),
    held = useRef(false);
  useFrame((E) => {
    dot.current.style.transform = `translate(${((E.tilt[0] / 15) * 38).toFixed(1)}px, ${((-E.tilt[1] / 15) * 38).toFixed(1)}px)`;
  });
  const at = (e) => {
    const b = pad.current.getBoundingClientRect();
    bench.steer(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
  };
  const off = () => {
    held.current = false;
    bench.steer(0, 0);
  };
  return (
    <div id="steer">
      <div
        ref={pad}
        className="pad2"
        role="img"
        aria-label="Steering pad. Drag to aim the engine, or hold the left and right arrow keys."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current = true;
          at(e);
        }}
        onPointerMove={(e) => held.current && at(e)}
        onPointerUp={off}
        onPointerCancel={off}
      >
        <i ref={dot} />
      </div>
      <span>
        Steer <Live value={(E) => Math.hypot(...E.tilt).toFixed(1) + '°'} />
      </span>
    </div>
  );
}

function Throttle() {
  const v = useBench((s) => s.throttle);
  return (
    <label id="throttle" style={{ '--v': (v - 40) / 60 }}>
      <input
        type="range"
        min="40"
        max="100"
        value={v}
        aria-label="Throttle"
        aria-valuetext={v + ' percent'}
        onChange={(e) => bench.throttle(+e.target.value)}
      />
      <span>
        Throttle <b>{v} %</b>
      </span>
    </label>
  );
}

export default function Dashboard() {
  const on = useBench((s) => s.state === 'starting' || s.state === 'running');
  return (
    <section id="dash" aria-label="Controls and instruments">
      <button id="start" aria-pressed={on} onClick={bench.power}>
        {on ? 'Cutoff' : 'Ignition'}
      </button>
      <Dial useFrame={useFrame} id="tach" label="Thrust" max={300} major={50} unit="tf thrust" value={(E) => E.tf} read={n0} />
      <Dial
        useFrame={useFrame}
        id="speedo"
        label="Chamber pressure"
        max={400}
        major={100}
        minor={4}
        unit="bar"
        value={(E) => E.pc}
        read={n0}
      />
      <div id="gauges">
        {GAUGES.map(([name, read, unit, level]) => (
          <Gauge key={name} {...{ name, read, unit, level }} />
        ))}
      </div>
      <Steer />
      <Throttle />
    </section>
  );
}
