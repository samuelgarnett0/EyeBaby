// Tolerant importer for Huckleberry CSV exports (and similar baby-tracker CSVs).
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

export function parseDate(v) {
  if (!v) return null;
  v = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) { const t = Date.parse(v.replace(' ', 'T')); if (!isNaN(t)) return t; }
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})[ ,T]*(\d{1,2})?:?(\d{2})?(?::(\d{2}))?\s*(am|pm)?/i);
  if (m) {
    let [, a, b, y, hh = '0', mm = '0', ss = '0', ap] = m;
    a = +a; b = +b; y = +y; if (y < 100) y += 2000;
    // Huckleberry is US-first (M/D/Y). If the first number can't be a month, it's D/M/Y.
    let mon = a, day = b;
    if (a > 12) { day = a; mon = b; }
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

const pick = (header, ...names) => header.findIndex((h) => names.some((n) => h === n || h.includes(n)));

export function mapHuckleberry(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('That file looks empty.');
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const iType = pick(header, 'type', 'activity', 'event');
  const iStart = pick(header, 'start', 'time', 'date');
  const iEnd = pick(header, 'end');
  const iDur = pick(header, 'duration', 'length');
  const iNote = pick(header, 'note', 'comment');
  if (iType < 0 || iStart < 0) throw new Error('Couldn\'t find "Type" and "Start" columns – is this a Huckleberry CSV export?');

  const out = { feeds: [], sleeps: [], nappies: [], growth: [], readings: [], doses: [], medNames: {}, skipped: 0 };
  rows.slice(1).forEach((r) => {
    const type = (r[iType] || '').trim().toLowerCase();
    const start = parseDate(r[iStart]);
    if (!start) { out.skipped++; return; }
    let end = iEnd >= 0 ? parseDate(r[iEnd]) : null;
    const dur = iDur >= 0 ? parseDurMin(r[iDur]) : null;
    if (!end && dur) end = start + dur * 60e3;
    const note = iNote >= 0 ? (r[iNote] || '').trim() : '';
    const rest = r.filter((_, i) => ![iType, iStart, iEnd, iDur, iNote].includes(i)).join(' | ');
    const all = `${rest} ${note}`;
    const low = all.toLowerCase();
    const base = { id: uid(), start, note, imported: 'huckleberry' };

    if (/sleep|nap/.test(type)) {
      const h = new Date(start).getHours();
      const long = end && end - start > 4 * 3600e3;
      out.sleeps.push({ id: uid(), start, end: end || start + 30 * 60e3, kind: long || h >= 19 || h < 5 ? 'night' : 'nap', note, imported: 'huckleberry' });
    } else if (/pump/.test(type)) {
      const amt = amountMl(all) || 0;
      out.feeds.push({ ...base, type: 'pump', amount: amt, amountL: Math.round(amt / 2), amountR: amt - Math.round(amt / 2), end: end || start + 15 * 60e3, pumpMin: end ? Math.round((end - start) / 60e3) : 15 });
    } else if (/solid|food|meal/.test(type)) {
      const foods = rest.split(/[|,;]/).map((x) => x.trim()).filter((x) => x && !/^\d/.test(x) && x.length < 40);
      out.feeds.push({ ...base, type: 'solids', items: [], food: foods.length ? foods : ['Food'] });
    } else if (/feed|bottle|nurs|breast/.test(type)) {
      const amt = amountMl(all);
      const isBottle = /bottle|formula/.test(type + low) || (amt && !/breast\b(?! milk)|nurs/.test(type));
      if (isBottle && amt) {
        const milk = /formula/.test(low) && /breast/.test(low) ? 'mixed' : /breast/.test(low) ? 'breast' : /cow|whole milk/.test(low) ? 'cow' : 'formula';
        out.feeds.push({ ...base, type: 'bottle', milk, amount: amt, ...(milk === 'cow' ? { milkTop: 'blue' } : {}) });
      } else {
        const s = sideMins(all);
        let L = s.L, R = s.R;
        if (!L && !R) { const tot = dur || (end ? (end - start) / 60e3 : 0); if (/right/.test(low)) R = tot; else L = tot; }
        const durL = Math.round(L * 60), durR = Math.round(R * 60);
        out.feeds.push({ ...base, type: 'breast', durL, durR, end: end || start + (durL + durR) * 1000, lastSide: durR && !/left$/.test(low) ? 'R' : 'L' });
      }
    } else if (/diaper|nappy|potty/.test(type)) {
      const wet = /pee|wet|urine/.test(low), dirty = /poo|dirty|bm|stool/.test(low) || /both|mixed/.test(low);
      const kind = /both|mixed/.test(low) || (wet && dirty) ? 'mixed' : dirty ? 'dirty' : /dry/.test(low) ? 'dry' : 'wet';
      const colMap = [['yellow', 'yellow'], ['mustard', 'mustard'], ['green', 'green'], ['brown', 'brown'], ['black', 'black'], ['red', 'red'], ['white', 'white'], ['orange', 'orange']];
      const colour = colMap.find(([k]) => low.includes(k))?.[1] || null;
      out.nappies.push({ id: uid(), t: start, kind, wet: kind === 'wet' || kind === 'mixed' ? 'medium' : null, amount: kind === 'dirty' || kind === 'mixed' ? 'medium' : null, colour, consistency: null, bypass: /leak|blowout|bypass/.test(low), note, imported: 'huckleberry' });
    } else if (/growth|weight|height|length|head/.test(type)) {
      const kg = (() => { const m = all.match(/(\d+(?:\.\d+)?)\s*kg/i); if (m) return +m[1]; const lb = all.match(/(\d+(?:\.\d+)?)\s*lb/i), oz = all.match(/(\d+(?:\.\d+)?)\s*oz/i); return lb ? +(+lb[1] * 0.4536 + (oz ? +oz[1] * 0.02835 : 0)).toFixed(2) : null; })();
      const cms = [...all.matchAll(/(\d+(?:\.\d+)?)\s*(cm|in)\b/gi)].map((m) => (m[2].toLowerCase() === 'in' ? +(+m[1] * 2.54).toFixed(1) : +m[1]));
      const head = /head/.test(low) ? cms.pop() : null;
      out.growth.push({ id: uid(), t: start, weight: kg, length: cms[0] || null, head: head || null, note, imported: 'huckleberry' });
    } else if (/temp/.test(type)) {
      const m = all.match(/(\d{2,3}(?:\.\d+)?)\s*°?\s*([cf])?/i);
      if (m) {
        let c = +m[1]; if ((m[2] || '').toLowerCase() === 'f' || c > 50) c = (c - 32) * 5 / 9;
        out.readings.push({ id: uid(), t: start, temp: +c.toFixed(2), severity: c >= 38 ? 3 : 1, symptoms: [], note, illnessId: null, imported: 'huckleberry' });
      } else out.skipped++;
    } else if (/med/.test(type)) {
      const name = (rest.split('|').map((x) => x.trim()).find((x) => x && !/^\d/.test(x)) || 'Medicine').slice(0, 40);
      const dm = all.match(/(\d+(?:\.\d+)?)\s*(ml|mg|drops?|tablets?)/i);
      out.medNames[name.toLowerCase()] = name;
      out.doses.push({ id: uid(), medName: name, t: start, dose: dm ? dm[1] : '', unit: dm ? dm[2].toLowerCase() : 'ml', note, imported: 'huckleberry' });
    } else out.skipped++;
  });
  return out;
}
