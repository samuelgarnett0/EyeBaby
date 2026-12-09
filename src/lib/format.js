import { getState } from './store.js';

export const MIN = 60e3;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
export const ML_PER_OZ = 29.5735;

export function fmtTime(ts) {
  if (ts == null) return '—';
  const h12 = getState().settings.clock === '12';
  return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: h12 });
}

export function fmtDay(ts) {
  const d = new Date(ts);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const that = new Date(d); that.setHours(0, 0, 0, 0);
  const diff = Math.round((today - that) / DAY);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

export const fmtDateTime = (ts) => `${fmtDay(ts)} · ${fmtTime(ts)}`;

export function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso + 'T12:00:00').toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtDur(ms, { short = false } = {}) {
  if (ms == null || isNaN(ms)) return '—';
  const neg = ms < 0; ms = Math.abs(ms);
  const totalMin = Math.round(ms / MIN);
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  let s;
  if (h && m) s = short ? `${h}h${m}` : `${h}h ${m}m`;
  else if (h) s = `${h}h`;
  else s = `${m}m`;
  return neg ? `-${s}` : s;
}

export function fmtClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

// Elapsed time with units so it never reads like a clock time: "12m 05s", "1h 07m"
export function fmtElapsed(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}h ${pad(m)}m` : `${m}m ${pad(sec)}s`;
}

export function ago(ts) {
  const d = Date.now() - ts;
  if (d < MIN) return 'just now';
  return `${fmtDur(d)} ago`;
}

export function until(ts) {
  const d = ts - Date.now();
  if (d <= 0) return 'now';
  return `in ${fmtDur(d)}`;
}

// ---- units ----
export function volUnit() { return getState().settings.units; }
export function toDisplayVol(ml) {
  if (ml == null || isNaN(ml)) return '—';
  return volUnit() === 'oz' ? (ml / ML_PER_OZ).toFixed(1) : Math.round(ml);
}
export const fmtVol = (ml) => `${toDisplayVol(ml)} ${volUnit()}`;
export function fromDisplayVol(v) {
  const n = parseFloat(v);
  if (isNaN(n)) return 0;
  return volUnit() === 'oz' ? n * ML_PER_OZ : n;
}

export function tempUnit() { return getState().settings.temp; }
export function toDisplayTemp(c) {
  if (c == null) return '—';
  return tempUnit() === 'F' ? (c * 9 / 5 + 32).toFixed(1) : c.toFixed(1);
}
export const fmtTemp = (c) => `${toDisplayTemp(c)}°${tempUnit()}`;
export function fromDisplayTemp(v) {
  const n = parseFloat(v);
  if (isNaN(n)) return null;
  return tempUnit() === 'F' ? (n - 32) * 5 / 9 : n;
}

// ---- age ----
export function ageMonths(birthIso, at = Date.now()) {
  if (!birthIso) return null;
  const b = new Date(birthIso + 'T00:00:00').getTime();
  return (at - b) / (DAY * 30.4375);
}

export function fmtAge(birthIso, at = Date.now()) {
  if (!birthIso) return '';
  const b = new Date(birthIso + 'T00:00:00');
  const days = Math.floor((at - b.getTime()) / DAY);
  if (days < 0) return 'not born yet';
  if (days < 14) return `${days} day${days === 1 ? '' : 's'}`;
  if (days < 7 * 13) { const w = Math.floor(days / 7); return `${w} weeks`; }
  const m = Math.floor(days / 30.4375);
  if (m < 24) { const rem = Math.floor(days - m * 30.4375); return rem > 6 ? `${m}m ${Math.floor(rem / 7)}w` : `${m} months`; }
  const y = Math.floor(m / 12), mm = m % 12;
  return mm ? `${y}y ${mm}m` : `${y} years`;
}

// ---- inputs ----
export function toLocalInput(ts) {
  const d = new Date(ts);
  const off = d.getTimezoneOffset() * MIN;
  return new Date(ts - off).toISOString().slice(0, 16);
}
export function fromLocalInput(v) {
  if (!v) return null;
  return new Date(v).getTime();
}
export const todayIso = () => {
  const d = new Date(); const off = d.getTimezoneOffset() * MIN;
  return new Date(d.getTime() - off).toISOString().slice(0, 10);
};

export function isNight(ts) {
  const { nightStart, nightEnd } = getState().settings;
  const h = new Date(ts).getHours() + new Date(ts).getMinutes() / 60;
  return nightStart > nightEnd ? h >= nightStart || h < nightEnd : h >= nightStart && h < nightEnd;
}
