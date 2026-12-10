// Progress: every chart in one place, over weeks and months, so you can see how far they've come.
import { Board } from '../ui/Board.jsx';
import { useState } from 'preact/hooks';
import { useStore } from '../lib/store.js';
import { ageMonths, fmtAge, fmtDur, toDisplayVol, volUnit, DAY } from '../lib/format.js';
import { Card, SectionTitle, Segmented, Bars, LineChart, Empty, Stat } from '../ui/kit.jsx';
import { ChildChip } from './Children.jsx';
import { useIsPro } from '../lib/pro.js';
import { ProLockCard } from '../ui/pro.jsx';
import { CentileChart } from './Growth.jsx';
import { CATEGORIES, PRESETS } from './Milestones.jsx';
import { LookBackCard } from './Moments.jsx';
import { solidsItems, useFoods } from './Solids.jsx';
import { navigate } from '../lib/nav.js';

const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

/** The last `n` whole weeks (oldest first), clipped so nothing starts before birth. */
function weeks(n, birthT) {
  const end = new Date(); end.setHours(24, 0, 0, 0);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const e = end.getTime() - i * 7 * DAY;
    const s = e - 7 * DAY;
    if (birthT && e <= birthT) continue;
    out.push({ start: Math.max(s, birthT || s), end: e, label: i === 0 ? 'now' : `-${i}w` });
  }
  return out;
}
const daysIn = (w) => Math.max(1, Math.min(7, (Math.min(w.end, Date.now()) - w.start) / DAY));

function Section({ title, sub, children, go, delay }) {
  return (
    <Card delay={delay} class="dev-card">
      <SectionTitle action={go && <button type="button" class="link small" onClick={() => navigate(go)}>Open ›</button>}>{title}{sub && <span class="muted small"> · {sub}</span>}</SectionTitle>
      {children}
    </Card>
  );
}

export function DevelopmentScreen() {
  const s = useStore();
  const pro = useIsPro();
  const foods = useFoods();
  const [span, setSpan] = useState(8);
  const [measure, setMeasure] = useState('weight');
  const { baby, feeds, sleeps, nappies, growth, milestones } = s;
  const birthT = baby.birth ? new Date(`${baby.birth}T00:00:00`).getTime() : null;
  const months = ageMonths(baby.birth);
  const ws = weeks(span, birthT);

  const head = (
    <header class="screen-head"><h1>Progress</h1><ChildChip /></header>
  );
  if (!pro) {
    return (
      <div class="screen">
        {head}
        <ProLockCard feature="The progress overview" emoji="📈" text="Every chart in one place – growth, feeding, weaning, sleep, nappies, words and milestones – so you can see how far they've come." />
      </div>
    );
  }

  // ---- weekly series ----
  const milk = ws.map((w) => {
    const f = feeds.filter((x) => x.start >= w.start && x.start < w.end);
    const d = daysIn(w);
    return { label: w.label, ml: f.filter((x) => x.type === 'bottle').reduce((a, x) => a + (x.amount || 0), 0) / d, feeds: f.filter((x) => x.type === 'bottle' || x.type === 'breast').length / d };
  });
  const sleep = ws.map((w) => {
    const d = daysIn(w);
    const sum = (k) => sleeps.filter((x) => x.kind === k).reduce((a, x) => a + overlap(x.start, x.end || Date.now(), w.start, w.end), 0) / d;
    return { label: w.label, night: sum('night'), nap: sum('nap') };
  });
  const nap = ws.map((w) => {
    const n = nappies.filter((x) => x.t >= w.start && x.t < w.end);
    const d = daysIn(w);
    return { label: w.label, wet: n.filter((x) => x.kind === 'wet').length / d, dirty: n.filter((x) => x.kind === 'dirty').length / d, mixed: n.filter((x) => x.kind === 'mixed').length / d };
  });

  // ---- weaning: new foods tried, week by week, and the running total ----
  const firstTried = {};
  feeds.filter((f) => f.type === 'solids').sort((a, b) => a.start - b.start)
    .forEach((f) => solidsItems(f, foods).forEach((it) => { if (!(it.food in firstTried)) firstTried[it.food] = f.start; }));
  const triedTimes = Object.values(firstTried);
  const wean = ws.map((w) => ({ label: w.label, n: triedTimes.filter((t) => t >= w.start && t < w.end).length }));
  const foodsTotal = triedTimes.length;

  // ---- words: running total by date ----
  const words = milestones.filter((m) => m.cat === 'vocab' && m.date).sort((a, b) => a.date.localeCompare(b.date));
  const wordPts = words.map((w, i) => ({ x: new Date(`${w.date}T12:00:00`).getTime(), y: i + 1 }));

  // ---- milestones per area ----
  const done = new Set(milestones.map((m) => (m.title || '').toLowerCase()));
  const areas = CATEGORIES.filter((c) => c.id !== 'lang' || milestones.some((m) => m.cat === 'lang')).map((c) => {
    const list = PRESETS[c.id] || [];
    return { ...c, n: list.filter((p) => done.has(p.toLowerCase())).length, of: list.length, extra: milestones.filter((m) => m.cat === c.id).length };
  });

  const gSorted = growth.filter((g) => g.weight).sort((a, b) => a.t - b.t);
  const firstW = gSorted[0], lastW = gSorted[gSorted.length - 1];
  const unit = volUnit();

  return (
    <div class="screen">
      {head}
      <Card class="glow-card dev-hero">
        <div class="dev-hero-top">
          <span class="dev-avatar">{baby.emoji || '👶'}</span>
          <div><b>{baby.name || 'Your little one'}</b><div class="muted small">{baby.birth ? `${fmtAge(baby.birth)} old` : 'Add a birthday for age-based charts'}</div></div>
        </div>
        <div class="stats-grid">
          <Stat label="milestones" value={milestones.filter((m) => m.cat !== 'vocab').length} />
          <Stat label="words & signs" value={words.length} />
          <Stat label="foods tried" value={foodsTotal} />
          {firstW && lastW && firstW !== lastW && <Stat label="kg gained" value={`+${(lastW.weight - firstW.weight).toFixed(1)}`} sub={`since ${new Date(firstW.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`} />}
        </div>
      </Card>

      <LookBackCard />

      <Segmented small options={[{ value: 4, label: '4 weeks' }, { value: 8, label: '8 weeks' }, { value: 16, label: '16 weeks' }]} value={span} onChange={setSpan} />

      <Board id="progress" title="Progress">
      <Section title="Growth" sub="on the UK-WHO centiles" go="growth" delay={40}>
        {growth.length && baby.birth ? (
          <>
            <Segmented small options={[{ value: 'weight', label: 'Weight' }, { value: 'length', label: 'Height' }, { value: 'head', label: 'Head' }]} value={measure} onChange={setMeasure} />
            <CentileChart measure={measure} sex={baby.sex} birth={baby.birth} entries={growth} />
          </>
        ) : <Empty key="empty" icon="📏" text="Add a weight or height and their centile chart appears here." />}
      </Section>

      <Section title="Milk" sub="average a day, by week" go="feed" delay={80}>
        <Bars key="bars" data={milk.map((d) => ({ label: d.label, values: [d.ml] }))} colors={['var(--accent)']} format={(v) => toDisplayVol(v)} />
        <div key="div" class="muted small center">{unit} of bottle milk a day</div>
        <Bars key="bars-2" data={milk.map((d) => ({ label: d.label, values: [d.feeds] }))} colors={['var(--accent2)']} height={90} format={(v) => v.toFixed(1)} />
        <div key="div-2" class="muted small center">milk feeds a day</div>
      </Section>

      {(foodsTotal > 0 || (months != null && months >= 5)) && (
        <Section key="section" title="Weaning" sub={`${foodsTotal} food${foodsTotal === 1 ? '' : 's'} tried so far`} go="feed" delay={110}>
          {foodsTotal ? <Bars data={wean.map((d) => ({ label: d.label, values: [d.n] }))} colors={['#fdba74']} format={(v) => `+${v}`} />
            : <Empty icon="🥣" text="Log solids and you'll see new foods tried, week by week." />}
          {foodsTotal > 0 && <div class="muted small center">new foods tried each week</div>}
        </Section>
      )}

      <Section title="Sleep" sub="average a day, by week" go="sleep" delay={140}>
        <Bars key="bars-3" data={sleep.map((d) => ({ label: d.label, values: [d.night, d.nap] }))} colors={['var(--c1)', 'var(--c2)']} format={(v) => fmtDur(v, { short: true })} />
        <div key="div-3" class="legend center"><span><i style={{ background: 'var(--c1)' }} />night</span><span><i style={{ background: 'var(--c2)' }} />naps</span></div>
      </Section>

      <Section title="Nappies" sub="average a day, by week" go="nappy" delay={170}>
        <Bars key="bars-4" data={nap.map((d) => ({ label: d.label, values: [d.wet, d.dirty, d.mixed] }))} colors={['var(--c2)', '#c08a3e', 'var(--c3)']} format={(v) => v.toFixed(1)} />
        <div key="div-4" class="legend center"><span><i style={{ background: 'var(--c2)' }} />wet</span><span><i style={{ background: '#c08a3e' }} />dirty</span><span><i style={{ background: 'var(--c3)' }} />both</span></div>
      </Section>

      <Section title="Words & signs" sub={`${words.length} so far`} go="milestones" delay={200}>
        {wordPts.length > 1 ? <LineChart key="line-chart" points={wordPts} yMin={0} yMax={Math.max(5, wordPts.length + 1)} format={(v) => `${v}`} />
          : <Empty icon="🗣️" text="Log their words and signs to watch their vocabulary grow." />}
      </Section>

      <Section title="Milestones" sub="the suggested ones reached" go="milestones" delay={230}>
        <div key="div-5" class="dev-areas">
          {areas.map((a) => (
            <div key={a.id} class="dev-area">
              <span class="dev-area-ico">{a.icon}</span>
              <div class="grow">
                <div class="dev-area-top"><b>{a.label}</b><small class="muted">{a.n} of {a.of}{a.extra > a.n ? ` · ${a.extra} logged` : ''}</small></div>
                <div class="cat-progress"><span style={{ width: `${(a.n / Math.max(1, a.of)) * 100}%`, background: a.color }} /></div>
              </div>
            </div>
          ))}
        </div>
        <p key="p" class="muted small">Every child goes at their own pace. These are a loose guide, not a test.</p>
      </Section>
      </Board>
    </div>
  );
}
