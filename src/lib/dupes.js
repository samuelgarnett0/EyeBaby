// Spotting repeats when entries come in from another phone or a backup.
// exact – clearly the same thing (same kind, same amount, within 2 minutes): skipped without asking.
// maybe – close enough that it could be the same feed / nappy / dose logged twice: the parent decides.
const MIN = 60e3;
const LOGS = ['feeds', 'sleeps', 'nappies', 'doses', 'sick', 'baths'];
const close = (a, b, m) => a != null && b != null && Math.abs(a - b) <= m * MIN;
const num = (v) => (v === '' || v == null ? null : +v);
const same = (a, b, tol = 0) => (num(a) == null && num(b) == null) || (num(a) != null && num(b) != null && Math.abs(num(a) - num(b)) <= tol);

function judge(coll, x, y) {
  if (coll === 'feeds') {
    if (x.type !== y.type || !close(x.start, y.start, 15)) return null;
    const exact = close(x.start, y.start, 2) && same(x.amount, y.amount) && same(x.end && x.end - x.start, y.end && y.end - y.start, 60e3) && same(x.durL, y.durL, 60) && same(x.durR, y.durR, 60);
    return exact ? 'exact' : 'maybe';
  }
  if (coll === 'nappies') {
    if (!close(x.t, y.t, 10)) return null;
    return x.kind === y.kind && close(x.t, y.t, 2) ? 'exact' : 'maybe';
  }
  if (coll === 'sleeps') {
    const ov = x.start < (y.end || Date.now()) && y.start < (x.end || Date.now());
    if (!close(x.start, y.start, 15) && !ov) return null;
    return close(x.start, y.start, 2) && (x.end && y.end ? close(x.end, y.end, 2) : !x.end && !y.end) ? 'exact' : 'maybe';
  }
  if (coll === 'doses') {
    if (x.medId !== y.medId || !close(x.t, y.t, 30)) return null;
    return close(x.t, y.t, 2) && String(x.dose ?? '') === String(y.dose ?? '') ? 'exact' : 'maybe';
  }
  if (coll === 'sick' || coll === 'baths') {
    if (!close(x.t, y.t, 10)) return null;
    return close(x.t, y.t, 2) ? 'exact' : 'maybe';
  }
  return null;
}

const boxOf = (s, child) => (child === s.baby.id ? s : s.profiles?.[child]);

/** incoming: [{ id, coll, child, data }] → { exact: [id], maybe: [{ id, coll, child, data, match }] } */
export function findDupes(incoming, s) {
  const exact = [], maybe = [];
  incoming.forEach((c) => {
    if (!LOGS.includes(c.coll) || !c.child) return;
    const box = boxOf(s, c.child);
    if (!box) return;
    let best = null;
    for (const y of box[c.coll] || []) {
      if (y.id === c.data.id) continue;
      const v = judge(c.coll, c.data, y);
      if (v === 'exact') { best = { v, y }; break; }
      if (v && !best) best = { v, y };
    }
    if (!best) return;
    if (best.v === 'exact') exact.push(c.id);
    else maybe.push({ ...c, match: best.y });
  });
  return { exact, maybe };
}
