import { useRef } from 'react';
import Dial from '../../shared/Dial.jsx';
import { bench, Live, useBench, useFrame } from '../store.jsx';

const n0 = (v) => Math.round(v).toLocaleString('en');
const GAUGES = [
  ['Thrust', (E) => n0(E.thrust), 'kN', (E) => Math.abs(E.thrust) / 400],
  ['Air swallowed', (E) => n0(E.flow), 'kg/s', (E) => E.flow / 1600],
  ['Middle shaft N2', (E) => (E.n2 * 100).toFixed(1), '%', (E) => E.n2],
  ['HP shaft N3', (E) => (E.n3 * 100).toFixed(1), '%', (E) => E.n3],
  ['Fuel', (E) => E.fuel.toFixed(2), 'kg/s', (E) => E.fuel / 3.4],
  ['Oil pressure', (E) => E.oil.toFixed(1), 'bar', (E) => E.oil / 8],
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

function Lever() {
  const v = useBench((s) => s.lever);
  return (
    <label id="throttle" style={{ '--v': v / 100 }}>
      <input
        type="range"
        min="0"
        max="100"
        value={v}
        aria-label="Thrust lever"
        aria-valuetext={v ? v + ' percent' : 'idle'}
        onChange={(e) => bench.lever(+e.target.value)}
      />
      <span>
        Thrust <b>{v ? v + ' %' : 'Idle'}</b>
      </span>
    </label>
  );
}

function Reverse() {
  const { rev, state, alt } = useBench((s) => s);
  return (
    <button id="reverse" aria-pressed={rev} disabled={state !== 'running' || alt > 0} onClick={() => bench.reverse()}>
      <i>
        <b />
      </i>
      Reverse
    </button>
  );
}

export default function Dashboard() {
  const on = useBench((s) => s.state === 'starting' || s.state === 'running');
  return (
    <section id="dash" aria-label="Controls and instruments">
      <button id="start" aria-pressed={on} onClick={bench.power}>
        {on ? 'Stop' : 'Start'}
      </button>
      <Dial
        useFrame={useFrame}
        id="tach"
        label="Fan speed"
        max={120}
        major={20}
        minor={4}
        red={100}
        unit="% fan, N1"
        value={(E) => E.n1 * 100}
        read={(v) => v.toFixed(1)}
      />
      <Dial
        useFrame={useFrame}
        id="speedo"
        label="Turbine gas temperature"
        max={1000}
        major={200}
        minor={4}
        red={900}
        unit="°C gas"
        value={(E) => E.tgt}
        read={n0}
      />
      <div id="gauges">
        {GAUGES.map(([name, read, unit, level]) => (
          <Gauge key={name} {...{ name, read, unit, level }} />
        ))}
      </div>
      <Reverse />
      <Lever />
    </section>
  );
}
