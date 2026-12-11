import { useState } from 'preact/hooks';
import { tint, LookIcon } from '../lib/emojiTint.js';
import { Board } from '../ui/Board.jsx';
import { useStore, upsert, remove, getState } from '../lib/store.js';
import { medStatus } from '../lib/stats.js';
import { fmtDateTime, toLocalInput, fromLocalInput, ago, ageMonths, DAY } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Segmented, Field, Btn, Toggle, SectionTitle, Stat, Empty, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { RowTime } from '../ui/who.jsx';

export const SICK_AMOUNTS = [
  { value: 'dribble', label: 'Dribble' }, { value: 'mouthful', label: 'Mouthful' },
  { value: 'moderate', label: 'Moderate' }, { value: 'large', label: 'Large' },
];

// level: ok | watch | urgent | emergency
export const SICK_COLOURS = [
  { id: 'milky', label: 'Milky white', hex: '#f6f3ea', level: 'ok', note: 'Normal possetting/spit-up – very common in babies.' },
  { id: 'curdled', label: 'Curdled milk', hex: '#ece3c4', level: 'ok', note: 'Partly digested milk – normal.' },
  { id: 'clear', label: 'Clear / watery', hex: '#dbeefa', level: 'watch', note: 'Usually fine. Keep an eye on wet nappies for hydration.' },
  { id: 'food', label: 'Colour of food eaten', hex: '#e7a55a', level: 'ok', note: 'Normal after solids – the colour of what they ate.' },
  { id: 'yellow', label: 'Yellow', hex: '#f3d34a', level: 'watch', note: 'Often stomach contents or a tummy bug. Watch for repeated vomiting and dehydration.' },
  { id: 'pink', label: 'Pink', hex: '#f4a3b4', level: 'urgent', note: 'Could be blood (or something red they ate, like beetroot).' },
  { id: 'red', label: 'Red / blood-streaked', hex: '#c0303a', level: 'urgent', note: 'Blood in vomit needs checking.' },
  { id: 'green', label: 'Green (bile)', hex: '#4d8b2f', level: 'emergency', note: 'Bright or dark green vomit can be bile – a sign of a possible bowel blockage.' },
  { id: 'coffee', label: 'Dark brown / coffee grounds', hex: '#4a3326', level: 'emergency', note: 'Looks like coffee grounds – this can be old blood.' },
];

export const NEXT_STEPS = {
  emergency: {
    title: 'Get urgent help now',
    steps: ['Call 999 or go to A&E straight away.', 'Don\'t give anything else to eat until a doctor has seen them.', 'Take the nappy/vomit description (or a photo) with you.'],
  },
  urgent: {
    title: 'Get medical advice today',
    steps: ['Call your GP or NHS 111 for advice now.', 'Call 999 if there\'s a lot of blood, or baby is floppy, very sleepy or hard to wake.', 'Keep offering small, frequent feeds and watch wet nappies.'],
  },
};

const colourOf = (id) => SICK_COLOURS.find((c) => c.id === id);

export function sickAlerts(sick, birth, now = Date.now()) {
  const out = [];
  const months = ageMonths(birth, now);
  const day = sick.filter((x) => x.t > now - DAY);
  const worst = day.map((x) => colourOf(x.colour)?.level).find((l) => l === 'emergency') || day.map((x) => colourOf(x.colour)?.level).find((l) => l === 'urgent');
  if (worst) out.push({ level: worst, ...NEXT_STEPS[worst], text: 'A sick in the last 24 hours was a colour that needs checking.' });
  const proj = day.filter((x) => x.projectile).length;
  if (proj >= 2 && months != null && months < 3) {
    out.push({ level: 'urgent', title: 'Repeated forceful (projectile) vomiting', text: 'In babies under 3 months, repeated projectile vomiting after feeds should be checked by a GP the same day.', steps: ['Call your GP or NHS 111 today.'] });
  }
  if (day.filter((x) => x.amount === 'large' || x.amount === 'moderate').length >= 3) {
    out.push({ level: 'watch', title: 'Lots of sick today', text: 'Watch for dehydration: fewer wet nappies, dry mouth, sunken soft spot, drowsiness. Call 111 if you notice these or it lasts more than a day.', steps: [] });
  }
  return out;
}

export function SickAlert({ a, onDismiss }) {
  const cls = a.level === 'emergency' ? 'danger big' : a.level === 'urgent' ? 'danger' : 'info';
  return (
    <div class={`alert ${cls} ${a.level === 'emergency' ? 'shake' : 'pop-in'}`}>
      <Icon name="alert" size={24} />
      <div>
        <b>{a.title}</b>
        {a.text && <p>{a.text}</p>}
        {a.steps?.length > 0 && <ol class="steps">{a.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
        {a.level === 'emergency' && <a class="btn btn-danger call-btn" href="tel:999">📞 Call 999</a>}
        {a.level === 'urgent' && <a class="btn btn-ghost call-btn" href="tel:111">📞 Call NHS 111</a>}
        {onDismiss && <button type="button" class="link small dismiss" onClick={onDismiss}>I've got advice – hide this</button>}
      </div>
    </div>
  );
}

/** How long after a dose a sick makes parents wonder whether to give it again. */
export const SICK_AFTER_DOSE = 2 * 60 * 60e3;

/** Medicines given in the 2 hours before a sick at time t, with when the next dose is allowed. */
export function medsBeforeSick(t, s = getState()) {
  const meds = s.meds || [];
  const doses = (s.doses || []).filter((d) => d.t <= t && t - d.t <= SICK_AFTER_DOSE).sort((a, b) => b.t - a.t);
  const seen = new Set();
  return doses.flatMap((d) => {
    const med = meds.find((m) => m.id === d.medId);
    if (!med || seen.has(med.id)) return [];
    seen.add(med.id);
    const st = medStatus(med, meds, s.doses || [], Math.max(Date.now(), t));
    return [{ med, dose: d, mins: Math.round((t - d.t) / 60e3), next: st.nextAllowed }];
  });
}

const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function openDoubleDoseWarning(list) {
  haptic('warning');
  openSheet(({ close }) => (
    <div class="form dd-warn">
      <div class="dd-hero"><span class="big-emoji">⚠️</span><h2>Don't give another dose yet</h2></div>
      <p>Being sick after a dose doesn't mean the medicine all came back up. Giving it again too soon can mean too much.</p>
      {list.map(({ med, dose, mins, next }) => (
        <div class="dd-row" key={med.id} style={{ '--mc': med.color || 'var(--accent)' }}>
          <b>{med.name}</b>
          <span>given at {clock(dose.t)}, {mins < 1 ? 'moments' : `${mins} min`} before the sick</span>
          {next && next > Date.now() && <span class="dd-next">Next dose from <b>{clock(next)}</b>{new Date(next).toDateString() !== new Date().toDateString() ? ' tomorrow' : ''}</span>}
        </div>
      ))}
      <p class="muted small">If they were sick very soon after the dose, or you're not sure what to do, ask a pharmacist or call NHS 111 before giving more. Always follow the label.</p>
      <a class="btn btn-secondary full" href="https://111.nhs.uk" target="_blank" rel="noopener">NHS 111 online</a>
      <Btn class="full" onClick={close}>OK, I won't double dose</Btn>
    </div>
  ), { title: 'Medicine and sickness' });
}

export function openSick(initial) {
  openSheet(({ close }) => <SickForm initial={initial} close={close} />, { title: initial ? 'Edit sick' : 'Log sick' });
}

function SickForm({ initial, close }) {
  const [v, setV] = useState(() => initial || { t: Date.now(), amount: 'mouthful', colour: 'milky', projectile: false, afterFeed: true, note: '' });
  const set = (p) => setV((x) => ({ ...x, ...p }));
  const col = colourOf(v.colour);
  const save = () => {
    upsert('sick', v, 't');
    haptic(col && col.level !== 'ok' && col.level !== 'watch' ? 'warning' : 'success');
    toast(initial ? 'Updated' : 'Sick logged');
    close();
    const recent = initial ? [] : medsBeforeSick(v.t);
    if (recent.length) setTimeout(() => openDoubleDoseWarning(recent), 250);
  };
  return (
    <div class="form">
      <Field label="Roughly how much?"><Segmented small options={SICK_AMOUNTS} value={v.amount} onChange={(x) => set({ amount: x })} /></Field>
      <Field label="Colour / shade">
        <div class="swatches">
          {SICK_COLOURS.map((c) => (
            <button type="button" key={c.id} class={`swatch ${v.colour === c.id ? 'on' : ''} ${c.level === 'emergency' ? 'sw-danger' : ''}`} style={{ '--sw': c.hex }} aria-label={c.label}
              onClick={() => { haptic(c.level === 'emergency' ? 'warning' : 'light'); set({ colour: c.id }); }}><span /></button>
          ))}
        </div>
        {col && <div class={`swatch-note pop-in ${col.level === 'ok' ? '' : 'warn'}`} key={col.id}><b>{col.label}</b> – {col.note}</div>}
      </Field>
      {col && NEXT_STEPS[col.level] && <SickAlert a={{ level: col.level, ...NEXT_STEPS[col.level] }} />}
      <Card class="sub-card">
        <Toggle label="Projectile / forceful" sub="Shot out with force rather than dribbling" value={v.projectile} onChange={(x) => set({ projectile: x })} />
        <Toggle label="Soon after a feed" value={v.afterFeed} onChange={(x) => set({ afterFeed: x })} />
      </Card>
      <Field label="Time">
        <div class="row gap">
          <input class="input" type="datetime-local" value={toLocalInput(v.t)} onInput={(e) => { const x = fromLocalInput(e.currentTarget.value); if (x) set({ t: x }); }} />
          <button type="button" class="mini-btn" onClick={() => set({ t: Date.now() })}>Now</button>
        </div>
      </Field>
      <Field label="Notes"><input class="input" value={v.note} onInput={(e) => set({ note: e.currentTarget.value })} placeholder="Anything else? Fever, rash, floppy…" /></Field>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this entry?', () => { remove('sick', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

export function SickPanel() {
  const sick = useStore((s) => s.sick);
  const birth = useStore((s) => s.baby.birth);
  const now = Date.now();
  const alerts = sickAlerts(sick, birth, now);
  const day = sick.filter((x) => x.t > now - DAY).length;
  const week = sick.filter((x) => x.t > now - 7 * DAY).length;
  return (
    <Board id="health-sick" title="Sick">
      <Btn key="btn" class="full" onClick={() => openSick()}><Icon name="plus" size={18} /> Log sick</Btn>
      {alerts.map((a) => <SickAlert key={a.title} a={a} />)}
      {sick.length ? (
        <>
          <Card>
            <SectionTitle>Overview</SectionTitle>
            <div class="stats-grid">
              <Stat label="last 24h" value={day} />
              <Stat label="last 7 days" value={week} sub={`${(week / 7).toFixed(1)} a day`} />
              <Stat label="last" value={ago(sick[0].t).replace(' ago', '')} sub="ago" />
            </div>
          </Card>
          <Card class="list-card">
            <SectionTitle>History</SectionTitle>
            {sick.slice(0, 60).map((x, i) => {
              const c = colourOf(x.colour);
              return (
                <button type="button" class="list-row tinted pop-in" style={{ '--d': `${Math.min(i, 10) * 30}ms`, ...tint('sick') }} key={x.id} onClick={() => openSick(x)}>
                  <span class="row-ico"><LookIcon k="sick" /></span>
                  <span class="row-main">
                    <span class="row-title">{SICK_AMOUNTS.find((a) => a.value === x.amount)?.label}{x.projectile && <span class="tag danger">projectile</span>}{c && c.level !== 'ok' && c.level !== 'watch' && <span class="tag danger">check</span>}</span>
                    <span class="row-sub">{c?.label}{x.note ? ` · ${x.note}` : ''}</span>
                  </span>
                  {c && <span class="dot-col" style={{ background: c.hex }} />}
                  <RowTime x={x}>{fmtDateTime(x.t)}</RowTime>
                </button>
              );
            })}
          </Card>
        </>
      ) : <Empty key="empty" icon="🤮" text="No sick logged. Spit-up is common – log it if you want to spot patterns or a worrying colour." />}
      <p key="p" class="muted small center disclaimer">Guidance based on NHS advice for babies. If you're worried, trust your instincts and call 111 or 999.</p>
    </Board>
  );
}

