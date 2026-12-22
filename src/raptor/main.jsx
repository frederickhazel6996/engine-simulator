import { createRoot } from 'react-dom/client';
import '@fontsource-variable/saira/wght.css';
import '../styles.css';
import './raptor.css';
import App from './App.jsx';
import { bench } from './store.jsx';

window.bench = bench; // handy in the browser console

createRoot(document.getElementById('root')).render(<App />);
