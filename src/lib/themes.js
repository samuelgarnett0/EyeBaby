import { setTilt } from './tilt.js';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
// Ambient glow palettes. `blobs` drive the animated background, `accent` the UI.
export const GLOWS = {
  // the logo's own colours: terracotta, sage and taupe on cream. The default, and the free one.
  coo:      { name: 'Coo', blobs: ['#e0866f', '#9cb093', '#e3b48c', '#c08f7a'], accent: '#e8937d', accent2: '#a9c29c',
              logo: { a: '#d9775f', b: '#bb957c', c: '#aaad8f', ring: '#9caf93' } },
  aurora:   { name: 'Aurora',    blobs: ['#22d3ee', '#a78bfa', '#34d399', '#6366f1'], accent: '#8be9fd', accent2: '#b49bff' },
  sunset:   { name: 'Sunset',    blobs: ['#fb923c', '#f472b6', '#facc15', '#a855f7'], accent: '#ffb38a', accent2: '#ff8fc8' },
  ocean:    { name: 'Ocean',     blobs: ['#0ea5e9', '#2dd4bf', '#3b82f6', '#06b6d4'], accent: '#67e8f9', accent2: '#93c5fd' },
  lavender: { name: 'Lavender',  blobs: ['#c084fc', '#f0abfc', '#818cf8', '#e879f9'], accent: '#d8b4fe', accent2: '#f5a8ff' },
  mint:     { name: 'Mint',      blobs: ['#4ade80', '#2dd4bf', '#a3e635', '#22c55e'], accent: '#86efac', accent2: '#5eead4' },
  rose:     { name: 'Rose gold', blobs: ['#fda4af', '#fbbf24', '#f472b6', '#fb7185'], accent: '#fecdd3', accent2: '#fcd34d' },
  peach:    { name: 'Peach',     blobs: ['#fdba74', '#fca5a5', '#fde68a', '#f9a8d4'], accent: '#fed7aa', accent2: '#fda4af' },
  midnight: { name: 'Midnight',  blobs: ['#1e40af', '#6d28d9', '#0f766e', '#312e81'], accent: '#a5b4fc', accent2: '#99f6e4' },
  candy:    { name: 'Candy',     blobs: ['#f472b6', '#60a5fa', '#facc15', '#4ade80'], accent: '#f9a8d4', accent2: '#93c5fd' },
  ember:    { name: 'Ember',     blobs: ['#ef4444', '#f97316', '#eab308', '#be123c'], accent: '#fca5a5', accent2: '#fdba74' },
  // earned by inviting friends (More → Invite friends)
  friendship: { name: 'Friendship', reward: true, blobs: ['#fdba74', '#c4b5fd', '#f9a8d4', '#fcd34d'], accent: '#ffc9a8', accent2: '#cdb8ff' },
  golden:   { name: 'Golden hour', reward: true, blobs: ['#f59e0b', '#fb7185', '#fde047', '#c2410c'], accent: '#fcd34d', accent2: '#fda4af' },
};

/** 'system' follows the phone's light/dark setting. */
export function resolveTheme(t) {
  if (t === 'light' || t === 'dark') return t;
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

/** Mix two #rrggbb colours: t = 0 gives a, 1 gives b. */
function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
/** The in-app logo's line colours: the logo's own for Coo, otherwise two shades of the accent (e.g. blue and dark blue). */
export function logoColours(g) {
  if (g.logo) return g.logo;
  const ink = '#1d1733';
  return { a: mix(g.accent, ink, 0.5), b: mix(g.accent, ink, 0.22), c: mix(g.accent2, ink, 0.28), ring: mix(g.accent, ink, 0.08) };
}

export function applyTheme(settings) {
  const g = GLOWS[settings.glow] || GLOWS.coo;
  const root = document.documentElement;
  const theme = resolveTheme(settings.theme);
  root.dataset.theme = theme;
  root.dataset.glass = settings.glass;
  root.dataset.cards = settings.cards || 'liquid';
  root.dataset.bganim = settings.bgAnim === false ? 'off' : 'on';
  setTilt(settings.bgTilt !== false);
  const st = root.style;
  g.blobs.forEach((c, i) => st.setProperty(`--b${i + 1}`, c));
  st.setProperty('--accent', g.accent);
  st.setProperty('--accent2', g.accent2);
  st.setProperty('--c1', g.blobs[3]);
  st.setProperty('--c2', g.blobs[0]);
  st.setProperty('--c3', g.blobs[1]);
  st.setProperty('--c4', g.accent);
  st.setProperty('--c5', g.accent2);
  const lc = logoColours(g);
  st.setProperty('--logo-a', lc.a); st.setProperty('--logo-b', lc.b); st.setProperty('--logo-c', lc.c); st.setProperty('--logo-ring', lc.ring);
  st.setProperty('--glow-o', String(settings.glowIntensity ?? 1));
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = theme === 'light' ? '#ece8de' : '#0b0716';
  // Status-bar icons: dark icons on the light theme, light icons on the dark theme.
  if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: theme === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => {});
}
