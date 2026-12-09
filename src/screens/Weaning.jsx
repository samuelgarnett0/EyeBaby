import { useState } from 'preact/hooks';
import { useStore, getState, updateCustom } from '../lib/store.js';
import { weaningTable, weaningStage, expectedMilk, WEANING_DEFAULT } from '../lib/growth.js';
import { feedStats } from '../lib/stats.js';
import { SITTING_GAP } from '../lib/hunger.js';
import { DAY } from '../lib/format.js';
import { ageMonths, fmtAge, fmtVol, fmtDay } from '../lib/format.js';
import { Card, Btn, Field, SectionTitle, openSheet, toast } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { haptic } from '../lib/native.js';

const FIELDS = [
  ['feeds', 'Milk feeds a day'],
  ['mlDay', 'Milk a day (ml)', 'number'],
  ['mlPerKgLow', 'ml per kg a day – low', 'number'],
  ['mlPerKgHigh', 'ml per kg a day – high', 'number'],
  ['meals', 'Meals'],
  ['snacks', 'Snacks'],
  ['textures', 'Textures'],
  ['notes', 'Notes', 'area'],
];

export function latestWeight(growth) {
  const g = (growth || []).filter((x) => x.weight).sort((a, b) => b.t - a.t)[0];
  return g ? { kg: +g.weight, t: g.t } : null;
}

/** Average milk per day this week, in ml. Breastfeeds have no volume, so they're reported separately. */
function actualMilk(feeds) {
  const st = feedStats(feeds);
  // Count sittings, not log entries: a bottle finished in two goes, or a breastfeed then a top-up, is one feed.
  const from = Date.now() - st.days * DAY;
  const milk = feeds.filter((f) => (f.type === 'bottle' || f.type === 'breast') && f.start >= from && f.start <= Date.now()).sort((a, b) => a.start - b.start);
  let n = 0, end = -Infinity;
  milk.forEach((f) => { if (f.start - end > SITTING_GAP) n++; end = Math.max(end, f.end || f.start); });
  return { ml: st.bottleMlPerDay, feeds: n / st.days, logged: st.feedsPerDay, breast: st.breastSessionsPerDay, count: st.count };
}

/** green = in the usual range, amber = a bit outside, red = well outside. */
function rangeStatus(v, lo, hi, nearLo, nearHi) {
  if (v == null || lo == null) return null;
  if (v >= lo && v <= hi) return 'ok';
  return v >= nearLo && v <= nearHi ? 'near' : 'far';
}
const parseRange = (txt) => { const m = String(txt || '').match(/(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?/); return m ? [+m[1], +(m[2] ?? m[1])] : null; };
const Dot = ({ st, title }) => (st ? <i class={`status-dot ${st}`} title={title} /> : null);

export function WeaningGuide() {
  const s = useStore();
  const table = weaningTable(s.custom.weaning);
  const months = s.baby?.birth ? ageMonths(s.baby.birth) : null;
  const stage = weaningStage(table, months);
  const w = latestWeight(s.growth);
  const exp = expectedMilk(stage, w?.kg);
  const act = actualMilk(s.feeds);
  const [open, setOpen] = useState(stage?.id);

  const fr = parseRange(stage?.feeds);
  const feedSt = act.count && fr ? rangeStatus(act.feeds, fr[0], fr[1], fr[0] - 2, fr[1] + 2) : null;
  const milkSt = exp && act.ml > 0 && !(act.breast >= 1) ? rangeStatus(act.ml, exp.low * 0.85, exp.high * 1.15, exp.low * 0.7, exp.high * 1.3) : null;
  let verdict = null;
  if (exp && act.ml > 0) {
    if (act.breast >= 1) verdict = { cls: '', text: 'Includes breastfeeds, which have no measured volume – bottle total only shown.' };
    else if (act.ml < exp.low * 0.85) verdict = { cls: milkSt === 'far' ? 'warn' : 'near', text: 'A little under the usual range. Every baby is different – if they\'re content, growing and having plenty of wet nappies, it\'s usually fine. Speak to your health visitor if you\'re worried.' };
    else if (act.ml > exp.high * 1.15) verdict = { cls: milkSt === 'far' ? 'warn' : 'near', text: 'Above the usual range. Watch for overfeeding signs (sick after feeds, discomfort). Your health visitor can help with paced feeding.' };
    else verdict = { cls: 'good', text: 'Right in the usual range 👍' };
  }

  return (
    <div class="stack">
      {months == null ? (
        <Card><p class="muted">Add a birthday in the child's profile to see the guide for their age.</p></Card>
      ) : (
        <Card class="glow-card weaning-now">
          <div class="predict-head"><span class="big-emoji">🍽️</span> <b>Right now · {fmtAge(s.baby.birth)}</b></div>
          <h3 class="stage-title">{stage.label}</h3>
          <div class="kv">
            <span>Milk feeds</span><b class="kv-status">{stage.feeds}{feedSt && <span class={`you-pill ${feedSt}`}><Dot st={feedSt} />you {act.feeds.toFixed(1)}</span>}</b>
            <span>Meals</span><b>{stage.meals}</b>
            <span>Snacks</span><b>{stage.snacks}</b>
            <span>Textures</span><b>{stage.textures}</b>
          </div>
          {exp && (
            <div class="expect">
              <div class="expect-row">
                <div><small class="muted">Expected milk / day</small><div class="big">{fmtVol(exp.low)} – {fmtVol(exp.high)}</div><small class="muted">{exp.basis}</small></div>
                <div><small class="muted">Your 7-day average</small><div class="big">{milkSt && <Dot st={milkSt} />}{act.ml ? fmtVol(act.ml) : '—'}</div><small class="muted">{act.feeds ? `${act.feeds.toFixed(1)} milk feeds / day` : 'no feeds logged'}</small></div>
              </div>
              {milkSt && <MilkGauge low={exp.low} high={exp.high} value={act.ml} st={milkSt} />}
              {verdict && <div class={`swatch-note ${verdict.cls}`}>{verdict.text}</div>}
            </div>
          )}
          {!w && stage.mlPerKg && <p class="muted small">Add a weight in Health → Growth to get an amount for your baby's weight.</p>}
          {w && stage.mlPerKg && <p class="muted small">Using weight {w.kg} kg from {fmtDay(w.t)}.</p>}
          <p class="small">{stage.notes}</p>
        </Card>
      )}

      <SectionTitle>All stages</SectionTitle>
      {table.map((r) => (
        <Card key={r.id} class={`stage-card ${r.id === stage?.id ? 'current' : ''}`}>
          <button type="button" class="stage-head" onClick={() => setOpen(open === r.id ? null : r.id)}>
            <b>{r.label}</b>
            {r.edited && <span class="tag">edited</span>}
            {r.id === stage?.id && <span class="tag night">now</span>}
            <Icon name="chevron" size={18} class={open === r.id ? 'rot' : ''} />
          </button>
          {open === r.id && (
            <div class="pop-in">
              <div class="kv">
                <span>Milk feeds</span><b>{r.feeds}</b>
                <span>Milk</span><b>{r.mlPerKg ? `${r.mlPerKg[0]}–${r.mlPerKg[1]} ml/kg/day` : r.mlDay ? `~${r.mlDay} ml/day` : '—'}</b>
                <span>Meals</span><b>{r.meals}</b>
                <span>Snacks</span><b>{r.snacks}</b>
                <span>Textures</span><b>{r.textures}</b>
              </div>
              <p class="small">{r.notes}</p>
              <div class="row gap">
                <Btn kind="ghost" class="small-btn" onClick={() => openStageEditor(r)}><Icon name="edit" size={16} /> Edit</Btn>
                {r.edited && <Btn kind="ghost" class="small-btn" onClick={() => resetStage(r.id)}>Reset to NHS</Btn>}
              </div>
            </div>
          )}
        </Card>
      ))}
      <p class="muted small center">Based on NHS and Start for Life guidance on feeding and weaning. It's a general guide – every baby is different. Always follow advice from your health visitor or GP. You can edit any stage to match their advice.</p>
    </div>
  );
}

/** A labelled scale: the green band is the usual range, the marker is your 7-day average. */
function MilkGauge({ low, high, value, st }) {
  const max = Math.max(high * 1.35, value * 1.1);
  const p = (v) => Math.min(100, (v / max) * 100);
  const youLeft = Math.min(92, Math.max(8, p(value)));
  return (
    <div class="milk-scale">
      <div class="ms-you" style={{ left: `${youLeft}%` }}><span class={`ms-tag ${st}`}>You · {fmtVol(value)}</span></div>
      <div class="ms-track">
        <span class="ms-band" style={{ left: `${p(low)}%`, width: `${p(high) - p(low)}%` }} />
        <span class={`ms-mark ${st}`} style={{ left: `${p(value)}%` }} />
      </div>
      <div class="ms-labels">
        <span class="ms-usual" style={{ left: `${Math.min(80, Math.max(20, (p(low) + p(high)) / 2))}%` }}>usual range</span>
      </div>
    </div>
  );
}

function resetStage(id) {
  const w = { ...(getState().custom.weaning || {}) };
  delete w[id];
  updateCustom({ weaning: w });
  toast('Reset to NHS guide');
}

function openStageEditor(row) {
  openSheet(({ close }) => <StageEditor row={row} close={close} />, { title: 'Edit stage' });
}

function StageEditor({ row, close }) {
  const [v, setV] = useState(() => ({
    ...row,
    mlPerKgLow: row.mlPerKg?.[0] ?? '', mlPerKgHigh: row.mlPerKg?.[1] ?? '', mlDay: row.mlDay ?? '',
  }));
  const save = () => {
    const def = WEANING_DEFAULT.find((r) => r.id === row.id);
    const lo = +v.mlPerKgLow, hi = +v.mlPerKgHigh;
    const patch = {
      feeds: v.feeds, meals: v.meals, snacks: v.snacks, textures: v.textures, notes: v.notes,
      mlDay: v.mlDay === '' ? null : +v.mlDay,
      mlPerKg: lo && hi ? [Math.min(lo, hi), Math.max(lo, hi)] : null,
    };
    // keep only fields that differ from the NHS default
    const diff = {};
    Object.entries(patch).forEach(([k, val]) => { if (JSON.stringify(val) !== JSON.stringify(def[k])) diff[k] = val; });
    const w = { ...(getState().custom.weaning || {}) };
    if (Object.keys(diff).length) w[row.id] = diff; else delete w[row.id];
    updateCustom({ weaning: w });
    haptic('success');
    toast('Guide updated');
    close();
  };
  return (
    <div class="form">
      <p class="muted small">{row.label} – change anything your health visitor has advised.</p>
      {FIELDS.map(([k, label, type]) => (
        <Field key={k} label={label}>
          {type === 'area'
            ? <textarea class="input" rows="4" value={v[k]} onInput={(e) => setV({ ...v, [k]: e.currentTarget.value })} />
            : <input class="input" type={type || 'text'} inputMode={type === 'number' ? 'decimal' : undefined} value={v[k]} onInput={(e) => setV({ ...v, [k]: e.currentTarget.value })} />}
        </Field>
      ))}
      <div class="row gap sticky-actions"><Btn class="grow" onClick={save}>Save</Btn></div>
    </div>
  );
}
