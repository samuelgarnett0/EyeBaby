// Made-up bottles: log a bottle when you make it and EveryCoo counts down how long it's still good for
// (room temperature or fridge, from Settings), reminds you before it goes off, and turns it into a
// feed in one tap when it's drunk.
import { useState } from 'preact/hooks';
import { getState, setState, useStore, uid } from '../lib/store.js';
import { fmtTime, fmtDur, fmtVol, toDisplayVol, fromDisplayVol, volUnit, MIN, HOUR } from '../lib/format.js';
import { haptic, scheduleReminder, cancelReminder } from '../lib/native.js';
import { Card, Btn, Chips, Field, Stepper, Segmented, openSheet, toast, useNow } from '../ui/kit.jsx';
import { MILK_TYPES, openFeed, FormulaPick, MilkTag } from './feedForms.jsx';
import { PresetChips } from '../ui/PresetChips.jsx';
import { updateCustom } from '../lib/store.js';
import { defaultFormula, liveFormulas, formulaName, stockForBottle, undoStock, milkTag } from '../lib/milkStock.js';

// a bottle feed came from a made-up bottle if the milk matches (formula and mixed count as alike)
const sameMilk = (a, b) => a === b || (['formula', 'mixed'].includes(a) && ['formula', 'mixed'].includes(b));

/** A plain bottle feed logged while a made-up bottle is waiting: take it from that bottle. Returns the bottle's id. */
export function takeFromMadeBottle(feed) {
  if (feed.type !== 'bottle' || feed.fromMade || !feed.amount) return null;
  const b = bottles().filter((x) => x.expires > feed.start && x.made <= feed.start + MIN && sameMilk(feed.milk, x.milk)).sort((x, y) => x.expires - y.expires)[0];
  if (!b) return null;
  const left = b.amount - feed.amount;
  if (left < 10) { drop(b.id); toast('Made-up bottle finished 🍼'); }
  else {
    const nb = startDrinking(b, feed.start, { amount: Math.round(left) });
    if (nb.expires > Date.now()) toast(`${fmtVol(nb.amount)} left in the made-up bottle · good until ${fmtTime(nb.expires)}`);
    else { drop(b.id); toast('The rest of the made-up bottle is past its hour – best thrown away'); }
  }
  return b.id;
}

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
  // remember when the last bottle was finished or binned: the next feed probably means a new bottle
  setState((s) => ({ timers: { ...s.timers, bottles: (s.timers?.bottles || []).filter((b) => b.id !== id), bottleEnded: Date.now() } }));
}

// ---------- "New bottle made?" on a bottle feed ----------
// ---------- bottle sizes ----------
export const DEFAULT_MADE = [90, 120, 150, 180, 210, 240];
/** The sizes offered for a made-up bottle (their own list, edited right on the form). */
export const madeSizes = (s = getState()) => (s.custom.madeAmounts?.length ? s.custom.madeAmounts : DEFAULT_MADE);
export const saveMadeSizes = (list) => updateCustom({ madeAmounts: list });

/** The size they normally make: the most common of their last dozen made bottles (latest wins a tie). */
export function usualMade(s = getState()) {
  const h = s.settings.madeHist || [];
  if (h.length) {
    const n = {};
    h.forEach((x) => { n[x] = (n[x] || 0) + 1; });
    return h.reduce((best, x) => (n[x] > n[best] ? x : best), h[0]);
  }
  return s.settings.lastMadeMl || madeSizes(s).find((a) => a >= 120) || 120;
}

/** Remember a bottle size they made, for the "usual" default. */
export function noteMade(size, extra = {}) {
  setState((st) => ({ settings: { ...st.settings, ...extra, lastMadeMl: size, madeHist: [size, ...(st.settings.madeHist || [])].slice(0, 12) } }));
}

/** The bottle size they usually make, or the next size up if this feed was more than that. */
export function usualBottle(feedMl = 0, s = getState()) {
  const u = usualMade(s);
  if (u >= feedMl) return u;
  return madeSizes(s).find((a) => a >= feedMl) || feedMl;
}

/** Is this bottle feed probably from a newly made bottle? No made-up bottle is waiting, and either there's been no
 *  bottle in the last hour (how long a started bottle stays good) or the last one was finished / binned since. */
export function newBottleLikely(feed, s = getState()) {
  if (s.settings.askNewBottle === false) return false;
  const milk = feed.milk || 'formula';
  if (!['formula', 'mixed'].includes(milk)) return false;
  // only worth asking if they count formula or use made-up bottles
  if (!(s.formulas || []).some((f) => !f.deleted && f.track) && !s.settings.lastMadeMl) return false;
  const t = feed.start || Date.now();
  if (bottles(s).some((b) => b.expires > t && b.made <= t + MIN && sameMilk(milk, b.milk))) return false;
  const recent = (s.feeds || []).find((f) => f.type === 'bottle' && sameMilk(f.milk, milk) && f.start <= t && f.start > t - openedLife(s));
  return !recent || (s.timers?.bottleEnded || 0) > recent.start;
}

/** A feed from a bottle they've just made: make the bottle (its powder comes out of the tub), take this feed off it,
 *  and keep what's left on Today with its "once drunk from" countdown. Returns what to keep on the feed for undoing. */
export function madeFromFeed(feed, size) {
  size = Math.max(size, feed.amount || 0);
  const fm = liveFormulas().find((x) => x.id === feed.formulaId);
  const made = feed.start || Date.now();
  const id = uid();
  const took = stockForBottle({ type: 'bottle', milk: feed.milk, amount: size, formulaId: fm?.id, start: made });
  noteMade(size);
  const left = Math.round(size - (feed.amount || 0));
  const expires = Math.min(made + bottleLife(false), made + openedLife());
  if (left >= 10 && expires > Date.now()) {
    const b = { id, made, started: made, expires, amount: left, milk: feed.milk, formulaId: fm?.id, formulaName: fm ? formulaName(fm) : undefined, fridge: false, size, took: took || undefined };
    setBottles((l) => [...l, b]);
    remind(b);
    toast(`New ${fmtVol(size)} bottle · ${fmtVol(left)} left, good until ${fmtTime(expires)}`);
  } else toast(`New ${fmtVol(size)} bottle logged${left >= 10 ? ' – the rest is past its hour' : ''}`);
  return { madeId: id, madeSize: size, madeTook: took || null };
}

/** Deleting the feed that made a bottle: give the powder back and remove the bottle if nothing else came off it. */
export function undoMadeFromFeed(feed) {
  if (!feed?.madeSize) return;
  const b = bottles().find((x) => x.id === feed.madeId);
  // other feeds came out of it since: the bottle was real, so keep it (and its formula)
  if (b && b.amount !== Math.round(feed.madeSize - (feed.amount || 0))) return;
  if (b) { cancelReminder(`bottle-${b.id}-soon`); cancelReminder(`bottle-${b.id}`); setBottles((l) => l.filter((x) => x.id !== b.id)); }
  if (feed.madeTook) undoStock(feed.madeTook);
}

export function openMadeBottle() {
  openSheet(({ close }) => <MadeBottleForm close={close} />, { title: 'Made a bottle 🍼' });
}

function MadeBottleForm({ close }) {
  const s = getState();
  const settings = useStore((st) => st.settings);
  useStore((st) => st.custom);
  const last = s.feeds.filter((f) => f.type === 'bottle').sort((a, b) => b.start - a.start)[0];
  const unit = volUnit();
  const [b, setB] = useState({ amount: toDisplayVol(usualMade(s)), milk: s.settings.lastMilk || last?.milk || 'formula', milkTop: last?.milkTop || 'blue', fridge: false, agoMin: 0, formulaId: defaultFormula(s)?.id || null });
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
    const item = { id: uid(), made, expires, amount, size: amount, milk: b.milk, milkTop: b.milk === 'cow' ? b.milkTop : undefined, fridge: b.fridge, formulaId: fm?.id, formulaName: fm ? formulaName(fm) : undefined };
    // the powder / pumped milk is used when the bottle is made, not when it's drunk
    const took = stockForBottle({ type: 'bottle', milk: b.milk, amount, formulaId: fm?.id, start: made });
    if (took) item.took = took;
    noteMade(amount, { lastMilk: b.milk, ...(fm ? { lastFormula: fm.id } : {}) });
    // made a while ago? bottle feeds logged since then came out of this bottle
    const since = getState().feeds.filter((f) => f.type === 'bottle' && !f.fromMade && !f.madeId && f.start >= made - MIN && f.amount && sameMilk(f.milk, b.milk));
    let nb = item;
    if (since.length) {
      const drunk = since.reduce((a, f) => a + f.amount, 0);
      const first = Math.min(...since.map((f) => f.start));
      // those feeds already took their formula / pumped milk – the bottle has now, so give theirs back
      since.forEach((f) => { if (f.took) undoStock(f.took); });
      setState((st) => ({ feeds: st.feeds.map((f) => (since.some((x) => x.id === f.id) ? { ...f, madeId: item.id, took: undefined } : f)) }));
      nb = { ...item, amount: Math.max(0, amount - drunk), fridge: false, started: first, expires: Math.min(item.expires, first + openedLife()) };
    }
    if (nb.amount < 10 || nb.expires <= Date.now()) {
      haptic('success');
      toast(nb.amount < 10 ? `${fmtVol(amount - nb.amount)} already drunk since ${fmtTime(made)} – that bottle's finished` : `Already drunk from at ${fmtTime(nb.started)} – it's past its hour now, best thrown away`, 'warn');
      close(); return;
    }
    setBottles((list) => [...list, nb]);
    remind(nb);
    haptic('success');
    toast(since.length ? `${fmtVol(nb.amount)} left after ${since.length} feed${since.length === 1 ? '' : 's'} since ${fmtTime(made)} · good until ${fmtTime(nb.expires)}` : `Good until ${fmtTime(expires)} ⏳`);
    close();
  };
  return (
    <div class="form">
      <Field label="What's in it?"><Chips options={MILK_TYPES} value={b.milk} onChange={(v) => v && set({ milk: v })} /></Field>
      <FormulaPick milk={b.milk} value={b.formulaId} amount={fromDisplayVol(b.amount)} onChange={(v) => set({ formulaId: v })} />
      <Field label={`Amount (${unit})`}>
        <Stepper value={b.amount} step={unit === 'oz' ? 0.5 : 5} decimals={unit === 'oz' ? 1 : 0} unit={unit} onChange={(v) => set({ amount: v })} />
        <PresetChips list={madeSizes(s)} value={Math.round(fromDisplayVol(b.amount))} usual={usualMade(s)} onPick={(ml) => set({ amount: toDisplayVol(ml) })} onSave={saveMadeSizes} />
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
  const feeds = useStore((s) => s.feeds);
  if (!list.length) return null;
  // the bottle's full size (older bottles didn't store it: add back what's been drunk from it)
  const fullOf = (b) => b.size || Math.round(b.amount + feeds.filter((f) => f.madeId === b.id).reduce((a, f) => a + (f.amount || 0), 0));
  return (
    <Card class="made-bottles" delay={40}>
      {list.slice().sort((a, b) => a.expires - b.expires).map((b) => {
        const left = b.expires - now;
        const life = b.expires - b.made;
        const frac = Math.max(0, Math.min(1, left / life));
        const state = left <= 0 ? 'gone' : left < 15 * MIN ? 'soon' : 'ok';
        const full = Math.max(fullOf(b), b.amount);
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
                <b>{fmtVol(b.amount)}<span class="mb-of"> / {fmtVol(full)}</span><MilkTag t={milkTag(b)} /></b>
                <span class="row-sub">
                  {state === 'gone' ? `No longer good since ${fmtTime(b.expires)} – best to throw it away`
                    : `${state === 'soon' ? '⚠️ ' : ''}Good for ${fmtDur(left)} · until ${fmtTime(b.expires)}`}
                  {b.started && state !== 'gone' ? ` · ${fmtVol(Math.max(0, full - b.amount))} drunk` : ''}
                </span>
              </div>
            </div>
            <div class="mb-bar"><span style={{ width: `${frac * 100}%` }} /></div>
            <div class="mb-actions">
              {state !== 'gone' && b.fridge && <Btn kind="secondary" onClick={outOfFridge}>Out of fridge</Btn>}
              <Btn kind={state === 'gone' ? 'primary' : 'ghost'} onClick={() => { drop(b.id); haptic('light'); toast('Bottle cleared'); }}>{state === 'gone' ? '🗑️ Thrown away' : '🗑️ Bin'}</Btn>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
