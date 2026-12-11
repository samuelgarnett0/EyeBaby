import { useState } from 'preact/hooks';
import { tint } from '../lib/emojiTint.js';
import { Board } from '../ui/Board.jsx';
import { useStore, upsert, remove, getState, updateSettings } from '../lib/store.js';
import { CENTILES, MEASURES, valueAtZ, centileOf, fmtCentile, growthFlags } from '../lib/growth.js';
import { fmtDate, fmtDay, fmtAge, ageMonths, toLocalInput, fromLocalInput, DAY } from '../lib/format.js';
import { haptic, scheduleReminder } from '../lib/native.js';
import { Card, Segmented, Field, Btn, Stepper, SectionTitle, Empty, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { ProLockCard } from '../ui/pro.jsx';
import { isPro } from '../lib/pro.js';
import { Icon } from '../ui/icons.jsx';
import { openChildEditor } from './Children.jsx';
import { RowTime } from '../ui/who.jsx';

export function scheduleGrowthReminder() {
  const s = getState();
  const days = s.settings.growthReminderDays;
  const last = s.growth.slice().sort((a, b) => b.t - a.t)[0];
  if (!days) return;
  const at = (last ? last.t : Date.now()) + days * DAY;
  scheduleReminder(`growth-${s.baby.id}`, Math.max(at, Date.now() + 60e3), `Time to measure ${s.baby.name || 'baby'} 📏`,
    `It's been ${days} days since the last weight & height. Add new measurements to keep the growth chart up to date.`);
}

export function growthDue(s) {
  const days = s.settings.growthReminderDays;
  if (!days) return null;
  const last = s.growth.slice().sort((a, b) => b.t - a.t)[0];
  if (!last) return { never: true };
  const due = last.t + days * DAY;
  return Date.now() >= due ? { since: last.t } : null;
}

export function openGrowth(initial) {
  openSheet(({ close }) => <GrowthForm initial={initial} close={close} />, { title: initial ? 'Edit measurement' : 'New measurement 📏' });
}

function GrowthForm({ initial, close }) {
  const prev = useStore((s) => s.growth.slice().sort((a, b) => b.t - a.t)[0]);
  const baby = useStore((s) => s.baby);
  const [g, setG] = useState(() => initial || { t: Date.now(), weight: prev?.weight || 4, length: prev?.length || 55, head: prev?.head || 38, note: '' });
  const [use, setUse] = useState(() => ({ weight: initial ? !!initial.weight : true, length: initial ? !!initial.length : true, head: initial ? !!initial.head : false }));
  const set = (p) => setG((x) => ({ ...x, ...p }));
  const save = () => {
    const item = { ...g, weight: use.weight ? +g.weight : null, length: use.length ? +g.length : null, head: use.head ? +g.head : null };
    if (!item.weight && !item.length && !item.head) { toast('Add at least one measurement', 'warn'); return; }
    upsert('growth', item, 't');
    haptic('success'); toast('Measurement saved 📈');
    scheduleGrowthReminder();
    close();
  };
  const row = (key, step, dec) => {
    const c = use[key] ? centileOf(key, baby.sex, baby.birth, g.t, +g[key]) : null;
    return (
      <Card class="sub-card">
        <div class="row gap">
          <label class="check"><input type="checkbox" checked={use[key]} onChange={(e) => setUse((u) => ({ ...u, [key]: e.currentTarget.checked }))} /> <b>{MEASURES[key].label}</b></label>
          <span class="grow" />
          {c && <span class="pill">{fmtCentile(c.pct)} centile</span>}
        </div>
        {use[key] && <Stepper value={g[key]} step={step} decimals={dec} min={0} max={200} unit={MEASURES[key].unit} onChange={(v) => set({ [key]: v })} />}
      </Card>
    );
  };
  return (
    <div class="form">
      {row('weight', 0.05, 2)}
      {row('length', 0.5, 1)}
      {row('head', 0.2, 1)}
      <Field label="Date measured"><input class="input" type="datetime-local" value={toLocalInput(g.t)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) set({ t: v }); }} /></Field>
      <Field label="Notes"><input class="input" value={g.note || ''} onInput={(e) => set({ note: e.currentTarget.value })} placeholder="e.g. Health visitor clinic, home scales" /></Field>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this measurement?', () => { remove('growth', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

/** Centile chart: shaded bands between centile lines plus the child's points. */
export function CentileChart({ measure, sex, birth, entries, width = 340, height = 260, forPrint = false }) {
  const pts = entries.filter((e) => e[measure] && birth).map((e) => ({ m: ageMonths(birth, e.t), v: e[measure], t: e.t })).filter((p) => p.m >= 0 && p.m <= 60).sort((a, b) => a.m - b.m);
  const nowM = Math.max(0, ageMonths(birth) || 0);
  const maxM = Math.min(60, Math.max(6, Math.ceil((Math.max(nowM, ...pts.map((p) => p.m)) + 2) / 3) * 3));
  const steps = 48;
  const ms = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * maxM);
  const lines = CENTILES.map((c) => ms.map((m) => valueAtZ(measure, sex, m, c.z)));
  const lo = Math.min(...lines[0], ...pts.map((p) => p.v)) * 0.95;
  const hi = Math.max(...lines[lines.length - 1], ...pts.map((p) => p.v)) * 1.03;
  const pad = { l: 32, r: 30, t: 10, b: 24 };
  const X = (m) => pad.l + (m / maxM) * (width - pad.l - pad.r);
  const Y = (v) => height - pad.b - ((v - lo) / (hi - lo)) * (height - pad.t - pad.b);
  const path = (arr) => arr.map((v, i) => `${i ? 'L' : 'M'}${X(ms[i]).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const band = (a, b) => `${path(lines[a])}${lines[b].slice().reverse().map((v, i) => `L${X(ms[steps - i]).toFixed(1)},${Y(v).toFixed(1)}`).join('')}Z`;
  const yTicks = 5;
  const col = forPrint ? '#7c5cbf' : 'var(--accent)';
  return (
    <svg class="centile-chart" viewBox={`0 0 ${width} ${height}`} width="100%" style={{ maxHeight: `${height + 40}px` }}>
      <path d={band(1, 7)} fill={col} opacity="0.08" />
      <path d={band(2, 6)} fill={col} opacity="0.1" />
      <path d={band(3, 5)} fill={col} opacity="0.14" />
      {lines.map((l, i) => (
        <g key={i}>
          <path d={path(l)} fill="none" stroke={forPrint ? '#9b86c9' : 'currentColor'} stroke-opacity={CENTILES[i].p === 50 ? 0.7 : 0.28} stroke-width={CENTILES[i].p === 50 ? 1.6 : 1} stroke-dasharray={CENTILES[i].p === 0.4 || CENTILES[i].p === 99.6 ? '3 3' : ''} class={forPrint ? '' : 'draw-line'} />
          <text x={width - pad.r + 3} y={Y(l[steps]) + 3} class="c-label" fill={forPrint ? '#555' : undefined}>{CENTILES[i].p}</text>
        </g>
      ))}
      {Array.from({ length: yTicks + 1 }, (_, i) => lo + ((hi - lo) * i) / yTicks).map((v) => (
        <text key={v} x={pad.l - 4} y={Y(v) + 3} text-anchor="end" class="c-label" fill={forPrint ? '#555' : undefined}>{v.toFixed(measure === 'weight' ? 0 : 0)}</text>
      ))}
      {Array.from({ length: maxM / (maxM > 24 ? 6 : 3) + 1 }, (_, i) => i * (maxM > 24 ? 6 : 3)).map((m) => (
        <text key={m} x={X(m)} y={height - 6} text-anchor="middle" class="c-label" fill={forPrint ? '#555' : undefined}>{m}m</text>
      ))}
      {!forPrint && nowM <= maxM && <line x1={X(nowM)} x2={X(nowM)} y1={pad.t} y2={height - pad.b} stroke="currentColor" stroke-opacity="0.35" stroke-dasharray="2 3" />}
      {pts.length > 1 && <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.m).toFixed(1)},${Y(p.v).toFixed(1)}`).join('')} fill="none" stroke={forPrint ? '#e0457b' : 'var(--accent2)'} stroke-width="2.4" stroke-linejoin="round" />}
      {pts.map((p, i) => (
        <circle key={i} cx={X(p.m)} cy={Y(p.v)} r="4.5" fill={forPrint ? '#e0457b' : 'var(--accent2)'} stroke={forPrint ? '#fff' : 'var(--bg)'} stroke-width="1.5" class={forPrint ? '' : 'pt'} style={forPrint ? undefined : { animationDelay: `${300 + i * 60}ms` }} />
      ))}
    </svg>
  );
}

export function GrowthPanel() {
  const s = useStore();
  const [measure, setMeasure] = useState('weight');
  const { baby, growth } = s;
  const sorted = growth.slice().sort((a, b) => b.t - a.t);
  const latest = sorted.find((e) => e[measure]);
  const c = latest ? centileOf(measure, baby.sex, baby.birth, latest.t, latest[measure]) : null;
  const flags = growthFlags(growth, measure, baby.sex, baby.birth);
  const due = growthDue(s);
  return (
    <Board id="growth" title="Growth">
      {!baby.birth && <div key="div" class="alert info"><Icon name="alert" size={20} /><div><b>Add a birthday</b><p>Centiles need {baby.name || 'baby'}'s date of birth.</p><button class="link" onClick={() => openChildEditor(baby)}>Edit child</button></div></div>}
      {!baby.sex && <div key="div-2" class="alert info"><Icon name="alert" size={20} /><div><b>Boy or girl charts?</b><p>Growth charts differ by sex. Until it's set we average both.</p><button class="link" onClick={() => openChildEditor(baby)}>Set in child profile</button></div></div>}
      {due && <div key="div-3" class="alert info pop-in"><span style={{ fontSize: '22px' }}>📏</span><div><b>Time for a new measurement</b><p>{due.never ? 'No measurements yet.' : `Last one was ${fmtDay(due.since)}.`} Reminder every {s.settings.growthReminderDays} days.</p></div></div>}
      <Btn key="btn" class="full" onClick={() => openGrowth()}><Icon name="plus" size={18} /> Add weight / height</Btn>
      <Segmented key="segmented" options={[{ value: 'weight', label: 'Weight' }, { value: 'length', label: 'Height' }, { value: 'head', label: 'Head' }]} value={measure} onChange={setMeasure} />
      <Card class="glow-card" key={measure}>
        <SectionTitle>{MEASURES[measure].label} <span class="muted small">WHO / UK-WHO centiles{baby.sex ? ` · ${baby.sex}` : ''}</span></SectionTitle>
        {latest ? (
          <div class="growth-now">
            <div><div class="big-time">{latest[measure]}<small> {MEASURES[measure].unit}</small></div><div class="muted small">{fmtDate(new Date(latest.t).toISOString().slice(0, 10))}{baby.birth ? ` · at ${fmtAge(baby.birth, latest.t)}` : ''}</div></div>
            {c && <div class="centile-badge bounce-in"><b>{fmtCentile(c.pct)}</b><span>centile</span></div>}
          </div>
        ) : <p class="muted">No {MEASURES[measure].label.toLowerCase()} yet.</p>}
        {baby.birth && (isPro() ? <CentileChart measure={measure} sex={baby.sex} birth={baby.birth} entries={growth} /> : <ProLockCard feature="Centile charts" emoji="📊" text="See their weight, height and head size on the WHO/UK-WHO centile curves." />)}
        <p class="muted small">Shaded bands: 25th–75th, 9th–91st, 2nd–98th centiles. Most babies follow roughly one line; crossing two lines is worth discussing with your health visitor.</p>
      </Card>
      {flags.map((f) => <div class="alert info pop-in" key={f}><Icon name="alert" size={20} /><div><p>{f}</p></div></div>)}
      <Card key="card">
        <SectionTitle>Reminder</SectionTitle>
        <Field label={`Remind me to measure every ${s.settings.growthReminderDays || '—'} days`} hint="0 turns reminders off. Health visitors often suggest monthly up to 6 months, then less often.">
          <Stepper value={s.settings.growthReminderDays} step={7} min={0} max={180} unit="days" onChange={(v) => { updateSettings({ growthReminderDays: +v || 0 }); setTimeout(scheduleGrowthReminder, 50); }} />
          <div class="chips">{[14, 30, 60, 90].map((d) => <button type="button" key={d} class={`chip ${s.settings.growthReminderDays === d ? 'on' : ''}`} onClick={() => { updateSettings({ growthReminderDays: d }); setTimeout(scheduleGrowthReminder, 50); }}>{d === 30 ? 'Monthly' : d === 14 ? '2 weeks' : d === 60 ? '2 months' : '3 months'}</button>)}</div>
        </Field>
      </Card>
      {sorted.length > 0 && (
        <Card class="list-card">
          <SectionTitle>Measurements</SectionTitle>
          {sorted.map((e, i) => (
            <button type="button" class="list-row tinted pop-in" key={e.id} style={{ '--d': `${Math.min(i, 10) * 30}ms`, ...tint('growth') }} onClick={() => openGrowth(e)}>
              <span class="row-ico">📏</span>
              <span class="row-main">
                <span class="row-title">{[e.weight && `${e.weight} kg`, e.length && `${e.length} cm`, e.head && `head ${e.head} cm`].filter(Boolean).join(' · ')}</span>
                <span class="row-sub">{['weight', 'length', 'head'].filter((k) => e[k]).map((k) => `${k === 'length' ? 'height' : k} ${fmtCentile(centileOf(k, baby.sex, baby.birth, e.t, e[k])?.pct)}`).join(' · ')}</span>
              </span>
              <RowTime x={e}>{fmtDay(e.t)}</RowTime>
            </button>
          ))}
        </Card>
      )}
    </Board>
  );
}
