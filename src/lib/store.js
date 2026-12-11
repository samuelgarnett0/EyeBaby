// Central app state with localStorage persistence and a tiny subscribe API.
import { useEffect, useState } from 'preact/hooks';

const KEY = 'eyebaby:v1';
/** This phone's id (the same one sync uses). */
export const DEVICE_ID = (() => { try { let d = localStorage.getItem('everycoo:device'); if (!d) { d = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('everycoo:device', d); } return d; } catch { return 'local'; } })();

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const DEFAULT_SYMPTOMS = [
  'Fever', 'Cough', 'Runny nose', 'Congestion', 'Vomiting', 'Diarrhoea',
  'Rash', 'Ear pulling', 'Teething', 'Poor feeding', 'Sleepy / lethargic',
  'Irritable', 'Wheezing', 'Sore throat', 'Red eyes', 'Constipation',
];

export const DEFAULT_MILK_COLOURS = [
  { id: 'white', label: 'White', hex: '#f6f4ee', note: 'Typical mature milk' },
  { id: 'creamy', label: 'Creamy', hex: '#f3e6c4', note: 'Rich, higher-fat hindmilk' },
  { id: 'yellow', label: 'Yellow / golden', hex: '#f2c94c', note: 'Common for colostrum or with high-fat milk' },
  { id: 'bluish', label: 'Thin / bluish', hex: '#cfe3f4', note: 'Watery foremilk at the start of a feed' },
  { id: 'green', label: 'Green-tinged', hex: '#bfe3a8', note: 'Often diet related (greens, supplements)' },
  { id: 'orange', label: 'Orange / peach', hex: '#f7b98b', note: 'Often diet related (carrots, squash)' },
  { id: 'pink', label: 'Pink / red-tinged', hex: '#f4a3b4', note: 'Can be blood (e.g. cracked nipple). Mention it to your midwife/GP if it persists' },
  { id: 'brown', label: 'Brown / rusty', hex: '#b98a62', note: '"Rusty pipe" milk early on; get advice if it persists' },
];

export const DEFAULT_MEDS = [
  {
    id: 'med-paracetamol', name: 'Infant Paracetamol', ingredient: 'paracetamol',
    dose: '', unit: 'ml', minGapH: 4, max24: 4, color: '#8b5cf6',
    notes: 'Template – check the dose for your baby’s age/weight on the label or with your pharmacist.',
  },
  {
    id: 'med-ibuprofen', name: 'Infant Ibuprofen', ingredient: 'ibuprofen',
    dose: '', unit: 'ml', minGapH: 6, max24: 3, color: '#f97316',
    notes: 'Template – check the dose for your baby’s age/weight on the label or with your pharmacist.',
  },
];

export const CHILD_EMOJI = ['👶', '🧒', '👧', '👦', '🐣', '🐻', '🐰', '🦊', '🐼', '🐥'];
// The avatar picker, grouped. Skin tones and hair styles use the phone's own emoji, so they look like the rest.
const TONES = ['', '🏻', '🏼', '🏽', '🏾', '🏿'];
export const AVATAR_GROUPS = [
  { label: 'Babies', items: TONES.map((t) => `👶${t}`).concat(['👼']) },
  { label: 'Girls', items: TONES.map((t) => `👧${t}`) },
  { label: 'Boys', items: TONES.map((t) => `👦${t}`) },
  { label: 'Children', items: TONES.map((t) => `🧒${t}`) },
  { label: 'Hair', items: ['👱', '👱🏽', '🧑‍🦰', '🧑🏽‍🦰', '🧑‍🦱', '🧑🏾‍🦱', '🧑🏿‍🦱', '👱‍♀️', '👩‍🦰', '👩‍🦱', '👩🏾‍🦱', '👨‍🦰', '👨‍🦱', '👨🏾‍🦱', '🧑‍🦲'] },
  { label: 'Faces', items: ['😊', '😄', '🥰', '😍', '😴', '😜', '🤗', '😇', '🥳', '😎', '🤭', '😋', '🙂', '🤠', '🥸'] },
  { label: 'Animals', items: ['🐣', '🐥', '🐻', '🐰', '🦊', '🐼', '🐨', '🐶', '🐱', '🦁', '🐯', '🐸', '🐵', '🐧', '🐷', '🐮', '🦄', '🐳', '🐙', '🦖', '🐝', '🐞', '🦋', '🦔'] },
  { label: 'Fun', items: ['⭐', '🌈', '🌙', '☀️', '🌸', '🌻', '🍓', '🎈', '🚀', '👑', '🦕', '🧸'] },
];
export const CHILD_COLORS = ['#8be9fd', '#f9a8d4', '#fcd34d', '#86efac', '#c4b5fd', '#fdba74'];

// Keys that belong to a single child. Everything else (settings, custom lists,
// medicine cabinet) is shared between children.
export const CHILD_KEYS = ['baby', 'feeds', 'sleeps', 'nappies', 'sick', 'growth', 'doses', 'illnesses', 'readings', 'milestones', 'allergies', 'ladder', 'quick', 'timers', 'tv', 'play', 'books', 'reads', 'baths', 'checks', 'appts', 'moments', 'vaccines', 'gut'];

export const emptyChild = (baby = {}) => ({
  baby: { id: uid(), name: '', birth: '', sex: '', emoji: '👶', color: CHILD_COLORS[0], ...baby },
  feeds: [], sleeps: [], nappies: [], sick: [], growth: [], doses: [], illnesses: [], readings: [], milestones: [], allergies: [], ladder: null,
  tv: [], play: [], books: [], reads: [], baths: [], checks: [], appts: [], moments: [], vaccines: [], gut: [],
  quick: quickDefaultFor(baby.birth),
  timers: { breast: null, sleep: null, pump: null, bottles: [] },
});

// Until someone customises it, Quick log shows every free action (Pro extras are added when switched on).
// Ways of feeding that are hidden drop out automatically.
export const QUICK_DEFAULT = ['breast', 'bottle', 'madebottle', 'pump', 'solids', 'nappy', 'wet', 'dirty', 'sleep', 'nap', 'meds', 'temp', 'sick', 'growth', 'milestone', 'word', 'sign', 'ladder', 'appt', 'sounds', 'swap'];
export function quickDefaultFor(birth) {
  const months = birth ? (Date.now() - new Date(birth + 'T12:00:00').getTime()) / (30.4375 * 864e5) : null;
  // older babies: solids and words come first; little ones: milk first (same buttons either way)
  if (months != null && months >= 12) return ['solids', 'bottle', 'nappy', 'sleep', 'nap', 'meds', 'temp', 'word', 'sign', 'milestone', 'breast', 'madebottle', 'pump', 'wet', 'dirty', 'sick', 'growth', 'ladder', 'appt', 'sounds', 'swap'];
  return QUICK_DEFAULT.slice();
}

export const defaultState = () => ({
  version: 2,
  onboarded: false,
  baby: { id: uid(), name: '', birth: '', sex: '', emoji: '👶', color: CHILD_COLORS[0] },
  profiles: {},   // inactive children: id -> per-child data
  childOrder: [],
  quick: QUICK_DEFAULT.slice(),
  parentChecks: [],  // wellbeing check-ins for the parent (shared, not per child)
  settings: {
    units: 'ml', temp: 'C', clock: '24', theme: 'system', glow: 'coo',
    glowIntensity: 1, glass: 'high', nightStart: 19, nightEnd: 7,
    haptics: true, medReminders: true, stockReminders: true, growthReminderDays: 30, hunger: true, feedReminders: false, motion: 'smooth', cards: 'raised',
    parentName: '', wellbeing: true, bgAnim: true, bgTilt: true, dock: ['feed', 'sleep', 'health'],
    bottleLifeMin: 120, bottleFridgeH: 24, pumpTo: 'fridge', lastFormula: null,
    features: { tv: false, play: false, books: false, baths: false, occasions: false }, tvGoalMin: null,
    occasionRemind: [14, 7, 1, 0], occasionHour: 9, eastereggs: true,
  },
  custom: {
    symptoms: DEFAULT_SYMPTOMS.slice(),
    milkColours: DEFAULT_MILK_COLOURS.slice(),
    bottleAmounts: [60, 90, 120, 150, 180],
    pooColours: [],
    customFoods: [],   // user-added foods (with web-fetched cartoon icons)
    weaning: {},       // user edits to the NHS feeding guide, by row id
    foods: ['Banana', 'Avocado', 'Sweet potato', 'Porridge', 'Carrot', 'Apple'],
  },
  feeds: [],      // breast | bottle | solids | pump
  sleeps: [],     // nap | night
  nappies: [],    // wet | dirty | mixed | dry
  sick: [],       // vomit / spit-up
  growth: [],     // { t, weight kg, length cm, head cm }
  meds: DEFAULT_MEDS.map((m) => ({ ...m })),
  doses: [],
  illnesses: [],
  readings: [],
  milestones: [],
  allergies: [],
  ladder: null,
  tv: [],         // screen-time sessions { start, end }
  play: [],       // play sessions { start, minutes, kinds[] }
  books: [],      // the child's library { title, author, emoji, color, fav }
  reads: [],      // times a book was read { bookId, t }
  baths: [],      // { t, hair, bubbles, note }
  gut: [],        // constipation / diarrhoea episodes { kind, start, end, note }
  checks: [],     // symptom-helper results { t, cat, urgency, conds, answers }
  moments: [],    // key moments { date, title, mediaId, type, w, h, milestoneId } – files live in IndexedDB
  appts: [],      // appointments { t, kind, title, with, place, notes, remind[], done, outcome }
  storybooks: [], // shared: your own books { title, pages: [mediaId], ages } – page pictures live in IndexedDB
  narrations: {}, // shared: { [storyId]: { by, pages: { [index]: mediaId }, at } }
  occasions: [],  // shared: other people's birthdays & custom events { name, kind, date MM-DD or ISO, year, emoji }
  formulas: [],   // shared: formula brands/types and their tubs (lib/milkStock.js)
  stash: [],      // shared: pumped milk in the fridge/freezer { ml, at, where }
  presents: [],   // shared: { occ, year, dir: give|got, title, who, childId, status, price, thanked, egg }
  timers: { breast: null, sleep: null, pump: null, bottles: [], tv: null },
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    return normalise(JSON.parse(raw));
  } catch (e) {
    console.warn('Failed to load state', e);
    return defaultState();
  }
}

function normalise(parsed) {
  const base = defaultState();
  const st = {
    ...base,
    ...parsed,
    baby: { ...base.baby, ...parsed.baby },
    settings: { ...base.settings, ...parsed.settings },
    custom: { ...base.custom, ...parsed.custom },
    timers: { ...base.timers, ...parsed.timers },
    profiles: parsed.profiles || {},
    quick: Array.isArray(parsed.quick) ? parsed.quick : base.quick,
  };
  if (!st.baby.id) st.baby.id = uid();
  // Before v1.4 the theme defaulted to dark: move everyone to "System" unless they picked one since.
  if (!st.settings.themeChosen) st.settings.theme = 'system';
  // v0.36: Coo (the logo's colours) replaces Aurora as the default glow
  // Raised cards and Smooth animations became the defaults (the other styles are Pro)
  // v0.38.1: Growing, Everyday and Family life became groups in 0.32, but a group hidden as a page before then
  // had no switch left to show it again. Show them once; they can be hidden again from Customise categories.
  if (!st.settings.groupsUnhidden) { st.settings.hiddenPages = (st.settings.hiddenPages || []).filter((id) => !['growing', 'activities', 'family'].includes(id)); st.settings.groupsUnhidden = true; }
  if (!st.settings.lookDefaults2) { if (!st.settings.cards) st.settings.cards = 'raised'; if (st.settings.motion === 'bouncy') st.settings.motion = 'smooth'; st.settings.lookDefaults2 = true; }
  if (!st.settings.cooGlow) { if (st.settings.glow === 'aurora') st.settings.glow = 'coo'; st.settings.cooGlow = true; }
  // v1.5: home buttons are per child – give older profiles a copy of the shared set.
  Object.values(st.profiles).forEach((p) => { if (!Array.isArray(p.quick)) p.quick = p.baby?.birth ? quickDefaultFor(p.baby.birth) : st.quick.slice(); });
  // v1.5: capitalised default medicine names
  st.meds = (st.meds || []).map((m) => (/^infant (paracetamol|ibuprofen)$/.test(m.name) ? { ...m, name: m.name.replace(/ (\w)/, (x, c) => ` ${c.toUpperCase()}`) } : m));
  st.parentChecks = Array.isArray(st.parentChecks) ? st.parentChecks : [];
  // v1.10: every dose remembers its medicine's name, so history survives a deleted medicine
  const nameOf = Object.fromEntries((st.meds || []).map((m) => [m.id, m.name]));
  const stamp = (doses) => (Array.isArray(doses) ? doses.map((d) => (d.medName || !nameOf[d.medId] ? d : { ...d, medName: nameOf[d.medId] })) : doses);
  st.doses = stamp(st.doses);
  Object.values(st.profiles).forEach((p) => { p.doses = stamp(p.doses); });
  // v1.9: "Made bottle" button next to Bottle for children who already have one
  if (!st.settings.madeBottleAdded) {
    const addMade = (q) => (Array.isArray(q) && q.includes('bottle') && !q.includes('madebottle') ? [...q.slice(0, q.indexOf('bottle') + 1), 'madebottle', ...q.slice(q.indexOf('bottle') + 1)] : q);
    st.quick = addMade(st.quick);
    Object.values(st.profiles).forEach((p) => { p.quick = addMade(p.quick); });
    st.settings.madeBottleAdded = true;
  }
  // v1 entries could be saved without ids – give every record one.
  st.settings.features = { ...base.settings.features, ...(st.settings.features || {}) };
  for (const k of ['occasions', 'presents', 'storybooks']) if (!Array.isArray(st[k])) st[k] = [];
  if (!st.narrations || typeof st.narrations !== 'object') st.narrations = {};
  // v0.21: paracetamol and ibuprofen take the colours people know them by, unless a look was chosen
  if (!st.settings.medHues && Array.isArray(st.meds)) {
    const pastel = ['#7dd3fc', '#f9a8d4', '#fcd34d', '#86efac', '#c4b5fd', '#fda4af', '#5eead4', '#fdba74'];
    st.meds = st.meds.map((m) => {
      if (m.icon || (m.color && !pastel.includes(m.color))) return m;
      const t = `${m.name} ${m.ingredient || ''}`;
      const c = /calpol|paracetamol/i.test(t) ? '#8b5cf6' : /nurofen|ibuprofen/i.test(t) ? '#f97316' : null;
      return c ? { ...m, color: c } : m;
    });
    st.settings.medHues = true;
  }
  for (const k of ['tv', 'play', 'books', 'reads', 'baths', 'checks', 'appts', 'moments', 'gut']) {
    if (!Array.isArray(st[k])) st[k] = [];
    Object.values(st.profiles).forEach((p) => { if (!Array.isArray(p[k])) p[k] = []; });
  }
  for (const k of ['feeds', 'sleeps', 'nappies', 'sick', 'growth', 'doses', 'illnesses', 'readings', 'milestones', 'allergies', 'meds']) {
    st[k] = (st[k] || []).map((x) => (x.id ? x : { ...x, id: uid() }));
  }
  if (!st.childOrder?.length) st.childOrder = [st.baby.id, ...Object.keys(st.profiles)];
  return st;
}

let state = load();
const listeners = new Set();
let saveTimer = null;

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn(e); }
  }, 120);
}

export const getState = () => state;

export function setState(updater) {
  const next = typeof updater === 'function' ? updater(state) : updater;
  state = { ...state, ...next };
  persist();
  listeners.forEach((l) => l(state));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useStore(selector = (s) => s) {
  const [, force] = useState(0);
  useEffect(() => subscribe(() => force((n) => n + 1)), []);
  return selector(state);
}

// ---------- collection helpers ----------
const sortDesc = (arr, k) => arr.slice().sort((a, b) => b[k] - a[k]);

export function upsert(coll, item, sortKey = 'start') {
  setState((s) => {
    const list = s[coll];
    const i = item.id ? list.findIndex((x) => x.id === item.id) : -1;
    // new records remember which phone (and parent) logged them, so a near-duplicate can say who
    const next = i >= 0 ? list.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [...list, { by: DEVICE_ID, byName: (s.settings?.parentName || '').trim() || undefined, ...item, id: item.id || uid() }];
    return { [coll]: sortKey ? sortDesc(next, sortKey) : next };
  });
}

export function remove(coll, id) {
  setState((s) => ({ [coll]: s[coll].filter((x) => x.id !== id) }));
}

export function updateSettings(patch) {
  setState((s) => ({ settings: { ...s.settings, ...patch } }));
}

export function updateCustom(patch) {
  setState((s) => ({ custom: { ...s.custom, ...patch } }));
}

export function setTimer(name, value) {
  setState((s) => ({ timers: { ...s.timers, [name]: value } }));
}

export function exportJSON() {
  return JSON.stringify(state, null, 2);
}

/** Read a backup file into a full state without applying it (for "merge into this phone"). */
export function parseBackup(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.feeds)) {
    throw new Error('This file does not look like an EveryCoo (or EyeBaby) backup.');
  }
  return normalise(parsed);
}

export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.feeds)) {
    throw new Error('This file does not look like an EveryCoo (or EyeBaby) backup.');
  }
  state = normalise(parsed);
  persist();
  listeners.forEach((l) => l(state));
}

export function resetAll() {
  state = defaultState();
  persist();
  listeners.forEach((l) => l(state));
}

// Every child's doses – medicine bottles are shared, so stock maths needs all of them.
export function allDoses(s = state) {
  return [...s.doses, ...Object.values(s.profiles).flatMap((p) => p.doses || [])];
}

// ---------- children ----------
export function childList(s = state) {
  const all = { [s.baby.id]: s.baby };
  Object.entries(s.profiles).forEach(([id, p]) => { all[id] = p.baby; });
  const order = s.childOrder.filter((id) => all[id]);
  Object.keys(all).forEach((id) => { if (!order.includes(id)) order.push(id); });
  return order.map((id) => all[id]);
}

export function switchChild(id) {
  if (id === state.baby.id || !state.profiles[id]) return;
  setState((s) => {
    const stash = Object.fromEntries(CHILD_KEYS.map((k) => [k, s[k]]));
    const target = s.profiles[id];
    const profiles = { ...s.profiles, [s.baby.id]: stash };
    delete profiles[id];
    return { ...emptyChild(), ...target, profiles };
  });
}

export function addChild(baby) {
  const child = emptyChild({ color: CHILD_COLORS[childList().length % CHILD_COLORS.length], ...baby });
  setState((s) => ({ profiles: { ...s.profiles, [child.baby.id]: child }, childOrder: [...s.childOrder, child.baby.id] }));
  switchChild(child.baby.id);
  return child.baby.id;
}

export function updateChild(id, patch) {
  setState((s) => {
    if (id === s.baby.id) return { baby: { ...s.baby, ...patch } };
    const p = s.profiles[id];
    return { profiles: { ...s.profiles, [id]: { ...p, baby: { ...p.baby, ...patch } } } };
  });
}

export function removeChild(id) {
  const kids = childList();
  if (kids.length < 2) return;
  if (id === state.baby.id) switchChild(kids.find((k) => k.id !== id).id);
  setState((s) => {
    const profiles = { ...s.profiles };
    delete profiles[id];
    return { profiles, childOrder: s.childOrder.filter((x) => x !== id) };
  });
}

// Demo data so the averages & predictions have something to chew on.
export function loadDemoData() {
  const now = Date.now();
  const H = 3600e3, M = 60e3, D = 24 * H;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const nappies = [];
  const pooCols = ['mustard', 'mustard', 'yellow', 'green', 'brown'];
  const feeds = [], sleeps = [], doses = [], readings = [], illnesses = [], milestones = [];
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  for (let d = 7; d >= 0; d--) {
    const base = dayStart.getTime() - d * D;
    // feeds approx every 3h with jitter
    for (const hr of [0.5, 3.5, 6.8, 9.6, 12.4, 15.2, 18.1, 21.2]) {
      const t = base + hr * H + rnd(-25, 25) * M;
      if (t > now) continue;
      const night = hr < 7 || hr > 19;
      if (Math.random() < 0.55) {
        feeds.push({ id: uid(), type: 'bottle', start: t, milk: Math.random() < 0.6 ? 'formula' : 'breast', amount: Math.round(rnd(night ? 80 : 100, night ? 120 : 160) / 5) * 5, night });
      } else {
        const l = Math.round(rnd(6, 14)) * 60, r = Math.round(rnd(5, 12)) * 60;
        feeds.push({ id: uid(), type: 'breast', start: t, end: t + (l + r) * 1000, durL: l, durR: r, night, colour: 'creamy' });
      }
    }
    for (const hr of [7.2, 13.5, 22.5]) {
      const t = base + hr * H + rnd(-20, 20) * M;
      if (t > now) continue;
      const l = Math.round(rnd(40, 90)), r = Math.round(rnd(35, 85));
      feeds.push({ id: uid(), type: 'pump', start: t, end: t + 18 * M, amountL: l, amountR: r, amount: l + r, colour: hr < 8 ? 'creamy' : 'white' });
    }
    for (const hr of [1.5, 5.5, 8.2, 11.1, 14, 17, 19.2, 22.6]) {
      const t = base + hr * H + rnd(-30, 30) * M;
      if (t > now) continue;
      const dirty = Math.random() < 0.38;
      nappies.push({
        id: uid(), t, kind: dirty ? (Math.random() < 0.6 ? 'mixed' : 'dirty') : 'wet',
        wet: dirty && Math.random() < 0.4 ? null : ['light', 'medium', 'heavy'][Math.floor(rnd(0, 3))],
        colour: dirty ? pooCols[Math.floor(rnd(0, pooCols.length))] : null,
        consistency: dirty ? ['seedy', 'soft', 'runny', 'soft'][Math.floor(rnd(0, 4))] : null,
        amount: dirty ? ['small', 'medium', 'large'][Math.floor(rnd(0, 3))] : null,
        bypass: dirty && Math.random() < 0.08,
      });
    }
    // sleep: night 19:30 -> 06:45, naps
    const nightS = base + 19.4 * H + rnd(-20, 25) * M;
    const nightE = base + D + 6.7 * H + rnd(-25, 25) * M;
    if (nightS < now) sleeps.push({ id: uid(), kind: 'night', start: nightS, end: nightE < now ? nightE : null });
    for (const [h, len] of [[9.0, 70], [12.6, 95], [16.3, 40]]) {
      const s = base + h * H + rnd(-20, 20) * M;
      const e = s + rnd(len * 0.75, len * 1.2) * M;
      if (e < now) sleeps.push({ id: uid(), kind: 'nap', start: s, end: e });
    }
  }
  // keep only one open sleep
  const open = sleeps.filter((s) => !s.end);
  open.slice(1).forEach((s) => (s.end = s.start + 40 * M));
  // solids: lunch & tea with learned-ish portions
  const meals = [
    [['sweet-potato', 3], ['broccoli', 2]], [['waffle', 2], ['banana', 1]], [['porridge', 4], ['blueberries', 2]],
    [['pasta', 3], ['cheddar-cheese', 2]], [['avocado', 2], ['toast-fingers', 2]], [['chicken', 2], ['carrot', 3], ['rice', 2]],
  ];
  for (let d = 6; d >= 0; d--) {
    const base = dayStart.getTime() - d * D;
    [[8.0, 0], [12.3, 1], [17.0, 2]].forEach(([hr, k]) => {
      const t = base + hr * H + rnd(-20, 20) * M;
      if (t > now) return;
      const m = meals[(d * 3 + k) % meals.length];
      feeds.push({ id: uid(), type: 'solids', start: t, items: m.map(([food, q]) => ({ food, qty: Math.max(1, q + Math.round(rnd(-1, 1))) })), reaction: Math.random() < 0.7 ? 'loved' : 'ok' });
    });
  }
  const sick = [
    { id: uid(), t: now - 2.6 * D, amount: 'mouthful', colour: 'milky', note: 'After a big bottle', projectile: false },
    { id: uid(), t: now - 1.2 * D, amount: 'dribble', colour: 'curdled', note: '', projectile: false },
  ];
  const growth = [];
  const ages = [0, 14, 42, 70, 100, 130, 160, 195];
  ages.forEach((a, i) => {
    const t = now - (200 - a) * D;
    growth.push({ id: uid(), t, weight: +(3.4 + a * 0.024 - (a > 100 ? (a - 100) * 0.006 : 0) + rnd(-0.1, 0.1)).toFixed(2), length: +(50 + a * 0.085 - (a > 100 ? (a - 100) * 0.02 : 0)).toFixed(1), head: +(34.5 + a * 0.032 - (a > 100 ? (a - 100) * 0.012 : 0)).toFixed(1) });
  });
  const ill = { id: uid(), name: 'Winter cold', start: now - 3 * D, end: null, notes: 'Started after nursery' };
  illnesses.push(ill);
  [[3, 37.9, 2, ['Runny nose', 'Congestion']], [2.5, 38.4, 3, ['Fever', 'Runny nose', 'Irritable']], [2, 38.1, 3, ['Fever', 'Cough']], [1, 37.6, 2, ['Cough']], [0.2, 37.2, 1, ['Cough']]]
    .forEach(([da, temp, sev, sym]) => readings.push({ id: uid(), illnessId: ill.id, t: now - da * D, temp, severity: sev, symptoms: sym, note: '' }));
  doses.push({ id: uid(), medId: 'med-paracetamol', t: now - 2.5 * D, dose: '2.5', unit: 'ml' });
  doses.push({ id: uid(), medId: 'med-paracetamol', t: now - 2.3 * D, dose: '2.5', unit: 'ml' });
  doses.push({ id: uid(), medId: 'med-paracetamol', t: now - 1.5 * H, dose: '2.5', unit: 'ml' });
  const birth = new Date(now - 200 * D);
  const dAt = (days) => new Date(birth.getTime() + days * D).toISOString().slice(0, 10);
  milestones.push(
    { id: uid(), cat: 'social', title: 'First smile', date: dAt(42), note: 'At daddy pulling faces' },
    { id: uid(), cat: 'social', title: 'First laugh', date: dAt(110), note: '' },
    { id: uid(), cat: 'motor', title: 'Rolled over', date: dAt(130), note: 'Tummy to back' },
    { id: uid(), cat: 'motor', title: 'Sitting unassisted', date: dAt(185), note: '' },
    { id: uid(), cat: 'words', title: 'First word', word: 'Dada', date: dAt(195), note: 'Said it twice!' },
    { id: uid(), cat: 'teeth', title: 'First tooth', date: dAt(170), note: 'Bottom front' },
  );
  setState((s) => ({
    onboarded: true,
    baby: { ...s.baby, sex: s.baby.sex || 'girl', name: s.baby.name || 'Luna', birth: s.baby.birth || birth.toISOString().slice(0, 10) },
    feeds: sortDesc(feeds, 'start'), sleeps: sortDesc(sleeps, 'start'), nappies: sortDesc(nappies, 't'),
    sick: sortDesc(sick, 't'), growth: sortDesc(growth, 't'),
    doses: sortDesc(doses, 't'), readings: sortDesc(readings, 't'),
    illnesses, milestones,
    meds: s.meds.map((m) => (m.id === 'med-paracetamol' ? { ...m, dose: m.dose || '2.5', stock: { track: true, size: 100, remaining: 12.5, lowAt: 5, lowBy: 'doses', openedAt: now - 20 * D, expiryDays: 0, ...(m.stock?.track ? m.stock : {}) } } : m)),
  }));
}
