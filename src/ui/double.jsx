// "Already logged?" – when two parents log the same feed, nappy or sleep within a few minutes of each other.
import { getState, DEVICE_ID } from '../lib/store.js';
import { fmtTime, fmtDur, MIN } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { openSheet, Btn } from './kit.jsx';

const FEED_WORD = { breast: 'breastfeed', bottle: 'bottle', pump: 'pump', solids: 'meal' };
const NAPPY_WORD = { wet: 'wet nappy', dirty: 'dirty nappy', mixed: 'wet and dirty nappy', dry: 'dry nappy' };

const near = (a, b, mins) => a != null && b != null && Math.abs(a - b) <= mins * MIN;
const overlaps = (a, b) => {
  const now = Date.now();
  const a1 = a.end || now, b1 = b.end || now;
  return a.start < b1 && b.start < a1;
};

/** The existing record this one looks like a repeat of, if any. */
export function findDouble(coll, item, s = getState()) {
  const list = (s[coll] || []).filter((x) => x.id !== item.id);
  if (coll === 'feeds') return list.find((x) => x.type === item.type && near(x.start, item.start, 15));
  if (coll === 'nappies') return list.find((x) => near(x.t, item.t, 10));
  if (coll === 'sleeps') return list.find((x) => near(x.start, item.start, 15) || (item.end !== undefined && overlaps(x, item)));
  if (coll === 'sick') return list.find((x) => near(x.t, item.t, 5));
  return null;
}

export function describe(coll, x) {
  if (coll === 'feeds') return `${FEED_WORD[x.type] || 'feed'}${x.amount ? ` (${x.amount} ml)` : ''} at ${fmtTime(x.start)}`;
  if (coll === 'nappies') return `${NAPPY_WORD[x.kind] || 'nappy'} at ${fmtTime(x.t)}`;
  if (coll === 'sleeps') return `${x.kind === 'night' ? 'night sleep' : 'nap'} from ${fmtTime(x.start)}${x.end ? ` to ${fmtTime(x.end)}` : ' (still asleep)'}`;
  if (coll === 'sick') return `sick at ${fmtTime(x.t)}`;
  if (coll === 'doses') return `${x.medName || 'dose'}${x.dose ? ` ${x.dose}${x.unit ? ` ${x.unit}` : ''}` : ''} at ${fmtTime(x.t)}`;
  if (coll === 'baths') return `bath at ${fmtTime(x.t)}`;
  return fmtTime(x.t || x.start);
}

export const whoLogged = (x) => {
  const mine = !x.by || x.by === DEVICE_ID;
  if (x.byName && !mine) return `${x.byName} logged`;
  return mine ? 'You logged' : 'Someone on another phone logged';
};

/**
 * Runs `proceed` straight away, unless the same thing was logged moments ago:
 * then it asks first. Editing an existing record never asks.
 */
export function guardDouble(coll, item, proceed, { editing = false } = {}) {
  const dup = !editing && findDouble(coll, item);
  if (!dup) { proceed(); return; }
  haptic('warning');
  const ago = Math.max(1, Math.round((Date.now() - (dup.t || dup.start)) / MIN));
  openSheet(({ close }) => (
    <div class="form double-ask">
      <div class="double-ico">👀</div>
      <p class="double-lead"><b>{whoLogged(dup)}</b> a {describe(coll, dup)}{ago < 120 ? ` · ${ago < 60 ? `${ago} min` : fmtDur(ago * MIN)} ago` : ''}.</p>
      <p class="muted small">Is this the same one? Two of you may have logged it.</p>
      <Btn class="full" onClick={() => { haptic('light'); close(); }}>It's the same one · don't log</Btn>
      <Btn kind="secondary" class="full" onClick={() => { close(); proceed(); }}>No, log this one too</Btn>
    </div>
  ), { title: 'Already logged?' });
}
