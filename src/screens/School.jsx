// School & nursery: today at a glance, a calendar, days & times, holidays, days off, and the bag checklist
// with a night-before reminder or a morning alarm.
import { useState } from 'preact/hooks';
import { registerPlugin } from '@capacitor/core';
import { Board } from '../ui/Board.jsx';
import { useStore, getState } from '../lib/store.js';
import { haptic, isNative } from '../lib/native.js';
import { Card, Btn, Field, Segmented, Toggle, SectionTitle, openSheet, toast, confirmDelete, useNow } from '../ui/kit.jsx';
import { ChildChip } from './Children.jsx';
import {
  WD, WD_LONG, SCHOOL_TIMES, NURSERY_TIMES, SUGGESTIONS, ABSENCE, HOLIDAY_KINDS, BANK_HOLIDAYS,
  iso, fromIso, addDays, atTime, dayInfo, nextIn, itemsFor, prepDay, attendance, yearStart, isSchoolAge,
  defaultSchool, updateSchool, toggleChecked,
} from '../lib/school.js';

const Clock = isNative ? registerPlugin('ClockAlarm') : null;
const uid = () => Math.random().toString(36).slice(2, 10);
const where = (sc) => (sc.type === 'nursery' ? 'nursery' : 'school');
const dayLabel = (info) => {
  const t = iso(new Date());
  if (info.iso === t) return 'Today';
  if (info.iso === iso(addDays(new Date(), 1))) return 'Tomorrow';
  return info.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
};
const shortDate = (k) => fromIso(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

/** This child's settings, made up on first visit from their age. */
function useSchool() {
  const s = useStore();
  return { s, sc: s.baby.school || null, id: s.baby.id, who: s.baby.name || 'Baby' };
}

// ---------- the page ----------
export function SchoolScreen() {
  const { s, sc, id, who } = useSchool();
  useNow(60e3);
  if (!sc) return <Setup />;
  return (
    <div class="screen">
      <header class="screen-head"><h1>{sc.name || (sc.type === 'nursery' ? 'Nursery' : 'School')}</h1><ChildChip /></header>
      <Board id="school" title="School">
        <TodayCard key="today" sc={sc} id={id} who={who} />
        <CalendarCard key="calendar" sc={sc} id={id} />
        <ChecklistCard key="checklist" sc={sc} id={id} />
        <RemindersCard key="reminders" sc={sc} id={id} who={who} />
        <DaysCard key="days" sc={sc} id={id} />
        <HolidaysCard key="holidays" sc={sc} id={id} />
        <AbsenceCard key="absences" sc={sc} id={id} />
      </Board>
    </div>
  );
}

function Setup() {
  const { s, id, who } = useSchool();
  const age = isSchoolAge(s.baby.birth);
  const start = (type) => {
    haptic('success');
    updateSchool(id, (sc0) => {
      const base = defaultSchool(s.baby);
      if (type === base.type) return base;
      const days = {};
      for (let d = 0; d < 7; d++) days[d] = type === 'school' ? { on: d >= 1 && d <= 5, ...SCHOOL_TIMES } : { on: false, ...NURSERY_TIMES };
      return { ...base, type, days, checklist: defaultSchool({ birth: type === 'school' ? '2000-01-01' : '' }).checklist };
    });
  };
  return (
    <div class="screen">
      <header class="screen-head"><h1>School & nursery</h1><ChildChip /></header>
      <Card class="school-setup">
        <div class="school-hero">🎒</div>
        <p>Keep {who}'s days and times, holidays and days off in one place – and never forget the wellies again.</p>
        <p class="muted small">{age ? `${who} is school age, so we'll start with a typical school week (Mon–Fri, ${SCHOOL_TIMES.in}–${SCHOOL_TIMES.out}). You can change any of it.` : `Before school, most children's days vary – pick the days ${who} goes and the times for each.`}</p>
        <div class="grid2">
          <Btn kind={age ? 'primary' : 'secondary'} onClick={() => start('school')}>🏫 School</Btn>
          <Btn kind={age ? 'secondary' : 'primary'} onClick={() => start('nursery')}>🧸 Nursery / childminder</Btn>
        </div>
      </Card>
    </div>
  );
}

// ---------- today / next day ----------
function TodayCard({ sc, id, who }) {
  const now = Date.now();
  const today = dayInfo(sc, new Date());
  const prep = prepDay(sc, now);
  const nextHoliday = today.holiday;
  return (
    <Card title="Today">
      {today.school && !today.absence ? (
        <div class="school-now">
          <span class="school-big">🏫</span>
          <div class="grow">
            <b>{where(sc) === 'nursery' ? 'Nursery' : 'School'} today</b>
            <div class="muted small">In by {today.slot.in} · pick up {today.slot.out}{now > atTime(today.date, today.slot.out) ? ' · done for the day ✨' : ''}</div>
          </div>
        </div>
      ) : (
        <div class="school-now">
          <span class="school-big">{today.absence ? ABSENCE.find((a) => a.value === today.absence.reason)?.emoji || '🏠' : nextHoliday ? '🌴' : '🏠'}</span>
          <div class="grow">
            <b>{today.absence ? `Off today – ${ABSENCE.find((a) => a.value === today.absence.reason)?.label.toLowerCase() || 'day off'}` : nextHoliday ? nextHoliday.label : `No ${where(sc)} today`}</b>
            <div class="muted small">{prep ? `Next: ${dayLabel(prep).toLowerCase()} at ${prep.slot.in}` : 'No days set yet – add them below'}</div>
          </div>
        </div>
      )}
      {today.events.map((e) => <div key={e.id} class="school-event">⭐ {e.label}</div>)}
      {prep && <BagList sc={sc} id={id} info={prep} />}
      {today.school && !today.absence && <button type="button" class="link small" onClick={() => openDay(id, today.iso)}>{who} is off sick today?</button>}
    </Card>
  );
}

/** The ticks for one day's bag. */
function BagList({ sc, id, info }) {
  const items = itemsFor(sc, info);
  const done = sc.checked?.[info.iso] || [];
  if (!items.length) return <p class="muted small">Nothing on the checklist for {dayLabel(info).toLowerCase()}.</p>;
  const all = items.every((x) => done.includes(x.id));
  return (
    <div class="bag">
      <div class="bag-head"><b>{all ? '✅ All packed' : `Ready for ${dayLabel(info).toLowerCase()}?`}</b><span class="muted small">{items.filter((x) => done.includes(x.id)).length}/{items.length}</span></div>
      {info.events.map((e) => <div key={e.id} class="school-event">⭐ {e.label}</div>)}
      <div class="bag-items">
        {items.map((x) => (
          <button type="button" key={x.id} class={`bag-item ${done.includes(x.id) ? 'on' : ''}`} onClick={() => { haptic('light'); toggleChecked(id, info.iso, x.id); }}>
            <span class="bag-tick">{done.includes(x.id) ? '✓' : ''}</span><span>{x.emoji}</span><span class="grow">{x.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Quick log "School bag": the checklist for the next day in. */
export function openSchoolBag() {
  const s = getState();
  const sc = s.baby.school;
  if (!sc) { import('../lib/nav.js').then((m) => m.navigate('school')); return; }
  const info = prepDay(sc);
  if (!info) { toast(`No ${where(sc)} days coming up`, 'warn'); return; }
  openSheet(() => <BagSheet />, { title: `${s.baby.name || 'Baby'}'s bag` });
}
function BagSheet() {
  const { sc, id } = useSchool();
  const info = prepDay(sc);
  return <div class="form">{info ? <BagList sc={sc} id={id} info={info} /> : <p class="muted">No days coming up.</p>}</div>;
}

/** Today screen: a small card when there's school today or tomorrow. */
export function SchoolTodayCard() {
  const s = useStore();
  useNow(60e3);
  const sc = s.baby.school;
  if (!sc || !s.settings.features?.school) return null;
  const info = prepDay(sc);
  if (!info || info.date - new Date(new Date().setHours(0, 0, 0, 0)) > 1.5 * 864e5) return null;
  const items = itemsFor(sc, info);
  const done = sc.checked?.[info.iso] || [];
  const left = items.filter((x) => !done.includes(x.id));
  return (
    <Card class="occ-card pop-in" onClick={openSchoolBag}>
      <span class="occ-emoji">🎒</span>
      <div class="grow">
        <b>{dayLabel(info)}: {where(sc)} {info.slot.in}–{info.slot.out}</b>
        <div class="muted small">{[...info.events.map((e) => `⭐ ${e.label}`), left.length ? `Pack: ${left.map((x) => x.label).join(', ')}` : items.length ? '✅ All packed' : ''].filter(Boolean).join(' · ')}</div>
      </div>
    </Card>
  );
}

// ---------- calendar ----------
function CalendarCard({ sc, id }) {
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d; });
  const first = new Date(month);
  const lead = (first.getDay() + 6) % 7;      // weeks start on Monday
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1))];
  const today = iso(new Date());
  const move = (n) => { haptic('light'); setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1)); };
  return (
    <Card title="Calendar">
      <div class="cal-head">
        <button type="button" class="mini-btn" onClick={() => move(-1)} aria-label="Previous month">◀</button>
        <b>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
        <button type="button" class="mini-btn" onClick={() => move(1)} aria-label="Next month">▶</button>
      </div>
      <div class="cal-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={`h${i}`} class="cal-wd">{d}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const info = dayInfo(sc, d);
          const cls = [info.absence ? 'off' : info.holiday ? 'hol' : info.school ? 'in' : '', info.iso === today ? 'today' : ''].join(' ');
          return (
            <button type="button" key={info.iso} class={`cal-day ${cls}`} onClick={() => openDay(id, info.iso)}>
              {d.getDate()}{info.events.length > 0 && <i class="cal-star">★</i>}
            </button>
          );
        })}
      </div>
      <div class="cal-key"><span class="in">In</span><span class="hol">Holiday</span><span class="off">Off</span><span>★ Event</span></div>
    </Card>
  );
}

/** One day: mark them off, add an event, or a one-off holiday. */
function openDay(id, key) {
  openSheet(({ close }) => <DaySheet id={id} dayKey={key} close={close} />, { title: shortDate(key) });
}
function DaySheet({ id, dayKey, close }) {
  const { sc } = useSchool();
  const info = dayInfo(sc, dayKey);
  const [ev, setEv] = useState('');
  const [note, setNote] = useState(info.absence?.note || '');
  const setAbsence = (reason) => {
    haptic('medium');
    updateSchool(id, (x) => ({ ...x, absences: [...(x.absences || []).filter((a) => a.date !== dayKey), ...(reason ? [{ id: uid(), date: dayKey, reason, note }] : [])] }));
    if (reason) toast(`Marked off – ${ABSENCE.find((a) => a.value === reason).label.toLowerCase()}`, 'ok');
  };
  const addEvent = (label) => { if (!label.trim()) return; haptic('success'); updateSchool(id, (x) => ({ ...x, events: [...(x.events || []), { id: uid(), date: dayKey, label: label.trim() }] })); setEv(''); };
  const delEvent = (eid) => updateSchool(id, (x) => ({ ...x, events: x.events.filter((e) => e.id !== eid) }));
  const oneOff = () => { haptic('light'); updateSchool(id, (x) => ({ ...x, holidays: [...(x.holidays || []), { id: uid(), start: dayKey, end: dayKey, label: 'INSET day' }] })); };
  return (
    <div class="form">
      <p class="muted">{info.holiday ? `🌴 ${info.holiday.label}` : info.school ? `${where(sc) === 'nursery' ? 'Nursery' : 'School'} day · ${info.slot.in}–${info.slot.out}` : `Not a ${where(sc)} day`}</p>
      {info.school && (
        <Field label={info.absence ? 'Off this day' : 'Not going in?'}>
          <div class="chips">
            {ABSENCE.map((a) => <button type="button" key={a.value} class={`chip ${info.absence?.reason === a.value ? 'on' : ''}`} onClick={() => setAbsence(info.absence?.reason === a.value ? null : a.value)}>{a.emoji} {a.label}</button>)}
          </div>
          {info.absence && <input class="input" placeholder="Note (e.g. temperature, called school at 8)" value={note} onInput={(e) => setNote(e.currentTarget.value)} onBlur={() => updateSchool(id, (x) => ({ ...x, absences: x.absences.map((a) => (a.date === dayKey ? { ...a, note } : a)) }))} />}
        </Field>
      )}
      <Field label="Events" hint="Non-uniform day, trip, sports day, parents' evening… Shown in reminders.">
        {info.events.map((e) => <div key={e.id} class="dock-row"><span class="row-ico">⭐</span><b class="grow">{e.label}</b><button type="button" class="mini-btn" onClick={() => delEvent(e.id)} aria-label="Remove">✕</button></div>)}
        <div class="row-flex"><input class="input grow" value={ev} placeholder="Add an event" onInput={(e) => setEv(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && addEvent(ev)} /><Btn onClick={() => addEvent(ev)} disabled={!ev.trim()}>Add</Btn></div>
        <div class="chips">{['Non-uniform day', 'School trip', 'Sports day', "Parents' evening", 'World Book Day', 'Photo day'].map((l) => <button type="button" key={l} class="chip" onClick={() => addEvent(l)}>{l}</button>)}</div>
      </Field>
      {info.school && <Btn kind="ghost" class="full" onClick={oneOff}>🏫 Closed this day (INSET / one-off)</Btn>}
      <Btn class="full" onClick={close}>Done</Btn>
    </div>
  );
}

// ---------- checklist ----------
function ChecklistCard({ sc, id }) {
  const edit = (it) => openSheet(({ close }) => <ItemSheet id={id} it={it} close={close} />, { title: it ? 'Checklist item' : 'Add to the checklist' });
  return (
    <Card title="Checklist">
      <SectionTitle action={<button type="button" class="foot-pill" onClick={() => edit(null)}>＋ Add</button>}>Bag checklist</SectionTitle>
      {(sc.checklist || []).length === 0 && <p class="muted small">Add what needs packing – lunch, PE kit, wellies…</p>}
      {(sc.checklist || []).map((x) => (
        <button type="button" key={x.id} class="list-row" onClick={() => edit(x)}>
          <span class="row-ico">{x.emoji}</span>
          <span class="row-main"><span class="row-title">{x.label}</span><span class="row-sub">{x.days?.length ? x.days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WD[d]).join(', ') : 'Every day'}</span></span>
        </button>
      ))}
    </Card>
  );
}
function ItemSheet({ id, it, close }) {
  const { sc } = useSchool();
  const [label, setLabel] = useState(it?.label || '');
  const [emoji, setEmoji] = useState(it?.emoji || '🎒');
  const [days, setDays] = useState(it?.days || []);
  const onDays = [1, 2, 3, 4, 5, 6, 0].filter((d) => sc.days?.[d]?.on);
  const save = () => {
    if (!label.trim()) { toast('Give it a name', 'warn'); return; }
    haptic('success');
    const item = { id: it?.id || uid(), label: label.trim(), emoji, days };
    updateSchool(id, (x) => ({ ...x, checklist: it ? x.checklist.map((c) => (c.id === it.id ? item : c)) : [...(x.checklist || []), item] }));
    close();
  };
  const del = () => confirmDelete(`Remove ${it.label}?`, () => { updateSchool(id, (x) => ({ ...x, checklist: x.checklist.filter((c) => c.id !== it.id) })); close(); });
  return (
    <div class="form">
      {!it && <div class="chips">{SUGGESTIONS.filter((x) => !(sc.checklist || []).some((c) => c.label === x.label)).map((x) => <button type="button" key={x.label} class={`chip ${label === x.label ? 'on' : ''}`} onClick={() => { setLabel(x.label); setEmoji(x.emoji); }}>{x.emoji} {x.label}</button>)}</div>}
      <Field label="Item"><div class="row-flex"><input class="input emoji-in" value={emoji} maxLength={4} onInput={(e) => setEmoji(e.currentTarget.value)} /><input class="input grow" value={label} placeholder="e.g. PE kit" onInput={(e) => setLabel(e.currentTarget.value)} /></div></Field>
      <Field label="Which days?" hint={days.length ? 'Only on these days' : 'Every day they go in'}>
        <div class="chips">
          <button type="button" class={`chip ${!days.length ? 'on' : ''}`} onClick={() => setDays([])}>Every day</button>
          {(onDays.length ? onDays : [1, 2, 3, 4, 5]).map((d) => <button type="button" key={d} class={`chip ${days.includes(d) ? 'on' : ''}`} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>{WD[d]}</button>)}
        </div>
      </Field>
      <Btn class="full" onClick={save}>{it ? 'Save' : 'Add to checklist'}</Btn>
      {it && <Btn kind="ghost" class="full" onClick={del}>Remove</Btn>}
    </div>
  );
}

// ---------- reminders ----------
function RemindersCard({ sc, id, who }) {
  const r = sc.remind || {};
  const set = (p) => updateSchool(id, (x) => ({ ...x, remind: { ...(x.remind || {}), ...p } }));
  const alarm = async () => {
    const [h, m] = (r.morningAt || '07:15').split(':').map(Number);
    const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => sc.days?.[d]?.on);
    if (!Clock) { toast('Alarms are set in the Android app', 'warn'); return; }
    try { await Clock.set({ hour: h, minute: m, days, message: `${who}: ${where(sc)} – check the bag in EveryCoo` }); set({ alarmSet: `${r.morningAt}|${days.join()}` }); }
    catch (e) { toast(e.message, 'warn'); }
  };
  return (
    <Card title="Reminders">
      <SectionTitle>Reminders</SectionTitle>
      <Toggle label="The night before" sub="What to pack for tomorrow, and any events" value={!!r.night} onChange={(v) => set({ night: v })} />
      {r.night && <Field label="At"><input class="input" type="time" value={r.nightAt || '19:30'} onInput={(e) => set({ nightAt: e.currentTarget.value })} /></Field>}
      <Field label="In the morning">
        <Segmented small options={[{ value: 'off', label: 'Off' }, { value: 'notify', label: 'Notification' }, { value: 'alarm', label: 'Phone alarm' }]} value={r.morning || 'off'} onChange={(v) => set({ morning: v })} />
      </Field>
      {r.morning && r.morning !== 'off' && <Field label="At"><input class="input" type="time" value={r.morningAt || '07:15'} onInput={(e) => set({ morningAt: e.currentTarget.value })} /></Field>}
      {r.morning === 'notify' && <p class="muted small">A notification on {where(sc)} days only (skips holidays and days off) with what to take.</p>}
      {r.morning === 'alarm' && (
        <>
          <p class="muted small">Puts a real, ringing alarm in your Clock app for {where(sc)} days. Your Clock app can't know about holidays – switch it off there for those, or use Notification instead.</p>
          <Btn class="full" onClick={alarm}>⏰ {r.alarmSet === `${r.morningAt}|${[0, 1, 2, 3, 4, 5, 6].filter((d) => sc.days?.[d]?.on).join()}` ? 'Set it again in Clock' : 'Set the alarm in Clock'}</Btn>
        </>
      )}
    </Card>
  );
}

// ---------- days & times ----------
function DaysCard({ sc, id }) {
  const setDay = (d, p) => updateSchool(id, (x) => ({ ...x, days: { ...x.days, [d]: { ...(x.days?.[d] || {}), ...p } } }));
  const def = sc.type === 'nursery' ? NURSERY_TIMES : SCHOOL_TIMES;
  return (
    <Card title="Days & times">
      <SectionTitle>Days & times</SectionTitle>
      <Field label="Type"><Segmented small options={[{ value: 'school', label: '🏫 School' }, { value: 'nursery', label: '🧸 Nursery' }]} value={sc.type} onChange={(v) => updateSchool(id, { type: v })} /></Field>
      <Field label="Name"><input class="input" value={sc.name} placeholder={sc.type === 'nursery' ? 'e.g. Little Acorns' : "e.g. St Mary's Primary"} onInput={(e) => updateSchool(id, { name: e.currentTarget.value })} /></Field>
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const x = sc.days?.[d] || { on: false, ...def };
        return (
          <div key={d} class={`school-day ${x.on ? 'on' : ''}`}>
            <button type="button" class={`chip ${x.on ? 'on' : ''}`} onClick={() => { haptic('light'); setDay(d, { on: !x.on, in: x.in || def.in, out: x.out || def.out }); }}>{WD_LONG[d].slice(0, 3)}</button>
            {x.on ? (
              <>
                <input class="input" type="time" value={x.in || def.in} onInput={(e) => setDay(d, { in: e.currentTarget.value })} aria-label={`${WD_LONG[d]} drop-off`} />
                <span class="muted">–</span>
                <input class="input" type="time" value={x.out || def.out} onInput={(e) => setDay(d, { out: e.currentTarget.value })} aria-label={`${WD_LONG[d]} pick-up`} />
              </>
            ) : <span class="muted small grow">Not in</span>}
          </div>
        );
      })}
    </Card>
  );
}

// ---------- holidays ----------
function HolidaysCard({ sc, id }) {
  const today = iso(new Date());
  const list = (sc.holidays || []).slice().sort((a, b) => a.start.localeCompare(b.start));
  const coming = list.filter((h) => (h.end || h.start) >= today);
  const addBank = () => {
    const have = new Set(list.map((h) => h.start + h.label));
    const add = BANK_HOLIDAYS.filter(([d, l]) => d >= today && !have.has(d + l)).map(([d, l]) => ({ id: uid(), start: d, end: d, label: l, bank: true }));
    updateSchool(id, (x) => ({ ...x, holidays: [...(x.holidays || []), ...add] }));
    haptic('success'); toast(add.length ? `Added ${add.length} bank holidays` : 'Bank holidays already added', 'ok');
  };
  const edit = (h) => openSheet(({ close }) => <HolidaySheet id={id} h={h} close={close} />, { title: h ? 'Holiday' : 'Add a holiday' });
  return (
    <Card title="Holidays">
      <SectionTitle action={<button type="button" class="foot-pill" onClick={() => edit(null)}>＋ Add</button>}>Holidays & closures</SectionTitle>
      {!coming.length && <p class="muted small">Add half terms and holidays from the {where(sc)}'s letter or website – reminders then skip them.</p>}
      {coming.map((h) => (
        <button type="button" key={h.id} class="list-row" onClick={() => edit(h)}>
          <span class="row-ico">{HOLIDAY_KINDS.find((k) => h.label.startsWith(k.value))?.emoji || (h.bank ? '🇬🇧' : '🌴')}</span>
          <span class="row-main"><span class="row-title">{h.label}</span><span class="row-sub">{h.end && h.end !== h.start ? `${shortDate(h.start)} – ${shortDate(h.end)}` : shortDate(h.start)}</span></span>
        </button>
      ))}
      <button type="button" class="link small" onClick={addBank}>＋ Add England & Wales bank holidays</button>
    </Card>
  );
}
function HolidaySheet({ id, h, close }) {
  const [label, setLabel] = useState(h?.label || 'Half term');
  const [start, setStart] = useState(h?.start || iso(new Date()));
  const [end, setEnd] = useState(h?.end || h?.start || iso(new Date()));
  const save = () => {
    if (end < start) { toast('The end is before the start', 'warn'); return; }
    haptic('success');
    const x = { id: h?.id || uid(), label: label.trim() || 'Holiday', start, end };
    updateSchool(id, (sc) => ({ ...sc, holidays: h ? sc.holidays.map((y) => (y.id === h.id ? x : y)) : [...(sc.holidays || []), x] }));
    close();
  };
  return (
    <div class="form">
      <div class="chips">{HOLIDAY_KINDS.map((k) => <button type="button" key={k.value} class={`chip ${label === k.value ? 'on' : ''}`} onClick={() => setLabel(k.value)}>{k.emoji} {k.value}</button>)}</div>
      <Field label="Name"><input class="input" value={label} onInput={(e) => setLabel(e.currentTarget.value)} /></Field>
      <div class="grid2">
        <Field label="From"><input class="input" type="date" value={start} onInput={(e) => { const v = e.currentTarget.value; setStart(v); if (end < v) setEnd(v); }} /></Field>
        <Field label="Until"><input class="input" type="date" value={end} min={start} onInput={(e) => setEnd(e.currentTarget.value)} /></Field>
      </div>
      <Btn class="full" onClick={save}>Save</Btn>
      {h && <Btn kind="ghost" class="full" onClick={() => confirmDelete(`Remove ${h.label}?`, () => { updateSchool(id, (sc) => ({ ...sc, holidays: sc.holidays.filter((y) => y.id !== h.id) })); close(); })}>Remove</Btn>}
    </div>
  );
}

// ---------- days off ----------
function AbsenceCard({ sc, id }) {
  const a = attendance(sc);
  const list = (sc.absences || []).filter((x) => x.date >= iso(yearStart())).sort((x, y) => y.date.localeCompare(x.date));
  const sick = list.filter((x) => x.reason === 'sick').length;
  return (
    <Card title="Days off">
      <SectionTitle>Days off this school year</SectionTitle>
      <div class="school-stats">
        <div><b>{a.pct == null ? '–' : `${a.pct}%`}</b><small>attendance</small></div>
        <div><b>{list.length}</b><small>days off</small></div>
        <div><b>{sick}</b><small>sick days</small></div>
      </div>
      {a.pct != null && a.pct < 90 && sc.type === 'school' && <p class="muted small">Schools usually start to ask about attendance below 90%. Illness is an authorised absence – keep any notes from the GP.</p>}
      {list.map((x) => {
        const r = ABSENCE.find((k) => k.value === x.reason) || ABSENCE[3];
        return (
          <button type="button" key={x.id} class="list-row" onClick={() => openDay(id, x.date)}>
            <span class="row-ico">{r.emoji}</span>
            <span class="row-main"><span class="row-title">{r.label}</span><span class="row-sub">{x.note || ' '}</span></span>
            <span class="row-time">{shortDate(x.date)}</span>
          </button>
        );
      })}
      <Btn kind="secondary" class="full" onClick={() => openDay(id, iso(new Date()))}>🤒 Off today</Btn>
    </Card>
  );
}
