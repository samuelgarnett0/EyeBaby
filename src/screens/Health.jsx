import { useState, useRef, useEffect } from 'preact/hooks';
import { useStore, upsert, remove, getState, uid, updateCustom } from '../lib/store.js';
import { medStatus, doseWarnings, tempAdvice, SEVERITY } from '../lib/stats.js';
import {
  fmtTime, fmtDur, fmtDateTime, fmtDay, toLocalInput, fromLocalInput, until, ago, fmtTemp, toDisplayTemp, fromDisplayTemp, tempUnit,
} from '../lib/format.js';
import { haptic, scheduleReminder } from '../lib/native.js';
import {
  Card, Segmented, SectionTitle, Empty, Btn, Field, Chips, Ring, Stepper, LineChart, useNow, openSheet, toast, confirmDelete,
} from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';

const MED_COLORS = ['#7dd3fc', '#f9a8d4', '#fcd34d', '#86efac', '#c4b5fd', '#fda4af', '#5eead4', '#fdba74'];

// ---------------- medicines ----------------
export function openDose(medId, initial) {
  openSheet(({ close }) => <DoseForm medId={medId} initial={initial} close={close} />, { title: initial ? 'Edit dose' : 'Give medicine' });
}
export function openMedEditor(med) {
  openSheet(({ close }) => <MedEditor med={med} close={close} />, { title: med ? 'Edit medicine' : 'New medicine' });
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

function DoseForm({ medId, initial, close }) {
  const meds = useStore((s) => s.meds);
  const doses = useStore((s) => s.doses);
  const [mid, setMid] = useState(initial?.medId || medId || meds[0]?.id);
  const med = meds.find((m) => m.id === mid);
  const [t, setT] = useState(initial?.t || Date.now());
  const [dose, setDose] = useState(initial?.dose ?? med?.dose ?? '');
  const [note, setNote] = useState(initial?.note || '');
  useEffect(() => { if (!initial && med) setDose(med.dose || ''); }, [mid]);
  if (!meds.length) return <Empty icon="💊" text="Add a medicine first." action={<Btn onClick={() => { close(); openMedEditor(); }}>Add medicine</Btn>} />;
  const warnings = med ? doseWarnings(med, meds, doses, t, initial?.id) : [];
  const danger = warnings.some((w) => w.level === 'danger');

  const save = (overridden = false) => {
    upsert('doses', { id: initial?.id, medId: mid, t, dose, unit: med.unit, note, overridden }, 't');
    haptic(overridden ? 'warning' : 'success');
    toast(overridden ? 'Dose logged (warning overridden)' : 'Dose logged 💊', overridden ? 'warn' : 'ok');
    const st = medStatus(med, getState().meds, getState().doses);
    if (getState().settings.medReminders && st.nextAllowed) {
      scheduleReminder(`med-${med.id}`, st.nextAllowed, `${med.name} window open`, `It has been ${med.minGapH}h since the last dose. Next dose can be given if needed.`);
    }
    close();
  };

  return (
    <div class="form">
      <Field label="Medicine">
        <Chips options={meds.map((m) => ({ value: m.id, label: m.name }))} value={mid} onChange={(v) => v && setMid(v)} />
      </Field>
      {med && (
        <div class="med-rules">
          <span><Icon name="clock" size={16} /> min {med.minGapH}h apart</span>
          {med.max24 ? <span>max {med.max24} / 24h</span> : null}
          {med.ingredient && <span>contains {med.ingredient}</span>}
        </div>
      )}
      <Field label="Time given">
        <div class="row gap">
          <input class="input" type="datetime-local" value={toLocalInput(t)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) setT(v); }} />
          <button type="button" class="mini-btn" onClick={() => setT(Date.now())}>Now</button>
        </div>
      </Field>
      <Field label={`Dose${med?.unit ? ` (${med.unit})` : ''}`} hint={!med?.dose ? 'Tip: save the usual dose in the medicine settings so it fills in automatically.' : null}>
        <input class="input" inputMode="decimal" placeholder="e.g. 2.5" value={dose} onInput={(e) => setDose(e.currentTarget.value)} />
      </Field>
      <Field label="Notes"><input class="input" value={note} onInput={(e) => setNote(e.currentTarget.value)} placeholder="Given by…, reason…" /></Field>

      {warnings.map((w, i) => (
        <div key={i + w.title} class={`alert ${w.level} ${w.level === 'danger' ? 'shake' : 'pop-in'}`}>
          <Icon name="alert" size={22} />
          <div><b>{w.title}</b><p>{w.text}</p></div>
        </div>
      ))}

      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this dose?', () => { remove('doses', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        {danger ? <HoldButton label="Hold to log anyway" onDone={() => save(true)} /> : <Btn class="grow" onClick={() => save(false)}>Log dose</Btn>}
      </div>
      {danger && <p class="muted small center">If unsure, don't give it – check with a pharmacist, GP or 111/your local health line.</p>}
    </div>
  );
}

function MedEditor({ med, close }) {
  const [m, setM] = useState(() => med || { name: '', ingredient: '', dose: '', unit: 'ml', minGapH: 4, max24: 4, notes: '', color: MED_COLORS[getState().meds.length % MED_COLORS.length] });
  const set = (p) => setM((x) => ({ ...x, ...p }));
  const save = () => {
    if (!m.name.trim()) { toast('Give it a name', 'warn'); return; }
    upsert('meds', { ...m, id: m.id || uid(), minGapH: +m.minGapH || 0, max24: +m.max24 || 0 }, null);
    toast('Medicine saved'); close();
  };
  return (
    <div class="form">
      <Field label="Name"><input class="input" value={m.name} onInput={(e) => set({ name: e.currentTarget.value })} placeholder="e.g. Infant paracetamol" /></Field>
      <Field label="Active ingredient" hint="Medicines with the same ingredient are checked together for double dosing."><input class="input" value={m.ingredient} onInput={(e) => set({ ingredient: e.currentTarget.value })} placeholder="e.g. paracetamol" /></Field>
      <div class="grid2">
        <Field label="Usual dose"><input class="input" inputMode="decimal" value={m.dose} onInput={(e) => set({ dose: e.currentTarget.value })} placeholder="from label" /></Field>
        <Field label="Unit"><Chips options={['ml', 'mg', 'drops', 'tab', 'sachet']} value={m.unit} onChange={(v) => v && set({ unit: v })} /></Field>
      </div>
      <div class="grid2">
        <Field label="Min hours between"><Stepper value={m.minGapH} step={1} min={0} max={48} onChange={(v) => set({ minGapH: v })} unit="h" /></Field>
        <Field label="Max doses / 24h"><Stepper value={m.max24} step={1} min={0} max={24} onChange={(v) => set({ max24: v })} /></Field>
      </div>
      <Field label="Colour"><div class="swatches">{MED_COLORS.map((c) => <button type="button" key={c} class={`swatch ${m.color === c ? 'on' : ''}`} style={{ '--sw': c }} onClick={() => set({ color: c })}><span /></button>)}</div></Field>
      <Field label="Notes"><textarea class="input" rows="2" value={m.notes} onInput={(e) => set({ notes: e.currentTarget.value })} /></Field>
      <div class="row gap sticky-actions">
        {med && <Btn kind="ghost" onClick={() => confirmDelete(`Delete ${med.name} and its dose history?`, () => { remove('meds', med.id); getState().doses.filter((d) => d.medId === med.id).forEach((d) => remove('doses', d.id)); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

export function MedCard({ med, compact, delay = 0 }) {
  const meds = useStore((s) => s.meds);
  const doses = useStore((s) => s.doses);
  const now = useNow(15e3);
  const st = medStatus(med, meds, doses, now);
  return (
    <Card class={`med-card ${st.safeNow ? '' : 'locked'}`} delay={delay}>
      <div class="med-top" onClick={() => !compact && openMedEditor(med)}>
        <Ring progress={st.last ? st.progress : 1} size={58} color={med.color}>
          <span class="ring-txt">{st.safeNow ? '✓' : fmtDur(st.nextAllowed - now, { short: true })}</span>
        </Ring>
        <div class="grow">
          <div class="med-name"><span class="dot-col" style={{ background: med.color }} />{med.name}</div>
          <div class={`med-state ${st.safeNow ? 'ok' : 'wait'}`}>
            {st.safeNow ? (st.last ? 'Window open – OK to give if needed' : 'No doses logged') : st.limitHit ? `24h limit reached · next at ${fmtTime(st.nextAllowed)}` : `Next dose from ${fmtTime(st.nextAllowed)} (${until(st.nextAllowed)})`}
          </div>
          <div class="muted small">
            {st.last ? `Last: ${fmtTime(st.last.t)} (${ago(st.last.t)})` : 'Never given'}
            {med.max24 ? ` · ${st.in24}/${med.max24} in 24h` : ''}
          </div>
        </div>
      </div>
      <div class="dose-dots">
        {Array.from({ length: med.max24 || 0 }, (_, i) => <span key={i} class={i < st.in24 ? 'on' : ''} style={{ '--c': med.color }} />)}
      </div>
      <Btn kind={st.safeNow ? 'primary' : 'secondary'} class="full" onClick={() => openDose(med.id)}><Icon name="pill" size={18} /> Give {med.name.split(' ').slice(-1)[0].toLowerCase()}</Btn>
    </Card>
  );
}

function Meds() {
  const meds = useStore((s) => s.meds);
  const doses = useStore((s) => s.doses);
  return (
    <>
      <div class="info-banner pop-in"><Icon name="alert" size={18} /> Double-dose protection is on: EyeBaby warns you if a dose is too soon, over the 24h max, or shares an ingredient with another medicine.</div>
      {meds.map((m, i) => <MedCard key={m.id} med={m} delay={i * 60} />)}
      <Btn kind="ghost" class="full" onClick={() => openMedEditor()}><Icon name="plus" size={18} /> Add medicine</Btn>
      {doses.length > 0 && (
        <Card class="list-card" delay={120}>
          <SectionTitle>Dose history</SectionTitle>
          {doses.slice(0, 40).map((d, i) => {
            const m = meds.find((x) => x.id === d.medId);
            return (
              <button type="button" class="list-row pop-in" style={{ '--d': `${Math.min(i, 10) * 30}ms` }} key={d.id} onClick={() => openDose(d.medId, d)}>
                <span class="row-ico" style={{ color: m?.color }}>💊</span>
                <span class="row-main">
                  <span class="row-title">{m?.name || 'Deleted medicine'}{d.overridden && <span class="tag danger">override</span>}</span>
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

// ---------------- illness ----------------
export function openReading(illnessId, initial) {
  openSheet(({ close }) => <ReadingForm illnessId={illnessId} initial={initial} close={close} />, { title: initial ? 'Edit check' : 'Health check' });
}
function openIllness(ill) {
  openSheet(({ close }) => <IllnessForm ill={ill} close={close} />, { title: ill ? 'Edit illness' : 'New illness' });
}

const SEV_FACES = ['😊', '🙂', '😐', '😣', '😫'];

function ReadingForm({ illnessId, initial, close }) {
  const symptoms = useStore((s) => s.custom.symptoms);
  const illnesses = useStore((s) => s.illnesses);
  const birth = useStore((s) => s.baby.birth);
  const active = illnesses.filter((i) => !i.end);
  const [r, setR] = useState(() => initial ? { ...initial, tempDisplay: initial.temp != null ? toDisplayTemp(initial.temp) : '' } : {
    illnessId: illnessId ?? active[0]?.id ?? null, t: Date.now(), tempDisplay: tempUnit() === 'F' ? '98.6' : '37.0', severity: 2, symptoms: [], note: '', method: 'Armpit',
  });
  const set = (p) => setR((x) => ({ ...x, ...p }));
  const [custom, setCustom] = useState('');
  const tempC = r.tempDisplay === '' ? null : fromDisplayTemp(r.tempDisplay);
  const adv = tempAdvice(tempC, birth);
  const sev = SEVERITY[(r.severity || 1) - 1];

  const save = () => {
    const { tempDisplay, ...rest } = r;
    upsert('readings', { ...rest, temp: tempC != null ? +tempC.toFixed(2) : null }, 't');
    haptic('success'); toast('Health check saved'); close();
  };
  const addSymptom = () => {
    const v = custom.trim(); if (!v) return;
    if (!symptoms.includes(v)) updateCustom({ symptoms: [...symptoms, v] });
    set({ symptoms: [...new Set([...(r.symptoms || []), v])] }); setCustom('');
  };
  const step = tempUnit() === 'F' ? 0.2 : 0.1;

  return (
    <div class="form">
      <Field label={`Temperature (°${tempUnit()})`}>
        <div class={`temp-display lvl-${adv?.level || 'normal'}`}>
          <Stepper value={r.tempDisplay} step={step} decimals={1} min={tempUnit() === 'F' ? 90 : 32} max={tempUnit() === 'F' ? 108 : 42} onChange={(v) => set({ tempDisplay: v })} unit={`°${tempUnit()}`} />
          {adv && <div class="temp-label">{adv.label}</div>}
        </div>
        <Chips options={['Armpit', 'Ear', 'Forehead', 'Rectal', 'Mouth']} value={r.method} onChange={(v) => set({ method: v })} />
      </Field>
      {adv?.advice && <div class="alert danger shake"><Icon name="alert" size={22} /><div><b>Get advice</b><p>{adv.advice}</p></div></div>}
      <Field label={`Severity · ${sev.label}`}>
        <div class="severity">
          {SEVERITY.map((s, i) => (
            <button type="button" key={s.v} class={`sev ${r.severity === s.v ? 'on' : ''}`} style={{ '--c': s.color }} onClick={() => { haptic('light'); set({ severity: s.v }); }}>
              <span>{SEV_FACES[i]}</span><small>{s.v}</small>
            </button>
          ))}
        </div>
      </Field>
      <Field label="Symptoms"><Chips multi options={[...new Set([...symptoms, ...(r.symptoms || [])])]} value={r.symptoms} onChange={(v) => set({ symptoms: v })} /></Field>
      <div class="row gap">
        <input class="input" placeholder="Other symptom" value={custom} onInput={(e) => setCustom(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && addSymptom()} />
        <button type="button" class="mini-btn" onClick={addSymptom}>Add</button>
      </div>
      {illnesses.length > 0 && (
        <Field label="Part of illness">
          <Chips options={[{ value: '__none', label: 'None' }, ...illnesses.slice(0, 6).map((i) => ({ value: i.id, label: i.name }))]} value={r.illnessId || '__none'} onChange={(v) => set({ illnessId: v === '__none' || !v ? null : v })} />
        </Field>
      )}
      <Field label="Time"><input class="input" type="datetime-local" value={toLocalInput(r.t)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) set({ t: v }); }} /></Field>
      <Field label="Notes"><textarea class="input" rows="2" value={r.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this check?', () => { remove('readings', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function IllnessForm({ ill, close }) {
  const [f, setF] = useState(() => ill || { name: '', start: Date.now(), end: null, notes: '' });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const save = () => {
    if (!f.name.trim()) { toast('Name it (e.g. "Cold")', 'warn'); return; }
    upsert('illnesses', f);
    toast('Saved'); close();
  };
  return (
    <div class="form">
      <Field label="What is it?"><input class="input" value={f.name} placeholder="e.g. Cold, Ear infection, Teething" onInput={(e) => set({ name: e.currentTarget.value })} /></Field>
      <Chips options={['Cold', 'Flu', 'Ear infection', 'Tummy bug', 'Teething', 'Chickenpox', 'Hand, foot & mouth', 'Bronchiolitis']} value={f.name} onChange={(v) => v && set({ name: v })} />
      <Field label="Started"><input class="input" type="datetime-local" value={toLocalInput(f.start)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) set({ start: v }); }} /></Field>
      {ill && <Field label="Recovered">{f.end ? <input class="input" type="datetime-local" value={toLocalInput(f.end)} onInput={(e) => set({ end: fromLocalInput(e.currentTarget.value) })} /> : <button type="button" class="mini-btn" onClick={() => set({ end: Date.now() })}>Mark recovered now</button>}</Field>}
      <Field label="Notes"><textarea class="input" rows="3" value={f.notes} onInput={(e) => set({ notes: e.currentTarget.value })} placeholder="Doctor visits, diagnosis, prescribed meds…" /></Field>
      <div class="row gap sticky-actions">
        {ill && <Btn kind="ghost" onClick={() => confirmDelete('Delete this illness? Its checks are kept.', () => { remove('illnesses', ill.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function IllnessCard({ ill, readings, delay }) {
  const birth = useStore((s) => s.baby.birth);
  const rs = readings.filter((r) => r.illnessId === ill.id).sort((a, b) => a.t - b.t);
  const temps = rs.filter((r) => r.temp != null);
  const latest = rs[rs.length - 1];
  const peak = temps.length ? Math.max(...temps.map((r) => r.temp)) : null;
  const symptomCounts = {};
  rs.forEach((r) => (r.symptoms || []).forEach((s) => { symptomCounts[s] = (symptomCounts[s] || 0) + 1; }));
  const topSym = Object.entries(symptomCounts).sort((a, b) => b[1] - a[1]);
  const F = tempUnit() === 'F';
  const conv = (c) => (F ? c * 9 / 5 + 32 : c);
  const adv = latest?.temp != null ? tempAdvice(latest.temp, birth) : null;
  return (
    <Card class={`illness ${ill.end ? 'past' : 'active glow-card'}`} delay={delay}>
      <div class="ill-head" onClick={() => openIllness(ill)}>
        <div>
          <div class="ill-name">{ill.end ? '✅' : '🤒'} {ill.name}</div>
          <div class="muted small">{fmtDay(ill.start)} → {ill.end ? fmtDay(ill.end) : 'ongoing'} · {fmtDur((ill.end || Date.now()) - ill.start)}</div>
        </div>
        {latest && <span class="sev-badge" style={{ '--c': SEVERITY[(latest.severity || 1) - 1].color }}>{SEVERITY[(latest.severity || 1) - 1].label}</span>}
      </div>
      {temps.length > 1 && (
        <LineChart
          points={temps.map((r) => ({ x: r.t, y: conv(r.temp), color: SEVERITY[(r.severity || 1) - 1].color }))}
          yMin={conv(35.5)} yMax={conv(Math.max(40, peak + 0.3))}
          bands={[{ from: conv(38), to: conv(39), color: '#fbbf24', label: 'fever' }, { from: conv(39), to: conv(45), color: '#f87171', label: 'high' }]}
          format={(v) => `${v.toFixed(1)}°`}
        />
      )}
      <div class="ill-stats">
        {latest?.temp != null && <span class={`pill lvl-${adv?.level}`}>Latest {fmtTemp(latest.temp)}</span>}
        {peak != null && <span class="pill">Peak {fmtTemp(peak)}</span>}
        <span class="pill">{rs.length} checks</span>
      </div>
      {topSym.length > 0 && <div class="chips static">{topSym.slice(0, 8).map(([s, n]) => <span class="chip on" key={s}>{s}{n > 1 ? ` ×${n}` : ''}</span>)}</div>}
      {!ill.end && (
        <div class="row gap">
          <Btn class="grow" onClick={() => openReading(ill.id)}><Icon name="thermo" size={18} /> Add check</Btn>
          <Btn kind="ghost" onClick={() => { upsert('illnesses', { ...ill, end: Date.now() }); haptic('success'); toast('Glad they’re better! 💛'); }}>Recovered</Btn>
        </div>
      )}
      {rs.length > 0 && (
        <details class="ill-log">
          <summary>All checks</summary>
          {rs.slice().reverse().map((r) => (
            <button type="button" class="list-row" key={r.id} onClick={() => openReading(ill.id, r)}>
              <span class="row-ico">{SEV_FACES[(r.severity || 1) - 1]}</span>
              <span class="row-main"><span class="row-title">{r.temp != null ? fmtTemp(r.temp) : 'No temp'} · {SEVERITY[(r.severity || 1) - 1].label}</span><span class="row-sub">{(r.symptoms || []).join(', ') || 'No symptoms'}{r.note ? ` · ${r.note}` : ''}</span></span>
              <span class="row-time">{fmtDateTime(r.t)}</span>
            </button>
          ))}
        </details>
      )}
    </Card>
  );
}

function Illness() {
  const illnesses = useStore((s) => s.illnesses);
  const readings = useStore((s) => s.readings);
  const loose = readings.filter((r) => !r.illnessId);
  const active = illnesses.filter((i) => !i.end);
  const past = illnesses.filter((i) => i.end);
  return (
    <>
      <div class="row gap">
        <Btn class="grow" onClick={() => openReading(active[0]?.id ?? null)}><Icon name="thermo" size={18} /> Quick check</Btn>
        <Btn class="grow" kind="secondary" onClick={() => openIllness()}><Icon name="plus" size={18} /> New illness</Btn>
      </div>
      {!illnesses.length && !loose.length && <Empty icon="🩺" text="Hopefully this stays empty! Track temperatures, symptoms and severity whenever baby is under the weather." />}
      {active.map((i, k) => <IllnessCard key={i.id} ill={i} readings={readings} delay={k * 60} />)}
      {loose.length > 0 && (
        <Card class="list-card">
          <SectionTitle>Other checks</SectionTitle>
          {loose.slice(0, 20).map((r) => (
            <button type="button" class="list-row" key={r.id} onClick={() => openReading(null, r)}>
              <span class="row-ico">{SEV_FACES[(r.severity || 1) - 1]}</span>
              <span class="row-main"><span class="row-title">{r.temp != null ? fmtTemp(r.temp) : 'No temp'}</span><span class="row-sub">{(r.symptoms || []).join(', ') || '—'}</span></span>
              <span class="row-time">{fmtDateTime(r.t)}</span>
            </button>
          ))}
        </Card>
      )}
      {past.length > 0 && <SectionTitle>Past illnesses</SectionTitle>}
      {past.map((i, k) => <IllnessCard key={i.id} ill={i} readings={readings} delay={k * 60} />)}
      <p class="muted small center disclaimer">EyeBaby is a tracker, not medical advice. If you're worried about your baby, contact your doctor, health visitor or emergency services.</p>
    </>
  );
}

export function HealthScreen() {
  const [tab, setTab] = useState('meds');
  return (
    <div class="screen">
      <header class="screen-head"><h1>Health</h1></header>
      <Segmented options={[{ value: 'meds', label: 'Medicine', icon: '💊' }, { value: 'ill', label: 'Illness', icon: '🌡️' }]} value={tab} onChange={setTab} />
      <div class="tab-body" key={tab}>{tab === 'meds' ? <Meds /> : <Illness />}</div>
    </div>
  );
}

