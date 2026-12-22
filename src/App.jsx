import Stage from './components/Stage.jsx';
import Panel from './components/Panel.jsx';
import Dashboard from './components/Dashboard.jsx';
import useKeys from './components/useKeys.js';
import { useBench } from './bench/store.jsx';

export default function App() {
  useKeys();
  const open = useBench((s) => !!s.unit);
  return (
    <div id="app" className={open ? 'open' : ''}>
      <Stage />
      <Panel />
      <Dashboard />
    </div>
  );
}
