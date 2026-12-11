import { ChildChip } from './Children.jsx';
import { tint, LookIcon } from '../lib/emojiTint.js';
import { Board } from '../ui/Board.jsx';
import { useState, useRef } from 'preact/hooks';
import { fitCols } from '../lib/cols.js';
import { useStore } from '../lib/store.js';
import { METHODS, feedMethods, setFeedMethod } from '../lib/feedMethods.js';
import { useWide } from '../ui/CardBoard.jsx';
import { feedStats, predictFeeds, pumpStats } from '../lib/stats.js';
import { fmtTime, fmtDur, fmtVol, toDisplayVol, volUnit, until, fmtDay, MIN } from '../lib/format.js';
import { Card, Segmented, Stat, SectionTitle, Bars, Empty, Btn, useNow, toast } from '../ui/kit.jsx';
import { ProLockCard } from '../ui/pro.jsx';
import { isPro } from '../lib/pro.js';
import { Icon } from '../ui/icons.jsx';
import { haptic } from '../lib/native.js';
import { openFeed, feedSummary, MilkTag } from './feedForms.jsx';
import { SolidsPanel } from './Solids.jsx';
import { WeaningGuide } from './Weaning.jsx';
import { RowTime } from '../ui/who.jsx';
import { MilkStockPanel, MilkPill } from './MilkStock.jsx';

export function groupByDay(items, key = 'start') {
  const out = [];
  let cur = null;
  items.forEach((it) => {
    const d = new Date(it[key]); d.setHours(0, 0, 0, 0);
    if (!cur || cur.day !== d.getTime()) { cur = { day: d.getTime(), items: [] }; out.push(cur); }
    cur.items.push(it);
  });
  return out;
}

export function FeedRow({ f, i = 0 }) {
  const s = feedSummary(f);
  return (
    <button type="button" class="list-row tinted pop-in" style={{ '--d': `${Math.min(i, 12) * 35}ms`, ...tint(f.type) }} onClick={() => openFeed(f.type, f)}>
      <span class="row-ico"><LookIcon k={f.type} fallback={s.icon} /></span>
      <span class="row-main">
        <span class="row-title">{s.title}<MilkTag t={s.tag} />{f.night && <span class="tag night">night</span>}</span>
        <span class="row-sub">{s.detail}{f.note ? ` · ${f.note}` : ''}</span>
      </span>
      {s.col && <span class="dot-col" style={{ background: s.col.hex }} title={s.col.label} />}
      <RowTime x={f}>{fmtTime(f.start)}</RowTime>
    </button>
  );
}

function Prediction({ feeds }) {
  useNow(30e3);
  const [open, setOpen] = useState(false);
  const p = predictFeeds(feeds);
  if (!p) {
    return (
      <Card class="predict">
        <div class="predict-head"><Icon name="sparkle" /> <b>Smart estimates</b></div>
        <p class="muted">Log at least 4 feeds and EveryCoo will learn your baby's rhythm from the last 7 days and estimate the next times and amounts.</p>
      </Card>
    );
  }
  return (
    <Card class="predict glow-card">
      <div class="predict-head"><Icon name="sparkle" /> <b>Next feed</b><span class="muted small">from {p.samples} gaps this week</span></div>
      <div class="predict-main">
        <div class="big-time">{fmtTime(p.dueAt)}</div>
        <div class={`pill ${p.overdue ? 'warn' : ''}`}>{p.overdue ? `due ${fmtDur(Date.now() - p.dueAt)} ago` : until(p.dueAt)}</div>
      </div>
      {p.next && (
        <div class="predict-sub">
          {p.next.amount != null && <span>≈ <b>{fmtVol(p.next.amount)}</b>{p.next.amountSd > 2 && <span class="muted"> ±{toDisplayVol(p.next.amountSd)}</span>}</span>}
          {p.next.duration != null && <span>≈ <b>{fmtDur(p.next.duration)}</b> at the breast</span>}
          <span class="muted">window ±{fmtDur(Math.max(10 * MIN, p.next.sd))}</span>
        </div>
      )}
      <button type="button" class="link" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'} next 24 h estimate ({p.upcoming.length} feeds{p.expectedMlNext24 ? ` · ≈${fmtVol(p.expectedMlNext24)}` : ''})</button>
      <div class={`expand ${open ? 'open' : ''}`}>
        <div>
          {p.upcoming.map((u, i) => (
            <div class="sched-row" key={i} style={{ '--d': `${i * 40}ms` }}>
              <span class="sched-dot" />
              <span class="sched-time">{fmtTime(u.t)}</span>
              <span class="muted small">{fmtDay(u.t) !== 'Today' ? fmtDay(u.t) : ''}</span>
              {u.night && <span class="tag night">night</span>}
              <span class="grow" />
              {u.amount != null && <span>{fmtVol(u.amount)}</span>}
              {u.duration != null && u.amount == null && <span>{fmtDur(u.duration)}</span>}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

// A day at a glance, right under the next-feed card: step back through days with the arrows.
function DayFeeds({ feeds, onSeeAll }) {
  const [offset, setOffset] = useState(0);
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const start = new Date(d0); start.setDate(start.getDate() - offset);
  const end = new Date(start); end.setDate(end.getDate() + 1);
  const items = feeds.filter((f) => f.start >= start.getTime() && f.start < end.getTime());
  const oldest = feeds.length ? feeds[feeds.length - 1].start : Date.now();
  const canBack = start.getTime() > oldest;
  const ml = items.filter((f) => f.type === 'bottle').reduce((a, f) => a + (f.amount || 0), 0);
  const breastMin = items.filter((f) => f.type === 'breast').reduce((a, f) => a + ((f.end || f.start) - f.start), 0) / 60e3;
  const count = items.filter((f) => f.type !== 'pump').length;
  const bits = [`${count} feed${count === 1 ? '' : 's'}`];
  if (ml) bits.push(fmtVol(ml));
  if (breastMin >= 1) bits.push(`${Math.round(breastMin)} min breast`);
  const label = offset === 0 ? 'Today' : offset === 1 ? 'Yesterday' : fmtDay(start.getTime());
  const go = (n) => { haptic('light'); setOffset(Math.max(0, offset + n)); };
  return (
    <Card delay={30} class="list-card day-feeds">
      <div class="day-nav">
        <button type="button" class="mini-btn" disabled={!canBack} onClick={() => go(1)} aria-label="Previous day">‹</button>
        <div class="day-nav-title" onClick={() => offset && go(-offset)}>
          <b>{label}</b>
          <small class="muted">{bits.join(' · ')}</small>
        </div>
        <button type="button" class="mini-btn" disabled={offset === 0} onClick={() => go(-1)} aria-label="Next day">›</button>
      </div>
      <div key={offset} class="day-feeds-list">
        {items.length ? items.map((f, i) => <FeedRow key={f.id} f={f} i={i} />) : <p class="muted small center">No feeds logged {offset === 0 ? 'yet today' : 'on this day'}.</p>}
      </div>
      <button type="button" class="link small day-feeds-all" onClick={onSeeAll}>See full history ›</button>
    </Card>
  );
}

export function Overview({ feeds, onSeeAll }) {
  const st = feedStats(feeds);
  const unit = volUnit();
  return (
    <Board id="feed-insights" title="Feeding insights">
      <Prediction key="prediction" feeds={feeds} />
      <DayFeeds key="day-feeds" feeds={feeds} onSeeAll={onSeeAll} />
      <Card key="card" delay={60}>
        <SectionTitle>7-day averages <span class="muted small">per day</span></SectionTitle>
        <div class="stats-grid">
          <Stat label="feeds / day" value={st.feedsPerDay.toFixed(1)} />
          <Stat label={`${unit} bottle / day`} value={toDisplayVol(st.bottleMlPerDay)} />
          <Stat label="avg gap" value={fmtDur(st.avgGap)} />
          <Stat label="night feeds" value={st.nightFeedsPerNight.toFixed(1)} sub="per night" />
          <Stat label="breast min / day" value={Math.round(st.breastMinPerDay)} sub={st.breastAvgMin ? `${Math.round(st.breastAvgMin)} min per feed` : ''} />
          <Stat label="avg bottle" value={st.bottleAvg ? toDisplayVol(st.bottleAvg) : '—'} sub={unit} />
        </div>
        {st.bottleMlPerDay > 0 && (
          <div class="split">
            <div class="split-bar">
              <span style={{ flexGrow: st.byMilkPerDay.formula, background: 'var(--c1)' }} />
              <span style={{ flexGrow: st.byMilkPerDay.breast, background: 'var(--c2)' }} />
              <span style={{ flexGrow: st.byMilkPerDay.mixed, background: 'var(--c3)' }} />
              <span style={{ flexGrow: st.byMilkPerDay.cow || 0, background: '#60a5fa' }} />
              <span style={{ flexGrow: st.byMilkPerDay.lactosefree || 0, background: '#a78bfa' }} />
              <span style={{ flexGrow: st.byMilkPerDay.other || 0, background: '#94a3b8' }} />
            </div>
            <div class="legend">
              <span><i style={{ background: 'var(--c1)' }} />Formula {fmtVol(st.byMilkPerDay.formula)}</span>
              <span><i style={{ background: 'var(--c2)' }} />Breast milk {fmtVol(st.byMilkPerDay.breast)}</span>
              {st.byMilkPerDay.mixed > 0 && <span><i style={{ background: 'var(--c3)' }} />Mixed {fmtVol(st.byMilkPerDay.mixed)}</span>}
              {st.byMilkPerDay.cow > 0 && <span><i style={{ background: '#60a5fa' }} />Cows' milk {fmtVol(st.byMilkPerDay.cow)}</span>}
              {st.byMilkPerDay.lactosefree > 0 && <span><i style={{ background: '#a78bfa' }} />Lactose-free {fmtVol(st.byMilkPerDay.lactosefree)}</span>}
              {st.byMilkPerDay.other > 0 && <span><i style={{ background: '#94a3b8' }} />Other milk {fmtVol(st.byMilkPerDay.other)}</span>}
            </div>
          </div>
        )}
        {st.sideSplit != null && (
          <div class="split">
            <div class="split-bar"><span style={{ flexGrow: st.sideSplit, background: 'var(--c4)' }} /><span style={{ flexGrow: 1 - st.sideSplit, background: 'var(--c5)' }} /></div>
            <div class="legend"><span><i style={{ background: 'var(--c4)' }} />Left {Math.round(st.sideSplit * 100)}%</span><span><i style={{ background: 'var(--c5)' }} />Right {Math.round((1 - st.sideSplit) * 100)}%</span></div>
          </div>
        )}
      </Card>
      {!isPro() ? <ProLockCard key="pro-lock-card" feature="Trends & charts" emoji="📈" text="Day-by-day charts of milk and feeds, so you can spot patterns." /> : <>
      <Card key="card-2" delay={120}>
        <SectionTitle>Bottle milk per day</SectionTitle>
        <Bars perDay={(d) => [feeds.filter((f) => f.type === 'bottle' && f.start >= d.start && f.start < d.end).reduce((a, f) => a + (f.amount || 0), 0)]} colors={['var(--accent)']} format={(v) => toDisplayVol(v)} />
      </Card>
      <Card key="card-3" delay={160}>
        <SectionTitle>Feeds per day</SectionTitle>
        <Bars perDay={(d) => [feeds.filter((f) => (f.type === 'breast' || f.type === 'bottle') && f.start >= d.start && f.start < d.end).length]} colors={['var(--accent2)']} format={(v) => Math.round(v * 10) / 10} />
      </Card>
      </>}
    </Board>
  );
}

export function Pumping({ feeds }) {
  const ps = pumpStats(feeds);
  const pumps = feeds.filter((f) => f.type === 'pump');
  const unit = volUnit();
  if (!pumps.length) return <Empty icon="💧" text="No pumping sessions yet. Log a few and you'll see daily averages, your best time of day to pump and a projected weekly stash." action={<Btn onClick={() => openFeed('pump')}>Log pump</Btn>} />;
  const maxBlock = Math.max(1, ...ps.blocks.map((b) => b.avg));
  return (
    <Board id="feed-pump" title="Pumping">
      <Card key="card" class="glow-card">
        <SectionTitle>Pumping · 7-day averages</SectionTitle>
        <div class="stats-grid">
          <Stat label={`${unit} / day`} value={toDisplayVol(ps.mlPerDay)} />
          <Stat label="sessions / day" value={ps.sessionsPerDay.toFixed(1)} />
          <Stat label="per session" value={toDisplayVol(ps.avgPerSession)} sub={unit} />
          <Stat label="left avg" value={ps.avgL != null ? toDisplayVol(ps.avgL) : '—'} sub={unit} />
          <Stat label="right avg" value={ps.avgR != null ? toDisplayVol(ps.avgR) : '—'} sub={unit} />
          <Stat label="projected / week" value={toDisplayVol(ps.projectedWeek)} sub={unit} />
        </div>
      </Card>
      <Card key="card-2" delay={60}>
        <SectionTitle>Estimated pump plan</SectionTitle>
        <p class="muted small">Typical times found by clustering this week's sessions, with expected output from a time-of-day weighted average.</p>
        {ps.schedule.map((s, i) => (
          <div class="sched-row" key={i}><span class="sched-dot" /><span class="sched-time">{fmtTime(s.t)}</span><span class="grow" />{s.amount != null && <b>{fmtVol(s.amount)}</b>}</div>
        ))}
        {ps.best && <div class="hint-pill">⭐ Best output: {String(ps.best.from).padStart(2, '0')}:00–{String(ps.best.from + 3).padStart(2, '0')}:00 (avg {fmtVol(ps.best.avg)})</div>}
      </Card>
      <Card key="card-3" delay={100}>
        <SectionTitle>Average output by time of day</SectionTitle>
        <div class="heat">
          {ps.blocks.map((b) => (
            <div class="heat-col" key={b.from}>
              <div class="heat-bar" style={{ height: `${(b.avg / maxBlock) * 100}%`, opacity: b.n ? 1 : 0.2 }} />
              <span>{b.from}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card key="card-4" delay={140}>
        <SectionTitle>Pumped per day</SectionTitle>
        <Bars perDay={(d) => [feeds.filter((f) => f.type === 'pump' && f.start >= d.start && f.start < d.end).reduce((a, f) => a + (f.amount || 0), 0)]} colors={['var(--c2)']} format={(v) => toDisplayVol(v)} />
      </Card>
    </Board>
  );
}

function History({ feeds, filter }) {
  const list = filter === 'all' ? feeds : feeds.filter((f) => f.type === filter);
  const groups = groupByDay(list.slice(0, 200));
  if (!list.length) return <Empty icon="🍼" text="Nothing logged yet." />;
  return groups.map((g, gi) => {
    const ml = g.items.filter((f) => f.type === 'bottle').reduce((a, f) => a + (f.amount || 0), 0);
    return (
      <Card key={g.day} delay={gi * 40} class="list-card">
        <SectionTitle>{fmtDay(g.day)} <span class="muted small">{g.items.length} entries{ml ? ` · ${fmtVol(ml)}` : ''}</span></SectionTitle>
        {g.items.map((f, i) => <FeedRow key={f.id} f={f} i={i} />)}
      </Card>
    );
  });
}

const EyeIcon = ({ off }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{off && <path d="M3 3l18 18" />}
  </svg>
);

// Breast / Bottle / Pump / Solids buttons. Hold one to choose which you use;
// with only one in use it becomes a single wide button.
function MethodRow() {
  const s = useStore();
  const on = feedMethods(s);
  const [edit, setEdit] = useState(false);
  const hold = useRef(null);
  const held = useRef(false);
  const used = METHODS.filter((m) => on[m.id]);
  const down = () => { held.current = false; clearTimeout(hold.current); hold.current = setTimeout(() => { held.current = true; haptic('medium'); setEdit(true); }, 520); };
  const up = () => clearTimeout(hold.current);
  const tap = (m) => {
    if (held.current) { held.current = false; return; }
    if (!edit) { openFeed(m.id); return; }
    haptic('light');
    if (!setFeedMethod(m.id, !on[m.id])) toast('Keep at least one way of feeding', 'warn');
  };
  const holdProps = { onPointerDown: down, onPointerUp: up, onPointerLeave: up, onPointerCancel: up, onContextMenu: (e) => e.preventDefault() };
  if (!edit && used.length === 1) {
    const m = used[0];
    return (
      <button type="button" class="feed-one glass pop-in" onClick={() => tap(m)} {...holdProps}>
        <span class="feed-one-ico">{m.icon}</span>{m.id === 'bottle' && <MilkPill />}
        <span class="row-main"><b>Log {m.label.toLowerCase()} feed</b><span class="row-sub">Hold to show other ways of feeding</span></span>
        <Icon name="plus" size={20} />
      </button>
    );
  }
  const list = edit ? METHODS : used;
  return (
    <div class="method-wrap">
      {edit && (
        <div class="method-bar pop-in">
          <span class="muted small grow">Tap 👁 to hide ways you don't use</span>
          <button type="button" class="edit-pill on" onClick={() => { haptic('light'); setEdit(false); }}>Done</button>
        </div>
      )}
      <div class={`quick-row methods n${list.length} ${edit ? 'editing' : ''}`}>
        {list.map((m, i) => (
          <button key={m.id} type="button" class={`quick glass pop-in ${edit && !on[m.id] ? 'm-off' : ''}`} style={{ '--d': `${i * 50}ms`, '--j': `${i * 70}ms` }} onClick={() => tap(m)} {...holdProps}>
            {edit && <span class={`m-eye ${on[m.id] ? '' : 'off'}`}><EyeIcon off={!on[m.id]} /></span>}
            <span class="quick-ico">{m.icon}</span><span>{m.label}</span>{m.id === 'bottle' && !edit && <MilkPill />}
          </button>
        ))}
      </div>
    </div>
  );
}

function HistoryPanel({ feeds, on }) {
  const [filter, setFilter] = useState('all');
  const opts = [{ value: 'all', label: 'All' }, ...METHODS.filter((m) => on[m.id]).map((m) => ({ value: m.id, label: m.label }))];
  return (
    <>
      {opts.length > 2 && <Segmented small options={opts} value={opts.some((o) => o.value === filter) ? filter : 'all'} onChange={setFilter} />}
      <History feeds={feeds} filter={opts.some((o) => o.value === filter) ? filter : 'all'} />
    </>
  );
}

export function FeedScreen() {
  const feeds = useStore((s) => s.feeds);
  const s = useStore();
  const on = feedMethods(s);
  const wide = useWide();
  const [tab, setTab] = useState('overview');
  const first = METHODS.find((m) => on[m.id])?.id || 'bottle';
  const tabs = [
    { value: 'overview', label: 'Insights' },
    on.solids && { value: 'solids', label: 'Solids' },
    on.pump && { value: 'pump', label: 'Pump' },
    (on.bottle || on.pump) && { value: 'stock', label: 'Milk stock' },
    { value: 'guide', label: 'Guide' },
    !wide && { value: 'history', label: 'History' },
  ].filter(Boolean);
  const cur = tabs.some((t) => t.value === tab) ? tab : 'overview';
  const main = (
    <>
      <MethodRow />
      <Segmented small options={tabs} value={cur} onChange={setTab} />
      <div class="tab-body" key={cur}>
        {cur === 'overview' && <Overview feeds={feeds} onSeeAll={() => (wide ? document.querySelector('.split-side')?.scrollIntoView({ behavior: 'smooth' }) : setTab('history'))} />}
        {cur === 'solids' && <SolidsPanel onLog={() => openFeed('solids')} />}
        {cur === 'pump' && <Pumping feeds={feeds} />}
        {cur === 'stock' && <MilkStockPanel showFormula={on.bottle} showStash={on.pump || on.bottle} />}
        {cur === 'guide' && <WeaningGuide />}
        {cur === 'history' && <HistoryPanel feeds={feeds} on={on} />}
      </div>
    </>
  );
  return (
    <div class="screen">
      <header class="screen-head">
        <h1>Feeding</h1>
        <ChildChip />
        <button class="fab-small" onClick={() => openFeed(on.bottle ? 'bottle' : first)} aria-label="Log feed"><Icon name="plus" /></button>
      </header>
      {wide ? (
        <div class="split-wide" ref={fitCols}>
          <div class="split-main">{main}</div>
          <aside class="split-side"><SectionTitle>History</SectionTitle><HistoryPanel feeds={feeds} on={on} /></aside>
        </div>
      ) : main}
    </div>
  );
}
