import { useEffect, useRef } from 'react';
import { ALONE, RAPTOR } from '../../shared/routes.js';
import { KINDS, STOPS } from '../flow.js';
import { COMPS } from '../parts.js';
import { airPress, airTemp, SPEC, STEPS } from '../sim.js';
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
          ['Start, stop', 'E'],
          ['Thrust', '↑ ↓'],
          ['Reverse', 'R'],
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
        An unofficial teaching model of the Trent XWB-84, the engine of the Airbus A350-900, built part by part in Blender. Thrust, shaft
        speeds, stage counts, the 20 fuel nozzles and the temperature limits come from its EASA type certificate. The 22 fan blades, bypass
        ratio and pressure ratio come from Rolls-Royce, and the list of accessories and where they sit follows its guide for mechanics.
        Other blade counts, pipe routes and inner shapes are simplified. Everything between idle and take-off power, the flame temperature
        and the start timing are estimates.
      </p>
    </>
  );
}

function Part({ unit, sub }) {
  const c = COMPS[unit.comp],
    s = sub && c.subs[sub];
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
          <span>{c.name}</span>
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
    </>
  );
}

const Light = () => {
  const on = useBench((s) => s.state === 'starting' || s.state === 'running');
  return (
    !on && (
      <button className="main wide" onClick={bench.power}>
        Start the engine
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
        Air splits in two behind the fan. Most of it goes round the core. The rest is squeezed, burned and used to turn the fan. Open the
        reverser and watch the fan air turn round.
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
  const { step, state } = useBench((s) => s),
    going = state === 'starting';
  return (
    <>
      <h2>Start-up</h2>
      <p>A big jet engine takes almost a minute to start. It turns on air first, and only then gets fuel.</p>
      <button className="main wide" onClick={bench.slowStart}>
        {going ? 'Start again' : 'Start at real speed'}
      </button>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.name} className={going && i === step ? 'now' : going ? (i < step ? 'done' : '') : state === 'running' ? 'done' : ''}>
            <b>{s.name}</b>
            <span>{s.at} s</span>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
      <Rows
        rows={[
          ['HP shaft N3', (E) => (E.n3 * 100).toFixed(1) + ' %'],
          ['Middle shaft N2', (E) => (E.n2 * 100).toFixed(1) + ' %'],
          ['Fan N1', (E) => (E.n1 * 100).toFixed(1) + ' %'],
          ['Turbine gas', (E) => n0(E.tgt) + ' °C, limit 700 °C'],
        ]}
      />
      <p className="note">
        The order is how engines like this start. The seconds are typical, not from Rolls-Royce. The Start button below runs three times
        faster.
      </p>
    </>
  );
}

const PHASES = {
  gate: 'At the gate',
  takeoff: 'Taking off and climbing',
  cruise: 'In the air',
  landing: 'Coming in to land',
};
function Flight() {
  const { alt, phase } = useBench((s) => s),
    up = alt > 0,
    busy = phase === 'takeoff' || phase === 'landing';
  return (
    <>
      <h2>Flight</h2>
      <p>Fly from the runway to cruise, then come back and stop with reverse thrust. Time runs faster than in real life.</p>
      <button className="main wide" onClick={() => bench.fly(phase === 'cruise' ? 'landing' : 'takeoff')}>
        {phase === 'cruise' ? 'Land' : phase === 'gate' ? 'Take off' : 'Take off again'}
      </button>
      <p className="phase" role="status">
        {PHASES[phase]}
      </p>
      <label className="height">
        Height <b>{alt.toFixed(1)} km</b>
        <input
          type="range"
          min="0"
          max="12"
          step="0.1"
          value={alt}
          aria-valuetext={alt.toFixed(1) + ' kilometres'}
          onChange={(e) => bench.altitude(+e.target.value)}
        />
      </label>
      <Rows
        rows={[
          ['Speed', (E) => n0(E.v * 3.6) + ' km/h'],
          ['Share of the speed of sound', (E) => n0(E.mach * 100) + ' %'],
          ['Air outside', (E) => n0(airTemp(E.h)) + ' °C'],
          ['Air pressure', (E) => n0(airPress(E.h) * 100) + ' % of sea level'],
          ['Thrust', (E) => n0(E.thrust) + ' kN'],
          ['Fuel', (E) => n0(E.fuel * 3600) + ' kg/h'],
          ['Reverser', (E) => (E.sleeve > 0.99 ? 'Open' : E.sleeve > 0.01 ? 'Moving' : 'Stowed')],
        ]}
      />
      <p>
        {phase === 'landing' && !up
          ? 'The cowl has slid back and the doors shut the duct. The fan air now comes out of the sides, forward.'
          : busy
            ? 'Watch the thrust fall as the air gets thinner, even with the fan at the same speed.'
            : up
              ? 'Up here the air is a quarter as dense. The engine makes about a sixth of its take-off thrust, and that is enough to cruise.'
              : 'Take-off power is allowed for five minutes. After that the pilots pull back to climb power.'}
      </p>
      <h3>Next to the Raptor</h3>
      <p>
        A {ALONE ? <a href={RAPTOR}>Raptor</a> : 'Raptor'} pushes more than six times as hard and weighs a fifth as much. But it swallows
        over 700 kg of propellant a second, most of it oxygen. This engine burns about 3 kg of fuel a second at take-off, and takes its
        oxygen from the air.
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
