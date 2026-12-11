// Thin wrappers around Capacitor plugins that degrade gracefully in a browser.
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { getState } from './store.js';

export const isNative = Capacitor.isNativePlatform();
/** The Play Store build (installed alongside the personal one): no self-updater, no live sync server. */
export const isStoreBuild = import.meta.env.MODE === 'store' || (isNative && Capacitor.isPluginAvailable('StoreBuild')) || (() => { try { return localStorage.getItem('everycoo:store-preview') === '1'; } catch { return false; } })();

export function haptic(kind = 'light') {
  if (!getState().settings.haptics) return;
  try {
    if (!isNative) { navigator.vibrate?.(kind === 'heavy' ? 25 : 8); return; }
    if (kind === 'success') Haptics.notification({ type: NotificationType.Success });
    else if (kind === 'warning') Haptics.notification({ type: NotificationType.Warning });
    else if (kind === 'error') Haptics.notification({ type: NotificationType.Error });
    else Haptics.impact({ style: kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
  } catch { /* ignore */ }
}

/** A strong, unmissable buzz for safety alerts (double doses). Ignores the light-haptics setting on purpose. */
export function alarmBuzz() {
  try {
    if (!isNative) { navigator.vibrate?.([450, 140, 450, 140, 800]); return; }
    [[0, 450], [590, 450], [1180, 800]].forEach(([at, ms]) => setTimeout(() => Haptics.vibrate({ duration: ms }).catch(() => {}), at));
  } catch { /* ignore */ }
}

let permChecked = false;
async function ensurePermission() {
  if (!isNative) return false;
  try {
    const p = await LocalNotifications.checkPermissions();
    if (p.display === 'granted') return true;
    if (permChecked && p.display === 'denied') return false;
    permChecked = true;
    const r = await LocalNotifications.requestPermissions();
    return r.display === 'granted';
  } catch { return false; }
}

// Stable numeric ids per reminder key so re-scheduling replaces the old one.
function idFor(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(h % 2000000000) + 1;
}

export async function scheduleReminder(key, at, title, body) {
  if (!isNative || at <= Date.now() + 30e3) return;
  if (!(await ensurePermission())) return;
  const id = idFor(key);
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
    await LocalNotifications.schedule({
      notifications: [{ id, title, body, schedule: { at: new Date(at), allowWhileIdle: true } }],
    });
  } catch (e) { console.warn('notify failed', e); }
}

export async function notifyNow(key, title, body) {
  if (!isNative) return;
  if (!(await ensurePermission())) return;
  try {
    await LocalNotifications.schedule({ notifications: [{ id: idFor(key), title, body, schedule: { at: new Date(Date.now() + 1500), allowWhileIdle: true } }] });
  } catch (e) { console.warn('notify failed', e); }
}

// Repeats every day at hh:mm
export async function scheduleDaily(key, hhmm, title, body) {
  if (!isNative) return;
  if (!(await ensurePermission())) return;
  const [hour, minute] = hhmm.split(':').map(Number);
  const id = idFor(key);
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
    await LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { on: { hour, minute }, allowWhileIdle: true } }] });
  } catch (e) { console.warn('daily notify failed', e); }
}

// Shrink a photo to a small JPEG data URL so it fits comfortably in local storage.
export function resizeImage(file, max = 480, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

export async function cancelReminder(key) {
  if (!isNative) return;
  try { await LocalNotifications.cancel({ notifications: [{ id: idFor(key) }] }); } catch { /* ignore */ }
}

const MIME = { json: 'application/json', csv: 'text/csv', pdf: 'application/pdf', txt: 'text/plain' };

function blobToBase64(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

/** Save a file and open the share sheet. `data` may be a string or a Blob. */
/** Share plain text (e.g. a family code) through the phone's share sheet, or copy it. */
export async function shareText(text, title = 'Share') {
  try {
    if (isNative) { const { Share } = await import('@capacitor/share'); await Share.share({ title, text, dialogTitle: title }); return true; }
    if (navigator.share) { await navigator.share({ title, text }); return true; }
  } catch (e) { if (/cancel|abort/i.test(String(e?.message || e))) return false; }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return false; }
}

export async function shareOrDownload(filename, data, title) {
  const ext = filename.split('.').pop();
  const type = MIME[ext] || 'application/octet-stream';
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  if (isNative) {
    try {
      const { Filesystem, Directory } = await import('@capacitor/filesystem');
      const { Share } = await import('@capacitor/share');
      const res = await Filesystem.writeFile({ path: filename, data: await blobToBase64(blob), directory: Directory.Cache });
      await Share.share({ title: title || filename, url: res.uri, dialogTitle: title || 'Share / save' });
      return true;
    } catch (e) {
      if (/cancel/i.test(String(e?.message || e))) return false;
      console.warn('native share failed', e);
    }
  }
  try {
    const file = new File([blob], filename, { type });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: title || filename }); return true; }
  } catch { /* fall back */ }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return true;
}

// ---- spring easing: build a CSS linear() curve from a damped spring ----
export function springCurve(stiffness = 170, damping = 12, mass = 1) {
  const pts = [];
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const wd = w0 * Math.sqrt(Math.max(0, 1 - zeta * zeta));
  const N = 48, T = 1.1; // simulate ~1.1s, then map into [0,1]
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * T;
    let x;
    if (zeta < 1) x = 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
    else x = 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    pts.push(+x.toFixed(4));
  }
  pts[pts.length - 1] = 1;
  return `linear(${pts.join(', ')})`;
}

export function applyMotion(mode) {
  const root = document.documentElement.style;
  const supports = typeof CSS !== 'undefined' && CSS.supports?.('transition-timing-function', 'linear(0, 1)');
  const presets = {
    bouncy: { s: [190, 11], s2: [260, 16], fallback: 'cubic-bezier(.34,1.56,.64,1)' },
    smooth: { s: [170, 22], s2: [220, 26], fallback: 'cubic-bezier(.22,1,.36,1)' },
    calm: { s: [120, 24], s2: [160, 28], fallback: 'cubic-bezier(.25,.8,.25,1)' },
  };
  const p = presets[mode] || presets.bouncy;
  root.setProperty('--spring', supports ? springCurve(...p.s) : p.fallback);
  root.setProperty('--spring-soft', supports ? springCurve(...p.s2) : p.fallback);
  root.setProperty('--spring-dur', mode === 'calm' ? '700ms' : '820ms');
}

/** Take already-shown notifications off the shade (e.g. a "still not logged" that is no longer true). */
export async function clearDelivered(keys) {
  if (!isNative || !keys.length) return;
  try { await LocalNotifications.removeDeliveredNotifications({ notifications: keys.map((k) => ({ id: idFor(k) })) }); } catch { /* ignore */ }
}
