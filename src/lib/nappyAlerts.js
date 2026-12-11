// "Since last wee / poo" and the too-long alerts, plus constipation / diarrhoea episodes.
// Alert limits are per child; left unset they follow the child's age. Phone reminders are planned
// like medicine reminders: worked out again whenever nappies change, only differences touch the OS.
import { getState, setState, subscribe, childList, uid } from './store.js';
import { scheduleReminder, cancelReminder } from './native.js';
import { ageMonths, fmtDur, HOUR, DAY } from './format.js';

export const isWee = (n) => n.kind === 'wet' || (n.kind === 'mixed' && n.wet !== null);
export const isPoo = (n) => n.kind === 'dirty' || n.kind === 'mixed';

const childOf = (s, id) => (id === s.baby.id ? { baby: s.baby, nappies: s.nappies, gut: s.gut || [] } : { baby: s.profiles[id]?.baby, nappies: s.profiles[id]?.nappies || [], gut: s.profiles[id]?.gut || [] });

/** Age-based starting points. Wee: 6h for babies, 8h from 1 year. Poo: a day under 6 weeks, else 3 days. */
export function defaultLimits(birth) {
  const m = ageMonths(birth);
  return { weeH: m != null && m >= 12 ? 8 : 6, pooH: m != null && m < 1.4 ? 24 : 72 };
}

export function alertCfg(s = getState(), id = s.baby.id) {
  const c = (s.settings.nappyAlerts || {})[id] || {};
  const d = defaultLimits(childOf(s, id).baby?.birth);
  return {
    wee: c.wee !== false, poo: c.poo !== false,
    weeH: c.weeH || d.weeH, pooH: c.pooH || d.pooH,
    weeAuto: !c.weeH, pooAuto: !c.pooH,
    notify: c.notify !== false, night: c.night !== false,
    d,
  };
}

export function setAlertCfg(id, patch) {
  setState((st) => {
    const all = { ...(st.settings.nappyAlerts || {}) };
    all[id] = { ...(all[id] || {}), ...patch };
    return { settings: { ...st.settings, nappyAlerts: all } };
  });
}

/** Latest wee and poo and how they stand against the limits. state: ok | soon | over. */
export function sinceLast(nappies, cfg, now = Date.now()) {
  const sorted = nappies.slice().sort((a, b) => b.t - a.t);
  const one = (pick, on, h) => {
    const last = sorted.find(pick);
    if (!last) return { last: null, state: 'none', on };
    const gap = now - last.t;
    const lim = h * HOUR;
    return { last, gap, lim, on, dueAt: last.t + lim, state: !on ? 'ok' : gap >= lim ? 'over' : gap >= lim * 0.75 ? 'soon' : 'ok' };
  };
  return { wee: one(isWee, cfg.wee, cfg.weeH), poo: one(isPoo, cfg.poo, cfg.pooH) };
}

export const limitText = (h) => (h >= 24 && h % 24 === 0 ? `${h / 24} day${h === 24 ? '' : 's'}` : `${h}h`);

// ---------- constipation / diarrhoea episodes ----------
export const GUT = {
  constipation: { label: 'Constipated', icon: '🪨', colour: '#b45309', nhs: 'https://www.nhs.uk/conditions/constipation/' },
  diarrhoea: { label: 'Diarrhoea', icon: '💦', colour: '#0ea5e9', nhs: 'https://www.nhs.uk/conditions/diarrhoea-and-vomiting/' },
};

export const activeGut = (gut = []) => gut.find((g) => !g.end && !g.deleted) || null;

export function startGut(kind, start = Date.now()) {
  setState((st) => {
    const now = Date.now();
    const gut = (st.gut || []).map((g) => (!g.end && !g.deleted ? { ...g, end: now, updated: now } : g));
    return { gut: [{ id: uid(), kind, start, end: null, note: '', added: now }, ...gut].sort((a, b) => b.start - a.start) };
  });
}

export function endGut(end = Date.now()) {
  setState((st) => ({ gut: (st.gut || []).map((g) => (!g.end && !g.deleted ? { ...g, end: Math.max(end, g.start), updated: Date.now() } : g)) }));
}

export function saveGut(item) {
  setState((st) => ({ gut: (st.gut || []).map((g) => (g.id === item.id ? { ...item, updated: Date.now() } : g)).sort((a, b) => b.start - a.start) }));
}

export function deleteGut(id) {
  setState((st) => ({ gut: (st.gut || []).filter((g) => g.id !== id) }));
}

// ---------- phone reminders ----------
const KEY = 'everycoo:nappy-plan';
const quiet = (t) => { const h = new Date(t).getHours(); return h >= 22 || h < 7; };
const morning = (t) => { const d = new Date(t); if (d.getHours() >= 22) d.setDate(d.getDate() + 1); d.setHours(7, 0, 0, 0); return d.getTime(); };

export function nappyPlan(s = getState(), now = Date.now()) {
  const out = {};
  childList(s).forEach((k) => {
    const c = childOf(s, k.id);
    if (!c.nappies.length) return;
    const cfg = alertCfg(s, k.id);
    if (!cfg.notify) return;
    const st = sinceLast(c.nappies, cfg, now);
    const name = k.name || 'baby';
    const gut = activeGut(c.gut);
    const add = (key, x, title, body) => {
      if (!x.on || !x.last) return;
      let at = x.dueAt;
      if (cfg.night && quiet(at)) at = morning(at);
      if (at <= now || at - x.last.t > 14 * DAY) return;
      out[`${key}-${k.id}`] = { at, title, body };
    };
    add('nappy-wee', st.wee, `💧 No wet nappy for ${name} in ${limitText(cfg.weeH)}`,
      `${gut?.kind === 'diarrhoea' ? 'With diarrhoea, watch closely for dehydration. ' : ''}Offer a feed or drink. If ${name} is drowsy, has a dry mouth or a sunken soft spot, get medical advice. Log a change in EveryCoo to clear this.`);
    if (gut?.kind !== 'constipation') add('nappy-poo', st.poo, `💩 No poo for ${name} in ${limitText(cfg.pooH)}`,
      `This can be normal, especially for breastfed babies. If ${name} is straining, uncomfortable or poo is hard, you can mark constipation in EveryCoo.`);
  });
  return out;
}

let timer = 0;
export function syncNappyAlerts() {
  let prev = null;
  try { prev = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* none */ }
  const next = nappyPlan();
  const sig = (x) => `${x.at}|${x.title}`;
  Object.keys(prev || {}).forEach((k) => { if (!next[k]) cancelReminder(k); });
  Object.entries(next).forEach(([k, x]) => { if (!prev || prev[k] !== sig(x)) scheduleReminder(k, x.at, x.title, x.body); });
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(next).map(([k, x]) => [k, sig(x)])))); } catch { /* full */ }
  return next;
}

export function startNappyAlerts() {
  const fp = (s) => JSON.stringify([s.settings.nappyAlerts || {}, childList(s).map((k) => { const c = childOf(s, k.id); return [k.id, k.name, k.birth, c.nappies.length, c.nappies[0]?.t, c.nappies[0]?.kind, activeGut(c.gut)?.kind]; })]);
  let last = '';
  const run = () => { clearTimeout(timer); timer = setTimeout(() => { const s = getState(); const f = fp(s); if (f === last) return; last = f; syncNappyAlerts(); }, 1500); };
  subscribe(run);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = ''; run(); } });
  run();
}

export const fmtGap = (ms) => (ms >= 2 * DAY ? `${Math.floor(ms / DAY)}d ${Math.floor((ms % DAY) / HOUR)}h` : fmtDur(ms));
