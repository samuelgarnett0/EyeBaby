import { ChildChip } from './Children.jsx';
import { useState } from 'preact/hooks';
import { useStore, upsert, remove } from '../lib/store.js';
import { fmtDate, fmtAge, todayIso } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Segmented, SectionTitle, Empty, Btn, Field, Chips, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';

export const CATEGORIES = [
  { id: 'motor', label: 'Movement', icon: '🧸', color: '#86efac' },
  { id: 'social', label: 'Social', icon: '😊', color: '#fcd34d' },
  { id: 'words', label: 'Talking', icon: '🗣️', color: '#c4b5fd' },
  { id: 'feeding', label: 'Feeding', icon: '🥄', color: '#fdba74' },
  { id: 'teeth', label: 'Teeth', icon: '🦷', color: '#7dd3fc' },
  { id: 'firsts', label: 'Firsts', icon: '⭐', color: '#f9a8d4' },
];

// Suggested milestones in rough typical order (ages are only a loose guide).
export const PRESETS = {
  motor: ['Holds head up', 'Rolled over', 'Rolls both ways', 'Sitting unassisted', 'Crawling', 'Pulls to stand', 'Cruising furniture', 'First steps', 'Walking alone', 'Climbs stairs', 'Running', 'Jumping'],
  social: ['First smile', 'First laugh', 'Recognises parents', 'Plays peek-a-boo', 'Waves bye-bye', 'Claps hands', 'First hug', 'Blows a kiss'],
  words: ['Cooing', 'Babbling', 'Responds to name', 'First word', 'Says mama', 'Says dada', 'Two-word phrase', 'First sentence'],
  feeding: ['First solids', 'Holds own bottle', 'Drinks from a cup', 'Finger foods', 'Uses a spoon'],
  teeth: ['First tooth', 'Top teeth', 'First molar', 'First brushing'],
  firsts: ['First bath', 'Slept through the night', 'First haircut', 'First holiday', 'First swim', 'First birthday', 'First snow'],
};

export function openMilestone(initial, preset) {
  openSheet(({ close }) => <MilestoneForm initial={initial} preset={preset} close={close} />, { title: initial ? 'Edit milestone' : 'New milestone 🎉' });
}
export function openWord(initial) {
  openSheet(({ close }) => <WordForm initial={initial} close={close} />, { title: initial ? 'Edit word' : 'New word 🗣️' });
}

function celebrate() {
  haptic('success');
  const host = document.createElement('div');
  host.className = 'confetti';
  const colors = ['#f9a8d4', '#fcd34d', '#86efac', '#7dd3fc', '#c4b5fd', '#fdba74'];
  for (let i = 0; i < 36; i++) {
    const s = document.createElement('i');
    s.style.setProperty('--x', `${(Math.random() - 0.5) * 340}px`);
    s.style.setProperty('--y', `${-180 - Math.random() * 300}px`);
    s.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    s.style.setProperty('--d', `${Math.random() * 120}ms`);
    s.style.background = colors[i % colors.length];
    host.appendChild(s);
  }
  document.body.appendChild(host);
  setTimeout(() => host.remove(), 1700);
}

function MilestoneForm({ initial, preset, close }) {
  const [m, setM] = useState(() => initial || { cat: preset?.cat || 'motor', title: preset?.title || '', date: todayIso(), note: '', word: '' });
  const set = (p) => setM((x) => ({ ...x, ...p }));
  const save = () => {
    if (!m.title.trim()) { toast('What happened?', 'warn'); return; }
    upsert('milestones', m, null);
    if (!initial) celebrate();
    toast(initial ? 'Saved' : 'Milestone saved 🎉'); close();
  };
  return (
    <div class="form">
      <Field label="Category">
        <Chips options={CATEGORIES.map((c) => ({ value: c.id, label: `${c.icon} ${c.label}` }))} value={m.cat} onChange={(v) => v && set({ cat: v })} />
      </Field>
      <Field label="Milestone"><input class="input" value={m.title} onInput={(e) => set({ title: e.currentTarget.value })} placeholder="e.g. First steps" /></Field>
      {!initial && <Chips options={PRESETS[m.cat] || []} value={m.title} onChange={(v) => v && set({ title: v })} />}
      {m.cat === 'words' && /word|says|phrase|sentence/i.test(m.title) && (
        <Field label="What did they say?"><input class="input" value={m.word || ''} onInput={(e) => set({ word: e.currentTarget.value })} placeholder='e.g. "Dada"' /></Field>
      )}
      <Field label="Date"><input class="input" type="date" value={m.date} onInput={(e) => set({ date: e.currentTarget.value })} /></Field>
      <Field label="The story"><textarea class="input" rows="3" value={m.note} onInput={(e) => set({ note: e.currentTarget.value })} placeholder="Where were you? Who saw it?" /></Field>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this milestone?', () => { remove('milestones', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

// Remembered while adding a batch of old words, so "Not sure" stays on for the next one.
let lastUnsure = false;

function WordForm({ initial, close }) {
  const [w, setW] = useState(() => initial || { cat: 'vocab', title: 'New word', word: '', meaning: '', date: lastUnsure ? '' : todayIso(), note: '' });
  const unsure = !w.date;
  const set = (p) => setW((x) => ({ ...x, ...p }));
  const save = () => {
    if (!w.word.trim()) { toast('Type the word', 'warn'); return; }
    upsert('milestones', { ...w, title: 'New word' }, null);
    if (!initial) { lastUnsure = unsure; celebrate(); }
    toast(`"${w.word}" added 🗣️`); close();
  };
  return (
    <div class="form">
      <Field label="Word"><input class="input big-input" value={w.word} onInput={(e) => set({ word: e.currentTarget.value })} placeholder='e.g. "ba" for ball' /></Field>
      <Field label="Means" hint="Babies' words often sound different – note what they mean."><input class="input" value={w.meaning || ''} onInput={(e) => set({ meaning: e.currentTarget.value })} placeholder="e.g. ball" /></Field>
      <Field label="Date first said" hint={unsure ? "No problem – it's saved without a date and still counts towards the vocabulary." : null}>
        <div class="row gap">
          {unsure
            ? <div class="input grow date-unsure">🤷 Not sure</div>
            : <input class="input grow" type="date" value={w.date} max={todayIso()} onInput={(e) => set({ date: e.currentTarget.value })} />}
          <button type="button" class={`chip ${unsure ? 'on' : ''}`} onClick={() => set({ date: unsure ? todayIso() : '' })}>{unsure ? '📅 Pick a date' : '🤷 Not sure'}</button>
        </div>
      </Field>
      <Field label="Notes"><input class="input" value={w.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this word?', () => { remove('milestones', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

function Timeline({ items, birth }) {
  const sorted = items.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (!sorted.length) return <Empty icon="⭐" text="Every first deserves remembering. Tap a suggestion above or add your own." />;
  return (
    <div class="timeline">
      {sorted.map((m, i) => {
        const cat = CATEGORIES.find((c) => c.id === m.cat) || CATEGORIES[5];
        return (
          <button type="button" key={m.id} class="tl-item pop-in" style={{ '--d': `${Math.min(i, 12) * 45}ms`, '--c': cat.color }} onClick={() => openMilestone(m)}>
            <span class="tl-dot">{cat.icon}</span>
            <span class="tl-card glass">
              <span class="tl-title">{m.title}{m.word ? <span class="word-bubble">“{m.word}”</span> : null}</span>
              <span class="muted small">{fmtDate(m.date)}{birth && m.date ? ` · at ${fmtAge(birth, new Date(m.date + 'T12:00:00').getTime())}` : ''}</span>
              {m.note && <span class="tl-note">{m.note}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Words({ words, birth }) {
  // dated words oldest-first, then the ones whose date nobody remembers
  const sorted = words.slice().sort((a, b) => (!a.date) - (!b.date) || (a.date || '').localeCompare(b.date || ''));
  const dated = sorted.filter((w) => w.date);
  // cumulative vocabulary per month of age; undated words count from the start
  const byMonth = {};
  dated.forEach((w) => { const k = w.date.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + 1; });
  let cum = sorted.length - dated.length;
  const growth = Object.entries(byMonth).map(([k, n]) => { cum += n; return { k, cum }; });
  const max = Math.max(1, cum);
  return (
    <>
      <Card class="vocab glow-card">
        <div class="vocab-count bounce-in">{words.length}</div>
        <div class="muted">word{words.length === 1 ? '' : 's'} in {''}vocabulary</div>
        {dated[0] && <div class="hint-pill">{dated.length < sorted.length ? 'Earliest dated word' : 'First word'}: <b>“{dated[0].word}”</b> on {fmtDate(dated[0].date)}{birth ? ` (${fmtAge(birth, new Date(dated[0].date + 'T12:00:00').getTime())})` : ''}</div>}
        <Btn onClick={() => openWord()}><Icon name="plus" size={18} /> Add a word</Btn>
      </Card>
      {growth.length > 1 && (
        <Card delay={60}>
          <SectionTitle>Vocabulary growth</SectionTitle>
          <div class="bars" style={{ height: '110px' }}>
            {growth.map((g, i) => (
              <div class="bar-col" key={g.k}>
                <div class="bar-val">{g.cum}</div>
                <div class="bar-stack" style={{ height: `${(g.cum / max) * 100}%`, transitionDelay: `${i * 40}ms` }}><div class="bar-seg" style={{ flexGrow: 1, background: 'var(--c3)' }} /></div>
                <div class="bar-label">{new Date(g.k + '-15').toLocaleDateString([], { month: 'short' })}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
      <div class="word-cloud">
        {sorted.slice().reverse().map((w, i) => (
          <button type="button" key={w.id} class="word-chip glass pop-in" style={{ '--d': `${Math.min(i, 20) * 30}ms` }} onClick={() => openWord(w)}>
            <b>{w.word}</b>{w.meaning && w.meaning.toLowerCase() !== w.word.toLowerCase() ? <span class="muted"> = {w.meaning}</span> : null}
            <small>{w.date ? fmtDate(w.date) : 'Date not sure'}</small>
          </button>
        ))}
      </div>
      {!words.length && <Empty icon="🗣️" text="Log every new word – everycoo will count the vocabulary and chart how it grows." />}
    </>
  );
}

export function MilestonesScreen() {
  const all = useStore((s) => s.milestones);
  const birth = useStore((s) => s.baby.birth);
  const [tab, setTab] = useState('timeline');
  const [cat, setCat] = useState('motor');
  const milestones = all.filter((m) => m.cat !== 'vocab');
  // the 'first word' milestone also counts as a vocabulary word
  const words = [...all.filter((m) => m.cat === 'vocab'), ...all.filter((m) => m.cat === 'words' && m.word && !all.some((v) => v.cat === 'vocab' && v.word?.toLowerCase() === m.word.toLowerCase()))];
  const done = new Set(milestones.map((m) => m.title.toLowerCase()));
  const presets = PRESETS[cat] || [];
  const doneCount = presets.filter((p) => done.has(p.toLowerCase())).length;
  return (
    <div class="screen">
      <header class="screen-head">
        <h1>Milestones</h1>
        <ChildChip />
        <button class="fab-small" onClick={() => (tab === 'words' ? openWord() : openMilestone())} aria-label="Add"><Icon name="plus" /></button>
      </header>
      <Segmented options={[{ value: 'timeline', label: 'Milestones', icon: '⭐' }, { value: 'words', label: 'Words', icon: '🗣️' }]} value={tab} onChange={setTab} />
      <div class="tab-body" key={tab}>
        {tab === 'timeline' ? (
          <>
            <Card>
              <div class="cat-scroll">
                {CATEGORIES.map((c) => (
                  <button type="button" key={c.id} class={`cat-pill ${cat === c.id ? 'on' : ''}`} style={{ '--c': c.color }} onClick={() => { haptic('light'); setCat(c.id); }}>
                    <span>{c.icon}</span>{c.label}
                  </button>
                ))}
              </div>
              <div class="cat-progress"><span style={{ width: `${(doneCount / Math.max(1, presets.length)) * 100}%`, background: CATEGORIES.find((c) => c.id === cat).color }} /></div>
              <div class="muted small">{doneCount} of {presets.length} suggestions reached · every baby goes at their own pace</div>
              <div class="chips" key={cat}>
                {presets.map((p, i) => (
                  <button type="button" key={p} class={`chip ms-chip pop-in ${done.has(p.toLowerCase()) ? 'on' : 'ghost'}`} style={{ '--d': `${i * 25}ms` }}
                    onClick={() => { const ex = milestones.find((m) => m.title.toLowerCase() === p.toLowerCase()); ex ? openMilestone(ex) : openMilestone(null, { cat, title: p }); }}>
                    {done.has(p.toLowerCase()) ? '✓ ' : '+ '}{p}
                  </button>
                ))}
              </div>
            </Card>
            <Timeline items={milestones} birth={birth} />
          </>
        ) : <Words words={words} birth={birth} />}
      </div>
    </div>
  );
}
