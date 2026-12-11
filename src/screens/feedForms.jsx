import { useState } from 'preact/hooks';
import { guardDouble } from '../ui/double.jsx';
import { getState, setState, upsert, remove, setTimer, updateCustom, useStore } from '../lib/store.js';
import {
  fmtClock, fmtTime, toLocalInput, fromLocalInput, isNight, volUnit, toDisplayVol, fromDisplayVol, fmtVol, MIN,
} from '../lib/format.js';
import { predictFeeds } from '../lib/stats.js';
import { haptic, scheduleReminder } from '../lib/native.js';
import { feedMethods } from '../lib/feedMethods.js';
import { Segmented, Chips, Field, Stepper, Btn, Toggle, toast, useNow, confirmDelete, openSheet } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { SolidsFields, solidsItems } from './Solids.jsx';
import { allFoods, findFood } from '../lib/foods.js';
import { COW_MILK, cowMilkWarning } from '../lib/growth.js';
import { ageMonths } from '../lib/format.js';
import { applyFormulaToPast, pillName, formulaColour, liveFormulas, defaultFormula, formulaName, formulaShare, breastShare, formulaInfo, fmtAmt, powderFor, stockForBottle, stockForPump, undoStock, dropStash, stash as stashList, STASH_PLACES, stashTotals } from '../lib/milkStock.js';
import { openFormulaEdit } from './MilkStock.jsx';
import { takeFromMadeBottle, newBottleLikely, usualBottle, madeFromFeed, undoMadeFromFeed } from './MadeBottle.jsx';

export const FEED_TYPES = [
  { value: 'breast', label: 'Breast', icon: '🤱' },
  { value: 'bottle', label: 'Bottle', icon: '🍼' },
  { value: 'pump', label: 'Pump', icon: '💧' },
  { value: 'solids', label: 'Solids', icon: '🥣' },
];

export const MILK_TYPES = [
  { value: 'formula', label: 'Formula' },
  { value: 'breast', label: 'Breast milk' },
  { value: 'mixed', label: 'Mixed' },
  { value: 'cow', label: "Cows' milk" },
  { value: 'lactosefree', label: 'Lactose-free' },
  { value: 'other', label: 'Other (oat, soya, goat…)' },
];
// Only breast milk has a colour worth tracking; only cows' milk has bottle tops. Formula, lactose-free and others have neither.
const hasBreastMilk = (m) => m === 'breast' || m === 'mixed';

export function openFeed(type = 'bottle', initial = null, preset = null, onSaved = null) {
  openSheet(({ close }) => <FeedForm type={initial?.type || type} initial={initial} preset={preset} onSaved={onSaved} close={close} />, {
    title: initial ? 'Edit feed' : 'Log feed',
  });
}

function afterFeedSaved() {
  const s = getState();
  if (!s.settings.feedReminders) return;
  const p = predictFeeds(s.feeds);
  if (p?.next) scheduleReminder('feed-next', p.next.t - 5 * MIN, 'Feed coming up 🍼', `Based on this week, the next feed is expected around ${fmtTime(p.next.t)}${p.next.amount ? ` (~${fmtVol(p.next.amount)})` : ''}.`);
}

export function TimeRow({ value, onChange, label = 'Time' }) {
  return (
    <Field label={label}>
      <div class="row gap">
        <input class="input" type="datetime-local" value={toLocalInput(value)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) onChange(v); }} />
        <button type="button" class="mini-btn" onClick={() => onChange(Date.now())}>Now</button>
      </div>
    </Field>
  );
}

export function ColourPicker({ value, note, onChange, onNote }) {
  const colours = useStore((s) => s.custom.milkColours);
  const cur = colours.find((c) => c.id === value);
  return (
    <Field label="Breast milk colour (optional)" hint="Expressed breast milk can look different from day to day – note it if it looks unusual.">
      <div class="swatches">
        {colours.map((c) => (
          <button
            type="button" key={c.id} class={`swatch ${value === c.id ? 'on' : ''}`} style={{ '--sw': c.hex }}
            onClick={() => { haptic('light'); onChange(value === c.id ? null : c.id); }} aria-label={c.label}
          >
            <span />
          </button>
        ))}
      </div>
      {cur && (
        <div class={`swatch-note pop-in ${cur.id === 'pink' || cur.id === 'brown' ? 'warn' : ''}`}>
          <b>{cur.label}</b> – {cur.note}
        </div>
      )}
      <input class="input" placeholder="Describe the colour / consistency (optional)" value={note || ''} onInput={(e) => onNote(e.currentTarget.value)} />
    </Field>
  );
}

function BreastTimer({ onManual }) {
  const timer = useStore((s) => s.timers.breast);
  const feeds = useStore((s) => s.feeds);
  const now = useNow(500);
  const lastBreast = feeds.find((f) => f.type === 'breast');
  const lastSide = lastBreast ? (lastBreast.lastSide || ((lastBreast.durR || 0) > 0 ? 'R' : 'L')) : null;
  const t = timer || { side: null, accL: 0, accR: 0, segStart: null, startedAt: null };
  const live = (side) => t[`acc${side}`] + (t.side === side && t.segStart ? now - t.segStart : 0);

  const tap = (side) => {
    haptic('medium');
    const n = Date.now();
    const next = { ...t, startedAt: t.startedAt || n };
    if (t.side && t.segStart) next[`acc${t.side}`] += n - t.segStart;
    if (t.side === side) { next.side = null; next.segStart = null; next.lastSide = side; }
    else { next.side = side; next.segStart = n; next.lastSide = side; }
    setTimer('breast', next);
  };

  return (
    <div class="breast-timer">
      {lastSide && !timer && <div class="hint-pill pop-in">Last feed ended on {lastSide === 'L' ? 'left' : 'right'} – try starting on the <b>{lastSide === 'L' ? 'right' : 'left'}</b></div>}
      <div class="side-row">
        {['L', 'R'].map((side) => (
          <button key={side} type="button" class={`side-btn ${t.side === side ? 'running' : ''}`} onClick={() => tap(side)}>
            <span class="side-letter">{side === 'L' ? 'Left' : 'Right'}</span>
            <span class="side-clock">{fmtClock(live(side))}</span>
            <span class="side-ico"><Icon name={t.side === side ? 'pause' : 'play'} size={20} fill={t.side === side ? 'none' : 'currentColor'} /></span>
          </button>
        ))}
      </div>
      <div class="timer-total">Total {fmtClock(live('L') + live('R'))}</div>
      <button type="button" class="link" onClick={onManual}>Enter times manually instead</button>
    </div>
  );
}

export function FeedForm({ type: initialType, initial, preset, onSaved, close }) {
  const s = getState();
  const timer = useStore((st) => st.timers.breast);
  const [type, setType] = useState(initialType || 'bottle');
  const [manual, setManual] = useState(!!initial);
  const [f, setF] = useState(() => ({
    start: Date.now(), milk: s.settings.lastMilk || 'formula', amount: s.custom.bottleAmounts[2] || 120,
    durL: 0, durR: 0, amountL: 60, amountR: 60, pumpMin: 15, items: [], reaction: null, milkTop: 'blue',
    colour: null, colourNote: '', note: '', night: null, formulaId: defaultFormula(s)?.id || null, pumpTo: s.settings.pumpTo || 'fridge',
    ...preset,
    ...initial,
    ...(initial?.type === 'solids' ? { items: solidsItems(initial, allFoods(s.custom.customFoods)) } : {}),
    durLMin: initial?.durL ? Math.round(initial.durL / 60) : 0,
    durRMin: initial?.durR ? Math.round(initial.durR / 60) : 0,
  }));
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const night = f.night ?? isNight(f.start);
  const unit = volUnit();

  const save = () => {
    const base = { id: f.id, type, start: f.start, note: f.note, night };
    let item;
    if (type === 'breast') {
      if (!manual && timer) {
        const n = Date.now();
        let accL = timer.accL, accR = timer.accR;
        if (timer.side && timer.segStart) { if (timer.side === 'L') accL += n - timer.segStart; else accR += n - timer.segStart; }
        if (accL + accR < 1000) { toast('Start the timer first', 'warn'); return; }
        item = { ...base, start: timer.startedAt, end: n, durL: Math.round(accL / 1000), durR: Math.round(accR / 1000), lastSide: timer.lastSide, night: isNight(timer.startedAt) };
        setTimer('breast', null);
      } else {
        const durL = Math.round((+f.durLMin || 0) * 60), durR = Math.round((+f.durRMin || 0) * 60);
        if (!durL && !durR) { toast('Add minutes for at least one side', 'warn'); return; }
        item = { ...base, durL, durR, end: f.start + (durL + durR) * 1000, lastSide: durR ? 'R' : 'L' };
      }
    } else if (type === 'bottle') {
      item = { ...base, milk: f.milk, amount: Math.round(fromDisplayVol(f.amountDisplay ?? toDisplayVol(f.amount))), colour: hasBreastMilk(f.milk) ? f.colour : null, colourNote: hasBreastMilk(f.milk) ? f.colourNote : '' };
      if (f.milk !== 'cow') delete item.milkTop;
      if (f.milk === 'cow') { item.milkTop = f.milkTop || 'blue'; item.colour = null; item.colourNote = ''; }
      const fm = formulaShare(f.milk, 1) && liveFormulas(s).find((x) => x.id === f.formulaId);
      item.formulaId = fm ? fm.id : null; item.formulaName = fm ? formulaName(fm) : null;
      if (f.fromMade) item.fromMade = true;
      if (initial?.took) item.took = initial.took;
      if (!item.amount) { toast('Add an amount', 'warn'); return; }
    } else if (type === 'pump') {
      const l = Math.round(fromDisplayVol(f.amountLDisplay ?? toDisplayVol(f.amountL)));
      const r = Math.round(fromDisplayVol(f.amountRDisplay ?? toDisplayVol(f.amountR)));
      item = { ...base, amountL: l, amountR: r, amount: l + r, end: f.start + (+f.pumpMin || 0) * MIN, pumpMin: +f.pumpMin || 0, colour: f.colour, colourNote: f.colourNote };
      delete item.night;
    } else {
      const items = (f.items || []).filter((i) => i.qty > 0);
      if (!items.length) { toast('Pick at least one food', 'warn'); return; }
      item = { ...base, items, reaction: f.reaction };
      delete item.food;
      delete item.night;
    }
    guardDouble('feeds', item, () => {
      // milk stock: bottles take formula / pumped milk, pump sessions go into the fridge or freezer
      if (type === 'bottle') {
        // a made-up bottle is waiting: this feed came out of it (its powder was counted when it was made)
        if (!initial && !item.fromMade) { const mid = takeFromMadeBottle(item); if (mid) { item.madeId = mid; item.fromMade = true; } }
        // …or it came from a bottle they've just made: make it (the whole bottle's powder) and take this feed off it
        const nb = f.newBottle ?? (newBottleLikely(item) ? usualBottle(item.amount) : 0);
        if (!initial && !item.fromMade && nb > 0 && formulaShare(item.milk, 1)) { Object.assign(item, madeFromFeed(item, nb)); item.fromMade = true; }
        const same = initial && initial.amount === item.amount && initial.milk === item.milk && initial.formulaId === item.formulaId;
        // feeds only take pumped milk; formula comes out of the tub when a bottle is made
        if (!same) item.took = stockForBottle({ ...item, took: null }, initial, { formula: false });
        // the next bottle defaults to this one (only for new feeds, so editing an old one doesn't change it)
        if (!initial) setState((st) => ({ settings: { ...st.settings, lastMilk: item.milk, ...(item.formulaId ? { lastFormula: item.formulaId } : {}) } }));
        // changed the formula on an old bottle: other bottles too?
        if (initial && f.alsoRange && f.alsoRange !== 'one' && item.formulaId && item.formulaId !== initial.formulaId) {
          const fm = liveFormulas(s).find((x) => x.id === item.formulaId);
          const n = fm ? applyFormulaToPast(fm, f.alsoRange, initial.formulaId || null) : 0;
          if (n) setTimeout(() => toast(`${n} more bottle${n === 1 ? '' : 's'} changed to ${pillName(fm)}`), 900);
        }
      } else if (type === 'pump') {
        if (initial) { if (initial.stashId) item.stashId = stockForPump(item, null, initial); }
        else {
          const sid = stockForPump(item, f.pumpTo);
          if (sid) item.stashId = sid;
          if (f.pumpTo !== s.settings.pumpTo) setState((st) => ({ settings: { ...st.settings, pumpTo: f.pumpTo } }));
        }
      }
      if (!item.took) delete item.took;
      upsert('feeds', item);
      onSaved?.(item);
      haptic('success');
      toast(initial ? 'Feed updated' : 'Feed logged ✨');
      afterFeedSaved();
      close();
    }, { editing: !!initial });
  };

  return (
    <div class="form">
      {!initial && (() => {
        // only the ways of feeding this child uses (plus whichever this form was opened for)
        const on = feedMethods(getState());
        const opts = FEED_TYPES.filter((t) => on[t.value] !== false || t.value === type);
        return opts.length > 1 ? <Segmented options={opts} value={type} onChange={setType} /> : null;
      })()}

      {type === 'breast' && (
        manual ? (
          <>
            <TimeRow value={f.start} onChange={(v) => set({ start: v })} label="Started" />
            <div class="grid2">
              <Field label="Left (min)"><Stepper value={f.durLMin} step={1} onChange={(v) => set({ durLMin: v })} /></Field>
              <Field label="Right (min)"><Stepper value={f.durRMin} step={1} onChange={(v) => set({ durRMin: v })} /></Field>
            </div>
            {!initial && <button type="button" class="link" onClick={() => setManual(false)}>Use the live timer</button>}
          </>
        ) : (
          <BreastTimer onManual={() => setManual(true)} />
        )
      )}

      {type === 'bottle' && (
        <>
          <Field label="What's in the bottle?"><Chips options={MILK_TYPES} value={f.milk} onChange={(v) => v && set({ milk: v })} /></Field>
          <Field label={`Amount (${unit})`}>
            <Stepper value={f.amountDisplay ?? toDisplayVol(f.amount)} step={unit === 'oz' ? 0.5 : 5} decimals={unit === 'oz' ? 1 : 0} unit={unit} onChange={(v) => set({ amountDisplay: v })} />
            <Chips options={s.custom.bottleAmounts.map((a) => ({ value: a, label: `${toDisplayVol(a)}` }))} value={Math.round(fromDisplayVol(f.amountDisplay ?? toDisplayVol(f.amount)))} onChange={(v) => v && set({ amountDisplay: toDisplayVol(v) })} />
          </Field>
          {f.milk === 'cow' && <CowTop value={f.milkTop} onChange={(v) => set({ milkTop: v })} />}
          {f.milk === 'lactosefree' && <LactoseFreeNote />}
          {!f.fromMade && <FormulaPick milk={f.milk} value={f.formulaId} onChange={(v) => set({ formulaId: v })} />}
          {initial && formulaShare(f.milk, 1) > 0 && f.formulaId && f.formulaId !== initial.formulaId && (
            <Field label="Change other bottles too?" hint={`Formula bottles that had ${initial.formulaName ? `${initial.formulaName} or ` : ''}no formula set. Others are left alone.`}>
              <Chips options={[{ value: 'one', label: 'Just this one' }, { value: 'week', label: 'This week' }, { value: 'month', label: 'This month' }, { value: 'all', label: 'All' }]} value={f.alsoRange || 'one'} onChange={(v) => set({ alsoRange: v || 'one' })} />
            </Field>
          )}
          {!f.fromMade && !initial && <NewBottle f={f} set={set} />}
          {!f.fromMade && !initial && breastShare(f.milk, 1) > 0 && <StashNote ml={breastShare(f.milk, fromDisplayVol(f.amountDisplay ?? toDisplayVol(f.amount)))} />}
          {hasBreastMilk(f.milk) && <ColourPicker value={f.colour} note={f.colourNote} onChange={(v) => set({ colour: v })} onNote={(v) => set({ colourNote: v })} />}
        </>
      )}

      {type === 'pump' && (
        <>
          <div class="grid2">
            <Field label={`Left (${unit})`}><Stepper value={f.amountLDisplay ?? toDisplayVol(f.amountL)} step={unit === 'oz' ? 0.5 : 5} decimals={unit === 'oz' ? 1 : 0} onChange={(v) => set({ amountLDisplay: v })} /></Field>
            <Field label={`Right (${unit})`}><Stepper value={f.amountRDisplay ?? toDisplayVol(f.amountR)} step={unit === 'oz' ? 0.5 : 5} decimals={unit === 'oz' ? 1 : 0} onChange={(v) => set({ amountRDisplay: v })} /></Field>
          </div>
          <div class="total-pill">Total {(+(f.amountLDisplay ?? toDisplayVol(f.amountL)) + +(f.amountRDisplay ?? toDisplayVol(f.amountR))).toFixed(unit === 'oz' ? 1 : 0)} {unit}</div>
          <Field label="Duration (min)"><Stepper value={f.pumpMin} step={1} onChange={(v) => set({ pumpMin: v })} /></Field>
          {!initial && <Field label="Where's the milk going?"><Chips options={STASH_PLACES.map((p) => ({ value: p.value, label: `${p.icon} ${p.label}` }))} value={f.pumpTo} onChange={(v) => v && set({ pumpTo: v })} /></Field>}
          <ColourPicker value={f.colour} note={f.colourNote} onChange={(v) => set({ colour: v })} onNote={(v) => set({ colourNote: v })} />
        </>
      )}

      {type === 'solids' && (
        <>
          <SolidsFields f={f} set={set} editingId={initial?.id} />
          <Field label="Reaction"><Chips options={[{ value: 'loved', label: '😍 Loved' }, { value: 'ok', label: '🙂 OK' }, { value: 'disliked', label: '😖 Disliked' }, { value: 'reaction', label: '⚠️ Possible allergy' }]} value={f.reaction} onChange={(v) => set({ reaction: v })} /></Field>
        </>
      )}

      {(type !== 'breast' || manual) && <TimeRow value={f.start} onChange={(v) => set({ start: v })} />}
      {(type === 'breast' || type === 'bottle') && (
        <Toggle label="Night feed" sub="Auto-set from your night hours" value={night} onChange={(v) => set({ night: v })} />
      )}
      <Field label="Notes"><textarea class="input" rows="2" placeholder="Anything to remember?" value={f.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>

      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this feed?', () => { deleteFeedStock(initial); undoMadeFromFeed(initial); remove('feeds', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        {type === 'breast' && !manual && timer && <Btn kind="ghost" onClick={() => { setTimer('breast', null); toast('Timer discarded'); }}>Discard</Btn>}
        <Btn class="grow" onClick={save}>{type === 'breast' && !manual ? 'Finish & save' : 'Save'}</Btn>
      </div>
    </div>
  );
}

/** Deleting a feed gives back the stock it took (and removes an untouched pumped bag). */
export function deleteFeedStock(f) {
  if (f?.took) undoStock(f.took);
  if (f?.type === 'pump' && f.stashId) { const x = stashList().find((y) => y.id === f.stashId); if (x && x.ml === f.amount) dropStash(x.id); }
}

/** "New bottle made?" – asked when it looks like one (no bottle on the go and none in the last hour, or the last one
 *  was finished or binned); otherwise a small link. The whole bottle's formula comes out of the tub, not just this feed. */
function NewBottle({ f, set }) {
  const s = useStore();
  const ml = Math.round(fromDisplayVol(f.amountDisplay ?? toDisplayVol(f.amount)));
  const likely = newBottleLikely({ milk: f.milk, start: f.start }, s);
  const usual = usualBottle(ml, s);
  // follow the hunch unless they've answered themselves
  const val = f.newBottle ?? (likely ? usual : null);
  if (!formulaShare(f.milk, 1)) return null;
  if (val == null) return <button type="button" class="link small-link" onClick={() => set({ newBottle: usual })}>🍼 This was from a newly made bottle</button>;
  const sizes = [...new Set([...(s.custom.bottleAmounts || []).filter((a) => a >= ml), usual])].sort((a, b) => a - b);
  return (
    <Field label="New bottle made?" hint={val ? `Takes a ${fmtVol(Math.max(val, ml))} bottle's formula from the tub and keeps the ${fmtVol(Math.max(0, Math.max(val, ml) - ml))} left on Today` : 'Just logs the feed'}>
      <Chips options={[...sizes.map((a) => ({ value: a, label: `${toDisplayVol(a)} ${volUnit()}` })), { value: 0, label: 'No' }]} value={val}
        onChange={(v) => set({ newBottle: v ?? 0 })} />
    </Field>
  );
}

/** Which formula is in this bottle (shown when formula is in it). */
export function FormulaPick({ milk, value, amount, onChange }) {
  const list = useStore((st) => (st.formulas || []).filter((x) => !x.deleted));
  if (!formulaShare(milk, 1)) return null;
  if (!list.length) {
    return <button type="button" class="link formula-add" onClick={() => openFormulaEdit(null, (fm) => onChange(fm.id))}>＋ Add your formula brand & type (and track the tub)</button>;
  }
  const cur = list.find((x) => x.id === value) || null;
  const i = cur && formulaInfo(cur);
  return (
    <Field label="Which formula?">
      <Chips options={[...list.map((x) => ({ value: x.id, label: <><span class="f-dot" style={{ background: formulaColour(x) }} />{pillName(x)}</> })), { value: '+', label: '＋ New' }]} value={cur?.id || null}
        onChange={(v) => (v === '+' ? openFormulaEdit(null, (fm) => onChange(fm.id)) : onChange(v))} />
      {i && <div class={`formula-left muted small ${i.empty || i.low ? 'warn' : ''}`}>
        {i.empty ? `⚠️ None left – tap Feed › Milk stock to add a tub` : `${fmtAmt(cur, i.left)} left in the ${cur.rtf ? 'carton' : 'tub'}${i.spare ? ` + ${i.spare} spare` : ''}${amount > 0 ? ` · this bottle uses ${fmtAmt(cur, powderFor(cur, formulaShare(milk, amount)))}` : ''}`}
      </div>}
    </Field>
  );
}

function StashNote({ ml }) {
  const t = useStore((st) => stashTotals(st));
  if (!t.total) return null;
  return <div class="formula-left muted small">🧊 Taken from your pumped milk ({fmtVol(t.total)} stored){ml > t.total ? ' – that will use all of it' : ''}</div>;
}

export function feedSummary(f) {
  const colours = getState().custom.milkColours;
  const col = f.colour && colours.find((c) => c.id === f.colour);
  switch (f.type) {
    case 'breast': {
      const l = Math.round((f.durL || 0) / 60), r = Math.round((f.durR || 0) / 60);
      return { icon: '🤱', title: 'Breastfeed', detail: `${l + r} min · L ${l} / R ${r}`, col };
    }
    case 'bottle': {
      const top = f.milk === 'cow' && COW_MILK.find((t) => t.id === f.milkTop);
      const fm = f.formulaId && formulaShare(f.milk, 1) && liveFormulas().find((x) => x.id === f.formulaId);
      if (fm && !col) return { icon: '🍼', title: `Bottle · ${f.milk === 'mixed' ? `Mixed · ${pillName(fm)}` : formulaName(fm)}`, detail: fmtVol(f.amount), col: { hex: formulaColour(fm), label: formulaName(fm) } };
      return { icon: f.milk === 'cow' ? '🥛' : '🍼', title: top ? `Cows' milk · ${top.label}` : `Bottle · ${f.formulaName && f.milk === 'formula' ? f.formulaName : MILK_TYPES.find((m) => m.value === f.milk)?.label || 'Formula'}`, detail: fmtVol(f.amount), col: top ? { hex: top.color, label: top.label } : col };
    }
    case 'pump':
      return { icon: '💧', title: 'Pumped', detail: `${fmtVol(f.amount)} · L ${toDisplayVol(f.amountL)} / R ${toDisplayVol(f.amountR)}`, col };
    case 'solids':
    {
      const foods = allFoods(getState().custom.customFoods);
      const names = solidsItems(f, foods).map((it) => { const fd = findFood(foods, it.food); return `${fd?.icon && fd.icon.length < 5 ? fd.icon + ' ' : ''}${fd?.name || it.food}${it.qty !== 1 ? ` ×${it.qty}` : ''}`; });
      return { icon: '🥣', title: 'Solids', detail: `${names.join(', ')}${f.reaction === 'reaction' ? ' · ⚠️ reaction' : ''}`, col };
    }
    default:
      return { icon: '•', title: f.type, detail: '' };
  }
}


// Lactose-free milk is still cows' milk protein – not safe for a cows' milk allergy.
function LactoseFreeNote() {
  const allergy = useStore((st) => (st.allergies || []).find((a) => a.allergen === 'milk' && a.status !== 'outgrown'));
  return allergy
    ? <div class="alert warn"><Icon name="alert" size={18} /> <span>Lactose-free milk still contains cows' milk protein, so it isn't suitable for a cows' milk allergy unless your GP or dietitian has said so.</span></div>
    : null;
}

function CowTop({ value, onChange }) {
  const baby = useStore((st) => st.baby);
  const months = baby?.birth ? ageMonths(baby.birth) : null;
  const milkAllergy = useStore((st) => (st.allergies || []).find((a) => a.allergen === 'milk' && a.status !== 'outgrown'));
  const ladder = useStore((st) => st.ladder);
  const warn = milkAllergy ? (ladder?.active && ladder.step >= 6 ? 'On the last step of the milk ladder – follow your dietitian\'s advice on how much.' : `${baby?.name || 'Baby'} has a cows' milk allergy${ladder?.active ? ` and is on step ${ladder.step} of the milk ladder – fresh milk is step 6` : ''}. Check with your GP or dietitian before giving cows' milk.`) : cowMilkWarning(value, months);
  const top = COW_MILK.find((t) => t.id === value);
  return (
    <Field label="Which bottle top?" hint="UK milk is sold by top colour: gold is the creamiest, then blue (whole), green (semi-skimmed), and red (skimmed) has the least fat.">
      <div class="swatches">
        {COW_MILK.map((t) => (
          <button type="button" key={t.id} class={`swatch cow-top ${value === t.id ? 'on' : ''}`} style={{ '--sw': t.color }} aria-label={t.label} onClick={() => { haptic('light'); onChange(t.id); }}>
            <span />
            <small>{t.label.replace(' top', '')}<br /><em>{t.short}</em></small>
          </button>
        ))}
      </div>
      {top && <div class="hint">{top.kind} · {top.fat} fat — {top.note}</div>}
      {warn && <div class="alert warn"><Icon name="alert" size={18} /> <span>{warn}</span></div>}
    </Field>
  );
}
