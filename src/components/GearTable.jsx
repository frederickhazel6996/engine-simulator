import { useState } from 'react';
import { bench, useFrame } from '../bench/store.jsx';
import { RATIO, REDLINE, kmhAt } from '../bench/sim.js';

const top = (g) => Math.min(kmhAt(g, REDLINE), 310) / 1.609,
  MAX = 200;

// Each bar is a gear's speed range, from 2,000 rpm to the limiter. The line is the car's speed now.
export default function GearTable() {
  const [now, setNow] = useState({ gear: 0, pre: 0, mph: 0 });
  useFrame((E) => {
    const n = { gear: E.shift ? E.shift.to : E.gear, pre: E.pre, mph: Math.round(E.kmh / 1.609) };
    if (n.gear !== now.gear || n.pre !== now.pre || n.mph !== now.mph) setNow(n);
  });
  return (
    <>
      <h3>Speed range of each gear</h3>
      <table className="gears">
        <thead>
          <tr>
            <th scope="col">Gear</th>
            <th scope="col">Ratio</th>
            <th scope="col" aria-label="Range">
              0 to 200 mph
            </th>
            <th scope="col">Top</th>
          </tr>
        </thead>
        <tbody>
          {[1, 2, 3, 4, 5, 6, 7].map((g) => (
            <tr key={g} className={g === now.gear ? 'now' : g === now.pre ? 'pre' : ''}>
              <th scope="row">{g}</th>
              <td>{RATIO[g].toFixed(2)}</td>
              <td>
                <i>
                  <b
                    style={{
                      left: (kmhAt(g, 2000) / 1.609 / MAX) * 100 + '%',
                      width: ((top(g) - kmhAt(g, 2000) / 1.609) / MAX) * 100 + '%',
                    }}
                  />
                  <u style={{ left: Math.min(100, (now.mph / MAX) * 100) + '%' }} />
                </i>
              </td>
              <td>{Math.round(top(g))} mph</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        Red is the gear in use. Outlined is the gear already waiting on the other clutch. The thin line is your speed.{' '}
        {bench.engine.sel === 'N' && 'Press D to see it work.'}
      </p>
    </>
  );
}
