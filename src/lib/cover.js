// Folding phones: sleep mode on both screens at once. The inner screen glows, the cover screen shows
// the clock and one-tap actions (drawn natively by CoverScreenPlugin). Phones without Android's
// "dual screen" support report 'unsupported', and sleep mode falls back to the split view.
import { Capacitor, registerPlugin } from '@capacitor/core';

const NATIVE = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
const Cover = NATIVE ? registerPlugin('CoverScreen') : null;

export const coverSupported = () => !!Cover;

export async function coverStatus() {
  if (!Cover) return 'unsupported';
  try { return (await Cover.status()).status; } catch { return 'unsupported'; }
}

/** Returns 'starting' | 'active' | 'unavailable' | 'unsupported'. */
export async function startCover(look) {
  if (!Cover) return 'unsupported';
  try { return (await Cover.start(look)).status; } catch { return 'unsupported'; }
}

export function updateCover(look) { Cover?.update(look).catch(() => {}); }
export function stopCover() { Cover?.stop().catch(() => {}); }

/** Subscribes to cover-screen events; returns an unsubscribe function. */
export function onCover(event, fn) {
  if (!Cover) return () => {};
  const h = Cover.addListener(event, fn);
  return () => { Promise.resolve(h).then((x) => x?.remove?.()); };
}
