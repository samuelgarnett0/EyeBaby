// EveryCoo Pro: a one-off £9.99 unlock. Safety features and all basic logging always stay free.
// The personal (sideloaded) build has everything unlocked; the Play Store build starts free.
// Until Play Billing is wired in, settings.pro is the unlock flag (the store preview can set it for testing).
import { useStore, getState } from './store.js';
import { isStoreBuild } from './native.js';

export const PRO_PRICE = '£9.99';
export const isPro = (s = getState()) => !isStoreBuild || !!s.settings?.pro || !!s.settings?.proLife || (s.settings?.proUntil || 0) > Date.now();
/** Glows earned by inviting friends work without Pro. */
const earned = (s) => { const r = s.settings?.rewards || {}; return [r.friendship && 'friendship', r.golden && 'golden'].filter(Boolean); };
export const useIsPro = () => useStore((s) => isPro(s));

/** Free sleep sounds; the rest are Pro. */
export const FREE_SOUNDS = ['white', 'shush'];

/** What Pro adds, shown in the upgrade sheet. */
export const PRO_LIST = [
  ['👨‍👩‍👧', 'More than one child', 'Switch between children, share medicines between siblings'],
  ['🎨', 'Make it yours', 'Rearrange and resize the Today board, edit Quick log, pick the bottom bar, colours and moving background'],
  ['📈', 'Insights', 'Sleep sweet spots and nap predictions, trends, patterns and centile charts'],
  ['📄', 'PDF reports', 'Health summaries for the GP or health visitor, carer handovers, full records'],
  ['📱', 'The big widget', '8 buttons plus the latest feed, nappy and sleep, your own buttons and styles (the small widget is free)'],
  ['🎵', 'All sleep sounds', 'Rain, waves, heartbeat, fan and more'],
  ['🧸', 'Extra trackers', 'TV time, play, books, baths, birthdays & presents'],
];

/** Look & feel actually used: free users get the standard colours and a still background. */
/** The look actually applied: free users get the default; Pro users get their choice, or this child's own glow. */
export const lookSettings = (st, s = getState()) => (isPro(s) ? { ...st, glow: s.baby?.glow || st.glow } : { ...st, glow: earned(s).includes(st.glow) ? st.glow : 'aurora', glowIntensity: 1, bgAnim: false });
