// More → Invite friends: share your code, see who joined, unlock glows and Pro.
import { useState, useEffect } from 'preact/hooks';
import { useStore, updateSettings } from '../lib/store.js';
import { myCode, inviteMessage, redeemInvite, refreshInvites, TIERS, normInvite } from '../lib/invites.js';
import { GLOWS } from '../lib/themes.js';
import { shareText, haptic } from '../lib/native.js';
import { Card, Btn, SectionTitle, openSheet, toast } from '../ui/kit.jsx';

export function openInvite() {
  openSheet(({ close }) => <Invite close={close} />, { title: 'Invite friends' });
}

const glowBg = (g) => `radial-gradient(circle at 30% 30%, ${g.blobs[0]}, transparent 60%), radial-gradient(circle at 75% 40%, ${g.blobs[1]}, transparent 55%), radial-gradient(circle at 45% 85%, ${g.blobs[2]}, transparent 60%), #0d0a1a`;

function Invite() {
  const s = useStore();
  const st = s.settings;
  const code = myCode();
  const [n, setN] = useState(st.inviteCount || 0);
  const [state, setStateX] = useState('loading');
  const [typed, setTyped] = useState('');
  useEffect(() => {
    refreshInvites().then((c) => { setN(c); setStateX('ok'); }).catch(() => setStateX('offline'));
  }, []);
  const r = st.rewards || {};
  const next = TIERS.find((t) => !r[t.id] && n < t.n);
  const share = async () => {
    haptic('light');
    const res = await shareText(inviteMessage(code), 'Invite a friend to EveryCoo');
    if (res === 'copied') toast('Invite copied – paste it to a friend 💛', 'ok');
  };
  const redeem = async () => {
    try { await redeemInvite(typed); haptic('success'); toast('💛 Welcome! The Friendship glow is yours', 'ok'); setTyped(''); }
    catch (e) { toast(e.message, 'warn'); }
  };
  const useGlow = (id) => { updateSettings({ glow: id }); haptic('medium'); toast(`${GLOWS[id].name} glow on ✨`, 'ok'); };
  const proLeft = st.proUntil && st.proUntil > Date.now() ? Math.ceil((st.proUntil - Date.now()) / 864e5) : 0;
  return (
    <div class="form invite">
      <div class="invite-hero glass">
        <div class="invite-glow" style={{ background: glowBg(GLOWS.friendship) }} />
        <div class="muted small">Your invite code</div>
        <div class="invite-code">{code.slice(0, 3)} {code.slice(3)}</div>
        <p class="small">Friends who join with your code get the <b>Friendship glow</b>. You unlock rewards as they join.</p>
        <Btn class="full" onClick={share}>💛 Share my invite</Btn>
      </div>

      <SectionTitle>{state === 'offline' ? 'Friends joined (offline – will update)' : `${n} friend${n === 1 ? '' : 's'} joined`}</SectionTitle>
      <div class="invite-ladder">
        {TIERS.map((t) => {
          const got = !!r[t.id] || n >= t.n;
          return (
            <div key={t.id} class={`invite-tier glass ${got ? 'got' : ''}`}>
              <span class="tier-ico">{got ? t.ico : '🔒'}</span>
              <div class="grow">
                <b>{t.title}</b>
                <div class="muted small">{got ? (t.id === 'month' && proLeft ? `${proLeft} day${proLeft === 1 ? '' : 's'} of Pro left` : t.sub) : `${t.n} friend${t.n === 1 ? '' : 's'} · ${t.sub}`}</div>
              </div>
              {got && GLOWS[t.id] && <button type="button" class={`foot-pill ${st.glow === t.id ? 'on' : ''}`} onClick={() => useGlow(t.id)}>{st.glow === t.id ? 'On' : 'Use'}</button>}
            </div>
          );
        })}
      </div>
      {next && <div class="invite-bar"><span style={{ width: `${Math.min(100, (n / next.n) * 100)}%` }} /></div>}
      {next && <p class="muted small center">{next.n - n} more to unlock {next.title.toLowerCase()}</p>}

      {!st.invitedBy ? (
        <Card>
          <SectionTitle>Got a code from a friend?</SectionTitle>
          <div class="row-flex">
            <input class="input grow invite-in" value={typed} maxLength={7} placeholder="e.g. K7M 2QX" onInput={(e) => setTyped(normInvite(e.currentTarget.value))} />
            <Btn onClick={redeem} disabled={typed.length !== 6}>Join</Btn>
          </div>
        </Card>
      ) : <p class="muted small center">You joined with {st.invitedBy.slice(0, 3)} {st.invitedBy.slice(3)}'s invite 💛</p>}
    </div>
  );
}
