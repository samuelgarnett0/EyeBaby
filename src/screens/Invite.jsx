// More → Invite friends: share your code, open friends' thank-you tokens, unlock glows and Pro.
import { useState } from 'preact/hooks';
import { useStore, updateSettings } from '../lib/store.js';
import { myCode, inviteMessage, redeemInvite, shareThanksToken, acceptToken, friendCount, pendingCount, confirmPending, tiersFor, normInvite, realUse, USE_NEEDED } from '../lib/invites.js';
import { useIsPro } from '../lib/pro.js';
import { useEffect } from 'preact/hooks';
import { GLOWS } from '../lib/themes.js';
import { shareText, haptic, isNative } from '../lib/native.js';
import { Card, Btn, SectionTitle, openSheet, toast } from '../ui/kit.jsx';

export function openInvite() {
  openSheet(({ close }) => <Invite close={close} />, { title: 'Invite friends' });
}

/** A thank-you token arrived (opened from WhatsApp, Files…, or picked in the sheet). */
export async function openThanksToken(p) {
  try {
    const r = await acceptToken(p);
    haptic('success');
    const got = r.fresh.length ? ` – you've unlocked a reward 🎉` : '';
    toast(r.pending ? `💛 ${r.who || 'Your friend'}'s token checks out – it counts once your phone is next online` : `💛 ${r.who || 'Your friend'} counted! ${r.n} friend${r.n === 1 ? '' : 's'} so far${got}`, 'ok', { label: 'See', run: openInvite });
  } catch (e) { toast(e.message, 'warn'); }
}

function pickToken() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '*/*';
  inp.onchange = async () => {
    const f = inp.files?.[0];
    if (!f) return;
    try { const p = JSON.parse(await f.text()); if (p?.kind !== 'referral') throw new Error(); openThanksToken(p); }
    catch { toast("That isn't a thank-you token", 'warn'); }
  };
  inp.click();
}

const glowBg = (g) => `radial-gradient(circle at 30% 30%, ${g.blobs[0]}, transparent 60%), radial-gradient(circle at 75% 40%, ${g.blobs[1]}, transparent 55%), radial-gradient(circle at 45% 85%, ${g.blobs[2]}, transparent 60%), #0d0a1a`;

function Invite() {
  const s = useStore();
  const st = s.settings;
  const code = myCode();
  const pro = useIsPro();
  const TIERS = tiersFor(pro);
  const pend = pendingCount(s);
  const n = friendCount(s) - pend;
  const [typed, setTyped] = useState('');
  useEffect(() => { if (pend) confirmPending().then((x) => { if (x.dropped) toast(`${x.dropped} token${x.dropped === 1 ? ' was' : 's were'} already counted for someone else, so ${x.dropped === 1 ? "it doesn't" : "they don't"} count`, 'warn'); }); }, []);
  const r = st.rewards || {};
  const next = TIERS.find((t) => !r[t.id] && n < t.n);
  const share = async () => {
    haptic('light');
    const res = await shareText(inviteMessage(code), 'Invite a friend to EveryCoo');
    if (res === 'copied') toast('Invite copied – paste it to a friend 💛', 'ok');
  };
  const redeem = async () => {
    try { await redeemInvite(typed); haptic('success'); toast('💛 Welcome! The Friendship colour glow is yours – switch it on below', 'ok'); setTyped(''); }
    catch (e) { toast(e.message, 'warn'); }
  };
  const thanks = async () => { try { haptic('light'); await shareThanksToken(); } catch (e) { toast(e.message, 'warn'); } };
  const useGlow = (id) => { updateSettings({ glow: id }); haptic('medium'); toast(`${GLOWS[id].name} glow on ✨`, 'ok'); };
  const glowsFor = (t) => (t.id === 'five' ? ['golden'] : t.id === 'friendship' ? ['friendship'] : []);
  return (
    <div class="form invite">
      {st.invitedBy && !st.thanksSent && (
        <div class="invite-thanks glass pop-in">
          <b>💛 Send your thank-you token</b>
          <p class="small muted">It's how the friend who invited you ({st.invitedBy.slice(0, 3)} {st.invitedBy.slice(3)}) gets their reward. It's a small file – send it to them on WhatsApp or anywhere, and they tap to open it.</p>
          {(() => { const u = realUse(); return u.ok ? <Btn class="full" onClick={thanks}>Send thank-you token</Btn> : <p class="small">🌱 Ready once you've logged {USE_NEEDED.entries} things on {USE_NEEDED.days} different days – so far {u.entries} on {u.days} day{u.days === 1 ? '' : 's'}. (This stops spare phones counting.)</p>; })()}
        </div>
      )}

      <div class="invite-hero glass">
        <div class="invite-glow" style={{ background: glowBg(GLOWS.friendship) }} />
        <div class="muted small">Your invite code</div>
        <div class="invite-code">{code.slice(0, 3)} {code.slice(3)}</div>
        <p class="small">Friends who join with your code get the <b>Friendship glow</b> – a peach-and-lilac colour theme for the app. Their phone then makes a thank-you token for you – open it and they count.</p>
        <Btn class="full" onClick={share}>💛 Share my invite</Btn>
      </div>

      <SectionTitle>{n} friend{n === 1 ? '' : 's'} counted{pend ? ` · ${pend} waiting to go online` : ''}</SectionTitle>
      <div class="invite-ladder">
        {TIERS.map((t) => {
          const got = !!r[t.id];
          return (
            <div key={t.id} class={`invite-tier glass ${got ? 'got' : ''}`}>
              <span class="tier-ico">{got ? t.ico : '🔒'}</span>
              <div class="grow">
                <b>{t.title}</b>
                <div class="muted small">{got ? t.sub : `${t.n} friend${t.n === 1 ? '' : 's'} · ${t.sub}`}</div>
              </div>
              {got && glowsFor(t).map((id) => <button type="button" key={id} class={`foot-pill ${st.glow === id ? 'on' : ''}`} onClick={() => useGlow(id)}>{st.glow === id ? 'On' : 'Use'}</button>)}
            </div>
          );
        })}
      </div>
      {next && <div class="invite-bar"><span style={{ width: `${Math.min(100, (n / next.n) * 100)}%` }} /></div>}
      {next && <p class="muted small center">{next.n - n} more to unlock: {next.title}</p>}
      <Btn kind="secondary" class="full" onClick={pickToken}>📥 Open a thank-you token</Btn>
      <p class="muted small center">Each phone can thank one person, once, and only from the real app on a real phone – so rewards can't be faked.</p>

      {!st.invitedBy ? (
        <Card>
          <SectionTitle>Got a code from a friend?</SectionTitle>
          <div class="row-flex">
            <input class="input grow invite-in" value={typed} maxLength={7} placeholder="e.g. K7M 2QX" onInput={(e) => setTyped(normInvite(e.currentTarget.value))} />
            <Btn onClick={redeem} disabled={typed.length !== 6}>Join</Btn>
          </div>
        </Card>
      ) : (
        <p class="muted small center">You joined with {st.invitedBy.slice(0, 3)} {st.invitedBy.slice(3)}'s invite 💛{st.thanksSent && isNative ? <> · <button type="button" class="link small" onClick={thanks}>send the token again</button></> : ''}</p>
      )}
    </div>
  );
}
