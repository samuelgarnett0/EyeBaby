// Invite a friend. Every phone gets a short code. A friend who joins with it (typed in, or picked up
// automatically from the Play Store invite link) gets the Friendship glow straight away, and is counted
// once – by their phone's anonymous sign-in – against the code. The inviter unlocks rewards as friends join.
import { registerPlugin } from '@capacitor/core';
import { getState, updateSettings } from './store.js';
import { isNative } from './native.js';
import { FIREBASE_CONFIG } from './firebaseConfig.js';

export const PLAY_ID = 'app.eyebaby.tracker.store';   // the Play Store listing's application id
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const DAY = 864e5;

/** Rewards for the person inviting, by number of friends who joined. */
export const TIERS = [
  { n: 1, id: 'friendship', ico: '💛', title: 'Friendship glow', sub: 'A warm peach-and-lilac glow only invited families get' },
  { n: 3, id: 'month', ico: '✨', title: 'A month of Pro', sub: 'Everything in Pro, free for 30 days' },
  { n: 5, id: 'golden', ico: '🌅', title: 'Golden hour glow', sub: 'A rare glow for people who share the love' },
  { n: 10, id: 'life', ico: '👑', title: 'Pro for life', sub: 'Thank you for bringing ten families along' },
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

const within = (p, ms = 8000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

async function fb() {
  if (!FIREBASE_CONFIG?.projectId) throw new Error('offline');
  const { loadFirebase } = await import('./sync.js');
  return loadFirebase();
}

/** Join with a friend's code. Unlocks the Friendship glow here and counts once for them. */
export async function redeemInvite(raw) {
  const code = normInvite(raw);
  if (!validInvite(code)) throw new Error("That doesn't look like an invite code – it's 6 letters and numbers.");
  if (code === getState().settings.inviteCode) throw new Error("That's your own code – send it to a friend instead 🙂");
  if (getState().settings.invitedBy) throw new Error('You have already used an invite code on this phone.');
  updateSettings({ invitedBy: code, rewards: { ...(getState().settings.rewards || {}), friendship: true } });
  try {
    const { db, fs, uid } = await within(fb());
    await within(fs.setDoc(fs.doc(db, 'invites', code, 'joins', uid), { at: Date.now() }));
  } catch { updateSettings({ invitePending: code }); }   // counted next time we're online
  return code;
}

/** How many friends joined with my code; unlocks any rewards reached. */
export async function refreshInvites() {
  const s = getState();
  const code = myCode();
  const { db, fs, uid } = await within(fb());
  if (s.settings.invitePending) {
    try { await within(fs.setDoc(fs.doc(db, 'invites', s.settings.invitePending, 'joins', uid), { at: Date.now() })); updateSettings({ invitePending: null }); }
    catch (e) { if (/permission/i.test(String(e?.code || e?.message))) updateSettings({ invitePending: null }); }   // already counted
  }
  const snap = await within(fs.getCountFromServer(fs.collection(db, 'invites', code, 'joins')));
  const n = snap.data().count || 0;
  claim(n);
  return n;
}

/** Turn a friend count into rewards (each only once). Returns the newly unlocked tiers. */
export function claim(n) {
  const st = getState().settings;
  const r = { ...(st.rewards || {}) };
  const fresh = [];
  const patch = { inviteCount: Math.max(n, st.inviteCount || 0) };
  TIERS.forEach((t) => {
    if (n < t.n || r[t.id]) return;
    r[t.id] = Date.now();
    fresh.push(t);
    if (t.id === 'month') patch.proUntil = Math.max(st.proUntil || 0, Date.now()) + 30 * DAY;
    if (t.id === 'life') patch.proLife = true;
  });
  if (fresh.length || patch.inviteCount !== st.inviteCount) updateSettings({ ...patch, rewards: r });
  return fresh;
}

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
