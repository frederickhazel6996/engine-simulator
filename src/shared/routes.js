// Where each page lives. Opened by double click there is no server to resolve /amg, so link to the file beside this one.
const file = location.protocol === 'file:' || /\.html$/.test(location.pathname);
const to = (name) => (file ? (name || 'index') + '.html' : '/' + name);
// Shown inside another page the other pages are not there, so leave their links out.
export const ALONE = window.self === window.top;
export const HOME = to(''),
  AMG = to('amg'),
  BMW = to('bmw'),
  RAPTOR = to('raptor'),
  AIRBUS = to('airbus'),
  PROMPT = to('prompt');
