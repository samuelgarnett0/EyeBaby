// Central app state with localStorage persistence and a tiny subscribe API.
import { useEffect, useState } from 'preact/hooks';

const KEY = 'eyebaby:v1';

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
    id: 'med-paracetamol', name: 'Infant paracetamol', ingredient: 'paracetamol',
    dose: '', unit: 'ml', minGapH: 4, max24: 4, color: '#7dd3fc',
    notes: 'Template – check the dose for your baby’s age/weight on the label or with your pharmacist.',
  },
  {
    id: 'med-ibuprofen', name: 'Infant ibuprofen', ingredient: 'ibuprofen',
    dose: '', unit: 'ml', minGapH: 6, max24: 3, color: '#f9a8d4',
    notes: 'Template – check the dose for your baby’s age/weight on the label or with your pharmacist.',
  },
];

export const defaultState = () => ({
  version: 1,
  onboarded: false,
  baby: { name: '', birth: '' },
  settings: {
    units: 'ml', temp: 'C', clock: '24', theme: 'dark', glow: 'aurora',
    glowIntensity: 1, glass: 'high', nightStart: 19, nightEnd: 7,
    haptics: true, medReminders: true, feedReminders: false, motion: 'bouncy',
  },
  custom: {
    symptoms: DEFAULT_SYMPTOMS.slice(),
    milkColours: DEFAULT_MILK_COLOURS.slice(),
    bottleAmounts: [60, 90, 120, 150, 180],
    foods: ['Banana', 'Avocado', 'Sweet potato', 'Porridge', 'Carrot', 'Apple'],
  },
  feeds: [],      // breast | bottle | solids | pump
  sleeps: [],     // nap | night
  meds: DEFAULT_MEDS.map((m) => ({ ...m })),
  doses: [],
  illnesses: [],
  readings: [],
  milestones: [],
  timers: { breast: null, sleep: null, pump: null },
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      baby: { ...base.baby, ...parsed.baby },
      settings: { ...base.settings, ...parsed.settings },
      custom: { ...base.custom, ...parsed.custom },
      timers: { ...base.timers, ...parsed.timers },
    };
  } catch (e) {
    console.warn('Failed to load state', e);
    return defaultState();
  }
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
    const i = list.findIndex((x) => x.id === item.id);
    const next = i >= 0 ? list.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [...list, { id: uid(), ...item }];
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

export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.feeds)) {
    throw new Error('This file does not look like an EyeBaby backup.');
  }
  const base = defaultState();
  state = {
    ...base, ...parsed,
    settings: { ...base.settings, ...parsed.settings },
    custom: { ...base.custom, ...parsed.custom },
    timers: { ...base.timers, ...parsed.timers },
  };
  persist();
  listeners.forEach((l) => l(state));
}

export function resetAll() {
  state = defaultState();
  persist();
  listeners.forEach((l) => l(state));
}

// Demo data so the averages & predictions have something to chew on.
export function loadDemoData() {
  const now = Date.now();
  const H = 3600e3, M = 60e3, D = 24 * H;
  const rnd = (a, b) => a + Math.random() * (b - a);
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
    baby: { name: s.baby.name || 'Luna', birth: s.baby.birth || birth.toISOString().slice(0, 10) },
    feeds: sortDesc(feeds, 'start'), sleeps: sortDesc(sleeps, 'start'),
    doses: sortDesc(doses, 't'), readings: sortDesc(readings, 't'),
    illnesses, milestones,
  }));
}
