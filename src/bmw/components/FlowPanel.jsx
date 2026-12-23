import { bench, Live, useBench } from '../bench/store.jsx';
import { FLOWS, STOPS } from '../bench/flow.js';

export default function FlowPanel() {
  const { fluids, stop, on } = useBench((s) => s),
    kinds = Object.keys(FLOWS),
    shown = kinds.filter((k) => fluids[k]),
    one = shown.length === 1 ? shown[0] : null;
  return (
    <>
      <h2>Follow the flow</h2>
      <p>{on ? 'Press the accelerator and watch the flow speed up and thicken.' : 'Press Engine start to set everything moving.'}</p>
      <div className="chips" role="group" aria-label="What to follow">
        <button aria-pressed={shown.length === kinds.length} onClick={() => bench.fluid('all', true)}>
          All
        </button>
        {kinds.map((k) => (
          <button key={k} aria-pressed={one === k} onClick={() => bench.fluid(k, true)}>
            <i style={{ background: FLOWS[k].color }} />
            {FLOWS[k].name}
          </button>
        ))}
      </div>
      {(one ? [one] : kinds).map((k) => (
        <section key={k}>
          <h3>{FLOWS[k].name}</h3>
          <ol className="stops">
            {STOPS[k].map((s, i) => (
              <li key={s[0]}>
                <button aria-current={stop === k + i ? 'true' : undefined} onClick={() => bench.stopAt(k + i, s)}>
                  <span>{s[0]}</span>
                  <Live as="b" value={s[5]} every={150} />
                </button>
                {(one || stop === k + i) && <p>{s[1]}</p>}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="note">
        Pipes and castings turn to glass here. Beads follow the modelled pipes and ports, but their speed is evened out: real air moves far
        faster than oil. Air turns from blue to orange as the turbo heats it, and back to blue as it crosses the charge cooler. Coolant
        turns red as it picks up heat.
      </p>
    </>
  );
}
