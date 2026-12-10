import { useState } from 'preact/hooks';
import { Board } from '../ui/Board.jsx';
import { useStore, setState, upsert, remove, uid } from '../lib/store.js';
import { ALLERGENS, allFoods, findFood } from '../lib/foods.js';
import { fmtDay, toLocalInput, fromLocalInput, todayIso, fmtDate } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Btn, Field, Chips, Segmented, SectionTitle, Empty, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { solidsItems } from './Solids.jsx';
import { RowTime } from '../ui/who.jsx';

// ---------------- allergies ----------------
export const ALLERGY_TYPES = [
  { value: 'ige', label: 'Immediate (IgE)', hint: 'Reacts within minutes to 2 hours – hives, swelling, vomiting' },
  { value: 'non-ige', label: 'Delayed (non-IgE)', hint: 'Hours to days later – eczema, reflux, loose stools, colic' },
  { value: 'intolerance', label: 'Intolerance', hint: 'Not an immune reaction, e.g. lactose intolerance' },
  { value: 'suspected', label: 'Suspected', hint: 'Not confirmed yet – being looked into' },
];
export const SEVERITIES = [
  { value: 'mild', label: 'Mild', color: '#86efac' },
  { value: 'moderate', label: 'Moderate', color: '#fcd34d' },
  { value: 'severe', label: 'Severe', color: '#fb923c' },
  { value: 'anaphylaxis', label: 'Anaphylaxis', color: '#f87171' },
];
const SYMPTOMS = ['Hives / rash', 'Eczema flare', 'Swelling (lips, face, eyes)', 'Vomiting', 'Reflux', 'Diarrhoea', 'Blood or mucus in poo', 'Constipation', 'Colic / crying', 'Runny nose / sneezing', 'Coughing / wheeze', 'Breathing difficulty', 'Floppy / pale'];

const allergenLabel = (a) => ALLERGENS[a.allergen] || a.custom || a.allergen || 'Allergy';

/** Active allergies for the current child (not outgrown). */
export const activeAllergies = (s) => (s.allergies || []).filter((a) => a.status !== 'outgrown');

/** Is `allergenKey` (e.g. 'milk') a known, active allergy for this child? */
export function allergyFor(s, allergenKey) {
  return activeAllergies(s).find((a) => a.allergen === allergenKey);
}

export function openAllergy(initial) {
  openSheet(({ close }) => <AllergyForm initial={initial} close={close} />, { title: initial ? 'Edit allergy' : 'Add an allergy' });
}

function AllergyForm({ initial, close }) {
  const [a, setA] = useState(() => initial || { allergen: 'milk', custom: '', type: 'non-ige', severity: 'mild', symptoms: [], diagnosedBy: '', since: todayIso(), plan: '', status: 'active', note: '' });
  const set = (p) => setA((x) => ({ ...x, ...p }));
  const save = () => {
    if (a.allergen === 'other' && !a.custom.trim()) { toast('Name the allergy', 'warn'); return; }
    upsert('allergies', { ...a, id: a.id || uid() }, null);
    haptic('success'); toast(initial ? 'Allergy updated' : 'Allergy added');
    close();
  };
  return (
    <div class="form">
      <Field label="Allergic to">
        <Chips options={[...Object.entries(ALLERGENS).map(([value, label]) => ({ value, label })), { value: 'other', label: 'Something else' }]} value={a.allergen} onChange={(v) => v && set({ allergen: v })} />
      </Field>
      {a.allergen === 'other' && <Field label="What?"><input class="input" value={a.custom} onInput={(e) => set({ custom: e.currentTarget.value })} placeholder="e.g. Kiwi, Strawberry, Penicillin" /></Field>}
      {a.allergen === 'milk' && <div class="hint-pill">Cows' milk protein allergy (CMPA) is the most common food allergy in babies. Many outgrow it, often with the help of the <b>milk ladder</b> – you can track it below once you've added this.</div>}
      <Field label="Type">
        <Chips options={ALLERGY_TYPES.map((t) => ({ value: t.value, label: t.label }))} value={a.type} onChange={(v) => v && set({ type: v })} />
        <span class="field-hint">{ALLERGY_TYPES.find((t) => t.value === a.type)?.hint}</span>
      </Field>
      <Field label="How bad can it be?">
        <div class="sev-row">
          {SEVERITIES.map((v) => <button type="button" key={v.value} class={`sev-chip ${a.severity === v.value ? 'on' : ''}`} style={{ '--c': v.color }} onClick={() => set({ severity: v.value })}>{v.label}</button>)}
        </div>
      </Field>
      <Field label="Symptoms they get"><Chips multi options={SYMPTOMS} value={a.symptoms} onChange={(v) => set({ symptoms: v })} /></Field>
      <Field label="What to do if they react" hint="Shown at the top of the allergy page and on the nursery / childminder handover.">
        <textarea class="input" rows="3" value={a.plan} onInput={(e) => set({ plan: e.currentTarget.value })} placeholder="e.g. Give 2.5 ml antihistamine. If lips swell or breathing changes, use the adrenaline pen and call 999." />
      </Field>
      <div class="grid2">
        <Field label="Diagnosed by"><input class="input" value={a.diagnosedBy} onInput={(e) => set({ diagnosedBy: e.currentTarget.value })} placeholder="GP, allergy clinic…" /></Field>
        <Field label="Since"><input class="input" type="date" value={a.since} max={todayIso()} onInput={(e) => set({ since: e.currentTarget.value })} /></Field>
      </div>
      <Field label="Status"><Segmented small options={[{ value: 'active', label: 'Current' }, { value: 'outgrown', label: 'Outgrown 🎉' }]} value={a.status} onChange={(v) => set({ status: v })} /></Field>
      <Field label="Notes"><textarea class="input" rows="2" value={a.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this allergy?', () => { remove('allergies', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

// ---------------- milk ladder ----------------
// Based on the UK iMAP milk ladder (2017) used by the NHS for non-IgE cows' milk allergy.
export const LADDER = [
  { step: 1, icon: '🍪', title: 'Biscuit', food: 'Malted milk biscuit, or a homemade biscuit with milk baked in', target: '1 biscuit', why: 'Milk baked for a long time at a high heat changes the protein, so it\'s the easiest to tolerate.' },
  { step: 2, icon: '🧁', title: 'Muffin / cake', food: 'Homemade muffin, cupcake or sponge with milk and butter baked in', target: '1 small muffin', why: 'Still well baked, but more milk per portion.' },
  { step: 3, icon: '🥞', title: 'Pancake', food: 'Pancake, Yorkshire pudding or waffle made with milk', target: '1 small pancake', why: 'Cooked for a shorter time, so the milk protein is less changed.' },
  { step: 4, icon: '🧀', title: 'Cheese', food: 'Hard cheese like cheddar, or cheese on pizza / in a sauce', target: 'about 15 g (a matchbox-size piece)', why: 'Cheese is less processed than baked milk.' },
  { step: 5, icon: '🥄', title: 'Yoghurt', food: 'Yoghurt, fromage frais, custard, rice pudding', target: 'a 125 g pot', why: 'Fresh, lightly heated milk products.' },
  { step: 6, icon: '🥛', title: 'Milk', food: 'Pasteurised cows\' milk (or their usual infant formula instead of a special one)', target: 'their usual milk amount', why: 'The last step – fresh milk with no cooking at all.' },
];
export const LADDER_AMOUNTS = [{ value: 0.1, label: 'Taste' }, { value: 0.25, label: '¼' }, { value: 0.5, label: '½' }, { value: 0.75, label: '¾' }, { value: 1, label: 'Full' }];
export const LADDER_REACTIONS = [
  { value: 'none', label: '😊 No reaction' },
  { value: 'mild', label: '🤔 Mild (rash, tummy, loose poo)' },
  { value: 'reaction', label: '😣 Clear reaction' },
  { value: 'severe', label: '🚨 Swelling / breathing' },
];
const READY_DAYS = 3;

/** Which milk-ladder step a milk-containing food belongs to (by name), or 6 if unsure. */
export function ladderStepOf(food) {
  const n = (food?.name || '').toLowerCase();
  if (/biscuit|cookie|cracker|rusk|digestive/.test(n)) return 1;
  if (/muffin|cake|sponge|scone|brioche|bread|toast|croissant/.test(n)) return 2;
  if (/pancake|crepe|waffle|yorkshire|french toast|batter/.test(n)) return 3;
  if (/cheese|cheddar|mozzarella|parmesan|pizza|lasagne|mac/.test(n)) return 4;
  if (/yog|fromage|custard|rice pudding|ice cream|kefir|cream cheese|ricotta/.test(n)) return 5;
  return 6;
}

/** Where the ladder is, and what EveryCoo suggests next. */
export function ladderAdvice(ladder) {
  if (!ladder?.active) return null;
  const step = ladder.step;
  const logs = (ladder.log || []).slice().sort((a, b) => b.t - a.t);
  const atStep = logs.filter((l) => l.step === step);
  const last = logs[0];
  if (last?.reaction === 'severe') return { level: 'emergency', text: 'A severe reaction was logged. If they have swelling of the lips, face or tongue, or any breathing difficulty, call 999 now. Stop the ladder and speak to your allergy team before starting again.' };
  if (last?.reaction === 'reaction') return { level: 'back', text: `They reacted on step ${last.step}. Go back to the last step they were fine with${last.step > 1 ? ` (step ${last.step - 1})` : ''} for a while, and let your GP or dietitian know.` };
  if (last?.reaction === 'mild') return { level: 'hold', text: 'Mild symptoms – stay on this amount (or drop back a little) for a few days before increasing again.' };
  // consecutive good full-amount days at the current step (one per calendar day)
  const days = new Set();
  for (const l of atStep) {
    if (l.reaction !== 'none' || l.amount < 1) break;
    days.add(new Date(l.t).toDateString());
  }
  if (days.size >= READY_DAYS && step < 6) return { level: 'ready', text: `${days.size} days of the full amount with no reaction – they may be ready to try step ${step + 1}. Check with your dietitian if they've asked you to wait longer.`, ready: true };
  if (days.size >= READY_DAYS && step === 6) return { level: 'done', text: 'Full milk portions with no reaction – amazing! Tell your GP or dietitian; they may say the allergy has been outgrown.' };
  const best = Math.max(0, ...atStep.filter((l) => l.reaction === 'none').map((l) => l.amount));
  const next = LADDER_AMOUNTS.find((a) => a.value > best + 1e-6);
  return { level: 'build', text: atStep.length ? `Build up slowly – next time try ${next ? next.label.toLowerCase() : 'the full amount'}${next?.value === 0.1 ? '' : ' of the target'}, once a day.` : 'Start with a tiny taste, once a day, and build up over about a week.', progress: days.size };
}

export function openLadderLog() {
  openSheet(({ close }) => <LadderLog close={close} />, { title: 'Milk ladder 🪜' });
}

function LadderLog({ close }) {
  const ladder = useStore((s) => s.ladder);
  const [t, setT] = useState(Date.now());
  const [amount, setAmount] = useState(0.25);
  const [reaction, setReaction] = useState('none');
  const [note, setNote] = useState('');
  if (!ladder?.active) return <Empty icon="🪜" text="Start the milk ladder from Health → Allergy first." />;
  const st = LADDER[ladder.step - 1];
  const save = () => {
    const log = [...(ladder.log || []), { id: uid(), t, step: ladder.step, amount, reaction, note }];
    setState((s) => ({ ladder: { ...s.ladder, log } }));
    haptic(reaction === 'none' ? 'success' : 'warning');
    toast(reaction === 'none' ? 'Logged – great job! 🌟' : 'Logged', reaction === 'none' ? 'ok' : 'warn');
    close();
  };
  return (
    <div class="form">
      <div class="ladder-now"><span class="ladder-ico">{st.icon}</span><div><b>Step {st.step}: {st.title}</b><div class="muted small">{st.food}. Target: {st.target}.</div></div></div>
      <Field label="How much did they have?"><Chips options={LADDER_AMOUNTS} value={amount} onChange={(v) => v && setAmount(v)} /></Field>
      <Field label="Any reaction? (watch for up to 48 hours)"><Chips options={LADDER_REACTIONS} value={reaction} onChange={(v) => v && setReaction(v)} /></Field>
      {reaction === 'severe' && <div class="alert danger big shake"><Icon name="alert" size={24} /><div><b>Get help now</b><p>Swelling of the lips, face or tongue, or any breathing difficulty: call 999. Use their adrenaline pen if they have one.</p><a class="btn btn-danger call-btn" href="tel:999">📞 Call 999</a></div></div>}
      <Field label="Time"><input class="input" type="datetime-local" value={toLocalInput(t)} onInput={(e) => { const v = fromLocalInput(e.currentTarget.value); if (v) setT(v); }} /></Field>
      <Field label="Notes"><input class="input" value={note} onInput={(e) => setNote(e.currentTarget.value)} placeholder="Which food, symptoms…" /></Field>
      <div class="row gap sticky-actions"><Btn class="grow" onClick={save}>Log it</Btn></div>
    </div>
  );
}

const setLadder = (patch) => setState((s) => ({ ladder: { ...(s.ladder || { step: 1, log: [] }), ...patch } }));

function LadderCard() {
  const s = useStore();
  const ladder = s.ladder;
  const milk = allergyFor(s, 'milk');
  if (!ladder?.active) {
    return (
      <Card class="ladder-card">
        <SectionTitle>Milk ladder 🪜</SectionTitle>
        <p class="small">A step-by-step way to slowly reintroduce milk for babies with cows' milk allergy, starting with well-baked milk (biscuits) and ending with fresh milk. It's usually started from around 9–12 months, once they're eating well.</p>
        <div class="ladder-steps mini">{LADDER.map((l) => <span key={l.step} title={l.title}>{l.icon}</span>)}</div>
        <div class="alert info"><Icon name="alert" size={18} /><div><p><b>Only start with the OK from your GP, dietitian or allergy team.</b> It's generally for delayed (non-IgE) milk allergy. Babies with immediate (IgE) allergy or anaphylaxis usually do this in clinic.</p></div></div>
        {milk?.type === 'ige' || milk?.severity === 'anaphylaxis' ? <p class="warn-txt small">Their milk allergy is marked as immediate/severe – please check with the allergy team before using the ladder at home.</p> : null}
        <Btn class="full" onClick={() => { setLadder({ active: true, step: ladder?.step || 1, startedAt: Date.now(), log: ladder?.log || [] }); haptic('success'); }}>{ladder?.log?.length ? 'Restart the ladder' : 'Start the milk ladder'}</Btn>
      </Card>
    );
  }
  const adv = ladderAdvice(ladder);
  const logs = (ladder.log || []).slice().sort((a, b) => b.t - a.t);
  return (
    <Card class="ladder-card glow-card">
      <SectionTitle>Milk ladder 🪜 <span class="pill">Step {ladder.step} of 6</span></SectionTitle>
      <div class="ladder-steps">
        {LADDER.map((l) => (
          <button type="button" key={l.step} class={`lad ${l.step < ladder.step ? 'done' : l.step === ladder.step ? 'on' : ''}`}
            onClick={() => confirmDelete(`Move to step ${l.step} (${l.title})?`, () => { setLadder({ step: l.step }); haptic('medium'); }, 'Move')}>
            <span class="lad-ico">{l.step < ladder.step ? '✅' : l.icon}</span><small>{l.title}</small>
          </button>
        ))}
      </div>
      <div class="ladder-now">
        <span class="ladder-ico bounce-in" key={ladder.step}>{LADDER[ladder.step - 1].icon}</span>
        <div><b>{LADDER[ladder.step - 1].food}</b><div class="muted small">Target: {LADDER[ladder.step - 1].target} a day · {LADDER[ladder.step - 1].why}</div></div>
      </div>
      {adv && (
        <div class={`alert ${adv.level === 'emergency' || adv.level === 'back' ? 'danger' : adv.level === 'hold' ? 'warn' : 'info'} pop-in`}>
          {adv.level === 'ready' || adv.level === 'done' ? <span class="big-emoji">🎉</span> : adv.level === 'build' ? <span class="big-emoji">🪜</span> : <Icon name="alert" size={20} />}
          <div>
            <p>{adv.text}</p>
            {adv.progress != null && <div class="ladder-dots">{Array.from({ length: READY_DAYS }, (_, i) => <span key={i} class={i < adv.progress ? 'on' : ''} />)}<small>good full days</small></div>}
            {adv.ready && <Btn class="small-btn" onClick={() => { setLadder({ step: ladder.step + 1 }); haptic('success'); toast(`Step ${ladder.step + 1} – ${LADDER[ladder.step].title}! 🎉`); }}>Move to step {ladder.step + 1}</Btn>}
            {adv.level === 'emergency' && <a class="btn btn-danger call-btn" href="tel:999">📞 Call 999</a>}
            {adv.level === 'back' && ladder.step > 1 && <Btn kind="ghost" class="small-btn" onClick={() => setLadder({ step: ladder.step - 1 })}>Go back to step {ladder.step - 1}</Btn>}
          </div>
        </div>
      )}
      <Btn class="full" onClick={openLadderLog}><Icon name="plus" size={18} /> Log today's ladder food</Btn>
      {logs.length > 0 && (
        <div class="ladder-log">
          {logs.slice(0, 10).map((l) => (
            <div class="list-row" key={l.id}>
              <span class="row-ico">{LADDER[l.step - 1]?.icon}</span>
              <span class="row-main"><span class="row-title">Step {l.step} · {LADDER_AMOUNTS.find((a) => a.value === l.amount)?.label || l.amount}</span><span class="row-sub">{LADDER_REACTIONS.find((r) => r.value === l.reaction)?.label}{l.note ? ` · ${l.note}` : ''}</span></span>
              <RowTime x={l}>{fmtDay(l.t)}</RowTime>
            </div>
          ))}
        </div>
      )}
      <button type="button" class="link small" onClick={() => confirmDelete('Stop the milk ladder? The history is kept.', () => setLadder({ active: false }), 'Stop')}>Stop / pause the ladder</button>
      <p class="muted small">Based on the iMAP milk ladder used across the NHS. Follow your dietitian's plan if it differs.</p>
    </Card>
  );
}

// ---------------- panel ----------------
export function AllergyPanel() {
  const s = useStore();
  const all = s.allergies || [];
  const active = all.filter((a) => a.status !== 'outgrown');
  const outgrown = all.filter((a) => a.status === 'outgrown');
  const serious = active.filter((a) => a.severity === 'severe' || a.severity === 'anaphylaxis');
  const foods = allFoods(s.custom.customFoods);
  const reactions = [
    ...s.feeds.filter((f) => f.type === 'solids' && f.reaction === 'reaction').map((f) => ({ t: f.start, icon: '🥣', text: solidsItems(f, foods).map((i) => findFood(foods, i.food)?.name || i.food).join(', '), note: f.note })),
    ...((s.ladder?.log) || []).filter((l) => l.reaction && l.reaction !== 'none').map((l) => ({ t: l.t, icon: '🪜', text: `Milk ladder step ${l.step} – ${LADDER_REACTIONS.find((r) => r.value === l.reaction)?.label.replace(/^\S+\s/, '')}`, note: l.note })),
  ].sort((a, b) => b.t - a.t);
  return (
    <Board id="allergy" title="Allergies">
      {serious.map((a) => (
        <div key={a.id} class="alert danger big pop-in">
          <Icon name="alert" size={24} />
          <div><b>{SEVERITIES.find((v) => v.value === a.severity)?.label} {allergenLabel(a).toLowerCase()} allergy</b>
            <p>{a.plan || 'Add what to do if they react, so carers know.'}</p></div>
        </div>
      ))}
      <Card key="card">
        <SectionTitle>Allergies</SectionTitle>
        {!active.length && <p class="muted">No allergies recorded. Add any your GP or allergy clinic has confirmed (or that you suspect) – EveryCoo will warn you when a meal contains them.</p>}
        {active.map((a, i) => {
          const sev = SEVERITIES.find((v) => v.value === a.severity);
          return (
            <button type="button" key={a.id} class="allergy-row pop-in" style={{ '--d': `${i * 40}ms`, '--c': sev?.color }} onClick={() => openAllergy(a)}>
              <span class="allergy-dot" />
              <span class="row-main">
                <span class="row-title">{allergenLabel(a)} <span class="tag" style={{ background: `color-mix(in srgb, ${sev?.color} 30%, transparent)` }}>{sev?.label}</span></span>
                <span class="row-sub">{ALLERGY_TYPES.find((t) => t.value === a.type)?.label}{a.symptoms?.length ? ` · ${a.symptoms.slice(0, 3).join(', ')}` : ''}</span>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          );
        })}
        <Btn kind="ghost" class="full" onClick={() => openAllergy()}><Icon name="plus" size={18} /> Add allergy</Btn>
      </Card>
      <LadderCard key="ladder-card" />
      {reactions.length > 0 && (
        <Card class="list-card">
          <SectionTitle>Reactions</SectionTitle>
          {reactions.slice(0, 12).map((r, i) => (
            <div class="list-row" key={i}>
              <span class="row-ico">{r.icon}</span>
              <span class="row-main"><span class="row-title">{r.text}</span>{r.note && <span class="row-sub">{r.note}</span>}</span>
              <RowTime x={r}>{fmtDay(r.t)}</RowTime>
            </div>
          ))}
        </Card>
      )}
      {outgrown.length > 0 && (
        <Card>
          <SectionTitle>Outgrown 🎉</SectionTitle>
          {outgrown.map((a) => <button type="button" key={a.id} class="chip" onClick={() => openAllergy(a)}>{allergenLabel(a)}{a.since ? ` · since ${fmtDate(a.since)}` : ''}</button>)}
        </Card>
      )}
      <p key="p" class="muted small center disclaimer">If your baby has swelling of the lips, face or tongue, or difficulty breathing after eating, call 999.</p>
    </Board>
  );
}

export { allergenLabel };
