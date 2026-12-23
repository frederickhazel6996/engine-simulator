import { useRef } from 'react';
import { bench, Live, useBench, useFrame } from '../bench/store.jsx';
import Dial from '../../shared/Dial.jsx';
import Pedal from './Pedal.jsx';
import Shifter from './Shifter.jsx';

const n0 = (v) => Math.round(v).toLocaleString('en');
const GAUGES = [
  ['Boost', (E) => E.bar.toFixed(2), 'bar', (E) => E.bar / Math.max(1.2, E.tune.boost)],
  ['Torque', (E) => n0(Math.max(0, E.torque)), 'Nm', (E) => E.torque / 700],
  ['Power', (E) => n0(Math.max(0, E.power)), 'PS', (E) => E.power / 500],
  ['Exhaust gas', (E) => n0(E.egt), '°C', (E) => E.egt / 1000],
  ['Oil pressure', (E) => E.oilP.toFixed(1), 'bar', (E) => E.oilP / 6],
  ['Coolant', (E) => n0(E.water), '°C', (E) => E.water / 120],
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

export default function Dashboard() {
  const on = useBench((s) => s.on),
    limit = useBench((s) => s.setup.limit);
  return (
    <section id="dash" aria-label="Controls and instruments">
      <button id="start" aria-pressed={on} onClick={bench.power}>
        {on ? 'Engine stop' : 'Engine start'}
      </button>
      <Dial
        useFrame={useFrame}
        id="tach"
        label="Rev counter"
        max={8000}
        major={1000}
        red={limit - 200}
        unit="rpm"
        text={(v) => v / 1000}
        value={(E) => E.rpm}
        read={(v) => (Math.round(v / 10) * 10).toLocaleString('en')}
      />
      <Dial
        useFrame={useFrame}
        id="speedo"
        label="Speedometer"
        max={160}
        major={20}
        minor={2}
        unit="mph"
        value={(E) => E.kmh / 1.609}
        read={(v) => String(Math.round(v))}
      />
      <div id="gauges">
        {GAUGES.map(([name, read, unit, level]) => (
          <Gauge key={name} {...{ name, read, unit, level }} />
        ))}
      </div>
      <Shifter />
      <div id="pedals">
        <Pedal kind="brake" onPress={bench.brake} depth={(E) => E.brake}>
          Brake
        </Pedal>
        <Pedal kind="gas" onPress={bench.gas} depth={(E) => E.throttle}>
          Accelerator
        </Pedal>
      </div>
    </section>
  );
}
