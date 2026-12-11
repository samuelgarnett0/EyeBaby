import { useState } from 'preact/hooks';
import { tint, LookIcon } from '../lib/emojiTint.js';
import { Fragment } from 'preact';
import { useStore, getState, setState, childList, quickDefaultFor, updateSettings } from '../lib/store.js';
import { predictFeeds, predictSleep, medStatus, nappyStats } from '../lib/stats.js';
import { fmtTime, fmtDur, fmtClock, fmtAge, fmtVol, fmtDay, ago, until, DAY } from '../lib/format.js';
import { Card, SectionTitle, Stat, DayRibbon, Btn, useNow, openSheet, toast } from '../ui/kit.jsx';
import { QuickGrid } from '../ui/QuickGrid.jsx';
import { haptic } from '../lib/native.js';
import { openNappy, quickNappy, nappySummary } from './Nappy.jsx';
import { LowStockBanner, medsForChild, childDoses, openFixDoses } from './Meds.jsx';
import { requiredStatus, fmtDoseAmt } from '../lib/meds.js';
import { switchChild } from '../lib/store.js';
import { openChildren, Avatar, useChildSwipe } from './Children.jsx';
import { Icon } from '../ui/icons.jsx';
import { navigate } from '../lib/nav.js';
import { MedGlyph, medEmoji } from '../ui/medicon.jsx';
import { ProPill, proGate, openPro } from '../ui/pro.jsx';
import { useIsPro, isPro, isFreeQuick, FREE_QUICK_MAX } from '../lib/pro.js';
import { openFeed, feedSummary, MilkTag } from './feedForms.jsx';
import { SleepTimerCard, startSleep, wakeUp, openSleepForm } from './Sleep.jsx';
import { openDose, openReading } from './Health.jsx';
import { openMilestone, openWord } from './Milestones.jsx';
import { openMadeBottle, MadeBottlesCard } from './MadeBottle.jsx';
import { openSick, sickAlerts, SickAlert, SICK_COLOURS, SICK_AMOUNTS } from './Sick.jsx';
import { openGrowth, growthDue } from './Growth.jsx';
import { openLadderLog } from './Allergy.jsx';
import { RowTime } from '../ui/who.jsx';
import { CheckInPopup, TodayFooter, parentName } from './Wellbeing.jsx';
import { FullnessBar } from './Solids.jsx';
import { tummyLevel, fullnessLabel } from '../lib/hunger.js';
import { allFoods } from '../lib/foods.js';
import { feedStats } from '../lib/stats.js';
import { TvLiveCard, BathLiveCard, toggleTv, openPlay, openRead, featureOn, FeaturePicker, quickBath, setFeature } from './Activities.jsx';
import { UpcomingOccasionCard, quickPresent } from './Occasions.jsx';
import { SchoolTodayCard, openSchoolBag } from './School.jsx';
import { VaccineDueCard } from './Vaccines.jsx';
import { MilkStockBanner, MilkPill } from './MilkStock.jsx';
import { NappyBanner } from './NappyStatus.jsx';
import { extraCards, openAddCard } from './HomeExtra.jsx';
import { CardBoard } from '../ui/CardBoard.jsx';
import { feedMethods, setFeedMethod } from '../lib/feedMethods.js';
import { UpcomingApptCard, openAppt } from './Appointments.jsx';
import { SoundMini, useSound } from './SleepSounds.jsx';
import { openSleepMode } from './SleepMode.jsx';
import { sendUpdates } from './Swap.jsx';
import { toggleSound, soundState } from '../lib/sounds.js';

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

// Every action that can live on the home grid. Medicines get one tile each.
export function quickCatalog(st = getState(), { all = false } = {}) {
  const asleep = st.sleeps.some((x) => !x.end);
  const cat = {
    breast: { icon: '🤱', label: 'Breast', run: () => openFeed('breast') },
    bottle: { icon: '🍼', label: 'Bottle', run: () => openFeed('bottle'), pill: <MilkPill /> },
    madebottle: { icon: '⏳', label: 'Made bottle', run: () => openMadeBottle() },
    pump: { icon: '🫙', label: 'Pump', run: () => openFeed('pump') },
    solids: { icon: '🥣', label: 'Solids', run: () => openFeed('solids') },
    sleep: { icon: asleep ? '☀️' : '💤', label: asleep ? 'Wake up' : 'Sleep', run: () => (asleep ? wakeUp() : startSleep()) },
    nap: { icon: '😴', label: 'Add sleep', run: () => openSleepForm() },
    nappy: { icon: '🧷', label: 'Nappy', run: () => openNappy('dirty') },
    wet: { icon: '💧', label: 'Wet nappy', run: () => quickNappy('wet') },
    dirty: { icon: '💩', label: 'Dirty nappy', run: () => openNappy('dirty') },
    meds: { icon: '💊', label: 'Medicine', run: () => { window.__healthTab = 'meds'; navigate('health'); } },
    temp: { icon: '🌡️', label: 'Temp', run: () => openReading() },
    sign: { icon: '🤟', label: 'New sign', run: () => openWord(null, { mode: 'sign' }) },
    milestone: { icon: '⭐', label: 'Milestone', run: () => openSheet(({ close }) => <MilestonePicker close={close} />, { title: 'Something new?' }) },
    word: { icon: '🗣️', label: 'New word', run: () => openWord() },
    sick: { icon: '🤮', label: 'Sick', run: () => openSick() },
    growth: { icon: '📏', label: 'Measurements', run: () => openGrowth() },
    ladder: { icon: '🪜', label: 'Milk ladder', run: () => openLadderLog() },
    appt: { icon: '🩺', label: 'Appointment', run: () => openAppt() },
    swap: { icon: '📲', label: 'Send to partner', run: () => sendUpdates() },
    sleepmode: { icon: '🌙', label: 'Sleep mode', run: () => openSleepMode() },
    sounds: { icon: soundState().id ? '🔇' : '🎶', label: soundState().id ? 'Stop sounds' : 'Sleep sounds', run: () => toggleSound() },
  };
  const fm = feedMethods(st);
  // With { all: true } (the "Add to home" sheet) switched-off extras are offered too; adding one switches it on.
  const off = (k, extra) => { if (all) cat[k] = { ...cat[k], ...extra }; else delete cat[k]; };
  if (!fm.breast) off('breast', { method: 'breast' });
  if (!fm.bottle) { off('bottle', { method: 'bottle' }); off('madebottle', { method: 'bottle' }); }
  if (!fm.pump) off('pump', { method: 'pump' });
  if (!fm.solids) off('solids', { method: 'solids' });
  const extra = {
    play: ['play', { icon: '🧸', label: 'Play', run: () => openPlay() }],
    book: ['books', { icon: '📖', label: 'Story', run: () => openRead() }],
    bath: ['baths', { icon: '🛁', label: 'Bath', run: () => quickBath() }],
    present: ['occasions', { icon: '🎁', label: 'Present', run: () => quickPresent() }],
    school: ['school', { icon: '🎒', label: 'School bag', run: () => openSchoolBag() }],
    tv: ['tv', { icon: st.timers?.tv ? '⏹️' : '📺', label: st.timers?.tv ? 'TV off' : 'TV on', run: () => toggleTv() }],
  };
  Object.entries(extra).forEach(([k, [feature, item]]) => {
    if (featureOn(st, feature)) cat[k] = item;
    else if (all) cat[k] = { ...item, feature };
  });
  medsForChild(st).forEach((m) => {
    cat[`med:${m.id}`] = { icon: m.photo && !m.icon ? <img class="quick-photo" src={m.photo} alt="" /> : <MedGlyph m={m} photo={false} size={26} />, emoji: medEmoji(m), label: m.name.replace(/^infant\s+/i, ''), run: () => openDose(m.id) };
  });
  return cat;
}

/** Quick log buttons anyone can use: feeds, nappies, made bottle, sleep, medicine and sick. The rest are Pro. */
/** The buttons actually shown: free users get the free ones, 8 at most. */
export function shownQuick(st, cat = quickCatalog(st), pro = isPro(st)) {
  const order = st.quick.filter((k) => cat[k]);
  return pro ? order : order.filter(isFreeQuick).slice(0, FREE_QUICK_MAX);
}
/** A sensible first pick for this child's age. */
function suggestedQuick(st, cat, pro) {
  const birth = st.baby.birth;
  const months = birth ? (Date.now() - new Date(birth + 'T12:00:00').getTime()) / (30.4375 * 864e5) : 0;
  // a bit of everything first (feeds, nappies, sleep, medicine, sick), then the rest
  const order = months >= 12
    ? ['solids', 'bottle', 'nappy', 'sleep', 'meds', 'sick', 'nap', 'dirty', 'wet', 'breast', 'madebottle', 'pump']
    : ['breast', 'bottle', 'madebottle', 'nappy', 'sleep', 'meds', 'wet', 'sick', 'dirty', 'solids', 'nap', 'pump'];
  const free = order.filter((k) => cat[k]);
  if (!pro) return free.slice(0, FREE_QUICK_MAX);
  return [...free, ...quickDefaultFor(birth).filter((k) => cat[k] && !free.includes(k))].slice(0, 12);
}
const saveQuick = (list) => { setState({ quick: list }); updateSettings({ quickPicked: true, quickPickPending: false }); };

export function openQuickPicker() {
  openSheet(({ close }) => <QuickPicker close={close} />, { title: 'Pick your quick logs' });
}

function QuickPicker({ close }) {
  const st = useStore();
  const pro = useIsPro();
  const cat = quickCatalog(st);
  const first = !st.settings.quickPicked;
  const [sel, setSel] = useState(() => (first ? suggestedQuick(st, cat, pro) : shownQuick(st, cat, pro)));
  const max = pro ? Infinity : FREE_QUICK_MAX;
  const keys = Object.keys(cat).sort((a, b) => (isFreeQuick(b) ? 1 : 0) - (isFreeQuick(a) ? 1 : 0));
  const toggle = (k) => {
    if (!pro && !isFreeQuick(k)) { openPro('More Quick log buttons'); return; }
    if (sel.includes(k)) { haptic('light'); setSel(sel.filter((x) => x !== k)); return; }
    if (sel.length >= max) { haptic('warning'); toast(`Free Quick log holds ${FREE_QUICK_MAX} – take one off first, or get Pro for as many as you like`, 'warn'); return; }
    haptic('light'); setSel([...sel, k]);
  };
  return (
    <div class="form">
      <p class="muted">Choose the buttons you'll tap most – {pro ? 'as many as you like' : `up to ${FREE_QUICK_MAX}`}. The order you pick them in is the order they show. Change them any time with Edit.</p>
      <div class="qp-count"><b>{sel.length}</b>{pro ? ' picked' : ` of ${FREE_QUICK_MAX}`}</div>
      <div class="add-grid qp-grid">
        {keys.map((k) => {
          const on = sel.indexOf(k);
          const lockedPro = !pro && !isFreeQuick(k);
          return (
            <button key={k} type="button" class={`quick glass ${on >= 0 ? 'qp-on' : ''} ${lockedPro ? 'qp-locked' : ''}`} onClick={() => toggle(k)}>
              <span class="quick-ico">{cat[k].icon}</span><span class="quick-label">{cat[k].label}</span>
              {on >= 0 && <span class="qp-num">{on + 1}</span>}
              {lockedPro && <ProPill class="qp-pro" />}
            </button>
          );
        })}
      </div>
      <Btn class="full" disabled={!sel.length} onClick={() => { haptic('success'); saveQuick(sel); toast('Quick log set ✨'); close(); }}>{sel.length ? `Use these ${sel.length}` : 'Pick at least one'}</Btn>
    </div>
  );
}

const FEATURE_NAME = { play: 'Play tracker', books: 'Books tracker', baths: 'Baths tracker', occasions: 'Occasions & presents', school: 'School & nursery', tv: 'Screen-time tracker' };

function AddQuickSheet({ close }) {
  const st = useStore();
  const pro = useIsPro();
  const cat = quickCatalog(st, { all: true });
  const shown = shownQuick(st, quickCatalog(st), pro);
  const hidden = Object.keys(cat).filter((k) => !shown.includes(k));
  if (!hidden.length) return <p class="muted center">Everything is already on your home screen ✨</p>;
  const add = (k) => {
    if (!pro && !isFreeQuick(k)) { openPro('More Quick log buttons'); return; }
    if (!pro && shown.length >= FREE_QUICK_MAX) { haptic('warning'); toast(`Free Quick log holds ${FREE_QUICK_MAX} – take one off first, or get Pro for as many as you like`, 'warn'); return; }
    haptic('success');
    const it = cat[k];
    if (it.feature) setFeature(it.feature, true);
    if (it.method) setFeedMethod(it.method, true);
    setState((s) => ({ quick: [...shown, k, ...s.quick.filter((x) => !shown.includes(x) && x !== k)] }));
    if (it.feature) toast(`${FEATURE_NAME[it.feature]} switched on`);
    if (hidden.length === 1) close();
  };
  const tile = (k, i) => (
    <button key={k} type="button" class="quick glass pop-in" style={{ '--d': `${i * 30}ms` }} onClick={() => add(k)}>
      <span class="quick-ico">{cat[k].icon}</span><span class={`quick-label ${cat[k].label.length > 10 && !cat[k].label.includes(" ") ? "long" : ""}`}>{cat[k].label}</span>
      {(cat[k].feature || cat[k].method) && <span class="quick-new">off</span>}
      {!pro && !isFreeQuick(k) && <ProPill class="qp-pro" />}
    </button>
  );
  const main = hidden.filter((k) => !cat[k].feature && !cat[k].method);
  const extras = hidden.filter((k) => cat[k].feature || cat[k].method);
  return (
    <div class="form">
      {!pro && <p class="muted small">{shown.length} of {FREE_QUICK_MAX} free buttons used. Feeds, nappies, made bottle, sleep, medicine and sick are free – the rest come with Pro.</p>}
      {main.length > 0 && <div class="add-grid">{main.map(tile)}</div>}
      {extras.length > 0 && (
        <>
          <SectionTitle>Optional extras</SectionTitle>
          <p class="muted small">Not switched on yet – adding one turns it on (you can switch it off again in Settings).</p>
          <div class="add-grid">{extras.map((k, i) => tile(k, i + main.length))}</div>
        </>
      )}
    </div>
  );
}

function HomeActions({ size = 'normal' }) {
  const st = useStore();
  useSound(); // keeps the Sleep sounds tile's label in step
  const [editing, setEditing] = useState(false);
  const pro = useIsPro();
  const cat = quickCatalog(st);
  const order = shownQuick(st, cat, pro);
  // first use: everything greyed until they pick their own (free users always; Pro users when new)
  const needsPick = !st.settings.quickPicked && (!pro || st.settings.quickPickPending);
  const reset = () => { const c = quickDefaultFor(getState().baby.birth).filter((k) => cat[k] && (pro || isFreeQuick(k))); setState({ quick: pro ? c : c.slice(0, FREE_QUICK_MAX) }); toast('Reset to default'); };
  return (
    <div class={`home-actions qa-${size}`}>
      <div class="section-title qa-head">
        <h3>Quick log</h3>
        {!needsPick && <div class="row gap">
          {editing && <button type="button" class="link small" onClick={reset}>Reset</button>}
          {editing && <button type="button" class="link small" onClick={openQuickPicker}>Pick</button>}
          <button type="button" class={`edit-pill ${editing ? 'on' : ''}`} onClick={() => { haptic('light'); setEditing(!editing); }}>
            {editing ? 'Done' : <><Icon name="edit" size={14} /> Edit</>}
          </button>
        </div>}
      </div>
      <div class={`qa-wrap ${needsPick ? 'qa-pick' : ''}`}>
        <QuickGrid
          order={order}
          actions={cat}
          editing={editing && !needsPick}
          onReorder={(o) => setState({ quick: [...o, ...st.quick.filter((k) => !o.includes(k))] })}
          onRemove={(k) => setState((s) => ({ quick: s.quick.filter((x) => x !== k) }))}
          onAdd={() => openSheet(({ close }) => <AddQuickSheet close={close} />, { title: 'Add to home' })}
          locked={needsPick ? () => openQuickPicker() : null}
        />
        {needsPick && (
          <div class="qa-pick-over pop-in">
            <Btn onClick={openQuickPicker}>Pick your quick logs</Btn>
            <span class="qa-pick-hint">Choose the {pro ? '' : `${FREE_QUICK_MAX} `}buttons you'll use most</span>
          </div>
        )}
      </div>
      {editing && !needsPick && <p class="muted small center pop-in">Drag to reorder · tap − to remove · + to add more{pro ? '' : ` · ${order.length} of ${FREE_QUICK_MAX}`}</p>}
    </div>
  );
}

// One-time card for people who set up before the optional trackers existed.
function TrackersIntro() {
  const seen = useStore((s) => s.settings.trackersIntro && s.settings.trackersIntro2);
  if (seen) return null;
  return (
    <Card class="glow-card intro-card pop-in">
      <SectionTitle action={<button type="button" class="link small" onClick={() => updateSettings({ trackersIntro: true, trackersIntro2: true })}>Done</button>}>New: optional trackers ✨</SectionTitle>
      <p class="muted small">Switch on any you'd like – each adds a button to Quick log and an Activities page. Change them any time in Settings.</p>
      <FeaturePicker compact />
    </Card>
  );
}

function MilestonePicker({ close }) {
  return (
    <div class="grid2">
      <button class="big-choice glass pressable" onClick={() => { close(); setTimeout(() => openMilestone(), 200); }}><span>⭐</span>Milestone</button>
      <button class="big-choice glass pressable" onClick={() => { close(); setTimeout(() => openWord(), 200); }}><span>🗣️</span>New word</button>
      <button class="big-choice glass pressable wide" onClick={() => { close(); setTimeout(() => openWord(null, { mode: 'sign' }), 200); }}><span>🤟</span>New sign (Makaton, BSL…)</button>
    </div>
  );
}

function UpNext({ size = 'normal' }) {
  const feeds = useStore((s) => s.feeds);
  const sleeps = useStore((s) => s.sleeps);
  const birth = useStore((s) => s.baby.birth);
  const meds = useStore((s) => s.meds);
  const doses = useStore((s) => s.doses);
  const now = useNow(20e3);
  const pf = predictFeeds(feeds, now);
  const ps = predictSleep(sleeps, birth, now);
  const nappies = useStore((s) => s.nappies);
  const ns = nappyStats(nappies, now);
  const st0 = useStore();
  const lockedMeds = medsForChild(st0).filter((m) => m.kind !== 'required').map((m) => ({ m, st: medStatus(m, meds, doses, now) })).filter((x) => x.st.last && x.st.last.t > now - DAY);
  const items = [];
  if (pf) items.push({ icon: '🍼', title: 'Next feed', time: pf.dueAt, sub: pf.next?.amount ? `≈ ${fmtVol(pf.next.amount)}` : pf.next?.duration ? `≈ ${fmtDur(pf.next.duration)}` : '', warn: pf.overdue });
  // big: the feeds after that too, so the whole afternoon or night is in view
  if (pf && size === 'big') (pf.upcoming || []).filter((u) => u.t > pf.dueAt + 30 * 60e3).slice(0, 3).forEach((u, i) => items.push({ icon: '🍼', title: i === 0 ? 'Feed after' : 'Then a feed', time: u.t, sub: u.amount ? `≈ ${fmtVol(u.amount)}` : 'estimate', key: `feed${i}` }));
  if (size === 'big') medsForChild(st0).filter((m) => m.schedule?.length).forEach((m) => {
    const next = m.schedule.map((hm) => { const [h, mi] = hm.split(':').map(Number); const d = new Date(now); d.setHours(h, mi, 0, 0); if (d.getTime() < now) d.setDate(d.getDate() + 1); return d.getTime(); }).sort((a, b) => a - b)[0];
    if (next && next - now < DAY) items.push({ icon: <MedGlyph m={m} photo={false} size={22} />, title: m.name, time: next, sub: 'scheduled dose', key: `sched${m.id}`, onClick: () => openDose(m.id) });
  });
  if (!ps.asleep && ps.nextNap) items.push({ icon: '💤', title: 'Nap sweet spot', time: ps.nextNap, sub: `wake window ${fmtDur(ps.wakeWindow)}`, warn: ps.nextNap < now });
  if (!ps.asleep && ps.bedtime) items.push({ icon: '🌙', title: 'Bedtime', time: ps.bedtime, sub: 'weekly average' });
  if (ps.asleep && ps.wakeAt) items.push({ icon: '☀️', title: 'Likely wake', time: ps.wakeAt, sub: 'from average sleep length' });
  if (ns.nextChange) items.push({ icon: '🧷', title: 'Nappy check', time: ns.nextChange, sub: `usually every ${fmtDur(ns.avgGap)}`, warn: ns.nextChange < now - 30 * 60e3, onClick: () => openNappy('wet') });
  lockedMeds.forEach(({ m, st }) => items.push({ icon: <MedGlyph m={m} photo={false} size={22} />, title: m.name, time: st.nextAllowed, sub: st.safeNow ? 'can be given if needed' : st.limitHit ? '24h limit reached' : 'next dose allowed (if needed)', ok: st.safeNow, onClick: () => openDose(m.id) }));
  items.sort((a, b) => a.time - b.time);
  if (!items.length) return null;
  const shown = size === 'compact' ? items.slice(0, 2) : items;
  return (
    <Card class={`upnext up-${size}`} delay={80}>
      <SectionTitle>Up next <span class="muted small">{size === 'compact' && items.length > 2 ? `+${items.length - 2} more` : 'smart estimates'}</span></SectionTitle>
      {shown.map((it, i) => (
        <div class="next-row pop-in" key={it.key || it.title} style={{ '--d': `${100 + i * 50}ms` }} onClick={it.onClick}>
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

/** How today compares with the last 7 days at the same time of day. */
function UsualByNow({ feeds, sleeps, nappies, start, today }) {
  const now = Date.now(), into = now - start;
  const days = [];
  for (let k = 1; k <= 7; k++) {
    const a = start - k * DAY, b = a + into;
    const f = feeds.filter((x) => x.start >= a && x.start < b && (x.type === 'bottle' || x.type === 'breast'));
    const n = nappies.filter((x) => x.t >= a && x.t < b && x.kind !== 'dry');
    const sl = sleeps.reduce((t, x) => t + Math.max(0, Math.min(x.end || now, b) - Math.max(x.start, a)), 0);
    if (f.length || n.length || sl) days.push({ feeds: f.length, ml: f.filter((x) => x.type === 'bottle').reduce((t, x) => t + (x.amount || 0), 0), sleep: sl, nappies: n.length });
  }
  if (days.length < 2) return null;
  const avg = (k) => days.reduce((t, d) => t + d[k], 0) / days.length;
  const rows = [
    { k: 'feeds', label: 'Milk feeds', pill: 'feed', fmt: (v) => v.toFixed(v < 10 && v % 1 ? 1 : 0) },
    { k: 'ml', label: 'Bottle', pill: 'feed', fmt: (v) => fmtVol(v), hide: !avg('ml') && !today.ml },
    { k: 'sleep', label: 'Sleep', pill: 'sleep', fmt: (v) => fmtDur(v) },
    { k: 'nappies', label: 'Nappies', pill: 'nappy', fmt: (v) => v.toFixed(v % 1 ? 1 : 0) },
  ].filter((r) => !r.hide);
  return (
    <div class="usual">
      {rows.map((r) => {
        const u = avg(r.k), t = today[r.k], diff = u ? (t - u) / u : 0;
        const tag = Math.abs(diff) < 0.15 ? 'about usual' : diff > 0 ? 'more than usual' : 'less than usual';
        return (
          <div key={r.k} class="usual-row">
            <span class="grow"><span class={`rib-pill ${r.pill}`}>{r.label}</span></span>
            <b class={`usual-tag ${Math.abs(diff) < 0.15 ? 'same' : diff > 0 ? 'up' : 'down'}`}>{r.fmt(t)}</b>
            <span class="usual-was">usually {r.fmt(u)}</span>
            <span class="sr-only">{tag}</span>
          </div>
        );
      })}
    </div>
  );
}

function TodaySummary({ size = 'normal' }) {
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
  const nappies = useStore((s) => s.nappies);
  const ns = nappyStats(nappies);
  return (
    <Card delay={140} class={`sum-${size}`}>
      <SectionTitle>Today</SectionTitle>
      <div class="stats-grid">
        <Stat label="feeds" value={milk.length} sub={lastFeed ? `last ${ago(lastFeed.start)}` : ''} />
        <Stat label="bottle" value={fmtVol(ml)} />
        <Stat label="sleep" value={fmtDur(sleepMs)} />
        <Stat label="wet / dirty" value={`${ns.todayWet} / ${ns.todayDirty}`} sub={ns.last ? `changed ${ago(ns.last.t)}` : ''} />
        {pumped > 0 && <Stat label="pumped" value={fmtVol(pumped)} />}
      </div>
      <DayRibbon dayStart={start}
        blocks={sleeps.filter((s) => (s.end || Date.now()) > start).map((s) => ({ start: Math.max(s.start, start), end: s.end || Date.now(), kind: s.kind }))}
        ticks={[...today.filter((f) => f.type !== 'pump').map((f) => ({ t: f.start, kind: 'feed' })), ...nappies.filter((n) => n.t >= start && n.kind !== 'dry').map((n) => ({ t: n.t, kind: 'nappy' }))]} />
      {size !== 'compact' && <div class="wr-axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>}
      {size === 'normal' && <div class="rib-key"><span class="rib-pill feed">Feeds</span><span class="rib-pill night">Night</span><span class="rib-pill nap">Naps</span><span class="rib-pill nappy">Nappies</span></div>}
      {size === 'big' && <UsualByNow feeds={feeds} sleeps={sleeps} nappies={nappies} start={start} today={{ feeds: milk.length, ml, sleep: sleepMs, nappies: ns.todayWet + ns.todayDirty }} />}
    </Card>
  );
}

function Recent({ size = 'normal' }) {
  const feeds = useStore((s) => s.feeds);
  const sleeps = useStore((s) => s.sleeps);
  const doses = useStore((s) => s.doses);
  const meds = useStore((s) => s.meds);
  const events = [
    ...feeds.slice(0, size === 'big' ? 40 : 18).map((f) => { const s = feedSummary(f); return { t: f.start, k: f.type, icon: <LookIcon k={f.type} fallback={s.icon} />, title: s.title, tag: s.tag, sub: s.detail, open: () => openFeed(f.type, f), x: f }; }),
    ...sleeps.slice(0, size === 'big' ? 20 : 10).map((s) => ({ t: s.start, k: s.kind === 'night' ? 'night' : 'nap', icon: <LookIcon k={s.kind === 'night' ? 'night' : 'nap'} />, title: s.kind === 'night' ? 'Night sleep' : 'Nap', sub: s.end ? fmtDur(s.end - s.start) : 'asleep now', open: () => openSleepForm(s), x: s })),
    ...useStore((s) => s.nappies).slice(0, size === 'big' ? 20 : 10).map((n) => { const x = nappySummary(n); return { t: n.t, k: n.kind, icon: <LookIcon k={n.kind} fallback={x.icon} />, title: x.title + (n.bypass ? ' · bypassed' : ''), sub: x.detail, open: () => openNappy(n.kind, n), x: n }; }),
    ...useStore((s) => s.sick).slice(0, 4).map((x) => ({ t: x.t, k: 'sick', icon: <LookIcon k="sick" />, title: 'Sick', sub: [SICK_AMOUNTS.find((a) => a.value === x.amount)?.label, SICK_COLOURS.find((c) => c.id === x.colour)?.label, x.projectile && 'projectile'].filter(Boolean).join(' · '), open: () => openSick(x), x })),
    ...doses.slice(0, size === 'big' ? 10 : 4).map((d) => { const m = meds.find((x) => x.id === d.medId); return { t: d.t, icon: m ? <MedGlyph m={m} photo={false} size={22} /> : '💊', title: m?.name || d.medName || 'Medicine', sub: d.dose ? (m ? fmtDoseAmt(m, d.dose) : `${d.dose} ${d.unit || ''}`) : '', open: () => (m ? openDose(d.medId, d) : openFixDoses(d)), x: d, color: m?.color }; }),
  ].sort((a, b) => b.t - a.t).slice(0, size === 'compact' ? 4 : size === 'big' ? 30 : 8);
  if (!events.length) return null;
  return (
    <Card class={`list-card rec-${size}`} delay={200}>
      <SectionTitle>Recent</SectionTitle>
      {events.map((e, i) => (
        <Fragment key={i}>
        {size === 'big' && (i === 0 || fmtDay(events[i - 1].t) !== fmtDay(e.t)) && <div class="rec-day" key={`d${i}`}>{fmtDay(e.t)}</div>}
        <button type="button" class="list-row tinted pop-in" key={i} style={{ '--d': `${220 + i * 35}ms`, ...tint(e.k, e.color) }} onClick={e.open}>
          <span class="row-ico">{e.icon}</span>
          <span class="row-main"><span class="row-title">{e.title}<MilkTag t={e.tag} /></span><span class="row-sub">{e.sub}</span></span>
          <RowTime x={e.x}>{size === 'big' ? fmtTime(e.t) : ago(e.t)}</RowTime>
        </button>
        </Fragment>
      ))}
    </Card>
  );
}

function HealthAlerts() {
  const s = useStore();
  const lastSick = (s.sick || []).reduce((m, x) => Math.max(m, x.t), 0);
  const dismissed = (s.settings.sickDismissed || {})[s.baby.id] >= lastSick;
  const alerts = dismissed ? [] : sickAlerts(s.sick || [], s.baby.birth).filter((a) => a.level !== 'watch');
  const due = growthDue(s);
  return (
    <>
      {alerts.map((a, i) => <SickAlert key={i} a={a} onDismiss={() => updateSettings({ sickDismissed: { ...(getState().settings.sickDismissed || {}), [s.baby.id]: lastSick } })} />)}
      {due && (
        <button type="button" class="banner glass pop-in" onClick={() => openGrowth()}>
          <span class="banner-ico">📏</span>
          <span class="row-main">
            <b>{due.never ? 'Add a weight & height' : 'Time to measure again'}</b>
            <span class="row-sub">{due.never ? 'Unlock the growth centile chart and weight-based feed amounts.' : `Last measured ${ago(due.since)}`}</span>
          </span>
          <Icon name="chevron" size={18} />
        </button>
      )}
    </>
  );
}

function RequiredMeds() {
  const s = useStore();
  const now = useNow(30e3);
  const kids = childList(s);
  const rows = [];
  kids.forEach((k) => medsForChild(s, k.id).forEach((m) => {
    const r = requiredStatus(m, childDoses(s, k.id), Math.max(now, Date.now()));
    if (r && (r.state === 'due' || r.state === 'overdue' || (r.state === 'start' && k.id === s.baby.id))) rows.push({ k, m, r });
  }));
  if (!rows.length) return null;
  const mine = rows.filter((x) => x.k.id === s.baby.id);
  const others = rows.filter((x) => x.k.id !== s.baby.id);
  const starts = mine.filter((x) => x.r.state === 'start');
  const dueRows = mine.filter((x) => x.r.state !== 'start');
  return (
    <>
      {dueRows.map(({ m, r }) => (
        <div key={m.id} class={`req-alert ${r.state} ${r.state === 'overdue' ? 'shake' : 'pop-in'}`}>
          <div class="req-ico">{m.photo ? <img src={m.photo} alt="" /> : <MedGlyph m={m} photo={false} size={30} />}</div>
          <div class="grow">
            <div class="req-kicker">{r.state === 'overdue' ? 'Required dose overdue' : 'Required dose due'}</div>
            <b class="req-name">{m.name}{m.dose ? ` · ${fmtDoseAmt(m, m.dose)}` : ''}</b>
            <div class="small">{r.state === 'overdue' ? `Was due at ${fmtTime(r.dueAt)} – ${ago(r.dueAt)}` : `Due at ${fmtTime(r.dueAt)}`}{r.last ? ` · last given ${fmtTime(r.last)}` : ''}</div>
          </div>
          <Btn onClick={() => openDose(m.id)}>Log dose</Btn>
        </div>
      ))}
      {starts.map(({ m }) => (
        <div key={m.id} class="req-alert start pop-in">
          <div class="req-ico">{m.photo ? <img src={m.photo} alt="" /> : <MedGlyph m={m} photo={false} size={30} />}</div>
          <div class="grow">
            <div class="req-kicker">Set up {m.name}</div>
            <div class="small">Not due until we know the last dose. Log it with the time it was given.</div>
          </div>
          <Btn kind="ghost" onClick={() => openDose(m.id)}>Log last dose</Btn>
        </div>
      ))}
      {others.length > 0 && (
        <div class="req-others pop-in">
          {others.map(({ k, m, r }) => (
            <button type="button" key={k.id + m.id} class="chip on" onClick={() => { switchChild(k.id); setTimeout(() => openDose(m.id), 350); }}>
              ⚠️ {k.name || 'Baby'}: {m.name} {r.state === 'overdue' ? 'overdue' : 'due'}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function TummyFeeds({ feeds }) {
  const list = feeds.filter((f) => f.type !== 'pump' && f.start > Date.now() - DAY).slice(0, 8);
  if (!list.length) return null;
  const ml = list.filter((f) => f.type === 'bottle').reduce((a, f) => a + (f.amount || 0), 0);
  return (
    <div class="tum-feeds">
      <div class="tum-feeds-head"><b>Last 24 hours</b><span class="muted small">{list.length} feed{list.length === 1 ? '' : 's'}{ml ? ` · ${fmtVol(ml)} bottle` : ''}</span></div>
      {list.map((f, i) => {
        const x = feedSummary(f); const prev = list[i + 1];
        return (
          <button type="button" key={f.id} class="tum-feed" onClick={() => openFeed(f.type, f)}>
            <span class="tf-time">{fmtTime(f.start)}</span>
            <span class="tf-ico">{x.icon}</span>
            <span class="row-main"><span class="row-title">{x.title}<MilkTag t={x.tag} /></span><span class="row-sub">{x.detail}</span></span>
            <span class="tf-gap muted small">{prev ? `+${fmtDur(f.start - prev.start, { short: true })}` : ''}</span>
          </button>
        );
      })}
    </div>
  );
}

function TummyCard({ size = 'normal' }) {
  const s = useStore();
  useNow(60e3);
  if (!s.settings.hunger) return null;
  const foods = allFoods(s.custom.customFoods);
  const st = feedStats(s.feeds);
  const t = tummyLevel(s.feeds, foods, st.avgGap);
  if (!t) return null;
  const pct = Math.round(t.level * 100);
  const soon = t.level > 0.08;
  const unit = (v, type) => (type === 'breast' ? `${Math.round(v)} min` : fmtVol(v));
  return (
    <Card class={`tummy-card tum-${size}`} delay={60}>
      <div class="tummy-head">
        <span class="tummy-ico">{t.level > 1.05 ? '🤰' : t.level > 0.6 ? '😋' : t.level > 0.25 ? '🙂' : t.level > 0.08 ? '🤔' : '😩'}</span>
        <div class="row-main">
          <b>Tummy</b>
          <span class="row-sub">{fullnessLabel(t.level)} · {soon ? `likely hungry around ${fmtTime(t.emptyAt)}` : 'probably ready for a feed'}</span>
        </div>
        <b class="tummy-pct">{pct}%</b>
      </div>
      <FullnessBar ratio={t.level} small={size !== 'big'} />
      {size === 'compact' && <div class="muted tum-note">usually every {fmtDur(t.gap)}{t.sitting ? ` · this feed ${unit(t.sitting.total, t.sitting.type)} so far` : ''}</div>}
      {size !== 'compact' && <div class="muted small">
        {t.sitting
          ? `This feed so far: ${unit(t.sitting.total, t.sitting.type)} over ${t.sitting.n} goes${t.sitting.ratio ? ` (${Math.round(t.sitting.ratio * 100)}% of usual)` : ''}. `
          : ''}
        Fills with each feed and slowly empties towards the next one (usually every {fmtDur(t.gap)}).
      </div>}
      {size === 'big' && <TummyFeeds feeds={s.feeds} />}
    </Card>
  );
}

function Alerts() {
  return (
    <>
      <BreastLive />
      <SoundMini />
      <MadeBottlesCard />
      <TvLiveCard />
      <BathLiveCard />
      <RequiredMeds />
      <HealthAlerts />
      <LowStockBanner />
      <MilkStockBanner />
      <NappyBanner go={() => navigate('nappy')} />
      <TrackersIntro />
    </>
  );
}

function TodaySleeps() {
  const sleeps = useStore((s) => s.sleeps);
  useNow(60e3);
  const since = Date.now() - DAY;
  const list = sleeps.filter((x) => (x.end || Date.now()) > since).slice(0, 8);
  if (!list.length) return null;
  const total = list.reduce((a, x) => a + Math.max(0, (x.end || Date.now()) - Math.max(x.start, since)), 0);
  const longest = list.reduce((m, x) => Math.max(m, (x.end || Date.now()) - x.start), 0);
  return (
    <Card class="today-sleeps">
      <div class="tum-feeds-head"><b>Last 24 hours</b><span class="muted small">{fmtDur(total)} asleep · longest {fmtDur(longest)}</span></div>
      {list.map((x) => (
        <button type="button" key={x.id} class="tum-feed" onClick={() => openSleepForm(x)}>
          <span class="tf-time">{fmtTime(x.start)}</span>
          <span class="tf-ico">{x.kind === 'night' ? '🌙' : '💤'}</span>
          <span class="row-main"><span class="row-title">{x.kind === 'night' ? 'Night sleep' : 'Nap'}</span><span class="row-sub">{x.end ? `until ${fmtTime(x.end)}` : 'asleep now'}</span></span>
          <span class="tf-gap"><b>{fmtDur((x.end || Date.now()) - x.start)}</b></span>
        </button>
      ))}
    </Card>
  );
}

function Coming({ size }) {
  return <><SchoolTodayCard /><VaccineDueCard /><UpcomingApptCard size={size} /><UpcomingOccasionCard size={size} /></>;
}

// Everything that can live on the home screen, in its default order.
// `tall` cards sit in the right-hand column on tablets and unfolded foldables.
export const HOME_CARDS = [
  { id: 'alerts', label: 'Alerts & live timers', icon: '🔔', hideable: false, sizes: false, empty: 'Live feeds, due medicines and warnings appear here' },
  { id: 'quick', label: 'Quick log', icon: '⚡' },
  { id: 'coming', label: 'Coming up', icon: '📅', empty: 'School days, birthdays, occasions and appointments coming up' },
  { id: 'tummy', label: 'Tummy', icon: '😋', empty: 'Turn on the tummy gauge in Settings → Feeding' },
  { id: 'sleep', label: 'Sleep timer', icon: '💤' },
  { id: 'upnext', label: 'Up next', icon: '⏭️', tall: true, empty: 'Estimates appear after a few logs' },
  { id: 'summary', label: 'Today so far', icon: '📊', tall: true },
  { id: 'recent', label: 'Recent', icon: '🕘', tall: true, empty: 'Your latest logs appear here' },
  { id: 'footer', label: 'Check-in & encouragement', icon: '💛', sizes: false },
];
const RENDER = {
  alerts: () => <Alerts />,
  quick: (size) => <HomeActions size={size} />,
  coming: (size) => <Coming size={size} />,
  tummy: (size) => <TummyCard size={size} />,
  sleep: (size) => <div class={`sleepcard-${size}`}><SleepTimerCard />{size === 'big' && <TodaySleeps />}</div>,
  upnext: (size) => <UpNext size={size} />,
  summary: (size) => <TodaySummary size={size} />,
  recent: (size) => <Recent size={size} />,
  footer: () => <TodayFooter />,
};

export function TodayScreen() {
  const baby = useStore((s) => s.baby);
  const s = useStore();
  const layout = s.settings.homeLayout || {};
  const [editing, setEditing] = useState(false);
  const pro = useIsPro();
  const cards = [...HOME_CARDS.map((c) => ({ ...c, render: RENDER[c.id] })), ...extraCards(s)];
  const pname = parentName(s);
  const swipe = useChildSwipe();
  return (
    <div class="screen">
      <header class="screen-head hero">
        <div class="hero-main">
          <div class="muted hero-greet">{greeting()}{pname ? `, ${pname}` : ''} 👋</div>
          <div class="hero-name-row">
            <button type="button" class="name-btn" onClick={openChildren} {...swipe}>
              <h1 class="baby-name">{baby.name || 'Little one'} <span class="wave">{baby.emoji || '👋'}</span></h1>
              <Icon name="chevron" size={18} class="name-chev" />
            </button>
            {baby.birth && <div class="age-pill">{fmtAge(baby.birth)}</div>}
          </div>
        </div>
      </header>
      <CardBoard cards={cards} layout={layout} editing={editing} setEditing={setEditing} locked={pro ? null : () => openPro('Arranging the Today screen')}
        onChange={(l) => updateSettings({ homeLayout: l })} comeBack="＋ Add a card brings it back" />
      <button type="button" class={`add-card-btn ${editing ? 'big' : ''}`} onClick={pro ? () => { haptic('light'); openAddCard(HOME_CARDS.map((c) => ({ ...c, render: RENDER[c.id] }))); } : () => openPro('Adding cards to Today')}>＋ Add a card{!pro && <> <ProPill /></>}</button>
      {!editing && !s.settings.homeLayout && <p class="muted small center board-hint">{pro ? 'Hold any card to move, resize, hide or delete it' : 'Adding, moving, hiding and deleting cards is part of Pro'}</p>}
      <CheckInPopup />
    </div>
  );
}
