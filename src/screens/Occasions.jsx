// Birthdays, Christmas, Easter and your own events, each with a present list:
// what you're giving (idea → bought → wrapped → given) and what they got (with thank-yous and Easter eggs).
import { useState } from 'preact/hooks';
import { getState, setState, useStore, upsert, remove, uid, childList } from '../lib/store.js';
import { haptic } from '../lib/native.js';
import { Card, Btn, Chips, Field, Segmented, Toggle, SectionTitle, Empty, openSheet, toast, confirmDelete, useNow } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { ChildChip } from './Children.jsx';
import { allOccasions, nextOf, upcoming, whenText, ordinal, presentsFor, PRESETS, scheduleOccasionReminders } from '../lib/occasions.js';

export const STATUS = [
  { value: 'idea', label: 'Idea', icon: '💡' },
  { value: 'bought', label: 'Bought', icon: '🛍️' },
  { value: 'wrapped', label: 'Wrapped', icon: '🎁' },
  { value: 'given', label: 'Given', icon: '✅' },
];
const statusOf = (v) => STATUS.find((x) => x.value === (v || 'idea'));
const money = (n) => `£${(+n || 0).toFixed(2).replace(/\.00$/, '')}`;
const dateText = (d) => d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

const findOcc = (key, s = getState()) => allOccasions(s).find((o) => o.key === key);
const isFamily = (o) => o.kind === 'birthday' || o.kind === 'christmas' || o.kind === 'easter';

function summary(s, o, year) {
  const list = presentsFor(s, o.key, year);
  const give = list.filter((p) => p.dir === 'give');
  const got = list.filter((p) => p.dir === 'got');
  const bits = [];
  const ideas = give.filter((p) => (p.status || 'idea') === 'idea').length;
  const sorted = give.length - ideas;
  if (sorted) bits.push(`🛍️ ${sorted} sorted`);
  if (ideas) bits.push(`💡 ${ideas} to buy`);
  const eggs = got.filter((p) => p.egg).length;
  if (eggs) bits.push(`🥚 ${eggs}`);
  const gifts = got.length - eggs;
  if (gifts) bits.push(`🎁 ${gifts} received`);
  const thank = got.filter((p) => !p.thanked && p.who && !p.egg).length;
  if (thank) bits.push(`💌 ${thank} to thank`);
  return bits.join(' · ');
}

// ---------- Today card ----------
export function UpcomingOccasionCard() {
  const s = useStore();
  useNow(60 * 60e3);
  if (!s.settings.features?.occasions) return null;
  const soon = upcoming(s).filter(({ n }) => n.days <= 14).slice(0, 2);
  if (!soon.length) return null;
  return (
    <>
      {soon.map(({ o, n }) => (
        <Card key={o.key} class="occ-card glow-card pop-in" onClick={() => openOccasion(o.key)}>
          <span class="occ-emoji">{o.emoji}</span>
          <div class="grow">
            <b>{o.kind === 'birthday' && n.turns ? `${o.who} turns ${n.turns}` : o.name} {whenText(n.days)}</b>
            <div class="muted small">{dateText(n.date)}{summary(s, o, n.year) ? ` · ${summary(s, o, n.year)}` : ' · tap to plan presents'}</div>
          </div>
          <Icon name="chevron" size={18} />
        </Card>
      ))}
    </>
  );
}

// ---------- quick action ----------
export function quickPresent() {
  const next = upcoming()[0];
  if (!next) { openOccasionForm(); return; }
  openPresentForm({ occ: next.o.key, year: next.n.year, dir: next.o.kind === 'birthday' || next.o.kind === 'easter' ? 'got' : 'give' });
}

// ---------- page ----------
export function OccasionsScreen() {
  const s = useStore();
  useNow(60 * 60e3);
  const list = upcoming(s);
  const past = allOccasions(s).map((o) => ({ o, n: nextOf(o) })).filter((x) => x.n?.past);
  return (
    <div class="screen">
      <header class="screen-head"><h1>Occasions</h1><ChildChip />
        <button class="fab-small" onClick={() => openOccasionForm()} aria-label="Add a birthday or event"><Icon name="plus" /></button>
      </header>
      <p class="muted small">Birthdays, Christmas and Easter, with reminders and a present list for each – what you're giving and what they've been given.</p>
      {list.map(({ o, n }, i) => (
        <Card key={o.key} class="occ-row pop-in" delay={i * 35} onClick={() => openOccasion(o.key)}>
          <span class="occ-emoji">{o.emoji}</span>
          <div class="grow">
            <b>{o.kind === 'birthday' && n.turns ? `${o.name} · ${ordinal(n.turns)}` : o.name}</b>
            <div class="muted small">{dateText(n.date)} · {whenText(n.days)}</div>
            {summary(s, o, n.year) && <div class="occ-sum">{summary(s, o, n.year)}</div>}
          </div>
          <span class={`occ-days ${n.days <= 7 ? 'soon' : ''}`}>{n.days === 0 ? '🎉' : <>{n.days}<small>{n.days === 1 ? 'day' : 'days'}</small></>}</span>
        </Card>
      ))}
      {past.length > 0 && <SectionTitle>Past one-offs</SectionTitle>}
      {past.map(({ o }) => (
        <button key={o.key} type="button" class="list-row" onClick={() => openOccasion(o.key)}><span class="row-ico">{o.emoji}</span><span class="row-main"><span class="row-title">{o.name}</span><span class="row-sub">{o.date}</span></span></button>
      ))}
      <Card>
        <SectionTitle>Reminders</SectionTitle>
        <p class="muted small">You'll get a notification before each one at {String(s.settings.occasionHour ?? 9).padStart(2, '0')}:00.</p>
        <Chips multi options={[30, 14, 7, 3, 1, 0].map((d) => ({ value: d, label: d === 0 ? 'On the day' : d === 1 ? 'Day before' : `${d} days before` }))}
          value={s.settings.occasionRemind || []}
          onChange={(v) => { setState((st) => ({ settings: { ...st.settings, occasionRemind: v } })); setTimeout(() => scheduleOccasionReminders(), 50); }} />
      </Card>
    </div>
  );
}

// ---------- add / edit an occasion ----------
export function openOccasionForm(initial = null) {
  openSheet(({ close }) => <OccasionForm initial={initial} close={close} />, { title: initial ? 'Edit' : 'Add a birthday or event' });
}

const EMOJIS = ['🎂', '🎈', '🎁', '💝', '💐', '👔', '🎃', '🪔', '🕎', '🌙', '🎆', '⭐', '🏫', '👶', '💍', '🐣'];

function OccasionForm({ initial, close }) {
  const [o, setO] = useState(() => initial || { kind: 'birthday', name: '', emoji: '🎂', md: '', year: '', date: '', yearly: true });
  const set = (p) => setO((v) => ({ ...v, ...p }));
  const preset = PRESETS[o.kind];
  const save = () => {
    const item = { ...o, id: o.id || uid(), added: o.added || Date.now() };
    if (preset) { item.name = preset.name; item.emoji = o.emoji || preset.emoji; delete item.md; delete item.date; }
    else if (!item.name.trim()) { toast('Add a name', 'warn'); return; }
    else if (o.kind === 'birthday' || o.yearly) {
      if (!o.dateFull) { toast('Pick the date', 'warn'); return; }
      item.md = o.dateFull.slice(5); item.year = o.kind === 'birthday' && o.knowYear ? +o.dateFull.slice(0, 4) : null; delete item.date;
    } else {
      if (!o.dateFull) { toast('Pick the date', 'warn'); return; }
      item.date = o.dateFull; delete item.md;
    }
    if (o.kind === 'birthday' && item.name && !/birthday/i.test(item.name)) { item.who = item.name.trim(); item.name = `${item.name.trim()}'s birthday`; }
    delete item.dateFull; delete item.knowYear;
    upsert('occasions', item, 'added');
    haptic('success');
    setTimeout(() => scheduleOccasionReminders(), 50);
    close();
  };
  const year = new Date().getFullYear();
  return (
    <div class="form">
      <Field label="What is it?">
        <Chips options={[{ value: 'birthday', label: '🎂 Birthday' }, { value: 'mothers', label: '💐 Mother\'s Day' }, { value: 'fathers', label: '👔 Father\'s Day' }, { value: 'valentines', label: '💝 Valentine\'s' }, { value: 'custom', label: '⭐ Something else' }]}
          value={o.kind} onChange={(v) => v && set({ kind: v, emoji: PRESETS[v]?.emoji || (v === 'birthday' ? '🎂' : '⭐') })} />
      </Field>
      {!preset && (
        <>
          <Field label={o.kind === 'birthday' ? 'Whose birthday?' : 'Name'}><input class="input" value={o.who || o.name} placeholder={o.kind === 'birthday' ? 'e.g. Grandma' : 'e.g. Diwali, Eid, First day at nursery'} onInput={(e) => set({ name: e.currentTarget.value, who: undefined })} /></Field>
          <Field label="Date"><input class="input" type="date" value={o.dateFull || (o.md ? `${o.year || year}-${o.md}` : o.date) || ''} onInput={(e) => set({ dateFull: e.currentTarget.value })} /></Field>
          {o.kind === 'birthday'
            ? <Toggle label="I know the year they were born" sub="Shows how old they're turning" value={!!o.knowYear} onChange={(v) => set({ knowYear: v })} />
            : <Toggle label="Every year" sub="Otherwise it's a one-off" value={o.yearly !== false} onChange={(v) => set({ yearly: v })} />}
          <Field label="Icon"><div class="chips">{EMOJIS.map((e) => <button type="button" key={e} class={`chip emoji-chip ${o.emoji === e ? 'on' : ''}`} onClick={() => set({ emoji: e })}>{e}</button>)}</div></Field>
        </>
      )}
      {preset && <p class="muted small">{preset.emoji} {preset.name} {o.kind === 'mothers' ? '(UK Mothering Sunday) ' : ''}is worked out for you each year.</p>}
      <div class="row gap">
        {initial && <Btn kind="danger" onClick={() => confirmDelete(`Delete ${initial.name}? Its present lists go too.`, () => { remove('occasions', initial.id); setState((st) => ({ presents: st.presents.filter((p) => p.occ !== `occ:${initial.id}`) })); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

// ---------- one occasion ----------
export function openOccasion(key) {
  const o = findOcc(key);
  openSheet(({ close }) => <OccasionDetail occKey={key} close={close} />, { title: o ? `${o.emoji} ${o.name}` : 'Occasion' });
}

function OccasionDetail({ occKey, close }) {
  const s = useStore();
  const o = findOcc(occKey, s);
  const n = o && nextOf(o);
  const years = [...new Set([n?.year, ...(s.presents || []).filter((p) => p.occ === occKey).map((p) => p.year)].filter(Boolean))].sort((a, b) => b - a);
  const [year, setYear] = useState(n?.year);
  const [tab, setTab] = useState(o?.kind === 'easter' ? 'got' : 'give');
  if (!o) return <Empty icon="🎁" text="This occasion has been removed." />;
  const list = presentsFor(s, o.key, year);
  const give = list.filter((p) => p.dir === 'give');
  const got = list.filter((p) => p.dir === 'got');
  const spent = give.reduce((a, p) => a + (+p.price || 0), 0);
  const budgetKey = `${o.key}:${year}`;
  const budget = s.settings.budgets?.[budgetKey];
  const eggs = got.filter((p) => p.egg);
  const own = (s.occasions || []).find((x) => `occ:${x.id}` === o.key);
  return (
    <div class="form">
      <div class="occ-hero glass">
        <span class="occ-emoji big">{o.emoji}</span>
        <div class="grow">
          <b>{n?.past ? 'This has been and gone' : o.kind === 'birthday' && n?.turns ? `Turns ${n.turns} ${whenText(n.days)}` : `${whenText(n?.days ?? 0)}`}</b>
          {n && <div class="muted small">{n.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>}
        </div>
        {own && <button type="button" class="mini-btn" onClick={() => { close(); setTimeout(() => openOccasionForm({ ...own, dateFull: own.md ? `${own.year || new Date().getFullYear()}-${own.md}` : own.date, knowYear: !!own.year }), 220); }}><Icon name="edit" size={16} /></button>}
      </div>
      {years.length > 1 && <Chips options={years.map((y) => ({ value: y, label: String(y) }))} value={year} onChange={(v) => v && setYear(v)} />}
      <Segmented options={[{ value: 'give', label: `🎁 Giving (${give.length})` }, { value: 'got', label: `${o.kind === 'easter' ? '🥚' : '🎀'} Received (${got.length})` }]} value={tab} onChange={setTab} />
      {tab === 'give' ? (
        <>
          <div class="occ-budget">
            <span>Spent <b>{money(spent)}</b>{budget ? <> of {money(budget)}</> : ''}</span>
            <label class="budget-in">Budget £<input class="input" type="number" inputMode="decimal" min="0" value={budget ?? ''} placeholder="none"
              onChange={(e) => { const v = e.currentTarget.value; setState((st) => ({ settings: { ...st.settings, budgets: { ...(st.settings.budgets || {}), [budgetKey]: v === '' ? undefined : +v } } })); }} /></label>
          </div>
          {budget > 0 && <div class="progress"><span class={spent > budget ? 'over' : ''} style={{ width: `${Math.min(100, (spent / budget) * 100)}%` }} /></div>}
          {give.length ? STATUS.map((st) => {
            const items = give.filter((p) => (p.status || 'idea') === st.value);
            if (!items.length) return null;
            return (
              <div key={st.value}>
                <SectionTitle>{st.icon} {st.label} <span class="muted small">{items.length}</span></SectionTitle>
                {items.map((p) => <PresentRow key={p.id} p={p} />)}
              </div>
            );
          }) : <Empty icon="💡" text="No present ideas yet. Jot them down as you think of them." />}
          <Btn class="full" onClick={() => openPresentForm({ occ: o.key, year, dir: 'give', who: isFamily(o) && o.who ? o.who : '' })}>＋ Add a present to give</Btn>
        </>
      ) : (
        <>
          {o.kind === 'easter' && (
            <div class="egg-bar glass">
              <span class="egg-count">🥚 <b>{eggs.length}</b> egg{eggs.length === 1 ? '' : 's'}{eggs.length ? ` · ${eggs.filter((e) => e.eaten).length} eaten` : ''}</span>
              <Btn onClick={() => openPresentForm({ occ: o.key, year, dir: 'got', egg: true, title: 'Easter egg' })}>＋ Egg</Btn>
            </div>
          )}
          {got.length ? got.map((p) => <PresentRow key={p.id} p={p} />) : <Empty icon="🎀" text="Log presents as they're opened – who they're from, and tick off thank-yous." />}
          {(() => { const n = got.filter((p) => p.who && !p.thanked && !p.egg).length; return n ? <div class="hint-pill">💌 {n} thank-you{n === 1 ? '' : 's'} still to send</div> : null; })()}
          <Btn class="full" onClick={() => openPresentForm({ occ: o.key, year, dir: 'got' })}>＋ Add a present they got</Btn>
        </>
      )}
    </div>
  );
}

function PresentRow({ p }) {
  const kids = childList();
  const kid = p.childId && kids.length > 1 ? kids.find((k) => k.id === p.childId) : null;
  const next = () => {
    haptic('light');
    if (p.dir === 'give') {
      const i = STATUS.findIndex((x) => x.value === (p.status || 'idea'));
      upsert('presents', { id: p.id, status: STATUS[(i + 1) % STATUS.length].value }, 'added');
    } else if (p.egg) upsert('presents', { id: p.id, eaten: !p.eaten }, 'added');
    else upsert('presents', { id: p.id, thanked: !p.thanked }, 'added');
  };
  const tick = p.dir === 'give' ? statusOf(p.status).icon : p.egg ? (p.eaten ? '😋' : '🥚') : p.thanked ? '💌' : '✉️';
  const sub = [
    p.who && (p.dir === 'give' ? `for ${p.who}` : `from ${p.who}`),
    kid && `${kid.emoji} ${kid.name}`,
    p.price && money(p.price),
    p.dir === 'got' && !p.egg && p.who && (p.thanked ? 'thanked' : 'not thanked yet'),
    p.egg && (p.eaten ? 'eaten' : 'not eaten yet'),
    p.note,
  ].filter(Boolean).join(' · ');
  return (
    <div class="list-row present-row">
      <button type="button" class="present-tick" onClick={next} aria-label="Next status">{tick}</button>
      <button type="button" class="row-main" onClick={() => openPresentForm(p)}>
        <span class="row-title">{p.title || (p.egg ? 'Easter egg' : 'Present')}</span>
        <span class="row-sub">{sub || 'Tap to add details'}</span>
      </button>
    </div>
  );
}

// ---------- add / edit a present ----------
export function openPresentForm(initial) {
  openSheet(({ close }) => <PresentForm initial={initial} close={close} />, { title: initial?.id ? 'Edit present' : initial?.egg ? 'Easter egg 🥚' : initial?.dir === 'got' ? 'A present they got 🎀' : 'Present to give 🎁' });
}

function PresentForm({ initial, close }) {
  const s = useStore();
  const kids = childList(s);
  const occs = allOccasions(s);
  const [p, setP] = useState(() => ({ dir: 'give', status: 'idea', title: '', who: '', price: '', note: '', childId: s.baby.id, ...initial }));
  const set = (x) => setP((v) => ({ ...v, ...x }));
  const o = occs.find((x) => x.key === p.occ);
  const people = [...new Set([...(o?.kind === 'birthday' || o?.kind === 'christmas' ? kids.map((k) => k.name).filter(Boolean) : []), ...(s.presents || []).map((x) => x.who).filter(Boolean)])].slice(0, 10);
  const save = () => {
    if (!p.occ) { toast('Pick the occasion', 'warn'); return; }
    if (!p.title.trim() && !p.egg) { toast(p.dir === 'give' ? 'What is it?' : 'What did they get?', 'warn'); return; }
    const year = p.year || nextOf(o)?.year || new Date().getFullYear();
    upsert('presents', { ...p, id: p.id || uid(), year, added: p.added || Date.now(), title: p.title.trim(), who: p.who.trim(), price: p.price === '' ? '' : +p.price }, 'added');
    haptic('success');
    setTimeout(() => scheduleOccasionReminders(), 50);
    close();
    if (!initial?.id) toast(p.egg ? '🥚 Egg logged' : '🎁 Saved');
  };
  return (
    <div class="form">
      {!initial?.occ && (
        <Field label="For which occasion?">
          <Chips options={upcoming(s).slice(0, 8).map(({ o: x }) => ({ value: x.key, label: `${x.emoji} ${x.name}` }))} value={p.occ} onChange={(v) => v && set({ occ: v, year: nextOf(occs.find((x) => x.key === v))?.year })} />
        </Field>
      )}
      {!p.egg && <Segmented small options={[{ value: 'give', label: '🎁 Giving' }, { value: 'got', label: '🎀 Received' }]} value={p.dir} onChange={(v) => set({ dir: v })} />}
      <Field label={p.egg ? 'What kind of egg? (optional)' : p.dir === 'give' ? 'Present' : 'What did they get?'}>
        <input class="input" value={p.title} placeholder={p.egg ? 'e.g. Buttons egg' : 'e.g. Wooden train set'} onInput={(e) => set({ title: e.currentTarget.value })} />
      </Field>
      <Field label={p.dir === 'give' ? 'Who is it for?' : 'Who is it from?'}>
        <input class="input" value={p.who} placeholder={p.dir === 'give' ? 'e.g. Luna' : 'e.g. Nanny & Grandad'} onInput={(e) => set({ who: e.currentTarget.value })} />
        {people.length > 0 && <Chips options={people} value={p.who} onChange={(v) => set({ who: v || '' })} />}
      </Field>
      {p.dir === 'got' && kids.length > 1 && (
        <Field label="Which child?"><Chips options={kids.map((k) => ({ value: k.id, label: `${k.emoji} ${k.name || 'Baby'}` }))} value={p.childId} onChange={(v) => v && set({ childId: v })} /></Field>
      )}
      {p.dir === 'give' && (
        <>
          <Field label="Status"><Chips options={STATUS.map((x) => ({ value: x.value, label: `${x.icon} ${x.label}` }))} value={p.status || 'idea'} onChange={(v) => v && set({ status: v })} /></Field>
          <Field label="Price (optional)"><input class="input" type="number" inputMode="decimal" min="0" step="0.01" value={p.price} placeholder="£" onInput={(e) => set({ price: e.currentTarget.value })} /></Field>
        </>
      )}
      {p.dir === 'got' && !p.egg && <Toggle label="Thank-you sent" value={!!p.thanked} onChange={(v) => set({ thanked: v })} />}
      {p.egg && <Toggle label="Eaten" value={!!p.eaten} onChange={(v) => set({ eaten: v })} />}
      <Field label="Note (optional)"><input class="input" value={p.note} placeholder={p.dir === 'give' ? 'Where to buy, size, link…' : 'They loved it!'} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <div class="row gap">
        {initial?.id && <Btn kind="danger" onClick={() => confirmDelete('Delete this present?', () => { remove('presents', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}
