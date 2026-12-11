import { Logo } from '../ui/Logo.jsx';
import { CHANGELOG, VERSION, APP_NAME } from '../lib/changelog.js';
import { openSheet } from '../ui/kit.jsx';

export function openChangelog() {
  openSheet(() => <Changelog />, { title: "What's new" });
}

function Changelog() {
  return (
    <div class="changelog">
      <div class="cl-hero glass">
        <Logo size={40} class="cl-logo" />
        <div><b>{APP_NAME}</b> <span class="alpha-pill">alpha</span><div class="muted small">Version {VERSION}. Thanks for helping shape it 💛</div></div>
      </div>
      {CHANGELOG.map((r, i) => (
        <section class="cl-release" key={r.v}>
          <div class="cl-head">
            <span class={`cl-ver ${i === 0 ? 'new' : ''}`}>{r.v}</span>
            <b>{r.title}</b>
          </div>
          <div class="muted small">{new Date(r.date + 'T12:00:00').toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}{r.was ? ` · was v${r.was}` : ''}</div>
          <ul>{r.items.map((it) => <li key={it}>{it}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
