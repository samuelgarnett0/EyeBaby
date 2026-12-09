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

/**
 * Live tummy level for the home screen. Starts at the fullness of the last feed/meal
 * and empties linearly over the learned gap between feeds.
 */
export function tummyLevel(feeds, foods, avgGap, now = Date.now()) {
  const last = feeds.filter((f) => ['bottle', 'breast', 'solids'].includes(f.type) && f.start <= now).sort((a, b) => b.start - a.start)[0];
  if (!last) return null;
  let full = 1;
  if (last.type === 'bottle') { const c = milkCapacity(feeds, last.start); full = c ? last.amount / c : 1; }
  else if (last.type === 'solids' && last.items?.length) { const m = mealFullness(feeds, foods, last.items, last.start); full = m ? m.ratio : 1; }
  else if (last.type === 'breast') {
    const durs = feeds.filter((f) => f.type === 'breast' && f.start < last.start).map((f) => (f.durL || 0) + (f.durR || 0));
    const c = ewma(durs.slice(-20));
    full = c ? ((last.durL || 0) + (last.durR || 0)) / c : 1;
  }
  full = Math.min(1.6, Math.max(0.15, full));
  const gap = avgGap || 3 * HOUR;
  const elapsed = now - (last.end || last.start);
  const level = Math.max(0, full * (1 - elapsed / (gap * Math.max(0.6, full))));
  return { level, start: full, last, emptyAt: (last.end || last.start) + gap * Math.max(0.6, full), elapsed: elapsed / MIN };
}

export function fullnessLabel(r) {
  if (r == null) return '';
  if (r > 1.25) return 'Over-full 🤰';
  if (r > 0.9) return 'Full 😋';
  if (r > 0.6) return 'Satisfied 🙂';
  if (r > 0.3) return 'Peckish 🤔';
  return 'Hungry 😩';
}
