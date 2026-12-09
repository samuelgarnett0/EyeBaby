import { openSheet, toast, Btn, Card } from './kit.jsx';
import { isPro, PRO_LIST, PRO_PRICE } from '../lib/pro.js';
import { isStoreBuild, haptic } from '../lib/native.js';
import { updateSettings } from '../lib/store.js';

/** The small black PRO pill shown on locked features. */
export const ProPill = ({ class: cls = '' }) => <span class={`pro-pill ${cls}`}>PRO</span>;

/** Runs fn if Pro is unlocked, otherwise explains Pro. Use as: onClick={proGate('Widgets', () => …)} */
export const proGate = (feature, fn) => (...a) => (isPro() ? fn?.(...a) : openPro(feature));

export function openPro(feature) {
  haptic('light');
  openSheet(({ close }) => <ProSheet feature={feature} close={close} />, { title: 'EveryCoo Pro' });
}

function ProSheet({ feature, close }) {
  const buy = () => {
    // Google Play Billing goes here for the store release.
    toast('Purchases arrive with the Play Store release', 'warn');
  };
  return (
    <div class="form pro-sheet">
      <div class="pro-hero">
        <span class="pro-pill big">PRO</span>
        <h2>{feature ? `${feature} is part of Pro` : 'Get more from EveryCoo'}</h2>
        <p class="muted">Pay once, keep it forever. No subscription, and all future Pro updates are included at no extra cost.</p>
      </div>
      <div class="pro-list">
        {PRO_LIST.map(([ico, title, sub]) => (
          <div class="pro-row" key={title}><span class="row-ico">{ico}</span><span class="row-main"><span class="row-title">{title}</span><span class="pro-sub">{sub}</span></span></div>
        ))}
      </div>
      <p class="muted small center">Logging, medicine safety checks, the symptom helper and partner file swap always stay free.</p>
      <Btn class="full" onClick={buy}>Upgrade · {PRO_PRICE} once</Btn>
      {isStoreBuild && <button type="button" class="link small center pro-test" onClick={() => { updateSettings({ pro: true }); toast('Pro unlocked for testing', 'ok'); close(); }}>Preview only: unlock Pro without paying</button>}
      <button type="button" class="link small center" onClick={close}>Not now</button>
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
