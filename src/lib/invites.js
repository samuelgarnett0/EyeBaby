// Invite a friend – no server needed. Every phone gets a short code. A friend who joins with it (typed in,
// or picked up from the Play Store invite link) gets the Friendship glow straight away, and their phone
// makes a "thank-you token" for the inviter: a hardware-backed attestation that a genuine EveryCoo on a
// real, unmodified phone joined with that code. The inviter opens it, and each phone counts once.
import { registerPlugin } from '@capacitor/core';
import { getState, updateSettings } from './store.js';
import { isNative } from './native.js';

export const PLAY_ID = 'app.eyebaby.tracker.store';   // the Play Store listing's application id
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const DAY = 864e5;

/** Rewards for the person inviting, by number of friends confirmed with a thank-you token. */
export const TIERS = [
  { n: 1, id: 'friendship', ico: '💛', title: 'Friendship glow', sub: 'A warm peach-and-lilac glow only invited families get' },
  { n: 5, id: 'five', ico: '👑', title: 'Pro for life + Golden hour glow', sub: 'Everything in Pro, free forever, and a rare gold glow' },
];

export const normInvite = (c) => String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 6);
export const validInvite = (c) => /^[2-9A-HJ-NP-Z]{6}$/.test(c);

export function myCode() {
  let c = getState().settings.inviteCode;
  if (validInvite(c || '')) return c;
  const r = crypto.getRandomValues(new Uint8Array(6));
  c = [...r].map((x) => ABC[x % ABC.length]).join('');
  updateSettings({ inviteCode: c });
  return c;
}

export const inviteLink = (code = myCode()) => `https://play.google.com/store/apps/details?id=${PLAY_ID}&referrer=${encodeURIComponent(`invite=${code}`)}`;

export function inviteMessage(code = myCode()) {
  const s = getState();
  const kid = (s.baby?.name || '').trim();
  return `I've been using EveryCoo to keep track of ${kid ? `${kid}'s` : 'our'} feeds, sleep, nappies and medicines – it's been a lifesaver on no sleep 💛\n\nGet it here and you'll unlock the Friendship glow: ${inviteLink(code)}\n\n(Or enter my invite code ${code} in More → Invite friends.)`;
}

/** Glows unlocked by invites (on top of whatever Pro gives). */
export const rewardGlows = (s = getState()) => {
  const r = s.settings.rewards || {};
  return [r.friendship && 'friendship', r.golden && 'golden'].filter(Boolean);
};

const Token = isNative ? registerPlugin('ReferralToken') : null;
const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Join with a friend's code. Unlocks the Friendship glow here; the thank-you token is what counts for them. */
export async function redeemInvite(raw) {
  const code = normInvite(raw);
  if (!validInvite(code)) throw new Error("That doesn't look like an invite code – it's 6 letters and numbers.");
  if (code === getState().settings.inviteCode) throw new Error("That's your own code – send it to a friend instead 🙂");
  if (getState().settings.invitedBy) throw new Error('You have already used an invite code on this phone.');
  updateSettings({ invitedBy: code, rewards: { ...(getState().settings.rewards || {}), friendship: true } });
  return code;
}

/**
 * The friend's thank-you token: proof from this phone's secure hardware that a real, unmodified EveryCoo
 * on a real phone joined with that code. Shared as a small .everycoo file for the inviter to open.
 */
export async function shareThanksToken() {
  const s = getState();
  const code = s.settings.invitedBy;
  if (!code) throw new Error('Join with a friend\'s code first.');
  if (!Token) throw new Error('Thank-you tokens are made in the Android app.');
  const { aid, chain } = await Token.create({ code });
  const who = (s.settings.parentName || '').trim();
  const body = JSON.stringify({ app: 'everycoo', kind: 'referral', v: 1, code, aid, who, at: Date.now(), chain });
  const { shareOrDownload } = await import('./native.js');
  const safe = (who || 'friend').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'friend';
  updateSettings({ thanksSent: Date.now() });
  return shareOrDownload(`everycoo-thanks-${safe}.everycoo`, new Blob([body], { type: 'application/octet-stream' }), 'Send your thank-you token');
}

const WHY = {
  'same-phone': "That token was made on this phone – it has to come from your friend's.",
  'wrong-code': 'That token was made for a different invite code.',
  'software-key': "That phone can't prove it's a real phone (no secure hardware), so it can't count.",
  'unlocked-phone': "That phone has been modified (unlocked or rooted), so it can't count.",
  'modified-app': "That token came from a modified copy of EveryCoo, so it can't count.",
  'other-app': "That token didn't come from EveryCoo.",
  untrusted: "That token isn't signed by a real phone, so it can't count.",
};

/** The inviter opens a friend's token. Counts once per phone. Returns the new total. */
export async function acceptToken(p) {
  const st = getState().settings;
  if (p.code !== myCode()) throw new Error(`That token is for invite code ${p.code} – this phone's code is ${myCode()}.`);
  if (!Token) throw new Error('Thank-you tokens are checked in the Android app.');
  const id = await sha(`everycoo|${p.aid}`);
  const list = st.referrals || [];
  if (list.some((x) => x.id === id)) throw new Error(`${p.who || 'That friend'}'s phone has already been counted 💛`);
  const r = await Token.verify({ code: p.code, aid: p.aid, chain: p.chain || [] });
  if (!r.ok) throw new Error(WHY[r.reason] || "That token couldn't be checked.");
  const next = [...list, { id, who: p.who || '', at: Date.now() }];
  updateSettings({ referrals: next });
  const fresh = claim(next.length);
  return { n: next.length, fresh, who: p.who || '' };
}

/** Turn a friend count into rewards (each only once). Returns the newly unlocked tiers. */
export function claim(n) {
  const st = getState().settings;
  const r = { ...(st.rewards || {}) };
  const fresh = [];
  const patch = {};
  TIERS.forEach((t) => {
    if (n < t.n || r[t.id]) return;
    r[t.id] = Date.now();
    fresh.push(t);
    if (t.id === 'five') { patch.proLife = true; r.golden = Date.now(); }
  });
  if (fresh.length) updateSettings({ ...patch, rewards: r });
  return fresh;
}

export const friendCount = (s = getState()) => (s.settings.referrals || []).length;

/** First run on a phone installed from an invite link: fill the code in by itself. */
export async function checkInstallReferrer() {
  if (!isNative || localStorage.getItem('everycoo:referrer-checked')) return null;
  localStorage.setItem('everycoo:referrer-checked', '1');
  try {
    const R = registerPlugin('InviteReferrer');
    const { referrer } = await R.get();
    const m = /invite=([0-9A-Za-z]{6})/.exec(decodeURIComponent(referrer || ''));
    if (!m) return null;
    return await redeemInvite(m[1]);
  } catch { return null; }
}
