import { useDeferredValue, useMemo, useState } from 'react';
import { bench, useBench } from '../bench/store.jsx';
import { EXHAUSTS, isStock, predict, stockSetup, TUNES, TURBOS } from '../bench/sim.js';
import { Curve } from './DynoCharts.jsx';
import { Broken } from './FaultPanel.jsx';

const PARTS = [
  ['piston', 'Pistons'],
  ['turbo', 'Turbos'],
  ['valve', 'Valves'],
  ['clutch', 'Start clutch'],
];
const verdict = (v) => (v > 1 ? 'Will break' : v > 0.93 ? 'At its limit' : 'Safe');
const text = (s) =>
  `${s.boost.toFixed(2)} bar, ${TURBOS[s.turbo].name.toLowerCase()} turbos, ${EXHAUSTS[s.exhaust].name.toLowerCase()} exhaust, ${s.limit.toLocaleString('en')} rpm`;

function Pick({ label, value, options, onPick }) {
  return (
    <fieldset className="pick">
      <legend>{label}</legend>
      {Object.entries(options).map(([k, o]) => (
        <button key={k} aria-pressed={k === value} onClick={() => onPick(k)}>
          {o.name}
        </button>
      ))}
    </fieldset>
  );
}

export default function GaragePanel() {
  const { setup, fault } = useBench((s) => s),
    late = useDeferredValue(setup),
    [pin, setPin] = useState(null);
  const base = pin || stockSetup(late.base);
  const mine = useMemo(() => predict(late), [late]),
    ref = useMemo(() => predict(base), [JSON.stringify(base)]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = [
    ['Power', (p) => p.ps.ps, 0, 'PS', 1],
    ['Torque', (p) => p.nm.nm, 0, 'Nm', 1],
    ['0 to 60 mph', (p) => p.t60, 1, 's', -1],
    ['60 to 130 mph', (p) => p.roll, 1, 's', -1],
  ];
  const top = Math.max(mine.ps.ps, mine.nm.nm, ref.ps.ps, ref.nm.nm) > 790 ? 1000 : 800,
    xMax = Math.max(setup.limit, base.limit) > 7300 ? 8000 : 7200;
  return (
    <>
      {fault?.broke && <Broken fault={fault} />}
      <h2>Tuning garage</h2>
      <p>Changes go straight into the engine. The figures come from a simulated dyno pull and launch.</p>
      <div className="bench">
        <label>
          Model
          <select value={setup.base} onChange={(e) => bench.setup({ base: e.target.value })}>
            {Object.entries(TUNES).map(([k, t]) => (
              <option key={k} value={k}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Boost <span>{setup.boost.toFixed(2)} bar</span>
          <input
            type="range"
            min="0.6"
            max="2.4"
            step="0.05"
            value={setup.boost}
            onChange={(e) => bench.setup({ boost: +e.target.value })}
          />
        </label>
        <Pick label="Turbo size" value={setup.turbo} options={TURBOS} onPick={(turbo) => bench.setup({ turbo })} />
        <Pick label="Exhaust" value={setup.exhaust} options={EXHAUSTS} onPick={(exhaust) => bench.setup({ exhaust })} />
        <label>
          Rev limit <span>{setup.limit.toLocaleString('en')} rpm</span>
          <input
            type="range"
            min="6000"
            max="8000"
            step="100"
            value={setup.limit}
            onChange={(e) => bench.setup({ limit: +e.target.value })}
          />
        </label>
      </div>

      <h3>How hard each part works at full throttle</h3>
      <div className="strain">
        {PARTS.map(([k, name]) => {
          const v = mine.strain[k];
          return (
            <div key={k} className={v > 1 ? 'over' : v > 0.93 ? 'near' : ''}>
              <span>{name}</span>
              <i style={{ '--v': Math.min(1, v / 1.3) }} />
              <b>{verdict(v)}</b>
            </div>
          );
        })}
      </div>
      <p className="note">The line is what each part can take. Stay past it at full throttle and it fails, sooner the further you go.</p>

      <h3>Compare</h3>
      <table className="gears compare">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr">Figure</span>
            </th>
            <th scope="col">{pin ? 'Pinned' : 'Stock'}</th>
            <th scope="col">Yours</th>
            <th scope="col">Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, get, d, unit, good]) => {
            const a = get(ref),
              b = get(mine),
              diff = a != null && b != null ? +(b.toFixed(d) - a.toFixed(d)).toFixed(d) : null;
            return (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td>{a == null ? 'Too slow' : a.toFixed(d)}</td>
                <td>
                  <b>{b == null ? 'Too slow' : b.toFixed(d)}</b> {b != null && unit}
                </td>
                <td className={diff ? (diff * good > 0 ? 'up' : 'down') : ''}>
                  {diff == null ? '' : diff === 0 ? 'Same' : (diff > 0 ? '+' : '−') + Math.abs(diff).toFixed(d)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="note">
        Grip limits 0 to 60, so extra power hardly shows there. It shows from 60 to 130.{' '}
        {pin && `Pinned: ${TUNES[pin.base].name}, ${text(pin)}.`}
      </p>
      <Curve run={mine.run} other={ref.run} field="ps" name="Power" unit="PS" max={top} step={200} xMax={xMax} />
      <Curve run={mine.run} other={ref.run} field="nm" name="Torque" unit="Nm" max={top} step={200} xMax={xMax} />
      <p className="key note">
        <i /> Yours <i className="was" /> {pin ? 'Pinned' : 'Stock'}. Engine speed in thousands of rpm.
      </p>
      <div className="row">
        <button onClick={() => setPin(pin ? null : { ...setup })}>{pin ? 'Compare with stock' : 'Pin this setup to compare'}</button>
        <button disabled={isStock(setup)} onClick={bench.stock}>
          Back to stock
        </button>
      </div>
      <button className="wide" onClick={bench.dyno}>
        Run it on the dyno
      </button>
      <p className="note">
        The stock figures match what AMG publishes. How each change adds power, and when parts break, are this model’s estimates.
      </p>
    </>
  );
}
