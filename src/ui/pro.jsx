import { useState, useEffect } from 'preact/hooks';
import { openSheet, toast, Btn, Card } from './kit.jsx';
import { isPro, PRO_LIST, PRO_PRICE } from '../lib/pro.js';
import { isStoreBuild, haptic } from '../lib/native.js';
import { updateSettings, useStore } from '../lib/store.js';
import { billingAvailable, playPrice, buyPro, restorePro, isDebugBuild, REDEEM_URL } from '../lib/billing.js';

/** The small black PRO pill shown on locked features. */
export const ProPill = ({ class: cls = '' }) => <span class={`pro-pill ${cls}`}>PRO</span>;

/** Runs fn if Pro is unlocked, otherwise explains Pro. Use as: onClick={proGate('Widgets', () => …)} */
export const proGate = (feature, fn) => (...a) => (isPro() ? fn?.(...a) : openPro(feature));

export function openPro(feature) {
  haptic('light');
  openSheet(({ close }) => <ProSheet feature={feature} close={close} />, { title: 'EveryCoo Pro' });
}

function ProSheet({ feature, close }) {
  const pro = useStore((s) => isPro(s));
  const [price, setPrice] = useState(PRO_PRICE);
  const [debug, setDebug] = useState(false);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    playPrice().then((p) => p && setPrice(p));
    if (isStoreBuild) isDebugBuild().then(setDebug);
  }, []);
  const run = (what, fn) => async () => {
    if (busy) return;
    setBusy(what);
    try { await fn(); } catch (e) { toast(e?.message || 'Google Play couldn\'t be reached. Try again in a moment.', 'warn'); }
    setBusy('');
  };
  const buy = run('buy', async () => {
    const r = await buyPro();
    if (r.owned) { haptic('success'); toast('Thank you! EveryCoo Pro is unlocked 💛', 'ok'); close(); }
    else if (r.pending) toast('Payment pending – Pro unlocks as soon as Google Play confirms it', 'warn');
  });
  const restore = run('restore', async () => {
    const r = await restorePro();
    if (r.owned) { haptic('success'); toast('Purchase restored – EveryCoo Pro is unlocked', 'ok'); close(); }
    else if (r.pending) toast('Your payment is still pending with Google Play', 'warn');
    else toast('No Pro purchase found for this Google account. Bought it on another account? Switch to it in the Play Store, then try again.', 'warn');
  });
  return (
    <div class="form pro-sheet">
      <div class="pro-hero">
        <span class="pro-pill big">PRO</span>
        <h2>{pro ? 'You have EveryCoo Pro 💛' : feature ? `${feature} is part of Pro` : 'Get more from EveryCoo'}</h2>
        <p class="muted">{pro ? 'Thank you for supporting EveryCoo. Every future Pro update is included.' : 'Pay once, keep it forever. No subscription, and all future Pro updates are included at no extra cost.'}</p>
      </div>
      <div class="pro-list">
        {PRO_LIST.map(([ico, title, sub]) => (
          <div class="pro-row" key={title}><span class="row-ico">{ico}</span><span class="row-main"><span class="row-title">{title}</span><span class="pro-sub">{sub}</span></span></div>
        ))}
      </div>
      <p class="muted small center">Logging, medicine safety checks, the symptom helper and partner file swap always stay free.</p>
      {!pro && <Btn class="full" onClick={buy} disabled={!!busy}>{busy === 'buy' ? 'Opening Google Play…' : `Upgrade · ${price} once`}</Btn>}
      {isStoreBuild && (
        <div class="pro-store-links">
          <button type="button" class="link small" onClick={restore} disabled={!!busy}>{busy === 'restore' ? 'Checking…' : 'Restore purchase'}</button>
          <span class="muted small">·</span>
          <a class="link small" href={REDEEM_URL} target="_blank" rel="noopener">Redeem a promo code</a>
        </div>
      )}
      {isStoreBuild && billingAvailable() && <p class="muted small center">Redeemed a code in the Play Store? Come back here and Pro unlocks by itself.</p>}
      {isStoreBuild && debug && !pro && <button type="button" class="link small center pro-test" onClick={() => { updateSettings({ pro: true }); toast('Pro unlocked for testing', 'ok'); close(); }}>Preview only: unlock Pro without paying</button>}
      <button type="button" class="link small center" onClick={close}>{pro ? 'Close' : 'Not now'}</button>
    </div>
  );
}

/** Stands in for a whole Pro section (insights, charts…) for free users. */
export function ProLockCard({ feature, emoji = '✨', text }) {
  return (
    <Card class="pro-lock-card">
      <span class="big-emoji">{emoji}</span>
      <b>{feature} <ProPill /></b>
      {text && <p class="muted small">{text}</p>}
      <Btn kind="secondary" onClick={() => openPro(feature)}>See what's in Pro</Btn>
    </Card>
  );
}

/** A tappable row in place of Pro-only settings. */
export function ProRow({ ico, title, sub, feature }) {
  return (
    <button type="button" class="pro-locked" onClick={() => openPro(feature || title)}>
      <span class="row-ico">{ico}</span>
      <span class="row-main"><span class="row-title">{title} <ProPill /></span>{sub && <span class="row-sub">{sub}</span>}</span>
    </button>
  );
}
