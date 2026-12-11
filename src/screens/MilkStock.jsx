// Milk stock: formula tubs (brand, type, what's left) and the pumped milk stash (fridge / freezer).
// The counting lives in lib/milkStock.js; this is the Feed › Milk stock tab, the formula editor and the
// Today banner when something is running low or needs using.
import { useState } from 'preact/hooks';
import { getState, setState, useStore } from '../lib/store.js';
import { fmtVol, fmtDay, fmtTime, fmtDur, toDisplayVol, fromDisplayVol, volUnit, toLocalInput, fromLocalInput, DAY } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Btn, Chips, Field, Stepper, Segmented, Toggle, SectionTitle, Stat, openSheet, toast, useNow, confirmDelete } from '../ui/kit.jsx';
import {
  FORMULA_KINDS, FORMULA_BRANDS, newFormula, formulaName, formulaInfo, fmtAmt, kindLabel, checkFormula, openNewTub, addSpare,
  stashTotals, stashExpires, addStash, updateStash, dropStash, moveStash, STASH_PLACES, avgBottle, powderFor,
  FORMULA_COLOURS, formulaColour, pillName, nextMilk, setNextMilk, applyFormulaToPast,
} from '../lib/milkStock.js';
import { MILK_TYPES } from './feedForms.jsx';

const PLACE = { fridge: { icon: '🧊', label: 'Fridge' }, freezer: { icon: '❄️', label: 'Freezer' }, thawed: { icon: '💧', label: 'Thawed' } };

// ---------- formula editor ----------
export function openFormulaEdit(initial = null, onSaved = null) {
  openSheet(({ close }) => <FormulaForm initial={initial} onSaved={onSaved} close={close} />, { title: initial ? 'Edit formula' : 'Add a formula' });
}

function FormulaForm({ initial, onSaved, close }) {
  const [f, setF] = useState(() => initial ? { ...initial } : newFormula());
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const rtf = f.rtf;
  const save = () => {
    const name = (f.name || '').trim();
    if (!name && !f.kind) { toast('Add a brand or a type', 'warn'); return; }
    const item = { ...f, name, size: +f.size || 0, left: Math.max(0, Math.min(+f.size || Infinity, +f.left || 0)), spare: +f.spare || 0, scoopG: +f.scoopG || 4.5, mlPerScoop: +f.mlPerScoop || 30, openDays: +f.openDays || 0, lowDays: +f.lowDays || 0 };
    if (initial && (item.left !== initial.left || item.size !== initial.size) && item.left >= item.size - 0.5 && initial.left < item.size - 0.5) item.openedAt = Date.now();
    setState((s) => ({ formulas: initial ? (s.formulas || []).map((x) => (x.id === item.id ? item : x)) : [...(s.formulas || []), item] }));
    checkFormula(item.id);
    haptic('success');
    toast(initial ? 'Formula saved' : `${formulaName(item)} added 🍼`);
    onSaved?.(item);
    close();
  };
  return (
    <div class="form">
      <Field label="Brand">
        <input class="input" placeholder="e.g. Kendamil" value={f.name} onInput={(e) => set({ name: e.currentTarget.value })} />
        <Chips options={FORMULA_BRANDS.map((b) => ({ value: b, label: b }))} value={f.name} onChange={(v) => v && set({ name: v })} />
      </Field>
      <Field label="Type"><Chips options={FORMULA_KINDS} value={f.kind} onChange={(v) => v && set({ kind: v })} /></Field>
      <Field label="On the bottle button" hint="A little coloured pill on the Bottle button shows which formula the next bottle is. Tap it for the details.">
        <div class="row gap center-v">
          <span class="milk-pill static" style={{ '--pill': f.color }}>{pillName(f)}</span>
          <input class="input grow" placeholder={`Short name, e.g. ${(f.name || 'Kendamil').split(' ')[0]}`} maxLength={14} value={f.short} disabled={f.showFull} onInput={(e) => set({ short: e.currentTarget.value })} />
        </div>
        <Toggle label="Show the full name" sub={formulaName(f)} value={!!f.showFull} onChange={(v) => set({ showFull: v })} />
        <div class="colour-row">
          {FORMULA_COLOURS.map((c) => <button key={c} type="button" class={`colour-dot ${f.color === c ? 'on' : ''}`} style={{ background: c }} aria-label="Colour" onClick={() => set({ color: c })} />)}
          <label class="colour-dot custom" style={{ background: FORMULA_COLOURS.includes(f.color) ? undefined : f.color }} aria-label="Pick any colour">
            <input type="color" value={f.color} onInput={(e) => set({ color: e.currentTarget.value })} />🎨
          </label>
        </div>
      </Field>
      <Field label="It comes as">
        <Segmented options={[{ value: false, label: 'Powder', icon: '🥄' }, { value: true, label: 'Ready to feed', icon: '🧃' }]} value={rtf}
          onChange={(v) => set(v ? { rtf: true, size: 200, left: 200, openDays: 1 } : { rtf: false, size: 800, left: 800, openDays: 28 })} />
      </Field>
      <Toggle label={rtf ? "Track what's left" : 'Track the tub'} sub="Counts down with every bottle and reminds you before you run out" value={f.track} onChange={(v) => set({ track: v })} />
      {f.track && (
        <div class="pop-in form-sub">
          <div class="grid2">
            <Field label={rtf ? `Carton or bottle (${volUnit()})` : 'Tub size (g)'}>
              {rtf ? <Stepper value={toDisplayVol(f.size)} step={volUnit() === 'oz' ? 1 : 10} onChange={(v) => set({ size: Math.round(fromDisplayVol(v)) })} />
                : <Stepper value={f.size} step={50} max={5000} onChange={(v) => set({ size: v })} />}
            </Field>
            <Field label={rtf ? `Left in the open one (${volUnit()})` : 'Left in the open tub (g)'}>
              {rtf ? <Stepper value={toDisplayVol(f.left)} step={volUnit() === 'oz' ? 0.5 : 10} decimals={volUnit() === 'oz' ? 1 : 0} onChange={(v) => set({ left: Math.round(fromDisplayVol(v)) })} />
                : <Stepper value={f.left} step={25} max={5000} onChange={(v) => set({ left: v })} />}
            </Field>
          </div>
          {!rtf && <Chips options={[{ value: 1, label: 'Full' }, { value: 0.75, label: '¾' }, { value: 0.5, label: '½' }, { value: 0.25, label: '¼' }]} value={null} onChange={(v) => v && set({ left: Math.round(f.size * v) })} />}
          <Field label={`Spare ${rtf ? 'cartons' : 'tubs'} in the cupboard`}><Stepper value={f.spare} step={1} max={99} onChange={(v) => set({ spare: v })} /></Field>
          {!rtf && (
            <Field label="Scoop size" hint="It's in the feeding guide on the tub – most UK formulas are about 4.5 g a scoop, 1 scoop to 30 ml of water.">
              <div class="grid2">
                <Stepper value={f.scoopG} step={0.1} decimals={1} min={1} max={20} unit="g" onChange={(v) => set({ scoopG: v })} />
                <Stepper value={f.mlPerScoop} step={5} min={5} max={120} unit="ml" onChange={(v) => set({ mlPerScoop: v })} />
              </div>
            </Field>
          )}
          <div class="grid2">
            <Field label="Use within, once opened"><Stepper value={f.openDays} step={1} min={0} max={90} unit="days" onChange={(v) => set({ openDays: v })} /></Field>
            <Field label="Warn me with"><Stepper value={f.lowDays} step={1} min={0} max={30} unit="days left" onChange={(v) => set({ lowDays: v })} /></Field>
          </div>
          {!rtf && f.size > 0 && <p class="muted small">A full tub makes about {Math.floor(f.size / powderFor(f, avgBottle()))} bottles of {fmtVol(Math.round(avgBottle()))}.</p>}
        </div>
      )}
      {initial && (
        <Field label="Past bottles" hint="Set formula and mixed bottles in your history to this one – handy if you switched, or logged before adding it.">
          <div class="row gap wrap">
            {[['week', 'This week'], ['month', 'This month'], ['all', 'All']].map(([r, l]) => (
              <button key={r} type="button" class="mini-btn" onClick={() => { const n = applyFormulaToPast({ ...initial, ...f }, r); haptic('success'); toast(n ? `${n} bottle${n === 1 ? '' : 's'} set to ${pillName(f)}` : 'Nothing to change'); }}>{l}</button>
            ))}
          </div>
        </Field>
      )}
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete(`Remove ${formulaName(initial)}?`, () => { setState((s) => ({ formulas: (s.formulas || []).map((x) => (x.id === initial.id ? { ...x, deleted: true } : x)) })); close(); })}>Remove</Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

// ---------- formula card ----------
function FormulaGauge({ f, i }) {
  const cls = i.empty || i.expired ? 'bad' : i.low || i.expiringSoon || i.tubEmpty ? 'warn' : 'ok';
  const pack = f.rtf ? 'carton' : 'tub';
  return (
    <div class={`stock ${cls}`}>
      <div class="stock-bar"><span style={{ width: `${i.pct * 100}%` }} /></div>
      <div class="stock-txt">
        <span>{i.tubEmpty ? `Open ${pack} is empty` : `${fmtAmt(f, i.left)} / ${fmtAmt(f, i.size)}`}</span>
        {!i.tubEmpty && <span>· about {i.bottlesLeft} bottle{i.bottlesLeft === 1 ? '' : 's'}</span>}
        {i.spare > 0 && <span>· {i.spare} spare {pack}{i.spare === 1 ? '' : 's'}</span>}
      </div>
      {i.daysLeft != null && !i.empty && <div class="stock-note muted">~{i.daysLeft < 1 ? 'under a day' : `${Math.round(i.daysLeft)} day${Math.round(i.daysLeft) === 1 ? '' : 's'}`} left at {fmtAmt(f, i.perDay)} a day{i.spare ? ', spares included' : ''}{i.lowEta ? ` · buy more by ${fmtDay(i.lowEta)}` : ''}</div>}
      {i.low && <div class="stock-note">⚠️ Running low – time to buy more</div>}
      {i.empty && <div class="stock-note">⚠️ None left</div>}
      {i.expired && <div class="stock-note">⚠️ Opened {fmtDay(f.openedAt)} – past its {f.openDays} days. Check the {pack} and start a new one if it says so</div>}
      {!i.expired && i.expiringSoon && <div class="stock-note">Use the open {pack} by {fmtDay(i.expiresAt)}</div>}
    </div>
  );
}

function FormulaCard() {
  const list = useStore((s) => (s.formulas || []).filter((x) => !x.deleted));
  useStore((s) => s.feeds);
  return (
    <Card class="formula-card" delay={20}>
      <SectionTitle action={<button type="button" class="mini-btn" onClick={() => openFormulaEdit()}>＋ Add</button>}>🍼 Formula</SectionTitle>
      {!list.length && <p class="muted small">Add the formula you use – brand and type – and EveryCoo shows it on each bottle. Turn on tracking to count down the tub as you make bottles, with a nudge before it runs out.</p>}
      {list.map((f) => {
        const i = formulaInfo(f);
        return (
          <div key={f.id} class="formula-row">
            <button type="button" class="formula-head" onClick={() => openFormulaEdit(f)}>
              <span class="formula-ico" style={{ background: `color-mix(in srgb, ${formulaColour(f)} 30%, transparent)` }}>{f.rtf ? '🧃' : '🥄'}</span>
              <span class="row-main"><b>{f.name || kindLabel(f.kind)}</b><span class="row-sub">{f.name ? kindLabel(f.kind) : ''}{f.rtf ? ' · ready to feed' : ''}{!f.track ? ' · not tracking the tub' : ''}</span></span>
              <span class="muted small">Edit</span>
            </button>
            {i && <FormulaGauge f={f} i={i} />}
            {f.track && (
              <div class="row gap wrap formula-actions">
                <button type="button" class="mini-btn" onClick={() => { openNewTub(f.id); haptic('success'); toast(`New ${f.rtf ? 'carton' : 'tub'} opened`); }}>✨ Opened a new {f.rtf ? 'one' : 'tub'}</button>
                <button type="button" class="mini-btn" onClick={() => { addSpare(f.id, 1); haptic('light'); toast(`+1 spare ${f.rtf ? 'carton' : 'tub'}`); }}>🛒 Bought one</button>
                {f.spare > 0 && <button type="button" class="mini-btn" onClick={() => addSpare(f.id, -1)}>− spare</button>}
              </div>
            )}
          </div>
        );
      })}
    </Card>
  );
}

// ---------- pumped milk ----------
export function openStashAdd() {
  openSheet(({ close }) => <StashForm close={close} />, { title: 'Add stored milk' });
}

function StashForm({ initial, close }) {
  const unit = volUnit();
  const [x, setX] = useState(() => ({ ml: toDisplayVol(initial?.ml || 120), at: initial?.at || Date.now(), where: initial?.where || 'fridge', note: initial?.note || '' }));
  const set = (p) => setX((y) => ({ ...y, ...p }));
  const save = () => {
    const ml = Math.round(fromDisplayVol(x.ml));
    if (!ml) { toast('Add an amount', 'warn'); return; }
    if (initial) updateStash(initial.id, { ml, at: x.at, note: x.note, ...(x.where !== initial.where ? (x.where === 'freezer' ? { where: 'freezer', frozenAt: Date.now() } : x.where === 'thawed' ? { where: 'thawed', thawedAt: Date.now() } : { where: x.where }) : {}) });
    else addStash({ ml, at: x.at, where: x.where, note: x.note });
    haptic('success'); toast(initial ? 'Saved' : 'Milk added 🧊'); close();
  };
  const exp = stashExpires({ ...initial, ...x, ml: 1, thawedAt: initial?.where === 'thawed' ? initial.thawedAt : Date.now(), frozenAt: initial?.where === 'freezer' ? initial.frozenAt : x.at });
  return (
    <div class="form">
      <Field label={`Amount (${unit})`}><Stepper value={x.ml} step={unit === 'oz' ? 0.5 : 10} decimals={unit === 'oz' ? 1 : 0} unit={unit} onChange={(v) => set({ ml: v })} /></Field>
      <Field label="Where is it?"><Segmented options={Object.entries(PLACE).map(([value, p]) => ({ value, label: p.label, icon: p.icon }))} value={x.where} onChange={(v) => set({ where: v })} /></Field>
      <Field label="Pumped">
        <input class="input" type="datetime-local" value={toLocalInput(x.at)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) set({ at: v }); }} />
      </Field>
      <Field label="Label"><input class="input" placeholder="e.g. bag 3, top shelf" value={x.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <p class={`muted small ${exp < Date.now() ? 'warn-text' : ''}`}>{exp < Date.now() ? '⚠️ Past its time – ' : 'Good until '}{fmtDay(exp)} {fmtTime(exp)}. NHS: up to 8 days in a fridge at 4°C or lower, about 6 months frozen, and use thawed milk within 12 hours.</p>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => { dropStash(initial.id); toast('Removed'); close(); }}>🗑️ Remove</Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function openStashItem(x) {
  openSheet(({ close }) => (
    <div class="form">
      <div class="row gap wrap">
        {x.where !== 'freezer' && <Btn kind="secondary" onClick={() => { moveStash(x.id, 'freezer'); toast('Moved to the freezer ❄️'); close(); }}>❄️ Freeze it</Btn>}
        {x.where === 'freezer' && <Btn kind="secondary" onClick={() => { moveStash(x.id, 'thawed'); toast('Thawing – use within 12 hours'); close(); }}>💧 Thawing it</Btn>}
        <Btn kind="secondary" onClick={() => { dropStash(x.id); toast('Thrown away'); close(); }}>🗑️ Thrown away</Btn>
      </div>
      <StashForm initial={x} close={close} />
    </div>
  ), { title: `${fmtVol(x.ml)} · ${PLACE[x.where]?.label || ''}` });
}

function StashCard() {
  const s = useStore();
  const now = useNow(60e3);
  const t = stashTotals(s, now);
  const list = (s.stash || []).slice().sort((a, b) => stashExpires(a) - stashExpires(b));
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, 6);
  return (
    <Card class="stash-card" delay={60}>
      <SectionTitle action={<button type="button" class="mini-btn" onClick={openStashAdd}>＋ Add</button>}>🧊 Pumped milk</SectionTitle>
      <div class="stats-grid">
        <Stat label="fridge" value={toDisplayVol(t.fridge)} sub={volUnit()} />
        <Stat label="freezer" value={toDisplayVol(t.freezer)} sub={volUnit()} />
        {t.thawed > 0 && <Stat label="thawed" value={toDisplayVol(t.thawed)} sub={volUnit()} />}
        <Stat label="lasts" value={t.perDay && t.total ? (t.total / t.perDay < 1 ? '<1' : Math.round(t.total / t.perDay)) : '—'} sub={t.perDay ? 'days' : 'no bottles yet'} />
      </div>
      {!list.length && <p class="muted small">Pump sessions go into the fridge or freezer as you log them, and breast-milk bottles take from here – thawed milk first, then the oldest. You can also add milk you've already got stored.</p>}
      {shown.map((x) => {
        const e = stashExpires(x);
        const gone = e <= now, soon = !gone && x.where !== 'freezer' && e - now < DAY;
        return (
          <button key={x.id} type="button" class={`list-row stash-row ${gone ? 'gone' : soon ? 'soon' : ''}`} onClick={() => openStashItem(x)}>
            <span class="row-ico">{PLACE[x.where]?.icon}</span>
            <span class="row-main">
              <span class="row-title">{fmtVol(x.ml)}{x.note ? ` · ${x.note}` : ''}</span>
              <span class="row-sub">{x.where === 'thawed' ? `Thawed ${fmtTime(x.thawedAt || x.at)}` : `Pumped ${fmtDay(x.at)} ${fmtTime(x.at)}`} · {gone ? '⚠️ past its time' : `${soon ? '⚠️ ' : ''}use by ${x.where === 'thawed' || soon ? fmtTime(e) : fmtDay(e)}${soon ? ` (${fmtDur(e - now)})` : ''}`}</span>
            </span>
          </button>
        );
      })}
      {list.length > 6 && <button type="button" class="link" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${list.length}`}</button>}
      <Toggle label="Breast-milk bottles take from here" sub="Mixed bottles count as half" value={s.settings.stashTrack !== false} onChange={(v) => setState((st) => ({ settings: { ...st.settings, stashTrack: v } }))} />
    </Card>
  );
}

export function MilkStockPanel({ showFormula = true, showStash = true }) {
  return (
    <>
      {showFormula && <FormulaCard />}
      {showStash && <StashCard />}
      <p class="muted small center">Formula and stored milk are shared between your children and with family sharing.</p>
    </>
  );
}

const FTag = ({ f }) => <span class="milk-pill inline first" style={{ '--pill': formulaColour(f) }} title={formulaName(f)}>{pillName(f)}</span>;

// ---------- Today ----------
export function MilkStockBanner() {
  const s = useStore();
  useNow(5 * 60e3);
  const rows = [];
  (s.formulas || []).filter((f) => !f.deleted && f.track).forEach((f) => {
    const i = formulaInfo(f);
    if (i.empty) rows.push({ id: f.id, ico: '🥄', text: <><FTag f={f} /> has run out</>, btn: '🛒 Bought one', act: () => { addSpare(f.id, 1); openNewTub(f.id); toast('New tub opened'); } });
    else if (i.tubEmpty) rows.push({ id: f.id, ico: '🥄', text: <><FTag f={f} /> open tub is empty</>, btn: '✨ New tub', act: () => { openNewTub(f.id); toast('New tub opened'); } });
    else if (i.low) rows.push({ id: f.id, ico: '🥄', text: <><FTag f={f} /> running low · ~{Math.max(1, Math.round(i.daysLeft))} day{Math.max(1, Math.round(i.daysLeft)) === 1 ? '' : 's'} left</>, btn: '🛒 Bought one', act: () => { addSpare(f.id, 1); toast('+1 spare tub'); } });
    else if (i.expired) rows.push({ id: f.id, ico: '🥄', text: <><FTag f={f} /> opened tub is past {f.openDays} days</>, btn: '✨ New tub', act: () => { openNewTub(f.id); toast('New tub opened'); } });
  });
  const t = stashTotals(s);
  t.gone.forEach((x) => rows.push({ id: x.id, ico: '🧊', text: <><b>{fmtVol(x.ml)}</b> pumped {fmtDay(x.at)} is past its time</>, btn: '🗑️ Thrown away', act: () => dropStash(x.id) }));
  t.expiring.forEach((x) => rows.push({ id: x.id, ico: '🧊', text: <>Use <b>{fmtVol(x.ml)}</b> {x.where === 'thawed' ? 'thawed milk' : 'pumped milk'} first · good until {fmtTime(stashExpires(x))}</>, btn: '❄️ Freeze', act: () => { moveStash(x.id, 'freezer'); toast('Moved to the freezer'); }, noBtn: x.where === 'thawed' }));
  if (!rows.length) return null;
  return (
    <div class="low-banner pop-in">
      {rows.map((r) => (
        <div key={r.id} class="low-row">
          <span class="low-ico">{r.ico}</span>
          <span class="grow">{r.text}</span>
          {!r.noBtn && <button type="button" class="mini-btn" onClick={r.act}>{r.btn}</button>}
        </div>
      ))}
    </div>
  );
}

// ---------- the little pill on the Bottle buttons ----------
/** Shows what the next bottle will be (a formula in its colour, or breast milk…). Tap for the details. */
export function MilkPill() {
  const s = useStore();
  const on = s.feeds.some((f) => f.type === 'bottle') || (s.formulas || []).some((f) => !f.deleted);
  if (!on) return null;
  const m = nextMilk(s);
  const stop = (e) => { e.stopPropagation(); };
  return (
    <span role="button" tabIndex={0} class="milk-pill" style={{ '--pill': m.colour }} aria-label={`Next bottle: ${m.label}. Tap for details`}
      onPointerDown={stop} onTouchStart={stop}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); haptic('light'); openMilkDetails(); }}>{m.label}</span>
  );
}

export function openMilkDetails() {
  openSheet(({ close }) => <MilkDetails close={close} />, { title: 'Next bottle' });
}

function MilkDetails({ close }) {
  const s = useStore();
  const list = (s.formulas || []).filter((x) => !x.deleted);
  const m = nextMilk(s);
  const f = m.formula;
  const i = f && formulaInfo(f);
  const lastWith = f && s.feeds.find((x) => x.type === 'bottle' && x.formulaId === f.id);
  return (
    <div class="form">
      <Field label="What's in the next bottle?">
        <Chips options={MILK_TYPES.filter((x) => x.value !== 'formula')
          .map((x) => ({ value: x.value, label: x.label }))
          .concat(list.map((x) => ({ value: `f:${x.id}`, label: <><span class="f-dot" style={{ background: formulaColour(x) }} />{pillName(x)}</> })))
          .concat(list.length ? [] : [{ value: 'formula', label: 'Formula' }])}
          value={m.milk === 'formula' && f ? `f:${f.id}` : m.milk}
          onChange={(v) => { if (!v) return; haptic('light'); if (v.startsWith('f:')) setNextMilk('formula', v.slice(2)); else setNextMilk(v); }} />
      </Field>
      {f && (
        <div class="milk-detail glass" style={{ '--pill': formulaColour(f) }}>
          <div class="row gap center-v">
            <span class="milk-pill static">{pillName(f)}</span>
            <div class="grow"><b>{formulaName(f)}</b><div class="muted small">{kindLabel(f.kind)}{f.rtf ? ' · ready to feed' : ' · powder'}</div></div>
          </div>
          {i && <FormulaGauge f={f} i={i} />}
          {!f.track && <p class="muted small">Not tracking the tub – turn it on to see what's left.</p>}
          {lastWith && <p class="muted small">Last bottle with it: {fmtDay(lastWith.start)} {fmtTime(lastWith.start)}</p>}
          <div class="row gap wrap">
            <button type="button" class="mini-btn" onClick={() => openFormulaEdit(f)}>✏️ Edit, colour & name</button>
            <button type="button" class="mini-btn" onClick={() => openFormulaEdit(null, (n) => setNextMilk('formula', n.id))}>＋ Another formula</button>
          </div>
        </div>
      )}
      {!list.length && <button type="button" class="link" onClick={() => openFormulaEdit(null, (n) => setNextMilk('formula', n.id))}>＋ Add your formula brand & type</button>}
      <p class="muted small">New bottles start with this. It changes by itself to whatever you log next.</p>
      <Btn class="full" onClick={close}>Done</Btn>
    </div>
  );
}
