import { useState } from 'preact/hooks';
import { useStore, getState, updateCustom } from '../lib/store.js';
import { weaningTable, weaningStage, expectedMilk, WEANING_DEFAULT } from '../lib/growth.js';
import { feedStats } from '../lib/stats.js';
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
  return { ml: st.bottleMlPerDay, feeds: st.feedsPerDay, breast: st.breastSessionsPerDay, count: st.count };
}

export function WeaningGuide() {
  const s = useStore();
  const table = weaningTable(s.custom.weaning);
  const months = s.baby?.birth ? ageMonths(s.baby.birth) : null;
  const stage = weaningStage(table, months);
  const w = latestWeight(s.growth);
  const exp = expectedMilk(stage, w?.kg);
  const act = actualMilk(s.feeds);
  const [open, setOpen] = useState(stage?.id);

  let verdict = null;
  if (exp && act.ml > 0) {
    if (act.breast >= 1) verdict = { cls: '', text: 'Includes breastfeeds, which have no measured volume – bottle total only shown.' };
    else if (act.ml < exp.low * 0.85) verdict = { cls: 'warn', text: 'A little under the usual range. Every baby is different – if they\'re content, growing and having plenty of wet nappies, it\'s usually fine. Speak to your health visitor if you\'re worried.' };
    else if (act.ml > exp.high * 1.15) verdict = { cls: 'warn', text: 'Above the usual range. Watch for overfeeding signs (sick after feeds, discomfort). Your health visitor can help with paced feeding.' };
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
            <span>Milk feeds</span><b>{stage.feeds}</b>
            <span>Meals</span><b>{stage.meals}</b>
            <span>Snacks</span><b>{stage.snacks}</b>
            <span>Textures</span><b>{stage.textures}</b>
          </div>
          {exp && (
            <div class="expect">
              <div class="expect-row">
                <div><small class="muted">Expected milk / day</small><div class="big">{fmtVol(exp.low)} – {fmtVol(exp.high)}</div><small class="muted">{exp.basis}</small></div>
                <div><small class="muted">Your 7-day average</small><div class="big">{act.ml ? fmtVol(act.ml) : '—'}</div><small class="muted">{act.feeds ? `${act.feeds.toFixed(1)} milk feeds / day` : 'no feeds logged'}</small></div>
              </div>
              {act.ml > 0 && <MilkGauge low={exp.low} high={exp.high} value={act.ml} />}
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

function MilkGauge({ low, high, value }) {
  const max = Math.max(high * 1.4, value * 1.1);
  const pct = (v) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <div class="milk-gauge">
      <span class="mg-band" style={{ left: pct(low), width: `calc(${pct(high)} - ${pct(low)})` }} />
      <span class="mg-dot" style={{ left: pct(value) }} />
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
