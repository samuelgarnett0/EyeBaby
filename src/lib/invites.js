// Invite a friend – no server needed. Every phone gets a short code. A friend who joins with it (typed in,
// or picked up from the Play Store invite link) gets the Friendship glow straight away, and their phone
// makes a "thank-you token" for the inviter: a hardware-backed attestation that a genuine EveryCoo on a
// real, unmodified phone joined with that code. The inviter opens it, and each phone counts once.
import { registerPlugin } from '@capacitor/core';
import { getState, updateSettings, DEVICE_ID } from './store.js';
import { isNative } from './native.js';

export const PLAY_ID = 'app.eyebaby.tracker.store';   // the Play Store listing's application id
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const DAY = 864e5;

/** Rewards for the person inviting, by number of friends confirmed with a thank-you token. */
const GLOW_WHERE = 'the soft colour glow behind the whole app';
export const TIERS = [
  { n: 1, id: 'friendship', ico: '💛', title: 'Friendship glow', sub: `Peach and lilac for ${GLOW_WHERE} – only invited families get it` },
  { n: 5, id: 'five', ico: '👑', title: 'Pro for life + Golden hour glow', sub: `Everything in Pro, free forever, plus a rare gold for ${GLOW_WHERE}` },
];
/** The ladder as this person sees it: someone who already has Pro just gets the glow. */
export const tiersFor = (pro) => TIERS.map((t) => (t.id === 'five' && pro ? { ...t, ico: '🌅', title: 'Golden hour glow', sub: `A rare gold for ${GLOW_WHERE} – for people who share the love` } : t));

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
  return `I've been using EveryCoo to keep track of ${kid ? `${kid}'s` : 'our'} feeds, sleep, nappies and medicines – it's been a lifesaver on no sleep 💛\n\nGet it here and you'll unlock the Friendship colour theme: ${inviteLink(code)}\n\n(Or enter my invite code ${code} in More → Invite friends.)`;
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
/** A thank-you only counts once the friend has really used the app: entries logged on this phone on 2+ days. */
export const USE_NEEDED = { entries: 5, days: 2 };
export function realUse(s = getState()) {
  const kids = [s, ...Object.values(s.profiles || {})];
  const mine = kids.flatMap((k) => ['feeds', 'sleeps', 'nappies', 'doses', 'readings', 'growth'].flatMap((key) => (k[key] || []).filter((x) => x.by === DEVICE_ID && !x.imported)));
  const days = new Set(mine.map((x) => new Date(x.start || x.t || 0).toDateString()));
  return { entries: mine.length, days: days.size, ok: mine.length >= USE_NEEDED.entries && days.size >= USE_NEEDED.days };
}

export async function shareThanksToken() {
  const s = getState();
  const code = s.settings.invitedBy;
  if (!code) throw new Error('Join with a friend\'s code first.');
  if (!Token) throw new Error('Thank-you tokens are made in the Android app.');
  const use = realUse(s);
  if (!use.ok) throw new Error(`Use EveryCoo for a couple of days first: log ${USE_NEEDED.entries} things on ${USE_NEEDED.days} different days (you're on ${use.entries} on ${use.days} day${use.days === 1 ? '' : 's'}). Then your thank-you can count.`);
  const { aid, chain } = await Token.create({ code });
  // lock this phone to this inviter (if we're online now; otherwise their phone does it)
  if ((await claimPhone(await phoneId(aid), code)) === 'taken') throw new Error('This phone has already thanked someone else, so it can\'t count for a second person.');
  const who = (s.settings.parentName || '').trim();
  const body = JSON.stringify({ app: 'everycoo', kind: 'referral', v: 1, code, aid, who, at: Date.now(), chain });
  const { shareOrDownload } = await import('./native.js');
  const safe = (who || 'friend').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'friend';
  updateSettings({ thanksSent: Date.now() });
  return shareOrDownload(`everycoo-thanks-${safe}.everycoo`, new Blob([body], { type: 'application/octet-stream' }), 'Send your thank-you token');
}

const within = (p, ms = 8000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

/**
 * One phone, one inviter – even after a reinstall. A tiny online register ("claims") remembers which
 * code each phone thanked: hashed phone ID → code, written once and never changed. Whoever writes first wins.
 * Returns 'mine' | 'taken' | 'offline'.
 */
async function claimPhone(id, code) {
  // The Play Store build sends nothing anywhere (Data safety: no data collected), so it keeps no online
  // register: each phone is still checked by its hardware attestation and counted once on the inviter's phone.
  if (import.meta.env.MODE === 'store') return 'mine';
  try {
    const { FIREBASE_CONFIG } = await import('./firebaseConfig.js');
    if (!FIREBASE_CONFIG?.projectId) return 'offline';
    const { loadFirebase } = await import('./sync.js');
    const { db, fs } = await within(loadFirebase());
    const ref = fs.doc(db, 'claims', id);
    const snap = await within(fs.getDoc(ref));
    if (snap.exists()) return snap.data().code === code ? 'mine' : 'taken';
    try { await within(fs.setDoc(ref, { code, at: Date.now() })); return 'mine'; }
    catch (e) {
      // someone wrote it a moment ago – look again
      if (/permission/i.test(String(e?.code || e?.message))) { const again = await within(fs.getDoc(ref)); return again.exists() && again.data().code === code ? 'mine' : 'taken'; }
      return 'offline';
    }
  } catch { return 'offline'; }
}
const phoneId = (aid) => sha(`everycoo|${aid}`);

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
  const c = await claimPhone(id, p.code);
  if (c === 'taken') throw new Error(`${p.who || 'That'} phone has already been counted for someone else's invite – each phone can only thank one person.`);
  const next = [...list, { id, who: p.who || '', at: Date.now(), pending: c === 'offline' || undefined }];
  updateSettings({ referrals: next });
  const fresh = claim(confirmedCount());
  return { n: next.length, fresh, who: p.who || '', pending: c === 'offline' };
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
const confirmedCount = (s = getState()) => (s.settings.referrals || []).filter((x) => !x.pending).length;
export const pendingCount = (s = getState()) => (s.settings.referrals || []).filter((x) => x.pending).length;

/** Tokens opened offline are checked against the register next time we're online; only then do they count. */
export async function confirmPending() {
  const list = getState().settings.referrals || [];
  if (!list.some((x) => x.pending)) return { fresh: [], dropped: 0 };
  const code = myCode();
  let dropped = 0;
  const next = [];
  for (const x of list) {
    if (!x.pending) { next.push(x); continue; }
    const c = await claimPhone(x.id, code);
    if (c === 'taken') { dropped++; continue; }
    next.push(c === 'mine' ? { ...x, pending: undefined } : x);
  }
  updateSettings({ referrals: next });
  return { fresh: claim(confirmedCount()), dropped };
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
