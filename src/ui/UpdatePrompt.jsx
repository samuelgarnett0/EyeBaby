// "Update available": a small pill at the top when the app opens; tap it for the full card. Never blocks: no backdrop, big ✕ to dismiss,
// and if it's closed mid-download the update carries on and offers itself again when it's ready.
import { useEffect, useRef, useState } from 'preact/hooks';
import { checkForUpdate, downloadUpdate, installUpdate, updatesSupported } from '../lib/updater.js';
import { haptic } from '../lib/native.js';
import { useStore } from '../lib/store.js';
import { toast } from './kit.jsx';

let shownThisLaunch = false;
let open = null;   // lets Settings → Check for updates reuse the card

export async function checkNow(manual = false) {
  if (!updatesSupported()) { if (manual) toast('Updates are checked in the Android app'); return; }
  try {
    const u = await checkForUpdate();
    if (u) open?.(u, manual);
    else if (manual) toast(`You're on the latest version ✨`);
  } catch (e) { if (manual) toast(e.message || "Couldn't check for updates", 'warn'); }
}

const pct = (p) => `${Math.round((p || 0) * 100)}%`;

export function UpdatePrompt() {
  const onboarded = useStore((s) => s.onboarded);
  const [u, setU] = useState(null);
  const [phase, setPhase] = useState('offer');   // offer | downloading | ready | permission | error
  const [prog, setProg] = useState(0);
  const [err, setErr] = useState('');
  const [hidden, setHidden] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const hiddenRef = useRef(false); hiddenRef.current = hidden;
  const expandedRef = useRef(false); expandedRef.current = expanded;

  useEffect(() => {
    open = (x, manual) => { setU(x); setHidden(false); if (manual) setExpanded(true); setPhase((p) => (p === 'downloading' || p === 'ready' ? p : 'offer')); };
    // test hook for the browser preview (no Android updater there)
    try { if (localStorage.getItem('everycoo:update-preview') === '1') setTimeout(() => open?.({ remote: { versionName: '9.9.9-alpha', apk: '', size: 9e6 }, current: '0.26.0-alpha', notes: [{ v: '9.9.9', title: 'Preview', items: ['Example change'] }] }), 500); } catch { /* ignore */ }
    // only on app launch, after things have settled
    if (!shownThisLaunch && onboarded) {
      shownThisLaunch = true;
      const t = setTimeout(() => checkNow(false), 3500);
      return () => { clearTimeout(t); open = null; };
    }
    return () => { open = null; };
  }, [onboarded]);

  if (!u || hidden) return null;
  const { remote, notes } = u;

  const install = async () => {
    try {
      const r = await installUpdate();
      setPhase(r === 'permission' ? 'permission' : 'ready');
    } catch (e) { setErr(e.message); setPhase('error'); }
  };
  const start = async () => {
    haptic('light');
    setPhase('downloading'); setProg(0); setErr('');
    try {
      await downloadUpdate(remote.apk, (p) => p != null && setProg(p));
      setPhase('ready');
      haptic('success');
      if (hiddenRef.current || !expandedRef.current) toast('Update downloaded', 'ok', { label: 'Install', run: install });
      else install();
    } catch (e) { setErr(e.message || 'Download failed'); setPhase('error'); }
  };
  // ✕ / Later fold it back into the little pill; the pill's own ✕ puts it away until next launch
  const close = () => {
    haptic('light');
    setExpanded(false);
  };
  const dismiss = (e) => {
    e.stopPropagation();
    haptic('light');
    setHidden(true);
    if (phase === 'downloading') toast('Still downloading – it will ask when it\'s ready');
  };

  if (!expanded) {
    const label = phase === 'downloading' ? `Downloading… ${pct(prog)}` : phase === 'ready' || phase === 'permission' ? 'Update ready – tap to install' : phase === 'error' ? 'Update paused – tap to retry' : 'Update available';
    return (
      <div class="update-wrap">
        <div class="update-pill glass-strong pop-in" role="button" tabIndex={0} onClick={() => { haptic('light'); setExpanded(true); }}>
          <span class="update-pill-ico">✨</span>
          <span>{label}</span>
          {phase === 'downloading' && <span class="update-pill-bar"><span style={{ width: pct(prog) }} /></span>}
          <button type="button" class="update-pill-x" onClick={dismiss} aria-label="Hide until next time">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div class="update-wrap">
      <div class="update-card glass-strong pop-in" role="dialog" aria-label="Update available">
        <button type="button" class="update-x" onClick={close} aria-label="Close">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div class="update-head">
          <span class="update-ico">✨</span>
          <div>
            <b>Update available</b>
            <div class="muted small">EveryCoo {remote.versionName.replace(/-alpha$/, '')} · you have {u.current.replace(/-alpha$/, '')}</div>
          </div>
        </div>
        <div class="update-notes">
          {notes.map((n) => (
            <div key={n.v} class="update-note">
              <div class="update-note-title">{n.title} <span class="muted small">{n.v}</span></div>
              <ul>{n.items.map((it, i) => <li key={i}>{it}</li>)}</ul>
            </div>
          ))}
        </div>
        {phase === 'downloading' && (
          <div class="update-prog"><div class="progress"><span style={{ width: pct(prog) }} /></div><span class="muted small">Downloading… {pct(prog)}</span></div>
        )}
        {phase === 'permission' && <p class="small update-tip">Android needs a one-time OK: switch on <b>Allow from this source</b>, then come back – the update carries on by itself.</p>}
        {phase === 'error' && <p class="small warn-txt">{err} – check your connection and try again.</p>}
        <div class="row gap">
          {phase === 'offer' && <><button type="button" class="btn btn-secondary grow" onClick={close}>Later</button><button type="button" class="btn btn-primary grow" onClick={start}>Update now{remote.size ? ` · ${Math.max(1, Math.round(remote.size / 1048576))} MB` : ''}</button></>}
          {phase === 'error' && <button type="button" class="btn btn-primary grow" onClick={start}>Try again</button>}
          {(phase === 'ready' || phase === 'permission') && <button type="button" class="btn btn-primary grow" onClick={install}>Install update</button>}
        </div>
      </div>
    </div>
  );
}
