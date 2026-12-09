import { render } from 'preact';
import { App } from './app.jsx';
import './styles.css';
import { installGlide } from './ui/glide.js';

installGlide();
// pick up family sharing if this phone is linked (loads Firebase only then)
import('./lib/sync.js').then((m) => m.resumeSync());
// swap-by-file: track edits so a partner's update file can be merged entry by entry
import('./lib/swap.js').then((m) => m.startSwapTracking());
import('./screens/Swap.jsx').then((m) => m.initSwapInbox());

render(<App />, document.getElementById('app'));
