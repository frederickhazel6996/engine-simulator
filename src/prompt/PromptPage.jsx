import { useRef, useState } from 'react';
import prompt from './prompt.txt?raw';
import shot from '../assets/bench.jpg';

const ENGINE = location.protocol === 'file:' ? 'index.html' : '/';

const NEED = [
  ['A coding agent', 'Claude Code, or another agent that can run commands and read screenshots.'],
  ['Node.js 22 or newer', 'It runs the React app. Get it free from nodejs.org.'],
  [
    'Blender',
    'Free, and you never have to open it. The agent can install it as a Python package with pip install bpy, which for Blender 5 needs Python 3.13.',
  ],
];

const STEPS = [
  [
    'Model the parts',
    'Python scripts build every part in Blender: real gear teeth, valve springs, bolts and hoses. No finished models were downloaded, so any part can be changed by editing its script.',
  ],
  [
    'Pack the geometry',
    'The parts are exported as a glTF file, then squeezed into one compressed file of about 6 MB. Each piece keeps its own name, so the app can move it, hide it or open it.',
  ],
  [
    'Put it in React and three.js',
    'three.js draws the engine. React draws the panels, dials, pedals and gear selector. A small shared store connects the two, so the dials follow the engine without redrawing the page.',
  ],
  [
    'Simulate the car',
    'A model works out torque, turbo boost, revs, road speed, tyre grip and drag 60 times a second or more. Every moving part gets its angle from the same crankshaft, so pistons, cams and valves stay in time.',
  ],
  [
    'Solve the gearbox',
    'Published ratios and tooth counts were used to work out how the four planetary gearsets connect. The result reproduces all nine ratios and reverse, and every gear turns at its true speed.',
  ],
  [
    'Make the sound',
    'There are no recordings. The browser creates each cylinder firing in code, and the uneven firing between the two banks gives the V8 burble.',
  ],
  [
    'Test and look',
    'Scripts press the pedals, step through every gear up and down, and open every part. Screenshots then show whether teeth mesh and whether anything overlaps.',
  ],
];

const FOLLOW = [
  'Add gear changes and more components, and make it a React app I can run in my browser.',
  'The engine audio could be heavier.',
  "The engine sound is great, but I don't like the start sound. Make it short and soft.",
  "Change it to AMG's 9-speed gearbox.",
  'Show the air, fuel, exhaust, oil and coolant moving. Let me break it and diagnose it, and add a tuning garage.',
  'The blow-off valve should be softer and trail off with the boost I was holding.',
];

export default function PromptPage() {
  const text = useRef(null),
    [said, setSaid] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt.trim());
      setSaid('Copied');
    } catch {
      getSelection().selectAllChildren(text.current);
      setSaid('Prompt selected. Press Command+C or Ctrl+C.');
    }
  };
  return (
    <main>
      <header>
        <h1>Build your own AMG V8 in the browser</h1>
        <p>
          This prompt gets a coding agent to build an engine you can start, rev, drive and take apart. It models the parts from scratch, so
          yours won’t look exactly like this one.
        </p>
        <div className="actions">
          <button onClick={copy}>Copy prompt</button>
          <a href={ENGINE}>Try the engine</a>
          <span role="status">{said}</span>
        </div>
      </header>
      <img
        src={shot}
        width="1500"
        height="900"
        alt="The finished app: a V8 in 3D above a start button, rev counter, gear selector and pedals"
      />

      <h2>The prompt</h2>
      <pre ref={text} tabIndex={0}>
        {prompt.trim()}
      </pre>

      <h2>What you need</h2>
      <dl>
        {NEED.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <h2>How this one was made</h2>
      <ol>
        {STEPS.map(([k, v]) => (
          <li key={k}>
            <h3>{k}</h3>
            <p>{v}</p>
          </li>
        ))}
      </ol>

      <h2>Then keep asking</h2>
      <p>It wasn’t made in one go. Look at each version, then say what to change in plain words. These requests shaped this one:</p>
      <ul>
        {FOLLOW.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>

      <h2>What is real and what is estimated</h2>
      <p>
        The bore, stroke, power and torque are published AMG GT figures. The gear ratios and final drive are published AMG C 63 S figures.
        Drag, grip, pressures and temperatures are estimates, and part shapes are simplified. This is an unofficial model, not made or
        approved by Mercedes-AMG.
      </p>
    </main>
  );
}
