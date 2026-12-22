import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { bench, useBench, useFrame } from '../bench/store.jsx';
import { COMPS } from '../bench/parts.js';
import { ALONE, HOME } from '../shared/routes.js';
import { FAULTS } from '../bench/faults.js';

const Seg = ({ label, value, options, onPick }) => (
  <div className="seg" role="group" aria-label={label}>
    {options.map(([v, text]) => (
      <button key={v} aria-pressed={v === value} onClick={() => onPick(v)}>
        {text}
      </button>
    ))}
  </div>
);

function Slider({ label, ...props }) {
  return (
    <label className="sl">
      {label}
      <input type="range" {...props} />
    </label>
  );
}

function Tools() {
  const { view, scope, speed, explode, cut, unit, mode } = useBench((s) => s);
  const range = scope === 'car' ? { min: -160, max: 460 } : { min: -200, max: 260 };
  return (
    <div id="tools">
      {!unit && (
        <Seg
          label="What to show"
          value={scope}
          onPick={bench.scope}
          options={[
            ['engine', 'Engine'],
            ['car', 'Whole powertrain'],
          ]}
        />
      )}
      {!unit && (
        <Seg
          label="View"
          value={mode === 'flow' && view === 'xray' ? 'solid' : view}
          onPick={bench.view}
          options={[
            ...(mode === 'flow'
              ? [['solid', 'Glass']]
              : [
                  ['solid', 'Solid'],
                  ['xray', 'X-ray'],
                ]),
            ['cut', 'Cutaway'],
          ]}
        />
      )}
      <Slider
        label="Pull apart"
        min="0"
        max="100"
        value={explode}
        onChange={(e) => bench.explode(+e.target.value)}
        onPointerUp={bench.refit}
        onKeyUp={bench.refit}
      />
      {view === 'cut' && !unit && <Slider label="Cut position" {...range} value={cut} onChange={(e) => bench.cut(+e.target.value)} />}
      <Seg
        label="Motion speed"
        value={speed}
        onPick={bench.speed}
        options={[
          [1, 'Real time'],
          [0.05, '1/20'],
          [0.01, '1/100'],
        ]}
      />
    </div>
  );
}

function Hint() {
  const { unit, on, sel, note, sprint } = useBench((s) => s);
  const [, tick] = useState(0);
  const fresh = note && performance.now() - note.at < 3500;
  useEffect(() => {
    if (fresh) {
      const t = setTimeout(() => tick((n) => n + 1), 3600);
      return () => clearTimeout(t);
    }
  }, [note, fresh]);
  const text = fresh
    ? note.text
    : unit
      ? 'Click a piece to look closer'
      : !on
        ? 'Press Engine start, then D to drive. Click a component to open it.'
        : sel === 'N'
          ? 'Rev it in neutral, or press D to drive'
          : sprint
            ? `0 to 60 mph in ${sprint.toFixed(1)} s`
            : 'Hold the accelerator. Shift yourself with the − and + paddles.';
  return (
    <p id="hint" role="status">
      {text}
    </p>
  );
}

// Warning lights, as the car would show them.
const warning = (E) =>
  E.state !== 'running' || E.sinceStart < 2
    ? ''
    : E.oilP < 0.8 || (E.has('oil') && E.oilP < 1.5)
      ? 'Low oil pressure'
      : E.water > 110
        ? 'Engine too hot'
        : E.fault && E.fault.id !== 'oil' && E.fault.id !== 'water'
          ? 'Check engine'
          : '';

function Warning() {
  const [text, set] = useState('');
  useFrame((E) => {
    const w = warning(E);
    if (w !== text) set(w);
  });
  return (
    text && (
      <p id="warn" role="alert">
        {text}
      </p>
    )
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

// Points at the failed part while you study a fault.
function Mark() {
  const fault = useBench((s) => s.fault),
    ref = useRef(null);
  useFrame(() => {
    const at = ref.current && bench.mark();
    if (!ref.current) return;
    ref.current.hidden = !at;
    if (at) ref.current.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
  });
  return (
    fault &&
    !fault.broke &&
    !fault.hidden && (
      <div id="mark" ref={ref} hidden>
        <i />
        <span>{FAULTS[fault.id].tag(fault)}</span>
      </div>
    )
  );
}

export default function Stage() {
  const canvas = useRef(null);
  const { ready, progress, error, unit, sub, sound, mode, fault } = useBench((s) => s),
    testing = mode === 'faults' && fault;
  useEffect(() => bench.attach(canvas.current), []);
  return (
    <main id="stage">
      <canvas ref={canvas} tabIndex={0} aria-label="3D engine. Drag to turn, scroll to zoom, click a component to open it." />
      <div id="head">
        <h1>Mercedes-AMG 4.0 V8 biturbo, 9-speed</h1>
        <Hint />
        <Warning />
      </div>
      {(unit || testing) && (
        <button id="back" className={unit ? undefined : 'menu'} onClick={bench.back}>
          {testing
            ? unit
              ? 'Back to the fault'
              : 'All faults'
            : sub
              ? 'Back to ' + COMPS[unit.comp].name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())
              : 'Back to all parts'}
        </button>
      )}
      <div id="corner">
        {ALONE && <a href={HOME}>All engines</a>}
        <button aria-pressed={sound} onClick={bench.sound}>
          {sound ? 'Sound on' : 'Sound off'}
        </button>
      </div>
      {ready && <Tools />}
      <Mark />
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
