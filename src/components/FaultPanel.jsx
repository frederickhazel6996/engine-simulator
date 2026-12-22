import { useRef } from 'react';
import { bench, Live, useBench, useFrame } from '../bench/store.jsx';
import { bankOf, BREAKS, FAULTS, SUSPECTS } from '../bench/faults.js';

const n0 = (v) => Math.round(v).toLocaleString('en');
const READ = [
  ['Boost', (E) => E.bar.toFixed(2) + ' bar', (E) => E.tune.boost.toFixed(2) + ' at full throttle'],
  ['Turbo speed', (E) => n0(E.turbo * 1000) + ' rpm', (E) => n0(E.tune.spin * 186) + ',000 at full throttle'],
  ['Fuel pressure', (E) => n0(E.fuelP) + ' bar', () => '55 at idle, 200 at full throttle'],
  ['Oil pressure', (E) => E.oilP.toFixed(1) + ' bar', () => 'above 1.5, rising with revs'],
  ['Coolant', (E) => n0(E.water) + ' °C', () => '85 to 100 when warm'],
];

// How much each cylinder adds, as a workshop's cylinder balance test shows it.
function Balance() {
  const box = useRef(null);
  useFrame((E) => {
    const run = E.state === 'running';
    [...box.current.children].forEach((b, i) => {
      const wobble = run ? 0.93 + 0.05 * Math.sin(E.t * 3 + i * 1.7) : 0;
      b.style.setProperty('--v', Math.max(0.02, E.work[i] * wobble).toFixed(3));
    });
  });
  return (
    <figure className="balance">
      <figcaption>Work done by each cylinder</figcaption>
      <div ref={box}>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i}>
            <i />
            {i + 1}
          </span>
        ))}
      </div>
      <figcaption className="note">Cylinders 1 to 4 are bank 1, and 5 to 8 are bank 2.</figcaption>
    </figure>
  );
}

function Readings() {
  return (
    <>
      <h3>Workshop readings</h3>
      <dl className="read">
        {READ.map(([k, v, normal]) => (
          <div key={k}>
            <dt>
              {k}
              <small>
                Normal: <Live value={normal} every={400} />
              </small>
            </dt>
            <Live as="dd" value={v} />
          </div>
        ))}
      </dl>
      <Balance />
    </>
  );
}

// The way back to the list of faults.
const Crumb = ({ here }) => (
  <nav className="crumb" aria-label="Where you are">
    <button onClick={bench.menu}>All faults</button>
    {'/ '}
    <span>{here}</span>
  </nav>
);

export function Broken({ fault }) {
  const b = BREAKS[fault.id];
  return (
    <section className="card bad">
      <h2>{b.name}</h2>
      <p>{b.text(fault)}</p>
      <p>{b.tip}</p>
      <div className="row">
        <button className="main" onClick={bench.repair}>
          Repair the engine
        </button>
        <button onClick={() => bench.showPart(b.comp, b.sub, fault.bank)}>Show the part</button>
      </div>
    </section>
  );
}

// On an opened part: offers to swap it while a fault is active.
export function Swap({ unit }) {
  const fault = useBench((s) => s.fault);
  if (!fault || fault.broke) return null;
  const mine = Object.entries(SUSPECTS).filter(([, p]) => p.comp === unit.comp);
  return (
    <section className="card">
      {fault.msg && <p role="status">{fault.msg}</p>}
      {mine.length ? (
        mine.map(([k, p]) => (
          <button key={k} className="main" onClick={() => bench.replace(k)}>
            Replace the {p.name}
          </button>
        ))
      ) : (
        <p>This part checks out fine. The problem is somewhere else.</p>
      )}
    </section>
  );
}

export default function FaultPanel() {
  const { fault, fixed, on } = useBench((s) => s);
  if (fault?.broke)
    return (
      <>
        <Crumb here={BREAKS[fault.id].name} />
        <Broken fault={fault} />
        <Readings />
      </>
    );
  if (!fault)
    return (
      <>
        {fixed && FAULTS[fixed.id] && (
          <section className="card good" role="status">
            <h2>{fixed.tries ? 'You fixed it' : 'Repaired'}</h2>
            <p>
              {fixed.hidden && `The fault: ${FAULTS[fixed.id].name.toLowerCase()}. `}
              {FAULTS[fixed.id].done}
              {fixed.tries > 0 && (fixed.tries === 1 ? ' Found on the first try.' : ` It took ${fixed.tries} tries.`)}
            </p>
          </section>
        )}
        <h2>Break it and diagnose it</h2>
        <p>Let something fail without knowing what, then listen, watch, read the gauges and find the bad part.</p>
        <button className="main wide" onClick={bench.mystery}>
          Give me a mystery fault
        </button>
        <h3>Or choose a fault to study</h3>
        <div className="list">
          {Object.entries(FAULTS).map(([k, f]) => (
            <button key={k} onClick={() => bench.setFault(k)}>
              {f.name}
            </button>
          ))}
        </div>
      </>
    );
  const f = FAULTS[fault.id],
    p = SUSPECTS[f.fix];
  return (
    <>
      <Crumb here={fault.hidden ? 'Mystery fault' : f.name} />
      {fault.hidden ? (
        <>
          <h2>What is wrong with it?</h2>
          <p>The driver says: “{f.say}”</p>
        </>
      ) : (
        <>
          <h2>{f.name}</h2>
          <p>{f.what(fault)}</p>
          <p>
            <strong>Listen for:</strong> {f.hear}
          </p>
          <p>
            <strong>Watch for:</strong> {f.see}
          </p>
          <p>
            <strong>On the gauges:</strong> {f.look}
          </p>
        </>
      )}
      <button className="wide" onClick={bench.replay}>
        {on ? 'Rev it again' : 'Start it and rev it'}
      </button>
      {fault.msg && (
        <p className="card" role="status">
          {fault.msg}
        </p>
      )}
      <Readings />
      {fault.hidden ? (
        <>
          <h3>Which part would you replace?</h3>
          <p>Open the part you suspect, here or on the engine, then replace it.</p>
          <div className="list">
            {Object.entries(SUSPECTS)
              .flatMap(([k, s]) => (s.bank ? [0, 1].map((b) => [k + b, s, b]) : [[k, s]]))
              .map(([k, s, b]) => (
                <button key={k} onClick={() => bench.showPart(s.comp, s.sub, b)}>
                  {s.name[0].toUpperCase() + s.name.slice(1)}
                  {b != null && `, bank ${b + 1}`}
                </button>
              ))}
          </div>
          <button className="wide" onClick={bench.reveal}>
            Tell me the answer
          </button>
        </>
      ) : (
        <div className="row">
          <button className="main" onClick={() => bench.showPart(p.comp, p.sub, bankOf(fault))}>
            Show the bad part
          </button>
          <button onClick={bench.repair}>Repair it</button>
        </div>
      )}
    </>
  );
}
