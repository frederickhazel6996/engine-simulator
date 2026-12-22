import { useEffect, useMemo, useRef } from 'react';
import { ALONE, AMG } from '../../shared/routes.js';
import { KINDS, STOPS } from '../flow.js';
import { COMPS, LABELS } from '../parts.js';
import { air, SPEC, STEPS } from '../sim.js';
import { bench, Live, useBench } from '../store.jsx';

const n0 = (v) => Math.round(v).toLocaleString('en');
const GROUPS = Object.entries(COMPS).reduce((g, [k, c]) => {
  (g[c.group] ??= []).push(k);
  return g;
}, {});
const cap = (s) => s[0].toUpperCase() + s.slice(1);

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
const Rows = ({ rows }) => (
  <dl>
    {rows.map(([k, f]) => (
      <div key={k}>
        <dt>{k}</dt>
        {typeof f === 'function' ? <Live as="dd" value={f} /> : <dd>{f}</dd>}
      </div>
    ))}
  </dl>
);

function Parts() {
  return (
    <>
      <h2>Components</h2>
      <p>Open one to take it apart. The engine keeps running while you look.</p>
      {Object.entries(GROUPS).map(([g, keys]) => (
        <section key={g}>
          <h3>{g}</h3>
          <List items={keys.map((k) => [k, COMPS[k].name, () => bench.open(k)])} />
        </section>
      ))}
      <h3>Keyboard</h3>
      <dl className="keys">
        {[
          ['Ignition, cutoff', 'E'],
          ['Throttle', '↑ ↓'],
          ['Steer', '← →'],
          ['Back', 'Esc'],
        ].map(([a, b]) => (
          <div key={a}>
            <dt>{a}</dt>
            <dd>{b}</dd>
          </div>
        ))}
      </dl>
      <h3>About this model</h3>
      <p className="note">
        An unofficial teaching model, built part by part in Blender. SpaceX has not published Raptor’s inner layout, so the insides follow
        how full-flow engines work, and pipe routes and piece counts are simplified. The methane pipes follow a diagram of Raptor 2 by
        NASASpaceFlight members. The real Raptor 3 hides much of its piping, wiring and sensors inside the metal. They are on the outside
        here so you can open them. The shock pattern in the flame is computed from the gas flow for each throttle setting and height. Thrust
        ({SPEC.thrust / 9.80665} tonnes at sea level), efficiency (350 s), mass, mixture and nozzle size are published figures. Chamber
        pressure is worked out from them. Temperatures and pump power come from a published design study of a similar engine. Start-up
        timing is an estimate.
      </p>
    </>
  );
}

function Part({ unit, sub }) {
  const c = COMPS[unit.comp],
    s = sub && c.subs[sub],
    others = useMemo(() => bench.siblings(unit), [unit]);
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
      {c.live && <Rows rows={c.live} />}
      <h3>{s ? 'Other pieces' : 'Pieces inside'}</h3>
      <List
        items={Object.keys(c.subs)
          .filter((k) => bench.has(unit, k))
          .map((k) => [k, c.subs[k][0], () => bench.piece(k), k === sub])}
      />
      {others.length > 0 && (
        <>
          <h3>Same part elsewhere</h3>
          <List items={others.map((u) => [u.id, cap(LABELS[u.id]), () => bench.openUnit(u)])} />
        </>
      )}
    </>
  );
}

const Light = () => {
  const on = useBench((s) => s.state === 'starting' || s.state === 'running');
  return (
    !on && (
      <button className="main wide" onClick={bench.power}>
        Ignition
      </button>
    )
  );
};

function Flow() {
  const { kinds, stop } = useBench((s) => s);
  return (
    <>
      <h2>Flow</h2>
      <p>
        Raptor burns every drop twice. Each propellant first drives its own pump, then goes on to the main chamber. Watch it speed up with
        the throttle.
      </p>
      <Light />
      <h3>Show</h3>
      <div className="chips">
        {Object.entries(KINDS).map(([k, [name, c]]) => (
          <button key={k} aria-pressed={kinds[k]} onClick={() => bench.kind(k)}>
            <i style={{ background: c }} />
            {name}
          </button>
        ))}
      </div>
      <h3>Follow the journey</h3>
      <ol className="stops">
        {STOPS.map((s, i) => (
          <li key={s[0]}>
            <button aria-current={stop === i || undefined} onClick={() => bench.stopAt(i, s)}>
              <span>{s[0]}</span>
              <Live as="b" value={s[5]} />
            </button>
            {stop === i && <p>{s[1]}</p>}
          </li>
        ))}
      </ol>
    </>
  );
}

function StartUp() {
  const { step, state, slow } = useBench((s) => s),
    going = state === 'starting';
  return (
    <>
      <h2>Start-up</h2>
      <p>Lighting a full-flow engine takes about three seconds, and the order matters. Watch it with the shells turned to glass.</p>
      <button className="main wide" onClick={bench.slowStart}>
        {going && slow ? 'Start again' : 'Start in slow motion'}
      </button>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.name} className={going && i === step ? 'now' : going ? (i < step ? 'done' : '') : state === 'running' ? 'done' : ''}>
            <b>{s.name}</b>
            <span>{s.at.toFixed(1)} s</span>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
      <Rows
        rows={[
          ['Oxygen pump', (E) => n0(E.ox * 100) + ' %'],
          ['Methane pump', (E) => n0(E.fuel * 100) + ' %'],
          ['Chamber', (E) => n0(E.pc) + ' bar'],
        ]}
      />
      <p className="note">
        The order is how this kind of engine starts. SpaceX has not published the timing, so the seconds are estimates.
      </p>
    </>
  );
}

const PLACES = [
  [0, 'Launch pad'],
  [12, 'Airliner height'],
  [65, 'Booster lets go'],
  [120, 'Space'],
];
// the slider spends half its travel on the lowest 20 km, where most of the change happens
const toH = (v) => 120 * (v / 100) ** 2.4,
  toV = (h) => 100 * (h / 120) ** (1 / 2.4);
function Flight() {
  const { alt, climbing } = useBench((s) => s);
  const p = air(alt) / 101.325;
  return (
    <>
      <h2>Flight</h2>
      <p>Take the engine up. As the air thins, the flame spreads out and the same engine pushes harder.</p>
      <button className="main wide" onClick={bench.ascend}>
        {climbing ? 'Pause the climb' : alt > 0 && alt < 119 ? 'Keep climbing' : 'Fly to space'}
      </button>
      <label className="height">
        Height <b>{alt < 10 ? alt.toFixed(1) : n0(alt)} km</b>
        <input
          type="range"
          min="0"
          max="100"
          step="0.5"
          value={toV(alt)}
          aria-valuetext={alt.toFixed(1) + ' kilometres'}
          onChange={(e) => bench.altitude(toH(+e.target.value))}
        />
      </label>
      <div className="chips">
        {PLACES.map(([h, name]) => (
          <button key={h} aria-pressed={Math.abs(alt - h) < 0.06} onClick={() => bench.altitude(h)}>
            {name}
          </button>
        ))}
      </div>
      <Rows
        rows={[
          [
            'Air pressure',
            p > 0.01 ? n0(p * 100) + ' % of sea level' : p > 0.0001 ? (p * 100).toFixed(2) + ' % of sea level' : 'Almost none',
          ],
          ['Exhaust pressure at the exit', (E) => (E.exit / 100).toFixed(2) + ' bar'],
          ['Thrust', (E) => n0(E.tf) + ' tf'],
          ['Efficiency', (E) => n0(E.isp) + ' s'],
          ['Power in the exhaust', (E) => E.jet.toFixed(1) + ' GW'],
        ]}
      />
      <p>
        {alt < 1
          ? 'At the pad, the air squeezes the exhaust. That makes the bright shock diamonds. Throttle down and they move closer together.'
          : alt < 25
            ? 'The exhaust now leaves at a higher pressure than the air outside, so it starts to fan out.'
            : 'With no air to hold it in, the exhaust opens into a huge, faint fan. Raptor Vacuum has a wider bell to make use of that.'}
      </p>
      <h3>Next to the AMG V8</h3>
      <p>
        At full throttle this jet carries at least 4 GW. That is as much as 10,000 of the {ALONE ? <a href={AMG}>AMG V8s</a> : 'AMG V8s'} at
        full power, from an engine that weighs {n0(SPEC.mass)} kg.
      </p>
    </>
  );
}

const MODES = [
  ['parts', 'Parts', Parts],
  ['flow', 'Flow', Flow],
  ['start', 'Start-up', StartUp],
  ['flight', 'Flight', Flight],
];
export default function Panel() {
  const { unit, sub, mode } = useBench((s) => s),
    Mode = MODES.find((m) => m[0] === mode)[2],
    ref = useRef(null);
  useEffect(() => {
    ref.current.scrollTop = 0;
  }, [unit, sub, mode]);
  return (
    <aside id="panel">
      <nav id="modes" aria-label="What to do">
        {MODES.map(([k, name]) => (
          <button key={k} aria-current={mode === k ? 'page' : undefined} onClick={() => bench.mode(k)}>
            {name}
          </button>
        ))}
      </nav>
      <div id="page" ref={ref}>
        {unit ? <Part unit={unit} sub={sub} /> : <Mode />}
      </div>
    </aside>
  );
}
