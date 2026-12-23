import { useState } from 'react';
import { bench, useFrame } from '../bench/store.jsx';
import { RATIO, REV, TOP, kmhAt } from '../bench/sim.js';
import { LOCKED } from '../bench/gearsets.js';

const MAX = 160,
  GEARS = Array.from({ length: TOP }, (_, i) => i + 1),
  top = (g) => Math.min(kmhAt(g, bench.engine.tune.limit), 250) / 1.609,
  low = (g) => kmhAt(g, 2000) / 1.609;

export default function GearTable() {
  const [now, setNow] = useState({ gear: 0, mph: 0 });
  useFrame((E) => {
    const n = { gear: E.shift ? E.shift.to : E.gear, mph: Math.round(E.kmh / 1.609) };
    if (n.gear !== now.gear || n.mph !== now.mph) setNow(n);
  });
  const row = (g) => (g === now.gear ? 'now' : '');
  return (
    <>
      <h3>What holds in each gear</h3>
      <table className="gears holds">
        <thead>
          <tr>
            <th scope="col">Gear</th>
            {[...'ABCDE'].map((e) => (
              <th scope="col" key={e}>
                {e}
              </th>
            ))}
            <th scope="col">Ratio</th>
          </tr>
        </thead>
        <tbody>
          {[...GEARS, REV].map((g) => (
            <tr key={g} className={row(g)}>
              <th scope="row">{g === REV ? 'R' : g}</th>
              {[...'ABCDE'].map((e) => (
                <td key={e}>{LOCKED[g].includes(e) ? <b aria-label="holds" /> : null}</td>
              ))}
              <td>{RATIO[g].toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">A and B are brakes that hold a part still. C, D and E are clutches that join two parts.</p>
      <h3>Speed range of each gear</h3>
      <table className="gears ranges">
        <thead>
          <tr>
            <th scope="col">Gear</th>
            <th scope="col">0 to 160 mph</th>
            <th scope="col">Top</th>
          </tr>
        </thead>
        <tbody>
          {GEARS.map((g) => (
            <tr key={g} className={row(g)}>
              <th scope="row">{g}</th>
              <td>
                <i>
                  <b style={{ left: (low(g) / MAX) * 100 + '%', width: ((top(g) - low(g)) / MAX) * 100 + '%' }} />
                  <u style={{ left: Math.min(100, (now.mph / MAX) * 100) + '%' }} />
                </i>
              </td>
              <td>{Math.round(top(g))} mph</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        Blue is the gear in use. Each bar runs from 2,000 rpm to the limiter, and the thin line is your speed. The car is limited to 155
        mph.
        {bench.engine.sel === 'N' && ' Press D to see it work.'}
      </p>
    </>
  );
}
