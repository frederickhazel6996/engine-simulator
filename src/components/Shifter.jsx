import { bench, Live, useBench } from '../bench/store.jsx';
import { REV } from '../bench/sim.js';

const gearText = (E) => (E.sel === 'N' ? 'N' : E.gear === REV ? 'R' : String(E.shift ? E.shift.to : E.gear || 1));
const status = (E) =>
  E.state === 'cranking'
    ? 'Starting'
    : E.state !== 'running'
      ? 'Engine off'
      : E.launch
        ? 'Launch ready, release brake'
        : E.shift
          ? 'Shifting'
          : E.tcs > 0.04
            ? 'Traction control'
            : E.cut
              ? 'Rev limiter'
              : E.sel === 'N'
                ? 'Neutral'
                : E.sel === 'R'
                  ? 'Reverse'
                  : E.sel === 'M'
                    ? 'Manual, 9-speed'
                    : 'Automatic, 9-speed';

export default function Shifter() {
  const sel = useBench((s) => s.sel);
  return (
    <div id="shifter" role="group" aria-label="Gearbox">
      <div className="paddles">
        <button aria-label="Shift down" onClick={() => bench.paddle(-1)}>
          −
        </button>
        <output>
          <Live value={gearText} every={30} className="gear" />
          <Live className="mph" value={(E) => Math.round(E.kmh / 1.609) + ' mph'} />
        </output>
        <button aria-label="Shift up" onClick={() => bench.paddle(1)}>
          +
        </button>
      </div>
      <div className="sel">
        {[
          ['R', 'Reverse'],
          ['N', 'Neutral'],
          ['D', 'Drive, automatic'],
        ].map(([k, name]) => (
          <button key={k} aria-label={name} aria-pressed={sel === k} onClick={() => bench.select(k)}>
            {k}
          </button>
        ))}
      </div>
      <Live as="p" className="status" value={status} every={120} />
    </div>
  );
}
