import { ChildChip } from './Children.jsx';
import { tint, LookIcon } from '../lib/emojiTint.js';
import { Board } from '../ui/Board.jsx';
import { guardDouble } from '../ui/double.jsx';
import { useState } from 'preact/hooks';
import { fitCols } from '../lib/cols.js';
import { useWide } from '../ui/CardBoard.jsx';
import { useStore, upsert, remove } from '../lib/store.js';
import { nappyStats } from '../lib/stats.js';
import { fmtTime, fmtDur, fmtDay, toLocalInput, fromLocalInput, ago, until, ageMonths } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Segmented, Chips, Field, Btn, Toggle, Stat, SectionTitle, Bars, Empty, openSheet, toast, confirmDelete, useNow } from '../ui/kit.jsx';
import { ProLockCard } from '../ui/pro.jsx';
import { isPro } from '../lib/pro.js';
import { Icon } from '../ui/icons.jsx';
import { groupByDay } from './Feed.jsx';
import { RowTime } from '../ui/who.jsx';
import { SinceCard, GutCard } from './NappyStatus.jsx';
import { activeGut, startGut } from '../lib/nappyAlerts.js';

export const NAPPY_KINDS = [
  { value: 'wet', label: 'Wet', icon: '💧' },
  { value: 'dirty', label: 'Dirty', icon: '💩' },
  { value: 'mixed', label: 'Both', icon: '💧💩' },
  { value: 'dry', label: 'Dry', icon: '✨' },
];

export const POO_COLOURS = [
  { id: 'mustard', label: 'Mustard', hex: '#d9a520', note: 'Classic breastfed poo – normal.' },
  { id: 'yellow', label: 'Yellow', hex: '#f2c94c', note: 'Normal, common with breast milk.' },
  { id: 'green', label: 'Green', hex: '#7c9a3a', note: 'Usually fine – can be foremilk, iron, teething or a bug.' },
  { id: 'brown', label: 'Tan / brown', hex: '#94663b', note: 'Normal with formula or solids.' },
  { id: 'orange', label: 'Orange', hex: '#e88a3a', note: 'Usually diet related – normal.' },
  { id: 'black', label: 'Black / tarry', hex: '#2b2320', note: 'Normal as meconium in the first days. After that, get advice.', warn: true },
  { id: 'red', label: 'Red / bloody', hex: '#b8323c', note: 'Could be blood – get medical advice.', warn: true },
  { id: 'white', label: 'White / pale / grey', hex: '#e9e3d6', note: 'Pale poo can be a sign of a liver problem – contact your GP/health visitor promptly.', warn: true },
];
export const CONSISTENCY = ['Watery', 'Runny', 'Seedy', 'Soft / pasty', 'Mushy', 'Formed', 'Hard pellets', 'Mucousy', 'Frothy'];
export const POO_AMOUNTS = [
  { value: 'smear', label: 'Smear' }, { value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' }, { value: 'blowout', label: 'Blowout' },
];
export const WET_AMOUNTS = [{ value: 'light', label: 'Light' }, { value: 'medium', label: 'Medium' }, { value: 'heavy', label: 'Soaked' }];

export function openNappy(kind = 'wet', initial = null) {
  openSheet(({ close }) => <NappyForm kind={initial?.kind || kind} initial={initial} close={close} />, { title: initial ? 'Edit nappy' : 'Nappy change' });
}

export function quickNappy(kind) {
  const item = { kind, t: Date.now(), wet: kind === 'wet' ? 'medium' : null };
  guardDouble('nappies', item, () => {
    upsert('nappies', item, 't');
    haptic('success');
    toast(kind === 'wet' ? 'Wet nappy logged 💧' : 'Logged');
  });
}

const colourOf = (id) => POO_COLOURS.find((c) => c.id === id);

function NappyForm({ kind, initial, close }) {
  const [n, setN] = useState(() => initial || {
    kind, t: Date.now(), wet: kind === 'wet' || kind === 'mixed' ? 'medium' : null,
    colour: null, consistency: null, amount: kind === 'dirty' || kind === 'mixed' ? 'medium' : null,
    bypass: false, rash: false, cream: false, note: '',
  });
  const set = (p) => setN((x) => ({ ...x, ...p }));
  const dirty = n.kind === 'dirty' || n.kind === 'mixed';
  const wet = n.kind === 'wet' || n.kind === 'mixed';
  const col = colourOf(n.colour);
  const save = () => {
    const item = { ...n };
    if (!dirty) Object.assign(item, { colour: null, consistency: null, amount: null });
    if (!wet) item.wet = null;
    guardDouble('nappies', item, () => {
      upsert('nappies', item, 't');
      haptic('success');
      toast(item.bypass ? 'Logged – outfit change time 😅' : initial ? 'Nappy updated' : 'Nappy logged ✨');
      close();
    }, { editing: !!initial });
  };
  return (
    <div class="form">
      <Segmented options={NAPPY_KINDS} value={n.kind} onChange={(v) => set({ kind: v, amount: n.amount || ((v === 'dirty' || v === 'mixed') ? 'medium' : null), wet: n.wet || ((v === 'wet' || v === 'mixed') ? 'medium' : null) })} />
      {wet && <Field label="How wet?"><Segmented small options={WET_AMOUNTS} value={n.wet} onChange={(v) => set({ wet: v })} /></Field>}
      {dirty && (
        <div class="form pop-in">
          <Field label="Colour">
            <div class="swatches">
              {POO_COLOURS.map((c) => (
                <button type="button" key={c.id} class={`swatch ${n.colour === c.id ? 'on' : ''}`} style={{ '--sw': c.hex }} aria-label={c.label}
                  onClick={() => { haptic('light'); set({ colour: n.colour === c.id ? null : c.id }); }}><span /></button>
              ))}
            </div>
            {col && <div class={`swatch-note pop-in ${col.warn ? 'warn' : ''}`}><b>{col.label}</b> – {col.note}</div>}
          </Field>
          <Field label="Consistency"><Chips options={CONSISTENCY} value={n.consistency} onChange={(v) => set({ consistency: v })} /></Field>
          <Field label="Amount"><Segmented small options={POO_AMOUNTS} value={n.amount} onChange={(v) => set({ amount: v, bypass: v === 'blowout' ? true : n.bypass })} /></Field>
        </div>
      )}
      <Card class="sub-card">
        <Toggle label="Bypassed nappy" sub="Leaked past the nappy – onto clothes, bedding or you" value={n.bypass} onChange={(v) => set({ bypass: v })} />
        <Toggle label="Nappy rash" value={n.rash} onChange={(v) => set({ rash: v })} />
        <Toggle label="Barrier cream applied" value={n.cream} onChange={(v) => set({ cream: v })} />
      </Card>
      <Field label="Time">
        <div class="row gap">
          <input class="input" type="datetime-local" value={toLocalInput(n.t)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) set({ t: v }); }} />
          <button type="button" class="mini-btn" onClick={() => set({ t: Date.now() })}>Now</button>
        </div>
      </Field>
      <Field label="Notes"><input class="input" value={n.note} onInput={(e) => set({ note: e.currentTarget.value })} placeholder="Anything unusual?" /></Field>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this nappy?', () => { remove('nappies', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

export function nappySummary(n) {
  const k = NAPPY_KINDS.find((x) => x.value === n.kind) || NAPPY_KINDS[0];
  const c = colourOf(n.colour);
  const bits = [];
  if (n.wet) bits.push(`${WET_AMOUNTS.find((w) => w.value === n.wet)?.label || ''} wet`);
  if (c) bits.push(c.label.toLowerCase());
  if (n.consistency) bits.push(n.consistency.toLowerCase());
  if (n.amount) bits.push(POO_AMOUNTS.find((a) => a.value === n.amount)?.label.toLowerCase());
  return { icon: n.kind === 'dirty' || n.kind === 'mixed' ? '💩' : n.kind === 'dry' ? '✨' : '💧', title: `${k.label} nappy`, detail: bits.join(' · ') || '—', col: c };
}

export function NappyRow({ n, i = 0 }) {
  const s = nappySummary(n);
  return (
    <button type="button" class="list-row tinted pop-in" style={{ '--d': `${Math.min(i, 12) * 35}ms`, ...tint(n.kind) }} onClick={() => openNappy(n.kind, n)}>
      <span class="row-ico"><LookIcon k={n.kind} fallback={s.icon} /></span>
      <span class="row-main">
        <span class="row-title">{s.title}{n.bypass && <span class="tag danger">bypassed</span>}{n.rash && <span class="tag">rash</span>}</span>
        <span class="row-sub">{s.detail}{n.note ? ` · ${n.note}` : ''}</span>
      </span>
      {s.col && <span class="dot-col" style={{ background: s.col.hex }} />}
      <RowTime x={n}>{fmtTime(n.t)}</RowTime>
    </button>
  );
}

export function Insights({ nappies }) {
  useNow(60e3);
  const birth = useStore((s) => s.baby.birth);
  const gutList = useStore((s) => s.gut || []);
  const st = nappyStats(nappies);
  const months = ageMonths(birth);
  const tips = [];
  const recent = nappies.filter((n) => n.t > Date.now() - 2 * 864e5);
  if (recent.some((n) => ['white', 'red'].includes(n.colour) || (n.colour === 'black' && months != null && months > 0.2))) tips.push('A recent nappy had a colour that\'s worth checking with your GP or health visitor.');
  if (months != null && months < 2 && st.days >= 2 && st.wetPerDay < 6) tips.push(`Averaging ${st.wetPerDay.toFixed(1)} wet nappies a day – young babies usually have 6+. If it stays low, check feeding and get advice.`);
  const gut = activeGut(gutList);
  if (gut?.kind !== 'constipation' && recent.filter((n) => n.consistency === 'Hard pellets').length >= 2) tips.push({ t: 'Several hard poos recently – could be constipation.', act: 'Mark as constipated', kind: 'constipation' });
  if (gut?.kind !== 'diarrhoea' && recent.filter((n) => n.consistency === 'Watery').length >= 3) tips.push({ t: 'Lots of watery poos – watch for dehydration (fewer wet nappies, sunken soft spot, drowsiness).', act: 'Mark a diarrhoea episode', kind: 'diarrhoea' });
  const colours = Object.entries(st.colourCounts).sort((a, b) => b[1] - a[1]);
  const totalCol = colours.reduce((a, [, n]) => a + n, 0);
  if (!nappies.length) return <Empty icon="🧷" text="No nappies yet. Tap Wet or Dirty above – one tap logs a wet nappy instantly." />;
  return (
    <Board id="nappy-insights" title="Nappy insights">
      <SinceCard key="since" title="Since the last wee & poo" />
      {tips.map((t) => { const x = typeof t === 'string' ? { t } : t; return <div class="alert info pop-in" key={x.t}><Icon name="alert" size={20} /><div><p>{x.t}</p>{x.act && <button type="button" class="mini-btn" onClick={() => { startGut(x.kind); haptic('medium'); }}>{x.act}</button>}</div></div>; })}
      <Card key="card" class="glow-card" label="Nappies today">
        <SectionTitle>Today</SectionTitle>
        <div class="stats-grid">
          <Stat label="wet" value={st.todayWet} />
          <Stat label="dirty" value={st.todayDirty} />
          <Stat label="last change" value={st.last ? fmtDur(Date.now() - st.last.t) : '—'} sub="ago" />
        </div>
        {st.nextChange && <div class="hint-pill">🧷 Next change usually around <b>{fmtTime(st.nextChange)}</b> ({until(st.nextChange)})</div>}
      </Card>
      <GutCard key="gut" title="Tummy" />
      <Card key="card-2" delay={60}>
        <SectionTitle>7-day averages <span class="muted small">per day</span></SectionTitle>
        <div class="stats-grid">
          <Stat label="changes / day" value={st.perDay.toFixed(1)} />
          <Stat label="wet / day" value={st.wetPerDay.toFixed(1)} />
          <Stat label="dirty / day" value={st.dirtyPerDay.toFixed(1)} />
          <Stat label="avg between" value={fmtDur(st.avgGap)} />
          <Stat label="bypassed" value={st.bypassPerWeek.toFixed(1)} sub="per week" />
        </div>
        {totalCol > 0 && (
          <div class="split">
            <div class="split-bar">{colours.map(([id, n]) => <span key={id} style={{ flexGrow: n / totalCol, background: colourOf(id)?.hex }} />)}</div>
            <div class="legend">{colours.map(([id, n]) => <span key={id}><i style={{ background: colourOf(id)?.hex }} />{colourOf(id)?.label} {Math.round((n / totalCol) * 100)}%</span>)}</div>
          </div>
        )}
      </Card>
      {!isPro() ? <ProLockCard key="pro-lock-card" feature="Trends & charts" emoji="📈" text="A day-by-day chart of wet and dirty nappies." /> :
      <Card key="card-3" delay={120}>
        <SectionTitle>Nappies per day <span class="legend inline"><span><i style={{ background: 'var(--c2)' }} />wet</span><span><i style={{ background: '#c08a3e' }} />dirty</span><span><i style={{ background: 'var(--c3)' }} />both</span></span></SectionTitle>
        <Bars perDay={(d) => { const x = nappies.filter((n) => n.t >= d.start && n.t < d.end); return ['wet', 'dirty', 'mixed'].map((k) => x.filter((n) => n.kind === k).length); }} names={['wet', 'dirty', 'mixed']} colors={['var(--c2)', '#c08a3e', 'var(--c3)']} format={(v) => Math.round(v * 10) / 10} />
      </Card>}
    </Board>
  );
}

function NappyHistory({ nappies }) {
  return nappies.length ? groupByDay(nappies.slice(0, 200), 't').map((g, gi) => (
    <Card key={g.day} delay={gi * 40} class="list-card">
      <SectionTitle>{fmtDay(g.day)} <span class="muted small">{g.items.length} changes</span></SectionTitle>
      {g.items.map((n, i) => <NappyRow key={n.id} n={n} i={i} />)}
    </Card>
  )) : <Empty icon="🧷" text="Nothing logged yet." />;
}

export function NappyScreen() {
  const nappies = useStore((s) => s.nappies);
  const [tab, setTab] = useState('insights');
  const wide = useWide();
  const main = (
    <>
      <div class="quick-row">
        <button class="quick glass pop-in" onClick={() => quickNappy('wet')}><span class="quick-ico">💧</span><span>Wet (1 tap)</span></button>
        <button class="quick glass pop-in" style={{ '--d': '50ms' }} onClick={() => openNappy('dirty')}><span class="quick-ico">💩</span><span>Dirty</span></button>
        <button class="quick glass pop-in" style={{ '--d': '100ms' }} onClick={() => openNappy('mixed')}><span class="quick-ico">🌊</span><span>Both</span></button>
        <button class="quick glass pop-in" style={{ '--d': '150ms' }} onClick={() => openNappy('dry')}><span class="quick-ico">✨</span><span>Dry</span></button>
      </div>
      {!wide && <Segmented options={[{ value: 'insights', label: 'Insights' }, { value: 'history', label: 'History' }]} value={tab} onChange={setTab} />}
      <div class="tab-body" key={wide ? 'w' : tab}>
        {wide || tab === 'insights' ? <Insights nappies={nappies} /> : <NappyHistory nappies={nappies} />}
      </div>
    </>
  );
  return (
    <div class="screen">
      <header class="screen-head">
        <h1>Nappies</h1>
        <ChildChip />
        <button class="fab-small" onClick={() => openNappy('dirty')} aria-label="Log nappy"><Icon name="plus" /></button>
      </header>
      {wide ? (
        <div class="split-wide" ref={fitCols}>
          <div class="split-main">{main}</div>
          <aside class="split-side"><SectionTitle>History</SectionTitle><NappyHistory nappies={nappies} /></aside>
        </div>
      ) : main}
    </div>
  );
}


