// Last wee / last poo at a glance, the too-long alerts, and constipation / diarrhoea episodes.
import { useState } from 'preact/hooks';
import { useStore, getState } from '../lib/store.js';
import { fmtTime, fmtDay, ago, toLocalInput, fromLocalInput, DAY } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Chips, Field, Btn, Toggle, SectionTitle, openSheet, toast, confirmDelete, useNow } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { alertCfg, setAlertCfg, sinceLast, limitText, fmtGap, GUT, activeGut, startGut, endGut, saveGut, deleteGut, isPoo } from '../lib/nappyAlerts.js';

const WEE_H = [3, 4, 5, 6, 8, 10, 12];
const POO_H = [24, 48, 72, 96, 120, 168];

function Tile({ ico, label, x, h, onClick }) {
  const cls = x.state === 'over' ? 'over' : x.state === 'soon' ? 'soon' : '';
  return (
    <button type="button" class={`since-tile ${cls}`} onClick={onClick}>
      <span class="since-top"><span class="since-ico">{ico}</span>{label}</span>
      <b class="since-big">{x.last ? fmtGap(x.gap) : '—'}</b>
      <span class="since-sub">{x.last ? `ago · ${fmtDay(x.last.t) === 'Today' ? '' : `${fmtDay(x.last.t)} `}${fmtTime(x.last.t)}` : 'none logged yet'}</span>
      <span class="since-lim">{x.on ? <>{x.state === 'over' ? '⚠️ over ' : 'alert at '}{limitText(h)}</> : 'alert off'}</span>
    </button>
  );
}

/** Two tiles: time since the last wet and the last dirty nappy. Tap to change the alerts. */
export function SinceCard() {
  useNow(60e3);
  const s = useStore();
  const cfg = alertCfg(s);
  const st = sinceLast(s.nappies, cfg);
  const gut = activeGut(s.gut);
  return (
    <Card class="since-card glow-card">
      <SectionTitle>Since the last… <button type="button" class="link small-link" onClick={() => openNappyAlerts()}>🔔 Alerts</button></SectionTitle>
      <div class="since-grid">
        <Tile ico="💧" label="Wee" x={st.wee} h={cfg.weeH} onClick={() => openNappyAlerts()} />
        <Tile ico="💩" label="Poo" x={gut?.kind === 'constipation' ? { ...st.poo, state: 'ok', on: false } : st.poo} h={cfg.pooH} onClick={() => openNappyAlerts()} />
      </div>
      {st.wee.state === 'over' && <div class="alert warn pop-in"><Icon name="alert" size={20} /><div><p>No wet nappy logged for {fmtGap(st.wee.gap)}. If it really has been that long, offer a feed or drink and watch for a dry mouth, drowsiness or a sunken soft spot – get medical advice if you're worried.</p></div></div>}
      {st.poo.state === 'over' && gut?.kind !== 'constipation' && <div class="alert info pop-in"><Icon name="alert" size={20} /><div><p>No poo for {fmtGap(st.poo.gap)}. That can be normal, especially for breastfed babies over 6 weeks. If they're straining or poo is hard, mark constipation below.</p></div></div>}
    </Card>
  );
}

export function openNappyAlerts() {
  const id = getState().baby.id;
  openSheet(() => <AlertsForm id={id} />, { title: 'Nappy alerts' });
}

function AlertsForm({ id }) {
  const s = useStore();
  const cfg = alertCfg(s, id);
  const set = (p) => { haptic('light'); setAlertCfg(id, p); };
  const name = s.baby.name || 'your baby';
  return (
    <div class="form">
      <p class="muted small">Get a heads-up when it's been a while since {name}'s last wee or poo. Starting points follow their age – change them to what's normal for {name}.</p>
      <Card class="sub-card">
        <Toggle label="💧 Wee alert" sub={`When no wet nappy for ${limitText(cfg.weeH)}`} value={cfg.wee} onChange={(v) => set({ wee: v })} />
        {cfg.wee && (
          <Field label="Alert after">
            <Chips options={[{ value: 0, label: `Auto (${limitText(cfg.d.weeH)})` }, ...WEE_H.map((h) => ({ value: h, label: `${h}h` }))]} value={cfg.weeAuto ? 0 : cfg.weeH} onChange={(v) => set({ weeH: v || null })} />
          </Field>
        )}
      </Card>
      <Card class="sub-card">
        <Toggle label="💩 Poo alert" sub={`When no dirty nappy for ${limitText(cfg.pooH)}`} value={cfg.poo} onChange={(v) => set({ poo: v })} />
        {cfg.poo && (
          <Field label="Alert after" hint="Breastfed babies over 6 weeks can go several days without a poo. Formula-fed babies usually go at least every 2–3 days.">
            <Chips options={[{ value: 0, label: `Auto (${limitText(cfg.d.pooH)})` }, ...POO_H.map((h) => ({ value: h, label: limitText(h) }))]} value={cfg.pooAuto ? 0 : cfg.pooH} onChange={(v) => set({ pooH: v || null })} />
          </Field>
        )}
      </Card>
      <Card class="sub-card">
        <Toggle label="Phone notification" sub="Also send a notification, not just show it in the app" value={cfg.notify} onChange={(v) => set({ notify: v })} />
        <Toggle label="Quiet overnight" sub="Hold notifications from 10pm until 7am – nappies often aren't changed overnight" value={cfg.night} onChange={(v) => set({ night: v })} />
      </Card>
    </div>
  );
}

// ---------- constipation / diarrhoea ----------
const ADVICE = {
  constipation: [
    'Signs: fewer poos than usual, hard or pellet-like poo, straining or seeming uncomfortable.',
    'Formula: make bottles exactly as the tin says – too much powder can cause it. Offer extra sips of cooled boiled water between feeds.',
    'On solids: more water, and fruit and veg like pear, prune or apricot. Gentle tummy massage and cycling their legs can help.',
    'Speak to your GP or health visitor if it lasts, or there is blood in the poo or they seem unwell.',
  ],
  diarrhoea: [
    'Keep up feeds – breast or bottle as normal – and offer small, frequent drinks.',
    'Watch wet nappies: fewer wet nappies, a dry mouth, drowsiness or a sunken soft spot can mean dehydration – get urgent advice.',
    'Call NHS 111 or your GP if it lasts more than 5–7 days, there is blood in the poo, or they are under 3 months with a fever.',
    'Keep them off nursery until 2 days after the last episode.',
  ],
};

/** The current tummy state – normal, constipated or diarrhoea – with tips while it lasts. */
export function GutCard() {
  useNow(60e3);
  const gutAll = useStore((s) => s.gut || []);
  const nappies = useStore((s) => s.nappies);
  const gut = activeGut(gutAll);
  const [tips, setTips] = useState(false);
  const pick = (v) => {
    haptic('medium');
    if (v === 'normal') { if (gut) { endGut(); toast(`${GUT[gut.kind].label === 'Constipated' ? 'Constipation' : 'Diarrhoea'} marked as over ✨`); } return; }
    if (gut?.kind === v) return;
    startGut(v); toast(v === 'constipation' ? 'Marked as constipated' : 'Diarrhoea episode started');
  };
  const g = gut && GUT[gut.kind];
  const inEp = gut ? nappies.filter((n) => n.t >= gut.start && isPoo(n)) : [];
  const watery = inEp.filter((n) => ['Watery', 'Runny'].includes(n.consistency)).length;
  const past = gutAll.filter((x) => x.end).slice(0, 4);
  return (
    <Card class="gut-card">
      <SectionTitle>Tummy</SectionTitle>
      <div class="segmented gut-seg">
        {[{ v: 'normal', l: '😊 Normal' }, { v: 'constipation', l: '🪨 Constipated' }, { v: 'diarrhoea', l: '💦 Diarrhoea' }].map((o) => (
          <button type="button" key={o.v} class={(gut ? gut.kind === o.v : o.v === 'normal') ? 'on' : ''} onClick={() => pick(o.v)}>{o.l}</button>
        ))}
      </div>
      {gut && (
        <div class="gut-now pop-in" style={{ '--gut': g.colour }}>
          <div class="row gap">
            <span class="grow"><b>{g.label}</b> since {fmtDay(gut.start) === 'Today' ? fmtTime(gut.start) : `${fmtDay(gut.start)} ${fmtTime(gut.start)}`} · {fmtGap(Date.now() - gut.start)}</span>
            <button type="button" class="mini-btn" onClick={() => openGutEdit(gut)}>Edit</button>
          </div>
          <div class="muted small">{inEp.length} poo{inEp.length === 1 ? '' : 's'} since{gut.kind === 'diarrhoea' && inEp.length ? ` · ${watery} watery or runny` : ''}{gut.kind === 'diarrhoea' && gut.start < Date.now() - 5 * DAY ? ' · lasting over 5 days – speak to your GP' : ''}</div>
          <button type="button" class="link small-link" onClick={() => setTips(!tips)}>{tips ? 'Hide tips' : 'What helps?'}</button>
          {tips && (
            <ul class="gut-tips pop-in">
              {ADVICE[gut.kind].map((t) => <li key={t}>{t}</li>)}
              <li><a href={g.nhs} target="_blank" rel="noopener">More on the NHS website ↗</a></li>
            </ul>
          )}
        </div>
      )}
      {past.length > 0 && (
        <div class="gut-past">
          {past.map((x) => (
            <button type="button" key={x.id} class="gut-row" onClick={() => openGutEdit(x)}>
              <span>{GUT[x.kind]?.icon}</span>
              <span class="grow">{GUT[x.kind]?.label} · {fmtDay(x.start)}</span>
              <span class="muted small">{fmtGap(x.end - x.start)}</span>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

export function openGutEdit(item) {
  openSheet(({ close }) => <GutEdit item={item} close={close} />, { title: GUT[item.kind]?.label || 'Episode' });
}

function GutEdit({ item, close }) {
  const [g, setG] = useState(item);
  const set = (p) => setG((x) => ({ ...x, ...p }));
  const save = () => { saveGut({ ...g, end: g.end ? Math.max(g.end, g.start) : null }); toast('Saved'); close(); };
  return (
    <div class="form">
      <Field label="Type"><Chips options={Object.entries(GUT).map(([v, x]) => ({ value: v, label: `${x.icon} ${x.label}` }))} value={g.kind} onChange={(v) => v && set({ kind: v })} /></Field>
      <Field label="Started"><input class="input" type="datetime-local" value={toLocalInput(g.start)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) set({ start: v }); }} /></Field>
      <Field label="Ended">
        {g.end ? (
          <div class="row gap">
            <input class="input" type="datetime-local" value={toLocalInput(g.end)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) set({ end: v }); }} />
            {!item.end || activeGut(getState().gut) == null ? <button type="button" class="mini-btn" onClick={() => set({ end: null })}>Still going</button> : null}
          </div>
        ) : <button type="button" class="mini-btn" onClick={() => set({ end: Date.now() })}>Over now</button>}
      </Field>
      <Field label="Notes"><input class="input" value={g.note || ''} onInput={(e) => set({ note: e.currentTarget.value })} placeholder="e.g. after starting solids, prune juice helped" /></Field>
      <div class="row gap sticky-actions">
        <Btn kind="ghost" onClick={() => confirmDelete('Delete this episode?', () => { deleteGut(item.id); close(); })}><Icon name="trash" size={18} /></Btn>
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

/** For Today: only shows when a nappy alert is over its limit, or a tummy episode is going on. */
export function NappyBanner({ go }) {
  useNow(60e3);
  const s = useStore();
  if (!s.nappies.length) return null;
  const cfg = alertCfg(s);
  const st = sinceLast(s.nappies, cfg);
  const gut = activeGut(s.gut);
  const rows = [];
  if (st.wee.state === 'over') rows.push({ id: 'w', ico: '💧', text: <>No wet nappy for <b>{fmtGap(st.wee.gap)}</b></> });
  if (st.poo.state === 'over' && gut?.kind !== 'constipation') rows.push({ id: 'p', ico: '💩', text: <>No poo for <b>{fmtGap(st.poo.gap)}</b></> });
  if (gut) rows.push({ id: 'g', ico: GUT[gut.kind].icon, text: <><b>{GUT[gut.kind].label}</b> since {ago(gut.start)}</> });
  if (!rows.length) return null;
  return (
    <div class="low-banner pop-in">
      {rows.map((r) => (
        <div key={r.id} class="low-row">
          <span class="low-ico">{r.ico}</span>
          <span class="grow">{r.text}</span>
          <button type="button" class="mini-btn" onClick={go}>Nappies</button>
        </div>
      ))}
    </div>
  );
}
