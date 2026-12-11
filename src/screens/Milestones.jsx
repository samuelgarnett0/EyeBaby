import { ChildChip } from './Children.jsx';
import { Board } from '../ui/Board.jsx';
import { useState } from 'preact/hooks';
import { useStore, upsert, remove, uid } from '../lib/store.js';
import { fmtDate, fmtAge, todayIso } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Segmented, SectionTitle, Empty, Btn, Field, Chips, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { LookBackCard, MomentThumb, PickMedia, addMomentFromFile } from './Moments.jsx';
import { WherePill, placeOptions, placeInfo } from './Places.jsx';

export const CATEGORIES = [
  { id: 'motor', label: 'Movement', icon: '🧸', color: '#86efac' },
  { id: 'social', label: 'Social', icon: '😊', color: '#fcd34d' },
  { id: 'words', label: 'Talking', icon: '🗣️', color: '#c4b5fd' },
  { id: 'feeding', label: 'Feeding', icon: '🥄', color: '#fdba74' },
  { id: 'teeth', label: 'Teeth', icon: '🦷', color: '#7dd3fc' },
  { id: 'firsts', label: 'Firsts', icon: '⭐', color: '#f9a8d4' },
  { id: 'lang', label: 'Languages & signing', icon: '🤟', color: '#5eead4' },
];

// Sign systems and languages offered on words. Anything else can be typed.
export const SIGN_SYSTEMS = ['Makaton', 'BSL', 'Baby sign', 'ASL', 'ISL', 'Auslan', 'Signalong'];
export const LANGUAGES = ['English', 'Welsh', 'Spanish', 'French', 'Polish', 'Urdu', 'Punjabi', 'Arabic', 'Bengali', 'Gujarati', 'Portuguese', 'Romanian', 'Italian', 'German', 'Mandarin', 'Irish', 'Gaelic', 'Hindi', 'Tamil', 'Turkish'];
export const isSign = (w) => w.mode === 'sign';
export const wordGroup = (w) => (isSign(w) ? w.signSys || 'Sign' : w.lang || 'English');

// Suggested milestones in rough typical order (ages are only a loose guide).
export const PRESETS = {
  motor: ['Holds head up', 'Rolled over', 'Rolls both ways', 'Sitting unassisted', 'Crawling', 'Pulls to stand', 'Cruising furniture', 'First steps', 'Walking alone', 'Climbs stairs', 'Running', 'Jumping'],
  social: ['First smile', 'First laugh', 'Recognises parents', 'Plays peek-a-boo', 'Waves bye-bye', 'Claps hands', 'First hug', 'Blows a kiss'],
  words: ['Cooing', 'Babbling', 'Responds to name', 'First word', 'Says mama', 'Says dada', 'Two-word phrase', 'First sentence'],
  feeding: ['First solids', 'Holds own bottle', 'Drinks from a cup', 'Finger foods', 'Uses a spoon'],
  teeth: ['First tooth', 'Top teeth', 'First molar', 'First brushing'],
  lang: ['First sign', 'Signs "milk"', 'Signs "more"', 'Signs "all done"', 'Signs "please"', 'Signs "mummy" / "daddy"', 'Understands signs', 'Understands a second language', 'First word in another language', 'Answers in another language', 'Uses two languages', 'Mixes languages in a sentence', 'Sings a song in another language', 'Counts in another language'],
  firsts: ['First bath', 'Slept through the night', 'First haircut', 'First holiday', 'First swim', 'First birthday', 'First snow'],
};

export function openMilestone(initial, preset) {
  openSheet(({ close }) => <MilestoneForm initial={initial} preset={preset} close={close} />, { title: initial ? 'Edit milestone' : 'New milestone 🎉' });
}
export function openWord(initial, preset = {}) {
  const sign = (initial || preset).mode === 'sign';
  openSheet(({ close }) => <WordForm initial={initial} preset={preset} close={close} />, { title: initial ? (sign ? 'Edit sign' : 'Edit word') : sign ? 'New sign 🤟' : 'New word 🗣️' });
}

// Languages / sign systems this child already uses, most used first, so they're one tap away.
function usedGroups(all, key, fallback) {
  const n = {};
  all.filter((m) => m.cat === 'vocab' && m[key]).forEach((m) => { n[m[key]] = (n[m[key]] || 0) + 1; });
  return [...Object.keys(n).sort((a, b) => n[b] - n[a]), ...fallback.filter((x) => !n[x])];
}

function PickOrType({ options, value, onChange, placeholder }) {
  const [typing, setTyping] = useState(() => !!value && !options.includes(value));
  return (
    <>
      <div class="chips">
        {options.slice(0, 10).map((o) => <button key={o} type="button" class={`chip ${value === o && !typing ? 'on' : ''}`} onClick={() => { setTyping(false); onChange(o); }}>{o}</button>)}
        <button type="button" class={`chip ${typing ? 'on' : ''}`} onClick={() => { setTyping(true); onChange(''); }}>Other…</button>
      </div>
      {typing && <input class="input" value={value} placeholder={placeholder} onInput={(e) => onChange(e.currentTarget.value)} />}
    </>
  );
}

/** Place chips, each with its colour, plus "Other…" to type one. Tap the chosen one again to clear it. */
function WherePick({ options, value, onChange }) {
  const [typing, setTyping] = useState(() => !!value && !options.includes(value));
  return (
    <>
      <div class="chips">
        {options.slice(0, 12).map((o) => { const p = placeInfo(o); const on = value === o && !typing; return (
          <button key={o} type="button" class={`chip where-chip ${on ? 'on' : ''}`} style={{ '--pill': p.colour }} onClick={() => { haptic('light'); setTyping(false); onChange(on ? '' : o); }}>{p.icon} {o}</button>
        ); })}
        <button type="button" class={`chip ${typing ? 'on' : ''}`} onClick={() => { setTyping(true); onChange(''); }}>📍 Other…</button>
      </div>
      {typing && <input class="input" value={value} placeholder="e.g. Swimming class, Auntie's house" onInput={(e) => onChange(e.currentTarget.value)} />}
    </>
  );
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
  const [m, setM] = useState(() => initial || { id: uid(), cat: preset?.cat || 'motor', title: preset?.title || '', date: todayIso(), note: '', word: '' });
  const [file, setFile] = useState(null);
  const hasMoment = useStore((s) => (s.moments || []).some((x) => x.milestoneId === m.id));
  const allMs = useStore((s) => s.milestones);
  const set = (p) => setM((x) => ({ ...x, ...p }));
  const save = () => {
    if (!m.title.trim()) { toast('What happened?', 'warn'); return; }
    upsert('milestones', m, null);
    if (file) addMomentFromFile(file, { title: m.title, date: m.date, milestoneId: m.id }).catch(() => toast('Could not save that photo', 'warn'));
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
      <Field label="Where?"><WherePick options={placeOptions(allMs)} value={m.where || ''} onChange={(v) => set({ where: v })} /></Field>
      <Field label="The story"><textarea class="input" rows="3" value={m.note} onInput={(e) => set({ note: e.currentTarget.value })} placeholder="Where were you? Who saw it?" /></Field>
      {!hasMoment && (file
        ? <p class="small">📎 {file.type.startsWith('video') ? 'Video' : 'Photo'} added. It goes on the Look back card with this milestone's words when you save.</p>
        : <PickMedia onPick={setFile} label="Add a photo or video" />)}
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this milestone?', () => { remove('milestones', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>Save</Btn>
      </div>
    </div>
  );
}

// Remembered while adding a batch of old words, so "Not sure" stays on for the next one.
let lastUnsure = false;

let lastLang = 'English';
let lastSign = 'Makaton';

function WordForm({ initial, preset, close }) {
  const all = useStore((s) => s.milestones);
  const [w, setW] = useState(() => initial || { cat: 'vocab', title: 'New word', word: '', meaning: '', date: lastUnsure ? '' : todayIso(), note: '', mode: preset.mode || 'spoken', lang: lastLang, signSys: lastSign });
  const sign = isSign(w);
  const unsure = !w.date;
  const set = (p) => setW((x) => ({ ...x, ...p }));
  const save = () => {
    if (!w.word.trim()) { toast(sign ? 'What does the sign mean?' : 'Type the word', 'warn'); return; }
    const item = { ...w, title: sign ? 'New sign' : 'New word', mode: sign ? 'sign' : 'spoken', lang: sign ? '' : (w.lang || 'English').trim(), signSys: sign ? (w.signSys || 'Sign').trim() : '' };
    upsert('milestones', item, null);
    if (!initial) { lastUnsure = unsure; if (sign) lastSign = item.signSys; else lastLang = item.lang; celebrate(); }
    toast(sign ? `🤟 "${w.word}" sign added` : `"${w.word}" added 🗣️`); close();
  };
  return (
    <div class="form">
      <Segmented options={[{ value: 'spoken', label: 'Said it', icon: '🗣️' }, { value: 'sign', label: 'Signed it', icon: '🤟' }]} value={sign ? 'sign' : 'spoken'} onChange={(v) => set({ mode: v })} />
      {sign ? (
        <>
          <Field label="Sign for…"><input class="input big-input" value={w.word} onInput={(e) => set({ word: e.currentTarget.value })} placeholder="e.g. milk" /></Field>
          <Field label="Which signing?" hint="Makaton uses signs and symbols alongside speech; BSL is British Sign Language."><PickOrType options={usedGroups(all, 'signSys', SIGN_SYSTEMS)} value={w.signSys} onChange={(v) => set({ signSys: v })} placeholder="e.g. Signed English" /></Field>
          <Field label="How they do it (optional)"><input class="input" value={w.meaning || ''} onInput={(e) => set({ meaning: e.currentTarget.value })} placeholder="e.g. squeezes hand open and shut" /></Field>
        </>
      ) : (
        <>
          <Field label="Word"><input class="input big-input" value={w.word} onInput={(e) => set({ word: e.currentTarget.value })} placeholder='e.g. "ba" for ball' /></Field>
          <Field label="Means" hint="Babies' words often sound different – note what they mean."><input class="input" value={w.meaning || ''} onInput={(e) => set({ meaning: e.currentTarget.value })} placeholder="e.g. ball" /></Field>
          <Field label="Language"><PickOrType options={usedGroups(all, 'lang', LANGUAGES)} value={w.lang || 'English'} onChange={(v) => set({ lang: v })} placeholder="e.g. Yoruba" /></Field>
        </>
      )}
      <Field label={sign ? 'Date first signed' : 'Date first said'} hint={unsure ? "No problem – it's saved without a date and still counts towards the vocabulary." : null}>
        <div class="row gap">
          {unsure
            ? <div class="input grow date-unsure">🤷 Not sure</div>
            : <input class="input grow" type="date" value={w.date} max={todayIso()} onInput={(e) => set({ date: e.currentTarget.value })} />}
          <button type="button" class={`chip ${unsure ? 'on' : ''}`} onClick={() => set({ date: unsure ? todayIso() : '' })}>{unsure ? '📅 Pick a date' : '🤷 Not sure'}</button>
        </div>
      </Field>
      <Field label="Notes"><input class="input" value={w.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete(sign ? 'Delete this sign?' : 'Delete this word?', () => { remove('milestones', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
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
              <MomentThumb milestoneId={m.id} />
              <span class="tl-title">{m.title}{m.word ? <span class="word-bubble">“{m.word}”</span> : null}</span>
              <span class="muted small tl-meta"><WherePill where={m.where} small />{fmtDate(m.date)}{birth && m.date ? ` · at ${fmtAge(birth, new Date(m.date + 'T12:00:00').getTime())}` : ''}</span>
              {m.note && <span class="tl-note">{m.note}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Words({ words: allWords, birth }) {
  const [group, setGroup] = useState('all');
  const counts = {};
  allWords.forEach((w) => { const g = wordGroup(w); counts[g] = (counts[g] || 0) + 1; });
  const groups = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const signs = allWords.filter(isSign).length;
  const g = group === 'all' || counts[group] ? group : 'all';
  const words = g === 'all' ? allWords : allWords.filter((w) => wordGroup(w) === g);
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
        <div class="muted">{g === 'all' ? (signs ? 'words & signs' : `word${words.length === 1 ? '' : 's'} in vocabulary`) : `${g} ${allWords.find((w) => wordGroup(w) === g && isSign(w)) ? 'sign' : 'word'}${words.length === 1 ? '' : 's'}`}</div>
        {groups.length > 1 && g === 'all' && <div class="lang-split">{groups.map((x) => <span key={x} class="lang-pill">{allWords.find((w) => wordGroup(w) === x && isSign(w)) ? '🤟' : '🗣️'} {x} <b>{counts[x]}</b></span>)}</div>}
        {dated[0] && <div class="hint-pill">{dated.length < sorted.length ? 'Earliest dated word' : 'First word'}: <b>“{dated[0].word}”</b> on {fmtDate(dated[0].date)}{birth ? ` (${fmtAge(birth, new Date(dated[0].date + 'T12:00:00').getTime())})` : ''}</div>}
        <div class="row gap">
          <Btn class="grow" onClick={() => openWord()}><Icon name="plus" size={18} /> Word</Btn>
          <Btn class="grow" kind="secondary" onClick={() => openWord(null, { mode: 'sign' })}>🤟 Sign</Btn>
        </div>
      </Card>
      {groups.length > 1 && (
        <div class="chips lang-filter">
          {['all', ...groups].map((x) => <button key={x} type="button" class={`chip ${g === x ? 'on' : ''}`} onClick={() => { haptic('light'); setGroup(x); }}>{x === 'all' ? `All ${allWords.length}` : `${x} ${counts[x]}`}</button>)}
        </div>
      )}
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
            <b>{isSign(w) ? '🤟 ' : ''}{w.word}</b>{!isSign(w) && w.meaning && w.meaning.toLowerCase() !== w.word.toLowerCase() ? <span class="muted"> = {w.meaning}</span> : null}
            {(isSign(w) || (w.lang && w.lang !== 'English')) && <span class="word-lang">{wordGroup(w)}</span>}
            <small>{w.date ? fmtDate(w.date) : 'Date not sure'}</small>
          </button>
        ))}
      </div>
      {!words.length && <Empty icon="🗣️" text="Log every new word or sign – in any language, Makaton, BSL or baby sign – and EveryCoo will count them and chart how they grow." />}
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
      <Segmented options={[{ value: 'timeline', label: 'Milestones', icon: '⭐' }, { value: 'words', label: 'Words & signs', icon: '🗣️' }]} value={tab} onChange={setTab} />
      <div class="tab-body" key={tab}>
        {tab === 'timeline' ? (
          <Board id="milestones" title="Milestones">
            <LookBackCard key="look-back-card" label="Look back" />
            <Card key="card" label="Milestone ideas">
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
            <Timeline key="timeline" label="Milestone timeline" items={milestones} birth={birth} />
          </Board>
        ) : <Words words={words} birth={birth} />}
      </div>
    </div>
  );
}
