import { useState, useRef, useEffect } from 'preact/hooks';
import { useStore, upsert, remove, getState, setState, uid, allDoses, childList } from '../lib/store.js';
import { medStatus, doseWarnings, stockInfo, parseDose } from '../lib/stats.js';
import { fmtTime, fmtDur, fmtDateTime, fmtDay, toLocalInput, fromLocalInput, until, ago, DAY, HOUR, MIN } from '../lib/format.js';
import { haptic, scheduleReminder, notifyNow, scheduleDaily, cancelReminder, resizeImage } from '../lib/native.js';
import { Card, SectionTitle, Empty, Btn, Field, Chips, Ring, Stepper, Segmented, Toggle, useNow, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';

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
export const medsForChild = (s) => s.meds.filter((m) => !m.forChild || m.forChild === s.baby.id || !childList(s).some((c) => c.id === m.forChild));

function childName(id) {
  return childList().find((c) => c.id === id)?.name || 'baby';
}

// ---- stock notifications: called after any dose / restock ----
export function checkStock(med) {
  const s = getState();
  const m = s.meds.find((x) => x.id === med.id) || med;
  const info = stockInfo(m, allDoses(s));
  if (!info || !s.settings.stockReminders) return info;
  cancelReminder(`low-${m.id}`);
  if (info.empty) {
    notifyNow(`empty-${m.id}`, `${m.name} has run out`, 'Time to pick up a new bottle.');
  } else if (info.low) {
    const left = info.dosesLeft != null ? `${info.dosesLeft} dose${info.dosesLeft === 1 ? '' : 's'} left` : 'running low';
    notifyNow(`low-now-${m.id}`, `${m.name} is running low`, `${left}${info.daysLeft != null ? ` (about ${info.daysLeft < 1 ? 'less than a day' : `${Math.round(info.daysLeft)} days`} at the current rate)` : ''}. Pick up a new bottle soon.`);
  } else if (info.lowEta) {
    // Not low yet – schedule a heads-up for when it's predicted to become low.
    scheduleReminder(`low-${m.id}`, info.lowEta, `${m.name} running low soon`, `At the current rate you'll be down to ${m.stock.lowAt} ${m.stock.lowBy === 'days' ? "days'" : ''} worth. Time to restock.`);
  }
  return info;
}

export function scheduleMedTimes(med) {
  const s = getState();
  for (let i = 0; i < 8; i++) cancelReminder(`sched-${med.id}-${i}`);
  if (!s.settings.medReminders) return;
  (med.schedule || []).forEach((hhmm, i) => scheduleDaily(`sched-${med.id}-${i}`, hhmm,
    `${med.name} due 💊`, `Scheduled dose${med.forChild ? ` for ${childName(med.forChild)}` : ''} at ${hhmm}. Check it hasn't already been given.`));
}

function HoldButton({ label, onDone }) {
  const [p, setP] = useState(0);
  const raf = useRef(); const start = useRef();
  const tick = () => {
    const v = Math.min(1, (Date.now() - start.current) / 1400);
    setP(v);
    if (v >= 1) { haptic('heavy'); onDone(); return; }
    raf.current = requestAnimationFrame(tick);
  };
  const down = () => { start.current = Date.now(); haptic('warning'); raf.current = requestAnimationFrame(tick); };
  const up = () => { cancelAnimationFrame(raf.current); setP(0); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (
    <button type="button" class="btn btn-danger hold-btn grow" onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}>
      <span class="hold-fill" style={{ transform: `scaleX(${p})` }} />
      <span class="hold-label">{label}</span>
    </button>
  );
}

function StockGauge({ med, info, compact }) {
  if (!info) return null;
  const u = med.unit;
  const cls = info.empty || info.expired ? 'bad' : info.low || info.expiringSoon ? 'warn' : 'ok';
  return (
    <div class={`stock ${cls}`}>
      <div class="stock-bar"><span style={{ width: `${(info.pct ?? (info.empty ? 0 : 1)) * 100}%` }} /></div>
      <div class="stock-txt">
        <span>🧴 {info.empty ? 'Empty' : `${+info.remaining.toFixed(1)}${info.size ? ` / ${info.size}` : ''} ${u}`}</span>
        {info.dosesLeft != null && !info.empty && <span>· {info.dosesLeft} dose{info.dosesLeft === 1 ? '' : 's'} left</span>}
        {!compact && info.daysLeft != null && !info.empty && <span>· ~{info.daysLeft < 1 ? '<1' : Math.round(info.daysLeft)} day{Math.round(info.daysLeft) === 1 ? '' : 's'}</span>}
      </div>
      {info.expired && <div class="stock-note">⚠️ Past its use-by after opening ({fmtDay(info.expiresAt)}) – start a new bottle</div>}
      {!info.expired && info.expiringSoon && <div class="stock-note">Opened bottle expires {fmtDay(info.expiresAt)}</div>}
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
  useEffect(() => { if (!initial && med) { setDose(med.dose || ''); setBottle('same'); } }, [mid]);
  if (!meds.length) return <Empty icon="💊" text="Add a medicine first." action={<Btn onClick={() => { close(); openMedEditor(); }}>Add medicine</Btn>} />;
  if (!med) return null;
  const warnings = doseWarnings(med, s.meds, doses, t, initial?.id);
  const danger = warnings.some((w) => w.level === 'danger');
  const tracking = med.stock?.track;
  const amt = parseDose(dose) || 0;
  const info = stockInfo(med, allDoses(s));
  // preview of what the bottle will look like after this dose
  let after = null;
  if (tracking && !initial) {
    if (bottle === 'new') after = Math.max(0, (+med.stock.size || 0) - amt);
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
    upsert('doses', { id: initial?.id, medId: mid, t, dose, unit: med.unit, note, overridden, bottle: initial ? initial.bottle : bottle, stockUsed, prevStock: initial ? initial.prevStock : prevStock }, 't');
    haptic(overridden ? 'warning' : 'success');
    toast(overridden ? 'Dose logged (warning overridden)' : bottle === 'last' ? 'Dose logged · bottle finished 🧴' : 'Dose logged 💊', overridden ? 'warn' : 'ok');
    const st = medStatus(med, getState().meds, getState().doses);
    if (getState().settings.medReminders && st.nextAllowed) {
      scheduleReminder(`med-${getState().baby.id}-${med.id}`, st.nextAllowed, `${med.name}: window open for ${getState().baby.name || 'baby'}`, `It's been ${fmtDur(med.minGapH * HOUR)} since the last dose. The next one can be given if needed.`);
    }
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
        <Chips options={meds.map((m) => ({ value: m.id, label: m.name }))} value={mid} onChange={(v) => v && setMid(v)} />
      </Field>
      <div class="med-summary">
        {med.photo && <button type="button" class="med-thumb" onClick={() => openPhoto(med.photo, med.name)}><img src={med.photo} alt="" /></button>}
        <div class="med-rules">
          <span><Icon name="clock" size={16} /> min {fmtDur(med.minGapH * HOUR)} apart</span>
          {med.max24 ? <span>max {med.max24} / 24h</span> : null}
          {med.ingredient && <span>contains {med.ingredient}</span>}
          {med.photo && <span class="muted">tap the photo to check it's the right bottle</span>}
        </div>
      </div>
      <Field label="Time given">
        <div class="row gap">
          <input class="input" type="datetime-local" value={toLocalInput(t)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) setT(v); }} />
          <button type="button" class="mini-btn" onClick={() => setT(Date.now())}>Now</button>
        </div>
      </Field>
      <Field label={`Dose${med.unit ? ` (${med.unit})` : ''}`} hint={!med.dose ? 'Tip: save the usual dose in the medicine settings so it fills in automatically.' : null}>
        <input class="input" inputMode="decimal" placeholder="e.g. 2.5" value={dose} onInput={(e) => setDose(e.currentTarget.value)} />
      </Field>
      {tracking && !initial && (
        <Field label="Bottle">
          <Segmented options={[{ value: 'same', label: 'Same bottle' }, { value: 'new', label: 'New bottle', icon: '✨' }, { value: 'last', label: 'Last dose', icon: '🏁' }]} value={bottle} onChange={setBottle} />
          <StockGauge med={med} info={info} compact />
          <div class={`after-pill ${after === 0 ? 'warn' : ''}`}>
            {bottle === 'new' ? `Opens a fresh ${med.stock.size || ''} ${med.unit} bottle · ` : ''}
            {bottle === 'last' ? 'Marks the bottle as finished – you\'ll get a reminder to buy more' : `Leaves ${+after.toFixed(1)} ${med.unit} in the bottle`}
          </div>
          {notEnough && <div class="alert info pop-in"><Icon name="alert" size={20} /><div><b>Not enough left?</b><p>This dose is more than what's recorded in the bottle. Choose <b>New bottle</b> if you opened one, or <b>Last dose</b> if this finished it.</p></div></div>}
        </Field>
      )}
      <Field label="Notes"><input class="input" value={note} onInput={(e) => setNote(e.currentTarget.value)} placeholder="Given by…, reason…" /></Field>

      {warnings.map((w, i) => (
        <div key={i + w.title} class={`alert ${w.level} ${w.level === 'danger' ? 'shake' : 'pop-in'}`}>
          <Icon name="alert" size={22} />
          <div><b>{w.title}</b><p>{w.text}</p></div>
        </div>
      ))}

      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={del}><Icon name="trash" size={18} /></Btn>}
        {danger ? <HoldButton label="Hold to log anyway" onDone={() => save(true)} /> : <Btn class="grow" onClick={() => save(false)}>Log dose</Btn>}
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

function MedEditor({ med, close }) {
  const kids = childList();
  const [m, setM] = useState(() => ({
    name: '', ingredient: '', dose: '', unit: 'ml', minGapH: 4, max24: 4, notes: '', photo: null, schedule: [], forChild: null,
    color: MED_COLORS[getState().meds.length % MED_COLORS.length],
    ...med,
    stock: { track: false, size: 100, remaining: 100, lowAt: 3, lowBy: 'doses', openedAt: null, expiryDays: 0, ...(med?.stock || {}) },
  }));
  const set = (p) => setM((x) => ({ ...x, ...p }));
  const setStock = (p) => setM((x) => ({ ...x, stock: { ...x.stock, ...p } }));
  const [newTime, setNewTime] = useState('08:00');
  const save = () => {
    if (!m.name.trim()) { toast('Give it a name', 'warn'); return; }
    if (!(m.minGapH > 0)) { toast('Set the time between doses', 'warn'); return; }
    const item = { ...m, id: m.id || uid(), minGapH: +m.minGapH, max24: +m.max24 || 0, stock: { ...m.stock, size: +m.stock.size || 0, remaining: Math.max(0, +m.stock.remaining || 0), lowAt: +m.stock.lowAt || 0, expiryDays: +m.stock.expiryDays || 0 } };
    if (item.stock.track && !item.stock.openedAt) item.stock.openedAt = Date.now();
    upsert('meds', item, null);
    scheduleMedTimes(item);
    checkStock(item);
    toast('Medicine saved'); close();
  };
  const st = m.stock;
  const dosesInBottle = parseDose(m.dose) ? Math.floor((+st.remaining || 0) / parseDose(m.dose)) : null;
  return (
    <div class="form">
      <PhotoPicker value={m.photo} onChange={(v) => set({ photo: v })} />
      <Field label="Name"><input class="input" value={m.name} onInput={(e) => set({ name: e.currentTarget.value })} placeholder="e.g. Infant paracetamol" /></Field>
      <Field label="Active ingredient" hint="Medicines with the same ingredient are checked together for double dosing."><input class="input" value={m.ingredient} onInput={(e) => set({ ingredient: e.currentTarget.value })} placeholder="e.g. paracetamol" /></Field>
      <div class="grid2">
        <Field label="Usual dose"><input class="input" inputMode="decimal" value={m.dose} onInput={(e) => set({ dose: e.currentTarget.value })} placeholder="from label" /></Field>
        <Field label="Unit"><Chips options={['ml', 'mg', 'drops', 'tab', 'sachet']} value={m.unit} onChange={(v) => v && set({ unit: v })} /></Field>
      </div>

      <Card class="sub-card">
        <SectionTitle>Time between doses <span class="pill">{fmtDur(m.minGapH * HOUR)}</span></SectionTitle>
        <GapPicker hours={m.minGapH} onChange={(v) => set({ minGapH: Math.max(0.25, +v.toFixed(2)) })} />
        <Field label="Max doses in 24 hours" hint="0 = no daily limit"><Stepper value={m.max24} step={1} min={0} max={24} onChange={(v) => set({ max24: v })} /></Field>
        <Field label="Scheduled times (optional)" hint="For prescriptions like antibiotics – you'll get a daily reminder at each time.">
          <div class="chips">
            {(m.schedule || []).map((tm) => <span key={tm} class="chip on removable">⏰ {tm}<button type="button" onClick={() => set({ schedule: m.schedule.filter((x) => x !== tm) })}>×</button></span>)}
          </div>
          <div class="row gap">
            <input class="input" type="time" value={newTime} onInput={(e) => setNewTime(e.currentTarget.value)} />
            <button type="button" class="mini-btn" onClick={() => { if (newTime && !(m.schedule || []).includes(newTime)) set({ schedule: [...(m.schedule || []), newTime].sort() }); }}>Add time</button>
          </div>
        </Field>
      </Card>

      <Card class="sub-card">
        <Toggle label="Track the bottle" sub="Counts down with every dose and reminds you before it runs out" value={st.track} onChange={(v) => setStock({ track: v })} />
        {st.track && (
          <div class="form pop-in">
            <div class="grid2">
              <Field label={`Bottle size (${m.unit})`}><Stepper value={st.size} step={m.unit === 'ml' ? 5 : 1} min={0} max={5000} onChange={(v) => setStock({ size: v })} /></Field>
              <Field label={`Left now (${m.unit})`}><Stepper value={st.remaining} step={m.unit === 'ml' ? 2.5 : 1} decimals={1} min={0} max={5000} onChange={(v) => setStock({ remaining: v })} /></Field>
            </div>
            {dosesInBottle != null && <div class="hint-pill">That's about <b>{dosesInBottle}</b> dose{dosesInBottle === 1 ? '' : 's'} of {m.dose} {m.unit}</div>}
            <Field label="Remind me when it's running low">
              <Segmented small options={[{ value: 'doses', label: 'Doses left' }, { value: 'days', label: 'Days left' }]} value={st.lowBy} onChange={(v) => setStock({ lowBy: v })} />
              <Stepper value={st.lowAt} step={1} min={0} max={60} unit={st.lowBy === 'days' ? 'days' : 'doses'} onChange={(v) => setStock({ lowAt: v })} />
              <span class="field-hint">{st.lowBy === 'days' ? 'Uses how often you\'ve actually been giving it this week.' : 'Doses left is worked out from the usual dose.'}</span>
            </Field>
            <Field label="Use within (days after opening)" hint="Some liquids (e.g. antibiotics) expire once opened. 0 = not tracked.">
              <Stepper value={st.expiryDays} step={1} min={0} max={365} unit="days" onChange={(v) => setStock({ expiryDays: v })} />
            </Field>
          </div>
        )}
      </Card>

      {kids.length > 1 && (
        <Field label="Who is it for?">
          <Chips options={[{ value: '__all', label: 'Everyone' }, ...kids.map((k) => ({ value: k.id, label: `${k.emoji || '👶'} ${k.name || 'Baby'}` }))]} value={m.forChild || '__all'} onChange={(v) => set({ forChild: !v || v === '__all' ? null : v })} />
        </Field>
      )}
      <Field label="Colour"><div class="swatches">{MED_COLORS.map((c) => <button type="button" key={c} class={`swatch ${m.color === c ? 'on' : ''}`} style={{ '--sw': c }} onClick={() => set({ color: c })}><span /></button>)}</div></Field>
      <Field label="Notes"><textarea class="input" rows="2" value={m.notes} onInput={(e) => set({ notes: e.currentTarget.value })} /></Field>
      <div class="row gap sticky-actions">
        {med && <Btn kind="ghost" onClick={() => confirmDelete(`Delete ${med.name}? Past doses stay in the history.`, () => { remove('meds', med.id); scheduleMedTimes({ ...med, schedule: [] }); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function restock(med) {
  const stock = { ...med.stock, remaining: +med.stock.size || 0, openedAt: Date.now() };
  setState((st) => ({ meds: st.meds.map((m) => (m.id === med.id ? { ...m, stock } : m)) }));
  haptic('success'); toast(`New ${med.name} bottle opened ✨`);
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
  return (
    <Card class={`med-card ${st.safeNow ? '' : 'locked'} ${info?.low ? 'low' : ''}`} delay={delay}>
      <div class="med-top" onClick={() => !compact && openMedEditor(med)}>
        <Ring progress={st.last ? st.progress : 1} size={58} color={med.color}>
          {med.photo ? <img class="ring-photo" src={med.photo} alt="" /> : <span class="ring-txt">{st.safeNow ? '✓' : fmtDur(st.nextAllowed - now, { short: true })}</span>}
        </Ring>
        <div class="grow">
          <div class="med-name"><span class="dot-col" style={{ background: med.color }} />{med.name}{med.forChild && <span class="tag">{childList(s).find((c) => c.id === med.forChild)?.name}</span>}</div>
          <div class={`med-state ${st.safeNow ? 'ok' : 'wait'}`}>
            {st.safeNow ? (st.last ? 'Window open – OK to give if needed' : 'No doses logged') : st.limitHit ? `24h limit reached · next at ${fmtTime(st.nextAllowed)}` : `Next dose from ${fmtTime(st.nextAllowed)} (${until(st.nextAllowed)})`}
          </div>
          <div class="muted small">
            {st.last ? `Last: ${fmtTime(st.last.t)} (${ago(st.last.t)})` : 'Never given'}
            {med.max24 ? ` · ${st.in24}/${med.max24} in 24h` : ''} · every {fmtDur(med.minGapH * HOUR)}
          </div>
          {nextSched && <div class="muted small">⏰ Scheduled next {fmtTime(nextSched)}</div>}
        </div>
      </div>
      {med.max24 > 0 && <div class="dose-dots">{Array.from({ length: med.max24 }, (_, i) => <span key={i} class={i < st.in24 ? 'on' : ''} style={{ '--c': med.color }} />)}</div>}
      <StockGauge med={med} info={info} />
      <div class="row gap">
        <Btn kind={st.safeNow ? 'primary' : 'secondary'} class="grow" onClick={() => openDose(med.id)}><Icon name="pill" size={18} /> Give dose</Btn>
        {info && (info.low || info.expired) && <Btn kind="ghost" onClick={() => restock(med)}>✨ New bottle</Btn>}
      </div>
    </Card>
  );
}

export function LowStockBanner() {
  const s = useStore();
  const lows = s.meds.map((m) => ({ m, i: stockInfo(m, allDoses(s)) })).filter((x) => x.i && (x.i.low || x.i.expired));
  if (!lows.length) return null;
  return (
    <div class="low-banner pop-in">
      {lows.map(({ m, i }) => (
        <div key={m.id} class="low-row">
          {m.photo ? <img src={m.photo} alt="" class="low-thumb" /> : <span>🧴</span>}
          <span class="grow"><b>{m.name}</b> {i.expired ? 'is past its use-by' : i.empty ? 'has run out' : `running low · ${i.dosesLeft ?? '?'} dose${i.dosesLeft === 1 ? '' : 's'} left`}</span>
          <button type="button" class="mini-btn" onClick={() => restock(m)}>Restocked</button>
        </div>
      ))}
    </div>
  );
}

export function Meds() {
  const s = useStore();
  const meds = medsForChild(s);
  const doses = s.doses;
  return (
    <>
      <div class="info-banner pop-in"><Icon name="alert" size={18} /> Double-dose protection is on for {s.baby.name || 'baby'}: you'll be warned if a dose is too soon, over the 24h max, or shares an ingredient with another medicine.</div>
      <LowStockBanner />
      {meds.map((m, i) => <MedCard key={m.id} med={m} delay={i * 60} />)}
      <Btn kind="ghost" class="full" onClick={() => openMedEditor()}><Icon name="plus" size={18} /> Add medicine</Btn>
      {doses.length > 0 && (
        <Card class="list-card" delay={120}>
          <SectionTitle>Dose history</SectionTitle>
          {doses.slice(0, 40).map((d, i) => {
            const m = s.meds.find((x) => x.id === d.medId);
            return (
              <button type="button" class="list-row pop-in" style={{ '--d': `${Math.min(i, 10) * 30}ms` }} key={d.id} onClick={() => m && openDose(d.medId, d)}>
                <span class="row-ico" style={{ color: m?.color }}>{m?.photo ? <img class="row-photo" src={m.photo} alt="" /> : '💊'}</span>
                <span class="row-main">
                  <span class="row-title">{m?.name || 'Deleted medicine'}{d.overridden && <span class="tag danger">override</span>}{d.bottle === 'new' && <span class="tag">new bottle</span>}{d.bottle === 'last' && <span class="tag">last dose</span>}</span>
                  <span class="row-sub">{d.dose ? `${d.dose} ${d.unit || ''}` : 'dose not recorded'}{d.note ? ` · ${d.note}` : ''}</span>
                </span>
                <span class="row-time">{fmtDateTime(d.t)}</span>
              </button>
            );
          })}
        </Card>
      )}
    </>
  );
}
