// Stories with EveryCoo: built-in picture books, your own books (from Canva etc.) and parent narration.
// The reader is full screen. Taps are forgiving for little fingers: a touch counts the moment it lands,
// even if it slides, and it goes to the nearest picture as long as it's roughly in the right place.
import { useState, useEffect, useRef } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { useStore, getState, updateSettings, upsert, uid } from '../lib/store.js';
import { ageMonths } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, SectionTitle, openSheet, Btn, Field, Chips, toast, confirmDelete } from '../ui/kit.jsx';
import { useIsPro, isPro } from '../lib/pro.js';
import { ProPill, openPro } from '../ui/pro.jsx';
import { STORIES, AGE_BANDS, storiesFor, bandStories, ageText } from '../lib/stories.js';
import { useMediaUrl, mediaUrl } from '../lib/media.js';
import { onBack } from '../lib/nav.js';
import { BookSpread, wantsSpread, spreadOf, firstOf } from '../ui/BookSpread.jsx';
import { setBookView } from '../lib/bookView.js';
import { filesToPages, createBook, deleteBook, renameBook, bookAsStory, narrationFor, saveNarrationPage, clearNarration, recorderType } from '../lib/storybooks.js';

// ---------------------------------------------------------------- library

function Cover({ story, big }) {
  const img = useMediaUrl(story.custom ? story.cover : null);
  if (story.custom) {
    return (
      <span class={`story-cover custom ${big ? 'big' : ''}`}>
        {img ? <img src={img} alt="" /> : <span class="sc-emoji">📘</span>}
      </span>
    );
  }
  if (story.coverImg) {
    return (
      <span class={`story-cover custom ${big ? 'big' : ''}`}>
        <img src={story.coverImg} alt="" draggable={false} />
      </span>
    );
  }
  return (
    <span class={`story-cover ${big ? 'big' : ''}`} style={{ background: `linear-gradient(135deg, ${story.tint[0]}, ${story.tint[1]})` }}>
      <span class="sc-emoji">{story.cover}</span>
      {story.interactive && <span class="sc-tap">👆 Tap</span>}
    </span>
  );
}

/** Free taster: this one story is free for everyone; the rest, your own books and narration come with Pro. */
export const FREE_STORY = 'goodnight-coo';
const storyLocked = (story) => !story.custom && story.id !== FREE_STORY && !isPro();

function StoryTile({ story, big }) {
  const s = useStore();
  useIsPro();
  const locked = storyLocked(story);
  const read = (s.settings.storiesRead || {})[story.id];
  const nar = narrationFor(story.id, s);
  const meta = [story.custom ? `${story.pages.length} pages` : ageText(story), story.interactive && 'interactive', nar && `🎙️ ${nar.by || 'narrated'}`, read && `read ${read}×`].filter(Boolean).join(' · ');
  return (
    <div class={`story-tile-wrap ${big ? 'big' : ''}`}>
      <button type="button" class={`story-tile ${big ? 'big' : ''} ${locked ? 'locked' : ''}`} onClick={() => (locked ? openPro('All the Coo stories') : openStory(story))}>
        {locked && <ProPill class="corner" />}
        {story.id === FREE_STORY && !isPro() && <span class="free-tag">Free</span>}
        <Cover story={story} big={big} />
        <span class="st-text">
          <b>{story.title}</b>
          <small>{meta}</small>
          {big && story.blurb && <span class="st-blurb">{story.blurb}</span>}
        </span>
      </button>
      <button type="button" class="st-more" aria-label="Options" onClick={() => (isPro() ? openStoryOptions(story) : openPro('Recording yourself reading'))}>⋯</button>
    </div>
  );
}

/** EveryCoo's built-in picture books, plus your own – lives in the Books tracker. */
export function StoriesScreen() {
  return (
    <div class="screen">
      <header class="screen-head"><h1>Stories</h1></header>
      <StoriesPanel />
    </div>
  );
}

export function StoriesPanel() {
  const s = useStore();
  const months = ageMonths(s.baby.birth);
  const picks = storiesFor(months).slice(0, 3);
  const name = s.baby.name || 'your little one';
  const mine = (s.storybooks || []).map(bookAsStory);
  return (
    <>
      <Card class="stories-hero">
        <span class="sh-coo">🕊️</span>
        <div>
          <b>Stories with EveryCoo</b>
          <p class="muted">Picture books starring Coo the little dove. The ones marked 👆 are interactive: let them tap the pictures. Record yourself reading any book and it can read itself, turning the pages as it goes.</p>
        </div>
      </Card>
      {picks.length > 0 && (
        <>
          <SectionTitle>Picked for {name}</SectionTitle>
          <div class="story-picks">{picks.map((st) => <StoryTile key={st.id} story={st} big />)}</div>
        </>
      )}
      <SectionTitle action={<button type="button" class="link small" onClick={openBookMaker}>＋ Add a book</button>}>Your books</SectionTitle>
      {mine.length ? <div class="story-row">{mine.map((st) => <StoryTile key={st.id} story={st} />)}</div> : (
        <button type="button" class="lb-empty book-empty" onClick={openBookMaker}>
          <span class="lb-empty-ico">📘</span>
          <b>Make your own book</b>
          <small class="muted">Design it in Canva (or anywhere), download it as a PDF or pictures, and add it here</small>
        </button>
      )}
      {AGE_BANDS.map((band) => (
        <div key={band.id}>
          <SectionTitle>{band.label} <span class="muted">· {band.sub}</span></SectionTitle>
          <div class="story-row">{bandStories(band).map((st) => <StoryTile key={st.id} story={st} />)}</div>
        </div>
      ))}
      <p class="muted center small-note">More stories are on the way.</p>
    </>
  );
}

function openStoryOptions(story) {
  openSheet(({ close }) => <StoryOptions story={story} close={close} />, { title: story.title });
}

function StoryOptions({ story, close }) {
  const s = useStore();
  const nar = narrationFor(story.id, s);
  const [title, setTitle] = useState(story.title);
  const n = nar ? Object.keys(nar.pages).length : 0;
  return (
    <div class="form">
      <Btn class="full" onClick={() => { close(); setTimeout(() => openStory(story), 320); }}>📖 Read it</Btn>
      <Btn kind="secondary" class="full" onClick={() => { close(); setTimeout(() => openStory(story, { record: true }), 320); }}>🎙️ {nar ? 'Re-record the narration' : 'Record yourself reading it'}</Btn>
      {nar && <p class="muted small">Narrated by {nar.by || 'you'} · {n} of {story.pages.length} pages recorded. Pages without a recording just wait for you to turn them.</p>}
      {nar && <Btn kind="ghost" class="full" onClick={() => confirmDelete('Delete the narration for this book?', () => { clearNarration(story.id); toast('Narration deleted'); })}>Delete the narration</Btn>}
      {story.custom && (
        <>
          <Field label="Title"><input class="input" value={title} onInput={(e) => setTitle(e.currentTarget.value)} onBlur={() => title.trim() && renameBook(story.bookId, title.trim())} /></Field>
          <Btn kind="ghost" class="full" onClick={() => confirmDelete(`Delete "${story.title}" and its pages?`, () => { deleteBook(story.bookId); close(); })}>Delete this book</Btn>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- make a book

export function openBookMaker() {
  if (!isPro()) { openPro('Making your own books'); return; }
  openSheet(({ close }) => <BookMaker close={close} />, { title: 'Add your own book 📘' });
}

const AGE_PICKS = [
  { value: 'all', label: 'Any age', ages: [0, 72] },
  { value: 'baby', label: 'Babies', ages: [0, 12] },
  { value: 'toddler', label: 'Toddlers', ages: [12, 36] },
  { value: 'kid', label: 'Little kids', ages: [36, 72] },
];

function BookMaker({ close }) {
  const inp = useRef(null);
  const [files, setFiles] = useState(null);
  const [title, setTitle] = useState('');
  const [age, setAge] = useState('all');
  const [busy, setBusy] = useState(null);
  const pick = (fl) => {
    if (!fl?.length) return;
    setFiles([...fl]);
    if (!title) setTitle([...fl][0].name.replace(/\.(pdf|zip|png|jpe?g|webp)$/i, '').replace(/[-_]+/g, ' ').replace(/\s*\(\d+\)$/, ''));
  };
  const save = async () => {
    if (!files) { toast('Choose your book file first', 'warn'); return; }
    try {
      setBusy('Opening…');
      const pages = await filesToPages(files, (n, of) => setBusy(`Preparing page ${n} of ${of}…`));
      if (!pages.length) { toast("Couldn't find any pages in that file", 'warn'); setBusy(null); return; }
      setBusy('Saving…');
      const book = await createBook({ title, ages: AGE_PICKS.find((a) => a.value === age).ages, pages });
      haptic('success'); toast(`"${book.title}" added · ${pages.length} pages`);
      close();
    } catch (e) {
      console.warn(e);
      toast(/quota|full/i.test(String(e)) ? 'The phone is out of space' : "Couldn't read that file", 'warn');
      setBusy(null);
    }
  };
  const kind = files ? (files.some((f) => /pdf/i.test(f.type + f.name)) ? 'PDF' : files.some((f) => /zip/i.test(f.type + f.name)) ? 'zip of pages' : `${files.length} picture${files.length === 1 ? '' : 's'}`) : null;
  return (
    <div class="form">
      <div class="book-howto">
        <b>Making one in Canva</b>
        <ol>
          <li>Pick a <i>Storybook</i> template (landscape looks best) and make one design page per book page.</li>
          <li>Tap <b>Share → Download</b>. Choose <b>PDF Standard</b>, or <b>PNG</b> with all pages (Canva gives you a zip).</li>
          <li>Come back here and choose that file. Pictures also work: pick them all at once, named 1, 2, 3…</li>
        </ol>
      </div>
      <input ref={inp} type="file" multiple hidden accept="application/pdf,.pdf,application/zip,.zip,image/*" onChange={(e) => { pick(e.currentTarget.files); e.currentTarget.value = ''; }} />
      <Btn kind="secondary" class="full" onClick={() => inp.current?.click()}>{files ? `📎 ${kind} · choose again` : '📂 Choose a PDF, zip or pictures'}</Btn>
      <Field label="Title"><input class="input" value={title} placeholder="e.g. Leo's Big Day Out" onInput={(e) => setTitle(e.currentTarget.value)} /></Field>
      <Field label="Best for"><Chips options={AGE_PICKS.map(({ value, label }) => ({ value, label }))} value={age} onChange={(v) => v && setAge(v)} /></Field>
      <p class="muted small">Books stay on this phone. After saving, tap ⋯ on the book to record yourself reading it.</p>
      <Btn class="full" onClick={save} disabled={!!busy}>{busy || 'Add book'}</Btn>
    </div>
  );
}

// ---------------------------------------------------------------- reader host

let reader = null;
const rsubs = new Set();
const setReader = (v) => { reader = v; rsubs.forEach((f) => f(v)); };
export function openStory(story, opts = {}) { haptic('light'); setReader({ story, opts, key: Date.now() }); }
const closeReader = () => setReader(null);

export function StoryHost() {
  const [r, setR] = useState(reader);
  useEffect(() => { rsubs.add(setR); return () => rsubs.delete(setR); }, []);
  return r ? createPortal(<Reader key={r.key} story={r.story} opts={r.opts} />, document.body) : null;
}

// ---------------------------------------------------------------- forgiving taps

/**
 * A picture page. `targets` are the tappable things ({ x, y, s } in % of the picture). A touch fires the
 * moment it lands (no clean tap needed, slides are fine) and goes to the closest target within reach.
 */
function Scene({ bg, ratio = 4 / 3, targets, onHit, children }) {
  const ref = useRef(null);
  const last = useRef({});
  const down = (e) => {
    if (!targets?.length || !onHit) return;
    const r = ref.current.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    let best = -1, bestD = Infinity;
    targets.forEach((t, i) => {
      if (t.off) return;
      const tx = (t.x / 100) * r.width, ty = (t.y / 100) * r.height;
      const rad = ((t.s || 14) / 100) * r.width * 0.5;
      const d = Math.hypot(px - tx, py - ty) - rad;   // distance from the picture's edge, not its middle
      if (d < bestD) { bestD = d; best = i; }
    });
    const reach = r.width * 0.16;   // "close enough": about a sixth of the page beyond the picture
    if (best < 0 || bestD > reach) return;
    const now = Date.now();
    if (now - (last.current[best] || 0) < 350) return;   // a wobbly double-press counts once
    last.current[best] = now;
    onHit(best);
  };
  return (
    <div class="story-scene" ref={ref} style={{ background: bg, '--ratio': ratio }} onPointerDown={down}>
      {children}
    </div>
  );
}

const Item = ({ e, x, y, s, anim, class: cls = '' }) => (
  <span class={`story-item ${anim ? `a-${anim}` : ''} ${cls}`} style={{ left: `${x}%`, top: `${y}%`, fontSize: `${s}cqw` }}>{e}</span>
);

function TextPage({ page, i }) {
  const [bounce, setBounce] = useState(null);
  const targets = page.items.map(([, x, y, s]) => ({ x, y, s }));
  return (
    <>
      <Scene bg={page.bg} targets={targets} onHit={(k) => { haptic('light'); setBounce({ k, n: Date.now() }); }}>
        {page.items.map(([e, x, y, s, anim], k) => (
          <Item key={bounce?.k === k ? `${i}-${k}-${bounce.n}` : `${i}-${k}`} e={e} x={x} y={y} s={s} anim={bounce?.k === k ? null : anim} class={bounce?.k === k ? 'boing' : ''} />
        ))}
      </Scene>
      <p class="story-text">{page.text}</p>
    </>
  );
}

function FindPage({ page, onDone }) {
  const [open, setOpen] = useState({});
  const [msg, setMsg] = useState(page.prompt);
  const look = (i) => {
    const sp = page.spots[i];
    if (open[i]) return;
    haptic(sp.win ? 'success' : 'light');
    const next = { ...open, [i]: true };
    setOpen(next);
    setMsg(sp.say);
    if (sp.win || Object.keys(next).length === page.spots.length) onDone();
  };
  return (
    <>
      <Scene bg={page.bg} targets={page.spots.map((sp, i) => ({ x: sp.x, y: sp.y, s: sp.s, off: open[i] }))} onHit={look}>
        {page.spots.map((sp, i) => (
          <span key={i}>
            {open[i] && <Item e={sp.hide} x={sp.x + sp.s * 0.35} y={sp.y - 4} s={sp.s * 0.55} anim="peek" />}
            <Item e={sp.e} x={sp.x} y={sp.y} s={sp.s} class={`tappable ${open[i] ? 'moved' : 'wiggle'}`} />
          </span>
        ))}
      </Scene>
      <p class="story-text" aria-live="polite">{msg}</p>
    </>
  );
}

function SoundsPage({ page, onDone }) {
  const [said, setSaid] = useState(null);
  const [heard, setHeard] = useState({});
  const tap = (i) => {
    haptic('medium');
    setSaid({ i, n: Date.now() });
    const h = { ...heard, [i]: true };
    setHeard(h);
    if (Object.keys(h).length === page.animals.length) onDone();
  };
  return (
    <>
      <Scene bg={page.bg} targets={page.animals} onHit={tap}>
        {page.animals.map((a, i) => (
          <span key={i}>
            <Item e={a.e} x={a.x} y={a.y} s={a.s} class={`tappable ${said?.i === i ? 'boing' : 'wiggle'}`} key={said?.i === i ? said.n : 'a'} />
            {said?.i === i && <span class="story-bubble" key={said.n} style={{ left: `${a.x}%`, top: `${a.y - a.s * 0.9}%` }}>{a.say}</span>}
          </span>
        ))}
      </Scene>
      <p class="story-text" aria-live="polite">{said ? `${page.animals[said.i].say} ${page.animals[said.i].say}` : page.prompt}</p>
    </>
  );
}

const WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
function CountPage({ page, onDone }) {
  const [order, setOrder] = useState([]);
  const tap = (i) => {
    if (order.includes(i)) return;
    const next = [...order, i];
    setOrder(next);
    haptic(next.length === page.spots.length ? 'success' : 'light');
    if (next.length === page.spots.length) onDone();
  };
  const all = order.length === page.spots.length;
  return (
    <>
      <Scene bg={page.bg} targets={page.spots.map(([x, y], i) => ({ x, y, s: 14, off: order.includes(i) }))} onHit={tap}>
        {page.spots.map(([x, y], i) => {
          const n = order.indexOf(i);
          return (
            <span key={i}>
              <Item e={page.item} x={x} y={y} s={14} class={`tappable ${n >= 0 ? 'lit' : 'dim'}`} />
              {n >= 0 && <span class="story-num" style={{ left: `${x}%`, top: `${y + 9}%` }}>{n + 1}</span>}
            </span>
          );
        })}
      </Scene>
      <p class="story-text" aria-live="polite">{all ? page.done : order.length ? `${WORDS[order.length - 1]}…` : page.prompt}</p>
    </>
  );
}

function PicturePage({ page, ratio, onSide }) {
  const stored = useMediaUrl(page.src ? null : page.img);
  const url = page.src || stored;
  return (
    <div class="story-scene picture" style={{ '--ratio': ratio }} onClick={(e) => { const x = e.clientX / window.innerWidth; if (x < 0.4) onSide?.(-1); else if (x > 0.6) onSide?.(1); }}>
      {url ? <img src={url} alt={page.text || ''} draggable={false} /> : url === false ? <span class="muted">This page isn't on this phone</span> : null}
    </div>
  );
}

// ---------------------------------------------------------------- the reader

function Reader({ story, opts }) {
  const s = useStore();
  const pages = story.pages;
  const [i, setI] = useState(0);
  const [done, setDone] = useState({});
  const nar = narrationFor(story.id, s);
  const [mode, setMode] = useState(opts.record ? 'record-setup' : nar ? 'choose' : 'read');   // choose | read | listen | record-setup | record
  const end = i >= pages.length;
  const page = pages[i];
  const needsTap = page && page.kind && !done[i];
  const audio = useRef(null);
  const turnTimer = useRef(null);

  // wide screens show picture books as two-page spreads
  const stageRef = useRef(null);
  const picture = !!(story.custom || story.art);
  const ratio = story.ratio || 4 / 3;
  const [wide, setWide] = useState(false);
  // book view: sideways, full screen and always as spreads (the phone's own choice for picture books)
  const [bookView, setBV] = useState(false);
  const spread = picture && (wide || bookView);
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !picture) return undefined;
    const fit = () => { const r = el.getBoundingClientRect(); setWide(wantsSpread(r.width, r.height, ratio)); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, [picture, ratio]);
  useEffect(() => {
    if (!bookView) return undefined;
    setBookView(true);
    return () => { setBookView(false); };
  }, [bookView]);
  const toggleBook = () => { haptic('light'); setBV((v) => !v); };
  const go = (d) => {
    if (spread && i < pages.length) {
      const s = spreadOf(i), last = spreadOf(pages.length - 1);
      if (d > 0 && s >= last) { haptic('light'); setI(pages.length); return; }
      if (d < 0 && s === 0) return;
      setI(firstOf(s + d));
      return;
    }
    if (spread && i >= pages.length && d < 0) { setI(firstOf(spreadOf(pages.length - 1))); return; }
    const n = Math.max(0, Math.min(pages.length, i + d));
    if (n === i) return;
    haptic('light');
    setI(n);
  };
  const markDone = () => setDone((x) => ({ ...x, [i]: true }));

  useEffect(() => onBack(closeReader), []);
  // painted books: fetch every page up front so turning is instant
  useEffect(() => { if (story.art) pages.forEach((pg) => { if (pg.src) new Image().src = pg.src; }); }, []);

  // finishing a book goes in the reading log
  useEffect(() => {
    if (!end || mode === 'record') return;
    const read = { ...(getState().settings.storiesRead || {}) };
    read[story.id] = (read[story.id] || 0) + 1;
    updateSettings({ storiesRead: read });
    upsert('reads', { id: uid(), t: Date.now(), bookId: null, title: story.title, note: story.custom ? 'Our own book' : 'EveryCoo story' }, 't');
  }, [end]);

  // ---- listening: play this page's recording, then turn the page (after any tapping is done) ----
  const [heard, setHeard] = useState({});
  useEffect(() => {
    clearTimeout(turnTimer.current);
    const a = audio.current;
    if (a) { a.pause(); a.src = ''; }
    if (mode !== 'listen' || end) return undefined;
    const id = nar?.pages?.[i];
    if (!id) return undefined;   // no recording for this page: wait for a tap on the arrow
    let live = true;
    mediaUrl(id).then((u) => {
      if (!live || !u) return;
      const el = audio.current || (audio.current = new Audio());
      el.src = u;
      el.onended = () => setHeard((h) => ({ ...h, [i]: true }));
      el.play().catch(() => {});
    });
    return () => { live = false; };
  }, [i, mode]);
  useEffect(() => {
    if (mode !== 'listen' || end || !heard[i]) return undefined;
    if (page?.kind && !done[i]) return undefined;   // let them finish tapping first
    turnTimer.current = setTimeout(() => setI((n) => Math.min(pages.length, n + 1)), page?.kind ? 1600 : 1100);
    return () => clearTimeout(turnTimer.current);
  }, [heard, done, i, mode]);
  useEffect(() => () => { audio.current?.pause(); clearTimeout(turnTimer.current); }, []);

  // ---- recording: one clip per page; stopping saves it and turns the page ----
  const [who, setWho] = useState(nar?.by || s.settings.parentName || '');
  const rec = useRef({ stream: null, mr: null, chunks: [] });
  const [recOn, setRecOn] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [secs, setSecs] = useState(0);
  const pageRef = useRef(0);
  pageRef.current = i;

  const stopStream = () => { rec.current.stream?.getTracks().forEach((t) => t.stop()); rec.current.stream = null; };
  useEffect(() => () => { try { rec.current.mr?.state === 'recording' && rec.current.mr.stop(); } catch { /* ignore */ } stopStream(); }, []);
  useEffect(() => {
    if (!recOn) return undefined;
    setSecs(0);
    const t = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [recOn]);

  const startRec = async () => {
    try {
      if (!rec.current.stream) rec.current.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      toast('EveryCoo needs the microphone to record. Allow it when asked, or in the phone\'s settings.', 'warn');
      return;
    }
    const type = recorderType();
    const mr = new MediaRecorder(rec.current.stream, type ? { mimeType: type } : undefined);
    const chunks = [];
    const at = pageRef.current;
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = async () => {
      const blob = new Blob(chunks, { type: mr.mimeType || type || 'audio/webm' });
      if (blob.size > 800) await saveNarrationPage(story.id, at, blob, who.trim() || 'Me');
    };
    rec.current.mr = mr;
    mr.start();
    haptic('medium');
    setRecOn(true);
  };
  const stopRec = (next) => {
    const mr = rec.current.mr;
    if (mr && mr.state === 'recording') mr.stop();
    setRecOn(false);
    haptic('light');
    if (!next) return;
    const n = pageRef.current + 1;
    setI(Math.min(pages.length, n));
    if (n >= pages.length) { stopStream(); toast('Narration saved 🎙️'); setMode('read'); return; }
    if (autoNext) setTimeout(startRec, 700);
  };

  const others = storiesFor(ageMonths(getState().baby.birth)).filter((x) => x.id !== story.id).slice(0, 2);
  const bg = page?.bg || (story.custom || story.art ? '#141018' : 'linear-gradient(180deg, #fff3e6, #ffe0ec)');
  const recorded = nar?.pages?.[i];

  return (
    <div class={`sr-full ${story.custom ? 'custom' : ''} ${story.art ? 'art' : ''} ${bookView ? 'bookview' : ''}`}>
      <div class="sr-bg" style={{ background: bg }} />
      <div class="sr-top">
        <button type="button" class="sr-btn" onClick={closeReader} aria-label="Close">✕</button>
        <b class="sr-title">{story.title}</b>
        {nar && mode !== 'record' && mode !== 'record-setup' && (
          <button type="button" class={`sr-btn ${mode === 'listen' ? 'on' : ''}`} onClick={() => setMode(mode === 'listen' ? 'read' : 'listen')} aria-label="Narration">
            {mode === 'listen' ? '🔊' : '🔇'}
          </button>
        )}
        {picture && (bookView || !wide) && mode !== 'record' && mode !== 'record-setup' && (
          <button type="button" class={`sr-btn ${bookView ? 'on' : ''}`} onClick={toggleBook} aria-label={bookView ? 'Leave book view' : 'Book view: sideways, full screen'}>{bookView ? '↙' : '⛶'}</button>
        )}
        {mode !== 'record' && mode !== 'record-setup' && <button type="button" class="sr-btn" onClick={() => (isPro() ? setMode('record-setup') : openPro('Recording yourself reading'))} aria-label="Record narration">🎙️</button>}
      </div>

      <div class={`sr-stage ${spread && !end ? 'spread' : ''}`} ref={stageRef}>
        {end ? (
          <div class="story-end">
            <Scene bg="linear-gradient(180deg, #fff3e6, #ffe0ec)">
              <Item e="🕊️" x={50} y={40} s={30} anim="float" />
              <Item e="💛" x={72} y={22} s={10} anim="breathe" />
            </Scene>
            <h3>The End</h3>
            <Btn onClick={() => { setDone({}); setHeard({}); setI(0); }}>Read again</Btn>
            {others.length > 0 && !story.custom && (
              <div class="sr-others">
                {others.map((o) => (
                  <button key={o.id} type="button" class="story-tile" onClick={() => openStory(o)}>
                    <Cover story={o} /><span class="st-text"><b>{o.title}</b><small>{ageText(o)}</small></span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : picture && spread ? <div class="bk-holder"><BookSpread pages={pages} i={i} ratio={ratio} onPage={(n) => setI(n)} onTap={(d) => d > 0 && go(1)} /></div>
          : picture ? <PicturePage key={i} page={page} ratio={ratio} onSide={go} />
          : page.kind === 'find' ? <FindPage key={i} page={page} onDone={markDone} />
            : page.kind === 'sounds' ? <SoundsPage key={i} page={page} onDone={markDone} />
              : page.kind === 'count' ? <CountPage key={i} page={page} onDone={markDone} />
                : <TextPage key={i} page={page} i={i} />}
      </div>

      {!end && (mode === 'record' ? (
        <div class="sr-rec">
          <div class="sr-rec-info">
            {recOn ? <><i class="rec-dot" /> Recording page {i + 1} of {pages.length} · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</>
              : <>Page {i + 1} of {pages.length}{recorded ? ' · ✓ recorded' : ''}</>}
          </div>
          <div class="sr-rec-row">
            <button type="button" class="sr-btn" disabled={i === 0 || recOn} onClick={() => go(-1)} aria-label="Back">‹</button>
            {recOn
              ? <button type="button" class="sr-rec-main stop" onClick={() => stopRec(true)}>■ Stop · next page</button>
              : <button type="button" class="sr-rec-main" onClick={startRec}>● {recorded ? 'Record again' : 'Record this page'}</button>}
            {recOn
              ? <button type="button" class="sr-btn" onClick={() => stopRec(false)} aria-label="Pause">⏸</button>
              : <button type="button" class="sr-btn" onClick={() => go(1)} aria-label="Skip">›</button>}
          </div>
          <label class="sr-auto"><input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.currentTarget.checked)} /> Start recording the next page by itself</label>
          <button type="button" class="link small" onClick={() => { stopRec(false); stopStream(); setMode('read'); toast('Narration saved 🎙️'); }}>Finish recording</button>
        </div>
      ) : (
        <div class="sr-nav">
          <button type="button" class="sr-arrow" disabled={i === 0} onClick={() => go(-1)} aria-label="Back">‹</button>
          <span class="story-dots">{pages.map((_, k) => <i key={k} class={(spread ? spreadOf(k) === spreadOf(i) && i < pages.length : k === i) ? 'on' : k < i ? 'seen' : ''} />)}</span>
          <button type="button" class={`sr-arrow next ${needsTap ? '' : 'ready'}`} onClick={() => go(1)} aria-label="Next">›</button>
        </div>
      ))}

      {mode === 'choose' && (
        <div class="sr-choose">
          <div class="sr-choose-card">
            <span class="sr-choose-ico">🎙️</span>
            <b>{nar.by ? `${nar.by} has read this one` : 'This book has a narration'}</b>
            <Btn class="full" onClick={() => setMode('listen')}>▶ Read it to me</Btn>
            <Btn kind="secondary" class="full" onClick={() => setMode('read')}>I'll read it myself</Btn>
          </div>
        </div>
      )}
      {mode === 'record-setup' && (
        <div class="sr-choose">
          <div class="sr-choose-card">
            <span class="sr-choose-ico">🎙️</span>
            <b>Record yourself reading</b>
            <p class="muted small">Read each page, then tap <b>Stop · next page</b>. The page turns and the next recording starts. Later, the book can read itself in your voice and turn its own pages.</p>
            <Field label="Who's reading?"><input class="input" value={who} placeholder="e.g. Mummy, Daddy, Grandma" onInput={(e) => setWho(e.currentTarget.value)} /></Field>
            <Btn class="full" onClick={() => { setI(0); setMode('record'); setTimeout(startRec, 300); }}>● Start on page 1</Btn>
            <Btn kind="secondary" class="full" onClick={() => setMode('record')}>Start on this page</Btn>
            <button type="button" class="link small" onClick={() => setMode('read')}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
