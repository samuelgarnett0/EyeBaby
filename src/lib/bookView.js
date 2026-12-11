// Book view: picture books open sideways, full screen, as two-page spreads, even on a phone.
// The Android app turns the screen and hides the system bars (ScreenPlugin); in a browser we try
// the web's full screen and orientation lock, and quietly carry on if they're not allowed.
import { Capacitor, registerPlugin } from '@capacitor/core';

const NATIVE = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
const Screen = NATIVE ? registerPlugin('Screen') : null;

export async function setBookView(on) {
  if (Screen) { try { await Screen.bookView({ on }); return; } catch { /* older app: fall through */ } }
  try {
    if (on) {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');
    } else {
      screen.orientation?.unlock?.();
      if (document.fullscreenElement) await document.exitFullscreen?.();
    }
  } catch { /* not allowed here: the spread still shows */ }
}
