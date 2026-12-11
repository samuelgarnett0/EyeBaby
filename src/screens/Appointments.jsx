// Doctor's, health visitor, hospital and jab appointments – with reminders,
import { tint } from '../lib/emojiTint.js';
import { Board } from '../ui/Board.jsx';
// a "questions to ask" list and somewhere to jot down what was said.
import { useState } from 'preact/hooks';
import { getState, useStore, upsert, remove, uid } from '../lib/store.js';
import { fmtTime, fmtDay, fmtDateTime, until, DAY } from '../lib/format.js';
import { haptic, scheduleReminder, cancelReminder } from '../lib/native.js';
import { Card, SectionTitle, Btn, Field, Chips, Empty, openSheet, toast, confirmDelete, useNow } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { TimeRow } from './feedForms.jsx';

export const APPT_KINDS = [
  { value: 'gp', label: 'GP', icon: '🩺' },
  { value: 'hv', label: 'Health visitor', icon: '👩‍⚕️' },
  { value: 'jabs', label: 'Vaccinations', icon: '💉' },
  { value: 'hospital', label: 'Hospital / consultant', icon: '🏥' },
  { value: 'review', label: '6–8 week / review', icon: '📋' },
  { value: 'dentist', label: 'Dentist', icon: '🦷' },
  { value: 'eyes', label: 'Eyes / hearing', icon: '👂' },
  { value: 'other', label: 'Other', icon: '📅' },
];
const kindOf = (v) => APPT_KINDS.find((k) => k.value === v) || APPT_KINDS[APPT_KINDS.length - 1];
export const apptTitle = (a) => a.title?.trim() || kindOf(a.kind).label;

const REMINDERS = [
  { value: 1440, label: 'Day before' },
  { value: 120, label: '2 hours' },
  { value: 60, label: '1 hour' },
  { value: 30, label: '30 min' },
];

function nextHour() { const d = new Date(Date.now() + DAY); d.setMinutes(0, 0, 0); d.setHours(10); return d.getTime(); }

export function scheduleAppt(a, childName = getState().baby.name) {
  REMINDERS.forEach((r) => cancelReminder(`appt:${a.id}:${r.value}`));
  if (a.done || a.t < Date.now()) return;
  const who = childName ? `${childName}'s ` : '';
  (a.remind || []).forEach((m) => {
    const when = m >= 1440 ? `tomorrow at ${fmtTime(a.t)}` : `at ${fmtTime(a.t)}`;
    scheduleReminder(`appt:${a.id}:${m}`, a.t - m * 60e3, `${kindOf(a.kind).icon} ${who}${apptTitle(a)} ${when}`,
      [a.with, a.place].filter(Boolean).join(' · ') || 'Tap to see your questions to ask');
  });
}

export function openAppt(initial = null) {
  openSheet(({ close }) => <ApptForm initial={initial} close={close} />, { title: initial?.id ? apptTitle(initial) : 'New appointment' });
}

function ApptForm({ initial, close }) {
  const [a, setA] = useState(() => initial || { t: nextHour(), kind: 'gp', with: '', place: '', notes: '', remind: [1440, 60], done: false, outcome: '' });
  const set = (p) => setA((v) => ({ ...v, ...p }));
  const past = a.t < Date.now();
  const save = () => {
    const item = { ...a, id: a.id || uid(), with: a.with.trim(), place: a.place.trim(), notes: a.notes.trim(), outcome: (a.outcome || '').trim() };
    upsert('appts', item, 't');
    scheduleAppt(item);
    haptic('success');
    close();
    toast(initial?.id ? 'Saved' : `📅 Added – ${fmtDateTime(item.t)}`);
  };
  return (
    <div class="form">
      <Field label="What for?"><Chips options={APPT_KINDS.map((k) => ({ value: k.value, label: `${k.icon} ${k.label}` }))} value={a.kind} onChange={(v) => set({ kind: v })} /></Field>
      {a.kind === 'other' && <Field label="Name"><input class="input" value={a.title || ''} placeholder="e.g. Physio" onInput={(e) => set({ title: e.currentTarget.value })} /></Field>}
      <TimeRow label="When" value={a.t} onChange={(v) => set({ t: v })} />
      <div class="grid2">
        <Field label="With (optional)"><input class="input" value={a.with} placeholder="Dr Patel" onInput={(e) => set({ with: e.currentTarget.value })} /></Field>
        <Field label="Where (optional)"><input class="input" value={a.place} placeholder="Surgery" onInput={(e) => set({ place: e.currentTarget.value })} /></Field>
      </div>
      <Field label="Questions to ask / things to mention" hint="Easy to forget in the room – jot them down now.">
        <textarea class="input" rows={3} value={a.notes} placeholder={'Weight gain?\nRash on cheek'} onInput={(e) => set({ notes: e.currentTarget.value })} />
      </Field>
      {!past && !a.done && <Field label="Remind me"><Chips multi options={REMINDERS} value={a.remind || []} onChange={(v) => set({ remind: v })} /></Field>}
      {(past || a.done || initial?.id) && (
        <Field label="What did they say? (optional)">
          <textarea class="input" rows={3} value={a.outcome || ''} placeholder="Weighed 7.2 kg, next check in 2 months" onInput={(e) => set({ outcome: e.currentTarget.value })} />
        </Field>
      )}
      {initial?.id && (
        <button type="button" class={`toggle-chip chip ${a.done ? 'on' : ''}`} onClick={() => set({ done: !a.done })}>{a.done ? '✓ Been' : 'Mark as been'}</button>
      )}
      <div class="row gap">
        {initial?.id && <Btn kind="danger" onClick={() => confirmDelete('Delete this appointment?', () => { scheduleAppt({ ...initial, done: true }); remove('appts', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function ApptRow({ a, i = 0 }) {
  const k = kindOf(a.kind);
  const soon = !a.done && a.t > Date.now() && a.t - Date.now() < 2 * DAY;
  const qs = (a.notes || '').split('\n').filter((x) => x.trim()).length;
  return (
    <button type="button" class="list-row tinted pop-in" style={{ '--d': `${i * 35}ms`, ...tint(k.icon) }} onClick={() => openAppt(a)}>
      <span class="row-ico">{k.icon}</span>
      <span class="row-main">
        <span class="row-title">{apptTitle(a)}{a.done && <span class="tag">been</span>}</span>
        <span class="row-sub">{[a.with, a.place, qs ? `${qs} question${qs > 1 ? 's' : ''}` : '', a.outcome && '📝 notes'].filter(Boolean).join(' · ') || fmtDay(a.t)}</span>
      </span>
      <span class="row-time appt-when">
        <b>{fmtDay(a.t)}</b>
        <small class={soon ? 'warn-txt' : ''}>{fmtTime(a.t)}</small>
      </span>
    </button>
  );
}

export function AppointmentsPanel() {
  const appts = useStore((s) => s.appts || []);
  useNow(60e3);
  const now = Date.now();
  const upcoming = appts.filter((a) => !a.done && a.t > now - 2 * 3600e3).sort((x, y) => x.t - y.t);
  const past = appts.filter((a) => !upcoming.includes(a)).sort((x, y) => y.t - x.t);
  return (
    <Board id="health-appts" title="Appointments">
      <Btn key="btn" class="full" onClick={() => openAppt()}><Icon name="plus" size={18} /> Add appointment</Btn>
      {upcoming.length > 0 && (
        <Card class="list-card">
          <SectionTitle>Coming up</SectionTitle>
          {upcoming.map((a, i) => <ApptRow key={a.id} a={a} i={i} />)}
        </Card>
      )}
      {upcoming[0]?.notes && (
        <Card class="appt-qs">
          <SectionTitle>Questions for {fmtDay(upcoming[0].t).toLowerCase()}'s {apptTitle(upcoming[0])}</SectionTitle>
          <ul>{upcoming[0].notes.split('\n').filter((x) => x.trim()).map((q, i) => <li key={i}>{q}</li>)}</ul>
        </Card>
      )}
      {past.length > 0 && (
        <Card class="list-card">
          <SectionTitle>Been</SectionTitle>
          {past.slice(0, 40).map((a, i) => <ApptRow key={a.id} a={a} i={i} />)}
        </Card>
      )}
      {!appts.length && <Empty key="empty" icon="🩺" text="Doctor's, health visitor, jabs or hospital – add them here for reminders and a list of questions to ask." />}
    </Board>
  );
}

// Home screen: appointments in the next week.
export function UpcomingApptCard({ size = 'normal' }) {
  const appts = useStore((s) => s.appts || []);
  useNow(60e3);
  const now = Date.now();
  const soon = appts.filter((a) => !a.done && a.t > now - 3600e3 && a.t - now < (size === 'big' ? 21 : 7) * DAY).sort((x, y) => x.t - y.t).slice(0, size === 'compact' ? 1 : size === 'big' ? 8 : 3);
  if (!soon.length) return null;
  return (
    <>
      {soon.map((a) => (
        <Card key={a.id} class="occ-card appt-card glow-card pop-in" onClick={() => openAppt(a)}>
          <span class="occ-emoji">{kindOf(a.kind).icon}</span>
          <div class="grow">
            <b>{apptTitle(a)} · {fmtDay(a.t)} {fmtTime(a.t)}</b>
            <div class="muted small">{[a.t > now ? until(a.t) : 'now', a.with, a.place].filter(Boolean).join(' · ')}</div>
          </div>
          <Icon name="chevron" size={18} />
        </Card>
      ))}
    </>
  );
}
