import { useBench } from './store.jsx';
import Dashboard from './ui/Dashboard.jsx';
import Panel from './ui/Panel.jsx';
import Stage from './ui/Stage.jsx';
import useKeys from './ui/useKeys.js';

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
