import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ALONE, HOME } from '../../shared/routes.js';
import { COMPS } from '../parts.js';
import { STEPS } from '../sim.js';
import { bench, useBench } from '../store.jsx';

const Seg = ({ label, value, options, onPick }) => (
  <div className="seg" role="group" aria-label={label}>
    {options.map(([v, text]) => (
      <button key={text} aria-pressed={v === value} onClick={() => onPick(v)}>
        {text}
      </button>
    ))}
  </div>
);

function Tools() {
  const { view, explode, slow, unit, mode } = useBench((s) => s);
  return (
    <div id="tools">
      {!unit && (
        <Seg
          label="View"
          value={view}
          onPick={bench.view}
          options={[['solid', mode === 'flow' ? 'Glass' : 'Solid'], ...(mode === 'flow' ? [] : [['xray', 'X-ray']]), ['cut', 'Cutaway']]}
        />
      )}
      {(unit || mode === 'parts') && (
        <label className="sl">
          Pull apart
          <input
            type="range"
            min="0"
            max="100"
            value={explode}
            onChange={(e) => bench.explode(+e.target.value)}
            onPointerUp={bench.refit}
            onKeyUp={bench.refit}
          />
        </label>
      )}
      <Seg
        label="Time"
        value={slow}
        onPick={bench.slow}
        options={[
          [false, 'Real time'],
          [true, 'Slow motion'],
        ]}
      />
    </div>
  );
}

function Hint() {
  const { unit, state, step, note, explode } = useBench((s) => s);
  const [, tick] = useState(0);
  const fresh = note && performance.now() - note.at < 4500;
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => tick((n) => n + 1), 4600);
    return () => clearTimeout(t);
  }, [note, fresh]);
  const text = fresh
    ? note.text
    : state === 'starting' && step >= 0
      ? STEPS[step].name
      : unit
        ? 'Click a piece to look closer'
        : explode
          ? 'Click any component to open it'
          : state === 'running'
            ? 'Move the throttle, or drag the steering pad to aim the engine'
            : 'Press Ignition, or click a component to open it';
  return (
    <p id="hint" role="status">
      {text}
    </p>
  );
}

function Tip() {
  const tip = useBench((s) => s.tip),
    ref = useRef(null);
  useLayoutEffect(() => {
    if (ref.current && tip) ref.current.style.left = Math.min(tip.x, tip.w - ref.current.offsetWidth - 20) + 'px';
  });
  return (
    tip && (
      <div id="tip" ref={ref} style={{ top: tip.y }}>
        {tip.text}
      </div>
    )
  );
}

export default function Stage() {
  const canvas = useRef(null);
  const { ready, progress, error, unit, sub, sound } = useBench((s) => s);
  useEffect(() => bench.attach(canvas.current), []);
  return (
    <main id="stage">
      <canvas ref={canvas} tabIndex={0} aria-label="3D rocket engine. Drag to turn, scroll to zoom, click a component to open it." />
      <div id="head">
        <h1>SpaceX Raptor 3</h1>
        <Hint />
      </div>
      {unit && (
        <button id="back" onClick={bench.back}>
          {sub ? 'Back to ' + COMPS[unit.comp].name.toLowerCase() : 'Back to all parts'}
        </button>
      )}
      <div id="corner">
        {ALONE && <a href={HOME}>All engines</a>}
        <button aria-pressed={sound} onClick={bench.sound}>
          {sound ? 'Sound on' : 'Sound off'}
        </button>
      </div>
      {ready && <Tools />}
      <Tip />
      {!ready && (
        <div id="load">
          {error ? (
            <span>The engine could not load. Reload the page to try again. ({error})</span>
          ) : (
            <>
              <span>Loading the engine</span>
              <progress max="1" value={progress} />
            </>
          )}
        </div>
      )}
    </main>
  );
}
