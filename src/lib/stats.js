// Averages & predictions. All maths is done on the last 7 days ("a week of usage").
import { DAY, HOUR, MIN, isNight, ageMonths, fmtDur } from './format.js';

export const WINDOW_DAYS = 7;
const MILK_FEEDS = new Set(['breast', 'bottle']);

// ---------- generic helpers ----------
export const sum = (a) => a.reduce((s, x) => s + x, 0);
export const mean = (a) => (a.length ? sum(a) / a.length : null);
export function median(a) {
  if (!a.length) return null;
  const s = a.slice().sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export function stdev(a) {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1));
}

const minuteOfDay = (ts) => { const d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); };
// circular distance between two minute-of-day values
const circDist = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };

// Circular mean of times-of-day (so 23:30 and 00:30 average to midnight, not noon).
export function circularMeanMinutes(mins) {
  if (!mins.length) return null;
  let x = 0, y = 0;
  for (const m of mins) { const a = (m / 1440) * 2 * Math.PI; x += Math.cos(a); y += Math.sin(a); }
  let ang = Math.atan2(y / mins.length, x / mins.length);
  if (ang < 0) ang += 2 * Math.PI;
  return Math.round((ang / (2 * Math.PI)) * 1440) % 1440;
}

export function minutesToNextTs(min, from = Date.now()) {
  const d = new Date(from); d.setHours(0, 0, 0, 0);
  let t = d.getTime() + min * MIN;
  if (t < from - 30 * MIN) t += DAY;
  return t;
}

/**
 * Kernel regression over time-of-day: estimate value at minute `m` from samples
 * [{m, v, age}] using a Gaussian kernel on circular time distance (σ = bandwidth)
 * multiplied by a recency weight (recent days count more).
 */
export function kernelAt(samples, m, bandwidth = 90) {
  let ws = 0, vs = 0;
  const vals = [];
  for (const s of samples) {
    const d = circDist(s.m, m);
    const w = Math.exp(-(d * d) / (2 * bandwidth * bandwidth)) * Math.pow(0.85, s.ageDays || 0);
    if (w < 1e-4) continue;
    ws += w; vs += w * s.v; vals.push([s.v, w]);
  }
  if (ws < 0.05) return null;
  const mu = vs / ws;
  const variance = vals.reduce((a, [v, w]) => a + w * (v - mu) ** 2, 0) / ws;
  return { value: mu, sd: Math.sqrt(variance), weight: ws };
}

function windowStart(now) { return now - WINDOW_DAYS * DAY; }

// Number of days of data we actually have inside the window (min 1, max 7) –
// stops averages being diluted when the app has only been used for 2 days.
function effectiveDays(items, key, now) {
  const ws = windowStart(now);
  const inWin = items.filter((x) => x[key] >= ws);
  if (!inWin.length) return 1;
  const first = Math.min(...inWin.map((x) => x[key]));
  return Math.min(WINDOW_DAYS, Math.max(1, (now - first) / DAY));
}

export function lastNDays(n = 7, now = Date.now()) {
  const out = [];
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  for (let i = n - 1; i >= 0; i--) {
    const start = d.getTime() - i * DAY;
    out.push({ start, end: start + DAY, label: new Date(start).toLocaleDateString([], { weekday: 'narrow' }) });
  }
  return out;
}

// ---------- feeding ----------
export function feedStats(feeds, now = Date.now()) {
  const ws = windowStart(now);
  const recent = feeds.filter((f) => f.start >= ws && f.start <= now);
  const milk = recent.filter((f) => MILK_FEEDS.has(f.type));
  const bottles = recent.filter((f) => f.type === 'bottle');
  const breast = recent.filter((f) => f.type === 'breast');
  const solids = recent.filter((f) => f.type === 'solids');
  const days = effectiveDays(milk.length ? milk : recent, 'start', now);

  const byMilk = { formula: 0, breast: 0, mixed: 0, cow: 0, lactosefree: 0, other: 0 };
  bottles.forEach((b) => { byMilk[b.milk in byMilk ? b.milk : 'formula'] += b.amount || 0; });

  const sortedMilk = milk.slice().sort((a, b) => a.start - b.start);
  const gaps = [];
  for (let i = 1; i < sortedMilk.length; i++) {
    const g = sortedMilk[i].start - sortedMilk[i - 1].start;
    if (g > 45 * MIN && g < 10 * HOUR) gaps.push(g); // top-ups within 45 min are the same feed
  }
  const nightFeeds = milk.filter((f) => f.night ?? isNight(f.start));
  const breastMins = breast.map((b) => ((b.durL || 0) + (b.durR || 0)) / 60);
  const sideL = sum(breast.map((b) => b.durL || 0)), sideR = sum(breast.map((b) => b.durR || 0));

  const series = lastNDays(7, now).map((d) => {
    const inDay = feeds.filter((f) => f.start >= d.start && f.start < d.end);
    return {
      ...d,
      bottleMl: sum(inDay.filter((f) => f.type === 'bottle').map((f) => f.amount || 0)),
      feeds: inDay.filter((f) => MILK_FEEDS.has(f.type)).length,
      breastMin: sum(inDay.filter((f) => f.type === 'breast').map((f) => ((f.durL || 0) + (f.durR || 0)) / 60)),
      pumpMl: sum(inDay.filter((f) => f.type === 'pump').map((f) => f.amount || 0)),
    };
  });

  return {
    days,
    count: milk.length,
    feedsPerDay: milk.length / days,
    bottleMlPerDay: sum(bottles.map((b) => b.amount || 0)) / days,
    bottleAvg: mean(bottles.map((b) => b.amount || 0)),
    byMilkPerDay: Object.fromEntries(Object.entries(byMilk).map(([k, v]) => [k, v / days])),
    breastSessionsPerDay: breast.length / days,
    breastMinPerDay: sum(breastMins) / days,
    breastAvgMin: mean(breastMins),
    sideSplit: sideL + sideR ? sideL / (sideL + sideR) : null,
    solidsPerDay: solids.length / days,
    avgGap: median(gaps),
    gapSd: stdev(gaps),
    nightFeedsPerNight: nightFeeds.length / Math.max(1, Math.round(days)),
    series,
  };
}

/**
 * Predict the next 24 h of feeds.
 * 1. Every gap between consecutive milk feeds becomes a sample keyed by the time of
 *    day the gap started (so night gaps and day gaps are learned separately).
 * 2. From the last feed we repeatedly add the kernel-estimated gap for that time of day.
 * 3. Each predicted feed gets a kernel-estimated bottle amount / breast duration.
 */
export function predictFeeds(feeds, now = Date.now()) {
  const ws = windowStart(now);
  const milk = feeds.filter((f) => MILK_FEEDS.has(f.type) && f.start >= ws && f.start <= now)
    .sort((a, b) => a.start - b.start);
  if (milk.length < 4) return null;

  const gapSamples = [], amtSamples = [], durSamples = [];
  for (let i = 1; i < milk.length; i++) {
    const g = milk[i].start - milk[i - 1].start;
    if (g > 45 * MIN && g < 10 * HOUR) {
      gapSamples.push({ m: minuteOfDay(milk[i - 1].start), v: g, ageDays: (now - milk[i].start) / DAY });
    }
  }
  milk.forEach((f) => {
    const s = { m: minuteOfDay(f.start), ageDays: (now - f.start) / DAY };
    if (f.type === 'bottle' && f.amount) amtSamples.push({ ...s, v: f.amount });
    if (f.type === 'breast') durSamples.push({ ...s, v: ((f.durL || 0) + (f.durR || 0)) * 1000 });
  });
  if (gapSamples.length < 3) return null;
  const fallbackGap = median(gapSamples.map((s) => s.v));

  const upcoming = [];
  let t = milk[milk.length - 1].start;
  const horizon = now + DAY;
  let guard = 0;
  while (t < horizon && guard++ < 40) {
    const est = kernelAt(gapSamples, minuteOfDay(t), 100);
    const gap = Math.max(45 * MIN, est ? est.value : fallbackGap);
    t += gap;
    if (t < now - 20 * MIN) continue; // skip predictions in the past (missed feed)
    const m = minuteOfDay(t);
    const amt = kernelAt(amtSamples, m, 120);
    const dur = kernelAt(durSamples, m, 120);
    upcoming.push({
      t,
      sd: est ? est.sd : stdev(gapSamples.map((s) => s.v)),
      amount: amt ? Math.round(amt.value / 5) * 5 : null,
      amountSd: amt ? amt.sd : null,
      duration: dur ? dur.value : null,
      night: isNight(t),
    });
  }
  const last = milk[milk.length - 1];
  const nextGap = kernelAt(gapSamples, minuteOfDay(last.start), 100);
  const dueAt = last.start + (nextGap ? nextGap.value : fallbackGap);
  return {
    next: upcoming[0] || null,
    dueAt,
    overdue: now > dueAt + 15 * MIN,
    upcoming: upcoming.filter((u) => u.t <= horizon),
    expectedMlNext24: sum(upcoming.filter((u) => u.amount).map((u) => u.amount)),
    samples: gapSamples.length,
  };
}

// ---------- pumping ----------
export function pumpStats(feeds, now = Date.now()) {
  const ws = windowStart(now);
  const pumps = feeds.filter((f) => f.type === 'pump' && f.start >= ws && f.start <= now);
  const days = effectiveDays(pumps, 'start', now);
  const amounts = pumps.map((p) => p.amount || 0);
  // Yield by 3-hour block of the day -> best time to pump
  const blocks = Array.from({ length: 8 }, (_, i) => ({ from: i * 3, vals: [] }));
  pumps.forEach((p) => blocks[Math.floor(new Date(p.start).getHours() / 3)].vals.push(p.amount || 0));
  const ranked = blocks.filter((b) => b.vals.length).map((b) => ({ from: b.from, avg: mean(b.vals), n: b.vals.length }))
    .sort((a, b) => b.avg - a.avg);
  const samples = pumps.map((p) => ({ m: minuteOfDay(p.start), v: p.amount || 0, ageDays: (now - p.start) / DAY }));
  // predicted daily schedule: typical pump times = circular clusters of past session times
  const times = clusterTimes(pumps.map((p) => minuteOfDay(p.start)), Math.max(1, Math.round(pumps.length / days)));
  const schedule = times.map((m) => {
    const k = kernelAt(samples, m, 120);
    return { t: minutesToNextTs(m, now), m, amount: k ? Math.round(k.value / 5) * 5 : null };
  }).sort((a, b) => a.t - b.t);
  return {
    days,
    count: pumps.length,
    mlPerDay: sum(amounts) / days,
    sessionsPerDay: pumps.length / days,
    avgPerSession: mean(amounts),
    avgL: mean(pumps.filter((p) => p.amountL != null).map((p) => p.amountL)),
    avgR: mean(pumps.filter((p) => p.amountR != null).map((p) => p.amountR)),
    best: ranked[0] || null,
    blocks: blocks.map((b) => ({ from: b.from, avg: mean(b.vals) || 0, n: b.vals.length })),
    schedule,
    projectedWeek: (sum(amounts) / days) * 7,
  };
}

// Simple 1-D circular k-means to find the "usual" times something happens.
export function clusterTimes(mins, k) {
  if (!mins.length) return [];
  k = Math.min(k, mins.length);
  const sorted = mins.slice().sort((a, b) => a - b);
  let centers = Array.from({ length: k }, (_, i) => sorted[Math.floor((i + 0.5) * sorted.length / k)]);
  for (let iter = 0; iter < 15; iter++) {
    const groups = centers.map(() => []);
    mins.forEach((m) => {
      let bi = 0, bd = Infinity;
      centers.forEach((c, i) => { const d = circDist(m, c); if (d < bd) { bd = d; bi = i; } });
      groups[bi].push(m);
    });
    centers = groups.map((g, i) => (g.length ? circularMeanMinutes(g) : centers[i]));
  }
  return centers;
}

// ---------- sleep ----------
// Typical wake windows by age (minutes) – used until we have enough of baby's own data.
export function defaultWakeWindow(months) {
  if (months == null) return 120;
  const table = [[1, 50], [2, 70], [3, 85], [4, 105], [6, 135], [9, 165], [12, 195], [18, 240], [99, 300]];
  return (table.find(([m]) => months < m) || [0, 300])[1];
}

function overlap(s, e, a, b) { return Math.max(0, Math.min(e, b) - Math.max(s, a)); }

export function sleepStats(sleeps, birth, now = Date.now()) {
  const ws = windowStart(now);
  const done = sleeps.filter((s) => s.end && s.end >= ws && s.start <= now);
  const naps = done.filter((s) => s.kind === 'nap' && s.start >= ws);
  const nights = done.filter((s) => s.kind === 'night' && s.start >= ws);
  const days = effectiveDays(done.length ? done : sleeps, 'start', now);

  const totalInWin = sum(done.map((s) => overlap(s.start, s.end, ws, now)));
  const napLens = naps.map((s) => s.end - s.start);
  const nightLens = nights.map((s) => s.end - s.start);

  // wake windows: from end of one sleep to start of the next
  const ordered = sleeps.filter((s) => s.start >= ws - DAY).slice().sort((a, b) => a.start - b.start);
  const wwSamples = [];
  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1];
    if (!prev.end) continue;
    const w = ordered[i].start - prev.end;
    if (w > 10 * MIN && w < 8 * HOUR) wwSamples.push({ m: minuteOfDay(prev.end), v: w, ageDays: (now - prev.end) / DAY });
  }

  const series = lastNDays(7, now).map((d) => {
    const napMs = sum(sleeps.filter((s) => s.kind === 'nap').map((s) => overlap(s.start, s.end || now, d.start, d.end)));
    const nightMs = sum(sleeps.filter((s) => s.kind === 'night').map((s) => overlap(s.start, s.end || now, d.start, d.end)));
    return { ...d, napMs, nightMs, total: napMs + nightMs };
  });

  const months = ageMonths(birth, now);
  return {
    days,
    totalPerDay: totalInWin / days,
    napsPerDay: naps.length / days,
    avgNap: mean(napLens),
    napPerDay: sum(napLens) / days,
    avgNight: mean(nightLens),
    bedtime: circularMeanMinutes(nights.map((s) => minuteOfDay(s.start))),
    bedtimeSd: stdev(nights.map((s) => minuteOfDay(s.start))),
    wakeTime: circularMeanMinutes(nights.map((s) => minuteOfDay(s.end))),
    avgWakeWindow: wwSamples.length ? median(wwSamples.map((s) => s.v)) : defaultWakeWindow(months) * MIN,
    wwSamples,
    usingAgeDefault: wwSamples.length < 3,
    ageWakeWindow: defaultWakeWindow(months) * MIN,
    series,
  };
}

export function predictSleep(sleeps, birth, now = Date.now()) {
  const st = sleepStats(sleeps, birth, now);
  const open = sleeps.find((s) => !s.end);
  if (open) {
    // Asleep now -> predict wake-up from average length of that kind of sleep
    const avg = open.kind === 'night' ? st.avgNight : st.avgNap;
    return { asleep: true, current: open, wakeAt: avg ? open.start + avg : null, stats: st };
  }
  const lastEnd = sleeps.filter((s) => s.end).sort((a, b) => b.end - a.end)[0];
  let nextNap = null, ww = st.avgWakeWindow, wwSd = null;
  if (lastEnd) {
    const k = st.wwSamples.length >= 3 ? kernelAt(st.wwSamples, minuteOfDay(lastEnd.end), 120) : null;
    if (k) { ww = k.value; wwSd = k.sd; }
    nextNap = lastEnd.end + ww;
  }
  const bedtimeTs = st.bedtime != null ? minutesToNextTs(st.bedtime, now) : null;
  // If the next nap would land within 45 min of bedtime, it is really bedtime.
  const napIsBedtime = nextNap && bedtimeTs && Math.abs(nextNap - bedtimeTs) < 75 * MIN;
  return {
    asleep: false,
    awakeSince: lastEnd ? lastEnd.end : null,
    wakeWindow: ww,
    wakeWindowSd: wwSd,
    nextNap: napIsBedtime ? null : nextNap,
    bedtime: bedtimeTs,
    stats: st,
  };
}

// ---------- medicine safety ----------
const sameIngredient = (a, b) => a && b && a.trim().toLowerCase() === b.trim().toLowerCase();

export function relatedDoses(med, meds, doses) {
  const ids = new Set(meds.filter((m) => m.id === med.id || sameIngredient(m.ingredient, med.ingredient)).map((m) => m.id));
  return doses.filter((d) => ids.has(d.medId)).sort((a, b) => b.t - a.t);
}

export function medStatus(med, meds, doses, now = Date.now()) {
  const rel = relatedDoses(med, meds, doses).filter((d) => d.t <= now);
  const last = rel[0] || null;
  const gap = (med.minGapH || 0) * HOUR;
  const in24 = rel.filter((d) => d.t > now - DAY);
  const nextByGap = last ? last.t + gap : now;
  // if the 24h limit is hit, the next slot opens when the oldest dose in the window expires
  let nextBy24 = now;
  if (med.max24 && in24.length >= med.max24) {
    const oldest = in24[in24.length - 1 - (in24.length - med.max24)];
    nextBy24 = oldest.t + DAY;
  }
  const nextAllowed = Math.max(nextByGap, nextBy24, now);
  return {
    last, in24: in24.length, max24: med.max24 || null,
    nextAllowed: last || in24.length ? Math.max(nextByGap, nextBy24) : null,
    safeNow: nextAllowed <= now,
    progress: last && gap ? Math.min(1, (now - last.t) / gap) : 1,
    limitHit: !!(med.max24 && in24.length >= med.max24),
  };
}

/** Warnings shown before saving a dose at time `t`. */
export function doseWarnings(med, meds, doses, t, ignoreId = null) {
  const rel = relatedDoses(med, meds, doses).filter((d) => d.id !== ignoreId);
  const warnings = [];
  const gap = (med.minGapH || 0) * HOUR;
  const near = rel.filter((d) => Math.abs(t - d.t) < gap);
  near.forEach((d) => {
    const otherMed = meds.find((m) => m.id === d.medId);
    const diff = Math.abs(t - d.t);
    const same = d.medId === med.id;
    if (diff < 15 * MIN && same) {
      warnings.push({ level: 'danger', title: 'Possible double dose!', text: `${otherMed?.name || 'This medicine'} was already logged ${Math.round(diff / MIN) < 1 ? 'moments' : `${Math.round(diff / MIN)} min`} ${d.t <= t ? 'before' : 'after'} this time. Did someone else already give it?` });
    } else {
      warnings.push({
        level: 'danger',
        title: same ? 'Too soon for another dose' : `Contains ${String(med.ingredient).replace(/^\w/, (c) => c.toUpperCase())} too`,
        text: `${otherMed?.name || 'A dose'} was given at ${new Date(d.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Minimum gap is ${fmtDur(gap)} – the window opens at ${new Date(d.t + gap).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`,
      });
    }
  });
  if (med.max24) {
    const in24 = rel.filter((d) => d.t > t - DAY && d.t <= t).length;
    if (in24 + 1 > med.max24) {
      warnings.push({ level: 'danger', title: 'Daily maximum reached', text: `${in24} dose${in24 === 1 ? '' : 's'} already in the 24 hours before this time (max ${med.max24}).` });
    } else if (in24 + 1 === med.max24) {
      warnings.push({ level: 'info', title: 'Last dose for 24 h', text: `This will be dose ${med.max24} of ${med.max24} in 24 hours.` });
    }
  }
  return warnings;
}

// ---------- illness ----------
/** Returns a classification and, when needed, advice based on common UK/US guidance. */
export function tempAdvice(c, birth) {
  if (c == null) return null;
  const months = ageMonths(birth);
  let level = 'normal', label = 'Normal';
  if (c >= 39) { level = 'high'; label = 'High fever'; }
  else if (c >= 38) { level = 'fever'; label = 'Fever'; }
  else if (c >= 37.5) { level = 'raised'; label = 'Slightly raised'; }
  else if (c < 35.5) { level = 'low'; label = 'Low temperature'; }
  let advice = null;
  if (months != null && months < 3 && c >= 38) advice = 'Under 3 months with 38°C (100.4°F) or higher: get medical advice urgently.';
  else if (months != null && months < 6 && c >= 39) advice = '3–6 months with 39°C (102.2°F) or higher: get medical advice.';
  else if (c >= 40) advice = 'Very high temperature – get medical advice.';
  else if (c < 35.5) advice = 'Low temperature – re-check and get medical advice if it stays low.';
  return { level, label, advice };
}

export const SEVERITY = [
  { v: 1, label: 'Mild', color: '#6ee7b7' },
  { v: 2, label: 'Light', color: '#bef264' },
  { v: 3, label: 'Moderate', color: '#fcd34d' },
  { v: 4, label: 'Severe', color: '#fb923c' },
  { v: 5, label: 'Very severe', color: '#f87171' },
];

export const MOODS = [
  { v: 'happy', face: '😄', label: 'Happy' },
  { v: 'calm', face: '😌', label: 'Calm' },
  { v: 'normal', face: '😐', label: 'Normal' },
  { v: 'tired', face: '😴', label: 'Tired' },
  { v: 'grizzly', face: '😣', label: 'Grizzly' },
  { v: 'sad', face: '😢', label: 'Sad' },
  { v: 'angry', face: '😠', label: 'Angry' },
];
export const moodOf = (r) => MOODS.find((m) => m.v === r?.mood);

// ---------- medicine stock ----------
export const parseDose = (d) => { const n = parseFloat(String(d ?? '').replace(',', '.')); return isNaN(n) ? null : n; };

/**
 * Bottle/pack tracking. `doses` should be every child's doses (the bottle is shared).
 * Works out doses left from the usual dose, the usage rate over the last 7 days,
 * and therefore roughly when it'll run out and when it'll cross the "low" threshold.
 */
export function stockInfo(med, doses, now = Date.now()) {
  const st = med.stock;
  if (!st?.track) return null;
  const mine = doses.filter((d) => d.medId === med.id).sort((a, b) => b.t - a.t);
  const recentAmts = mine.slice(0, 5).map((d) => parseDose(d.dose)).filter((x) => x);
  const perDose = parseDose(med.dose) || (recentAmts.length ? mean(recentAmts) : null);
  const remaining = Math.max(0, +st.remaining || 0);
  const dosesLeft = perDose ? Math.floor(remaining / perDose + 1e-6) : null;
  const inWin = mine.filter((d) => d.t > now - WINDOW_DAYS * DAY && d.t <= now);
  let perDay = null;
  if (inWin.length >= 2) {
    const span = Math.min(WINDOW_DAYS, Math.max(1, (now - inWin[inWin.length - 1].t) / DAY));
    perDay = inWin.length / span;
  }
  const daysLeft = dosesLeft != null && perDay ? dosesLeft / perDay : null;
  const lowAt = Math.max(0, +st.lowAt || 0);
  const by = st.lowBy || 'doses';
  const low = remaining <= 0 || (by === 'doses' ? dosesLeft != null && dosesLeft <= lowAt : daysLeft != null && daysLeft <= lowAt);
  // when will we cross the threshold at the current rate?
  let lowEta = null;
  if (!low && perDay && dosesLeft != null) {
    const dosesUntilLow = by === 'doses' ? dosesLeft - lowAt : dosesLeft - lowAt * perDay;
    if (dosesUntilLow > 0) lowEta = now + (dosesUntilLow / perDay) * DAY;
  }
  const expiresAt = st.openedAt && st.expiryDays ? st.openedAt + st.expiryDays * DAY : null;
  return {
    remaining, size: +st.size || null, perDose, dosesLeft, perDay, daysLeft, low, lowEta,
    empty: remaining <= 0,
    runOutAt: daysLeft != null ? now + daysLeft * DAY : null,
    pct: st.size ? Math.min(1, remaining / st.size) : null,
    expiresAt, expired: expiresAt != null && now > expiresAt,
    expiringSoon: expiresAt != null && now <= expiresAt && expiresAt - now < 2 * DAY,
  };
}

// ---------- nappies ----------
export function nappyStats(nappies, now = Date.now()) {
  const ws = now - WINDOW_DAYS * DAY;
  const recent = nappies.filter((n) => n.t >= ws && n.t <= now);
  const days = effectiveDays(recent, 't', now);
  const isWet = (n) => n.kind === 'wet' || (n.kind === 'mixed' && n.wet !== null);
  const isDirty = (n) => n.kind === 'dirty' || n.kind === 'mixed';
  const sorted = recent.slice().sort((a, b) => a.t - b.t);
  const gaps = [];
  for (let i = 1; i < sorted.length; i++) { const g = sorted[i].t - sorted[i - 1].t; if (g < 10 * HOUR) gaps.push(g); }
  const colourCounts = {};
  recent.filter(isDirty).forEach((n) => { if (n.colour) colourCounts[n.colour] = (colourCounts[n.colour] || 0) + 1; });
  const series = lastNDays(7, now).map((d) => {
    const inDay = nappies.filter((n) => n.t >= d.start && n.t < d.end);
    return { ...d, wet: inDay.filter((n) => n.kind === 'wet').length, dirty: inDay.filter((n) => n.kind === 'dirty').length, mixed: inDay.filter((n) => n.kind === 'mixed').length };
  });
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const todays = nappies.filter((n) => n.t >= today.getTime());
  const last = nappies.slice().sort((a, b) => b.t - a.t)[0];
  const lastDirty = nappies.filter(isDirty).sort((a, b) => b.t - a.t)[0];
  return {
    days,
    perDay: recent.length / days,
    wetPerDay: recent.filter(isWet).length / days,
    dirtyPerDay: recent.filter(isDirty).length / days,
    bypassPerWeek: (recent.filter((n) => n.bypass).length / days) * 7,
    avgGap: median(gaps),
    nextChange: last && gaps.length >= 3 ? last.t + median(gaps) : null,
    last, lastDirty,
    todayWet: todays.filter(isWet).length,
    todayDirty: todays.filter(isDirty).length,
    colourCounts, series,
  };
}
