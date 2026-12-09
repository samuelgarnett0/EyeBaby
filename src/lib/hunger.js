// "Tummy bar" – learns how much this child usually eats, per food and per meal,
// and shows how full a meal was compared with that learned capacity.
//
// Capacity is an exponentially-weighted moving average (α = 0.35) of past amounts,
// oldest → newest. So: ate 2 waffles last time → capacity 2; today 1 → bar half full;
// 3 → over-full (150 %); keep eating 3 and the capacity drifts up to 3.
import { nutritionOf } from './foods.js';
import { HOUR, MIN } from './format.js';

const ALPHA = 0.35;

function ewma(values) {
  if (!values.length) return null;
  let c = values[0];
  for (let i = 1; i < values.length; i++) c = c + ALPHA * (values[i] - c);
  return c;
}

/** Learned capacity (in units, e.g. "waffles") for one food, from meals before `before`. */
export function foodCapacity(feeds, foodId, before = Infinity) {
  const vals = feeds
    .filter((f) => f.type === 'solids' && f.start < before && Array.isArray(f.items))
    .sort((a, b) => a.start - b.start)
    .map((f) => f.items.find((i) => i.food === foodId)?.qty)
    .filter((q) => q > 0);
  return ewma(vals);
}

/** Learned meal size in kcal (falls back to total portions if nutrition unknown). */
export function mealCapacity(feeds, foods, before = Infinity) {
  const vals = feeds
    .filter((f) => f.type === 'solids' && f.start < before && Array.isArray(f.items) && f.items.length)
    .sort((a, b) => a.start - b.start)
    .map((f) => nutritionOf(f.items, foods).kcal)
    .filter((k) => k > 0);
  return ewma(vals.slice(-20));
}

export function milkCapacity(feeds, before = Infinity) {
  const vals = feeds.filter((f) => (f.type === 'bottle' && f.amount) && f.start < before).sort((a, b) => a.start - b.start).map((f) => f.amount);
  return ewma(vals.slice(-20));
}

/** Fullness of a solids meal: 1 = their usual, >1 = more than usual. */
export function mealFullness(feeds, foods, items, at = Date.now()) {
  const cap = mealCapacity(feeds, foods, at);
  const kcal = nutritionOf(items, foods).kcal;
  if (!cap || !kcal) return null;
  return { ratio: kcal / cap, kcal, cap };
}

// ---------------- tummy "energy bar" ----------------
// Feeds top the tank up and it drains steadily between feeds, like an energy bar.
// Bits logged close together (10 ml, then 40 ml, then a 10 ml top-up) are one sitting.
export const SITTING_GAP = 45 * MIN;
const MILK = ['bottle', 'breast'];
const fillOf = (f) => (f.type === 'bottle' ? f.amount || 0 : f.type === 'breast' ? ((f.durL || 0) + (f.durR || 0)) / 60 : 0);

/** Groups milk feeds into sittings: [{ start, end, type, total, feeds }] oldest first. */
export function sittings(feeds, before = Infinity) {
  const milk = feeds.filter((f) => MILK.includes(f.type) && f.start <= before && fillOf(f) > 0).sort((a, b) => a.start - b.start);
  const out = [];
  milk.forEach((f) => {
    const cur = out[out.length - 1];
    const end = f.end || f.start;
    if (cur && cur.type === f.type && f.start - cur.end <= SITTING_GAP) { cur.total += fillOf(f); cur.end = Math.max(cur.end, end); cur.feeds.push(f); }
    else out.push({ start: f.start, end, type: f.type, total: fillOf(f), feeds: [f] });
  });
  return out;
}

/** Usual sitting size (ml for bottles, minutes for breast) and usual time between sittings. */
function habits(feeds, before) {
  const all = sittings(feeds, before);
  // a feed still in progress shouldn't move the yardstick it's measured against
  const done = all.filter((x) => x.end < before - SITTING_GAP);
  const cap = {};
  ['bottle', 'breast'].forEach((t) => { cap[t] = ewma(done.filter((x) => x.type === t).map((x) => x.total).slice(-20)); });
  const recent = all.filter((x) => x.start > before - 7 * 24 * HOUR);
  const gaps = [];
  for (let i = 1; i < recent.length; i++) { const g = recent[i].start - recent[i - 1].start; if (g < 10 * HOUR) gaps.push(g); }
  gaps.sort((x, y) => x - y);
  const gap = gaps.length >= 3 ? gaps[Math.floor(gaps.length / 2)] : null;
  return { cap, gap };
}

/**
 * Live tummy level. Replays the last day: each feed adds (amount ÷ usual sitting) and the
 * tank drains at a steady rate so a usual sitting lasts the usual gap. 1 = full, >1 = extra full.
 */
export function tummyLevel(feeds, foods, avgGap, now = Date.now()) {
  const recent = feeds.filter((f) => ['bottle', 'breast', 'solids'].includes(f.type) && f.start <= now && f.start > now - 24 * HOUR)
    .sort((a, b) => a.start - b.start);
  if (!recent.length) return null;
  const { cap, gap: learned } = habits(feeds, now);
  const gap = Math.min(6 * HOUR, Math.max(90 * MIN, learned || avgGap || 3 * HOUR));
  const drain = 1 / gap; // per ms
  // judge each feed against the usual size as it stood when that sitting began, so the bar never jumps afterwards
  const memo = new Map();
  const capAt = (f) => {
    const sit = sittings(feeds, f.start).filter((x) => x.type === f.type).pop();
    const from = sit && f.start - sit.end <= SITTING_GAP ? sit.start : f.start;
    if (!memo.has(from)) memo.set(from, habits(feeds, from - 1).cap);
    return memo.get(from);
  };
  let level = 0, t = recent[0].start, firstFeed = true;
  recent.forEach((f) => {
    const at = f.end && f.type === 'breast' ? f.end : f.start;
    level = Math.max(0, level - (at - t) * drain);
    let add;
    if (f.type === 'solids') { const m = f.items?.length ? mealFullness(feeds, foods, f.items, f.start) : null; add = 0.6 * (m ? m.ratio : 1); }
    else { const c = capAt(f)[f.type]; add = c ? fillOf(f) / c : 1; }
    // without history before the first feed of the window, assume they came to it hungry
    level = Math.min(1.5, (firstFeed ? 0 : level) + add);
    firstFeed = false;
    t = Math.max(t, at);
  });
  level = Math.max(0, level - (now - t) * drain);
  const last = recent[recent.length - 1];
  const sit = sittings(feeds, now).filter((x) => x.type === last.type).pop();
  const inSitting = last.type !== 'solids' && sit && now - sit.end <= SITTING_GAP && sit.feeds.length > 1;
  return {
    level,
    last,
    gap,
    emptyAt: now + (level / drain),
    sitting: inSitting ? { total: sit.total, type: sit.type, n: sit.feeds.length, ratio: capAt(sit.feeds[0])[sit.type] ? sit.total / capAt(sit.feeds[0])[sit.type] : null } : null,
    usual: cap,
  };
}

export function fullnessLabel(r) {
  if (r == null) return '';
  if (r > 1.25) return 'Over-full 🤰';
  if (r > 0.9) return 'Full 😋';
  if (r > 0.6) return 'Satisfied 🙂';
  if (r > 0.3) return 'Peckish 🤔';
  return 'Hungry 😩';
}
