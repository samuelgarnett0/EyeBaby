// Made-up bottles: log a bottle when you make it and EveryCoo counts down how long it's still good for
// (room temperature or fridge, from Settings), reminds you before it goes off, and turns it into a
// feed in one tap when it's drunk.
import { useState } from 'preact/hooks';
import { getState, setState, useStore, uid } from '../lib/store.js';
import { fmtTime, fmtDur, fmtVol, toDisplayVol, fromDisplayVol, volUnit, MIN, HOUR } from '../lib/format.js';
import { haptic, scheduleReminder, cancelReminder } from '../lib/native.js';
import { Card, Btn, Chips, Field, Stepper, Segmented, openSheet, toast, useNow } from '../ui/kit.jsx';
import { MILK_TYPES, openFeed, FormulaPick } from './feedForms.jsx';
import { defaultFormula, liveFormulas, formulaName, stockForBottle } from '../lib/milkStock.js';

const fmtClockInput = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export const BOTTLE_LIFE_OPTIONS = [60, 90, 120, 180, 240];

const bottles = (s = getState()) => s.timers?.bottles || [];
const setBottles = (fn) => setState((s) => ({ timers: { ...s.timers, bottles: fn(s.timers?.bottles || []) } }));
const milkLabel = (m) => MILK_TYPES.find((x) => x.value === m)?.label || 'Formula';

/** Once a baby has drunk from a bottle it's only good for this long (default 1 hour). */
export const openedLife = (s = getState()) => (s.settings.bottleOpenedMin || 60) * MIN;

/** Mark a bottle as started: it's now good until the sooner of its old time or an hour after starting. */
function startDrinking(b, at = Date.now(), patch = {}) {
  const started = b.started || at;
  const nb = { ...b, ...patch, fridge: false, started, expires: Math.min(b.expires, started + openedLife()) };
  setBottles((l) => l.map((x) => (x.id === b.id ? nb : x)));
  remind(nb);
  return nb;
}

export function bottleLife(fridge, s = getState()) {
  return fridge ? (s.settings.bottleFridgeH || 24) * HOUR : (s.settings.bottleLifeMin || 120) * MIN;
}

function remind(b) {
  const who = getState().baby.name || 'Baby';
  cancelReminder(`bottle-${b.id}-soon`); cancelReminder(`bottle-${b.id}`);
  if (b.expires - 15 * MIN > Date.now()) scheduleReminder(`bottle-${b.id}-soon`, b.expires - 15 * MIN, `🍼 ${who}'s bottle: 15 minutes left`, `The ${fmtVol(b.amount)} bottle made at ${fmtTime(b.made)} is good until ${fmtTime(b.expires)}.`);
  scheduleReminder(`bottle-${b.id}`, b.expires, `🍼 Bottle no longer good`, b.started
    ? `It's been an hour since ${who} started the bottle made at ${fmtTime(b.made)} – best to throw what's left away.`
    : `The bottle made at ${fmtTime(b.made)} has passed its ${b.fridge ? 'fridge' : 'room-temperature'} time – best to throw it away.`);
}

function drop(id) {
  cancelReminder(`bottle-${id}-soon`); cancelReminder(`bottle-${id}`);
  setBottles((list) => list.filter((b) => b.id !== id));
}

export function openMadeBottle() {
  openSheet(({ close }) => <MadeBottleForm close={close} />, { title: 'Made a bottle 🍼' });
}

function MadeBottleForm({ close }) {
  const s = getState();
  const settings = useStore((st) => st.settings);
  const last = s.feeds.filter((f) => f.type === 'bottle').sort((a, b) => b.start - a.start)[0];
  const unit = volUnit();
  const [b, setB] = useState({ amount: toDisplayVol(last?.amount || s.custom.bottleAmounts[2] || 120), milk: last?.milk || 'formula', milkTop: last?.milkTop || 'blue', fridge: false, agoMin: 0, formulaId: defaultFormula(s)?.id || null });
  const set = (p) => setB((x) => ({ ...x, ...p }));
  // made: "x min ago" chips, or a time typed in (for a bottle someone forgot to log until later)
  const madeAt = () => {
    if (b.agoMin !== 'time' || !b.at) return Date.now() - (b.agoMin === 'time' ? 0 : b.agoMin) * MIN;
    const [h, m] = b.at.split(':').map(Number);
    const d = new Date(); d.setHours(h, m, 0, 0);
    if (d.getTime() > Date.now() + MIN) d.setDate(d.getDate() - 1);   // a time later than now means last night
    return d.getTime();
  };
  const made = madeAt();
  const expires = made + bottleLife(b.fridge, { settings });
  const gone = expires <= Date.now();
  const save = () => {
    const amount = Math.round(fromDisplayVol(b.amount));
    if (!amount) { toast('Add an amount', 'warn'); return; }
    if (gone) { toast(`A bottle made at ${fmtTime(made)} is already past its time – best to make a fresh one`, 'warn'); return; }
    const fm = liveFormulas().find((x) => x.id === b.formulaId);
    const item = { id: uid(), made, expires, amount, milk: b.milk, milkTop: b.milk === 'cow' ? b.milkTop : undefined, fridge: b.fridge, formulaId: fm?.id, formulaName: fm ? formulaName(fm) : undefined };
    // the powder / pumped milk is used when the bottle is made, not when it's drunk
    const took = stockForBottle({ type: 'bottle', milk: b.milk, amount, formulaId: fm?.id, start: made });
    if (took) item.took = took;
    if (fm) setState((st) => ({ settings: { ...st.settings, lastFormula: fm.id } }));
    setBottles((list) => [...list, item]);
    remind(item);
    haptic('success');
    toast(`Good until ${fmtTime(expires)} ⏳`);
    close();
  };
  return (
    <div class="form">
      <Field label="What's in it?"><Chips options={MILK_TYPES} value={b.milk} onChange={(v) => v && set({ milk: v })} /></Field>
      <FormulaPick milk={b.milk} value={b.formulaId} amount={fromDisplayVol(b.amount)} onChange={(v) => set({ formulaId: v })} />
      <Field label={`Amount (${unit})`}>
        <Stepper value={b.amount} step={unit === 'oz' ? 0.5 : 5} decimals={unit === 'oz' ? 1 : 0} unit={unit} onChange={(v) => set({ amount: v })} />
        <Chips options={s.custom.bottleAmounts.map((a) => ({ value: toDisplayVol(a), label: `${toDisplayVol(a)}` }))} value={b.amount} onChange={(v) => v && set({ amount: v })} />
      </Field>
      <Field label="Where is it?">
        <Segmented options={[{ value: false, label: 'Ready to use', icon: '🌡️' }, { value: true, label: 'In the fridge', icon: '❄️' }]} value={b.fridge} onChange={(v) => set({ fridge: v })} />
      </Field>
      <Field label="Made">
        <Chips options={[{ value: 0, label: 'Just now' }, { value: 10, label: '10 min ago' }, { value: 20, label: '20 min ago' }, { value: 30, label: '30 min ago' }, { value: 'time', label: '🕐 Set time' }]} value={b.agoMin}
          onChange={(v) => set(v === 'time' ? { agoMin: 'time', at: b.at || fmtClockInput(Date.now() - 60 * MIN) } : { agoMin: v || 0 })} />
        {b.agoMin === 'time' && <input class="input bottle-time pop-in" type="time" value={b.at} onInput={(e) => set({ at: e.currentTarget.value })} aria-label="Time the bottle was made" />}
      </Field>
      <div class={`bottle-until glass ${gone ? 'gone' : ''}`}>
        <span>{gone ? '⚠️' : '⏳'}</span>
        <div><b>{gone ? `Past its time – was good until ${fmtTime(expires)}` : `Good until ${fmtTime(expires)}`}</b><div class="muted small">{b.fridge ? `${settings.bottleFridgeH || 24} h in the fridge` : `${fmtDur(bottleLife(false, { settings }))} at room temperature`}, or {fmtDur(openedLife({ settings }))} once they've drunk from it · change in Settings</div></div>
      </div>
      <Btn class="full" disabled={gone} onClick={save}>Start countdown</Btn>
    </div>
  );
}

/** Today card: every made-up bottle with its countdown. */
export function MadeBottlesCard() {
  const list = useStore((s) => bottles(s));
  const settings = useStore((s) => s.settings);
  const now = useNow(30e3);
  if (!list.length) return null;
  return (
    <Card class="made-bottles" delay={40}>
      {list.slice().sort((a, b) => a.expires - b.expires).map((b) => {
        const left = b.expires - now;
        const life = b.expires - b.made;
        const frac = Math.max(0, Math.min(1, left / life));
        const state = left <= 0 ? 'gone' : left < 15 * MIN ? 'soon' : 'ok';
        const feed = () => openFeed('bottle', null, { milk: b.milk, milkTop: b.milkTop || 'blue', formulaId: b.formulaId, fromMade: true, amountDisplay: toDisplayVol(b.amount), start: b.started || Date.now() }, (f) => {
          const left = b.amount - (f?.amount || 0);
          if (f?.amount && left >= 10) {
            // some left: keep it, now with the shorter "already drunk from" time
            const nb = startDrinking(b, f.start || Date.now(), { amount: Math.round(left) });
            if (nb.expires > Date.now()) toast(`${fmtVol(nb.amount)} left – good until ${fmtTime(nb.expires)}`);
            else { drop(b.id); toast('Feed saved – the rest is past its hour, best thrown away'); }
          } else drop(b.id);
        });
        const drinking = () => { const nb = startDrinking(b); haptic('light'); toast(`Drunk from now – good until ${fmtTime(nb.expires)}`); };
        const outOfFridge = () => {
          const nb = { ...b, fridge: false, made: Date.now(), expires: Math.min(b.expires, Date.now() + bottleLife(false, { settings })) };
          setBottles((l) => l.map((x) => (x.id === b.id ? nb : x)));
          remind(nb); haptic('light'); toast(`Out of the fridge – good until ${fmtTime(nb.expires)}`);
        };
        return (
          <div key={b.id} class={`mb-row ${state}`}>
            <div class="mb-head">
              <span class="mb-ico">{b.fridge ? '❄️' : '🍼'}</span>
              <div class="row-main">
                <b>{fmtVol(b.amount)}{b.started ? ' left' : ''} · {b.milk === 'formula' && b.formulaName ? b.formulaName : milkLabel(b.milk)}</b>
                <span class="row-sub">
                  {state === 'gone' ? `No longer good since ${fmtTime(b.expires)} – best to throw it away`
                    : `${state === 'soon' ? '⚠️ ' : ''}Good for ${fmtDur(left)} · until ${fmtTime(b.expires)}`}
                  {b.started && state !== 'gone' ? ` · started ${fmtTime(b.started)}` : ''}
                </span>
              </div>
            </div>
            <div class="mb-bar"><span style={{ width: `${frac * 100}%` }} /></div>
            <div class="mb-actions">
              {state !== 'gone' && <Btn kind="primary" onClick={feed}>🍼 Fed it</Btn>}
              {state !== 'gone' && b.fridge && <Btn kind="secondary" onClick={outOfFridge}>Out of fridge</Btn>}
              {state !== 'gone' && !b.started && !b.fridge && <Btn kind="secondary" onClick={drinking}>Drinking it</Btn>}
              <Btn kind={state === 'gone' ? 'primary' : 'ghost'} onClick={() => { drop(b.id); haptic('light'); toast('Bottle cleared'); }}>{state === 'gone' ? '🗑️ Thrown away' : '🗑️ Bin'}</Btn>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
