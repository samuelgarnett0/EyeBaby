// Tolerant importer for Huckleberry CSV exports and other baby-tracker CSVs (Baby Tracker, Glow, Baby Connect,
// Nara, Baby Daybook, Hatch, Sprout, or a home-made spreadsheet).
// Huckleberry's columns vary between versions, so we look at the header names
// loosely and scan every text cell for amounts, durations, sides and nappy types.
import { uid } from './store.js';

const OZ = 29.5735;

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',' || c === ';' && !text.includes(',')) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

export function parseDate(v, dayFirst = null) {
  if (!v) return null;
  v = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) { const t = Date.parse(v.replace(' ', 'T')); if (!isNaN(t)) return t; }
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})[ ,T]*(\d{1,2})?:?(\d{2})?(?::(\d{2}))?\s*(am|pm)?/i);
  if (m) {
    let [, a, b, y, hh = '0', mm = '0', ss = '0', ap] = m;
    a = +a; b = +b; y = +y; if (y < 100) y += 2000;
    // Huckleberry is US-first (M/D/Y). If the first number can't be a month, it's D/M/Y.
    let mon = a, day = b;
    if (a > 12 || (dayFirst && b <= 12)) { day = a; mon = b; }
    let h = +hh;
    if (ap) { ap = ap.toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; }
    return new Date(y, mon - 1, day, h, +mm, +ss).getTime();
  }
  const t = Date.parse(v);
  return isNaN(t) ? null : t;
}

/** "01:20" → 80 min, "1h 20m" → 80, "45 min" → 45, "0:45:00" → 45 */
export function parseDurMin(v) {
  if (!v) return null;
  v = String(v).trim().toLowerCase();
  let m = v.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (m) return m[3] != null ? +m[1] * 60 + +m[2] + +m[3] / 60 : +m[1] * 60 + +m[2];
  const h = v.match(/(\d+(?:\.\d+)?)\s*h/), mi = v.match(/(\d+(?:\.\d+)?)\s*m(?!l)/), s = v.match(/(\d+)\s*s/);
  if (h || mi || s) return (h ? +h[1] * 60 : 0) + (mi ? +mi[1] : 0) + (s ? +s[1] / 60 : 0);
  if (/^\d+(\.\d+)?$/.test(v)) return +v;
  return null;
}

const amountMl = (s) => {
  const m = s.match(/(\d+(?:[.,]\d+)?)\s*(ml|oz|fl ?oz)\b/i);
  if (!m) return null;
  const n = +m[1].replace(',', '.');
  return /oz/i.test(m[2]) ? Math.round(n * OZ) : Math.round(n);
};

function sideMins(s) {
  const out = { L: 0, R: 0 };
  const re = /(\d+(?::\d{2})?(?:\s*h)?(?:\s*\d+)?\s*(?:m|min|mins)?)\s*(?:\(|\s)*(left|right|l|r)\b|(left|right|l|r)\b\s*[:=-]?\s*(\d+(?::\d{2})?\s*(?:m|min|mins)?)/gi;
  let m;
  while ((m = re.exec(s))) {
    const side = (m[2] || m[3]).toLowerCase().startsWith('l') ? 'L' : 'R';
    const d = parseDurMin(m[1] || m[4]);
    if (d) out[side] += d;
  }
  return out;
}

// Common UK/US baby medicines, so misspellings ("Omperazole") and variants ("Omeprazole MUPS") land on one medicine.
const KNOWN_MEDS = [
  { name: 'Omeprazole', ingredient: 'omeprazole', kind: 'required', minGapH: 20, max24: 1, mine: true },
  { name: 'Esomeprazole', ingredient: 'esomeprazole', kind: 'required', minGapH: 20, max24: 1, mine: true },
  { name: 'Lansoprazole', ingredient: 'lansoprazole', kind: 'required', minGapH: 20, max24: 1, mine: true },
  { name: 'Ranitidine', ingredient: 'ranitidine', kind: 'required', minGapH: 8, max24: 3, mine: true },
  { name: 'Gaviscon', ingredient: 'alginate', kind: 'prn', minGapH: 2, max24: 6 },
  { name: 'Calpol', ingredient: 'paracetamol', kind: 'prn', minGapH: 4, max24: 4 },
  { name: 'Paracetamol', ingredient: 'paracetamol', kind: 'prn', minGapH: 4, max24: 4 },
  { name: 'Nurofen', ingredient: 'ibuprofen', kind: 'prn', minGapH: 6, max24: 3 },
  { name: 'Calprofen', ingredient: 'ibuprofen', kind: 'prn', minGapH: 6, max24: 3 },
  { name: 'Ibuprofen', ingredient: 'ibuprofen', kind: 'prn', minGapH: 6, max24: 3 },
  { name: 'Infacol', ingredient: 'simeticone', kind: 'prn', minGapH: 0, max24: 0 },
  { name: 'Dentinox', ingredient: 'simeticone', kind: 'prn', minGapH: 0, max24: 0 },
  { name: 'Colief', ingredient: 'lactase', kind: 'prn', minGapH: 0, max24: 0 },
  { name: 'Piriton', ingredient: 'chlorphenamine', kind: 'prn', minGapH: 4, max24: 4 },
  { name: 'Cetirizine', ingredient: 'cetirizine', kind: 'prn', minGapH: 20, max24: 1 },
  { name: 'Dioralyte', ingredient: 'rehydration salts', kind: 'prn', minGapH: 0, max24: 0 },
  { name: 'Vitamin D', ingredient: 'vitamin d', kind: 'required', minGapH: 20, max24: 1 },
  { name: 'Abidec', ingredient: 'multivitamin', kind: 'required', minGapH: 20, max24: 1 },
];

function editDist(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** "Omperazole " / "Omeprazole MUPS" → the Omeprazole entry; unknown names are tidied and kept. */
export function knownMed(raw) {
  const words = raw.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 3);
  for (const k of KNOWN_MEDS) {
    const kn = k.name.toLowerCase().replace(/ /g, '');
    if (raw.toLowerCase().replace(/\s/g, '').includes(kn)) return k;
    if (words.some((w) => editDist(w, kn) <= (kn.length > 7 ? 2 : 1))) return k;
  }
  return null;
}

const pick = (header, ...names) => header.findIndex((h) => names.some((n) => h === n || h.includes(n)));

/** Day/month order for a column of dates: true = D/M/Y, false = M/D/Y, null = can't tell (assume M/D). */
export function guessDayFirst(values) {
  let dm = 0, md = 0;
  values.forEach((v) => {
    const m = String(v || '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/);
    if (!m) return;
    if (+m[1] > 12) dm++;
    else if (+m[2] > 12) md++;
  });
  return dm > md ? true : md > dm ? false : null;
}

/**
 * opts.source – app it came from (stored on each entry); opts.hint – the file's name, for apps that
 * export one CSV per kind of entry (Nursing.csv, Diaper.csv…) with no "type" column.
 */
export function mapHuckleberry(text, opts = {}) {
  const src = opts.source || 'huckleberry';
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('That file looks empty.');
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const hint = (opts.hint || '').toLowerCase().replace(/\.[a-z]+$/, '');
  let iType = pick(header, 'type', 'activity', 'event', 'category', 'record');
  let iStart = pick(header, 'start', 'begin', 'time', 'date');
  // separate "Date" and "Time" columns
  const iD = header.indexOf('date'), iT = header.findIndex((h) => h === 'time' || h === 'start time');
  const both = iD >= 0 && iT >= 0 && iD !== iT;
  if (both) iStart = iD;
  const iEnd = pick(header, 'end', 'finish', 'stop');
  const iDur = pick(header, 'duration', 'length', 'minutes');
  const iNote = pick(header, 'note', 'comment', 'memo');
  if (iStart < 0) throw new Error('Couldn\'t find a date or start time column in that file.');
  if (iType < 0 && !hint) throw new Error('Couldn\'t tell what kind of entries these are – there\'s no "Type" column. Rename the file after what\'s in it (e.g. feeds.csv, sleep.csv) and try again.');
  const dayFirst = opts.dayFirst ?? guessDayFirst(rows.slice(1).map((r) => r[iStart]));
  const when = (r, i) => parseDate(both && i === iD ? `${r[iD]} ${r[iT]}` : r[i], dayFirst);

  const out = { feeds: [], sleeps: [], nappies: [], growth: [], readings: [], doses: [], medNames: {}, medMeta: {}, skipped: 0, zeroFeeds: 0 };
  rows.slice(1).forEach((r) => {
    const type = `${iType >= 0 ? (r[iType] || '').trim().toLowerCase() : ''} ${iType < 0 ? hint : ''}`.trim();
    const start = when(r, iStart);
    if (!start) { out.skipped++; return; }
    let end = iEnd >= 0 ? parseDate(r[iEnd], dayFirst) : null;
    const dur = iDur >= 0 ? parseDurMin(r[iDur]) : null;
    if (!end && dur) end = start + dur * 60e3;
    const note = iNote >= 0 ? (r[iNote] || '').trim() : '';
    const rest = r.filter((_, i) => ![iType, iStart, iEnd, iNote, both ? iT : -9].includes(i) && !(i === iDur && dur)).join(' | ');
    const all = `${rest} ${note}`;
    const low = all.toLowerCase();
    const base = { id: uid(), start, note, imported: src };

    if (/sleep|nap\b/.test(type)) {
      const h = new Date(start).getHours();
      const long = end && end - start > 4 * 3600e3;
      out.sleeps.push({ id: uid(), start, end: end || start + 30 * 60e3, kind: long || h >= 19 || h < 5 ? 'night' : 'nap', note, imported: src });
    } else if (/pump|express/.test(type)) {
      const amt = amountMl(all) || 0;
      out.feeds.push({ ...base, type: 'pump', amount: amt, amountL: Math.round(amt / 2), amountR: amt - Math.round(amt / 2), end: end || start + 15 * 60e3, pumpMin: end ? Math.round((end - start) / 60e3) : 15 });
    } else if (/solid|food|meal/.test(type)) {
      const foods = rest.split(/[|,;]/).map((x) => x.trim()).filter((x) => x && !/^\d/.test(x) && x.length < 40);
      out.feeds.push({ ...base, type: 'solids', items: [], food: foods.length ? foods : ['Food'] });
    } else if (/feed|bottle|nurs|breast|formula|milk/.test(type)) {
      const amt = amountMl(rest) ?? amountMl(note);
      if (amt === 0) { out.zeroFeeds++; return; }
      const isBottle = /bottle|formula/.test(type + low) || (amt && !/breast\b(?! milk)|nurs/.test(type));
      if (isBottle && amt) {
        const milk = /lactose|lacto-?free/.test(low) ? 'lactosefree' : /formula/.test(low) && /breast/.test(low) ? 'mixed' : /breast/.test(low) ? 'breast'
          : /cow|whole milk|semi|skimmed/.test(low) ? 'cow' : /\b(oat|soya?|goat|almond|coconut|pea) ?milk|\b(oat|soya|goat)\b/.test(low) ? 'other' : 'formula';
        const top = /gold|jersey|channel/.test(low) ? 'gold' : /semi/.test(low) ? 'green' : /skimmed/.test(low) ? 'red' : 'blue';
        out.feeds.push({ ...base, type: 'bottle', milk, amount: amt, ...(milk === 'cow' ? { milkTop: top } : {}) });
      } else {
        const s = sideMins(all);
        let L = s.L, R = s.R;
        if (!L && !R) { const tot = dur || (end ? (end - start) / 60e3 : 0); if (/right/.test(low)) R = tot; else L = tot; }
        const durL = Math.round(L * 60), durR = Math.round(R * 60);
        out.feeds.push({ ...base, type: 'breast', durL, durR, end: end || start + (durL + durR) * 1000, lastSide: durR && !/left$/.test(low) ? 'R' : 'L' });
      }
    } else if (/diaper|nappy|nappies|potty|pee|poo|toilet/.test(type)) {
      const wet = /pee|wet|urine/.test(low), dirty = /poo|dirty|bm|stool/.test(low) || /both|mixed/.test(low);
      const kind = /both|mixed/.test(low) || (wet && dirty) ? 'mixed' : dirty ? 'dirty' : /dry/.test(low) ? 'dry' : 'wet';
      const colMap = [['yellow', 'yellow'], ['mustard', 'mustard'], ['green', 'green'], ['brown', 'brown'], ['black', 'black'], ['red', 'red'], ['white', 'white'], ['orange', 'orange']];
      const colour = colMap.find(([k]) => low.includes(k))?.[1] || null;
      // Huckleberry writes sizes like "Both, pee:medium poo:small"
      const peeSz = low.match(/(?:pee|wet)\s*:\s*(small|medium|large)/)?.[1];
      const pooSz = low.match(/(?:poo|dirty)\s*:\s*(small|medium|large)/)?.[1];
      const wetAmt = kind === 'wet' || kind === 'mixed' ? ({ small: 'light', medium: 'medium', large: 'heavy' }[peeSz] || 'medium') : null;
      const amount = kind === 'dirty' || kind === 'mixed' ? (/blowout/.test(low) ? 'blowout' : pooSz || 'medium') : null;
      const CONS = [[/watery|diarr/, 'Watery'], [/loose|runny/, 'Runny'], [/seedy/, 'Seedy'], [/mucous|mucus/, 'Mucousy'], [/frothy/, 'Frothy'], [/pellet|hard/, 'Hard pellets'], [/formed|solid/, 'Formed'], [/mushy/, 'Mushy'], [/soft|pasty/, 'Soft / pasty']];
      const consistency = kind === 'wet' || kind === 'dry' ? null : CONS.find(([re]) => re.test(low))?.[1] || null;
      out.nappies.push({ id: uid(), t: start, kind, wet: wetAmt, amount, colour: kind === 'wet' ? null : colour, consistency, bypass: /leak|blowout|bypass/.test(low), note, imported: src });
    } else if (/growth|weight|height|length|head/.test(type)) {
      const kg = (() => { const m = all.match(/(\d+(?:\.\d+)?)\s*kg/i); if (m) return +m[1]; const lb = all.match(/(\d+(?:\.\d+)?)\s*lb/i), oz = all.match(/(\d+(?:\.\d+)?)\s*oz/i); return lb ? +(+lb[1] * 0.4536 + (oz ? +oz[1] * 0.02835 : 0)).toFixed(2) : null; })();
      const cms = [...all.matchAll(/(\d+(?:\.\d+)?)\s*(cm|in)\b/gi)].map((m) => (m[2].toLowerCase() === 'in' ? +(+m[1] * 2.54).toFixed(1) : +m[1]));
      const head = /head/.test(low) ? cms.pop() : null;
      out.growth.push({ id: uid(), t: start, weight: kg, length: cms[0] || null, head: head || null, note, imported: src });
    } else if (/temp/.test(type)) {
      const m = all.match(/(\d{2,3}(?:\.\d+)?)\s*°?\s*([cf])?/i);
      if (m) {
        let c = +m[1]; if ((m[2] || '').toLowerCase() === 'f' || c > 50) c = (c - 32) * 5 / 9;
        out.readings.push({ id: uid(), t: start, temp: +c.toFixed(2), severity: c >= 38 ? 3 : 1, symptoms: [], note, illnessId: null, imported: src });
      } else out.skipped++;
    } else if (/med|dose|vitamin/.test(type)) {
      const raw = (rest.split('|').map((x) => x.trim()).find((x) => x && !/^\d/.test(x)) || 'Medicine').slice(0, 40);
      const known = knownMed(raw);
      const name = known ? known.name : raw.replace(/\b\w/g, (c) => c.toUpperCase());
      const dm = rest.match(/(\d+(?:\.\d+)?)\s*(ml|mg|drops?|tablets?)/i) || note.match(/(\d+(?:\.\d+)?)\s*(ml|mg|drops?|tablets?)/i);
      out.medNames[name.toLowerCase()] = name;
      const meta = out.medMeta[name.toLowerCase()] ||= { ...(known || {}), spellings: new Set(), times: [], last: 0, lastDose: '' };
      meta.spellings.add(raw);
      const dd = new Date(start); meta.times.push(dd.getHours() * 60 + dd.getMinutes());
      if (start > meta.last && dm) { meta.last = start; meta.lastDose = dm[1]; }
      out.doses.push({ id: uid(), medName: name, t: start, dose: dm ? dm[1] : '', unit: dm ? dm[2].toLowerCase() : 'ml', note, imported: src });
    } else out.skipped++;
  });
  return out;
}
