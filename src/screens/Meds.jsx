import { useState, useRef, useEffect } from 'preact/hooks';
import { Board } from '../ui/Board.jsx';
import { Fragment } from 'preact';
import { createPortal } from 'preact/compat';
import { whoLogged } from '../ui/double.jsx';
import { useStore, upsert, remove, getState, setState, uid, allDoses, childList } from '../lib/store.js';
import { medStatus, doseWarnings, stockInfo, parseDose } from '../lib/stats.js';
import { fmtTime, fmtDur, fmtDateTime, fmtDay, toLocalInput, fromLocalInput, until, ago, DAY, HOUR, MIN } from '../lib/format.js';
import { haptic, alarmBuzz, scheduleReminder, notifyNow, scheduleDaily, cancelReminder, resizeImage } from '../lib/native.js';
import { Card, SectionTitle, Empty, Btn, Field, Chips, Ring, Stepper, Segmented, Toggle, useNow, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { medChildren, isForChild, isPill, fmtDoseAmt, packWord, unitPlural, requiredStatus, earlyDoseWarning } from '../lib/meds.js';
import { getSyncStatus } from '../lib/sync.js';
import { MedGlyph, MED_HUES, MED_SHAPES, MED_EMOJIS, emojiColor, suggestMedLook, hexA, defaultShape } from '../ui/medicon.jsx';

const cap = (x) => String(x || '').replace(/^\p{L}/u, (c) => c.toUpperCase());
const MED_COLORS = ['#7dd3fc', '#f9a8d4', '#fcd34d', '#86efac', '#c4b5fd', '#fda4af', '#5eead4', '#fdba74'];
const GAP_PRESETS = [1, 2, 3, 4, 6, 8, 12, 24];

export function openDose(medId, initial) {
  openSheet(({ close }) => <DoseForm medId={medId} initial={initial} close={close} />, { title: initial ? 'Edit dose' : 'Give medicine' });
}
export function openMedEditor(med) {
  openSheet(({ close }) => <MedEditor med={med} close={close} />, { title: med ? 'Edit medicine' : 'New medicine' });
}
export function openPhoto(src, title) {
  openSheet(() => <img class="photo-full" src={src} alt={title} />, { title });
}

// Medicines visible for the active child (meds can be shared or belong to one child)
export const medsForChild = (s, childId = s.baby.id, { stopped = false } = {}) => { const ids = childList(s).map((c) => c.id); return s.meds.filter((m) => !m.deleted && (stopped || !m.stopped) && isForChild(m, childId, ids)); };
/** Medicines marked "No longer needed" – kept for their history, but quiet. */
export const stoppedMedsForChild = (s, childId = s.baby.id) => medsForChild(s, childId, { stopped: true }).filter((m) => m.stopped);

/** Doses for any child: the active one lives at the top level, others in profiles. */
const swapPartners = () => { try { return JSON.parse(localStorage.getItem('everycoo:swap-meta') || '{}').partners || {}; } catch { return {}; } };

export function childDoses(s, id) { return id === s.baby.id ? s.doses : s.profiles[id]?.doses || []; }

function forNames(med) {
  const kids = childList();
  const ids = medChildren(med).filter((id) => kids.some((k) => k.id === id));
  const list = ids.length ? kids.filter((k) => ids.includes(k.id)) : kids;
  return list.map((k) => k.name || 'baby').join(' & ');
}


// ---- stock notifications: called after any dose / restock ----
export function checkStock(med) {
  const s = getState();
  const m = s.meds.find((x) => x.id === med.id) || med;
  const info = stockInfo(m, allDoses(s));
  cancelReminder(`low-${m.id}`);
  if (!info || !s.settings.stockReminders || m.stopped) return info;
  if (info.empty) {
    notifyNow(`empty-${m.id}`, `${m.name} has run out`, `Time to pick up a new ${packWord(m)}.`);
  } else if (info.low) {
    const left = info.dosesLeft != null ? `${info.dosesLeft} dose${info.dosesLeft === 1 ? '' : 's'} left` : 'running low';
    notifyNow(`low-now-${m.id}`, `${m.name} is running low`, `${left}${info.daysLeft != null ? ` (about ${info.daysLeft < 1 ? 'less than a day' : `${Math.round(info.daysLeft)} days`} at the current rate)` : ''}. Pick up a new ${packWord(m)} soon.`);
  } else if (info.lowEta) {
    // Not low yet – schedule a heads-up for when it's predicted to become low.
    scheduleReminder(`low-${m.id}`, info.lowEta, `${m.name} running low soon`, `At the current rate you'll be down to ${m.stock.lowAt} ${m.stock.lowBy === 'days' ? "days'" : ''} worth. Time to restock.`);
  }
  return info;
}

export function scheduleMedTimes(med) {
  const s = getState();
  for (let i = 0; i < 8; i++) cancelReminder(`sched-${med.id}-${i}`);
  if (!s.settings.medReminders || med.stopped) return;
  const req = med.kind === 'required';
  (med.schedule || []).forEach((hhmm, i) => scheduleDaily(`sched-${med.id}-${i}`, hhmm,
    req ? `${med.name} due for ${forNames(med)}` : `${med.name} due 💊`,
    `${req ? 'Required dose' : 'Scheduled dose'} for ${forNames(med)} at ${hhmm}. Check it hasn't already been given, then log it.`));
}

/** After a dose: PRN → gentle "can be given again" note; required → prominent "due" + "still not logged" reminders. */
export function scheduleAfterDose(med) {
  const s = getState();
  const key = `med-${s.baby.id}-${med.id}`;
  cancelReminder(key); cancelReminder(`${key}-late`);
  if (!s.settings.medReminders || med.stopped) return;
  const who = s.baby.name || 'baby';
  if (med.kind === 'required') {
    if (med.schedule?.length) return; // daily scheduled reminders already cover it
    // work it out from the latest logged dose (which may have been logged after the fact), not from "now"
    const r = requiredStatus(med, s.doses, Date.now());
    const due = r?.dueAt;
    if (!due || due < Date.now()) return;
    scheduleReminder(key, due, `${med.name} due for ${who}`, `Required dose due at ${fmtTime(due)}. Check nobody else has given it yet, then log it in EveryCoo.`);
    scheduleReminder(`${key}-late`, due + 30 * MIN, `⚠️ ${med.name} still not logged`, `${who}'s required dose was due 30 minutes ago.`);
    return;
  }
  const st = medStatus(med, s.meds, s.doses);
  if (st.nextAllowed) scheduleReminder(key, st.nextAllowed, `${med.name} can be given again`, `If ${who} needs it, the next dose is now allowed (${fmtDur(med.minGapH * HOUR)} since the last). No need if they're comfortable.`);
}

function HoldButton({ label, onDone, ms = 1400 }) {
  const [p, setP] = useState(0);
  const raf = useRef(); const start = useRef(); const lastSec = useRef(0);
  const tick = () => {
    const el = Date.now() - start.current;
    const v = Math.min(1, el / ms);
    setP(v);
    const sec = Math.floor(el / 1000);
    if (sec > lastSec.current && v < 1) { lastSec.current = sec; haptic('medium'); }
    if (v >= 1) { haptic('heavy'); onDone(); return; }
    raf.current = requestAnimationFrame(tick);
  };
  const down = () => { start.current = Date.now(); lastSec.current = 0; haptic('warning'); raf.current = requestAnimationFrame(tick); };
  const up = () => { cancelAnimationFrame(raf.current); setP(0); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const left = Math.ceil((ms * (1 - p)) / 1000);
  return (
    <button type="button" class="btn btn-danger hold-btn grow" onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}>
      <span class="hold-fill" style={{ transform: `scaleX(${p})` }} />
      <span class="hold-label">{p > 0 && p < 1 ? `Keep holding… ${left}` : label}</span>
    </button>
  );
}

/** Pops over everything with a strong buzz when a dose looks unsafe, so it can't be missed at 3am. */
function DoseAlert({ med, warnings, lastDose, onStop, onChecked }) {
  useEffect(() => { alarmBuzz(); }, []);
  return createPortal(
    <div class="dose-alert-wrap" role="alertdialog" aria-modal="true">
      <div class="dose-alert">
        <div class="da-ico">⚠️</div>
        <div class="da-kicker">Check before giving</div>
        <h2>{warnings[0].title}</h2>
        {warnings.map((w, i) => <p key={i} class={i ? 'da-more' : ''}>{i ? <b>{w.title}. </b> : null}{w.text}</p>)}
        {lastDose && <div class="da-last"><MedGlyph m={med} photo={false} size={22} /><span><b>{whoLogged(lastDose)}</b> {med.name} at <b>{fmtTime(lastDose.t)}</b> ({ago(lastDose.t)}){lastDose.dose ? ` · ${fmtDoseAmt(med, lastDose.dose)}` : ''}</span></div>}
        <button type="button" class="da-stop" onClick={onStop}>Don't give it</button>
        <button type="button" class="da-go" onClick={onChecked}>I've checked · show the form</button>
        <p class="da-help">If unsure, check with a pharmacist, GP or 111.</p>
      </div>
    </div>,
    document.body,
  );
}

function StockGauge({ med, info, compact }) {
  if (!info) return null;
  const u = unitPlural(med);
  const pw = packWord(med);
  const cls = info.empty || info.expired ? 'bad' : info.low || info.expiringSoon ? 'warn' : 'ok';
  return (
    <div class={`stock ${cls}`}>
      <div class="stock-bar"><span style={{ width: `${(info.pct ?? (info.empty ? 0 : 1)) * 100}%` }} /></div>
      <div class="stock-txt">
        <span>{isPill(med) ? '💊' : '🧴'} {info.empty ? 'Empty' : `${+info.remaining.toFixed(1)}${info.size ? ` / ${info.size}` : ''} ${u}`}</span>
        {info.dosesLeft != null && !info.empty && <span>· {info.dosesLeft} dose{info.dosesLeft === 1 ? '' : 's'} left</span>}
        {!compact && info.daysLeft != null && !info.empty && <span>· ~{info.daysLeft < 1 ? '<1' : Math.round(info.daysLeft)} day{Math.round(info.daysLeft) === 1 ? '' : 's'}</span>}
      </div>
      {info.expired && <div class="stock-note">⚠️ Past its use-by after opening ({fmtDay(info.expiresAt)}) – start a new {pw}</div>}
      {!info.expired && info.expiringSoon && <div class="stock-note">Opened {pw} expires {fmtDay(info.expiresAt)}</div>}
      {!compact && !info.low && info.lowEta && <div class="stock-note muted">Running low around {fmtDay(info.lowEta)}</div>}
    </div>
  );
}

function DoseForm({ medId, initial, close }) {
  const s = useStore();
  const meds = medsForChild(s);
  const doses = s.doses;
  const [mid, setMid] = useState(initial?.medId || medId || meds[0]?.id);
  const med = s.meds.find((m) => m.id === mid);
  const [t, setT] = useState(initial?.t || Date.now());
  const [dose, setDose] = useState(initial?.dose ?? med?.dose ?? '');
  const [note, setNote] = useState(initial?.note || '');
  const [bottle, setBottle] = useState(initial?.bottle || 'same');
  const [seenAlert, setSeenAlert] = useState(null);
  useEffect(() => { if (!initial && med) { setDose(med.dose || ''); setBottle('same'); } }, [mid]);
  if (!meds.length) return <Empty icon="💊" text="Add a medicine first." action={<Btn onClick={() => { close(); openMedEditor(); }}>Add medicine</Btn>} />;
  if (!med) return null;
  let warnings = doseWarnings(med, s.meds, doses, t, initial?.id);
  const early = earlyDoseWarning(med, doses, t, initial?.id);
  if (early) warnings.splice(0, warnings.length, ...warnings.filter((w) => w.title !== 'Too soon for another dose'));
  if (early) warnings.unshift({ level: 'danger', title: 'Not due yet', text: `The next ${med.name} dose is due at ${fmtTime(early.dueAt)} (${until(early.dueAt)}${t > Date.now() + MIN ? ' after this time' : ''}).${early.last ? ` Last given ${fmtDateTime(early.last)}.` : ''} Giving it now could mean an extra dose.` });
  const lastDose = doses.filter((d) => d.medId === med.id && d.id !== initial?.id).sort((a, b) => b.t - a.t)[0];
  const firstEver = !initial && !lastDose;
  const partnerByFile = !initial && Object.keys(swapPartners()).length > 0 && !['synced', 'syncing'].includes(getSyncStatus().state);
  const danger = warnings.some((w) => w.level === 'danger');
  const alertKey = danger ? `${mid}|${warnings.filter((w) => w.level === 'danger').map((w) => w.title).join('|')}` : '';
  const showAlert = danger && !initial && seenAlert !== alertKey;
  const tracking = med.stock?.track;
  const amt = parseDose(dose) || 0;
  const info = stockInfo(med, allDoses(s));
  // preview of what the bottle will look like after this dose
  let after = null;
  if (tracking && !initial) {
    if (bottle === 'new') after = Math.max(0, (isPill(med) ? +med.stock.remaining || 0 : 0) + (+med.stock.size || 0) - amt);
    else if (bottle === 'last') after = 0;
    else after = Math.max(0, (+med.stock.remaining || 0) - amt);
  }
  const notEnough = tracking && !initial && bottle === 'same' && amt > (+med.stock.remaining || 0) + 1e-6;

  const save = (overridden = false) => {
    const prevStock = tracking ? { remaining: med.stock.remaining, openedAt: med.stock.openedAt } : null;
    let stockUsed = 0;
    if (tracking && !initial) {
      stockUsed = bottle === 'same' ? Math.min(amt, +med.stock.remaining || 0) : amt;
      const stock = { ...med.stock, remaining: after };
      if (bottle === 'new') stock.openedAt = t;
      setState((st) => ({ meds: st.meds.map((m) => (m.id === med.id ? { ...m, stock } : m)) }));
    } else if (tracking && initial && initial.bottle !== 'last') {
      // edited amount – adjust the bottle by the difference
      const diff = amt - (initial.stockUsed || 0);
      if (diff) {
        setState((st) => ({ meds: st.meds.map((m) => (m.id === med.id ? { ...m, stock: { ...m.stock, remaining: Math.max(0, (+m.stock.remaining || 0) - diff) } } : m)) }));
        stockUsed = (initial.stockUsed || 0) + diff;
      } else stockUsed = initial.stockUsed || 0;
    }
    upsert('doses', { id: initial?.id, medId: mid, medName: med.name, t, dose: String(dose), unit: med.unit, note, overridden, bottle: initial ? initial.bottle : bottle, stockUsed, prevStock: initial ? initial.prevStock : prevStock }, 't');
    haptic(overridden ? 'warning' : 'success');
    toast(overridden ? 'Dose logged (warning overridden)' : bottle === 'last' ? 'Dose logged · bottle finished 🧴' : 'Dose logged 💊', overridden ? 'warn' : 'ok');
    scheduleAfterDose(med);
    const inf = checkStock(med);
    if (inf?.low && !inf.empty) setTimeout(() => toast(`🧴 ${med.name} running low – ${inf.dosesLeft ?? 'few'} doses left`, 'warn'), 700);
    close();
  };

  const del = () => confirmDelete('Delete this dose? The amount goes back in the bottle.', () => {
    if (tracking && (initial.stockUsed || initial.prevStock)) {
      const latest = getState().doses.filter((d) => d.medId === med.id).sort((a, b) => b.t - a.t)[0];
      setState((st) => ({
        meds: st.meds.map((m) => {
          if (m.id !== med.id) return m;
          const stock = latest?.id === initial.id && initial.prevStock ? { ...m.stock, ...initial.prevStock } : { ...m.stock, remaining: Math.min(+m.stock.size || Infinity, (+m.stock.remaining || 0) + (initial.stockUsed || 0)) };
          return { ...m, stock };
        }),
      }));
    }
    remove('doses', initial.id); close();
  });

  return (
    <div class="form">
      <Field label="Medicine">
        <Chips options={[...meds, ...(med.deleted && !meds.includes(med) ? [med] : [])].map((m) => ({ value: m.id, label: m.deleted ? `${m.name} (deleted)` : m.name }))} value={mid} onChange={(v) => v && setMid(v)} />
      </Field>
      {showAlert && <DoseAlert med={med} warnings={warnings.filter((w) => w.level === 'danger')} lastDose={lastDose} onStop={() => { haptic('light'); setSeenAlert(alertKey); close(); toast('Not logged. Good call to check.'); }} onChecked={() => setSeenAlert(alertKey)} />}
      {warnings.map((w, i) => (
        <div key={i + w.title} class={`alert dose-warn ${w.level} ${w.level === 'danger' && !showAlert ? 'shake' : 'pop-in'}`}>
          <Icon name="alert" size={22} />
          <div><b>{w.title}</b><p>{w.text}</p></div>
        </div>
      ))}
      <div class="med-summary">
        {med.photo && <button type="button" class="med-thumb" onClick={() => openPhoto(med.photo, med.name)}><img src={med.photo} alt="" /></button>}
        <div class="med-rules">
          <span><Icon name="clock" size={16} /> min {fmtDur(med.minGapH * HOUR)} apart</span>
          {med.max24 ? <span>max {med.max24} / 24h</span> : null}
          {med.ingredient && <span>contains {cap(med.ingredient)}</span>}
          {med.photo && <span class="muted">tap the photo to check it's the right bottle</span>}
        </div>
      </div>
      {!initial && (lastDose
        ? <div class="last-given"><Icon name="clock" size={18} /><span>Last logged <b>{fmtDateTime(lastDose.t)}</b> · {ago(lastDose.t)}{lastDose.dose ? ` · ${fmtDoseAmt(med, lastDose.dose)}` : ''}</span></div>
        : <div class="last-given none"><Icon name="clock" size={18} /><span>No {med.name} doses logged yet.</span></div>)}
      {firstEver && med.kind === 'required' && <div class="alert info pop-in"><Icon name="alert" size={20} /><div><b>Logging the first one?</b><p>If a dose was already given earlier, set the time below to when it was given (not now) so the next dose is worked out from it.</p></div></div>}
      {partnerByFile && <p class="muted small">Doses your partner gave only show here after you swap updates. If unsure, ask them first.</p>}
      <Field label="Time given">
        <div class="row gap">
          <input class="input" type="datetime-local" value={toLocalInput(t)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) setT(v); }} />
          <button type="button" class="mini-btn" onClick={() => setT(Date.now())}>Now</button>
        </div>
      </Field>
      {isPill(med) ? (
        <Field label={`How many ${unitPlural(med)}?`}>
          <Stepper value={parseDose(dose) || 0} step={0.5} decimals={1} min={0} max={20} unit={unitPlural(med)} onChange={(v) => setDose(String(v))} />
          <Chips options={[0.5, 1, 2, 3].map((n) => ({ value: n, label: n === 0.5 ? '½' : String(n) }))} value={parseDose(dose)} onChange={(v) => v && setDose(String(v))} />
          {med.strength && <span class="field-hint">{med.strength} each{parseDose(dose) && parseFloat(med.strength) ? ` · ${+(parseFloat(med.strength) * parseDose(dose)).toFixed(2)} ${med.strength.replace(/^[\d.\s]+/, '').split(/\s/)[0]} in total` : ''}</span>}
        </Field>
      ) : (
        <Field label={`Dose${med.unit ? ` (${med.unit})` : ''}`} hint={!med.dose ? 'Tip: save the usual dose in the medicine settings so it fills in automatically.' : null}>
          <input class="input" inputMode="decimal" placeholder="e.g. 2.5" value={dose} onInput={(e) => setDose(e.currentTarget.value)} />
        </Field>
      )}
      {tracking && !initial && (
        <Field label={isPill(med) ? 'Pack' : 'Bottle'}>
          {isPill(med)
            ? <Segmented options={[{ value: 'same', label: 'From what\'s left' }, { value: 'new', label: `New pack (+${med.stock.size || 0})`, icon: '✨' }, { value: 'last', label: 'Last ones', icon: '🏁' }]} value={bottle} onChange={setBottle} />
            : <Segmented options={[{ value: 'same', label: 'Same bottle' }, { value: 'new', label: 'New bottle', icon: '✨' }, { value: 'last', label: 'Last dose', icon: '🏁' }]} value={bottle} onChange={setBottle} />}
          <StockGauge med={med} info={info} compact />
          <div class={`after-pill ${after === 0 ? 'warn' : ''}`}>
            {bottle === 'new' ? (isPill(med) ? `Adds a pack of ${med.stock.size || ''} · ` : `Opens a fresh ${med.stock.size || ''} ${med.unit} bottle · `) : ''}
            {bottle === 'last' ? `Marks the ${packWord(med)} as finished – you'll get a reminder to buy more` : `Leaves ${+after.toFixed(1)} ${unitPlural(med)}${isPill(med) ? '' : ' in the bottle'}`}
          </div>
          {notEnough && <div class="alert info pop-in"><Icon name="alert" size={20} /><div><b>Not enough left?</b><p>This dose is more than what's recorded. Choose <b>New {packWord(med)}</b> if you opened one, or <b>{isPill(med) ? 'Last ones' : 'Last dose'}</b> if this finished it.</p></div></div>}
        </Field>
      )}
      <Field label="Notes"><input class="input" value={note} onInput={(e) => setNote(e.currentTarget.value)} placeholder="Given by…, reason…" /></Field>


      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={del}><Icon name="trash" size={18} /></Btn>}
        {danger ? <HoldButton label="Hold 3 seconds to log anyway" ms={3000} onDone={() => save(true)} /> : <Btn class="grow" onClick={() => save(false)}>Log dose</Btn>}
      </div>
      {danger && <p class="muted small center">If unsure, don't give it – check with a pharmacist, GP or 111/your local health line.</p>}
    </div>
  );
}

function PhotoPicker({ value, onChange }) {
  const pick = (capture) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    if (capture) inp.setAttribute('capture', 'environment');
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      try { onChange(await resizeImage(f)); haptic('success'); } catch { toast('Could not read that photo', 'warn'); }
    };
    inp.click();
  };
  return (
    <div class="photo-pick">
      <div class={`photo-box ${value ? 'has' : ''}`} onClick={() => (value ? openPhoto(value, 'Photo') : pick(false))}>
        {value ? <img src={value} alt="Medicine" class="pop-in" /> : <span>📷</span>}
      </div>
      <div class="photo-actions">
        <button type="button" class="mini-btn" onClick={() => pick(true)}>📸 Take photo</button>
        <button type="button" class="mini-btn" onClick={() => pick(false)}>🖼️ Choose</button>
        {value && <button type="button" class="mini-btn" onClick={() => onChange(null)}>Remove</button>}
      </div>
    </div>
  );
}

function GapPicker({ hours, onChange }) {
  const h = Math.floor(hours), m = Math.round((hours - h) * 60);
  return (
    <div class="gap-picker">
      <Chips options={GAP_PRESETS.map((g) => ({ value: g, label: g === 24 ? 'once a day' : `${g}h` }))} value={GAP_PRESETS.includes(hours) ? hours : null} onChange={(v) => v && onChange(v)} />
      <div class="grid2">
        <Field label="Hours"><Stepper value={h} step={1} min={0} max={72} unit="h" onChange={(v) => onChange((+v || 0) + m / 60)} /></Field>
        <Field label="Minutes"><Stepper value={m} step={15} min={0} max={45} unit="m" onChange={(v) => onChange(h + (+v || 0) / 60)} /></Field>
      </div>
    </div>
  );
}

function MedLook({ m, set }) {
  const [tab, setTab] = useState(m.icon?.startsWith('e:') ? 'emoji' : 'icon');
  const pickEmoji = (e) => { const c = emojiColor(e); haptic('light'); set({ icon: `e:${e}`, ...(c ? { color: c } : {}) }); };
  return (
    <Field label="Look" hint={tab === 'emoji' ? 'The colour follows the emoji. You can still change it below.' : 'The colour shows on its card, timers and in the dose history.'}>
      <div class="med-look" style={{ '--mc': m.color, '--mcA': hexA(m.color, 0.2), '--mcG': hexA(m.color, 0.45) }}>
        <div class="ml-preview"><MedGlyph m={{ ...m, photo: null }} size={46} /></div>
        <div class="grow">
          <Segmented small options={[{ value: 'icon', label: 'Icon' }, { value: 'emoji', label: 'Emoji' }]} value={tab} onChange={setTab} />
        </div>
      </div>
      {tab === 'icon' ? (
        <div class="ml-grid">
          {MED_SHAPES.map((sh) => {
            const on = (m.icon && !m.icon.startsWith('e:') ? m.icon : !m.icon ? defaultShape(m) : null) === sh.id;
            return <button type="button" key={sh.id} class={`ml-opt ${on ? 'on' : ''}`} onClick={() => { haptic('light'); set({ icon: sh.id }); }}><MedGlyph m={{ color: m.color, icon: sh.id }} size={30} /><small>{sh.label}</small></button>;
          })}
        </div>
      ) : (
        <div class="ml-grid emoji">
          {MED_EMOJIS.map((e) => <button type="button" key={e} class={`ml-opt ${m.icon === `e:${e}` ? 'on' : ''}`} onClick={() => pickEmoji(e)}>{e}</button>)}
        </div>
      )}
      <div class="swatches med-hues">
        {MED_HUES.map((h) => <button type="button" key={h.c} aria-label={h.n} class={`swatch ${m.color?.toLowerCase() === h.c ? 'on' : ''}`} style={{ '--sw': h.c }} onClick={() => set({ color: h.c })}><span /></button>)}
        <label class={`swatch custom ${MED_HUES.some((h) => h.c === m.color?.toLowerCase()) ? '' : 'on'}`} style={{ '--sw': m.color }} aria-label="Any colour"><span>🎨</span><input type="color" value={/^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#8b5cf6'} onInput={(e) => set({ color: e.currentTarget.value })} /></label>
      </div>
    </Field>
  );
}

function MedEditor({ med, close }) {
  const kids = childList();
  const [m, setM] = useState(() => ({
    name: '', ingredient: '', dose: '', unit: 'ml', minGapH: 4, max24: 4, notes: '', photo: null, schedule: [], kind: 'prn', strength: '',
    color: MED_COLORS[getState().meds.length % MED_COLORS.length],
    ...med,
    form: med?.form || (isPill(med) ? 'pill' : 'liquid'),
    forChildren: med ? medChildren(med) : [],
    stock: { track: false, size: 100, remaining: 100, lowAt: 3, lowBy: 'doses', openedAt: null, expiryDays: 0, ...(med?.stock || {}) },
  }));
  const set = (p) => setM((x) => ({ ...x, ...p }));
  const setStock = (p) => setM((x) => ({ ...x, stock: { ...x.stock, ...p } }));
  const [newTime, setNewTime] = useState('08:00');
  // new medicines pick up the colour people know them by (purple Calpol, orange Nurofen) until a look is chosen
  const lookTouched = useRef(!!med);
  const setName = (name) => { const sug = !lookTouched.current && suggestMedLook(name); set(sug ? { name, color: sug.color, icon: m.form === 'pill' ? m.icon : sug.icon } : { name }); };
  const save = () => {
    if (!m.name.trim()) { toast('Give it a name', 'warn'); return; }
    const nm = m.name.trim();
    m.name = nm === nm.toLowerCase() ? nm.replace(/(^|\s)(\p{L})/gu, (x, sp, c) => sp + c.toUpperCase()) : nm.replace(/^\p{L}/u, (c) => c.toUpperCase());
    if (!(m.minGapH > 0)) { toast('Set the time between doses', 'warn'); return; }
    const item = { ...m, id: m.id || uid(), unit: m.form === 'pill' && !['tablet', 'capsule', 'chewable', 'sachet'].includes(m.unit) ? 'tablet' : m.unit, since: m.kind === 'required' ? m.since || Date.now() : null, minGapH: +m.minGapH, max24: +m.max24 || 0, stock: { ...m.stock, size: +m.stock.size || 0, remaining: Math.max(0, +m.stock.remaining || 0), lowAt: +m.stock.lowAt || 0, expiryDays: +m.stock.expiryDays || 0 } };
    if (item.stock.track && !item.stock.openedAt) item.stock.openedAt = Date.now();
    if (!item.stopped) delete item.stopped;
    delete item.forChild;
    if (item.form === 'pill') item.stock.expiryDays = 0;
    upsert('meds', item, null);
    scheduleMedTimes(item);
    checkStock(item);
    if (item.stopped && !med?.stopped) stopNote(item);
    else toast('Medicine saved');
    close();
  };
  const st = m.stock;
  const dosesInBottle = parseDose(m.dose) ? Math.floor((+st.remaining || 0) / parseDose(m.dose)) : null;
  const pill = m.form === 'pill';
  const pu = pill ? `${m.unit === 'tab' || !['tablet', 'capsule', 'chewable', 'sachet'].includes(m.unit) ? 'tablet' : m.unit}s` : m.unit;
  // Adding times to a required medicine: keep the minimum gap shorter than the gap between times.
  const addTime = (tm) => {
    if (!tm || (m.schedule || []).includes(tm)) return;
    const schedule = [...(m.schedule || []), tm].sort();
    const mins = schedule.map((x) => { const [h, mm] = x.split(':').map(Number); return h * 60 + mm; });
    let gap = 24 * 60;
    mins.forEach((v, i) => { gap = Math.min(gap, ((mins[(i + 1) % mins.length] - v + 1440) % 1440) || 1440); });
    const patch = { schedule };
    if (m.kind === 'required' && m.minGapH * 60 > gap - 30) patch.minGapH = Math.max(0.5, Math.floor((gap - 60) / 30) / 2);
    if (m.kind === 'required' && m.max24 && m.max24 < schedule.length) patch.max24 = schedule.length;
    set(patch);
  };
  const toggleKid = (id) => { const cur = m.forChildren || []; set({ forChildren: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }); };
  return (
    <div class="form">
      <PhotoPicker value={m.photo} onChange={(v) => set({ photo: v })} />
      <Field label="Name"><input class="input" value={m.name} onInput={(e) => setName(e.currentTarget.value)} placeholder="e.g. Infant Paracetamol" /></Field>
      <MedLook m={m} set={(p) => { lookTouched.current = true; set(p); }} />
      <Field label="Active ingredient" hint="Medicines with the same ingredient are checked together for double dosing."><input class="input" value={m.ingredient} onInput={(e) => set({ ingredient: e.currentTarget.value })} placeholder="e.g. paracetamol" /></Field>
      <Field label="How is it taken?">
        <div class="kind-pick">
          <button type="button" class={`big-choice ${!m.stopped && m.kind !== 'required' ? 'on' : ''}`} onClick={() => set({ kind: 'prn', stopped: null })}>
            <span class="bc-ico">🤲</span><b>When needed</b><small>e.g. paracetamol, ibuprofen. Gentle "can be given" notes.</small>
          </button>
          <button type="button" class={`big-choice req ${!m.stopped && m.kind === 'required' ? 'on' : ''}`} onClick={() => set({ kind: 'required', stopped: null, minGapH: med?.kind === 'required' ? m.minGapH : (m.schedule?.length ? m.minGapH : 24) })}>
            <span class="bc-ico">⏰</span><b>Required</b><small>e.g. omeprazole, antibiotics. Prominent alerts when due or missed.</small>
          </button>
          <button type="button" class={`big-choice done wide ${m.stopped ? 'on' : ''}`} onClick={() => set({ stopped: m.stopped || Date.now() })}>
            <span class="bc-ico">🙂</span><b>No longer needed</b><small>Course finished or they've grown out of it. Reminders and alerts stop, the history stays, and you can bring it back any time.</small>
          </button>
        </div>
      </Field>
      <Field label="Type">
        <Segmented options={[{ value: 'liquid', label: 'Liquid', icon: '🧴' }, { value: 'pill', label: 'Tablets', icon: '💊' }, { value: 'other', label: 'Other', icon: '🩹' }]} value={m.form}
          onChange={(v) => set({ form: v, unit: v === 'pill' ? 'tablet' : v === 'liquid' ? 'ml' : m.unit === 'tablet' ? 'sachet' : m.unit, dose: v === 'pill' && !(parseDose(m.dose) > 0 && parseDose(m.dose) <= 4) ? '1' : m.dose, ...(v === 'pill' && m.stock.size === 100 && m.stock.remaining === 100 ? { stock: { ...m.stock, size: 28, remaining: 28 } } : {}) })} />
      </Field>
      {pill ? (
        <>
          <div class="grid2">
            <Field label={`Usual dose (${pu})`}><Stepper value={parseDose(m.dose) || 0} step={0.5} decimals={1} min={0} max={20} onChange={(v) => set({ dose: String(v) })} /></Field>
            <Field label="Strength (optional)"><input class="input" value={m.strength || ''} onInput={(e) => set({ strength: e.currentTarget.value })} placeholder="e.g. 10 mg each" /></Field>
          </div>
          <Field label="Kind"><Chips options={['tablet', 'capsule', 'chewable', 'sachet']} value={m.unit} onChange={(v) => v && set({ unit: v })} /></Field>
        </>
      ) : (
        <div class="grid2">
          <Field label="Usual dose"><input class="input" inputMode="decimal" value={m.dose} onInput={(e) => set({ dose: e.currentTarget.value })} placeholder="from label" /></Field>
          <Field label="Unit"><Chips options={m.form === 'other' ? ['sachet', 'drops', 'puff', 'patch', 'mg', 'ml'] : ['ml', 'mg', 'drops']} value={m.unit} onChange={(v) => v && set({ unit: v })} /></Field>
        </div>
      )}

      <Card class="sub-card">
        <SectionTitle>{m.kind === 'required' && !m.schedule?.length ? 'Give every' : 'Time between doses'} <span class="pill">{fmtDur(m.minGapH * HOUR)}</span></SectionTitle>
        <GapPicker hours={m.minGapH} onChange={(v) => set({ minGapH: Math.max(0.25, +v.toFixed(2)) })} />
        <Field label="Max doses in 24 hours" hint="0 = no daily limit"><Stepper value={m.max24} step={1} min={0} max={24} onChange={(v) => set({ max24: v })} /></Field>
        <Field label={m.kind === 'required' ? 'Scheduled times (recommended)' : 'Scheduled times (optional)'} hint={m.kind === 'required' ? 'Set the times it should be given (e.g. 08:00 before breakfast). Missed times show a prominent alert.' : 'You\'ll get a daily reminder at each time.'}>
          <div class="chips">
            {(m.schedule || []).map((tm) => <span key={tm} class="chip on removable">⏰ {tm}<button type="button" onClick={() => set({ schedule: m.schedule.filter((x) => x !== tm) })}>×</button></span>)}
          </div>
          <div class="row gap">
            <input class="input" type="time" value={newTime} onInput={(e) => setNewTime(e.currentTarget.value)} />
            <button type="button" class="mini-btn" onClick={() => addTime(newTime)}>Add time</button>
          </div>
        </Field>
      </Card>

      <Card class="sub-card">
        <Toggle label={pill ? 'Track how many I have' : 'Track the bottle'} sub={pill ? 'Counts down with every dose and reminds you before you run out' : 'Counts down with every dose and reminds you before it runs out'} value={st.track} onChange={(v) => setStock({ track: v })} />
        {st.track && (
          <div class="form pop-in">
            <div class="grid2">
              <Field label={pill ? `${pu[0].toUpperCase()}${pu.slice(1)} in a pack` : `Bottle size (${m.unit})`}><Stepper value={st.size} step={m.unit === 'ml' ? 5 : 1} min={0} max={5000} onChange={(v) => setStock({ size: v })} /></Field>
              <Field label={pill ? `${pu[0].toUpperCase()}${pu.slice(1)} I have now` : `Left now (${m.unit})`}><Stepper value={st.remaining} step={m.unit === 'ml' ? 2.5 : pill ? 0.5 : 1} decimals={1} min={0} max={5000} onChange={(v) => setStock({ remaining: v })} /></Field>
            </div>
            {dosesInBottle != null && <div class="hint-pill">That's <b>{dosesInBottle}</b> dose{dosesInBottle === 1 ? '' : 's'} of {fmtDoseAmt({ ...m, form: m.form }, m.dose)}{pill && m.kind === 'required' && m.schedule?.length ? ` · about ${Math.floor(dosesInBottle / m.schedule.length)} days` : ''}</div>}
            <Field label="Remind me when it's running low">
              <Segmented small options={[{ value: 'doses', label: 'Doses left' }, { value: 'days', label: 'Days left' }]} value={st.lowBy} onChange={(v) => setStock({ lowBy: v })} />
              <Stepper value={st.lowAt} step={1} min={0} max={60} unit={st.lowBy === 'days' ? 'days' : 'doses'} onChange={(v) => setStock({ lowAt: v })} />
              <span class="field-hint">{st.lowBy === 'days' ? 'Uses how often you\'ve actually been giving it this week.' : 'Doses left is worked out from the usual dose.'}</span>
            </Field>
            {!pill && (
              <Field label="Use within (days after opening)" hint="Some liquids (e.g. antibiotics) expire once opened. 0 = not tracked.">
                <Stepper value={st.expiryDays} step={1} min={0} max={365} unit="days" onChange={(v) => setStock({ expiryDays: v })} />
              </Field>
            )}
          </div>
        )}
      </Card>

      {kids.length > 1 && (
        <Field label="Who is it for?" hint="Pick one or more children. The stock is shared, but double-dose checks are worked out for each child separately.">
          <div class="chips">
            <button type="button" class={`chip ${!(m.forChildren || []).length ? 'on' : ''}`} onClick={() => set({ forChildren: [] })}>👨‍👩‍👧 Everyone</button>
            {kids.map((k) => <button type="button" key={k.id} class={`chip ${(m.forChildren || []).includes(k.id) ? 'on' : ''}`} onClick={() => toggleKid(k.id)}>{k.emoji || '👶'} {k.name || 'Baby'}</button>)}
          </div>
        </Field>
      )}
      <Field label="Notes"><textarea class="input" rows="2" value={m.notes} onInput={(e) => set({ notes: e.currentTarget.value })} /></Field>
      <div class="row gap sticky-actions">
        {med && <Btn kind="ghost" onClick={() => confirmDelete(`Delete ${med.name}? Past doses keep its name in the history, and you can restore it from Settings.`, () => { deleteMed(med); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function restock(med) {
  // Pills: a new pack adds to what's left. Liquids: a new bottle replaces the old one.
  const remaining = isPill(med) ? (+med.stock.remaining || 0) + (+med.stock.size || 0) : +med.stock.size || 0;
  const stock = { ...med.stock, remaining, openedAt: Date.now() };
  setState((st) => ({ meds: st.meds.map((m) => (m.id === med.id ? { ...m, stock } : m)) }));
  haptic('success'); toast(isPill(med) ? `Pack added – ${remaining} ${unitPlural(med)} now ✨` : `New ${med.name} bottle opened ✨`);
  checkStock({ ...med, stock });
}

function nextScheduled(med, now) {
  if (!med.schedule?.length) return null;
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  const times = med.schedule.map((hm) => { const [h, mm] = hm.split(':').map(Number); return d.getTime() + h * HOUR + mm * MIN; });
  return times.find((x) => x > now) ?? times[0] + DAY;
}

export function MedCard({ med, compact, delay = 0 }) {
  const s = useStore();
  const now = useNow(15e3);
  const st = medStatus(med, s.meds, s.doses, now);
  const info = stockInfo(med, allDoses(s), now);
  const nextSched = nextScheduled(med, now);
  const req = requiredStatus(med, s.doses, Math.max(now, Date.now()));
  const kids = childList(s);
  const others = kids.filter((k) => k.id !== s.baby.id && medsForChild(s, k.id).some((m) => m.id === med.id));
  const reqTxt = req && (req.state === 'overdue' ? `Overdue – was due ${req.dueAt ? fmtTime(req.dueAt) : ''} (${ago(req.dueAt)})` : req.state === 'due' ? `Due now (${fmtTime(req.dueAt)})` : req.state === 'start' ? 'No doses logged yet – log the last one given to start the timer' : req.dueAt ? `Next required dose ${fmtTime(req.dueAt)} (${until(req.dueAt)})` : null);
  return (
    <Card class={`med-card ${st.safeNow ? '' : 'locked'} ${info?.low ? 'low' : ''} ${req ? `required req-${req.state}` : ''}`} delay={delay}>
      <div class="med-top" onClick={() => !compact && openMedEditor(med)}>
        <Ring progress={st.last ? st.progress : 1} size={58} color={med.color}>
          {med.photo ? <img class="ring-photo" src={med.photo} alt="" /> : <span class="ring-txt">{st.safeNow ? '✓' : fmtDur(st.nextAllowed - now, { short: true })}</span>}
        </Ring>
        <div class="grow">
          <div class="med-name"><span class="med-name-ico"><MedGlyph m={med} photo={false} size={20} /></span>{med.name}<span class={`tag ${req ? 'req' : ''}`}>{req ? 'required' : 'when needed'}</span></div>
          {req ? (
            <div class={`med-state ${req.state === 'overdue' || req.state === 'due' ? 'due' : 'ok'}`}>{reqTxt}</div>
          ) : (
            <div class={`med-state ${st.safeNow ? 'ok' : 'wait'}`}>
              {st.safeNow ? (st.last ? 'Can be given if needed' : 'No doses logged') : st.limitHit ? `24h limit reached · next at ${fmtTime(st.nextAllowed)}` : `Next dose allowed from ${fmtTime(st.nextAllowed)} (${until(st.nextAllowed)})`}
            </div>
          )}
          <div class="muted small">
            {st.last ? `Last: ${fmtTime(st.last.t)} (${ago(st.last.t)})` : 'Never given'}
            {med.max24 ? ` · ${st.in24}/${med.max24} in 24h` : ''} · every {fmtDur(med.minGapH * HOUR)}
          </div>
          {nextSched && !req && <div class="muted small">⏰ Scheduled next {fmtTime(nextSched)}</div>}
          {others.length > 0 && <div class="muted small shared-line">👨‍👩‍👧 Shared with {others.map((k) => { const l = childDoses(s, k.id).filter((d) => d.medId === med.id).sort((a, b) => b.t - a.t)[0]; return `${k.name || 'baby'}${l ? ` (last ${ago(l.t)})` : ''}`; }).join(', ')}</div>}
        </div>
      </div>
      {med.max24 > 0 && <div class="dose-dots">{Array.from({ length: med.max24 }, (_, i) => <span key={i} class={i < st.in24 ? 'on' : ''} style={{ '--c': med.color }} />)}</div>}
      <StockGauge med={med} info={info} />
      <div class="row gap">
        <Btn kind={st.safeNow ? 'primary' : 'secondary'} class="grow" onClick={() => openDose(med.id)}><Icon name="pill" size={18} /> Give dose</Btn>
        {info && (info.low || info.expired) && <Btn kind="ghost" onClick={() => restock(med)}>✨ New {packWord(med)}</Btn>}
      </div>
    </Card>
  );
}

function stopNote(med) {
  // quiet any pending "due" / "can be given again" reminders for every child
  childList().forEach((k) => { cancelReminder(`med-${k.id}-${med.id}`); cancelReminder(`med-${k.id}-${med.id}-late`); });
  haptic('success');
  toast(`${med.name}: no longer needed 🙂`, 'ok', { label: 'Undo', run: () => setNeeded(med.id, false) });
}

/** "No longer needed" on/off. Off brings back its reminders and Quick log button. */
export function setNeeded(id, stopped) {
  let med;
  setState((st) => ({ meds: st.meds.map((m) => { if (m.id !== id) return m; med = { ...m, stopped: stopped ? Date.now() : null }; if (!stopped) delete med.stopped; return med; }) }));
  if (!med) return;
  scheduleMedTimes(med);
  checkStock(med);
  if (stopped) stopNote(med);
  else { haptic('light'); toast(`${med.name} is back in use 💊`); }
}

function StoppedMeds() {
  const s = useStore();
  const list = stoppedMedsForChild(s);
  const [open, setOpen] = useState(false);
  if (!list.length) return null;
  return (
    <Card class="stopped-card" delay={90}>
      <button type="button" class="stopped-head" onClick={() => { haptic('light'); setOpen(!open); }}>
        <span>🙂</span><b class="grow">No longer needed</b><span class="muted small">{list.length}</span><span class={`chev ${open ? 'open' : ''}`}>›</span>
      </button>
      {open && list.map((m) => {
        const last = s.doses.find((d) => d.medId === m.id);
        return (
          <div key={m.id} class="list-row stopped-row pop-in">
            <span class="row-ico med-ico" style={{ '--mcA': hexA(m.color, 0.16) }}><MedGlyph m={m} size={28} /></span>
            <button type="button" class="row-main" onClick={() => openMedEditor(m)}>
              <span class="row-title">{m.name}</span>
              <span class="row-sub">Stopped {fmtDay(m.stopped)}{last ? ` · last dose ${fmtDateTime(last.t)}` : ''}</span>
            </button>
            <button type="button" class="mini-btn" onClick={() => setNeeded(m.id, false)}>Needed again</button>
          </div>
        );
      })}
    </Card>
  );
}

export function LowStockBanner() {
  const s = useStore();
  const lows = s.meds.filter((m) => !m.deleted && !m.stopped).map((m) => ({ m, i: stockInfo(m, allDoses(s)) })).filter((x) => x.i && (x.i.low || x.i.expired));
  if (!lows.length) return null;
  return (
    <div class="low-banner pop-in">
      {lows.map(({ m, i }) => (
        <div key={m.id} class="low-row">
          {m.photo ? <img src={m.photo} alt="" class="low-thumb" /> : <MedGlyph m={m} size={26} />}
          <span class="grow"><b>{m.name}</b> {i.expired ? 'is past its use-by' : i.empty ? 'has run out' : `running low · ${i.dosesLeft ?? '?'} dose${i.dosesLeft === 1 ? '' : 's'} left`}</span>
          <button type="button" class="mini-btn" onClick={() => restock(m)}>{isPill(m) ? '+ Pack' : 'Restocked'}</button>
        </div>
      ))}
    </div>
  );
}

export function Meds() {
  const s = useStore();
  const meds = medsForChild(s);
  const doses = s.doses;
  const orphans = doses.filter((d) => !s.meds.some((m) => m.id === d.medId));
  return (
    <>
    <p class="muted small shield-line"><Icon name="shield" size={15} /> Double-dose protection is on for {s.baby.name || 'baby'}</p>
    <Board id="health-meds" title="Medicine">
      <LowStockBanner key="low-stock-banner" />
      {meds.map((m, i) => <MedCard key={m.id} med={m} delay={i * 60} />)}
      <Btn key="btn" kind="ghost" class="full" onClick={() => openMedEditor()}><Icon name="plus" size={18} /> Add medicine</Btn>
      <StoppedMeds key="stopped-meds" />
      {doses.length > 0 && (
        <Card class="list-card" delay={120}>
          <SectionTitle>Dose history</SectionTitle>
          {orphans.length > 0 && (
            <button type="button" class="fix-banner" onClick={() => openFixDoses(null)}>
              <span>🩹</span>
              <span class="row-main"><b>{orphans.length} dose{orphans.length === 1 ? '' : 's'} from a deleted medicine</b><span class="row-sub">Tap to say which medicine they were</span></span>
              <Icon name="chevron" size={18} />
            </button>
          )}
          {doses.slice(0, 40).map((d, i, arr) => {
            const m = s.meds.find((x) => x.id === d.medId);
            const day = fmtDay(d.t), newDay = i === 0 || fmtDay(arr[i - 1].t) !== day;
            const c = m?.color || '#94a3b8';
            return (
              <Fragment key={d.id}>
              {newDay && <div class="dose-day">{day}</div>}
              <button type="button" class="list-row dose-row pop-in" style={{ '--d': `${Math.min(i, 10) * 30}ms`, '--mc': c, '--mcA': hexA(c, 0.16), '--mcG': hexA(c, 0.32) }} onClick={() => (m ? openDose(d.medId, d) : openFixDoses(d))}>
                <span class="row-ico med-ico">{m ? <MedGlyph m={m} photo={!m.icon} size={28} /> : '💊'}</span>
                <span class="row-main">
                  <span class="row-title">{m?.name || d.medName || 'Deleted medicine'}{(!m || m.deleted) && <span class="tag">deleted</span>}{m?.stopped && !m.deleted && <span class="tag">not needed now</span>}{d.overridden && <span class="tag danger">override</span>}{d.bottle === 'new' && <span class="tag">new bottle</span>}{d.bottle === 'last' && <span class="tag">last dose</span>}</span>
                  <span class="row-sub">{d.dose ? (m ? fmtDoseAmt(m, d.dose) : `${d.dose} ${d.unit || ''}`) : 'dose not recorded'}{d.note ? ` · ${d.note}` : ''}</span>
                </span>
                <span class="row-time">{fmtTime(d.t)}</span>
              </button>
              </Fragment>
            );
          })}
        </Card>
      )}
    </Board>
    </>
  );
}

// ---------------- deleting, restoring and fixing medicines ----------------

/** Deleting keeps the medicine (hidden) so its history keeps its name, and offers Undo. */
export function deleteMed(med) {
  setState((st) => ({ meds: st.meds.map((m) => (m.id === med.id ? { ...m, deleted: true, deletedAt: Date.now() } : m)) }));
  scheduleMedTimes({ ...med, schedule: [] });
  haptic('light');
  toast(`${med.name} deleted`, 'ok', { label: 'Undo', run: () => restoreMed(med.id) });
}

export function restoreMed(id) {
  let med;
  setState((st) => ({ meds: st.meds.map((m) => { if (m.id !== id) return m; const { deleted, deletedAt, ...rest } = m; med = rest; return rest; }) }));
  if (med) { scheduleMedTimes(med); toast(`${med.name} restored 💊`); }
}

export function openFixDoses(dose) {
  openSheet(({ close }) => <FixDoses dose={dose} close={close} />, { title: 'Which medicine was this?' });
}

function FixDoses({ dose, close }) {
  const s = useStore();
  const live = s.meds.filter((m) => !m.deleted);
  const known = new Set(s.meds.map((m) => m.id));
  const allOrphans = s.doses.filter((d) => !known.has(d.medId));
  const group = dose ? allOrphans.filter((d) => d.medId === dose.medId) : [];
  const scopes = [
    dose && { value: 'one', label: 'Just this dose', list: [dose] },
    dose && group.length > 1 && { value: 'group', label: `All ${group.length} like it`, list: group },
    allOrphans.length > (dose ? group.length : 0) && { value: 'all', label: `All ${allOrphans.length} deleted`, list: allOrphans },
  ].filter(Boolean);
  const [scope, setScope] = useState(scopes.length > 1 && dose ? scopes[1].value : scopes[0]?.value);
  const [target, setTarget] = useState(live[0]?.id || '__new');
  const [newName, setNewName] = useState(dose?.medName || '');
  const [amtMode, setAmtMode] = useState('keep');
  const tMed = live.find((m) => m.id === target);
  const [amount, setAmount] = useState(tMed?.dose || '');
  const list = scopes.find((x) => x.value === scope)?.list || [];
  if (!scopes.length) return <p class="muted">Nothing to fix – every dose has its medicine. ✨</p>;

  const save = () => {
    let med = tMed;
    const patchMeds = [];
    if (target === '__new') {
      if (!newName.trim()) { toast('Give the medicine a name', 'warn'); return; }
      const name = newName.trim().replace(/\b\w/g, (c) => c.toUpperCase());
      // bringing back the one medicine these doses came from: reuse its id so everything relinks
      const ids = new Set(list.map((d) => d.medId));
      med = { id: ids.size === 1 ? [...ids][0] : uid(), name, ingredient: name.toLowerCase(), dose: amtMode === 'set' ? String(amount) : '', unit: list[0]?.unit || 'ml', form: 'liquid',
        minGapH: 4, max24: 4, kind: 'prn', schedule: [], notes: 'Recreated from dose history – check the dosing rules.', photo: null, forChildren: [s.baby.id],
        color: ['#7dd3fc', '#f9a8d4', '#fcd34d', '#86efac', '#c4b5fd'][s.meds.length % 5], stock: { track: false, size: 100, remaining: 100, lowAt: 3, lowBy: 'doses', openedAt: null, expiryDays: 0 } };
      patchMeds.push(med);
    }
    const ids = new Set(list.map((d) => d.id));
    setState((st) => ({
      meds: [...st.meds, ...patchMeds],
      doses: st.doses.map((d) => (ids.has(d.id) ? { ...d, medId: med.id, medName: med.name, unit: med.unit, ...(amtMode === 'set' ? { dose: String(amount) } : {}) } : d)),
    }));
    haptic('success');
    toast(`${list.length} dose${list.length === 1 ? '' : 's'} now ${med.name} ✨`);
    close();
  };

  return (
    <div class="form">
      {dose && <p class="muted small">Logged {fmtDateTime(dose.t)}{dose.dose ? ` · ${dose.dose} ${dose.unit || ''}` : ''}. The time and date stay as they are.</p>}
      {scopes.length > 1 && <Field label="Change"><Segmented small options={scopes.map(({ value, label }) => ({ value, label }))} value={scope} onChange={setScope} /></Field>}
      <Field label="It was">
        <Chips options={[...live.map((m) => ({ value: m.id, label: m.name })), { value: '__new', label: '＋ Bring it back as a medicine' }]} value={target}
          onChange={(v) => { if (!v) return; setTarget(v); const m = live.find((x) => x.id === v); if (m) setAmount(m.dose || amount); }} />
      </Field>
      {target === '__new' && <Field label="Name" hint="It's recreated with standard rules – check them in the medicine afterwards."><input class="input" value={newName} onInput={(e) => setNewName(e.currentTarget.value)} placeholder="e.g. Omeprazole" /></Field>}
      <Field label="Dose">
        <Segmented small options={[{ value: 'keep', label: 'Keep as logged' }, { value: 'set', label: 'Set the dose' }]} value={amtMode} onChange={setAmtMode} />
      </Field>
      {amtMode === 'set' && <Field label={`Amount${tMed ? ` (${unitPlural(tMed, 2)})` : ''}`}><input class="input" inputMode="decimal" value={amount} onInput={(e) => setAmount(e.currentTarget.value)} placeholder="e.g. 2.5" /></Field>}
      <Btn class="full" onClick={save}>Update {list.length} dose{list.length === 1 ? '' : 's'}</Btn>
    </div>
  );
}
