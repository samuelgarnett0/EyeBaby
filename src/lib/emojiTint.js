// Each kind of log has its own colour (and icon), used for the coloured edge on history rows, like the
// medicines. Defaults are chosen to be clearly different from each other; people can change them
// (Customise → Log colours & icons). Colours live in CSS variables, so a change shows everywhere at once.
import { useStore, getState } from './store.js';

export const LOOKS = [
  { k: 'breast', label: 'Breastfeed', icon: '🤱', color: '#ec4899', group: 'Feeding' },
  { k: 'bottle', label: 'Bottle', icon: '🍼', color: '#3b82f6', group: 'Feeding' },
  { k: 'pump', label: 'Pumping', icon: '💧', color: '#06b6d4', group: 'Feeding' },
  { k: 'solids', label: 'Solids', icon: '🥣', color: '#f97316', group: 'Feeding' },
  { k: 'night', label: 'Night sleep', icon: '🌙', color: '#7c3aed', group: 'Sleep' },
  { k: 'nap', label: 'Nap', icon: '💤', color: '#14b8a6', group: 'Sleep' },
  { k: 'wet', label: 'Wet nappy', icon: '💧', color: '#eab308', group: 'Nappies' },
  { k: 'dirty', label: 'Dirty nappy', icon: '💩', color: '#8b5a2b', group: 'Nappies' },
  { k: 'mixed', label: 'Wet & dirty', icon: '💩', color: '#b45309', group: 'Nappies' },
  { k: 'dry', label: 'Dry nappy', icon: '✨', color: '#94a3b8', group: 'Nappies' },
  { k: 'sick', label: 'Sick', icon: '🤮', color: '#22c55e', group: 'Health' },
  { k: 'temp', label: 'Temperature & illness', icon: '🌡️', color: '#ef4444', group: 'Health' },
  { k: 'appt', label: 'Appointments', icon: '🩺', color: '#6366f1', group: 'Health' },
  { k: 'growth', label: 'Growth', icon: '📏', color: '#84cc16', group: 'Growing' },
  { k: 'tv', label: 'Screen time', icon: '📺', color: '#f43f5e', group: 'Everyday' },
  { k: 'play', label: 'Play', icon: '🧸', color: '#f59e0b', group: 'Everyday' },
  { k: 'books', label: 'Books', icon: '📚', color: '#a855f7', group: 'Everyday' },
  { k: 'bath', label: 'Baths', icon: '🛁', color: '#38bdf8', group: 'Everyday' },
];
const BY = Object.fromEntries(LOOKS.map((l) => [l.k, l]));

export const lookOf = (k, s = getState()) => ({ ...BY[k], ...(s.settings.logLooks?.[k] || {}) });

/** Sets the colour variables on the page (call when settings change). */
export function applyLooks(settings) {
  const st = document.documentElement.style;
  LOOKS.forEach((l) => st.setProperty(`--lk-${l.k}`, settings.logLooks?.[l.k]?.color || l.color));
}

/** Style for a tinted history row: a log kind's colour, or a colour given directly (a medicine's). */
export function tint(k, colour) {
  return { '--mc': colour || (BY[k] ? `var(--lk-${k})` : '#94a3b8') };
}

/** The icon for a kind of log: the person's choice if they made one, otherwise the row's own. */
export function LookIcon({ k, fallback }) {
  const own = useStore((s) => s.settings.logLooks?.[k]?.icon);
  return own || fallback || BY[k]?.icon || '•';
}
