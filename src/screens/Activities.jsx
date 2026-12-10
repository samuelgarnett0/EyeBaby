// Optional trackers: play, books (a little library) and screen time.
import { RowTime } from '../ui/who.jsx';
import { Board } from '../ui/Board.jsx';
// Each one is switched on in onboarding or Settings; nothing here shows up unless it's enabled.
import { useState, useEffect } from 'preact/hooks';
import { getState, setState, useStore, upsert, remove, uid } from '../lib/store.js';
import { fmtTime, fmtDay, fmtDur, fmtClock, ago, MIN, DAY } from '../lib/format.js';
import { haptic, scheduleReminder, cancelReminder } from '../lib/native.js';
import {
  Card, Btn, Chips, Field, Stepper, Segmented, Toggle, SectionTitle, Empty, Bars, Ring, Stat,
  openSheet, toast, confirmDelete, useNow,
} from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { ProPill, openPro } from '../ui/pro.jsx';
import { useIsPro, isPro } from '../lib/pro.js';
import { ChildChip } from './Children.jsx';
import { StoriesPanel } from './Stories.jsx';
import { TimeRow } from './feedForms.jsx';
import { groupByDay } from './Feed.jsx';
import {
  tvGuidance, nudgeAfter, tvMinutesOn, startOfToday, alternatives, TV_TIPS,
  PLAY_KINDS, playGuidance, playIdeas, PLAY_TIPS, BOOK_COLOURS, BOOK_EMOJI, ageInMonths,
} from '../lib/activities.js';

// ---------- features ----------
export const FEATURES = [
  { id: 'play', label: 'Play', emoji: '🧸', quick: 'play', desc: 'Log play & tummy time, with ideas if you\'re stuck' },
  { id: 'books', label: 'Books', emoji: '📚', quick: 'book', desc: 'A little library of their books and every story read' },
  { id: 'tv', label: 'Screen time', tab: 'Screens', emoji: '📺', quick: 'tv', desc: 'Time the telly, with gentle nudges & alternatives' },
  { id: 'baths', label: 'Baths', emoji: '🛁', quick: 'bath', desc: 'Bath times and hair washes, with a one-tap log' },
  { id: 'school', label: 'School & nursery', emoji: '🎒', quick: 'school', page: true, desc: 'Days and times, holidays, days off and a bag checklist with reminders' },
  { id: 'occasions', label: 'Occasions', emoji: '🎁', quick: 'present', page: true, desc: 'Birthdays, Christmas & Easter: reminders and present lists' },
];
export const featureOn = (s, id) => !!s.settings.features?.[id] && isPro(s);
export const anyFeature = (s) => FEATURES.some((f) => !f.page && featureOn(s, f.id));

/** Switch a tracker on or off. Switching on also puts its button on the home grid. */
export function setFeature(id, on) {
  const f = FEATURES.find((x) => x.id === id);
  setState((s) => {
    const features = { ...s.settings.features, [id]: on };
    let quick = s.quick;
    if (on && !quick.includes(f.quick)) quick = [...quick, f.quick];
    if (!on) quick = quick.filter((k) => k !== f.quick);
    return { settings: { ...s.settings, features }, quick };
  });
  if (!on && id === 'tv' && getState().timers?.tv) stopTv(true);
  if (id === 'occasions') import('../lib/occasions.js').then((m) => m.scheduleOccasionReminders());
}

const who = () => getState().baby.name || 'Baby';
const pick = (arr, n) => arr.slice().sort(() => Math.random() - 0.5).slice(0, n);
const fmtMin = (m) => (m >= 60 ? fmtDur(m * MIN, { short: true }) : `${Math.round(m)} min`);

function lastDays(n = 7) {
  const out = [];
  const d0 = startOfToday();
  for (let i = n - 1; i >= 0; i--) {
    const start = d0 - i * DAY;
    out.push({ start, label: i === 0 ? 'Today' : new Date(start).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2) });
  }
  return out;
}

// ======================================================================
// Screen time
// ======================================================================
const tvKeys = ['tv-nudge', 'tv-nudge2'];

export function tvToday(s = getState(), now = Date.now()) {
  return tvMinutesOn(s.tv || [], s.timers?.tv, startOfToday(), now);
}
export const tvGoal = (s = getState()) => tvGuidance(s.baby.birth, s.settings.tvGoalMin);

function scheduleTvNudges(startAt) {
  const s = getState();
  const { goal } = tvGoal(s);
  const used = tvMinutesOn(s.tv || [], null, startOfToday());
  const after = nudgeAfter(goal);
  const firstIn = Math.max(after - used, 10); // already over? give them 10 minutes first
  const at = startAt + firstIn * MIN;
  const [a, b] = pick(alternatives(s.baby.birth), 2);
  const goalTxt = goal ? `a ${fmtMin(goal)} daily goal` : 'no screen time recommended at this age';
  scheduleReminder(tvKeys[0], at, '📺 Maybe time to switch off the telly?', `${who()} has had about ${fmtMin(used + firstIn)} today (${goalTxt}). How about ${a[0]} ${a[1].toLowerCase()}? ${a[2]}`);
  scheduleReminder(tvKeys[1], at + 30 * MIN, '📺 The telly\'s still on', `Over the goal by a bit now. ${b[0]} ${b[1]}: ${b[2]}`);
}

export function startTv(at = Date.now()) {
  if (getState().timers?.tv) return;
  setState((s) => ({ timers: { ...s.timers, tv: { start: at } } }));
  scheduleTvNudges(at);
  haptic('success');
  const { goal } = tvGoal();
  const left = goal - tvToday();
  toast(goal && left > 0 ? `📺 Timing · ${fmtMin(left)} left of today's goal` : '📺 Timing screen time');
}

export function stopTv(silent = false) {
  const s = getState();
  const t = s.timers?.tv;
  tvKeys.forEach(cancelReminder);
  if (!t) return;
  const end = Date.now();
  setState((st) => ({ timers: { ...st.timers, tv: null } }));
  if (end - t.start >= MIN) upsert('tv', { id: uid(), start: t.start, end }, 'start');
  if (silent) return;
  haptic('success');
  afterTv(`📺 ${fmtMin((end - t.start) / MIN)} of telly logged`);
}

export const toggleTv = () => (getState().timers?.tv ? stopTv() : startTv());

const ADVICE_KEY = 'everycoo:tvAdvice';
function afterTv(msg) {
  const s = getState();
  const { goal } = tvGoal(s);
  const total = tvToday(s);
  if (total <= goal) { toast(msg); return; }
  const day = new Date().toDateString();
  if (localStorage.getItem(ADVICE_KEY) !== day) {
    localStorage.setItem(ADVICE_KEY, day);
    openTvAdvice();
  } else toast(`${msg} · over today's goal`, 'warn', { label: 'Ideas', run: openTvAdvice });
}

export function openTvAdvice() {
  openSheet(({ close }) => <TvAdvice close={close} />, { title: 'Time for something else? 🌳' });
}

function TvAdvice({ close }) {
  const s = useStore();
  const { goal, why } = tvGoal(s);
  const total = tvToday(s);
  const [seed, setSeed] = useState(0);
  const ideas = pick(alternatives(s.baby.birth), 4);
  const tips = pick(TV_TIPS, 3);
  return (
    <div class="form" key={seed}>
      <div class="alert info">
        <span style={{ fontSize: '26px' }}>📺</span>
        <div>
          <p><b>{fmtMin(total)}</b> of screens today{goal ? <> – the goal is {fmtMin(goal)}.</> : '.'}</p>
          <p class="muted small">{why}</p>
        </div>
      </div>
      <p class="muted small">No judgement – these are just a few ideas for what to do instead.</p>
      <SectionTitle action={<button type="button" class="link small" onClick={() => { haptic('light'); setSeed(seed + 1); }}>Shuffle</button>}>Instead, why not…</SectionTitle>
      <div class="idea-list">
        {ideas.map(([e, t, d], i) => (
          <div key={t} class="idea glass pop-in" style={{ '--d': `${i * 50}ms` }}><span class="idea-ico">{e}</span><div><b>{t}</b><p class="muted small">{d}</p></div></div>
        ))}
      </div>
      <SectionTitle>If switching off is a battle</SectionTitle>
      <ul class="tip-list">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
      <div class="row gap">
        {featureOn(s, 'play') && <Btn kind="secondary" class="grow" onClick={() => { close(); setTimeout(() => openPlay(), 220); }}>🧸 Log some play</Btn>}
        <Btn class="grow" onClick={close}>Thanks</Btn>
      </div>
    </div>
  );
}

export function openTv(initial = null) {
  openSheet(({ close }) => <TvForm initial={initial} close={close} />, { title: initial ? 'Edit screen time' : 'Add screen time' });
}

function TvForm({ initial, close }) {
  const [x, setX] = useState(() => initial
    ? { ...initial, min: Math.round((initial.end - initial.start) / MIN) }
    : { start: Date.now() - 30 * MIN, min: 30, what: '', together: false });
  const set = (p) => setX((v) => ({ ...v, ...p }));
  const save = () => {
    if (!x.min) { toast('Add how long', 'warn'); return; }
    const item = { id: x.id || uid(), start: x.start, end: x.start + x.min * MIN, what: x.what?.trim() || '', together: !!x.together };
    upsert('tv', item, 'start');
    close();
    if (initial) { toast('Saved'); return; }
    afterTv(`📺 ${fmtMin(x.min)} logged`);
  };
  return (
    <div class="form">
      <TimeRow label="Started" value={x.start} onChange={(v) => set({ start: v })} />
      <Field label="How long (minutes)">
        <Chips options={[10, 15, 20, 30, 45, 60, 90, 120].map((m) => ({ value: m, label: fmtMin(m) }))} value={x.min} onChange={(v) => v && set({ min: v })} />
        <Stepper value={x.min} step={5} min={0} max={600} unit="min" onChange={(v) => set({ min: v })} />
      </Field>
      <Field label="What was on? (optional)"><input class="input" value={x.what} placeholder="e.g. Bluey" onInput={(e) => set({ what: e.currentTarget.value })} /></Field>
      <Toggle label="Watched together" sub="Chatting about it together counts for more" value={x.together} onChange={(v) => set({ together: v })} />
      <div class="row gap">
        {initial && <Btn kind="danger" onClick={() => confirmDelete('Delete this screen time?', () => { remove('tv', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

/** Live card on Today while the telly timer runs. */
export function TvLiveCard() {
  const s = useStore();
  const now = useNow(1000);
  const t = s.timers?.tv;
  const { goal } = tvGoal(s);
  const total = tvToday(s, now);
  const over = !!t && total >= nudgeAfter(goal);
  // Crossed the goal while the app is open: nudge once per session of telly.
  useEffect(() => {
    if (!over || t.nudged) return;
    setState((st) => ({ timers: { ...st.timers, tv: st.timers.tv && { ...st.timers.tv, nudged: true } } }));
    haptic('warning');
    toast('📺 That\'s today\'s screen goal – maybe time to switch off?', 'warn', { label: 'Ideas', run: openTvAdvice });
  }, [over]);
  if (!t || !featureOn(s, 'tv')) return null;
  return (
    <Card class={`live-card glow-card tv-live ${over ? 'over' : ''}`} onClick={openTvAdvice}>
      <div class="live-pulse" />
      <span class="row-ico">📺</span>
      <div class="grow">
        <div class="muted small">{over ? 'Over today\'s screen goal' : 'Telly on'}</div>
        <div class="big-clock">{fmtClock(now - t.start)}</div>
        <div class="muted small">{fmtMin(total)} today{goal ? ` · goal ${fmtMin(goal)}` : ''}{over ? ' · tap for ideas' : ''}</div>
      </div>
      <Btn kind="secondary" onClick={(e) => { e.stopPropagation(); stopTv(); }}>Stop</Btn>
    </Card>
  );
}

function TvPanel() {
  const s = useStore();
  const now = useNow(30e3);
  const list = s.tv || [];
  const { goal, why } = tvGoal(s);
  const total = tvToday(s, now);
  const running = s.timers?.tv;
  const days = lastDays().map((d) => ({ label: d.label, values: [tvMinutesOn(list, running, d.start, now)] }));
  const week = days.reduce((a, d) => a + d.values[0], 0);
  const custom = s.settings.tvGoalMin != null && s.settings.tvGoalMin !== '';
  const rec = tvGuidance(s.baby.birth, null);
  const [tab, setTab] = useState('today');
  return (
    <Board id="act-tv" title="TV">
      <Card key="card" class="glow-card">
        <div class="row gap center-v">
          <Ring progress={goal ? total / goal : total ? 1 : 0} size={78} color={total > goal ? 'var(--warn, #f59e0b)' : 'var(--accent)'}>
            <b>{Math.round(total)}</b><small>min</small>
          </Ring>
          <div class="grow">
            <b>{goal ? (total > goal ? `${fmtMin(total - goal)} over today's goal` : `${fmtMin(goal - total)} left today`) : total ? 'Screens today' : 'No screens today 🌟'}</b>
            <p class="muted small">{why}</p>
          </div>
        </div>
        <div class="row gap" style={{ marginTop: '12px' }}>
          <Btn class="grow" kind={running ? 'secondary' : 'primary'} onClick={toggleTv}>{running ? '⏹ Stop the timer' : '▶ Start timer'}</Btn>
          <Btn kind="secondary" onClick={() => openTv()}>＋ Add</Btn>
        </div>
      </Card>
      <Segmented key="segmented" small options={[{ value: 'today', label: 'Week' }, { value: 'ideas', label: 'Ideas' }, { value: 'history', label: 'History' }]} value={tab} onChange={setTab} />
      {tab === 'today' && (
        <>
          <Card>
            <SectionTitle>Last 7 days <span class="muted small">avg {fmtMin(week / 7)} a day</span></SectionTitle>
            <Bars data={days} colors={['var(--c3)']} format={(v) => Math.round(v)} />
          </Card>
          <Card>
            <SectionTitle>Daily goal</SectionTitle>
            <p class="muted small">Recommended for {who()}: {rec.goal ? fmtMin(rec.goal) : 'none (under 2)'}. Set your own if you're cutting down step by step.</p>
            <div class="row gap center-v">
              <Stepper value={goal} step={10} min={0} max={480} unit="min" onChange={(v) => setState((st) => ({ settings: { ...st.settings, tvGoalMin: v } }))} />
              {custom && <button type="button" class="link small" onClick={() => setState((st) => ({ settings: { ...st.settings, tvGoalMin: null } }))}>Use recommended</button>}
            </div>
          </Card>
        </>
      )}
      {tab === 'ideas' && <TvIdeas key="tv-ideas" />}
      {tab === 'history' && (list.length ? groupByDay(list.slice(0, 200), 'start').map((g, gi) => (
        <Card key={g.day} delay={gi * 40} class="list-card">
          <SectionTitle>{fmtDay(g.day)} <span class="muted small">{fmtMin(g.items.reduce((a, x) => a + (x.end - x.start) / MIN, 0))}</span></SectionTitle>
          {g.items.map((x, i) => (
            <button type="button" key={x.id} class="list-row pop-in" style={{ '--d': `${Math.min(i, 12) * 35}ms` }} onClick={() => openTv(x)}>
              <span class="row-ico">📺</span>
              <span class="row-main"><span class="row-title">{fmtMin((x.end - x.start) / MIN)}{x.together && <span class="tag">together</span>}</span><span class="row-sub">{x.what || 'Screen time'} · until {fmtTime(x.end)}</span></span>
              <RowTime x={x}>{fmtTime(x.start)}</RowTime>
            </button>
          ))}
        </Card>
      )) : <Empty key="empty" icon="📺" text="No screen time logged. Start the timer when the telly goes on." />)}
    </Board>
  );
}

function TvIdeas() {
  const birth = useStore((s) => s.baby.birth);
  return (
    <>
      <Card>
        <SectionTitle>Instead of the telly</SectionTitle>
        <div class="idea-list">
          {alternatives(birth).map(([e, t, d]) => <div key={t} class="idea"><span class="idea-ico">{e}</span><div><b>{t}</b><p class="muted small">{d}</p></div></div>)}
        </div>
      </Card>
      <Card>
        <SectionTitle>Weaning off screens</SectionTitle>
        <ul class="tip-list">{TV_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
      </Card>
    </>
  );
}

// ======================================================================
// Play
// ======================================================================
export function openPlay(initial = null) {
  openSheet(({ close }) => <PlayForm initial={initial} close={close} />, { title: initial ? 'Edit play' : 'Playtime 🧸' });
}

const kindsFor = (birth) => {
  const m = ageInMonths(birth);
  return PLAY_KINDS.filter((k) => !k.baby || m == null || m < 18);
};
const kindOf = (id) => PLAY_KINDS.find((k) => k.id === id) || { label: 'Play', icon: '🧸' };
const WHO = ['Me', 'Partner', 'Grandparent', 'Sibling', 'Nursery / childminder', 'Friends'];

function playToday(s, kind) {
  const d0 = startOfToday();
  return (s.play || []).filter((p) => p.t >= d0 && (!kind || p.kind === kind)).reduce((a, p) => a + (p.min || 0), 0);
}

function PlayForm({ initial, close }) {
  const s = getState();
  const g = playGuidance(s.baby.birth);
  const lastKind = (s.play || [])[0]?.kind;
  const [p, setP] = useState(() => initial || { t: Date.now(), min: 10, kind: g.kind || lastKind || 'floor', who: null, note: '' });
  const set = (x) => setP((v) => ({ ...v, ...x }));
  const save = () => {
    if (!p.min) { toast('Add how long', 'warn'); return; }
    const before = playToday(getState(), g.kind);
    upsert('play', { ...p, id: p.id || uid(), note: p.note?.trim() || '' }, 't');
    haptic('success');
    close();
    if (initial) { toast('Saved'); return; }
    const after = playToday(getState(), g.kind);
    toast(before < g.goal && after >= g.goal ? `🎉 ${g.what[0].toUpperCase() + g.what.slice(1)} goal reached today!` : `${kindOf(p.kind).icon} ${fmtMin(p.min)} of play logged`);
  };
  return (
    <div class="form">
      <Field label="What kind of play?">
        <Chips options={kindsFor(s.baby.birth).map((k) => ({ value: k.id, label: `${k.icon} ${k.label}` }))} value={p.kind} onChange={(v) => v && set({ kind: v })} />
      </Field>
      <Field label="How long (minutes)">
        <Chips options={[2, 5, 10, 15, 20, 30, 45, 60].map((m) => ({ value: m, label: fmtMin(m) }))} value={p.min} onChange={(v) => v && set({ min: v })} />
        <Stepper value={p.min} step={5} min={0} max={600} unit="min" onChange={(v) => set({ min: v })} />
      </Field>
      <TimeRow value={p.t} onChange={(v) => set({ t: v })} />
      <Field label="Who played? (optional)"><Chips options={WHO} value={p.who} onChange={(v) => set({ who: v })} /></Field>
      <Field label="Note (optional)"><input class="input" value={p.note} placeholder="What did they enjoy?" onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <div class="row gap">
        {initial && <Btn kind="danger" onClick={() => confirmDelete('Delete this play?', () => { remove('play', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function PlayPanel() {
  const s = useStore();
  useNow(60e3);
  const list = s.play || [];
  const g = playGuidance(s.baby.birth);
  const done = playToday(s, g.kind);
  const all = playToday(s);
  const [tab, setTab] = useState('today');
  const [seed, setSeed] = useState(0);
  const days = lastDays().map((d) => ({ label: d.label, values: [list.filter((p) => p.t >= d.start && p.t < d.start + DAY).reduce((a, p) => a + (p.min || 0), 0)] }));
  const weekAgo = startOfToday() - 6 * DAY;
  const kinds = {};
  list.filter((p) => p.t >= weekAgo).forEach((p) => { kinds[p.kind] = (kinds[p.kind] || 0) + (p.min || 0); });
  const kindRows = Object.entries(kinds).sort((a, b) => b[1] - a[1]);
  const ideas = pick(playIdeas(s.baby.birth), 3);
  return (
    <Board id="act-play" title="Play">
      <Card key="card" class="glow-card">
        <div class="row gap center-v">
          <Ring progress={done / g.goal} size={78} color="var(--c4, var(--accent))"><b>{Math.round(done)}</b><small>/{g.goal}</small></Ring>
          <div class="grow">
            <b>{done >= g.goal ? `${g.what[0].toUpperCase() + g.what.slice(1)} goal reached 🎉` : `${fmtMin(g.goal - done)} more ${g.what} to go`}</b>
            <p class="muted small">{g.why}</p>
            {g.kind && all > done && <p class="muted small">Plus {fmtMin(all - done)} of other play today.</p>}
          </div>
        </div>
        <Btn class="full" style={{ marginTop: '12px' }} onClick={() => openPlay()}>＋ Log play</Btn>
      </Card>
      <Segmented key="segmented" small options={[{ value: 'today', label: 'Week' }, { value: 'ideas', label: 'Ideas & help' }, { value: 'history', label: 'History' }]} value={tab} onChange={setTab} />
      {tab === 'today' && (
        <>
          <Card key={seed}>
            <SectionTitle action={<button type="button" class="link small" onClick={() => setSeed(seed + 1)}>Shuffle</button>}>Try today 💡</SectionTitle>
            <ul class="tip-list">{ideas.map((t) => <li key={t}>{t}</li>)}</ul>
          </Card>
          <Card>
            <SectionTitle>Play per day <span class="muted small">minutes</span></SectionTitle>
            <Bars data={days} colors={['var(--c4, var(--accent))']} format={(v) => Math.round(v)} />
            {kindRows.length > 0 && (
              <div class="stats-grid" style={{ marginTop: '10px' }}>
                {kindRows.slice(0, 6).map(([k, m]) => <Stat key={k} label={`${kindOf(k).icon} ${kindOf(k).label.toLowerCase()}`} value={fmtMin(m)} />)}
              </div>
            )}
          </Card>
        </>
      )}
      {tab === 'ideas' && (
        <>
          <Card>
            <SectionTitle>Ideas for {who()}'s age</SectionTitle>
            <ul class="tip-list">{playIdeas(s.baby.birth).map((t) => <li key={t}>{t}</li>)}</ul>
          </Card>
          <Card>
            <SectionTitle>Finding play hard?</SectionTitle>
            <p class="muted small">Lots of parents do – nobody's born knowing how to play with a baby or toddler.</p>
            <ul class="tip-list">{PLAY_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
          </Card>
        </>
      )}
      {tab === 'history' && (list.length ? groupByDay(list.slice(0, 200), 't').map((gr, gi) => (
        <Card key={gr.day} delay={gi * 40} class="list-card">
          <SectionTitle>{fmtDay(gr.day)} <span class="muted small">{fmtMin(gr.items.reduce((a, x) => a + (x.min || 0), 0))}</span></SectionTitle>
          {gr.items.map((x, i) => (
            <button type="button" key={x.id} class="list-row pop-in" style={{ '--d': `${Math.min(i, 12) * 35}ms` }} onClick={() => openPlay(x)}>
              <span class="row-ico">{kindOf(x.kind).icon}</span>
              <span class="row-main"><span class="row-title">{kindOf(x.kind).label}</span><span class="row-sub">{fmtMin(x.min)}{x.who ? ` · with ${x.who.toLowerCase()}` : ''}{x.note ? ` · ${x.note}` : ''}</span></span>
              <RowTime x={x}>{fmtTime(x.t)}</RowTime>
            </button>
          ))}
        </Card>
      )) : <Empty key="empty" icon="🧸" text="No play logged yet. Tummy time, a walk to the park, singing – it all counts." />)}
    </Board>
  );
}

// ======================================================================
// Books
// ======================================================================
export function BookCover({ b, size = 'md', onClick }) {
  return (
    <button type="button" class={`book-cover ${size}`} style={{ '--bk': b?.colour || BOOK_COLOURS[0] }} onClick={onClick}>
      <span class="book-emoji">{b?.emoji || '📖'}</span>
      {size !== 'sm' && <span class="book-title">{b?.title || 'Book'}</span>}
      {b?.fav && <span class="book-fav">♥</span>}
    </button>
  );
}

const readsOf = (s, id) => (s.reads || []).filter((r) => r.bookId === id);

export function openBookForm(initial = null, onSaved) {
  openSheet(({ close }) => <BookForm initial={initial} close={close} onSaved={onSaved} />, { title: initial ? 'Edit book' : 'Add a book 📚' });
}

function BookForm({ initial, close, onSaved }) {
  const [b, setB] = useState(() => initial || { title: '', author: '', emoji: BOOK_EMOJI[Math.floor(Math.random() * BOOK_EMOJI.length)], colour: BOOK_COLOURS[Math.floor(Math.random() * BOOK_COLOURS.length)], fav: false });
  const set = (p) => setB((v) => ({ ...v, ...p }));
  const save = () => {
    if (!b.title.trim()) { toast('Give it a title', 'warn'); return; }
    const item = { ...b, id: b.id || uid(), title: b.title.trim(), author: b.author?.trim() || '', added: b.added || Date.now() };
    upsert('books', item, 'added');
    haptic('success');
    close();
    onSaved?.(item);
  };
  return (
    <div class="form">
      <div class="center"><BookCover b={b} size="lg" /></div>
      <Field label="Title"><input class="input" value={b.title} placeholder="e.g. The Very Hungry Caterpillar" onInput={(e) => set({ title: e.currentTarget.value })} /></Field>
      <Field label="Author (optional)"><input class="input" value={b.author} onInput={(e) => set({ author: e.currentTarget.value })} /></Field>
      <Field label="Cover">
        <div class="chips">{BOOK_EMOJI.map((e) => <button type="button" key={e} class={`chip emoji-chip ${b.emoji === e ? 'on' : ''}`} onClick={() => set({ emoji: e })}>{e}</button>)}</div>
        <div class="swatches">{BOOK_COLOURS.map((c) => <button type="button" key={c} class={`swatch ${b.colour === c ? 'on' : ''}`} onClick={() => set({ colour: c })} aria-label="Colour"><span style={{ '--sw': c }} /></button>)}</div>
      </Field>
      <Toggle label="A favourite ♥" value={b.fav} onChange={(v) => set({ fav: v })} />
      <Btn class="full" onClick={save}>{initial ? 'Save' : 'Add to library'}</Btn>
    </div>
  );
}

function logRead(book, extra = {}) {
  upsert('reads', { id: uid(), t: Date.now(), bookId: book.id, title: book.title, ...extra }, 't');
  haptic('success');
  const n = readsOf(getState(), book.id).length;
  toast(`📖 ${book.title} · read ${n === 1 ? 'once' : `${n} times`}`);
}

export function openBook(id) {
  openSheet(({ close }) => <BookDetail id={id} close={close} />, { title: 'Book' });
}

function BookDetail({ id, close }) {
  const s = useStore();
  const b = (s.books || []).find((x) => x.id === id);
  if (!b) return <Empty icon="📚" text="This book has gone from the library." />;
  const reads = readsOf(s, id);
  return (
    <div class="form">
      <div class="book-head">
        <BookCover b={b} size="lg" />
        <div class="grow">
          <h2 class="book-h">{b.title}</h2>
          {b.author && <p class="muted">{b.author}</p>}
          <p class="muted small">{reads.length ? `Read ${reads.length === 1 ? 'once' : `${reads.length} times`} · last ${ago(reads[0].t)}` : 'Not read yet'}</p>
        </div>
      </div>
      <Btn class="full" onClick={() => logRead(b)}>📖 We just read it</Btn>
      <div class="row gap">
        <Btn kind="secondary" class="grow" onClick={() => upsert('books', { id: b.id, fav: !b.fav }, 'added')}>{b.fav ? '♥ Favourite' : '♡ Favourite'}</Btn>
        <Btn kind="secondary" class="grow" onClick={() => { close(); setTimeout(() => openBookForm(b), 220); }}><Icon name="edit" size={16} /> Edit</Btn>
        <Btn kind="danger" onClick={() => confirmDelete(`Remove "${b.title}" from the library? Its reading log stays.`, () => { remove('books', b.id); close(); })}><Icon name="trash" size={18} /></Btn>
      </div>
      {reads.length > 0 && (
        <>
          <SectionTitle>Reading log</SectionTitle>
          {reads.slice(0, 30).map((r) => (
            <div key={r.id} class="list-row static">
              <span class="row-ico">📖</span>
              <span class="row-main"><span class="row-title">{fmtDay(r.t)}</span><span class="row-sub">{[r.who && `with ${r.who.toLowerCase()}`, r.note].filter(Boolean).join(' · ') || 'Story time'}</span></span>
              <RowTime x={r}>{fmtTime(r.t)}</RowTime>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export function openRead(initial = null) {
  openSheet(({ close }) => <ReadForm initial={initial} close={close} />, { title: initial ? 'Edit story' : 'Story time 📖' });
}

function ReadForm({ initial, close }) {
  const s = useStore();
  const books = s.books || [];
  const counts = {};
  (s.reads || []).forEach((r) => { counts[r.bookId] = (counts[r.bookId] || 0) + 1; });
  const lastRead = {};
  (s.reads || []).forEach((r) => { if (!lastRead[r.bookId]) lastRead[r.bookId] = r.t; });
  const sorted = books.slice().sort((a, b) => (lastRead[b.id] || b.added) - (lastRead[a.id] || a.added));
  const [r, setR] = useState(() => initial || { t: Date.now(), bookId: sorted[0]?.id || null, who: null, note: '' });
  const set = (p) => setR((v) => ({ ...v, ...p }));
  const save = () => {
    const book = books.find((b) => b.id === r.bookId);
    if (!book) { toast('Pick a book', 'warn'); return; }
    upsert('reads', { ...r, id: r.id || uid(), title: book.title, note: r.note?.trim() || '' }, 't');
    haptic('success');
    close();
    toast(initial ? 'Saved' : `📖 ${book.title}`);
  };
  return (
    <div class="form">
      <Field label="Which book?">
        <div class="book-grid pick">
          <button type="button" class="book-cover sm add" onClick={() => openBookForm(null, (b) => set({ bookId: b.id }))}><span class="book-emoji">＋</span></button>
          {sorted.map((b) => (
            <div key={b.id} class={`book-pick ${r.bookId === b.id ? 'on' : ''}`}>
              <BookCover b={b} size="sm" onClick={() => { haptic('light'); set({ bookId: b.id }); }} />
              <small>{b.title}</small>
              {counts[b.id] > 0 && <i>×{counts[b.id]}</i>}
            </div>
          ))}
        </div>
        {!books.length && <p class="muted small">Your library's empty – tap ＋ to add the first book.</p>}
      </Field>
      <TimeRow value={r.t} onChange={(v) => set({ t: v })} />
      <Field label="Who read? (optional)"><Chips options={WHO} value={r.who} onChange={(v) => set({ who: v })} /></Field>
      <Field label="Note (optional)"><input class="input" value={r.note} placeholder="Joined in with the words!" onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <div class="row gap">
        {initial && <Btn kind="danger" onClick={() => confirmDelete('Delete this story?', () => { remove('reads', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function BooksPanel() {
  const s = useStore();
  const books = s.books || [];
  const reads = s.reads || [];
  const [tab, setTab] = useState('library');
  const [sort, setSort] = useState('recent');
  const d0 = startOfToday();
  const counts = {};
  const last = {};
  reads.forEach((r) => { counts[r.bookId] = (counts[r.bookId] || 0) + 1; if (!last[r.bookId]) last[r.bookId] = r.t; });
  const shelf = books.slice().sort(sort === 'most' ? (a, b) => (counts[b.id] || 0) - (counts[a.id] || 0)
    : sort === 'fav' ? (a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || (last[b.id] || 0) - (last[a.id] || 0)
      : sort === 'az' ? (a, b) => a.title.localeCompare(b.title)
        : (a, b) => (last[b.id] || b.added) - (last[a.id] || a.added));
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const a = d0 - i * DAY;
    if (reads.some((r) => r.t >= a && r.t < a + DAY)) streak++;
    else if (i > 0) break;
  }
  const week = reads.filter((r) => r.t >= d0 - 6 * DAY).length;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const topBook = top && books.find((b) => b.id === top[0]);
  return (
    <Board id="act-books" title="Books">
      <Card key="card" class="glow-card">
        <div class="stats-grid">
          <Stat label="stories today" value={reads.filter((r) => r.t >= d0).length} />
          <Stat label="this week" value={week} />
          <Stat label="day streak" value={streak} sub={streak > 1 ? '🔥' : ''} />
          <Stat label="books" value={books.length} />
        </div>
        {topBook && <div class="hint-pill">♥ Most read: <b>{topBook.title}</b> ({top[1]}×)</div>}
        <div class="row gap" style={{ marginTop: '12px' }}>
          <Btn class="grow" onClick={() => openRead()}>📖 Log a story</Btn>
          <Btn kind="secondary" onClick={() => openBookForm()}>＋ Book</Btn>
        </div>
      </Card>
      <Segmented key="segmented" small options={[{ value: 'library', label: 'Library' }, { value: 'stories', label: '🕊️ Stories' }, { value: 'history', label: 'Reading log' }]} value={tab} onChange={setTab} />
      {tab === 'stories' && <StoriesPanel key="stories-panel" />}
      {tab === 'library' && (books.length ? (
        <Card>
          <Chips options={[{ value: 'recent', label: 'Recent' }, { value: 'most', label: 'Most read' }, { value: 'fav', label: 'Favourites' }, { value: 'az', label: 'A–Z' }]} value={sort} onChange={(v) => v && setSort(v)} />
          <div class="book-grid">
            {shelf.map((b, i) => (
              <div key={b.id} class="book-slot pop-in" style={{ '--d': `${Math.min(i, 16) * 30}ms` }}>
                <BookCover b={b} onClick={() => openBook(b.id)} />
                <small>{counts[b.id] ? `read ${counts[b.id]}×` : 'not read yet'}</small>
              </div>
            ))}
          </div>
        </Card>
      ) : <Empty key="empty" icon="📚" text={`Build ${who()}'s library – add the books on their shelf, then log each story you read together.`} action={<Btn onClick={() => openBookForm()}>＋ Add a book</Btn>} />)}
      {tab === 'history' && (reads.length ? groupByDay(reads.slice(0, 300), 't').map((g, gi) => (
        <Card key={g.day} delay={gi * 40} class="list-card">
          <SectionTitle>{fmtDay(g.day)} <span class="muted small">{g.items.length} {g.items.length === 1 ? 'story' : 'stories'}</span></SectionTitle>
          {g.items.map((r, i) => {
            const b = books.find((x) => x.id === r.bookId);
            return (
              <button type="button" key={r.id} class="list-row pop-in" style={{ '--d': `${Math.min(i, 12) * 35}ms` }} onClick={() => openRead(r)}>
                <span class="row-ico"><BookCover b={b || { title: r.title }} size="sm" /></span>
                <span class="row-main"><span class="row-title">{b?.title || r.title}</span><span class="row-sub">{[r.who && `with ${r.who.toLowerCase()}`, r.note].filter(Boolean).join(' · ') || 'Story time'}</span></span>
                <RowTime x={r}>{fmtTime(r.t)}</RowTime>
              </button>
            );
          })}
        </Card>
      )) : <Empty key="empty-2" icon="📖" text="No stories logged yet." />)}
    </Board>
  );
}

// ======================================================================
// Baths
// ======================================================================
const BATH_EXTRAS = [
  { value: 'hair', label: '🧴 Hair wash' }, { value: 'bubbles', label: '🫧 Bubbles' }, { value: 'emollient', label: '💧 Emollient / oil' },
  { value: 'toys', label: '🦆 Bath toys' }, { value: 'shared', label: '👨‍👧 With a grown-up / sibling' }, { value: 'topntail', label: '🧽 Top & tail only' },
];
const extraLabel = (v) => BATH_EXTRAS.find((x) => x.value === v)?.label.replace(/^\S+ /, '') || v;

export function quickBath() {
  const item = { id: uid(), t: Date.now(), extras: [], note: '' };
  upsert('baths', item, 't');
  haptic('success');
  toast('🛁 Bath logged', 'ok', { label: 'Details', run: () => openBath(item) });
}

export function openBath(initial = null) {
  openSheet(({ close }) => <BathForm initial={initial} close={close} />, { title: initial?.note !== undefined && initial?.id ? 'Bath' : 'Bath time 🛁' });
}

function BathForm({ initial, close }) {
  const [b, setB] = useState(() => initial || { t: Date.now(), extras: [], note: '' });
  const set = (p) => setB((v) => ({ ...v, ...p }));
  const save = () => {
    upsert('baths', { ...b, id: b.id || uid(), note: b.note?.trim() || '' }, 't');
    haptic('success');
    close();
    toast(initial?.id ? 'Saved' : '🛁 Bath logged');
  };
  return (
    <div class="form">
      <TimeRow value={b.t} onChange={(v) => set({ t: v })} />
      <Field label="Anything else? (optional)"><Chips multi options={BATH_EXTRAS} value={b.extras || []} onChange={(v) => set({ extras: v })} /></Field>
      <Field label="Note (optional)"><input class="input" value={b.note} placeholder="Loved splashing!" onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <div class="row gap">
        {initial?.id && <Btn kind="danger" onClick={() => confirmDelete('Delete this bath?', () => { remove('baths', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function BathPanel() {
  const s = useStore();
  const now = useNow(60e3);
  const list = s.baths || [];
  const last = list[0];
  const lastHair = list.find((b) => b.extras?.includes('hair'));
  const days = (t) => Math.floor((startOfToday() - (() => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); })()) / DAY);
  const since = (t) => { const d = days(t); return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
  const month = list.filter((b) => b.t >= now - 28 * DAY);
  const span = list.length ? Math.min(4, Math.max(1, (now - list[list.length - 1].t) / (7 * DAY))) : 1;
  const perWeek = list.length >= 2 ? month.length / span : 0;
  const series = lastDays().map((d) => ({ label: d.label, values: [list.filter((b) => b.t >= d.start && b.t < d.start + DAY).length] }));
  const m = ageInMonths(s.baby.birth);
  return (
    <Board id="act-baths" title="Baths">
      <Card key="card" class="glow-card">
        <div class="stats-grid">
          <Stat label="last bath" value={last ? since(last.t) : '—'} sub={last ? fmtTime(last.t) : ''} />
          <Stat label="hair wash" value={lastHair ? since(lastHair.t) : '—'} />
          <Stat label="per week" value={perWeek ? perWeek.toFixed(1) : '—'} sub={perWeek ? 'recently' : 'log a few first'} />
        </div>
        <div class="row gap" style={{ marginTop: '12px' }}>
          <Btn class="grow" onClick={quickBath}>🛁 Bath now</Btn>
          <Btn kind="secondary" onClick={() => openBath()}>＋ Add</Btn>
        </div>
      </Card>
      <Card key="card-2">
        <SectionTitle>Last 7 days</SectionTitle>
        <Bars data={series} colors={['var(--c2)']} />
      </Card>
      <Card key="card-3">
        <SectionTitle>Good to know</SectionTitle>
        <ul class="tip-list">
          {m != null && m < 12 && <li>Babies don't need a bath every day – 2 or 3 times a week is plenty. Topping and tailing (face, neck, hands and bottom) is fine in between.</li>}
          <li>Water should feel warm, not hot – test it with your elbow (about 37°C). Run cold water first, then hot.</li>
          <li>Never leave them alone in the bath, not even for a second – children can drown in a few centimetres of water.</li>
          {m != null && m < 1 && <li>Plain water is best for the first month – no soap or bubbles.</li>}
          <li>A bath as part of the bedtime routine can help them wind down.</li>
        </ul>
      </Card>
      {list.length ? groupByDay(list.slice(0, 120), 't').map((g, gi) => (
        <Card key={g.day} delay={gi * 40} class="list-card">
          <SectionTitle>{fmtDay(g.day)}</SectionTitle>
          {g.items.map((b, i) => (
            <button type="button" key={b.id} class="list-row pop-in" style={{ '--d': `${Math.min(i, 12) * 35}ms` }} onClick={() => openBath(b)}>
              <span class="row-ico">🛁</span>
              <span class="row-main"><span class="row-title">{b.extras?.includes('topntail') ? 'Top & tail' : 'Bath'}</span><span class="row-sub">{[...(b.extras || []).filter((x) => x !== 'topntail').map(extraLabel), b.note].filter(Boolean).join(' · ') || '—'}</span></span>
              <RowTime x={b}>{fmtTime(b.t)}</RowTime>
            </button>
          ))}
        </Card>
      )) : <Empty key="empty" icon="🛁" text="No baths logged yet. One tap on Bath logs it now." />}
    </Board>
  );
}

// ======================================================================
// Page
// ======================================================================
export function ActivitiesScreen() {
  const s = useStore();
  const on = FEATURES.filter((f) => !f.page && featureOn(s, f.id));
  const [tab, setTab] = useState(on[0]?.id);
  const cur = on.some((f) => f.id === tab) ? tab : on[0]?.id;
  return (
    <div class="screen">
      <header class="screen-head"><h1>Activities</h1><ChildChip /></header>
      {!on.length && <Empty icon="🧸" text="Play, books, screen time and baths are switched off. Turn them on in Settings → Trackers." />}
      {on.length > 1 && <Segmented options={on.map((f) => ({ value: f.id, label: `${f.emoji} ${on.length > 3 ? f.tab || f.label : f.label}` }))} value={cur} onChange={setTab} />}
      <div class="tab-body" key={cur}>
        {cur === 'play' && <PlayPanel />}
        {cur === 'books' && <BooksPanel />}
        {cur === 'tv' && <TvPanel />}
        {cur === 'baths' && <BathPanel />}
      </div>
    </div>
  );
}

/** Settings / onboarding picker. */
export function FeaturePicker({ compact }) {
  const features = useStore((s) => s.settings.features || {});
  const pro = useIsPro();
  return (
    <div class={`feature-pick ${compact ? 'compact' : ''}`}>
      {FEATURES.map((f) => (
        <button type="button" key={f.id} class={`feature-chip glass ${features[f.id] ? 'on' : ''}`} onClick={() => { if (!pro && !features[f.id]) { openPro('Extra trackers'); return; } haptic('light'); setFeature(f.id, !features[f.id]); }}>
          <span class="feature-emoji">{f.emoji}</span>
          <span class="feature-text"><b>{f.label}</b>{!compact && <small>{f.desc}</small>}</span>
          {!pro && !features[f.id] ? <ProPill /> : <span class="feature-tick">{features[f.id] ? '✓' : '＋'}</span>}
        </button>
      ))}
    </div>
  );
}
