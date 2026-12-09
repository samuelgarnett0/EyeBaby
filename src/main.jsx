import { render } from 'preact';
import { App } from './app.jsx';
import './styles.css';
import { installGlide } from './ui/glide.js';

installGlide();
// pick up family sharing if this phone is linked (loads Firebase only then)
import('./lib/sync.js').then((m) => m.resumeSync());

render(<App />, document.getElementById('app'));
