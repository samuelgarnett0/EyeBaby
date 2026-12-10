// School & nursery: days and times, holidays, days off, and the "what do they need tomorrow?" checklist.
// Stored per child on baby.school, so it travels with family sharing and backups.
import { getState, subscribe, childList, setState } from './store.js';
import { scheduleReminder, cancelReminder } from './native.js';

export const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WD_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const SCHOOL_TIMES = { in: '08:45', out: '15:15' };   // a typical UK primary day
export const NURSERY_TIMES = { in: '08:00', out: '18:00' };

const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const atTime = (d, hhmm) => { const [h, m] = (hhmm || '00:00').split(':').map(Number); const x = new Date(d); x.setHours(h, m, 0, 0); return x.getTime(); };
export const fmtHm = (hhmm) => hhmm || '';

/** UK: reception starts in the September after a child turns 4 (born Sept → Aug make one school year). */
export function schoolStart(birth) {
  if (!birth) return null;
  const b = fromIso(birth);
  const year = b.getMonth() >= 8 ? b.getFullYear() + 5 : b.getFullYear() + 4;
  return new Date(year, 8, 1);
}
export const isSchoolAge = (birth, at = new Date()) => { const s = schoolStart(birth); return !!s && at >= s; };

export const SUGGESTIONS = [
  { label: 'Packed lunch', emoji: '🥪' }, { label: 'Uniform out', emoji: '👕' }, { label: 'Outfit picked', emoji: '👗' },
  { label: 'PE kit', emoji: '🎽' }, { label: 'Wellies', emoji: '🥾' }, { label: 'Book bag', emoji: '📚' },
  { label: 'Reading book', emoji: '📖' }, { label: 'Water bottle', emoji: '💧' }, { label: 'Coat', emoji: '🧥' },
  { label: 'Sun cream & hat', emoji: '🧴' }, { label: 'Spare clothes', emoji: '🩲' }, { label: 'Nappies & wipes', emoji: '🧷' },
  { label: 'Comforter', emoji: '🧸' }, { label: 'Milk / bottles', emoji: '🍼' }, { label: 'Snack', emoji: '🍎' },
  { label: 'Homework', emoji: '📝' }, { label: 'Dinner money', emoji: '💷' }, { label: 'Swimming kit', emoji: '🏊' },
  { label: 'Musical instrument', emoji: '🎻' }, { label: 'Signed letter', emoji: '✉️' },
];

const id = () => Math.random().toString(36).slice(2, 10);
const item = (label, emoji, days = []) => ({ id: id(), label, emoji, days });

/** A sensible starting point for this child: school hours on weekdays if they're school age, else nursery. */
export function defaultSchool(baby) {
  const school = isSchoolAge(baby.birth);
  const days = {};
  for (let d = 0; d < 7; d++) {
    const weekday = d >= 1 && d <= 5;
    days[d] = school ? { on: weekday, ...SCHOOL_TIMES } : { on: false, ...NURSERY_TIMES };
  }
  return {
    type: school ? 'school' : 'nursery',
    name: '',
    days,
    holidays: [],
    events: [],
    absences: [],
    checklist: school
      ? [item('Uniform out', '👕'), item('Packed lunch', '🥪'), item('Book bag', '📚'), item('Water bottle', '💧')]
      : [item('Spare clothes', '🩲'), item('Nappies & wipes', '🧷'), item('Comforter', '🧸')],
    remind: { night: true, nightAt: '19:30', morning: 'off', morningAt: '07:15' },
    checked: {},
  };
}

export const schoolOf = (baby) => baby?.school || null;

/** Everything about one date for this child. */
export function dayInfo(sc, date) {
  const d = typeof date === 'string' ? fromIso(date) : new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const key = iso(d);
  const wd = d.getDay();
  const slot = sc.days?.[wd] || { on: false };
  const holiday = (sc.holidays || []).find((h) => key >= h.start && key <= (h.end || h.start));
  const absence = (sc.absences || []).find((a) => a.date === key);
  const events = (sc.events || []).filter((e) => e.date === key);
  return { iso: key, date: d, wd, slot, holiday, absence, events, school: !!slot.on && !holiday };
}

/** The next day they're in (from `from`, including it when `include`). */
export function nextIn(sc, from = new Date(), include = true) {
  for (let i = include ? 0 : 1; i < 120; i++) {
    const info = dayInfo(sc, addDays(from, i));
    if (info.school && !info.absence) return info;
  }
  return null;
}

/** What to pack for a given day: everyday items + that weekday's (PE on Tuesdays…). */
export function itemsFor(sc, info) {
  return (sc.checklist || []).filter((x) => !x.days?.length || x.days.includes(info.wd));
}

/** The day the checklist is about right now: today until pick-up, then the next day in. */
export function prepDay(sc, now = Date.now()) {
  const today = dayInfo(sc, new Date(now));
  if (today.school && !today.absence && now < atTime(today.date, today.slot.out)) return today;
  return nextIn(sc, new Date(now), false);
}

/** Days off (with reasons) and attendance for the school year so far. */
export function yearStart(now = new Date()) { return new Date(now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1, 8, 1); }
export function attendance(sc, from = yearStart(), to = new Date()) {
  let expected = 0, missed = 0;
  for (let d = new Date(from); d <= to; d = addDays(d, 1)) {
    const info = dayInfo(sc, d);
    if (!info.school) continue;
    expected++;
    if (info.absence) missed += info.absence.half ? 0.5 : 1;
  }
  return { expected, missed, pct: expected ? Math.round(((expected - missed) / expected) * 1000) / 10 : null };
}

export const ABSENCE = [
  { value: 'sick', label: 'Sick', emoji: '🤒' },
  { value: 'appt', label: 'Appointment', emoji: '🩺' },
  { value: 'holiday', label: 'Family holiday', emoji: '✈️' },
  { value: 'other', label: 'Other', emoji: '📝' },
];

export const HOLIDAY_KINDS = [
  { value: 'Half term', emoji: '🍂' }, { value: 'Christmas holidays', emoji: '🎄' }, { value: 'Easter holidays', emoji: '🐣' },
  { value: 'Summer holidays', emoji: '☀️' }, { value: 'INSET day', emoji: '🏫' }, { value: 'Bank holiday', emoji: '🇬🇧' }, { value: 'Closed', emoji: '🔒' },
];

/** England & Wales bank holidays (gov.uk). */
export const BANK_HOLIDAYS = [
  ['2026-01-01', "New Year's Day"], ['2026-04-03', 'Good Friday'], ['2026-04-06', 'Easter Monday'], ['2026-05-04', 'Early May bank holiday'],
  ['2026-05-25', 'Spring bank holiday'], ['2026-08-31', 'Summer bank holiday'], ['2026-12-25', 'Christmas Day'], ['2026-12-28', 'Boxing Day (substitute)'],
  ['2027-01-01', "New Year's Day"], ['2027-03-26', 'Good Friday'], ['2027-03-29', 'Easter Monday'], ['2027-05-03', 'Early May bank holiday'],
  ['2027-05-31', 'Spring bank holiday'], ['2027-08-30', 'Summer bank holiday'], ['2027-12-27', 'Christmas Day (substitute)'], ['2027-12-28', 'Boxing Day (substitute)'],
];

/** Change this child's school settings (any child, active or not). */
export function updateSchool(childId, fn) {
  setState((s) => {
    const kidBaby = childId === s.baby.id ? s.baby : s.profiles[childId]?.baby;
    if (!kidBaby) return {};
    const cur = kidBaby.school || defaultSchool(kidBaby);
    const next = typeof fn === 'function' ? fn(cur) : { ...cur, ...fn };
    const baby = { ...kidBaby, school: next };
    if (childId === s.baby.id) return { baby };
    return { profiles: { ...s.profiles, [childId]: { ...s.profiles[childId], baby } } };
  });
}

/** Tick or untick a checklist item for a date (older days are tidied away). */
export function toggleChecked(childId, key, itemId) {
  updateSchool(childId, (sc) => {
    const cutoff = iso(addDays(new Date(), -7));
    const checked = Object.fromEntries(Object.entries(sc.checked || {}).filter(([k]) => k >= cutoff));
    const list = checked[key] || [];
    checked[key] = list.includes(itemId) ? list.filter((x) => x !== itemId) : [...list, itemId];
    return { ...sc, checked };
  });
}

// ---------- reminders ----------
const PLAN = 'everycoo:school-plan';
const list = (xs) => xs.map((x) => x.label).join(', ');

export function schoolPlan(s = getState(), now = Date.now()) {
  const out = {};
  if (!s.settings.features?.school) return out;
  childList(s).forEach((k) => {
    const sc = k.school;
    if (!sc) return;
    const who = k.name || 'baby';
    const where = sc.type === 'nursery' ? 'nursery' : 'school';
    for (let i = 0; i < 14; i++) {
      const info = dayInfo(sc, addDays(new Date(now), i));
      if (!info.school || info.absence) continue;
      const items = itemsFor(sc, info);
      const ev = info.events.map((e) => e.label).join(' · ');
      const bits = [items.length && `Pack: ${list(items)}`, ev].filter(Boolean).join(' · ');
      if (sc.remind?.night) {
        const at = atTime(addDays(info.date, -1), sc.remind.nightAt || '19:30');
        if (at > now) out[`school-${k.id}-${info.iso}-n`] = { at, title: `🎒 ${who} has ${where} tomorrow`, body: bits || `In by ${info.slot.in}, home at ${info.slot.out}.` };
      }
      if (sc.remind?.morning === 'notify') {
        const at = atTime(info.date, sc.remind.morningAt || '07:15');
        if (at > now) out[`school-${k.id}-${info.iso}-m`] = { at, title: `☀️ ${who}: ${where} today, in by ${info.slot.in}`, body: bits || 'Have a lovely day!' };
      }
    }
  });
  return out;
}

let timer = 0;
export function syncSchoolReminders() {
  let prev = {};
  try { prev = JSON.parse(localStorage.getItem(PLAN) || '{}'); } catch { /* fresh */ }
  const next = schoolPlan();
  const sig = (x) => `${x.at}|${x.title}|${x.body}`;
  Object.keys(prev).forEach((k) => { if (!next[k]) cancelReminder(k); });
  Object.entries(next).forEach(([k, x]) => { if (prev[k] !== sig(x)) scheduleReminder(k, x.at, x.title, x.body); });
  try { localStorage.setItem(PLAN, JSON.stringify(Object.fromEntries(Object.entries(next).map(([k, x]) => [k, sig(x)])))); } catch { /* full */ }
}

export function startSchoolReminders() {
  let last = '';
  const fp = (s) => `${!!s.settings.features?.school}|${childList(s).map((k) => JSON.stringify(k.school ? { ...k.school, checked: 0 } : null)).join()}|${new Date().toDateString()}`;
  const run = () => { clearTimeout(timer); timer = setTimeout(() => { const f = fp(getState()); if (f === last) return; last = f; syncSchoolReminders(); }, 1500); };
  subscribe(run);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = ''; run(); } });
  run();
}
