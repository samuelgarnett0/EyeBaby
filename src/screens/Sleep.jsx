import { ChildChip } from './Children.jsx';
import { tint, LookIcon } from '../lib/emojiTint.js';
import { Board } from '../ui/Board.jsx';
import { guardDouble } from '../ui/double.jsx';
import { useState } from 'preact/hooks';
import { fitCols } from '../lib/cols.js';
import { useWide } from '../ui/CardBoard.jsx';
import { useStore, upsert, remove, getState } from '../lib/store.js';
import { predictSleep, lastNDays } from '../lib/stats.js';
import { fmtTime, fmtDur, fmtElapsed, fmtDay, toLocalInput, fromLocalInput, until, isNight, HOUR } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Segmented, Stat, SectionTitle, Bars, Empty, Btn, Field, useNow, openSheet, toast, confirmDelete, DayRibbon } from '../ui/kit.jsx';
import { ProLockCard } from '../ui/pro.jsx';
import { isPro } from '../lib/pro.js';
import { Icon } from '../ui/icons.jsx';
import { groupByDay } from './Feed.jsx';
import { SleepSoundsCard } from './SleepSounds.jsx';
import { RowTime } from '../ui/who.jsx';

export function startSleep(kind) {
  const s = getState();
  if (s.sleeps.some((x) => !x.end)) { toast('Already asleep – wake up first', 'warn'); return; }
  kind = kind || (isNight(Date.now()) ? 'night' : 'nap');
  const item = { kind, start: Date.now(), end: null };
  guardDouble('sleeps', item, () => {
    if (getState().sleeps.some((x) => !x.end)) return;
    upsert('sleeps', item);
    haptic('success');
    toast(kind === 'night' ? 'Goodnight 🌙' : 'Nap started 💤');
  });
}

export function wakeUp() {
  const open = getState().sleeps.find((x) => !x.end);
  if (!open) return;
  upsert('sleeps', { ...open, end: Date.now() });
  haptic('success');
  toast(`Slept ${fmtDur(Date.now() - open.start)} ☀️`);
}

export function openSleepForm(initial) {
  openSheet(({ close }) => <SleepForm initial={initial} close={close} />, { title: initial ? 'Edit sleep' : 'Add sleep' });
}

function SleepForm({ initial, close }) {
  const [f, setF] = useState(() => initial || { kind: isNight(Date.now() - HOUR) ? 'night' : 'nap', start: Date.now() - HOUR, end: Date.now(), note: '', where: null });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const save = () => {
    if (f.end && f.end <= f.start) { toast('End must be after start', 'warn'); return; }
    if (!f.end && f.start > Date.now() + 60e3) { toast("Can't fall asleep in the future", 'warn'); return; }
    if (!f.end && getState().sleeps.some((x) => !x.end && x.id !== f.id)) { toast('Already asleep – wake up first', 'warn'); return; }
    guardDouble('sleeps', f, () => { upsert('sleeps', f); haptic('success'); toast(f.end ? 'Sleep saved' : `${f.kind === 'night' ? 'Goodnight 🌙' : 'Nap started 💤'} · asleep since ${fmtTime(f.start)}`); close(); }, { editing: !!initial });
  };
  return (
    <div class="form">
      <Segmented options={[{ value: 'nap', label: 'Nap', icon: '💤' }, { value: 'night', label: 'Night sleep', icon: '🌙' }]} value={f.kind} onChange={(v) => set({ kind: v })} />
      <Field label="Fell asleep">
        <input class="input" type="datetime-local" value={toLocalInput(f.start)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) set({ start: v }); }} />
        <div class="chips ago-chips">
          {[0, 5, 10, 15, 20, 30, 45].map((m) => <button type="button" key={m} class="chip" onClick={() => { haptic('light'); const t = Date.now() - m * 60e3; const open = getState().sleeps.some((x) => !x.end && x.id !== f.id); set({ start: t, ...(!open || (f.end && f.end <= t) ? { end: null } : {}) }); }}>{m ? `${m} min ago` : 'Now'}</button>)}
        </div>
      </Field>
      <Field label="Woke up">
        <Segmented small options={[{ value: 'asleep', label: 'Still asleep', icon: '😴' }, { value: 'woke', label: 'Woke up at…', icon: '☀️' }]} value={f.end ? 'woke' : 'asleep'}
          onChange={(v) => set({ end: v === 'asleep' ? null : Math.max(f.start + 5 * 60e3, Math.min(Date.now(), f.start + HOUR)) })} />
        {f.end ? (
          <input class="input" type="datetime-local" value={toLocalInput(f.end)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) set({ end: v }); }} />
        ) : <div class="muted small">The sleep timer starts from {fmtTime(f.start)} and keeps running – tap Wake up when they wake.</div>}
      </Field>
      {f.end && f.end > f.start && <div class="total-pill">{fmtDur(f.end - f.start)}</div>}
      <Field label="Where"><div class="chips">{['Cot', 'Pram', 'Car', 'Arms', 'Bed', 'Sling'].map((w) => <button type="button" key={w} class={`chip ${f.where === w ? 'on' : ''}`} onClick={() => set({ where: f.where === w ? null : w })}>{w}</button>)}</div></Field>
      <Field label="Notes"><textarea class="input" rows="2" value={f.note || ''} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this sleep?', () => { remove('sleeps', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

export function SleepTimerCard() {
  const sleeps = useStore((s) => s.sleeps);
  const birth = useStore((s) => s.baby.birth);
  const now = useNow(1000);
  const p = predictSleep(sleeps, birth, now);
  if (p.asleep) {
    const el = now - p.current.start;
    const prog = p.wakeAt ? Math.min(1, el / (p.wakeAt - p.current.start)) : 0;
    return (
      <Card class="sleep-live glow-card">
        <div class="sleep-live-top">
          <div class="moon-orb breathe">{p.current.kind === 'night' ? '🌙' : '💤'}</div>
          <div>
            <div class="muted small">{p.current.kind === 'night' ? 'Night sleep' : 'Napping'} since {fmtTime(p.current.start)}</div>
            <div class="big-clock">{fmtElapsed(el)}</div>
          </div>
        </div>
        <div class="progress"><span style={{ width: `${prog * 100}%` }} /></div>
        <NextSleepPill p={p} now={now} />
        <Btn class="full" onClick={wakeUp}><Icon name="sun" size={18} /> Wake up</Btn>
      </Card>
    );
  }
  return (
    <Card class="sleep-live">
      <div class="sleep-live-top">
        <div class="moon-orb">☀️</div>
        <div>
          <div class="muted small">Awake{p.awakeSince ? ` since ${fmtTime(p.awakeSince)}` : ''}</div>
          <div class="big-clock">{p.awakeSince ? fmtElapsed(now - p.awakeSince) : '—'}</div>
          <div class="muted small">Wake window ≈ {fmtDur(p.wakeWindow)}{p.stats.usingAgeDefault ? ' (age-based)' : ' (learned)'}</div>
        </div>
      </div>
      {p.awakeSince && <div class="progress"><span style={{ width: `${Math.min(100, ((now - p.awakeSince) / p.wakeWindow) * 100)}%` }} class={now - p.awakeSince > p.wakeWindow ? 'over' : ''} /></div>}
      <NextSleepPill p={p} now={now} />
      <div class="row gap">
        <Btn class="grow" onClick={() => startSleep('nap')}>💤 Start nap</Btn>
        <Btn class="grow" kind="secondary" onClick={() => startSleep('night')}>🌙 Bedtime</Btn>
      </div>
    </Card>
  );
}

/** The next thing to expect: when they'll probably wake (asleep), or the next nap / bedtime (awake). */
function NextSleepPill({ p, now }) {
  const soon = (t) => (t > now ? `in ${fmtDur(t - now)}` : t > now - 90 * 60e3 ? `${fmtDur(now - t)} ago` : null);
  if (p.asleep) {
    if (!p.wakeAt) return <div class="next-sleep muted">⏰ Wake-up estimate after a few more {p.current.kind === 'night' ? 'nights' : 'naps'}</div>;
    const w = soon(p.wakeAt);
    return <div class="next-sleep">⏰ Expected to wake <b>~{fmtTime(p.wakeAt)}</b>{w && <span> · {w}</span>}</div>;
  }
  // next nap if there is one before bedtime, otherwise bedtime
  const nap = p.nextNap && (!p.bedtime || p.nextNap < p.bedtime) ? p.nextNap : null;
  const t = nap || p.bedtime;
  if (!t) return p.awakeSince ? null : <div class="next-sleep muted">😴 Log a sleep to see when the next one is due</div>;
  const w = soon(t);
  const late = t <= now;
  return (
    <div class={`next-sleep ${late ? 'due' : ''}`}>
      {nap ? '😴' : '🌙'} {late ? (nap ? 'Nap due' : 'Bedtime') : nap ? 'Next nap' : 'Bedtime'} <b>~{fmtTime(t)}</b>{w && <span> · {w}</span>}
    </div>
  );
}

function SleepPredict({ sleeps, birth }) {
  useNow(30e3);
  const p = predictSleep(sleeps, birth);
  if (p.asleep) return null;
  return (
    <Card class="predict" delay={40}>
      <div class="predict-head"><Icon name="sparkle" /> <b>Sleep estimates</b><span class="muted small">7-day averages</span></div>
      <div class="predict-pair">
        <div>
          <div class="muted small">Next nap sweet spot</div>
          <div class="big-time">{p.nextNap ? fmtTime(p.nextNap) : '—'}</div>
          {p.nextNap && <div class={`pill ${p.nextNap < Date.now() ? 'warn' : ''}`}>{p.nextNap < Date.now() ? 'overtired soon' : until(p.nextNap)}</div>}
          {!p.nextNap && p.bedtime && <div class="muted small">next sleep is bedtime</div>}
        </div>
        <div>
          <div class="muted small">Typical bedtime</div>
          <div class="big-time">{p.bedtime ? fmtTime(p.bedtime) : '—'}</div>
          {p.stats.bedtimeSd > 0 && <div class="muted small">±{Math.round(p.stats.bedtimeSd)} min</div>}
        </div>
      </div>
      {p.stats.usingAgeDefault && <p class="muted small">Using typical wake windows for baby's age until there's a few days of sleep data.</p>}
    </Card>
  );
}

function WeekRibbons({ sleeps, feeds }) {
  const days = lastNDays(7);
  return (
    <div class="week-ribbons">
      {days.map((d) => (
        <div class="wr-row" key={d.start}>
          <span class="wr-label">{new Date(d.start).toLocaleDateString([], { weekday: 'short' })}</span>
          <DayRibbon dayStart={d.start}
            blocks={sleeps.filter((s) => (s.end || Date.now()) > d.start && s.start < d.end).map((s) => ({ start: Math.max(s.start, d.start), end: Math.min(s.end || Date.now(), d.end), kind: s.kind }))}
            ticks={feeds.filter((f) => f.start >= d.start && f.start < d.end && f.type !== 'pump').map((f) => ({ t: f.start, kind: 'feed' }))} />
        </div>
      ))}
      <div class="wr-axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </div>
  );
}

function SleepHistory({ sleeps }) {
  return sleeps.length ? groupByDay(sleeps.slice(0, 150)).map((g, gi) => (
          <Card key={g.day} delay={gi * 40} class="list-card">
            <SectionTitle>{fmtDay(g.day)}</SectionTitle>
            {g.items.map((s, i) => (
              <button type="button" class="list-row tinted pop-in" style={{ '--d': `${i * 35}ms`, ...tint(s.kind === 'night' ? 'night' : 'nap') }} key={s.id} onClick={() => openSleepForm(s)}>
                <span class="row-ico"><LookIcon k={s.kind === 'night' ? 'night' : 'nap'} /></span>
                <span class="row-main">
                  <span class="row-title">{s.kind === 'night' ? 'Night sleep' : 'Nap'}{s.where && <span class="tag">{s.where}</span>}</span>
                  <span class="row-sub">{fmtTime(s.start)} – {s.end ? fmtTime(s.end) : 'now'}{s.note ? ` · ${s.note}` : ''}</span>
                </span>
                <RowTime x={s}>{s.end ? fmtDur(s.end - s.start) : '…'}</RowTime>
              </button>
            ))}
          </Card>
        )) : <Empty icon="💤" text="No sleep logged yet. Tap Start nap when baby drifts off." />;
}

export function SleepScreen() {
  const sleeps = useStore((s) => s.sleeps);
  const feeds = useStore((s) => s.feeds);
  const birth = useStore((s) => s.baby.birth);
  const [tab, setTab] = useState('insights');
  const st = predictSleep(sleeps, birth).stats;
  const wide = useWide();
  const cur = wide && tab === 'history' ? 'insights' : tab;
  const main = (
    <>
      <SleepTimerCard />
      <SleepSoundsCard />
      <Segmented options={[{ value: 'insights', label: 'Insights' }, { value: 'week', label: 'Week' }, ...(wide ? [] : [{ value: 'history', label: 'History' }])]} value={cur} onChange={setTab} />
      <div class="tab-body" key={cur}>
        {cur === 'insights' && (
          <Board id="sleep-insights" title="Sleep insights">
            <SleepPredict key="sleep-predict" sleeps={sleeps} birth={birth} />
            <Card key="card" delay={80}>
              <SectionTitle>7-day averages</SectionTitle>
              <div class="stats-grid">
                <Stat label="total / day" value={fmtDur(st.totalPerDay)} />
                <Stat label="naps / day" value={st.napsPerDay.toFixed(1)} />
                <Stat label="avg nap" value={fmtDur(st.avgNap)} />
                <Stat label="night sleep" value={fmtDur(st.avgNight)} />
                <Stat label="avg bedtime" value={st.bedtime != null ? fmtTime(new Date().setHours(0, st.bedtime, 0, 0)) : '—'} />
                <Stat label="avg wake-up" value={st.wakeTime != null ? fmtTime(new Date().setHours(0, st.wakeTime, 0, 0)) : '—'} />
                <Stat label="wake window" value={fmtDur(st.avgWakeWindow)} sub={st.usingAgeDefault ? 'age-based' : 'median'} />
                <Stat label="nap time / day" value={fmtDur(st.napPerDay)} />
                <Stat label="age guide" value={fmtDur(st.ageWakeWindow)} sub="wake window" />
              </div>
            </Card>
            {isPro() && <Card key="card-2" delay={130}>
              <SectionTitle>Sleep per day <span class="legend inline"><span><i style={{ background: 'var(--c1)' }} />night</span><span><i style={{ background: 'var(--c2)' }} />naps</span></span></SectionTitle>
              <Bars perDay={(d) => ['night', 'nap'].map((k) => sleeps.filter((x) => x.kind === k).reduce((a, x) => a + Math.max(0, Math.min(x.end || Date.now(), d.end) - Math.max(x.start, d.start)), 0))} names={['night', 'naps']} colors={['var(--c1)', 'var(--c2)']} format={(v) => fmtDur(v, { short: true })} />
            </Card>}
          </Board>
        )}
        {cur === 'week' && !isPro() && <ProLockCard feature="The week view" emoji="🗓️" text="Seven days of sleep and feeds side by side, so patterns jump out." />}
        {cur === 'week' && isPro() && (
          <Card>
            <SectionTitle>Last 7 days <span class="legend inline"><span><i style={{ background: 'var(--c1)' }} />night</span><span><i style={{ background: 'var(--c2)' }} />nap</span><span><i style={{ background: 'var(--c3)' }} />feed</span></span></SectionTitle>
            <WeekRibbons sleeps={sleeps} feeds={feeds} />
          </Card>
        )}
        {cur === 'history' && <SleepHistory sleeps={sleeps} />}
      </div>
    </>
  );
  return (
    <div class="screen">
      <header class="screen-head">
        <h1>Sleep</h1>
        <ChildChip />
        <button class="fab-small" onClick={() => openSleepForm()} aria-label="Add sleep"><Icon name="plus" /></button>
      </header>
      {wide ? (
        <div class="split-wide" ref={fitCols}>
          <div class="split-main">{main}</div>
          <aside class="split-side"><SectionTitle>History</SectionTitle><SleepHistory sleeps={sleeps} /></aside>
        </div>
      ) : main}
    </div>
  );
}

