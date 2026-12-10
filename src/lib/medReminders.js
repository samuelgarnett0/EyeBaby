// Medicine reminders, planned from the doses this phone knows about – including ones a partner logged
// on their phone (live sharing or a swap file). Whenever doses or medicines change, from any source,
// the plan is worked out again: reminders that are no longer true are cancelled (and taken off the
// notification shade if already shown), new ones are set. Only differences touch the OS.
import { getState, subscribe, childList } from './store.js';
import { requiredStatus, medChildren } from './meds.js';
import { medStatus } from './stats.js';
import { scheduleReminder, cancelReminder, clearDelivered } from './native.js';
import { fmtTime, fmtDur, HOUR, MIN, DAY } from './format.js';

const KEY = 'everycoo:med-plan';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };

const dosesOf = (s, id) => (id === s.baby.id ? s.doses : s.profiles[id]?.doses || []);

/** Everything that should be pending right now: key -> { at, title, body }. */
export function medPlan(s = getState(), now = Date.now()) {
  const out = {};
  if (!s.settings.medReminders) return out;
  const kids = childList(s);
  const ids = kids.map((k) => k.id);
  const name = (id) => kids.find((k) => k.id === id)?.name || 'baby';
  s.meds.filter((m) => !m.deleted && !m.stopped).forEach((med) => {
    const own = medChildren(med).filter((id) => ids.includes(id));
    const forKids = own.length ? own : ids;
    if (med.kind === 'required' && med.schedule?.length) {
      // scheduled: one reminder per upcoming time that hasn't been given yet (by anyone), next 2 days
      const slots = [];
      for (let d = 0; d < 3; d++) {
        const day = new Date(now + d * DAY); day.setHours(0, 0, 0, 0);
        med.schedule.forEach((hm) => { const [h, mm] = hm.split(':').map(Number); slots.push({ t: day.getTime() + h * HOUR + mm * MIN, hm }); });
      }
      slots.sort((a, b) => a.t - b.t);
      const pending = slots.filter((x) => x.t > now - 30 * MIN && x.t < now + 2 * DAY && x.t >= (med.since || 0)).map((x) => {
        const need = forKids.filter((id) => !dosesOf(s, id).some((d) => d.medId === med.id && d.t >= x.t - 2 * HOUR && d.t <= x.t + 6 * HOUR && d.t <= now + 10 * MIN));
        return { ...x, need };
      }).filter((x) => x.need.length);
      pending.filter((x) => x.t > now).slice(0, 4).forEach((x, i) => {
        const who = x.need.map(name).join(' & ');
        out[`slot-${med.id}-${i}`] = { at: x.t, title: `${med.name} due for ${who}`, body: `Required dose for ${who} at ${x.hm}. Check it hasn't already been given, then log it.` };
      });
      const first = pending[0];
      if (first && first.t + 30 * MIN > now) {
        const who = first.need.map(name).join(' & ');
        out[`slot-${med.id}-late`] = { at: first.t + 30 * MIN, title: `⚠️ ${med.name} still not logged`, body: `${who}'s ${first.hm} dose was due 30 minutes ago. If someone else gave it, it will clear once their phone has synced.` };
      }
      return;
    }
    forKids.forEach((cid) => {
      const key = `med-${cid}-${med.id}`;
      const doses = dosesOf(s, cid);
      const who = name(cid);
      if (med.kind === 'required') {
        const r = requiredStatus(med, doses, now);
        const due = r?.dueAt;
        if (!due || r.state === 'start') return;
        if (due > now) out[key] = { at: due, title: `${med.name} due for ${who}`, body: `Required dose due at ${fmtTime(due)}. Check nobody else has given it yet, then log it in EveryCoo.` };
        if (due + 30 * MIN > now) out[`${key}-late`] = { at: due + 30 * MIN, title: `⚠️ ${med.name} still not logged`, body: `${who}'s required dose was due 30 minutes ago. If someone else gave it, it will clear once their phone has synced.` };
        return;
      }
      // as needed: a gentle "can be given again", only after a recent dose
      const st = medStatus(med, s.meds, doses, now);
      if (st.last && st.nextAllowed && st.nextAllowed > now && now - st.last.t < DAY) {
        out[key] = { at: st.nextAllowed, title: `${med.name} can be given again`, body: `If ${who} needs it, the next dose is now allowed (${fmtDur((med.minGapH || 0) * HOUR)} since the last). No need if they're comfortable.` };
      }
    });
  });
  return out;
}

let timer = 0;
/** Bring the phone's pending reminders in line with the plan. */
export function syncMedReminders() {
  const s = getState();
  const prev = load();
  const next = medPlan(s);
  const sig = (x) => `${x.at}|${x.title}|${x.body}`;
  const gone = [];
  if (!prev) {
    // first run with the planner: clear the old repeating daily reminders and anything keyed the old way
    s.meds.forEach((m) => { for (let i = 0; i < 8; i++) cancelReminder(`sched-${m.id}-${i}`); childList(s).forEach((k) => { cancelReminder(`med-${k.id}-${m.id}`); cancelReminder(`med-${k.id}-${m.id}-late`); }); });
  }
  Object.keys(prev || {}).forEach((k) => { if (!next[k]) { cancelReminder(k); gone.push(k); } });
  Object.entries(next).forEach(([k, x]) => { if (!prev || prev[k] !== sig(x)) scheduleReminder(k, x.at, x.title, x.body); });
  clearDelivered(gone.filter((k) => k.endsWith('-late')));
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(next).map(([k, x]) => [k, sig(x)])))); } catch { /* full */ }
  return next;
}

/** Start watching: any change to doses or medicines (from this phone or a partner's) replans. */
export function startMedReminders() {
  const fp = (s) => `${s.settings.medReminders}|${s.meds.length}|${s.meds.map((m) => `${m.id}${m.stopped ? 's' : ''}${m.deleted ? 'd' : ''}${m.kind}${(m.schedule || []).join()}${m.minGapH}`).join()}|${[s.doses, ...Object.values(s.profiles || {}).map((p) => p.doses || [])].map((d) => `${d.length}:${d[0]?.t || 0}:${d[0]?.id || ''}`).join()}`;
  let last = '';
  const run = () => { clearTimeout(timer); timer = setTimeout(() => { const s = getState(); const f = fp(s); if (f === last) return; last = f; syncMedReminders(); }, 1200); };
  subscribe(run);
  // on opening the app: always replan (time has moved on, and a missed alarm may have just fired)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = ''; run(); } });
  run();
}
