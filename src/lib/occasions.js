// Birthdays, Christmas, Easter and your own events: when they next happen, and reminders for them.
import { getState, childList } from './store.js';
import { DAY } from './format.js';
import { scheduleReminder, cancelReminder } from './native.js';

/** Easter Sunday (Gregorian, "anonymous" algorithm). Returns a local Date at midday. */
export function easterSunday(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day, 12);
}
const nthSunday = (y, month, n) => { const d = new Date(y, month, 1, 12); d.setDate(1 + ((7 - d.getDay()) % 7) + (n - 1) * 7); return d; };

export const PRESETS = {
  christmas: { name: 'Christmas', emoji: '🎄', on: (y) => new Date(y, 11, 25, 12) },
  easter: { name: 'Easter', emoji: '🐣', on: easterSunday },
  mothers: { name: 'Mother\'s Day', emoji: '💐', on: (y) => new Date(easterSunday(y).getTime() - 21 * DAY) }, // UK Mothering Sunday
  fathers: { name: 'Father\'s Day', emoji: '👔', on: (y) => nthSunday(y, 5, 3) },
  valentines: { name: 'Valentine\'s Day', emoji: '💝', on: (y) => new Date(y, 1, 14, 12) },
};

const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
function fromMd(md, y) {
  const [m, d] = md.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12);
  if (dt.getMonth() !== m - 1) return new Date(y, m - 1, 28, 12); // 29 Feb in a non-leap year
  return dt;
}

/** Every occasion: children's birthdays, Christmas, Easter, plus the ones you've added. */
export function allOccasions(s = getState()) {
  const out = [];
  childList(s).forEach((c) => {
    if (!c.birth) return;
    out.push({ key: `bday:${c.id}`, kind: 'birthday', childId: c.id, name: `${c.name || 'Baby'}'s birthday`, who: c.name || 'Baby', emoji: '🎂', md: c.birth.slice(5), year: +c.birth.slice(0, 4), builtin: true });
  });
  out.push({ key: 'christmas', kind: 'christmas', ...PRESETS.christmas, builtin: true });
  out.push({ key: 'easter', kind: 'easter', ...PRESETS.easter, builtin: true });
  (s.occasions || []).forEach((o) => out.push({ ...o, key: `occ:${o.id}`, ...(PRESETS[o.kind] && !o.emoji ? { emoji: PRESETS[o.kind].emoji } : {}), on: PRESETS[o.kind]?.on }));
  return out;
}

/** Date (midday) of the occasion in a given year, or null if it doesn't happen then. */
export function dateIn(o, y) {
  if (o.on) return o.on(y);
  if (o.md) return fromMd(o.md, y);
  if (o.date) { const d = new Date(o.date + 'T12:00:00'); return d.getFullYear() === y ? d : null; }
  return null;
}

/** Next time it happens (today counts), as { date, year, days, turns }. */
export function nextOf(o, now = Date.now()) {
  const today = startOfDay(now);
  const y0 = new Date(now).getFullYear();
  for (const y of [y0, y0 + 1]) {
    const d = dateIn(o, y);
    if (d && startOfDay(d) >= today) {
      const days = Math.round((startOfDay(d) - today) / DAY);
      return { date: d, year: y, days, turns: o.year && (o.kind === 'birthday') ? y - o.year : null };
    }
  }
  if (o.date) { const d = new Date(o.date + 'T12:00:00'); return { date: d, year: d.getFullYear(), days: Math.round((startOfDay(d) - today) / DAY), past: true }; }
  return null;
}

export function upcoming(s = getState(), now = Date.now()) {
  return allOccasions(s).map((o) => ({ o, n: nextOf(o, now) })).filter((x) => x.n && !x.n.past).sort((a, b) => a.n.days - b.n.days);
}

export const whenText = (days) => (days === 0 ? 'today 🎉' : days === 1 ? 'tomorrow' : days < 14 ? `in ${days} days` : days < 60 ? `in ${Math.round(days / 7)} weeks` : `in ${Math.round(days / 30.4)} months`);
export const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10 < 4 ? n % 10 : 0] || 'th'}`;

export const presentsFor = (s, key, year) => (s.presents || []).filter((p) => p.occ === key && p.year === year);

// ---------- reminders ----------
const LS = 'everycoo:occReminders';
export function scheduleOccasionReminders(s = getState()) {
  const old = JSON.parse(localStorage.getItem(LS) || '[]');
  old.forEach((k) => cancelReminder(k));
  const keys = [];
  if (s.settings.features?.occasions) {
    const hour = s.settings.occasionHour ?? 9;
    upcoming(s).forEach(({ o, n }) => {
      if (n.days > 60) return;
      const toGet = presentsFor(s, o.key, n.year).filter((p) => p.dir === 'give' && (p.status || 'idea') === 'idea').length;
      (s.settings.occasionRemind || [7, 1, 0]).forEach((before) => {
        const at = new Date(n.date); at.setHours(hour, 0, 0, 0); at.setDate(at.getDate() - before);
        if (at.getTime() <= Date.now()) return;
        const key = `occ-${o.key}-${n.year}-${before}`;
        const title = before === 0 ? `${o.emoji} ${o.kind === 'birthday' && n.turns ? `${o.who} is ${n.turns} today!` : `It's ${o.name} today!`}` : `${o.emoji} ${o.name} ${before === 1 ? 'tomorrow' : `in ${before} days`}`;
        const body = before === 0 ? 'Have a lovely day 💛' : toGet ? `${toGet} present idea${toGet > 1 ? 's' : ''} still to buy.` : 'Tap to see your present list.';
        scheduleReminder(key, at.getTime(), title, body);
        keys.push(key);
      });
    });
  }
  localStorage.setItem(LS, JSON.stringify(keys));
}
