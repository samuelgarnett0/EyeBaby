// Home-screen widgets (Android). The app pushes the buttons, colours and a little status line to the
// native WidgetBridge plugin; tapping a widget button opens EveryCoo at everycoo://quick/<id>, which we
// run here exactly like the Quick log button of the same name.
import { registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { isNative } from './native.js';
import { getState, subscribe } from './store.js';
import { GLOWS, resolveTheme } from './themes.js';
import { fmtTime } from './format.js';
import { navigate } from './nav.js';
import { closeAllSheets } from '../ui/kit.jsx';
import { isPro, isFreeQuick } from './pro.js';
import { openPro } from '../ui/pro.jsx';

const Bridge = isNative ? registerPlugin('WidgetBridge') : null;

/** The buttons a widget shows: its own pick, or the Quick log order. */
export function widgetIds(s, cat) {
  const own = s.settings.widgetMatchQuick === false ? s.settings.widgetActions || [] : null;
  return (own && own.length ? own : s.quick).filter((k) => cat[k]);
}

export function widgetData(s, cat) {
  const g = GLOWS[s.settings.glow] || GLOWS.coo;
  const act = (k) => ({ id: k, emoji: typeof cat[k].icon === 'string' ? cat[k].icon : cat[k].emoji || '💊', label: cat[k].label });
  const lastFeed = s.feeds.find((f) => f.type !== 'pump');
  const lastNappy = s.nappies[0];
  const sleep = s.sleeps[0];
  const bits = [];
  if (lastFeed) bits.push(`🍼 ${fmtTime(lastFeed.end || lastFeed.start)}`);
  if (lastNappy) bits.push(`🧷 ${fmtTime(lastNappy.t)}`);
  if (sleep) bits.push(sleep.end ? `☀️ up ${fmtTime(sleep.end)}` : `💤 since ${fmtTime(sleep.start)}`);
  if (s.timers?.tv) bits.push(`📺 on since ${fmtTime(s.timers.tv.start)}`);
  return {
    actions: widgetIds(s, cat).slice(0, 8).map(act),
    blobs: g.blobs,
    accent: g.accent,
    dark: resolveTheme(s.settings.theme) === 'dark',
    glow: s.settings.glowIntensity ?? 1,
    alpha: s.settings.widgetAlpha || 'glass',
    title: s.baby.name || 'EveryCoo',
    sub: bits.join('  ·  ') || 'Tap a button to log',
  };
}

let last = '';
let timer;
function push(getCatalog) {
  if (!Bridge) return;
  const s = getState();
  if (!s.onboarded) return;
  let data = widgetData(s, getCatalog(s));
  // Free: the small widget works with the first 4 Quick log buttons in the standard look;
  // the large one becomes a "Get Pro" button that explains Pro in the app.
  if (!isPro(s)) {
    const cat = getCatalog(s);
    const g = GLOWS.coo;
    data = { ...data, actions: s.quick.filter((k) => cat[k] && isFreeQuick(k)).slice(0, 4).map((k) => ({ id: k, emoji: typeof cat[k].icon === 'string' ? cat[k].icon : cat[k].emoji || '💊', label: cat[k].label })),
      blobs: g.blobs, accent: g.accent, glow: 1, alpha: 'glass' };
    data.locked = { ...data, actions: [{ id: 'pro', emoji: '⭐', label: 'Get Pro' }], title: 'The big widget is part of Pro', sub: 'Tap to see what Pro includes' };
  }
  const json = JSON.stringify(data);
  if (json === last) return;
  last = json;
  Bridge.update({ data: json }).catch((e) => console.warn('widget update failed', e));
}

function handle(url, getCatalog) {
  const m = /^everycoo:\/\/(quick|open)\/([^?#]+)/.exec(url || '');
  if (!m || !getState().onboarded) return;
  const id = decodeURIComponent(m[2]);
  closeAllSheets();
  navigate('today');
  if (m[1] === 'quick' && id === 'pro') { setTimeout(() => openPro('Home-screen widgets'), 380); return; }
  if (m[1] === 'quick') setTimeout(() => getCatalog(getState())[id]?.run(), 380);
}

/** Call once at start-up with the quick-action catalogue. */
export function initWidgets(getCatalog) {
  if (!isNative) return;
  subscribe(() => { clearTimeout(timer); timer = setTimeout(() => push(getCatalog), 1200); });
  setTimeout(() => push(getCatalog), 1500);
  CapApp.addListener('appStateChange', ({ isActive }) => { if (!isActive) { clearTimeout(timer); push(getCatalog); } });
  CapApp.getLaunchUrl().then((r) => r?.url && setTimeout(() => handle(r.url, getCatalog), 600)).catch(() => {});
  CapApp.addListener('appUrlOpen', (e) => handle(e.url, getCatalog));
}

/** For Settings: how many widgets are on the home screen. */
export async function widgetCount() {
  if (!Bridge) return 0;
  try { return (await Bridge.count()).count || 0; } catch { return 0; }
}
