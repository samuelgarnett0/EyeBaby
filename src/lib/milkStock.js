// Milk stock: formula tubs and the pumped breast milk stash.
//
// Formula: each formula (brand + type) can track its tub. Powder is counted in grams: a bottle uses
// (ml / 30) × grams-per-scoop, which comes off the open tub. When it runs out the next spare tub is
// opened. Ready-to-feed is counted in ml. Opened tubs have a use-within (usually 4 weeks).
// Pumped milk: every pump session can go into the fridge or freezer. Breast milk bottles take from
// it, thawed milk first, then the oldest in the fridge, then the oldest in the freezer.
// Mixed bottles count as half formula, half breast milk.
// NHS: breast milk keeps up to 8 days in a fridge at 4°C or lower, about 6 months in a freezer,
// and milk thawed in the fridge should be used within 12 hours.
import { getState, setState, uid } from './store.js';
import { scheduleReminder, cancelReminder } from './native.js';
import { fmtVol, fmtDay, fmtTime, MIN, HOUR, DAY } from './format.js';

export const FORMULA_KINDS = [
  { value: 'first', label: 'First infant' },
  { value: 'hungry', label: 'Hungry baby' },
  { value: 'comfort', label: 'Comfort' },
  { value: 'ar', label: 'Anti-reflux' },
  { value: 'lf', label: 'Lactose-free' },
  { value: 'hypo', label: 'Prescribed / hypoallergenic' },
  { value: 'followon', label: 'Follow-on' },
  { value: 'growing', label: 'Growing-up' },
  { value: 'goat', label: "Goat's milk" },
  { value: 'other', label: 'Other' },
];
export const FORMULA_BRANDS = ['Aptamil', 'Cow & Gate', 'Kendamil', 'SMA', 'HiPP Organic', 'Little Steps', 'Mamia', 'Bonya', 'Nutramigen'];
export const kindLabel = (k) => FORMULA_KINDS.find((x) => x.value === k)?.label || '';
export const FORMULA_COLOURS = ['#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ef4444', '#14b8a6', '#ec4899', '#64748b'];
export const formulaColour = (f) => f?.color || FORMULA_COLOURS[0];
/** What the little pill says: the short name (or the full one if they chose that). */
export const pillName = (f) => (!f ? 'Formula' : f.showFull ? formulaName(f) : (f.short || '').trim() || f.name || kindLabel(f.kind) || 'Formula');
const MILK_PILL = { breast: ['Breast', '#f472b6'], mixed: ['Mixed', '#c084fc'], cow: ["Cows'", '#60a5fa'], lactosefree: ['Lact-free', '#38bdf8'], other: ['Other', '#94a3b8'] };
/** The pill for a bottle (a feed or a made-up bottle): { label, colour, full }. */
export function milkTag(x, s = getState()) {
  const fm = x.formulaId && (s.formulas || []).find((f) => f.id === x.formulaId);
  if (x.milk === 'formula' || !x.milk) return fm ? { label: pillName(fm), colour: formulaColour(fm), full: formulaName(fm) } : { label: x.formulaName ? x.formulaName.split(' ')[0] : 'Formula', colour: '#f59e0b', full: x.formulaName || 'Formula' };
  if (x.milk === 'mixed') return { label: fm ? `Mixed · ${pillName(fm)}` : 'Mixed', colour: fm ? formulaColour(fm) : MILK_PILL.mixed[1], full: fm ? `Breast milk and ${formulaName(fm)}` : 'Mixed' };
  const [label, colour] = MILK_PILL[x.milk] || ['Milk', '#94a3b8'];
  return { label, colour, full: label };
}

/** The milk the next bottle will be, as { milk, formula, label, colour } – the last one picked. */
export function nextMilk(s = getState()) {
  const milk = s.settings.lastMilk || 'formula';
  if (milk === 'formula') {
    const f = defaultFormula(s);
    return { milk, formula: f, label: pillName(f), colour: f ? formulaColour(f) : '#f59e0b' };
  }
  const [label, colour] = MILK_PILL[milk] || ['Milk', '#94a3b8'];
  const f = milk === 'mixed' ? defaultFormula(s) : null;
  return { milk, formula: f, label, colour };
}
export function setNextMilk(milk, formulaId) {
  setState((s) => ({ settings: { ...s.settings, lastMilk: milk, ...(formulaId !== undefined ? { lastFormula: formulaId } : {}) } }));
}

/** Put a formula on past bottles: range 'week' | 'month' | 'all'; only bottles that had formula in them.
 *  `from` limits it to bottles that had that formula (undefined = any other). Returns how many changed. */
export function applyFormulaToPast(f, range, from) {
  const since = range === 'week' ? Date.now() - 7 * DAY : range === 'month' ? Date.now() - 30 * DAY : 0;
  let n = 0;
  const name = formulaName(f);
  setState((s) => ({
    feeds: s.feeds.map((x) => {
      if (x.type !== 'bottle' || !formulaShare(x.milk, 1) || x.start < since || x.formulaId === f.id) return x;
      // bottles that had the old formula, plus any with no formula set yet
      if (from !== undefined && x.formulaId && x.formulaId !== from) return x;
      n++;
      return { ...x, formulaId: f.id, formulaName: name };
    }),
  }));
  return n;
}

export const formulaName = (f) => f ? [f.name, f.kind && f.kind !== 'other' ? kindLabel(f.kind) : ''].filter(Boolean).join(' ') || 'Formula' : 'Formula';

export const STASH_LIFE = { fridge: 8 * DAY, freezer: 182 * DAY, thawed: 12 * HOUR };
export const STASH_PLACES = [
  { value: 'fridge', label: 'Fridge', icon: '🧊' },
  { value: 'freezer', label: 'Freezer', icon: '❄️' },
  { value: 'fed', label: 'Fed straight away', icon: '🍼' },
  { value: 'none', label: "Don't add", icon: '–' },
];

export const newFormula = (p = {}) => ({
  id: uid(), name: '', short: '', showFull: false, color: FORMULA_COLOURS[(getState().formulas || []).length % FORMULA_COLOURS.length], kind: 'first', rtf: false, track: true,
  size: 800, left: 800, spare: 0, scoopG: 4.5, mlPerScoop: 30, openedAt: Date.now(), openDays: 28, lowDays: 4,
  use: [], added: Date.now(), ...p,
});

const formulas = (s = getState()) => (s.formulas || []).filter((f) => !f.deleted);
export const liveFormulas = formulas;
export const stash = (s = getState()) => s.stash || [];
const setFormula = (id, fn) => setState((s) => ({ formulas: (s.formulas || []).map((f) => (f.id === id ? fn(f) : f)) }));

/** The formula a new bottle uses: the last one picked, if still there. */
export function defaultFormula(s = getState()) {
  const list = formulas(s);
  return list.find((f) => f.id === s.settings.lastFormula) || list[0] || null;
}

/** Grams of powder (or ml of ready-to-feed) for a bottle of this many ml. */
export const powderFor = (f, ml) => (f.rtf ? ml : (ml / (+f.mlPerScoop || 30)) * (+f.scoopG || 4.5));
export const unitOf = (f) => (f.rtf ? 'ml' : 'g');
const packWord = (f) => (f.rtf ? 'carton' : 'tub');
export const fmtAmt = (f, n) => (f.rtf ? fmtVol(n) : n >= 1000 ? `${+(n / 1000).toFixed(2)} kg` : `${Math.round(n)} g`);

/** Formula share of a bottle: all of a formula bottle, half of a mixed one. */
export const formulaShare = (milk, ml) => (milk === 'formula' ? ml : milk === 'mixed' ? ml / 2 : 0);
export const breastShare = (milk, ml) => (milk === 'breast' ? ml : milk === 'mixed' ? ml / 2 : 0);

/** Take a bottle's worth from a formula's tub. Returns what was used, to give back on edit or delete. */
export function useFormula(id, ml, t = Date.now()) {
  const f = formulas().find((x) => x.id === id);
  if (!f || !f.track || !(ml > 0)) return null;
  const need = powderFor(f, ml);
  let { left, spare, openedAt } = f;
  let opened = false;
  left = +left || 0;
  if (left + 0.01 < need && spare > 0) { spare -= 1; left += +f.size || 0; openedAt = t; opened = true; }
  const used = Math.min(need, left);
  left = Math.max(0, left - need);
  const use = [...(f.use || []).filter((u) => u[0] > Date.now() - 14 * DAY), [t, Math.round(need * 10) / 10]];
  const prev = { left: f.left, spare: f.spare, openedAt: f.openedAt };
  setFormula(id, (x) => ({ ...x, left: Math.round(left * 10) / 10, spare, openedAt, use }));
  checkFormula(id);
  return { id, used: Math.round(used * 10) / 10, need: Math.round(need * 10) / 10, opened, short: need - used > 0.5, prev, t };
}

/** Give back what a feed or bottle took (when it is edited or deleted). */
export function refundFormula(took) {
  if (!took?.id) return;
  setFormula(took.id, (f) => {
    const use = (f.use || []).filter((u) => !(u[0] === took.t && Math.abs(u[1] - took.need) < 0.2));
    // if this took opened a tub and nothing else has happened since, put the old tub back
    if (took.opened && took.prev && f.openedAt === took.t) return { ...f, ...took.prev, use };
    return { ...f, left: Math.min(+f.size || Infinity, (+f.left || 0) + (took.used || 0)), use };
  });
  checkFormula(took.id);
}

export function openNewTub(id) {
  setFormula(id, (f) => ({ ...f, left: +f.size || 0, spare: Math.max(0, (f.spare || 0) - 1), openedAt: Date.now() }));
  checkFormula(id);
}
export function addSpare(id, n = 1) {
  setFormula(id, (f) => ({ ...f, spare: Math.max(0, (f.spare || 0) + n) }));
  checkFormula(id);
}

/** What's left, how long it lasts and what to warn about. */
export function formulaInfo(f, now = Date.now()) {
  if (!f?.track) return null;
  const size = +f.size || 0, left = +f.left || 0, spare = +f.spare || 0;
  const week = (f.use || []).filter((u) => u[0] > now - 7 * DAY);
  const first = week.length ? Math.min(...week.map((u) => u[0])) : now;
  const span = Math.max(1, (now - first) / DAY);
  const perDay = week.length >= 2 ? week.reduce((a, u) => a + u[1], 0) / span : null;
  const total = left + spare * size;
  const daysLeft = perDay ? total / perDay : null;
  const openDaysLeft = perDay ? left / perDay : null;
  const expiresAt = f.openedAt && f.openDays ? f.openedAt + f.openDays * DAY : null;
  const empty = total <= 0.5;
  const low = !empty && daysLeft != null && daysLeft <= (+f.lowDays || 0);
  const lowEta = perDay && daysLeft > (+f.lowDays || 0) ? now + (daysLeft - (+f.lowDays || 0)) * DAY : null;
  const bottlesLeft = Math.floor(left / powderFor(f, avgBottle()));
  return {
    size, left, spare, total, perDay, daysLeft, openDaysLeft, expiresAt, empty, low, lowEta, bottlesLeft,
    pct: size ? Math.min(1, left / size) : 0,
    tubEmpty: left <= 0.5,
    expired: !!expiresAt && left > 0.5 && now > expiresAt,
    expiringSoon: !!expiresAt && left > 0.5 && now > expiresAt - 3 * DAY && now <= expiresAt,
  };
}

/** Typical bottle size over the last week, for "about N bottles left". */
export function avgBottle(s = getState()) {
  const b = (s.feeds || []).filter((f) => f.type === 'bottle' && f.start > Date.now() - 7 * DAY && f.amount).slice(0, 30);
  return b.length ? b.reduce((a, f) => a + f.amount, 0) / b.length : (s.custom?.bottleAmounts?.[2] || 120);
}

export function checkFormula(id) {
  const s = getState();
  const f = formulas(s).find((x) => x.id === id);
  cancelReminder(`formula-low-${id}`); cancelReminder(`formula-exp-${id}`);
  if (!f || !f.track || !s.settings.stockReminders) return;
  const i = formulaInfo(f);
  const name = formulaName(f);
  if (i.lowEta) scheduleReminder(`formula-low-${id}`, i.lowEta, `${name} running low soon`, `About ${f.lowDays} days of formula left at the current rate. Time to buy more.`);
  if (i.expiresAt && i.expiresAt > Date.now() && i.left > 0) scheduleReminder(`formula-exp-${id}`, i.expiresAt, `Opened ${packWord(f)} of ${name}`, `It's been ${f.openDays} days since it was opened. Check the ${packWord(f)} and start a new one if it says so.`);
}

// ---------- pumped milk ----------
export const stashExpires = (x) => (x.where === 'thawed' ? (x.thawedAt || x.at) + STASH_LIFE.thawed : x.where === 'freezer' ? (x.frozenAt || x.at) + STASH_LIFE.freezer : x.at + STASH_LIFE.fridge);

export function stashTotals(s = getState(), now = Date.now()) {
  const out = { fridge: 0, freezer: 0, thawed: 0, total: 0, expiring: [], gone: [] };
  stash(s).forEach((x) => {
    out[x.where] = (out[x.where] || 0) + x.ml;
    out.total += x.ml;
    const e = stashExpires(x);
    if (e <= now) out.gone.push(x);
    else if (x.where !== 'freezer' && e - now < DAY) out.expiring.push(x);
  });
  // breast milk drunk per day this week, for "about N days' worth"
  const wk = (s.feeds || []).filter((f) => f.type === 'bottle' && f.start > now - 7 * DAY).reduce((a, f) => a + breastShare(f.milk, f.amount || 0), 0);
  out.perDay = wk ? wk / 7 : null;
  return out;
}

const setStash = (fn) => setState((s) => ({ stash: fn(s.stash || []) }));

export function addStash({ ml, at = Date.now(), where = 'fridge', note = '', from = null }) {
  if (!(ml > 0) || where === 'fed' || where === 'none') return null;
  const x = { id: uid(), ml: Math.round(ml), at, where, note, from, ...(where === 'freezer' ? { frozenAt: at } : {}) };
  setStash((l) => [...l, x].sort((a, b) => a.at - b.at));
  remindStash(x);
  return x.id;
}

export function updateStash(id, patch) {
  let nx = null;
  setStash((l) => l.map((x) => (x.id === id ? (nx = { ...x, ...patch }) : x)));
  if (nx) remindStash(nx);
}

export function dropStash(id) {
  cancelReminder(`stash-${id}`);
  setStash((l) => l.filter((x) => x.id !== id));
}

export function moveStash(id, where) {
  const now = Date.now();
  const x = stash().find((y) => y.id === id);
  if (!x) return;
  updateStash(id, where === 'freezer' ? { where, frozenAt: now } : where === 'thawed' ? { where, thawedAt: now } : { where });
}

/** Take breast milk for a bottle: thawed first, then the oldest fridge milk, then the oldest frozen. */
export function takeStash(ml) {
  if (!(ml > 0)) return null;
  const order = { thawed: 0, fridge: 1, freezer: 2 };
  const list = stash().slice().sort((a, b) => order[a.where] - order[b.where] || a.at - b.at);
  if (!list.length) return null;
  let need = ml;
  const took = [];
  list.forEach((x) => {
    if (need <= 0.5) return;
    const n = Math.min(x.ml, need);
    need -= n;
    took.push({ ...x, took: n });
  });
  setStash((l) => l.map((x) => { const t = took.find((y) => y.id === x.id); return t ? { ...x, ml: Math.round(x.ml - t.took) } : x; }).filter((x) => x.ml >= 5));
  took.forEach((t) => (t.ml - t.took < 5 ? cancelReminder(`stash-${t.id}`) : null));
  return { items: took, short: Math.max(0, Math.round(need)) };
}

/** Put back what a bottle took (edit or delete). */
export function refundStash(took) {
  if (!took?.items?.length) return;
  setStash((l) => {
    const out = l.slice();
    took.items.forEach((t) => {
      const i = out.findIndex((x) => x.id === t.id);
      if (i >= 0) out[i] = { ...out[i], ml: Math.round(out[i].ml + t.took) };
      else { const { took: n, ...rest } = t; out.push({ ...rest, ml: Math.round(n) }); }
    });
    return out.sort((a, b) => a.at - b.at);
  });
}

function remindStash(x) {
  cancelReminder(`stash-${x.id}`);
  if (x.where === 'freezer' || !getState().settings.stockReminders) return;
  const e = stashExpires(x);
  const at = x.where === 'thawed' ? e - 2 * HOUR : e - DAY;
  if (at > Date.now()) scheduleReminder(`stash-${x.id}`, at, '🍼 Use this milk first', `${fmtVol(x.ml)} of ${x.where === 'thawed' ? 'thawed milk' : `milk pumped ${fmtDay(x.at)} at ${fmtTime(x.at)}`} is good until ${fmtDay(e)} ${fmtTime(e)}.`);
}

// ---------- hooks for feeds ----------
/** After a bottle feed is saved: take its formula and breast milk from stock (unless it came from a made-up bottle). */
export function stockForBottle(feed, before = null, { formula = true } = {}) {
  if (before?.took) undoStock(before.took);
  if (feed.type !== 'bottle' || feed.fromMade) return null;
  const took = {};
  const fml = formulaShare(feed.milk, feed.amount || 0);
  // formula comes out of the tub when a bottle is made (a 20 ml feed doesn't mean a 20 ml bottle was made)
  if (formula && fml && feed.formulaId) took.formula = useFormula(feed.formulaId, fml, feed.start);
  const bm = breastShare(feed.milk, feed.amount || 0);
  if (bm && getState().settings.stashTrack !== false && stash().length) took.stash = takeStash(bm);
  return took.formula || took.stash ? took : null;
}

export function undoStock(took) {
  if (!took) return;
  if (took.formula) refundFormula(took.formula);
  if (took.stash) refundStash(took.stash);
}

/** After a pump session is saved: put it in the stash (or update the bag it made). */
export function stockForPump(feed, where, before = null) {
  const id = before?.stashId;
  if (id) {
    const x = stash().find((y) => y.id === id);
    if (x && x.ml === before.amount) updateStash(id, { ml: feed.amount, at: feed.start });
    return id;
  }
  return addStash({ ml: feed.amount, at: feed.start, where, from: feed.id || null });
}
