// The NHS routine childhood vaccination schedule (England), from nhs.uk "NHS vaccinations and when to have
// them" as of December 2026 – including the 2025/26 changes (MMRV, and the 18-month appointment).
// Some vaccines depend on when the child was born; those rules are applied per child below.
const NHS = 'https://www.nhs.uk/vaccinations/';

export const VACCINES = {
  '6in1': { name: '6-in-1 vaccine', protects: 'diphtheria, hepatitis B, Hib, polio, tetanus and whooping cough', url: `${NHS}6-in-1-vaccine/`, how: 'injection' },
  rota: { name: 'Rotavirus vaccine', protects: 'rotavirus, a common cause of sickness and diarrhoea', url: `${NHS}rotavirus-vaccine/`, how: 'drops in the mouth' },
  menb: { name: 'MenB vaccine', protects: 'meningococcal group B (meningitis and sepsis)', url: `${NHS}menb-vaccine-for-children/`, how: 'injection' },
  pcv: { name: 'Pneumococcal vaccine', protects: 'pneumococcal infections such as pneumonia and meningitis', url: `${NHS}pneumococcal-vaccine/`, how: 'injection' },
  mmrv: { name: 'MMRV vaccine', protects: 'measles, mumps, rubella and chickenpox', url: `${NHS}mmrv-vaccine/`, how: 'injection' },
  mmr: { name: 'MMR vaccine', protects: 'measles, mumps and rubella', url: `${NHS}mmr-vaccine/`, how: 'injection' },
  hibmenc: { name: 'Hib/MenC vaccine', protects: 'Hib and meningitis C', url: `${NHS}hib-menc-vaccine/`, how: 'injection' },
  flu: { name: "Children's flu vaccine", protects: 'flu', url: `${NHS}child-flu-vaccine/`, how: 'nasal spray' },
  '4in1': { name: '4-in-1 pre-school booster', protects: 'diphtheria, tetanus, whooping cough and polio', url: `${NHS}4-in-1-preschool-booster-vaccine/`, how: 'injection' },
  hpv: { name: 'HPV vaccine', protects: 'HPV, which can cause some cancers and genital warts', url: `${NHS}hpv-vaccine/`, how: 'injection' },
  tdipv: { name: 'Td/IPV (3-in-1 teenage booster)', protects: 'tetanus, diphtheria and polio', url: `${NHS}td-ipv-vaccine-3-in-1-teenage-booster/`, how: 'injection' },
  menacwy: { name: 'MenACWY vaccine', protects: 'meningitis and sepsis (groups A, C, W and Y)', url: `${NHS}menacwy-vaccine/`, how: 'injection' },
  // offered to some babies only
  bcg: { name: 'BCG (TB) vaccine', protects: 'tuberculosis', url: `${NHS}bcg-vaccine-for-tuberculosis-tb/`, how: 'injection', extra: true },
  hepb: { name: 'Hepatitis B vaccine', protects: 'hepatitis B', url: `${NHS}hepatitis-b-vaccine/`, how: 'injection', extra: true },
};

const ord = (n) => ['', '1st', '2nd', '3rd', '4th'][n] || `${n}th`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const plus = (birth, { w = 0, m = 0, y = 0 }) => { const d = fromIso(birth); d.setFullYear(d.getFullYear() + y); d.setMonth(d.getMonth() + m); d.setDate(d.getDate() + w * 7); return d.getTime(); };

/** This child's appointments, oldest first: [{ key, label, due, shots: [{ id, v, dose }] }]. */
export function scheduleFor(birth) {
  if (!birth) return [];
  const b = birth;   // ISO date, compared as text
  const on = (iso) => b >= iso;
  const shot = (appt, v, dose) => ({ id: `${appt}:${v}`, v, dose });
  const out = [];
  out.push({ key: '8w', label: '8 weeks', due: plus(b, { w: 8 }), shots: [shot('8w', '6in1', 1), shot('8w', 'rota', 1), shot('8w', 'menb', 1)] });
  out.push({ key: '12w', label: '12 weeks', due: plus(b, { w: 12 }), shots: [shot('12w', '6in1', 2), shot('12w', 'menb', 2), shot('12w', 'rota', 2)] });
  out.push({ key: '16w', label: '16 weeks', due: plus(b, { w: 16 }), shots: [shot('16w', '6in1', 3), shot('16w', 'pcv', 1)] });
  const one = [shot('1y', 'pcv', 2), shot('1y', 'menb', 3)];
  if (on('2025-01-01')) one.unshift(shot('1y', 'mmrv', 1));
  else one.unshift(shot('1y', 'mmr', 1));
  if (!on('2024-07-01')) one.push(shot('1y', 'hibmenc', 1));
  out.push({ key: '1y', label: '1 year', due: plus(b, { y: 1 }), shots: one });
  if (on('2024-07-01')) {
    out.push({ key: '18m', label: '18 months', due: plus(b, { m: 18 }), shots: [shot('18m', '6in1', 4), shot('18m', 'mmrv', on('2025-01-01') ? 2 : 1)] });
  }
  const pre = [shot('3y4m', '4in1', 1)];
  if (!on('2024-07-01')) pre.push(on('2022-09-01') ? shot('3y4m', 'mmrv', 1) : shot('3y4m', 'mmr', 2));
  out.push({ key: '3y4m', label: '3 years 4 months', due: plus(b, { y: 3, m: 4 }), shots: pre });
  // flu every autumn from age 2 until the end of Year 11 (roughly age 16)
  const born = fromIso(b);
  for (let y = born.getFullYear() + 2; y <= born.getFullYear() + 16; y++) {
    const ageAug = y - born.getFullYear() - (born.getMonth() > 7 ? 1 : 0);
    if (ageAug < 2 || ageAug > 15) continue;
    out.push({ key: `flu${y}`, label: `Flu ${y}`, due: new Date(y, 9, 1).getTime(), flu: true, shots: [shot(`flu${y}`, 'flu', 0)] });
  }
  out.push({ key: '12y', label: '12 to 13 years', due: plus(b, { y: 12 }), shots: [shot('12y', 'hpv', 1)] });
  out.push({ key: '14y', label: '14 years', due: plus(b, { y: 14 }), shots: [shot('14y', 'tdipv', 1), shot('14y', 'menacwy', 1)] });
  return out.sort((x, y) => x.due - y.due);
}

export const doseLabel = (s) => (s.dose ? `${ord(s.dose)} dose` : 'yearly');

/** Where each appointment stands for this child. */
export function vaxStatus(birth, given = [], now = Date.now()) {
  const done = new Set(given.map((g) => g.vid));
  return scheduleFor(birth).map((a) => {
    const got = a.shots.filter((s) => done.has(s.id)).length;
    const state = got === a.shots.length ? 'done' : got ? 'part' : a.due <= now ? (now - a.due > 28 * 864e5 ? 'overdue' : 'due') : 'upcoming';
    return { ...a, got, state };
  });
}

/** MenB at 8 and 12 weeks: the NHS advises 3 doses of infant paracetamol afterwards. */
export const needsParacetamol = (apptKey) => apptKey === '8w' || apptKey === '12w';

export const REACTIONS = [
  { value: 'none', label: 'No problems', emoji: '😊' },
  { value: 'sore', label: 'Sore or swollen leg', emoji: '🦵' },
  { value: 'temp', label: 'High temperature', emoji: '🌡️' },
  { value: 'grizzly', label: 'Unsettled', emoji: '😣' },
  { value: 'sleepy', label: 'Sleepy', emoji: '😴' },
  { value: 'feeding', label: 'Off their feeds', emoji: '🍼' },
  { value: 'tummy', label: 'Upset tummy', emoji: '💩' },
];
