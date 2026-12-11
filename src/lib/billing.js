// EveryCoo Pro through Google Play Billing (store app only). No server: Play is the record of who owns Pro,
// so we ask it on launch, whenever the app comes back to the front (promo codes redeemed in the Play Store
// land this way) and when someone taps "Restore purchase".
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { getState, updateSettings } from './store.js';

const Billing = registerPlugin('Billing');
export const billingAvailable = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Billing');

/** Where Play sends people to type a promo code. */
export const REDEEM_URL = 'https://play.google.com/redeem';

let info = null;
/** true in debug (sideloaded preview) builds, where the "unlock without paying" button is allowed. */
export async function isDebugBuild() {
  if (!billingAvailable()) return true;   // browser preview
  try { info = info || await Billing.info(); return !!info.debug; } catch { return false; }
}

let price = null;
/** Play's price in the user's own currency, e.g. "£9.99" (null if Play can't be reached). */
export async function playPrice() {
  if (!billingAvailable()) return null;
  if (price) return price;
  try { price = (await Billing.product()).price || null; } catch { price = null; }
  return price;
}

/** Records what Play said. Only a successful answer changes anything, so being offline never takes Pro away. */
function apply(r) {
  if (!r) return r;
  const had = !!getState().settings.proPlay;
  if (r.owned && !had) updateSettings({ proPlay: true, proPlayAt: Date.now() });
  if (!r.owned && !r.pending && had) updateSettings({ proPlay: false });   // refunded or revoked
  return r;
}

/** Opens Play's purchase sheet. Resolves { owned, pending, cancelled }. */
export async function buyPro() {
  if (!billingAvailable()) throw new Error('Purchases work in the EveryCoo app from Google Play.');
  const r = await Billing.buy();
  return r.cancelled ? r : apply(r);
}

/** "Restore purchase": asks Play what this Google account owns. Resolves { owned, pending }. */
export async function restorePro() {
  if (!billingAvailable()) throw new Error('Restoring works in the EveryCoo app from Google Play.');
  return apply(await Billing.restore());
}

export function startBilling() {
  if (!billingAvailable()) return;
  const check = () => Billing.restore().then(apply).catch(() => {});
  check();
  // The "unlock without paying" switch is for preview builds only: a real Play build ignores it
  // (it could arrive in a backup made on a preview build).
  isDebugBuild().then((debug) => { if (!debug && getState().settings.pro) updateSettings({ pro: false }); });
  CapApp.addListener('appStateChange', ({ isActive }) => { if (isActive) check(); });
  Billing.addListener('purchase', (r) => apply(r));
}
