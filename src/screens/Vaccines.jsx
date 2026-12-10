// Health → Vaccines: the NHS schedule for this child, ticked off in one go per appointment.
import { useState, useEffect } from 'preact/hooks';
import { useStore, getState, setState, upsert, uid } from '../lib/store.js';
import { haptic, scheduleReminder, cancelReminder } from '../lib/native.js';
import { Card, Btn, Field, SectionTitle, openSheet, toast, confirmDelete, useNow } from '../ui/kit.jsx';
import { VACCINES, scheduleFor, vaxStatus, doseLabel, needsParacetamol, REACTIONS } from '../lib/vaccines.js';
import { fmtDay, until, ago, HOUR } from '../lib/format.js';

const DAY = 864e5;
const dateIso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const longDate = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const STATE = { missed: ['–', 'Missed'], done: ['✓', 'Done'], part: ['◐', 'Part done'], due: ['💉', 'Due now'], overdue: ['⚠️', 'Overdue'], upcoming: ['', 'Coming up'] };

/** Which appointments to list: everything given or due, the next few, and only this or next season's flu. */
function shown(list, now = Date.now()) {
  const nextIdx = list.findIndex((a) => a.state !== 'done' && !a.flu);
  return list.filter((a, i) => {
    if (a.flu) return a.state === 'done' || (a.due < now + 300 * DAY && a.due > now - 200 * DAY);
    return a.state !== 'upcoming' || i <= nextIdx + 2;
  });
}

export function VaccinesPanel() {
  const s = useStore();
  useNow(60 * 60e3);
  const given = s.vaccines || [];
  const birth = s.baby.birth;
  const who = s.baby.name || 'Baby';
  const list = vaxStatus(birth, given);
  const [all, setAll] = useState(false);
  const live = (a) => !a.flu || a.due > Date.now() - 200 * DAY;   // last year's flu season is gone, not overdue
  const next = list.find((a) => live(a) && a.state !== 'done' && a.state !== 'upcoming') || list.find((a) => a.state === 'upcoming');
  const behind = list.filter((a) => !a.flu && a.state !== 'done' && a.state !== 'upcoming' && a !== next);
  // a nudge two weeks before the next one, in case the GP's letter goes astray
  useEffect(() => {
    if (!next || next.state === 'done') return;
    const key = `vax-${s.baby.id}-${next.key}`;
    const at = next.due - 14 * DAY + 10 * HOUR - new Date(next.due).getHours() * HOUR;
    if (at > Date.now()) scheduleReminder(key, at, `💉 ${who}'s ${next.label} jabs are due soon`, `Due around ${longDate(next.due)}. Your GP surgery usually gets in touch – if not, give them a ring to book.`);
  }, [next?.key]);
  if (!birth) return <Card><p class="muted">Add {who}'s birthday (More → {who}) to see which vaccines are due when.</p></Card>;
  const rows = all ? list : shown(list);
  const extras = given.filter((g) => VACCINES[g.v]?.extra);
  return (
    <>
      {next && (
        <Card class={`vax-next ${next.state}`}>
          <div class="vax-next-head">
            <span class="vax-big">💉</span>
            <div class="grow">
              <div class="muted small">{next.state === 'upcoming' ? 'Next jabs' : next.state === 'overdue' ? 'Overdue – ask your GP to catch up' : 'Due now'}</div>
              <b>{next.label}{next.flu ? '' : ' jabs'}</b>
              <div class="muted small">{next.state === 'upcoming' ? `Around ${longDate(next.due)} · ${until(next.due)}` : `Was due ${longDate(next.due)}`}</div>
            </div>
          </div>
          <div class="vax-shots">{next.shots.map((x) => <span key={x.id} class="vax-chip">{VACCINES[x.v].name}{x.dose ? ` · ${doseLabel(x)}` : ''}</span>)}</div>
          <Btn class="full" onClick={() => openAppt(next.key)}>✓ Log these jabs</Btn>
        </Card>
      )}
      {behind.length > 0 && (
        <Card>
          <p class="small">Started using EveryCoo after some jabs? Mark the {behind.length + (next && !next.flu && next.state !== 'upcoming' ? 1 : 0)} earlier appointments as done in one go – dates are set to when each was due, and you can change any of them.</p>
          <Btn kind="secondary" class="full" onClick={() => catchUp(list)}>✓ Mark earlier jabs as done</Btn>
        </Card>
      )}
      <Card class="list-card">
        <SectionTitle>{who}'s vaccines</SectionTitle>
        {rows.map((a) => (
          <button type="button" key={a.key} class={`list-row vax-row ${a.state}`} onClick={() => openAppt(a.key)}>
            <span class="row-ico">{STATE[a.state][0] || '🗓️'}</span>
            <span class="row-main">
              <span class="row-title">{a.label}</span>
              <span class="row-sub">{a.shots.map((x) => VACCINES[x.v].name.replace(/ vaccine$/, '')).join(' · ')}</span>
            </span>
            <span class={`vax-state ${a.state}`}>{a.state === 'done' ? givenOn(given, a) : a.state === 'upcoming' ? fmtShort(a.due) : STATE[a.state][1]}</span>
          </button>
        ))}
        <button type="button" class="link small" onClick={() => setAll(!all)}>{all ? 'Show less' : 'Show the whole schedule (to age 14)'}</button>
      </Card>
      <Card>
        <SectionTitle>Extra vaccines</SectionTitle>
        <p class="muted small">Some babies are also offered the BCG (TB) or hepatitis B vaccine – your midwife or GP will say if so.</p>
        {extras.map((g) => <div key={g.id} class="dock-row"><span class="row-ico">💉</span><b class="grow">{VACCINES[g.v].name}</b><span class="muted small">{fmtShort(g.t)}</span><button type="button" class="mini-btn" aria-label="Remove" onClick={() => confirmDelete('Remove this vaccine?', () => setState((st) => ({ vaccines: (st.vaccines || []).filter((x) => x.id !== g.id) })))}>✕</button></div>)}
        <div class="grid2">
          <Btn kind="secondary" onClick={() => logExtra('bcg')}>＋ BCG (TB)</Btn>
          <Btn kind="secondary" onClick={() => logExtra('hepb')}>＋ Hepatitis B</Btn>
        </div>
      </Card>
      <p class="muted small center">Based on the NHS vaccination schedule for England, with links to official NHS guidance. EveryCoo is a personal tracker, not medical advice – always check with your GP, health visitor or NHS 111.</p>
    </>
  );
}

const fmtShort = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : '2-digit' });
function givenOn(given, a) {
  const g = given.find((x) => x.vid === a.shots[0].id) || given.find((x) => x.vid?.startsWith(`${a.key}:`));
  return g ? `✓ ${fmtShort(g.t)}` : '✓';
}

function catchUp(list) {
  const now = Date.now();
  const past = list.filter((a) => !a.flu && a.state !== 'done' && a.due <= now);
  haptic('success');
  setState((st) => {
    const have = new Set((st.vaccines || []).map((g) => g.vid));
    const add = past.flatMap((a) => a.shots.filter((x) => !have.has(x.id)).map((x) => ({ id: uid(), vid: x.id, v: x.v, dose: x.dose, t: a.due, assumed: true })));
    return { vaccines: [...(st.vaccines || []), ...add].sort((p, q) => q.t - p.t) };
  });
  toast(`${past.length} appointment${past.length === 1 ? '' : 's'} marked as done`, 'ok');
}

function logExtra(v) {
  haptic('success');
  upsert('vaccines', { vid: `extra:${v}:${uid()}`, v, dose: 0, t: Date.now() }, 't');
  toast(`${VACCINES[v].name} logged`, 'ok');
}

/** One appointment: tick what was given, when, and how they took it. */
export function openAppt(key) {
  const s = getState();
  const a = scheduleFor(s.baby.birth).find((x) => x.key === key);
  if (!a) return;
  openSheet(({ close }) => <ApptSheet appt={a} close={close} />, { title: `${a.label}${a.flu ? '' : ' jabs'}` });
}

function ApptSheet({ appt, close }) {
  const s = useStore();
  const given = s.vaccines || [];
  const mine = (id) => given.find((g) => g.vid === id);
  const first = appt.shots.map((x) => mine(x.id)).find(Boolean);
  const [ticked, setTicked] = useState(() => Object.fromEntries(appt.shots.map((x) => [x.id, first ? !!mine(x.id) : true])));
  const [date, setDate] = useState(dateIso(first?.t || (appt.due < Date.now() - 28 * DAY ? appt.due : Date.now())));
  const [where, setWhere] = useState(first?.where || (appt.key === '12y' || appt.key === '14y' || appt.flu ? 'School' : 'GP surgery'));
  const [reaction, setReaction] = useState(first?.reaction || []);
  const [note, setNote] = useState(first?.note || '');
  const save = () => {
    const t = fromIso(date);
    if (t > Date.now() + DAY) { toast("That date hasn't happened yet", 'warn'); return; }
    haptic('success');
    setState((st) => {
      const keep = (st.vaccines || []).filter((g) => !appt.shots.some((x) => x.id === g.vid));
      const add = appt.shots.filter((x) => ticked[x.id]).map((x) => ({ ...(mine(x.id) || {}), id: mine(x.id)?.id || uid(), vid: x.id, v: x.v, dose: x.dose, t, where, reaction, note }));
      return { vaccines: [...keep, ...add].sort((p, q) => q.t - p.t) };
    });
    const n = appt.shots.filter((x) => ticked[x.id]).length;
    toast(n ? `💉 ${n} vaccine${n === 1 ? '' : 's'} logged – well done ${s.baby.name || 'little one'}` : 'Cleared', 'ok');
    close();
    if (n && needsParacetamol(appt.key) && t > Date.now() - DAY) setTimeout(() => openParacetamol(), 350);
  };
  return (
    <div class="form">
      <p class="muted small">Due around {longDate(appt.due)}. Tick everything they had.</p>
      {appt.shots.map((x) => {
        const v = VACCINES[x.v];
        return (
          <button type="button" key={x.id} class={`vax-tick ${ticked[x.id] ? 'on' : ''}`} onClick={() => { haptic('light'); setTicked({ ...ticked, [x.id]: !ticked[x.id] }); }}>
            <span class="bag-tick">{ticked[x.id] ? '✓' : ''}</span>
            <span class="grow"><b>{v.name}</b>{x.dose ? <span class="muted"> · {doseLabel(x)}</span> : ''}<small class="muted">Protects against {v.protects} · {v.how}</small></span>
            <a class="vax-info" href={v.url} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} aria-label={`About the ${v.name} on the NHS website`}>ⓘ</a>
          </button>
        );
      })}
      <div class="grid2">
        <Field label="Given on"><input class="input" type="date" value={date} max={dateIso(Date.now())} onInput={(e) => setDate(e.currentTarget.value)} /></Field>
        <Field label="Where"><input class="input" value={where} onInput={(e) => setWhere(e.currentTarget.value)} /></Field>
      </div>
      <Field label="How did they take it?">
        <div class="chips">{REACTIONS.map((r) => <button type="button" key={r.value} class={`chip ${reaction.includes(r.value) ? 'on' : ''}`} onClick={() => setReaction(r.value === 'none' ? ['none'] : reaction.includes(r.value) ? reaction.filter((x) => x !== r.value) : [...reaction.filter((x) => x !== 'none'), r.value])}>{r.emoji} {r.label}</button>)}</div>
      </Field>
      <Field label="Notes"><input class="input" value={note} placeholder="Batch numbers, which leg, anything to remember" onInput={(e) => setNote(e.currentTarget.value)} /></Field>
      {needsParacetamol(appt.key) && <p class="small vax-tip">💊 After the MenB vaccine at 8 and 12 weeks, the NHS advises 3 doses of infant paracetamol. We'll walk you through it after saving.</p>}
      <Btn class="full" onClick={save}>Save</Btn>
    </div>
  );
}

/** The NHS's 3-dose paracetamol plan after MenB, with reminders for doses 2 and 3. */
export function openParacetamol() {
  openSheet(({ close }) => <ParaSheet close={close} />, { title: 'Paracetamol after MenB' });
}
function ParaSheet({ close }) {
  const s = useStore();
  const med = (s.meds || []).find((m) => !m.deleted && /paracetamol|calpol/i.test(m.name));
  const who = s.baby.name || 'baby';
  const remind = () => {
    haptic('success');
    const now = Date.now();
    [1, 2].forEach((i) => {
      cancelReminder(`menb-para-${s.baby.id}-${i}`);
      scheduleReminder(`menb-para-${s.baby.id}-${i}`, now + i * 4.5 * HOUR, `💊 Paracetamol dose ${i + 1} of 3 for ${who}`, `${i === 1 ? 'The 2nd' : 'The 3rd and last'} dose after the MenB jab is due now (4 to 6 hours after the last one). Log it in EveryCoo so the gap is checked.`);
    });
    toast('Reminders set for doses 2 and 3 (in about 4½ and 9 hours)', 'ok');
  };
  return (
    <div class="form">
      <p>To help prevent a high temperature after the MenB jab, the NHS recommends 3 doses of infant paracetamol:</p>
      <ol class="vax-steps">
        <li><b>1st dose</b> as soon as possible after the jab</li>
        <li><b>2nd dose</b> 4 to 6 hours later</li>
        <li><b>3rd dose</b> 4 to 6 hours after that</li>
      </ol>
      <p class="muted small">Leave at least 4 hours between doses and no more than 4 doses in 24 hours. Call 111 or your GP if they're under 3 months with a temperature of 38°C or more, or still have a high temperature 48 hours after the jab.</p>
      {med
        ? <Btn class="full" onClick={() => { close(); import('./Meds.jsx').then((m) => m.openDose(med.id)); }}>💊 Log the 1st dose of {med.name}</Btn>
        : <p class="muted small">Add infant paracetamol in Health → Medicine to log the doses and have the gap checked.</p>}
      <Btn kind="secondary" class="full" onClick={remind}>⏰ Remind me for doses 2 and 3</Btn>
      <a class="link small center" href={VACCINES.menb.url} target="_blank" rel="noopener">More on the NHS website</a>
    </div>
  );
}

/** Today → Coming up: jabs due in the next fortnight (or overdue). */
export function VaccineDueCard() {
  const s = useStore();
  if (!s.baby.birth) return null;
  const now = Date.now();
  const a = vaxStatus(s.baby.birth, s.vaccines || []).find((x) => x.state !== 'done' && x.due < now + 14 * DAY && x.due > now - 120 * DAY && !x.flu);
  if (!a) return null;
  return (
    <Card class="occ-card pop-in" onClick={() => openAppt(a.key)}>
      <span class="occ-emoji">💉</span>
      <div class="grow">
        <b>{a.label} jabs {a.due > now ? until(a.due) : 'due'}</b>
        <div class="muted small">{a.shots.map((x) => VACCINES[x.v].name.replace(/ vaccine$/, '')).join(' · ')} · tap to log</div>
      </div>
    </Card>
  );
}
