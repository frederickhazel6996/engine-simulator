import { createRoot } from 'react-dom/client';
import '@fontsource-variable/saira/wght.css';
import '../styles.css';
import './bmw.css';
import App from './App.jsx';
import { accent } from '../bench/materials.js';
import { bench } from './bench/store.jsx';

accent.set(0x1f8fe0); // the piece under the pointer lights up blue on this page
window.bench = bench; // handy in the browser console

createRoot(document.getElementById('root')).render(<App />);
