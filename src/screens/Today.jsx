import { useStore } from '../lib/store.js';
import { predictFeeds, predictSleep, medStatus } from '../lib/stats.js';
import { fmtTime, fmtDur, fmtClock, fmtAge, fmtVol, ago, until, DAY } from '../lib/format.js';
import { Card, SectionTitle, Stat, DayRibbon, Btn, useNow, openSheet } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { openFeed, feedSummary } from './feedForms.jsx';
import { SleepTimerCard, startSleep, openSleepForm } from './Sleep.jsx';
import { openDose, openReading } from './Health.jsx';
import { openMilestone, openWord } from './Milestones.jsx';
import { openSettings } from './Settings.jsx';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Night shift';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function BreastLive() {
  const timer = useStore((s) => s.timers.breast);
  const now = useNow(1000);
  if (!timer) return null;
  const live = (side) => timer[`acc${side}`] + (timer.side === side && timer.segStart ? now - timer.segStart : 0);
  return (
    <Card class="live-card glow-card" onClick={() => openFeed('breast')}>
      <div class="live-pulse" />
      <span class="row-ico">🤱</span>
      <div class="grow">
        <div class="muted small">{timer.side ? `Feeding on ${timer.side === 'L' ? 'left' : 'right'}` : 'Feed paused'}</div>
        <div class="big-clock">{fmtClock(live('L') + live('R'))}</div>
        <div class="muted small">L {fmtClock(live('L'))} · R {fmtClock(live('R'))}</div>
      </div>
      <Btn kind="secondary" onClick={(e) => { e.stopPropagation(); openFeed('breast'); }}>Open</Btn>
    </Card>
  );
}

const QUICK = [
  { k: 'breast', icon: '🤱', label: 'Breast', run: () => openFeed('breast') },
  { k: 'bottle', icon: '🍼', label: 'Bottle', run: () => openFeed('bottle') },
  { k: 'pump', icon: '💧', label: 'Pump', run: () => openFeed('pump') },
  { k: 'solids', icon: '🥣', label: 'Solids', run: () => openFeed('solids') },
  { k: 'sleep', icon: '💤', label: 'Sleep', run: () => startSleep() },
  { k: 'meds', icon: '💊', label: 'Medicine', run: () => openDose() },
  { k: 'temp', icon: '🌡️', label: 'Temp', run: () => openReading() },
  { k: 'star', icon: '⭐', label: 'Milestone', run: () => openSheet(({ close }) => <MilestonePicker close={close} />, { title: 'Something new?' }) },
];

function MilestonePicker({ close }) {
  return (
    <div class="grid2">
      <button class="big-choice glass pressable" onClick={() => { close(); setTimeout(() => openMilestone(), 200); }}><span>⭐</span>Milestone</button>
      <button class="big-choice glass pressable" onClick={() => { close(); setTimeout(() => openWord(), 200); }}><span>🗣️</span>New word</button>
    </div>
  );
}

function UpNext() {
  const feeds = useStore((s) => s.feeds);
  const sleeps = useStore((s) => s.sleeps);
  const birth = useStore((s) => s.baby.birth);
  const meds = useStore((s) => s.meds);
  const doses = useStore((s) => s.doses);
  const now = useNow(20e3);
  const pf = predictFeeds(feeds, now);
  const ps = predictSleep(sleeps, birth, now);
  const lockedMeds = meds.map((m) => ({ m, st: medStatus(m, meds, doses, now) })).filter((x) => x.st.last && x.st.last.t > now - DAY);
  const items = [];
  if (pf) items.push({ icon: '🍼', title: 'Next feed', time: pf.dueAt, sub: pf.next?.amount ? `≈ ${fmtVol(pf.next.amount)}` : pf.next?.duration ? `≈ ${fmtDur(pf.next.duration)}` : '', warn: pf.overdue });
  if (!ps.asleep && ps.nextNap) items.push({ icon: '💤', title: 'Nap sweet spot', time: ps.nextNap, sub: `wake window ${fmtDur(ps.wakeWindow)}`, warn: ps.nextNap < now });
  if (!ps.asleep && ps.bedtime) items.push({ icon: '🌙', title: 'Bedtime', time: ps.bedtime, sub: 'weekly average' });
  if (ps.asleep && ps.wakeAt) items.push({ icon: '☀️', title: 'Likely wake', time: ps.wakeAt, sub: 'from average sleep length' });
  lockedMeds.forEach(({ m, st }) => items.push({ icon: '💊', title: m.name, time: st.nextAllowed, sub: st.safeNow ? 'window open' : st.limitHit ? '24h limit reached' : 'next dose allowed', ok: st.safeNow, onClick: () => openDose(m.id) }));
  items.sort((a, b) => a.time - b.time);
  if (!items.length) return null;
  return (
    <Card class="upnext" delay={80}>
      <SectionTitle>Up next <span class="muted small">smart estimates</span></SectionTitle>
      {items.map((it, i) => (
        <div class="next-row pop-in" key={it.title} style={{ '--d': `${100 + i * 50}ms` }} onClick={it.onClick}>
          <span class="row-ico">{it.icon}</span>
          <span class="row-main"><span class="row-title">{it.title}</span><span class="row-sub">{it.sub}</span></span>
          <span class="next-time">
            <b>{fmtTime(it.time)}</b>
            <small class={it.warn ? 'warn-txt' : it.ok ? 'ok-txt' : ''}>{it.ok ? '✓ now' : it.warn ? 'overdue' : until(it.time)}</small>
          </span>
        </div>
      ))}
    </Card>
  );
}

function TodaySummary() {
  const feeds = useStore((s) => s.feeds);
  const sleeps = useStore((s) => s.sleeps);
  useNow(60e3);
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const start = d.getTime();
  const today = feeds.filter((f) => f.start >= start);
  const milk = today.filter((f) => f.type === 'bottle' || f.type === 'breast');
  const ml = today.filter((f) => f.type === 'bottle').reduce((a, f) => a + (f.amount || 0), 0);
  const pumped = today.filter((f) => f.type === 'pump').reduce((a, f) => a + (f.amount || 0), 0);
  const sleepMs = sleeps.reduce((a, s) => a + Math.max(0, Math.min(s.end || Date.now(), Date.now()) - Math.max(s.start, start)), 0);
  const lastFeed = feeds.find((f) => f.type === 'bottle' || f.type === 'breast');
  return (
    <Card delay={140}>
      <SectionTitle>Today</SectionTitle>
      <div class="stats-grid">
        <Stat label="feeds" value={milk.length} sub={lastFeed ? `last ${ago(lastFeed.start)}` : ''} />
        <Stat label="bottle" value={fmtVol(ml)} />
        <Stat label="sleep" value={fmtDur(sleepMs)} />
        {pumped > 0 && <Stat label="pumped" value={fmtVol(pumped)} />}
      </div>
      <DayRibbon dayStart={start}
        blocks={sleeps.filter((s) => (s.end || Date.now()) > start).map((s) => ({ start: Math.max(s.start, start), end: s.end || Date.now(), kind: s.kind }))}
        ticks={today.filter((f) => f.type !== 'pump').map((f) => ({ t: f.start, kind: 'feed' }))} />
      <div class="wr-axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </Card>
  );
}

function Recent() {
  const feeds = useStore((s) => s.feeds);
  const sleeps = useStore((s) => s.sleeps);
  const doses = useStore((s) => s.doses);
  const meds = useStore((s) => s.meds);
  const events = [
    ...feeds.slice(0, 10).map((f) => { const s = feedSummary(f); return { t: f.start, icon: s.icon, title: s.title, sub: s.detail, open: () => openFeed(f.type, f) }; }),
    ...sleeps.slice(0, 6).map((s) => ({ t: s.start, icon: s.kind === 'night' ? '🌙' : '💤', title: s.kind === 'night' ? 'Night sleep' : 'Nap', sub: s.end ? fmtDur(s.end - s.start) : 'asleep now', open: () => openSleepForm(s) })),
    ...doses.slice(0, 4).map((d) => ({ t: d.t, icon: '💊', title: meds.find((m) => m.id === d.medId)?.name || 'Medicine', sub: d.dose ? `${d.dose} ${d.unit || ''}` : '', open: () => openDose(d.medId, d) })),
  ].sort((a, b) => b.t - a.t).slice(0, 8);
  if (!events.length) return null;
  return (
    <Card class="list-card" delay={200}>
      <SectionTitle>Recent</SectionTitle>
      {events.map((e, i) => (
        <button type="button" class="list-row pop-in" key={i} style={{ '--d': `${220 + i * 35}ms` }} onClick={e.open}>
          <span class="row-ico">{e.icon}</span>
          <span class="row-main"><span class="row-title">{e.title}</span><span class="row-sub">{e.sub}</span></span>
          <span class="row-time">{ago(e.t)}</span>
        </button>
      ))}
    </Card>
  );
}

export function TodayScreen() {
  const baby = useStore((s) => s.baby);
  return (
    <div class="screen">
      <header class="screen-head hero">
        <div>
          <div class="muted">{greeting()}</div>
          <h1 class="baby-name">{baby.name || 'Little one'} <span class="wave">👋</span></h1>
          {baby.birth && <div class="age-pill">{fmtAge(baby.birth)} old</div>}
        </div>
        <button class="icon-btn glass" onClick={openSettings} aria-label="Settings"><Icon name="gear" /></button>
      </header>
      <BreastLive />
      <div class="quick-grid">
        {QUICK.map((q, i) => (
          <button key={q.k} class="quick glass pop-in" style={{ '--d': `${i * 40}ms` }} onClick={q.run}>
            <span class="quick-ico">{q.icon}</span><span>{q.label}</span>
          </button>
        ))}
      </div>
      <SleepTimerCard />
      <UpNext />
      <TodaySummary />
      <Recent />
    </div>
  );
}

