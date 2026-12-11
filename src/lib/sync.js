// Family sync: two (or more) phones share the same children, logs and medicines through Firebase.
//
// How it works
// - Each phone signs in anonymously (no accounts). A family is a hard-to-guess code, e.g. COO-7K2M-9QXD-4HTP;
//   knowing it is what lets a phone read and write that family's data (see firestore.rules).
// - Every entry (a feed, a nappy, a dose, a child's profile, a medicine…) is its own small record in
//   families/{code}/records. Phones send only what changed and newest-edit-wins per entry.
// - Firestore keeps an offline copy, so logging works without signal and catches up later.
// - Personal things stay on each phone: look & feel, your name, check-ins, home buttons, bottom bar.
import { getState, setState, subscribe, emptyChild, uid } from './store.js';
import { FIREBASE_CONFIG } from './firebaseConfig.js';
import { isStoreBuild } from './native.js';

const CHILD_ARRAYS = ['feeds', 'sleeps', 'nappies', 'sick', 'growth', 'doses', 'illnesses', 'readings', 'milestones', 'allergies', 'tv', 'play', 'books', 'reads', 'baths', 'checks', 'appts', 'vaccines', 'gut'];
const CHILD_SINGLES = ['baby', 'ladder', 'timers'];
const SHARED_ARRAYS = ['meds', 'occasions', 'presents', 'formulas', 'stash'];
const SHARED_SINGLES = ['custom'];

const LS = 'everycoo:sync';
export const DEVICE = (() => { let d = localStorage.getItem('everycoo:device'); if (!d) { d = uid(); localStorage.setItem('everycoo:device', d); } return d; })();

let fb = null;            // { db, fs } once loaded
let unsubRemote = null, unsubLocal = null, pushTimer = null;
let synced = new Map();   // docId -> json last seen on the server (or pushed)
let applying = false;
const status = { state: 'off', code: null, last: null, error: null, pending: 0 };
const statusListeners = new Set();
const emitStatus = (patch) => { Object.assign(status, patch); statusListeners.forEach((l) => l({ ...status })); };

export const syncAvailable = () => !isStoreBuild && (!!(FIREBASE_CONFIG && FIREBASE_CONFIG.projectId) || useEmulator());
const useEmulator = () => localStorage.getItem('everycoo:emu') === '1';
export const getSyncStatus = () => ({ ...status });
export function onSyncStatus(fn) { statusListeners.add(fn); fn({ ...status }); return () => statusListeners.delete(fn); }
const saved = () => { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch { return null; } };

// ---------- family codes ----------
const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O/1/I
export function newFamilyCode() {
  const r = crypto.getRandomValues(new Uint8Array(12));
  const s = [...r].map((b) => ALPHA[b % ALPHA.length]).join('');
  return `COO-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}
export function normaliseCode(c) {
  const s = String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^COO/, '');
  return s.length === 12 ? `COO-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}` : null;
}

// ---------- local state <-> records ----------
const docId = (coll, child, rid) => `${coll}~${child || '_'}~${String(rid).replace(/[\/~]/g, '_')}`;
const stable = (v) => JSON.stringify(v ?? null);

/** Every syncable entry in the local state, keyed by record id. */
export function flatten(s) {
  const out = new Map();
  const put = (coll, child, rid, data) => out.set(docId(coll, child, rid), { coll, child, rid, json: stable(data), data });
  const kids = [[s.baby.id, s], ...Object.entries(s.profiles || {})];
  kids.forEach(([cid, src]) => {
    CHILD_ARRAYS.forEach((k) => (src[k] || []).forEach((x) => x?.id && put(k, cid, x.id, x)));
    put('baby', cid, 'one', src.baby);
    put('ladder', cid, 'one', src.ladder ?? null);
    // only share the bits of timers that make sense on another phone
    const t = src.timers || {};
    put('timers', cid, 'one', { breast: t.breast || null, sleep: t.sleep || null, pump: t.pump || null, bottles: t.bottles || [], tv: t.tv || null });
  });
  SHARED_ARRAYS.forEach((k) => (s[k] || []).forEach((x) => x?.id && put(k, null, x.id, x)));
  const c = s.custom || {};
  put('custom', null, 'one', { symptoms: c.symptoms, milkColours: c.milkColours, bottleAmounts: c.bottleAmounts, ...(c.madeAmounts ? { madeAmounts: c.madeAmounts } : {}), customFoods: c.customFoods, foods: c.foods, weaning: c.weaning });
  return out;
}

/** Apply records from the server to the local state in one go. */
export function applyRemote(changes) {
  if (!changes.length) return;
  applying = true;
  try {
    setState((s0) => {
      const s = { ...s0, profiles: { ...s0.profiles } };
      const container = (cid) => {
        if (cid === s.baby.id) return s;
        if (!s.profiles[cid]) s.profiles[cid] = { ...emptyChild({ id: cid }), quick: s.quick };
        else s.profiles[cid] = { ...s.profiles[cid] };
        return s.profiles[cid];
      };
      const removedKids = [];
      changes.forEach(({ coll, child, rid, data, deleted }) => {
        if (CHILD_ARRAYS.includes(coll) || SHARED_ARRAYS.includes(coll)) {
          const box = child ? container(child) : s;
          const list = (box[coll] || []).filter((x) => x.id !== rid);
          box[coll] = deleted ? list : [...list, data];
          const key = ['nappies', 'growth', 'readings', 'doses', 'reads', 'play', 'baths', 'checks', 'appts', 'vaccines'].includes(coll) ? 't' : ['books', 'presents', 'occasions'].includes(coll) ? 'added' : 'start';
          if (coll === 'stash') box[coll].sort((a, b) => a.at - b.at);
          else if (coll !== 'meds' && coll !== 'formulas') box[coll].sort((a, b) => (b[key] || 0) - (a[key] || 0));
        } else if (coll === 'baby') {
          if (deleted) removedKids.push(child);
          else { const box = container(child); box.baby = { ...data, id: child }; }
        } else if (coll === 'ladder' && child) container(child).ladder = deleted ? null : data;
        else if (coll === 'timers' && child) { const box = container(child); box.timers = { ...(box.timers || {}), ...(deleted ? {} : data) }; }
        else if (coll === 'custom' && !deleted) s.custom = { ...s.custom, ...Object.fromEntries(Object.entries(data || {}).filter(([, v]) => v !== undefined && v !== null)) };
      });
      removedKids.forEach((cid) => {
        if (cid !== s.baby.id) delete s.profiles[cid];
      });
      const ids = [s.baby.id, ...Object.keys(s.profiles)];
      s.childOrder = [...(s.childOrder || []).filter((x) => ids.includes(x)), ...ids.filter((x) => !(s.childOrder || []).includes(x))];
      return s;
    });
  } finally { applying = false; }
}

// ---------- firebase ----------
export async function loadFirebase() {
  if (fb) return fb;
  // The Play Store build has no Firebase in it at all (Data safety: no data collected)
  if (import.meta.env.MODE === 'store') throw new Error('Live sync is not part of the Play Store version');
  else return startFirebase();
}
async function startFirebase() {
  const [{ initializeApp }, auth, fs] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
  const emu = useEmulator();
  const app = initializeApp(emu ? { apiKey: 'demo', projectId: 'demo-everycoo', authDomain: 'localhost' } : FIREBASE_CONFIG, 'everycoo');
  const a = auth.getAuth(app);
  if (emu) auth.connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true });
  let db;
  try {
    db = fs.initializeFirestore(app, { localCache: emu ? fs.memoryLocalCache() : fs.persistentLocalCache({ tabManager: fs.persistentSingleTabManager() }), experimentalAutoDetectLongPolling: true });
  } catch { db = fs.getFirestore(app); }
  if (emu) fs.connectFirestoreEmulator(db, '127.0.0.1', 8085);
  if (!a.currentUser) await auth.signInAnonymously(a);
  fb = { db, fs, uid: a.currentUser.uid };
  return fb;
}

function schedulePush(code) {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => push(code), 700);
}

async function push(code) {
  const { db, fs } = fb;
  const local = flatten(getState());
  const ops = [];
  local.forEach((r, id) => { if (synced.get(id) !== r.json) ops.push({ id, r }); });
  synced.forEach((json, id) => { if (json !== null && !local.has(id)) ops.push({ id, del: true }); });
  if (!ops.length) return;
  emitStatus({ state: 'syncing', pending: ops.length });
  const col = fs.collection(db, 'families', code, 'records');
  try {
    for (let i = 0; i < ops.length; i += 400) {
      const batch = fs.writeBatch(db);
      ops.slice(i, i + 400).forEach(({ id, r, del }) => {
        const [coll, child, rid] = del ? id.split('~') : [r.coll, r.child, r.rid];
        batch.set(fs.doc(col, id), { coll, child: child === '_' ? null : child, rid, j: del ? null : r.json, deleted: !!del, updatedAt: Date.now(), by: DEVICE });
        synced.set(id, del ? null : r.json);
      });
      // resolves when the server has it; offline it stays queued in Firestore's cache
      batch.commit().then(() => emitStatus({ state: 'synced', last: Date.now(), pending: 0, error: null })).catch((e) => emitStatus({ state: 'error', error: e.message }));
    }
    if (!navigator.onLine) emitStatus({ state: 'offline' });
  } catch (e) { emitStatus({ state: 'error', error: e.message }); }
}

/**
 * Start syncing with a family. mode: 'create' (new family from this phone's data), 'merge' (join and add
 * this phone's data), 'fresh' (join and replace this phone's children with the family's).
 */
export async function startSync(code, mode = 'resume') {
  stopSync(false);
  emitStatus({ state: 'connecting', code, error: null });
  try {
    await loadFirebase();
  } catch (e) { emitStatus({ state: 'error', error: e.message }); throw e; }
  const { db, fs } = fb;
  const famRef = fs.doc(db, 'families', code);
  if (mode === 'create') await fs.setDoc(famRef, { createdAt: Date.now(), v: 1 });
  else if (mode !== 'resume') {
    const snap = await fs.getDoc(famRef);
    if (!snap.exists()) { emitStatus({ state: 'off', code: null }); throw new Error("That code doesn't match a family. Check it and try again."); }
  }
  const prev = saved();
  synced = new Map(mode === 'resume' && prev?.synced ? prev.synced : []);
  localStorage.setItem(LS, JSON.stringify({ code, synced: [] }));
  let first = true;
  let fresh = mode === 'fresh';
  unsubRemote = fs.onSnapshot(fs.collection(db, 'families', code, 'records'), { includeMetadataChanges: false }, (snap) => {
    const changes = [];
    snap.docChanges().forEach((ch) => {
      const d = ch.doc.data();
      if (ch.type === 'removed') return;
      const json = d.deleted ? null : d.j;
      if (synced.get(ch.doc.id) === json) return; // our own echo, or nothing new
      synced.set(ch.doc.id, json);
      let data = null;
      try { data = json ? JSON.parse(json) : null; } catch { return; }
      changes.push({ coll: d.coll, child: d.child, rid: d.rid, data, deleted: d.deleted });
    });
    if (fresh && first) {
      // "Start from the family's data": drop this phone's children before taking the family's
      const remoteKids = changes.filter((c) => c.coll === 'baby' && !c.deleted).map((c) => c.child);
      if (remoteKids.length) {
        applying = true;
        setState((s) => {
          const keep = { ...emptyChild({ id: remoteKids[0] }), quick: s.quick };
          return { ...keep, profiles: {}, childOrder: [], meds: [], formulas: [], stash: [] };
        });
        applying = false;
      }
      fresh = false;
    }
    applyRemote(changes);
    if (first) {
      first = false;
      // after the first download, send anything this phone has that the family doesn't
      schedulePush(code);
    }
    saveSynced(code);
    emitStatus({ state: snap.metadata.fromCache && !navigator.onLine ? 'offline' : 'synced', last: Date.now(), code });
  }, (e) => emitStatus({ state: 'error', error: e.message }));
  unsubLocal = subscribe(() => { if (!applying) schedulePush(code); });
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
}

const onOnline = () => status.code && emitStatus({ state: 'synced' });
const onOffline = () => status.code && emitStatus({ state: 'offline' });

let saveTimer2;
function saveSynced(code) {
  clearTimeout(saveTimer2);
  saveTimer2 = setTimeout(() => { try { localStorage.setItem(LS, JSON.stringify({ code, synced: [...synced] })); } catch { /* storage full – it'll resend */ } }, 1500);
}

export function stopSync(forget = true) {
  unsubRemote?.(); unsubLocal?.(); clearTimeout(pushTimer);
  unsubRemote = unsubLocal = null;
  window.removeEventListener('online', onOnline);
  window.removeEventListener('offline', onOffline);
  if (forget) { localStorage.removeItem(LS); synced = new Map(); emitStatus({ state: 'off', code: null, last: null }); }
}

/** Call once at start-up: picks up the family this phone was already in. */
export function resumeSync() {
  const s = saved();
  if (s?.code && syncAvailable()) startSync(s.code, 'resume').catch(() => {});
}
