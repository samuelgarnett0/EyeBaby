// Report builders: Health professional, Nursery/childminder handover, Full record, CSV.
// Reports are built as plain "blocks" and then laid out by jsPDF + autotable.
import { h, render } from 'preact';
import { getState, CHILD_KEYS } from './store.js';
import {
  feedStats, sleepStats, nappyStats, clusterTimes, median,
} from './stats.js';
import { fmtAge, ageMonths, DAY, MIN, fmtDur } from './format.js';
import { allFoods, findFood, ALLERGENS } from './foods.js';
import { centileOf, fmtCentile, growthFlags, COW_MILK, weaningTable, weaningStage } from './growth.js';
import { CentileChart } from '../screens/Growth.jsx';
import { SICK_COLOURS, SICK_AMOUNTS } from '../screens/Sick.jsx';
import { POO_COLOURS } from '../screens/Nappy.jsx';
import { CATEGORIES } from '../screens/Milestones.jsx';
import { solidsItems } from '../screens/Solids.jsx';
import { fmtDoseAmt } from './meds.js';
import { ALLERGY_TYPES, SEVERITIES, LADDER, LADDER_AMOUNTS, LADDER_REACTIONS, allergenLabel } from '../screens/Allergy.jsx';

function knownAllergyBlocks(d, forCarer) {
  const act = (d.allergies || []).filter((a) => a.status !== 'outgrown');
  const out = [{ t: 'h', text: 'Known allergies' }];
  if (!act.length) out.push({ t: 'p', text: 'No allergies recorded.' });
  else {
    act.filter((a) => a.severity === 'severe' || a.severity === 'anaphylaxis').forEach((a) => out.push({ t: 'warn', text: `${allergenLabel(a).toUpperCase()} - ${SEVERITIES.find((v) => v.value === a.severity)?.label}. ${a.plan ? `If they react: ${a.plan}` : ''}` }));
    out.push({ t: 'table', head: forCarer ? ['Allergy', 'Severity', 'Symptoms', 'What to do'] : ['Allergy', 'Type', 'Severity', 'Symptoms', 'Since / diagnosed by', 'Plan'],
      rows: act.map((a) => (forCarer
        ? [allergenLabel(a), SEVERITIES.find((v) => v.value === a.severity)?.label || '', (a.symptoms || []).join(', '), a.plan || '']
        : [allergenLabel(a), ALLERGY_TYPES.find((t) => t.value === a.type)?.label || '', SEVERITIES.find((v) => v.value === a.severity)?.label || '', (a.symptoms || []).join(', '), [a.since && isoD(a.since), a.diagnosedBy].filter(Boolean).join(' - '), a.plan || ''])) });
  }
  const out2 = (d.allergies || []).filter((a) => a.status === 'outgrown');
  if (out2.length) out.push({ t: 'p', text: `Outgrown: ${out2.map(allergenLabel).join(', ')}` });
  const L = d.ladder;
  if (L?.active || L?.log?.length) {
    const st = LADDER[(L.step || 1) - 1];
    out.push({ t: 'h2', text: `Milk ladder${L.active ? ` - currently step ${L.step} of 6 (${st.title})` : ' (paused)'}` });
    if (forCarer && L.active) out.push({ t: 'p', text: `Milk is only OK in foods up to step ${L.step}: ${LADDER.slice(0, L.step).map((x) => `${x.title.toLowerCase()} (${x.food.toLowerCase()})`).join('; ')}. Please don't give other milk foods unless a parent says so.` });
    else if (L.log?.length) out.push({ t: 'table', head: ['Date', 'Step', 'Amount', 'Reaction', 'Note'], rows: L.log.slice().sort((a, b) => b.t - a.t).slice(0, 30).map((l) => [d8(l.t), `${l.step} ${LADDER[l.step - 1]?.title || ''}`, LADDER_AMOUNTS.find((a) => a.value === l.amount)?.label || String(l.amount), (LADDER_REACTIONS.find((r) => r.value === l.reaction)?.label || '').replace(/^\S+\s/, ''), l.note || '']) });
  }
  return out;
}

// ---------- data access ----------
export function childData(id, s = getState()) {
  if (!id || id === s.baby.id) return Object.fromEntries(CHILD_KEYS.map((k) => [k, s[k]]));
  const p = s.profiles[id];
  return Object.fromEntries(CHILD_KEYS.map((k) => [k, p?.[k] || (k === 'baby' ? {} : [])]));
}

const pad2 = (n) => String(n).padStart(2, '0');
const d8 = (t) => { const d = new Date(t); return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`; };
const hm = (t) => { const d = new Date(t); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const dt = (t) => (t ? `${d8(t)} ${hm(t)}` : '');
const minToHm = (m) => (m == null ? '-' : `${pad2(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${pad2(Math.round(((m % 1440) + 1440) % 1440 % 60) % 60)}`);
const ml = (v) => (v == null || isNaN(v) ? '-' : `${Math.round(v)} ml`);
const isoD = (iso) => (iso ? d8(new Date(iso + 'T12:00:00').getTime()) : '');
const sexLabel = (s) => (s === 'girl' ? 'Female' : s === 'boy' ? 'Male' : 'Not set');
const minOfDay = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
const MILK = { formula: 'Formula', breast: 'Expressed breast milk', mixed: 'Mixed', cow: "Cows' milk", lactosefree: 'Lactose-free milk', other: 'Other milk' };

function feedText(f, foods) {
  if (f.type === 'breast') return ['Breastfeed', `${Math.round(((f.durL || 0) + (f.durR || 0)) / 60)} min (L ${Math.round((f.durL || 0) / 60)} / R ${Math.round((f.durR || 0) / 60)})`];
  if (f.type === 'bottle') {
    const top = f.milk === 'cow' && COW_MILK.find((t) => t.id === f.milkTop);
    return [`Bottle - ${MILK[f.milk] || 'Formula'}${top ? ` (${top.label})` : ''}`, ml(f.amount)];
  }
  if (f.type === 'pump') return ['Pumped', `${ml(f.amount)} (L ${f.amountL || 0} / R ${f.amountR || 0})`];
  if (f.type === 'solids') {
    const items = solidsItems(f, foods).map((it) => `${findFood(foods, it.food)?.name || it.food}${it.qty !== 1 ? ` x${it.qty}` : ''}`);
    return ['Solids', items.join(', ') + (f.reaction ? ` - ${f.reaction === 'reaction' ? 'POSSIBLE REACTION' : f.reaction}` : '')];
  }
  return [f.type, ''];
}

function solidsSummary(d, foods) {
  const counts = {}, loved = {}, disliked = {}, reacted = {};
  const allergenFirst = {};
  d.feeds.filter((f) => f.type === 'solids').sort((a, b) => a.start - b.start).forEach((f) => solidsItems(f, foods).forEach((it) => {
    counts[it.food] = (counts[it.food] || 0) + 1;
    if (f.reaction === 'loved') loved[it.food] = (loved[it.food] || 0) + 1;
    if (f.reaction === 'disliked') disliked[it.food] = (disliked[it.food] || 0) + 1;
    if (f.reaction === 'reaction') reacted[it.food] = f.start;
    (findFood(foods, it.food)?.allergens || []).forEach((a) => { if (!allergenFirst[a]) allergenFirst[a] = f.start; });
  }));
  const name = (id) => findFood(foods, id)?.name || id;
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k]) => name(k));
  return {
    tried: Object.keys(counts).length,
    loved: top(loved).slice(0, 12),
    disliked: top(disliked).slice(0, 12),
    reactions: Object.entries(reacted).map(([k, t]) => [name(k), d8(t)]),
    allergens: Object.entries(ALLERGENS).map(([k, label]) => [label, allergenFirst[k] ? `Introduced ${d8(allergenFirst[k])}` : 'Not yet']),
  };
}

function typicalTimes(items, key, k) {
  const mins = items.map((x) => minOfDay(x[key]));
  if (mins.length < 3) return [];
  return clusterTimes(mins, k).sort((a, b) => a - b).map(minToHm);
}

// ---------- growth chart to PNG ----------
async function chartPng(measure, baby, entries) {
  try {
    const host = document.createElement('div');
    render(h(CentileChart, { measure, sex: baby.sex || 'girl', birth: baby.birth, entries, width: 520, height: 300, forPrint: true }), host);
    const svg = host.querySelector('svg');
    if (!svg) return null;
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', '520'); svg.setAttribute('height', '300');
    svg.removeAttribute('style');
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.textContent = '.c-label{font:10px Helvetica,Arial,sans-serif}';
    svg.prepend(style);
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('width', '100%'); rect.setAttribute('height', '100%'); rect.setAttribute('fill', '#fff');
    svg.prepend(rect);
    const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
    const c = document.createElement('canvas');
    c.width = 1040; c.height = 600;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1040, 600);
    ctx.drawImage(img, 0, 0, 1040, 600);
    render(null, host);
    return c.toDataURL('image/jpeg', 0.88);
  } catch (e) {
    console.warn('chart render failed', e);
    return null;
  }
}

// ---------- report content ----------
function header(d, title, subtitle) {
  const b = d.baby;
  return [
    { t: 'title', text: title },
    { t: 'sub', text: subtitle },
    { t: 'kv', rows: [
      ['Name', b.name || '-'],
      ['Date of birth', b.birth ? `${isoD(b.birth)} (${fmtAge(b.birth)} old)` : '-'],
      ['Sex', sexLabel(b.sex)],
      ['Report created', dt(Date.now())],
    ] },
  ];
}

function growthBlocks(d) {
  const b = d.baby;
  const g = d.growth.slice().sort((a, b2) => a.t - b2.t);
  if (!g.length) return [{ t: 'h', text: 'Growth' }, { t: 'p', text: 'No measurements recorded.' }];
  const rows = g.map((e) => [
    d8(e.t), b.birth ? fmtAge(b.birth, e.t) : '',
    e.weight ? `${e.weight} kg (${fmtCentile(centileOf('weight', b.sex, b.birth, e.t, e.weight)?.pct)})` : '',
    e.length ? `${e.length} cm (${fmtCentile(centileOf('length', b.sex, b.birth, e.t, e.length)?.pct)})` : '',
    e.head ? `${e.head} cm (${fmtCentile(centileOf('head', b.sex, b.birth, e.t, e.head)?.pct)})` : '',
  ]);
  const ML = { weight: 'Weight', length: 'Length/height', head: 'Head' };
  const flags = b.birth ? ['weight', 'length', 'head'].flatMap((m) => growthFlags(d.growth, m, b.sex || 'girl', b.birth).map((f) => `${ML[m]}: ${f}`)) : [];
  return [
    { t: 'h', text: 'Growth (UK-WHO centiles)' },
    { t: 'table', head: ['Date', 'Age', 'Weight (centile)', 'Length/height (centile)', 'Head (centile)'], rows },
    ...(flags.length ? flags.map((f) => ({ t: 'warn', text: f })) : []),
    ...(b.birth && b.sex ? [{ t: 'chart', measure: 'weight', label: 'Weight-for-age' }, { t: 'chart', measure: 'length', label: 'Length/height-for-age' }] : [{ t: 'p', text: 'Add birthday and sex in the app to plot centile charts.' }]),
  ];
}

function feedingBlocks(d, foods) {
  const st = feedStats(d.feeds);
  const rows = [
    ['Milk feeds per day', st.feedsPerDay.toFixed(1)],
    ['Bottle volume per day', ml(st.bottleMlPerDay)],
    ...Object.entries(st.byMilkPerDay).filter(([, v]) => v > 0).map(([k, v]) => [`  ${MILK[k]}`, `${ml(v)} / day`]),
    ['Average bottle', ml(st.bottleAvg)],
    ['Breastfeeds per day', st.breastSessionsPerDay.toFixed(1)],
    ['Average breastfeed', st.breastAvgMin ? `${Math.round(st.breastAvgMin)} min` : '-'],
    ['Typical gap between feeds', st.avgGap ? fmtDur(st.avgGap) : '-'],
    ['Night feeds per night', st.nightFeedsPerNight.toFixed(1)],
    ['Solid meals per day', st.solidsPerDay.toFixed(1)],
  ];
  const months = ageMonths(d.baby.birth);
  const stage = weaningStage(weaningTable(getState().custom.weaning), months);
  return [
    { t: 'h', text: 'Feeding (average of the last 7 days)' },
    { t: 'kv', rows },
    ...(stage ? [{ t: 'p', text: `Stage guide (NHS): ${stage.label} - ${stage.feeds} milk feeds; ${stage.meals} meals; ${stage.notes}` }] : []),
  ];
}

function sleepBlocks(d) {
  const st = sleepStats(d.sleeps, d.baby.birth);
  return [
    { t: 'h', text: 'Sleep (average of the last 7 days)' },
    { t: 'kv', rows: [
      ['Total sleep per day', fmtDur(st.totalPerDay)],
      ['Naps per day', st.napsPerDay.toFixed(1)],
      ['Average nap', fmtDur(st.avgNap)],
      ['Average night sleep', fmtDur(st.avgNight)],
      ['Usual bedtime', minToHm(st.bedtime)],
      ['Usual wake-up', minToHm(st.wakeTime)],
      ['Typical wake window', fmtDur(st.avgWakeWindow)],
    ] },
  ];
}

function nappyBlocks(d) {
  const st = nappyStats(d.nappies);
  const concern = d.nappies.filter((n) => ['white', 'red', 'black'].includes(n.colour) && n.t > Date.now() - 30 * DAY);
  return [
    { t: 'h', text: 'Nappies (average of the last 7 days)' },
    { t: 'kv', rows: [
      ['Wet per day', st.wetPerDay.toFixed(1)],
      ['Dirty per day', st.dirtyPerDay.toFixed(1)],
      ['Bypassed / leaks per week', st.bypassPerWeek.toFixed(1)],
    ] },
    ...(concern.length ? [{ t: 'warn', text: `Unusual stool colours in the last 30 days: ${concern.map((n) => `${POO_COLOURS.find((c) => c.id === n.colour)?.label || n.colour} (${d8(n.t)})`).join(', ')}` }] : []),
  ];
}

function medBlocks(d, since) {
  const meds = getState().meds;
  const doses = d.doses.filter((x) => x.t >= since).sort((a, b) => b.t - a.t);
  return [
    { t: 'h', text: 'Medicines given' },
    doses.length
      ? { t: 'table', head: ['Date & time', 'Medicine', 'Dose', 'Note'], rows: doses.map((x) => [dt(x.t), meds.find((m) => m.id === x.medId)?.name || x.medName || 'Medicine', (() => { const m = meds.find((mm) => mm.id === x.medId); return m && x.dose ? fmtDoseAmt(m, x.dose) : `${x.dose || ''} ${x.unit || ''}`.trim(); })(), x.note || '']) }
      : { t: 'p', text: 'None recorded in this period.' },
  ];
}

function illnessBlocks(d, since) {
  const ills = d.illnesses.filter((i) => (i.end || Date.now()) >= since);
  const reads = d.readings.filter((r) => r.t >= since).sort((a, b) => b.t - a.t);
  const sick = (d.sick || []).filter((x) => x.t >= since).sort((a, b) => b.t - a.t);
  return [
    { t: 'h', text: 'Illness, temperature & symptoms' },
    ...(ills.length ? [{ t: 'table', head: ['Illness', 'Started', 'Ended', 'Notes'], rows: ills.map((i) => [i.name, d8(i.start), i.end ? d8(i.end) : 'Ongoing', i.notes || '']) }] : []),
    reads.length
      ? { t: 'table', head: ['Date & time', 'Temp', 'Severity (1-5)', 'Mood', 'Symptoms', 'Note'], rows: reads.map((r) => [dt(r.t), r.temp ? `${r.temp.toFixed(1)} C${r.method ? ` (${r.method})` : ''}` : '', r.severity ?? '', r.mood || '', (r.symptoms || []).join(', '), r.note || '']) }
      : { t: 'p', text: 'No temperature or symptom checks recorded in this period.' },
    { t: 'h2', text: 'Being sick / vomiting' },
    sick.length
      ? { t: 'table', head: ['Date & time', 'Amount', 'Colour', 'Projectile', 'Note'], rows: sick.map((x) => [dt(x.t), SICK_AMOUNTS.find((a) => a.value === x.amount)?.label || '', SICK_COLOURS.find((c) => c.id === x.colour)?.label || '', x.projectile ? 'Yes' : '', x.note || '']) }
      : { t: 'p', text: 'None recorded in this period.' },
  ];
}

function allergyBlocks(d, foods) {
  const sm = solidsSummary(d, foods);
  return [
    { t: 'h', text: 'Weaning, allergens & reactions' },
    { t: 'p', text: `${sm.tried} different foods tried.` },
    { t: 'table', head: ['Allergen', 'Status'], rows: sm.allergens },
    ...(sm.reactions.length ? [{ t: 'warn', text: `Possible reactions logged: ${sm.reactions.map(([n, t]) => `${n} (${t})`).join(', ')}` }] : []),
  ];
}

export async function buildMedical(id, { days = 30 } = {}) {
  const d = childData(id);
  const foods = allFoods(getState().custom.customFoods);
  const since = Date.now() - days * DAY;
  return [
    ...header(d, 'Health summary', `For GP, health visitor, midwife or hospital - covering the last ${days} days`),
    ...growthBlocks(d),
    ...feedingBlocks(d, foods),
    ...sleepBlocks(d),
    ...nappyBlocks(d),
    ...medBlocks(d, since),
    ...illnessBlocks(d, since),
    ...knownAllergyBlocks(d, false),
    ...allergyBlocks(d, foods),
    { t: 'small', text: 'Generated by EveryCoo from parent-logged data. Averages are estimates, not clinical measurements. Centiles use the UK-WHO growth reference (WHO Child Growth Standards).' },
  ];
}

export async function buildCarer(id, { extra = '' } = {}) {
  const d = childData(id);
  const s = getState();
  const foods = allFoods(s.custom.customFoods);
  const fs = feedStats(d.feeds);
  const ss = sleepStats(d.sleeps, d.baby.birth);
  const wk = Date.now() - 14 * DAY;
  const milkFeeds = d.feeds.filter((f) => ['bottle', 'breast'].includes(f.type) && f.start > wk && !f.night);
  const meals = d.feeds.filter((f) => f.type === 'solids' && f.start > wk);
  const naps = d.sleeps.filter((x) => x.kind !== 'night' && x.start > wk && x.end);
  const bottles = d.feeds.filter((f) => f.type === 'bottle' && f.start > wk);
  const milkKinds = [...new Set(bottles.map((b) => (b.milk === 'cow' ? `Cows' milk (${COW_MILK.find((t) => t.id === b.milkTop)?.label || 'blue top'})` : MILK[b.milk] || 'Formula')))];
  const sm = solidsSummary(d, foods);
  const span = (arr, key) => Math.max(1, Math.min(14, (Date.now() - Math.min(...arr.map((x) => x[key]), Date.now())) / DAY));
  const napK = Math.max(1, Math.round(ss.napsPerDay || 0));
  const feedK = Math.max(1, Math.round(milkFeeds.length / span(milkFeeds, 'start')));
  const mealK = Math.max(1, Math.round(meals.length / span(meals, 'start')));
  const meds = s.meds.filter((m) => d.doses.some((x) => x.medId === m.id && x.t > wk));
  const words = d.milestones.filter((m) => m.word).map((m) => m.word);
  const ms = d.milestones.filter((m) => !m.word).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 12);
  const napLen = median(naps.map((n) => n.end - n.start));
  return [
    ...header(d, 'All about me', 'For nursery, childminder, school or anyone caring for me'),
    ...((d.allergies || []).some((a) => a.status !== 'outgrown') ? knownAllergyBlocks(d, true) : []),
    { t: 'h', text: 'My usual day' },
    { t: 'kv', rows: [
      ['I usually wake up around', minToHm(ss.wakeTime)],
      ['Nap times', typicalTimes(naps, 'start', napK).join(', ') || '-'],
      ['Naps usually last', napLen ? fmtDur(napLen) : '-'],
      ['Bedtime', minToHm(ss.bedtime)],
      ['Milk feeds', typicalTimes(milkFeeds, 'start', feedK).join(', ') || '-'],
      ['Milk', milkKinds.join(', ') || (fs.breastSessionsPerDay ? 'Breastfed' : '-')],
      ['Usual bottle', bottles.length ? ml(fs.bottleAvg) : '-'],
      ['Meals', typicalTimes(meals, 'start', mealK).join(', ') || '-'],
      ['Nappy changes per day', nappyStats(d.nappies).perDay.toFixed(0)],
    ] },
    { t: 'h', text: 'Food' },
    { t: 'kv', rows: [
      ['Foods I love', sm.loved.join(', ') || '-'],
      ['Foods I\'m not keen on', sm.disliked.join(', ') || '-'],
      ['Allergens I\'ve had', sm.allergens.filter(([, s2]) => s2 !== 'Not yet').map(([a]) => a).join(', ') || 'None yet'],
      ['Allergens not yet tried', sm.allergens.filter(([, s2]) => s2 === 'Not yet').map(([a]) => a).join(', ') || '-'],
    ] },
    ...(sm.reactions.length ? [{ t: 'warn', text: `POSSIBLE ALLERGIC REACTIONS: ${sm.reactions.map(([n, t]) => `${n} (${t})`).join(', ')}. Please avoid unless a parent says otherwise.` }] : []),
    { t: 'h', text: 'Medicines' },
    meds.length
      ? { t: 'table', head: ['Medicine', 'Usual dose', 'Minimum gap', 'Max in 24h', 'Last given'], rows: meds.map((m) => { const last = d.doses.filter((x) => x.medId === m.id).sort((a, b) => b.t - a.t)[0]; return [`${m.name}${m.kind === 'required' ? ' (required)' : ' (when needed)'}`, m.dose ? fmtDoseAmt(m, m.dose) + (m.strength ? ` (${m.strength} each)` : '') : 'See label', `${m.minGapH} h`, m.max24 ? String(m.max24) : '-', last ? dt(last.t) : '-']; }) }
      : { t: 'p', text: 'No medicines in the last 2 weeks.' },
    { t: 'h', text: 'Talking & development' },
    { t: 'kv', rows: [
      ['Words I say', words.join(', ') || '-'],
      ...ms.map((m) => [CATEGORIES.find((c) => c.id === m.cat)?.label || 'Milestone', `${m.title}${m.date ? ` (${isoD(m.date)})` : ''}`]),
    ] },
    ...(extra.trim() ? [{ t: 'h', text: 'Notes from my parents' }, { t: 'p', text: extra.trim() }] : []),
    { t: 'small', text: 'Typical times are worked out from the last 2 weeks of logs in EveryCoo.' },
  ];
}

export async function buildFull(id) {
  const d = childData(id);
  const s = getState();
  const foods = allFoods(s.custom.customFoods);
  const meds = s.meds;
  const feeds = d.feeds.slice().sort((a, b) => b.start - a.start);
  return [
    ...header(d, 'Full record', 'Everything logged in EveryCoo'),
    ...growthBlocks(d),
    ...feedingBlocks(d, foods),
    ...sleepBlocks(d),
    ...nappyBlocks(d),
    ...knownAllergyBlocks(d, false),
    ...allergyBlocks(d, foods),
    { t: 'h', text: `All feeds (${feeds.length})` },
    { t: 'table', head: ['Date & time', 'Type', 'Details', 'Note'], rows: feeds.map((f) => { const [a, b] = feedText(f, foods); return [dt(f.start) + (f.night ? ' (night)' : ''), a, b, f.note || '']; }) },
    { t: 'h', text: `All sleep (${d.sleeps.length})` },
    { t: 'table', head: ['Start', 'End', 'Length', 'Type'], rows: d.sleeps.map((x) => [dt(x.start), x.end ? dt(x.end) : 'Asleep', x.end ? fmtDur(x.end - x.start) : '', x.kind === 'night' ? 'Night' : 'Nap']) },
    { t: 'h', text: `All nappies (${d.nappies.length})` },
    { t: 'table', head: ['Date & time', 'Kind', 'Colour', 'Consistency', 'Notes'], rows: d.nappies.map((n) => [dt(n.t), n.kind, POO_COLOURS.find((c) => c.id === n.colour)?.label || '', n.consistency || '', [n.bypass && 'bypassed', n.rash && 'rash', n.note].filter(Boolean).join(', ')]) },
    ...medBlocks(d, 0),
    ...illnessBlocks(d, 0),
    { t: 'h', text: 'Milestones' },
    { t: 'table', head: ['Date', 'Category', 'Milestone', 'Note'], rows: d.milestones.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((m) => [isoD(m.date) || 'Not sure', CATEGORIES.find((c) => c.id === m.cat)?.label || m.cat, m.word ? `${m.title}: "${m.word}"` : m.title, m.note || '']) },
    { t: 'small', text: `Medicines on file: ${meds.filter((m) => !m.deleted).map((m) => m.name).join(', ')}` },
  ];
}

// ---------- PDF ----------
// Standard PDF fonts only cover Latin-1, so emoji and fancy punctuation are swapped out.
const clean = (v) => String(v ?? '')
  .replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  .replace(/…/g, '...').replace(/·/g, '-').replace(/≈/g, '~').replace(/×/g, 'x')
  .replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ]/g, '').replace(/ {2,}/g, ' ');

export async function toPdf(blocks, baby) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const M = 14;
  const ACC = [124, 92, 191];
  let y = M;
  const need = (hgt) => { if (y + hgt > H - 16) { doc.addPage(); y = M; } };
  const para = (text, size = 10, style = 'normal', color = [40, 40, 50]) => {
    doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color);
    const lines = doc.splitTextToSize(clean(text), W - 2 * M);
    lines.forEach((ln) => { need(size * 0.45); doc.text(ln, M, y); y += size * 0.45; });
    y += 2;
  };
  const table = (head, body, kv) => {
    autoTable(doc, {
      startY: y, head: head ? [head.map(clean)] : undefined, body: body.map((r) => r.map(clean)),
      margin: { left: M, right: M }, theme: kv ? 'plain' : 'striped',
      styles: { fontSize: 9, cellPadding: 1.6, textColor: [40, 40, 50], overflow: 'linebreak' },
      headStyles: { fillColor: ACC, textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 242, 252] },
      columnStyles: kv ? { 0: { fontStyle: 'bold', cellWidth: 62 } } : {},
    });
    y = doc.lastAutoTable.finalY + 5;
  };
  for (const b of blocks) {
    if (b.t === 'title') {
      doc.setFillColor(...ACC); doc.rect(0, 0, W, 26, 'F');
      doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text(clean(b.text), M, 13);
      y = 22;
    } else if (b.t === 'sub') {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(255); doc.text(clean(b.text), M, 20); y = 34;
    } else if (b.t === 'h') { need(14); y += 2; para(b.text, 13, 'bold', ACC); doc.setDrawColor(...ACC); doc.line(M, y - 3, W - M, y - 3); y += 1; }
    else if (b.t === 'h2') { need(10); para(b.text, 11, 'bold'); }
    else if (b.t === 'p') para(b.text);
    else if (b.t === 'small') { y += 2; para(b.text, 8, 'italic', [110, 110, 120]); }
    else if (b.t === 'warn') {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
      const lines = doc.splitTextToSize(clean(b.text), W - 2 * M - 6);
      const hh = lines.length * 4.5 + 4; need(hh);
      doc.setFillColor(255, 236, 240); doc.setDrawColor(224, 69, 123); doc.roundedRect(M, y - 3, W - 2 * M, hh, 2, 2, 'FD');
      doc.setTextColor(150, 20, 60); doc.text(lines, M + 3, y + 1.5); y += hh + 2;
    } else if (b.t === 'kv') table(null, b.rows, true);
    else if (b.t === 'table') { if (b.rows.length) table(b.head, b.rows); }
    else if (b.t === 'chart') {
      const png = await chartPng(b.measure, baby, childData(baby.id).growth);
      if (png) {
        const iw = W - 2 * M, ih = iw * (300 / 520);
        need(ih + 8); para(b.label, 10, 'bold');
        doc.addImage(png, 'JPEG', M, y, iw, ih); y += ih + 4;
      }
    }
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFontSize(8); doc.setTextColor(140); doc.setFont('helvetica', 'normal');
    doc.text(clean(`${baby.name || 'Baby'} - EveryCoo - page ${i} of ${n}`), W / 2, H - 8, { align: 'center' });
  }
  return doc.output('blob');
}

// ---------- CSV ----------
const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function buildCsv(id) {
  const d = childData(id);
  const s = getState();
  const foods = allFoods(s.custom.customFoods);
  const rows = [['Child', 'Type', 'Start', 'End', 'Duration (min)', 'Amount (ml)', 'Details', 'Notes']];
  const nm = d.baby.name || '';
  const iso = (t) => (t ? new Date(t).toISOString() : '');
  d.feeds.forEach((f) => { const [a, b] = feedText(f, foods); rows.push([nm, a, iso(f.start), iso(f.end), f.type === 'breast' ? Math.round(((f.durL || 0) + (f.durR || 0)) / 60) : f.pumpMin || '', f.amount || '', b, f.note || '']); });
  d.sleeps.forEach((x) => rows.push([nm, x.kind === 'night' ? 'Night sleep' : 'Nap', iso(x.start), iso(x.end), x.end ? Math.round((x.end - x.start) / MIN) : '', '', '', x.note || '']));
  d.nappies.forEach((n) => rows.push([nm, `Nappy (${n.kind})`, iso(n.t), '', '', '', [POO_COLOURS.find((c) => c.id === n.colour)?.label, n.consistency, n.bypass && 'bypassed'].filter(Boolean).join('; '), n.note || '']));
  d.doses.forEach((x) => rows.push([nm, 'Medicine', iso(x.t), '', '', '', `${s.meds.find((m) => m.id === x.medId)?.name || x.medName || ''} ${x.dose || ''} ${x.unit || ''}`.trim(), x.note || '']));
  d.readings.forEach((r) => rows.push([nm, 'Temperature / symptoms', iso(r.t), '', '', '', [r.temp && `${r.temp} C`, r.severity && `severity ${r.severity}`, r.mood && `mood ${r.mood}`, ...(r.symptoms || [])].filter(Boolean).join('; '), r.note || '']));
  (d.sick || []).forEach((x) => rows.push([nm, 'Sick', iso(x.t), '', '', '', [x.amount, SICK_COLOURS.find((c) => c.id === x.colour)?.label, x.projectile && 'projectile'].filter(Boolean).join('; '), x.note || '']));
  d.growth.forEach((g) => rows.push([nm, 'Growth', iso(g.t), '', '', '', [g.weight && `${g.weight} kg`, g.length && `${g.length} cm`, g.head && `head ${g.head} cm`].filter(Boolean).join('; '), g.note || '']));
  d.milestones.forEach((m) => rows.push([nm, 'Milestone', m.date || 'not sure', '', '', '', m.word ? `${m.title}: ${m.word}` : m.title, m.note || '']));
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
