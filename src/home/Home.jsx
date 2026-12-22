import { AIRBUS, AMG, PROMPT, RAPTOR } from '../shared/routes.js';
import amgRest from './amg.webp';
import amgAwake from './amg-running.webp';
import airbusRest from './airbus.webp';
import airbusAwake from './airbus-running.webp';
import raptorRest from './raptor.webp';
import raptorAwake from './raptor-firing.webp';

// Pointing at an engine wakes it up: the V8 turns to glass and runs, the Raptor lights and the Trent shows its fan and flame.
const ENGINES = [
  {
    key: 'amg',
    to: AMG,
    maker: 'Mercedes-AMG',
    name: 'V8 biturbo',
    text: 'Start it, drive it through nine gears, break it and tune it.',
    rest: amgRest,
    awake: amgAwake,
  },
  {
    key: 'raptor',
    to: RAPTOR,
    maker: 'SpaceX',
    name: 'Raptor 3',
    text: 'Light it, steer 250 tonnes of thrust and fly it to space.',
    rest: raptorRest,
    awake: raptorAwake,
  },
  {
    key: 'airbus',
    to: AIRBUS,
    maker: 'Airbus A350',
    name: 'Trent XWB',
    text: 'Start it, open the reverser and fly it from the runway to cruise.',
    rest: airbusRest,
    awake: airbusAwake,
  },
];

export default function Home() {
  return (
    <main>
      <h1>Pick an engine</h1>
      <div className="engines">
        {ENGINES.map((e) => (
          <a key={e.key} className={'engine ' + e.key} href={e.to}>
            <img src={e.rest} alt="" />
            <img src={e.awake} alt="" className="awake" />
            <span className="about">
              <span className="maker">{e.maker}</span>
              <strong>{e.name}</strong>
              <span className="text">{e.text}</span>
              <span className="go">Open the simulator</span>
            </span>
          </a>
        ))}
      </div>
      <a className="made" href={PROMPT}>
        How the V8 was made
      </a>
    </main>
  );
}
