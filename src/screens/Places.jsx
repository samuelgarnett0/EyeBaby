// Where a milestone happened – home, nursery, school… – shown as a small coloured pill.
export const PLACES = [
  { id: 'Home', icon: '🏠', colour: '#22c55e' },
  { id: 'Nursery', icon: '🏫', colour: '#f59e0b' },
  { id: 'School', icon: '🎒', colour: '#3b82f6' },
  { id: 'Childminder', icon: '🧺', colour: '#14b8a6' },
  { id: 'Grandparents', icon: '👵', colour: '#a855f7' },
  { id: 'Out & about', icon: '🌳', colour: '#84cc16' },
  { id: 'Holiday', icon: '✈️', colour: '#ec4899' },
];
const OTHER = ['#ef4444', '#0ea5e9', '#eab308', '#8b5cf6', '#10b981', '#f97316', '#6366f1'];

/** A place's colour and icon; places typed in get a steady colour of their own. */
export function placeInfo(where) {
  if (!where) return null;
  const p = PLACES.find((x) => x.id.toLowerCase() === where.trim().toLowerCase());
  if (p) return { label: p.id, icon: p.icon, colour: p.colour };
  let h = 0;
  for (const ch of where.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { label: where.trim(), icon: '📍', colour: OTHER[h % OTHER.length] };
}

export function WherePill({ where, small }) {
  const p = placeInfo(where);
  if (!p) return null;
  return <span class={`where-pill ${small ? 'small' : ''}`} style={{ '--pill': p.colour }}>{p.icon} {p.label}</span>;
}

/** Places to offer: the usual ones, then any this family has typed before. */
export function placeOptions(milestones = []) {
  const typed = [...new Set(milestones.map((m) => m.where).filter((w) => w && !PLACES.some((p) => p.id.toLowerCase() === w.toLowerCase())))];
  return [...PLACES.map((p) => p.id), ...typed];
}
