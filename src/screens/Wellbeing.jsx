import { useState } from 'preact/hooks';
import { useStore, getState, setState, uid, updateSettings } from '../lib/store.js';
import { haptic } from '../lib/native.js';
import { DAY, fmtDay } from '../lib/format.js';
import { Card, Chips, Btn, openSheet, toast } from '../ui/kit.jsx';

export const MOODS = [
  { v: 1, e: '😫', label: 'Really struggling' },
  { v: 2, e: '😔', label: 'Low' },
  { v: 3, e: '😐', label: 'Getting by' },
  { v: 4, e: '🙂', label: 'Pretty good' },
  { v: 5, e: '😄', label: 'Great' },
];
const SLEEP = ['Under 4 h', '4–6 h', '6–8 h', '8 h+'];
const CARE = ['💧 Had a drink', '🍽️ Ate a proper meal', '🚶 Got outside', '🗣️ Talked to someone', '🛁 Some me-time', '😴 Had a nap'];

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
  const entry = { id: cur?.id || uid(), t: cur?.t || Date.now(), mood: 3, sleep: null, care: [], note: '', ...cur, ...patch };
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

export function CheckInCard() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  if (!s.settings.wellbeing) return null;
  const name = parentName(s);
  const today = todaysCheck(s);
  const checks = s.parentChecks || [];
  if (today && !open) {
    return (
      <Card class="checkin done" delay={40}>
        <button type="button" class="checkin-mini" onClick={() => setOpen(true)}>
          <span class="checkin-emoji">{MOODS[today.mood - 1].e}</span>
          <span class="row-main"><b>{name ? `${name}, you're` : 'You\'re'} feeling {MOODS[today.mood - 1].label.toLowerCase()} today</b><span class="row-sub">{REPLIES[today.mood]}</span></span>
        </button>
        <Week checks={checks} />
        {needsSupport(s) && <SupportBox />}
      </Card>
    );
  }
  return (
    <Card class="checkin glow-card" delay={40}>
      <div class="checkin-head"><b>How are you doing today{name ? `, ${name}` : ''}?</b><span class="muted small">A quick check-in, just for you</span></div>
      <MoodRow value={today?.mood} onPick={(v) => { saveCheck({ mood: v }); setOpen(true); if (v <= 2) haptic('warning'); }} />
      {today && (
        <div class="checkin-more pop-in">
          <p class="small">{REPLIES[today.mood]}</p>
          <div class="field-label">Sleep last night</div>
          <Chips options={SLEEP} value={today.sleep} onChange={(v) => saveCheck({ sleep: v })} />
          <div class="field-label">Today I've…</div>
          <Chips multi options={CARE} value={today.care || []} onChange={(v) => saveCheck({ care: v })} />
          <input class="input" placeholder="Anything on your mind? (private)" value={today.note || ''} onInput={(e) => saveCheck({ note: e.currentTarget.value })} />
          {needsSupport(s) && <SupportBox />}
          <Btn kind="ghost" class="full" onClick={() => { setOpen(false); toast('Thanks for checking in 💛'); }}>Done</Btn>
        </div>
      )}
    </Card>
  );
}

/** Little personal sign-off at the bottom of Today. */
export function TodayFooter() {
  const s = useStore();
  const name = parentName(s);
  const baby = s.baby.name;
  const msg = ENCOURAGE[new Date().getDate() % ENCOURAGE.length];
  const checked = todaysCheck(s);
  return (
    <div class="today-footer">
      <div class="tf-heart">💛</div>
      <p><b>{name ? `${msg.replace(/\.$/, '')}, ${name}.` : msg}</b></p>
      <p class="muted small">Looking after {baby || 'your little one'} starts with looking after you.</p>
      {s.settings.wellbeing && !checked && <button type="button" class="link small" onClick={() => document.querySelector('.checkin')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>Do today's check-in</button>}
      {!name && <button type="button" class="link small" onClick={openNameSheet}>Add your name</button>}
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
