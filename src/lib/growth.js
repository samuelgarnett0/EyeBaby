import { WHO_LMS } from './who-lms.js';
import { ageMonths } from './format.js';

// UK-WHO chart centile lines (the ones printed in the NHS red book)
export const CENTILES = [
  { p: 0.4, z: -2.67 }, { p: 2, z: -2 }, { p: 9, z: -1.33 }, { p: 25, z: -0.67 },
  { p: 50, z: 0 }, { p: 75, z: 0.67 }, { p: 91, z: 1.33 }, { p: 98, z: 2 }, { p: 99.6, z: 2.67 },
];

export const MEASURES = {
  weight: { label: 'Weight', unit: 'kg', key: 'weight' },
  length: { label: 'Length / height', unit: 'cm', key: 'length' },
  head: { label: 'Head circumference', unit: 'cm', key: 'head' },
};

function lmsAt(measure, sex, months) {
  const m = Math.max(0, Math.min(60, months));
  const tables = sex === 'boy' || sex === 'girl' ? [WHO_LMS[measure][sex]] : [WHO_LMS[measure].boy, WHO_LMS[measure].girl];
  // with no sex set we average boy & girl curves
  const vals = tables.map((t) => {
    const i = Math.floor(m), f = m - i;
    const a = t[i], b = t[Math.min(60, i + 1)];
    return a.map((v, k) => v + (b[k] - v) * f);
  });
  return vals[0].map((_, k) => vals.reduce((s, v) => s + v[k], 0) / vals.length);
}

export function valueAtZ(measure, sex, months, z) {
  const [L, M, S] = lmsAt(measure, sex, months);
  return L === 0 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
}

export function zScore(measure, sex, months, x) {
  const [L, M, S] = lmsAt(measure, sex, months);
  return L === 0 ? Math.log(x / M) / S : (Math.pow(x / M, L) - 1) / (L * S);
}

// Standard normal CDF (Abramowitz–Stegun)
export function normCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

export function centileOf(measure, sex, birth, t, x) {
  const months = ageMonths(birth, t);
  if (months == null || months < 0 || months > 60 || !x) return null;
  const z = zScore(measure, sex, months, x);
  return { z, pct: normCdf(z) * 100, months };
}

export function fmtCentile(pct) {
  if (pct == null) return '—';
  if (pct < 0.4) return '<0.4th';
  if (pct > 99.6) return '>99.6th';
  const n = pct < 2 ? +pct.toFixed(1) : Math.round(pct);
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (Number.isInteger(n) ? (s[(v - 20) % 10] || s[v] || s[0]) : 'th');
}

/** Look at the measurements and flag things worth mentioning to a health visitor. */
export function growthFlags(entries, measure, sex, birth) {
  const pts = entries.filter((e) => e[measure]).sort((a, b) => a.t - b.t)
    .map((e) => ({ ...centileOf(measure, sex, birth, e.t, e[measure]), t: e.t })).filter((x) => x.z != null);
  const flags = [];
  const last = pts[pts.length - 1];
  if (!last) return flags;
  if (last.pct < 0.4) flags.push('Below the 0.4th centile – this is usually reviewed by a health professional.');
  if (last.pct > 99.6) flags.push('Above the 99.6th centile – worth mentioning at the next check.');
  // crossing two centile spaces (≈1.33 z) downwards is the usual "faltering growth" prompt
  const earlier = pts.find((p) => last.t - p.t > 30 * 864e5 && last.t - p.t < 200 * 864e5);
  if (earlier && earlier.z - last.z >= 1.33) flags.push('Has dropped across 2 centile lines – mention this to your health visitor or GP.');
  if (earlier && last.z - earlier.z >= 1.33 && measure === 'weight') flags.push('Has risen across 2 centile lines – worth discussing at the next check.');
  return flags;
}

// ---------------- NHS feeding & weaning guide ----------------
// Based on NHS / Start for Life guidance. Every value can be edited by the user in the app.
export const WEANING_DEFAULT = [
  { id: 'newborn', from: 0, to: 1, label: 'Newborn (0–4 weeks)', feeds: '8–12+', mlPerKg: [150, 200], mlDay: null, meals: '—', snacks: '—',
    textures: 'Milk only', notes: 'Feed responsively whenever baby shows hunger cues. Tummies are tiny at first – a few ml per feed in the first days, building up over the first week or two.' },
  { id: '1-3m', from: 1, to: 3, label: '1–3 months', feeds: '6–8', mlPerKg: [150, 200], mlDay: null, meals: '—', snacks: '—',
    textures: 'Milk only', notes: 'Breast milk or first infant formula only. Formula-fed babies typically need 150–200 ml per kg of body weight a day, split across feeds.' },
  { id: '3-6m', from: 3, to: 6, label: '3–6 months', feeds: '5–6', mlPerKg: [150, 200], mlDay: null, meals: '—', snacks: '—',
    textures: 'Milk only', notes: 'Still milk only – the NHS advises starting solids at around 6 months, when baby can sit up, hold their head steady and pick up food.' },
  { id: '6m', from: 6, to: 7, label: 'Around 6 months – starting solids', feeds: 'As before (milk is still the main food)', mlPerKg: null, mlDay: null, meals: '1 a day, building to 2', snacks: 'None needed',
    textures: 'Smooth, mashed, soft finger foods', notes: 'Start with single vegetables (especially bitter ones like broccoli), then fruit. Offer water in an open/free-flow cup with meals. Introduce allergenic foods (egg, peanut, etc.) one at a time from around 6 months.' },
  { id: '7-9m', from: 7, to: 10, label: '7–9 months', feeds: '3–4', mlPerKg: null, mlDay: 600, meals: '3 a day', snacks: 'None needed',
    textures: 'Mashed and lumpy, finger foods', notes: 'Around 600 ml of first infant formula a day (or breastfeed on demand). 3 meals a day with a range of foods including protein, carbs, fruit and veg.' },
  { id: '10-12m', from: 10, to: 12, label: '10–12 months', feeds: '2–3', mlPerKg: null, mlDay: 400, meals: '3 a day', snacks: 'Some babies need 1–2',
    textures: 'Chopped family foods', notes: 'Around 400 ml of first infant formula a day (or breastfeed). 3 meals plus a pudding (e.g. fruit or plain yoghurt).' },
  { id: '12m+', from: 12, to: 24, label: '1–2 years', feeds: '—', mlPerKg: null, mlDay: 350, meals: '3 a day', snacks: '2 healthy snacks',
    textures: 'Family foods (no added salt or sugar)', notes: 'Whole cows\' milk (blue top) can be the main drink from 12 months – around 350 ml a day, or 3 portions of dairy. Formula and growing-up milks aren\'t needed. Move from bottles to cups.' },
  { id: '2y+', from: 24, to: 60, label: '2–5 years', feeds: '—', mlPerKg: null, mlDay: 350, meals: '3 a day', snacks: '2 healthy snacks',
    textures: 'Family foods', notes: 'Semi-skimmed (green top) can be introduced from 2 if they eat well and grow well. Skimmed and 1% aren\'t suitable before 5.' },
];

export function weaningTable(custom) {
  const over = custom || {};
  return WEANING_DEFAULT.map((r) => ({ ...r, ...(over[r.id] || {}), edited: !!over[r.id] }));
}

export function weaningStage(table, months) {
  if (months == null) return null;
  return table.find((r) => months >= r.from && months < r.to) || table[table.length - 1];
}

/** Expected milk per day (ml) for this baby now. Uses weight for under-6-months. */
export function expectedMilk(stage, weightKg) {
  if (!stage) return null;
  if (stage.mlPerKg && weightKg) return { low: stage.mlPerKg[0] * weightKg, high: stage.mlPerKg[1] * weightKg, basis: `${stage.mlPerKg[0]}–${stage.mlPerKg[1]} ml × ${weightKg.toFixed(2)} kg` };
  if (stage.mlDay) return { low: stage.mlDay * 0.85, high: stage.mlDay * 1.15, basis: `around ${stage.mlDay} ml a day` };
  return null;
}

// ---------------- cows' milk (UK bottle-top colours) ----------------
// UK cows' milk is sold by bottle-top colour (it's the top, not the milk, that's coloured) – creamiest first.
export const COW_MILK = [
  { id: 'gold', label: 'Gold top', short: 'Creamiest', kind: 'Channel Island / Jersey', fat: '~5%', color: '#eab308', fromMonths: 12, note: 'The creamiest, highest-fat milk – treat like blue top (main drink from 12 months).' },
  { id: 'blue', label: 'Blue top', short: 'Whole', kind: 'Whole', fat: '3.5%', color: '#3b82f6', fromMonths: 12, note: 'Whole milk – rich, but less than gold. Fine as a main drink from 12 months; can be used in cooking from 6 months.' },
  { id: 'green', label: 'Green top', short: 'Semi', kind: 'Semi-skimmed', fat: '1.7%', color: '#22c55e', fromMonths: 24, note: 'The middle ground. From 2 years, if they eat well and are growing well.' },
  { id: 'orange', label: 'Orange top', short: '1%', kind: '1% fat', fat: '1%', color: '#f97316', fromMonths: 60, note: 'Not suitable as a main drink before 5 years.' },
  { id: 'red', label: 'Red top', short: 'Skimmed', kind: 'Skimmed', fat: '0.1%', color: '#ef4444', fromMonths: 60, note: 'The least fat. Not suitable as a main drink before 5 years.' },
];

export function cowMilkWarning(top, months) {
  const m = COW_MILK.find((x) => x.id === top);
  if (!m || months == null) return null;
  if (months < 12) return 'Under 12 months, cows\' milk shouldn\'t be the main drink (small amounts in cooking from 6 months are fine). Use breast milk or first infant formula.';
  if (months < m.fromMonths) return `${m.label} (${m.kind}) isn't recommended as a main drink until ${m.fromMonths >= 60 ? '5 years' : `${m.fromMonths / 12} years`}. Whole (blue or gold top) is best for now.`;
  return null;
}
