import { useEffect, useMemo, useRef } from 'react';
import { bench, Live, useBench } from '../bench/store.jsx';
import { COMPS } from '../bench/parts.js';
import { TUNES } from '../bench/sim.js';
import PressureChart from './PressureChart.jsx';
import DynoCharts from './DynoCharts.jsx';
import GearTable from './GearTable.jsx';

const GROUPS = Object.entries(COMPS).reduce((g, [k, c]) => {
  (g[c.group] ??= []).push(k);
  return g;
}, {});
// Opened by double click there is no server to resolve /prompt, so link to the file beside this one.
const PROMPT = location.protocol === 'file:' ? 'prompt.html' : '/prompt';
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const LiveRows = ({ rows }) =>
  rows?.length ? (
    <dl>
      {rows.map(([k, f]) => (
        <div key={k}>
          <dt>{k}</dt>
          <Live as="dd" value={f} />
        </div>
      ))}
    </dl>
  ) : null;

function List({ items }) {
  return (
    <div className="list">
      {items.map(([key, text, onClick, current]) => (
        <button key={key} aria-current={current} onClick={onClick}>
          {text}
        </button>
      ))}
    </div>
  );
}

function TestBench() {
  const { tune, load, sel } = useBench((s) => s);
  return (
    <section className="bench">
      <h3>Test bench</h3>
      <label>
        Model
        <select value={tune} onChange={(e) => bench.tune(e.target.value)}>
          {Object.entries(TUNES).map(([k, t]) => (
            <option key={k} value={k}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Load on engine, neutral only <span>{load} %</span>
        <input type="range" min="0" max="100" value={load} disabled={sel !== 'N'} onChange={(e) => bench.load(+e.target.value)} />
      </label>
      <button onClick={bench.dyno}>Run dyno pull</button>
    </section>
  );
}

function Home() {
  const dyno = useBench((s) => s.dyno);
  return (
    <>
      {dyno && <DynoCharts />}
      <h2>Components</h2>
      <p>Open one to take it apart. The engine keeps running while you look.</p>
      {Object.entries(GROUPS).map(([g, keys]) => (
        <section key={g}>
          <h3>{g}</h3>
          <List items={keys.map((k) => [k, COMPS[k].name, () => bench.open(k)])} />
        </section>
      ))}
      <TestBench />
      <h3>Keyboard</h3>
      <dl className="keys">
        {[
          ['Accelerate', 'Space or ↑'],
          ['Brake', 'B or ↓'],
          ['Shift down, up', '← →'],
          ['Reverse, neutral, drive', 'R N D'],
          ['Start, stop', 'E'],
          ['Back', 'Esc'],
        ].map(([a, b]) => (
          <div key={a}>
            <dt>{a}</dt>
            <dd>{b}</dd>
          </div>
        ))}
      </dl>
      <h3>Build your own</h3>
      <p>
        <a href={PROMPT}>See the prompt and how this was made</a>
      </p>
      <h3>About this model</h3>
      <p className="note">
        An unofficial teaching model, built part by part in Blender. The engine follows the AMG GT’s M178: bore, stroke, bank angle, power
        and torque. The gearbox is AMG’s 9-speed MCT, with the gear ratios and final drive of the AMG C 63 S. Shapes and layouts are
        simplified, some links between the gearsets are left out so you can see in, the propeller shaft is shortened, and pressures,
        temperatures, drag and grip are estimates from a simulation.
      </p>
    </>
  );
}

function Part({ unit, sub }) {
  const c = COMPS[unit.comp],
    s = sub && c.subs[sub];
  const siblings = useMemo(() => bench.siblings(unit), [unit]);
  return (
    <>
      <nav className="crumb" aria-label="Where you are">
        <button onClick={bench.home}>All parts</button>
        {'/ '}
        {s ? (
          <>
            <button onClick={() => bench.openUnit(unit)}>{c.name}</button>
            {'/ '}
            <span>{s[0]}</span>
          </>
        ) : (
          <span>
            {c.name}
            {unit.label ? ', ' + unit.label : ''}
          </span>
        )}
      </nav>
      <h2>{s ? s[0] : c.name}</h2>
      <p>{s ? s[1] : c.text}</p>
      <LiveRows rows={c.live} />
      {unit.comp === 'piston' && <PressureChart cyl={unit.cyl} />}
      {unit.comp === 'gearbox' && <GearTable />}
      <h3>{s ? 'Other pieces' : 'Pieces inside'}</h3>
      <List
        items={Object.keys(c.subs)
          .filter((k) => bench.has(unit, k))
          .map((k) => [k, c.subs[k][0], () => bench.piece(k), k === sub])}
      />
      {siblings.length > 0 && (
        <>
          <h3>Same part elsewhere</h3>
          <List items={siblings.map((u) => [u.id, cap(u.label), () => bench.openUnit(u)])} />
        </>
      )}
      <TestBench />
    </>
  );
}

export default function Panel() {
  const { unit, sub } = useBench((s) => s),
    ref = useRef(null);
  useEffect(() => {
    ref.current.scrollTop = 0;
  }, [unit, sub]);
  return (
    <aside id="panel" ref={ref}>
      {unit ? <Part unit={unit} sub={sub} /> : <Home />}
    </aside>
  );
}
