// "Logged by" pills: a tiny name above the time on any entry, so two parents can see who logged what.
// Shown automatically once the log is shared with someone (live family sharing, a swap file or an
// entry from another phone); never on a phone that has only ever been used by one person.
// Settings → "Show who logged it": Auto / Always / Never.
import { useStore, DEVICE_ID } from '../lib/store.js';

const LOGS = ['feeds', 'sleeps', 'nappies', 'doses', 'sick', 'baths', 'reads', 'play', 'checks', 'growth', 'readings'];
let memo = { s: null, v: false, names: {} };

const partners = () => { try { return JSON.parse(localStorage.getItem('everycoo:swap-meta') || '{}').partners || {}; } catch { return {}; } };
const linked = () => { try { return !!JSON.parse(localStorage.getItem('everycoo:sync') || 'null')?.code; } catch { return false; } };

// One pass over the logs: is anything from another phone, and the newest name each phone used
// (so renaming yourself, or naming yourself after logging, updates the older entries too).
function scan(s) {
  if (memo.s === s) return;
  const boxes = [s, ...Object.values(s.profiles || {})];
  const names = {}, at = {};
  let other = false;
  boxes.forEach((b) => LOGS.forEach((k) => (b[k] || []).forEach((x) => {
    if (!x?.by) return;
    if (x.by !== DEVICE_ID) other = true;
    const t = x.t || x.start || 0;
    if (x.byName && t >= (at[x.by] || 0)) { names[x.by] = x.byName; at[x.by] = t; }
  })));
  memo = { s, v: other || linked() || Object.keys(partners()).length > 0, names };
}

/** Has this log ever been shared with another phone? */
export function isShared(s) {
  scan(s);
  return memo.v;
}

export function showWho(s) {
  const m = s.settings.loggedBy || 'auto';
  return m === 'always' || (m === 'auto' && isShared(s));
}

/** 'Me', the other parent's name, or null when we don't know. */
export function whoName(x, s) {
  if (!x?.by) return null;
  if (x.by === DEVICE_ID) return 'Me';
  if (s) scan(s);
  return (memo.names[x.by] || x.byName || partners()[x.by]?.who || '').trim() || 'Partner';
}

const hue = (str) => { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360; return h; };

export function WhoPill({ x, force }) {
  const s = useStore();
  if (!force && !showWho(s)) return null;
  const n = whoName(x, s);
  if (!n) return null;
  const me = n === 'Me';
  if (me && !force) return null;   // yours need no label – only other people's entries get a name
  return <span class={`who-pill ${me ? 'me' : ''}`} style={me ? undefined : { '--wh': hue(x.by) }} title={me ? 'Logged on this phone' : `Logged by ${n}`}>{n.length > 10 ? `${n.slice(0, 9)}…` : n}</span>;
}

/** The time column of a list row, with the pill sat above it. */
export function RowTime({ x, children, class: cls = '' }) {
  return <span class={`row-time ${cls}`}><WhoPill x={x} /><span class="rt-t">{children}</span></span>;
}
