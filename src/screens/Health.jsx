import { SymptomHelperCard } from './SymptomHelper.jsx';
import { tint } from '../lib/emojiTint.js';
import { navigate } from '../lib/nav.js';
import { ChildChip } from './Children.jsx';
import { useState, useRef } from 'preact/hooks';
import { useStore, upsert, remove, updateCustom, updateSettings } from '../lib/store.js';
import { tempAdvice, SEVERITY, MOODS, moodOf } from '../lib/stats.js';
import { Meds } from './Meds.jsx';
import { SickPanel } from './Sick.jsx';
import {
  fmtTime, fmtDur, fmtDateTime, fmtDay, toLocalInput, fromLocalInput, until, ago, fmtTemp, toDisplayTemp, fromDisplayTemp, tempUnit,
} from '../lib/format.js';
import { haptic } from '../lib/native.js';
import {
  Card, Segmented, SectionTitle, Empty, Btn, Field, Chips, Ring, Stepper, LineChart, useNow, openSheet, toast, confirmDelete,
} from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { AppointmentsPanel } from './Appointments.jsx';
import { RowTime } from '../ui/who.jsx';
import { VaccinesPanel } from './Vaccines.jsx';
import { AllergyPanel } from './Allergy.jsx';
import { openGroupTab } from './Groups.jsx';

export { openDose, openMedEditor, MedCard } from './Meds.jsx';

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
    illnessId: illnessId === undefined ? (active[0]?.id ?? null) : illnessId, t: Date.now(), tempDisplay: tempUnit() === 'F' ? '98.6' : '37.0', severity: (illnessId === undefined ? active[0]?.id : illnessId) ? 2 : null, mood: 'normal', symptoms: [], note: '', method: 'Armpit',
  });
  const set = (p) => setR((x) => ({ ...x, ...p }));
  const [custom, setCustom] = useState('');
  const tempC = r.tempDisplay === '' ? null : fromDisplayTemp(r.tempDisplay);
  const adv = tempAdvice(tempC, birth);
  const sev = SEVERITY[(r.severity || 1) - 1];
  const mood = moodOf(r);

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
      <Field label={`Mood${mood ? ` · ${mood.label}` : ''}`}>
        <div class="hmood-row">
          {MOODS.map((m) => (
            <button type="button" key={m.v} class={`hmood ${r.mood === m.v ? 'on' : ''}`} onClick={() => { haptic('light'); set({ mood: r.mood === m.v ? null : m.v }); }} aria-label={m.label}>
              <span>{m.face}</span><small>{m.label}</small>
            </button>
          ))}
        </div>
      </Field>
      {r.illnessId && (
        <Field label={`How bad is it · ${sev.label}`}>
          <div class="severity">
            {SEVERITY.map((s, i) => (
              <button type="button" key={s.v} class={`sev ${r.severity === s.v ? 'on' : ''}`} style={{ '--c': s.color }} onClick={() => { haptic('light'); set({ severity: s.v }); }}>
                <span>{SEV_FACES[i]}</span><small>{s.v}</small>
              </button>
            ))}
          </div>
        </Field>
      )}
      <Field label="Symptoms"><Chips multi options={[...new Set([...symptoms, ...(r.symptoms || [])])]} value={r.symptoms} onChange={(v) => set({ symptoms: v })} /></Field>
      <div class="row gap">
        <input class="input" placeholder="Other symptom" value={custom} onInput={(e) => setCustom(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && addSymptom()} />
        <button type="button" class="mini-btn" onClick={addSymptom}>Add</button>
      </div>
      {illnesses.length > 0 && (
        <Field label="Part of illness">
          <Chips options={[{ value: '__none', label: 'None' }, ...illnesses.slice(0, 6).map((i) => ({ value: i.id, label: i.name }))]} value={r.illnessId || '__none'} onChange={(v) => { const id = v === '__none' || !v ? null : v; set({ illnessId: id, severity: id ? (r.severity || 2) : r.severity }); }} />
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
            <button type="button" class="list-row tinted" key={r.id} style={tint('temp')} onClick={() => openReading(ill.id, r)}>
              <span class="row-ico">{SEV_FACES[(r.severity || 1) - 1]}</span>
              <span class="row-main"><span class="row-title">{r.temp != null ? fmtTemp(r.temp) : 'No temp'} · {SEVERITY[(r.severity || 1) - 1].label}{moodOf(r) ? ` · ${moodOf(r).face}` : ''}</span><span class="row-sub">{(r.symptoms || []).join(', ') || 'No symptoms'}{r.note ? ` · ${r.note}` : ''}</span></span>
              <RowTime x={r}>{fmtDateTime(r.t)}</RowTime>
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
        <Btn class="grow" onClick={() => openReading(null)}><Icon name="thermo" size={18} /> Quick check</Btn>
        <Btn class="grow" kind="secondary" onClick={() => openIllness()}><Icon name="plus" size={18} /> New illness</Btn>
      </div>
      {!illnesses.length && !loose.length && <Empty icon="🩺" text="Hopefully this stays empty! Track temperatures, symptoms and severity whenever baby is under the weather." />}
      {active.map((i, k) => <IllnessCard key={i.id} ill={i} readings={readings} delay={k * 60} />)}
      {loose.length > 0 && (
        <Card class="list-card">
          <SectionTitle>Other checks</SectionTitle>
          {loose.slice(0, 20).map((r) => (
            <button type="button" class="list-row tinted" key={r.id} style={tint('temp')} onClick={() => openReading(null, r)}>
              <span class="row-ico">{moodOf(r)?.face || SEV_FACES[(r.severity || 1) - 1]}</span>
              <span class="row-main"><span class="row-title">{r.temp != null ? fmtTemp(r.temp) : 'No temp'}{moodOf(r) ? ` · ${moodOf(r).label}` : ''}</span><span class="row-sub">{(r.symptoms || []).join(', ') || '—'}</span></span>
              <RowTime x={r}>{fmtDateTime(r.t)}</RowTime>
            </button>
          ))}
        </Card>
      )}
      {past.length > 0 && <SectionTitle>Past illnesses</SectionTitle>}
      {past.map((i, k) => <IllnessCard key={i.id} ill={i} readings={readings} delay={k * 60} />)}
      <p class="muted small center disclaimer">EveryCoo is a tracker, not medical advice. If you're worried about your baby, contact your doctor, health visitor or emergency services.</p>
    </>
  );
}

const HEALTH_TABS = [{ value: 'meds', label: 'Medicine', icon: '💊' }, { value: 'sick', label: 'Sick', icon: '🤮' }, { value: 'ill', label: 'Illness', icon: '🌡️' }, { value: 'vax', label: 'Vaccines', icon: '💉' }, { value: 'appts', label: 'Appointments', icon: '🩺' }, { value: 'allergy', label: 'Allergies', icon: '🛡️' }];

/** The Health tabs in this user's order (any tab missing from a saved order goes at the end). */
export function healthTabs(s) {
  const saved = (s.settings.healthTabOrder || []).map((v) => HEALTH_TABS.find((t) => t.value === v)).filter(Boolean);
  const hid = (t) => t.value === 'allergy' && (s.settings.hiddenPages || []).includes('allergy');
  return [...saved, ...HEALTH_TABS.filter((t) => !saved.includes(t))].filter((t) => !hid(t));
}

export function openHealthOrder() {
  openSheet(() => <HealthOrder />, { title: 'Order of Health tabs' });
}
function HealthOrder() {
  const s = useStore();
  const list = healthTabs(s);
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    haptic('light');
    const next = list.map((t) => t.value);
    [next[i], next[j]] = [next[j], next[i]];
    updateSettings({ healthTabOrder: next });
  };
  return (
    <div class="form">
      <p class="muted small">The first one opens when you go to Health.</p>
      {list.map((t, i) => (
        <div class="dock-row order-row pop-in" key={t.value}>
          <span class="row-ico">{t.icon}</span>
          <b class="grow">{t.label}</b>
          <button type="button" class="mini-btn" aria-label={`Move ${t.label} up`} disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
          <button type="button" class="mini-btn" aria-label={`Move ${t.label} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}>▼</button>
        </div>
      ))}
      <Btn kind="ghost" class="full" onClick={() => { haptic('light'); updateSettings({ healthTabOrder: null }); }}>Reset to the usual order</Btn>
    </div>
  );
}

export function HealthScreen() {
  const s = useStore();
  const tabs = healthTabs(s);
  const [tab, setTab] = useState(() => window.__healthTab || tabs[0].value);
  const go = (t) => { window.__healthTab = t; setTab(t); };
  const cur = tabs.some((t) => t.value === tab) ? tab : tabs[0].value;
  const hold = useRef(0);
  return (
    <div class="screen">
      <header class="screen-head"><h1>Health</h1>
        <ChildChip /></header>
      <SymptomHelperCard />
      <div class="scroll-tabs" role="tablist">
        {tabs.map((t) => (
          <button type="button" role="tab" key={t.value} class={`chip ${cur === t.value ? 'on' : ''}`} aria-selected={cur === t.value}
            onPointerDown={() => { clearTimeout(hold.current); hold.current = setTimeout(() => { hold.current = -1; haptic('medium'); openHealthOrder(); }, 550); }}
            onPointerUp={() => clearTimeout(hold.current)} onPointerLeave={() => clearTimeout(hold.current)} onPointerCancel={() => clearTimeout(hold.current)}
            onClick={(e) => { if (hold.current === -1) { hold.current = 0; return; } haptic('light'); go(t.value); e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); }}>{t.icon} {t.label}</button>
        ))}
        <button type="button" class="chip tab-order" aria-label="Change the order of these tabs" onClick={() => { haptic('light'); openHealthOrder(); }}>⇅</button>
      </div>
      <div class="tab-body" key={cur}>{cur === 'sick' ? <SickPanel /> : cur === 'ill' ? <Illness /> : cur === 'appts' ? <AppointmentsPanel /> : cur === 'vax' ? <VaccinesPanel /> : cur === 'allergy' ? <AllergyPanel /> : <Meds />}</div>
      <div class="jump-row">
        <button type="button" class="jump glass" onClick={() => openGroupTab('growing', 'growth')}><span>📏</span><span class="row-main"><b>Growth</b><small>weight & centiles</small></span><Icon name="chevron" size={16} /></button>
      </div>
    </div>
  );
}
