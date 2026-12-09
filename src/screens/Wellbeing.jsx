import { useState, useEffect } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { useStore, getState, setState, uid, updateSettings } from '../lib/store.js';
import { haptic } from '../lib/native.js';
import { DAY, fmtDay } from '../lib/format.js';
import { Btn, openSheet, toast } from '../ui/kit.jsx';

export const MOODS = [
  { v: 1, e: '😫', label: 'Really struggling' },
  { v: 2, e: '😔', label: 'Low' },
  { v: 3, e: '😐', label: 'Getting by' },
  { v: 4, e: '🙂', label: 'Pretty good' },
  { v: 5, e: '😄', label: 'Great' },
];

const REPLIES = {
  1: 'That sounds really hard. You don\'t have to do this alone – please reach out to someone today.',
  2: 'Low days happen, especially with so little sleep. Be gentle with yourself – the basics count.',
  3: 'Getting by is enough. Try to grab one small thing for you today.',
  4: 'Glad to hear it! Keep looking after yourself too.',
  5: 'Love that! 💛 Enjoy it.',
};

const ENCOURAGE = [
  'You\'re doing a great job.',
  'Remember to eat, drink and rest too.',
  'Every feed, nappy and cuddle counts.',
  'It\'s OK to ask for help.',
  'One day at a time.',
  'Your little one is lucky to have you.',
];

const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const parentName = (s) => (s.settings.parentName || '').trim();

export function todaysCheck(s) {
  return (s.parentChecks || []).filter((c) => c.t >= startOfDay()).sort((a, b) => b.t - a.t)[0] || null;
}

/** Several low check-ins recently → offer support, gently. */
export function needsSupport(s) {
  const recent = (s.parentChecks || []).filter((c) => c.t > Date.now() - 14 * DAY).sort((a, b) => b.t - a.t).slice(0, 5);
  const today = todaysCheck(s);
  return (today && today.mood <= 1) || recent.filter((c) => c.mood <= 2).length >= 3;
}

function saveCheck(patch) {
  const s = getState();
  const cur = todaysCheck(s);
  const entry = { id: cur?.id || uid(), t: cur?.t || Date.now(), mood: 3, note: '', ...cur, ...patch };
  setState((x) => ({ parentChecks: [entry, ...(x.parentChecks || []).filter((c) => c.id !== entry.id)].slice(0, 400) }));
}

function MoodRow({ value, onPick }) {
  return (
    <div class="mood-row">
      {MOODS.map((m) => (
        <button type="button" key={m.v} class={`mood ${value === m.v ? 'on' : ''}`} onClick={() => { haptic('light'); onPick(m.v); }} aria-label={m.label}>
          <span>{m.e}</span>
        </button>
      ))}
    </div>
  );
}

function Week({ checks }) {
  const days = Array.from({ length: 7 }, (_, i) => startOfDay(Date.now() - (6 - i) * DAY));
  return (
    <div class="mood-week">
      {days.map((d) => {
        const c = checks.filter((x) => x.t >= d && x.t < d + DAY).sort((a, b) => b.t - a.t)[0];
        return <span key={d} class={c ? 'on' : ''} title={fmtDay(d)}>{c ? MOODS[c.mood - 1].e : '·'}<small>{new Date(d).toLocaleDateString([], { weekday: 'narrow' })}</small></span>;
      })}
    </div>
  );
}

export function SupportBox() {
  return (
    <div class="support pop-in">
      <b>You matter too 💛</b>
      <p>Feeling low, anxious or overwhelmed after having a baby is really common – and help works. Talk to your health visitor, midwife or GP; they hear this every day.</p>
      <div class="support-links">
        <a class="btn btn-ghost" href="tel:111">📞 NHS 111</a>
        <a class="btn btn-ghost" href="tel:116123">📞 Samaritans 116 123</a>
        <a class="btn btn-ghost" href="tel:08081961776">📞 PANDAS 0808 1961 776</a>
      </div>
      <p class="small muted">If you feel you might harm yourself or your baby, call 999 or go to A&amp;E now.</p>
    </div>
  );
}

const todayKey = () => new Date().toDateString();
let shownThisSession = false;

/**
 * Small once-a-day pop-up with five faces. Good faces just say thanks and go.
 * Low faces gently offer to write it down or see who to talk to – nothing more.
 */
export function CheckInPopup() {
  const s = useStore();
  const [stage, setStage] = useState('ask'); // ask | thanks | low | note
  const [hidden, setHidden] = useState(false);
  const [note, setNote] = useState('');
  const [show, setShow] = useState(false);
  // Once per app opening at most – it shouldn't pop up every time you come back to Today.
  useEffect(() => { if (shownThisSession) return undefined; const t = setTimeout(() => { shownThisSession = true; setShow(true); }, 1800); return () => clearTimeout(t); }, []);
  const name = parentName(s);
  const today = todaysCheck(s);
  const dismissedToday = s.settings.checkinDismissed === todayKey();
  if (!s.settings.wellbeing || hidden || !show) return null;
  if ((today || dismissedToday) && stage === 'ask') return null;

  const close = () => { setHidden(true); };
  const notNow = () => { updateSettings({ checkinDismissed: todayKey() }); close(); };
  const pick = (v) => {
    haptic('light');
    saveCheck({ mood: v });
    if (v <= 2) setStage('low');
    else { setStage('thanks'); setTimeout(close, 2200); }
  };

  // Portal to <body> so it floats above the bottom bar (the page itself is animated/transformed).
  return createPortal((
    <div class="checkin-pop glass-strong" role="dialog" aria-label="Check-in">
      {stage === 'ask' && (
        <>
          <div class="cp-head"><b>How are you doing{name ? `, ${name}` : ''}?</b><button type="button" class="cp-x" onClick={notNow} aria-label="Not now">✕</button></div>
          <div class="mood-row small">
            {MOODS.map((m) => <button type="button" key={m.v} class="mood" onClick={() => pick(m.v)} aria-label={m.label}><span>{m.e}</span></button>)}
          </div>
        </>
      )}
      {stage === 'thanks' && <div class="cp-thanks bounce-in">{MOODS[(todaysCheck(getState())?.mood || 4) - 1].e} {REPLIES[todaysCheck(getState())?.mood || 4]}</div>}
      {stage === 'low' && (
        <div class="pop-in">
          <div class="cp-head"><b>Sorry today's tough 💛</b><button type="button" class="cp-x" onClick={close} aria-label="Close">✕</button></div>
          <p class="small">No pressure at all – if it helps, you can jot down what's going on, or see who's there to talk to.</p>
          <div class="cp-actions">
            <button type="button" class="chip" onClick={() => setStage('note')}>✏️ Write it down</button>
            <button type="button" class="chip" onClick={() => { close(); openSupport(); }}>🗣️ Who can I talk to?</button>
            <button type="button" class="chip" onClick={close}>I'm OK, thanks</button>
          </div>
        </div>
      )}
      {stage === 'note' && (
        <div class="pop-in">
          <div class="cp-head"><b>What's on your mind?</b><button type="button" class="cp-x" onClick={close} aria-label="Close">✕</button></div>
          <textarea class="input" rows="3" placeholder="Just for you – it stays on this phone" value={note} onInput={(e) => setNote(e.currentTarget.value)} />
          <div class="cp-actions">
            <button type="button" class="chip on" onClick={() => { saveCheck({ note }); toast('Saved 💛'); close(); }}>Save</button>
            <button type="button" class="chip" onClick={() => { close(); openSupport(); }}>🗣️ Who can I talk to?</button>
          </div>
        </div>
      )}
    </div>
  ), document.body);
}

export function openSupport() {
  openSheet(() => <SupportBox />, { title: 'Here if you need it' });
}

/** Re-open the check-in from the footer (e.g. to change today's answer). */
export function openCheckIn() {
  openSheet(({ close }) => <CheckInSheet close={close} />, { title: 'How are you doing?' });
}

function CheckInSheet({ close }) {
  const s = useStore();
  const today = todaysCheck(s);
  return (
    <div class="form">
      <MoodRow value={today?.mood} onPick={(v) => saveCheck({ mood: v })} />
      {today && <p class="small">{REPLIES[today.mood]}</p>}
      {today && today.mood <= 2 && <button type="button" class="link small" onClick={() => { close(); openSupport(); }}>Who can I talk to?</button>}
      <Week checks={s.parentChecks || []} />
      <textarea class="input" rows="2" placeholder="Anything on your mind? (private)" value={today?.note || ''} onInput={(e) => saveCheck({ note: e.currentTarget.value })} disabled={!today} />
      <Btn class="full" onClick={close}>Done</Btn>
    </div>
  );
}

/** Little personal sign-off at the bottom of Today. */
export function TodayFooter() {
  const s = useStore();
  const name = parentName(s);
  const baby = s.baby.name;
  const msg = ENCOURAGE[new Date().getDate() % ENCOURAGE.length];
  const checked = todaysCheck(s);
  const mood = checked && MOODS[checked.mood - 1];
  return (
    <div class="today-footer glass">
      <div class="tf-heart">💛</div>
      <p class="tf-msg">{name ? `${msg.replace(/\.$/, '')}, ${name}.` : msg}</p>
      <p class="tf-sub">Looking after {baby || 'your little one'} starts with looking after you.</p>
      <div class="tf-pills">
        {s.settings.wellbeing && (
          <button type="button" class="tf-pill" onClick={openCheckIn}>
            {mood ? <><span class="tf-e">{mood.e}</span> Today: {mood.label} <span class="tf-edit">Change</span></> : <><span class="tf-e">💬</span> How are you today?</>}
          </button>
        )}
        {s.settings.wellbeing && needsSupport(s) && (
          <button type="button" class="tf-pill soft" onClick={openSupport}><span class="tf-e">🤝</span> Support for you</button>
        )}
        {!name && (
          <button type="button" class="tf-pill" onClick={openNameSheet}><span class="tf-e">✏️</span> Add your name</button>
        )}
      </div>
    </div>
  );
}

export function openNameSheet() {
  openSheet(({ close }) => <NameSheet close={close} />, { title: 'What should we call you?' });
}

function NameSheet({ close }) {
  const [n, setN] = useState(getState().settings.parentName || '');
  return (
    <div class="form">
      <input class="input" value={n} placeholder="e.g. Sam" onInput={(e) => setN(e.currentTarget.value)} />
      <Btn class="full" onClick={() => { updateSettings({ parentName: n.trim() }); haptic('success'); close(); }}>Save</Btn>
    </div>
  );
}
