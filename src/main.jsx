import { render } from 'preact';
import { App } from './app.jsx';
import './styles.css';
import { installGlide } from './ui/glide.js';

installGlide();

render(<App />, document.getElementById('app'));
