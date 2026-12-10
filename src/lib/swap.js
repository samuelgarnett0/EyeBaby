// Swap by file: keep two phones in step without any server.
//
// Each phone keeps a small ledger: for every entry (a feed, a dose, a child's profile…) the time it last
// changed here, plus a fingerprint of its contents. Deleting an entry leaves a dated "tombstone".
// "Send my updates" packs every entry + its time into one compressed .everycoo file. Opening that file on
// the other phone merges it entry by entry: whichever side edited an entry most recently wins, deletes
// included. Swap both ways and the phones match. Works alongside (or instead of) live family sharing.
import { getState, setState, subscribe, emptyChild, childList } from './store.js';
import { flatten, applyRemote, DEVICE } from './sync.js';
import { findDupes } from './dupes.js';

const LED = 'everycoo:swap-ledger';
const META = 'everycoo:swap-meta';
let led = null;              // Map id -> [hash | null, time]
let saveT = 0, refreshT = 0;

const fnv = (str) => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
const meta = () => { try { return JSON.parse(localStorage.getItem(META) || '{}'); } catch { return {}; } };
const setMeta = (p) => { const m = { ...meta(), ...p }; localStorage.setItem(META, JSON.stringify(m)); return m; };
export const swapInfo = () => meta();

function load() {
  if (led) return false;
  try {
    const raw = localStorage.getItem(LED);
    if (raw) { led = new Map(Object.entries(JSON.parse(raw))); return false; }
  } catch { /* start again */ }
  led = new Map();
  return true;   // first run: everything already here counts as "old" (time 0)
}
function persist() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(LED, JSON.stringify(Object.fromEntries(led))); } catch { /* storage full */ } }, 600);
}

/** Stamp anything that changed on this phone since we last looked. Returns the flattened state. */
function refresh(initial = false) {
  const now = Date.now();
  const flat = flatten(getState());
  let changed = false;
  flat.forEach((r, id) => {
    const h = fnv(r.json);
    const e = led.get(id);
    if (!e || e[0] !== h) { led.set(id, [h, initial && !e ? 0 : now]); changed = true; }
  });
  led.forEach((e, id) => { if (e[0] !== null && !flat.has(id)) { led.set(id, [null, now]); changed = true; } });
  if (changed) persist();
  return flat;
}

/** Call once at start-up. */
export function startSwapTracking() {
  const first = load();
  refresh(first);
  // Re-check in a quiet moment rather than straight after a change, so it never lands mid-animation.
  // (Sending a file refreshes first anyway, so nothing is missed.)
  const idle = window.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 4000 }) : (fn) => setTimeout(fn, 0);
  let queued = false;
  subscribe(() => {
    clearTimeout(refreshT);
    refreshT = setTimeout(() => { if (queued) return; queued = true; idle(() => { queued = false; refresh(); }); }, 2000);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(refreshT); refresh(); } });
}

// ---------- file format ----------
async function gzip(text) {
  if (typeof CompressionStream === 'undefined') return new Blob([text], { type: 'application/octet-stream' });
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Blob([await new Response(stream).arrayBuffer()], { type: 'application/octet-stream' });
}
async function readFile(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u8[0] === 0x1f && u8[1] === 0x8b) {
    const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text();
  }
  return new TextDecoder().decode(u8);
}

const stamp = (t) => { const d = new Date(t); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };

/** Everything on this phone, ready to send. */
export async function makeSwapFile() {
  load();
  clearTimeout(refreshT);
  const flat = refresh();
  const s = getState();
  const recs = [];
  led.forEach(([h, t], id) => {
    const r = flat.get(id);
    recs.push(r ? [id, r.json, t] : [id, null, t]);
  });
  const who = (s.settings.parentName || '').trim();
  const payload = { app: 'everycoo', kind: 'swap', v: 1, from: DEVICE, who, at: Date.now(), kids: childList(s).map((k) => ({ id: k.id, name: k.name || '' })), recs };
  const blob = await gzip(JSON.stringify(payload));
  const safe = (who || 'update').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'update';
  setMeta({ sentAt: payload.at });
  return { blob, name: `everycoo-${safe}-${stamp(payload.at)}.everycoo`, count: recs.length };
}

/** Read a received file and work out what it would change. */
export async function readSwapFile(bytes) {
  let p;
  try { p = JSON.parse(await readFile(bytes)); } catch { throw new Error("That file isn't an EveryCoo update."); }
  if (p?.app !== 'everycoo' || p.kind !== 'swap' || !Array.isArray(p.recs)) throw new Error("That file isn't an EveryCoo update.");
  if (p.v > 1) throw new Error('That file is from a newer EveryCoo – update the app on this phone first.');
  return analyse(p);
}

/** A full backup file, read so it can be merged in like a partner's update (nothing on this phone is lost). */
export function readBackup(st) {
  const flat = flatten(st);
  const recs = [...flat].map(([id, r]) => [id, r.json, 0]);
  return analyse({ app: 'everycoo', kind: 'swap', v: 1, from: 'backup', who: '', at: Date.now(), kids: childList(st).map((k) => ({ id: k.id, name: k.name || '' })), recs });
}

const wants = (mode, e, h, t, json) => (mode === 'theirs' ? json !== null || (e && e[0] !== null) : !e ? h !== null : t > e[1] && e[0] !== h);

/** Entries in a file that look like ones already here: exact repeats are skipped quietly, near ones are asked about. */
export function swapDupes(info, mode = 'merge') {
  if (mode === 'theirs') return { exact: [], maybe: [] };
  load();
  const incoming = [];
  info.payload.recs.forEach(([id, json, t]) => {
    if (json === null) return;
    const e = led.get(id);
    if (e && e[0] !== null) return;                 // we already have this very entry – an edit, not a repeat
    if (!wants(mode, e, fnv(json), t, json)) return;
    let data; try { data = JSON.parse(json); } catch { return; }
    incoming.push({ id, ...split(id), data });
  });
  return findDupes(incoming, getState());
}

function analyse(p) {
  load();
  clearTimeout(refreshT);
  refresh();
  const s = getState();
  const localKids = childList(s).map((k) => k.id);
  const theirKids = (p.kids || []).map((k) => k.id);
  const shared = theirKids.some((id) => localKids.includes(id));
  let newer = 0;
  p.recs.forEach(([id, json, t]) => {
    const e = led.get(id);
    const h = json === null ? null : fnv(json);
    if (wants('merge', e, h, t, json)) newer++;
  });
  const hasLogs = ['feeds', 'sleeps', 'nappies', 'doses'].some((k) => (s[k] || []).length) || Object.values(s.profiles || {}).some((x) => (x.feeds || []).length);
  return {
    payload: p,
    own: p.from === DEVICE,
    who: p.who || '',
    at: p.at,
    kids: p.kids || [],
    total: p.recs.length,
    newer,
    backup: p.from === 'backup',
    firstTime: !shared,                 // their children aren't on this phone yet
    hasLocal: hasLogs,
  };
}

const split = (id) => { const [coll, child, rid] = id.split('~'); return { coll, child: child === '_' ? null : child, rid }; };

/**
 * Merge a read file. mode: 'merge' (newest edit wins, default), 'theirs' (first swap: replace this
 * phone's children with theirs), 'both' (first swap: keep both sets of children).
 */
export function applySwap(info, mode = 'merge', skip = new Set()) {
  const p = info.payload;
  load();
  clearTimeout(refreshT);
  refresh();
  if (mode === 'theirs') {
    const first = (p.kids || [])[0]?.id;
    if (first) setState((s) => ({ ...emptyChild({ id: first }), quick: s.quick, profiles: {}, childOrder: [], meds: [], occasions: [], presents: [], formulas: [], stash: [] }));
    refresh();
  }
  const changes = [];
  p.recs.forEach(([id, json, t]) => {
    const e = led.get(id);
    const h = json === null ? null : fnv(json);
    const take = wants(mode, e, h, t, json);
    if (!take) { if (!e && h === null) led.set(id, [null, t]); return; }   // remember their deletes
    // a repeat of an entry already here: note we've seen it, don't add it. Our next update tells their
    // phone to drop its copy, so both phones end up with the one entry.
    if (skip.has(id)) { led.set(id, [h, t]); return; }
    let data = null;
    if (json !== null) { try { data = JSON.parse(json); } catch { return; } }
    led.set(id, [h, t]);
    changes.push({ ...split(id), data, deleted: json === null });
  });
  if (changes.length) applyRemote(changes);
  refresh();     // anything the merge reshaped gets stamped now
  persist();
  if (p.from !== 'backup') {
    const partners = { ...(meta().partners || {}) };
    partners[p.from] = { who: p.who || '', at: Date.now(), fileAt: p.at };
    setMeta({ receivedAt: Date.now(), partners });
  }
  return changes.length;
}
