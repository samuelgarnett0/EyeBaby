// Medicine helpers: who a medicine is for, pills vs liquids, and "required" dose timing.
import { DAY, HOUR, MIN } from './format.js';

/** Children a medicine is for. Empty array = everyone. Handles the old single `forChild`. */
export function medChildren(m) {
  if (Array.isArray(m.forChildren)) return m.forChildren;
  return m.forChild ? [m.forChild] : [];
}

export const isForChild = (m, childId, allIds) => {
  const list = medChildren(m).filter((id) => !allIds || allIds.includes(id));
  return !list.length || list.includes(childId);
};

export const PILL_UNITS = ['tablet', 'capsule', 'chewable', 'sachet', 'tab'];
export const isPill = (m) => m?.form === 'pill' || (!m?.form && PILL_UNITS.includes(m?.unit));

/** "2 tablets", "2.5 ml" */
export function fmtDoseAmt(m, n) {
  const v = n == null || n === '' ? '' : String(n);
  if (!isPill(m)) return `${v} ${m.unit || ''}`.trim();
  const unit = m.unit === 'tab' ? 'tablet' : m.unit || 'tablet';
  const num = parseFloat(v);
  const half = num === 0.5 ? '½' : v;
  return `${half} ${unit}${num > 1 ? 's' : ''}`.trim();
}

export const packWord = (m) => (isPill(m) ? 'pack' : 'bottle');
export const unitPlural = (m) => (isPill(m) ? `${m.unit === 'tab' ? 'tablet' : m.unit || 'tablet'}s` : m.unit);

/** Scheduled slot timestamps for the day containing `at`. */
function slotsFor(med, at) {
  const d = new Date(at); d.setHours(0, 0, 0, 0);
  return (med.schedule || []).map((hm) => { const [h, mm] = hm.split(':').map(Number); return d.getTime() + h * HOUR + mm * MIN; }).sort((a, b) => a - b);
}

/**
 * For a required medicine: is a dose due or overdue for this child right now?
 * - With scheduled times: each time today must have a dose given from 2 h before it (or since the previous slot).
 * - Without: due again `minGapH` after the last dose (e.g. once a day = 24 h).
 * Returns { state: 'start' | 'ok' | 'soon' | 'due' | 'overdue', dueAt, nextAt, last }
 * 'start' = an unscheduled required medicine with no doses logged yet (we don't know when it's due).
 */
export function requiredStatus(med, doses, now = Date.now()) {
  if (med.kind !== 'required') return null;
  const mine = doses.filter((d) => d.medId === med.id && d.t <= now + 10 * MIN).sort((a, b) => b.t - a.t);
  const GRACE = 30 * MIN, EARLY = 2 * HOUR;
  if (med.schedule?.length) {
    const slots = [...slotsFor(med, now - DAY), ...slotsFor(med, now)];
    let missed = null;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (slot > now + 15 * MIN) break;
      if (slot < now - DAY || slot < (med.since || 0)) continue;
      const end = i + 1 < slots.length ? slots[i + 1] - EARLY : Infinity;
      const covered = mine.some((d) => d.t >= slot - EARLY && d.t < end);
      missed = covered ? null : slot;
    }
    // the next slot that hasn't already been given early (e.g. the 15:30 dose given at 14:00)
    const upcoming = [...slotsFor(med, now), ...slotsFor(med, now + DAY), ...slotsFor(med, now + 2 * DAY)]
      .find((x) => x > now + 15 * MIN && !mine.some((d) => d.t >= x - EARLY && d.t <= now + 10 * MIN));
    if (missed != null) return { state: now > missed + GRACE ? 'overdue' : 'due', dueAt: missed, nextAt: upcoming, last: mine[0]?.t };
    return { state: upcoming && upcoming - now < HOUR ? 'soon' : 'ok', dueAt: upcoming, nextAt: upcoming, last: mine[0]?.t };
  }
  const last = mine[0];
  // Nothing logged yet: we can't know when it's due, so never claim it is. Ask for the last dose instead.
  if (!last) return { state: 'start', dueAt: null, nextAt: null, never: true };
  const dueAt = last.t + (med.minGapH || 24) * HOUR;
  if (now >= dueAt + GRACE) return { state: 'overdue', dueAt, nextAt: dueAt, last: last.t };
  if (now >= dueAt) return { state: 'due', dueAt, nextAt: dueAt, last: last.t };
  return { state: dueAt - now < HOUR ? 'soon' : 'ok', dueAt, nextAt: dueAt, last: last.t };
}

/**
 * Warning for logging a required dose at time `t` before it's due. Uses the status just before `t`
 * (ignoring the dose being edited), so a correct on-time dose never triggers it.
 */
export function earlyDoseWarning(med, doses, t, ignoreId = null) {
  if (med.kind !== 'required') return null;
  const others = doses.filter((d) => d.id !== ignoreId && d.t < t - MIN);
  const r = requiredStatus(med, others, t);
  if (!r || r.state === 'start' || r.state === 'due' || r.state === 'overdue' || !r.dueAt) return null;
  const lead = med.schedule?.length ? 2 * HOUR : 15 * MIN; // scheduled doses can be given up to 2 h early
  if (r.dueAt - t <= lead) return null;
  return { dueAt: r.dueAt, last: r.last };
}
