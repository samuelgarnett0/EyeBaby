// Key moments: photos and videos with a few words, shown as a swipeable "Look back" card on Moments.
// Videos play muted on the card. Hold one to see it bigger with sound; tap anything for full screen.
import { useEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { useStore, upsert, remove, uid } from '../lib/store.js';
import { fmtDate, fmtAge, todayIso } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Btn, Field, Chips, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { saveMedia, deleteMedia, useMediaUrl } from '../lib/media.js';
import { onBack } from '../lib/nav.js';

const sortMoments = (list) => list.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.added || 0) - (a.added || 0));
const ageAt = (birth, date) => (birth && date ? fmtAge(birth, new Date(`${date}T12:00:00`).getTime()) : '');

/** Picture or video for a moment. `play` autoplays muted (looping); `sound` unmutes. */
function Media({ m, play, sound, controls, fit = 'cover', vref }) {
  const url = useMediaUrl(m.mediaId);
  const own = useRef(null);
  const ref = vref || own;
  useEffect(() => {
    const v = ref.current;
    if (!v || m.type !== 'video') return;
    v.muted = !sound;
    // with sound, a browser may refuse to start until tapped – fall back to muted rather than not playing
    if (play) v.play().catch(() => { if (sound) { v.muted = true; v.play().catch(() => {}); } }); else v.pause();
  }, [play, sound, url]);
  if (url === false) return <div class="mo-missing"><span>📷</span><small>This one is on another phone</small></div>;
  if (!url) return <div class="mo-missing loading" />;
  return m.type === 'video'
    ? <video ref={ref} class={`mo-media ${fit}`} src={url} muted={!sound} loop={!controls} playsInline controls={controls} preload="metadata" />
    : <img class={`mo-media ${fit}`} src={url} alt={m.title || ''} draggable={false} />;
}

function Pill({ m, birth }) {
  if (!m.title && !m.date) return null;
  return (
    <div class="mo-pill">
      {m.title && <b>{m.title}</b>}
      <small>{fmtDate(m.date)}{ageAt(birth, m.date) ? ` · ${ageAt(birth, m.date)}` : ''}</small>
    </div>
  );
}

/** The "Look back" card: one portrait slide per moment, swipe sideways to flick through. */
export function LookBackCard() {
  const s = useStore();
  const list = sortMoments(s.moments || []);
  const birth = s.baby.birth;
  const track = useRef(null);
  const [idx, setIdx] = useState(0);
  const [peek, setPeek] = useState(null);
  const press = useRef(null);

  const onScroll = () => {
    const el = track.current;
    if (el) setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  };
  const down = (m, i) => (e) => {
    press.current = { x: e.clientX, y: e.clientY, m, i, moved: false, peeked: false };
    press.current.timer = setTimeout(() => {
      if (!press.current || press.current.moved) return;
      press.current.peeked = true;
      haptic('medium');
      setPeek(m);
    }, 420);
  };
  const move = (e) => {
    const p = press.current;
    if (p && !p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) { p.moved = true; clearTimeout(p.timer); }
  };
  const up = () => {
    const p = press.current; press.current = null;
    if (!p) return;
    clearTimeout(p.timer);
    if (p.peeked) { setPeek(null); return; }
    if (!p.moved) openViewer(list, p.i);
  };

  if (!list.length) {
    return (
      <Card class="lookback empty">
        <div class="lb-head"><b>Look back</b><span class="muted small">Key moments</span></div>
        <button type="button" class="lb-empty" onClick={() => openMoment()}>
          <span class="lb-empty-ico">📸</span>
          <b>Add your first key moment</b>
          <small class="muted">A photo or short video, with a few words to remember it by</small>
        </button>
      </Card>
    );
  }
  return (
    <Card class="lookback">
      <div class="lb-head">
        <b>Look back</b>
        <span class="muted small">{list.length} key moment{list.length === 1 ? '' : 's'}</span>
        <button type="button" class="mini-btn" onClick={() => openMoment()} aria-label="Add a key moment"><Icon name="plus" size={16} /></button>
      </div>
      <div class="lb-track" ref={track} onScroll={onScroll}>
        {list.map((m, i) => (
          <div key={m.id} class="lb-slide no-board-hold" onPointerDown={down(m, i)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { clearTimeout(press.current?.timer); press.current = null; setPeek(null); }} onContextMenu={(e) => e.preventDefault()}>
            <Media m={m} play={Math.abs(i - idx) === 0 && !peek} />
            {m.type === 'video' && <span class="lb-vid">▶ hold for sound</span>}
            <Pill m={m} birth={birth} />
          </div>
        ))}
      </div>
      {list.length > 1 && <div class="lb-dots">{list.slice(0, 12).map((m, i) => <i key={m.id} class={i === idx ? 'on' : ''} />)}</div>}
      {peek && createPortal(
        <div class="mo-peek" onPointerUp={() => setPeek(null)}>
          <div class="mo-peek-card"><Media m={peek} play sound fit="contain" /><Pill m={peek} birth={birth} /></div>
        </div>, document.body,
      )}
    </Card>
  );
}

// ---------- full-screen viewer ----------
let viewer = null;
const vsubs = new Set();
const setViewer = (v) => { viewer = v; vsubs.forEach((f) => f(v)); };
export function openViewer(list, i) { haptic('light'); setViewer({ ids: list.map((m) => m.id), i }); }

export function MomentViewerHost() {
  const [v, setV] = useState(viewer);
  useEffect(() => { vsubs.add(setV); return () => vsubs.delete(setV); }, []);
  return v ? <Viewer start={v.i} ids={v.ids} /> : null;
}

function Viewer({ start, ids }) {
  const s = useStore();
  const list = ids.map((id) => (s.moments || []).find((m) => m.id === id)).filter(Boolean);
  const [i, setI] = useState(Math.min(start, list.length - 1));
  const [pill, setPill] = useState(false);
  const track = useRef(null);
  useEffect(() => { track.current?.scrollTo({ left: i * track.current.clientWidth }); }, []);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') setViewer(null); };
    window.addEventListener('keydown', k);
    const unBack = onBack(() => setViewer(null));
    return () => { unBack(); window.removeEventListener('keydown', k); };
  }, []);
  if (!list.length) { setTimeout(() => setViewer(null)); return null; }
  const m = list[Math.min(i, list.length - 1)];
  return (
    <div class="mo-viewer">
      <div class="mv-track" ref={track} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {list.map((x, k) => (
          <div key={x.id} class="mv-slide" onClick={() => setPill(!pill)}>
            <Media m={x} play={k === i} sound controls={x.type === 'video'} fit="contain" />
          </div>
        ))}
      </div>
      <button type="button" class="mv-close" onClick={() => setViewer(null)} aria-label="Close">✕</button>
      {pill && (
        <div class={`mv-info ${m.type === 'video' ? 'over-controls' : ''}`}>
          <Pill m={m} birth={s.baby.birth} />
          <div class="row gap">
            <button type="button" class="mini-btn" onClick={() => openMoment(m)}>Edit</button>
            <button type="button" class="mini-btn" onClick={() => confirmDelete('Delete this key moment? The photo or video goes too.', () => { deleteMedia(m.mediaId); remove('moments', m.id); })}>Delete</button>
          </div>
        </div>
      )}
      {!pill && list.length > 1 && <div class="mv-count">{i + 1} / {list.length}</div>}
    </div>
  );
}

// ---------- add / edit ----------
export function openMoment(initial, preset = {}) {
  openSheet(({ close }) => <MomentForm initial={initial} preset={preset} close={close} />, { title: initial ? 'Edit key moment' : 'New key moment 📸' });
}

/** A file picker button; calls onPick with the chosen file. */
export function PickMedia({ onPick, label = 'Choose a photo or video' }) {
  const inp = useRef(null);
  return (
    <>
      <input ref={inp} type="file" accept="image/*,video/*" hidden onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) onPick(f); e.currentTarget.value = ''; }} />
      <Btn kind="secondary" class="full" onClick={() => inp.current?.click()}>📷 {label}</Btn>
    </>
  );
}

/** Save a picked file as a key moment (used by the milestone form too). */
export async function addMomentFromFile(file, fields) {
  if (file.size > 300e6) { toast('That video is too big (over 300 MB). Try a shorter clip.', 'warn'); return null; }
  const info = await saveMedia(file);
  const m = { id: uid(), added: Date.now(), date: todayIso(), title: '', ...fields, ...info };
  upsert('moments', m, null);
  return m;
}

function MomentForm({ initial, preset, close }) {
  const milestones = useStore((s) => s.milestones.filter((x) => x.cat !== 'vocab'));
  const [m, setM] = useState(() => initial || { date: todayIso(), title: '', milestoneId: null, ...preset });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (p) => setM((x) => ({ ...x, ...p }));
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  const pick = (f) => { setFile(f); setPreview(URL.createObjectURL(f)); };
  const save = async () => {
    if (!initial && !file) { toast('Pick a photo or video first', 'warn'); return; }
    setBusy(true);
    try {
      if (file) {
        if (initial) {
          const info = await saveMedia(file);
          deleteMedia(initial.mediaId);
          upsert('moments', { ...m, ...info }, null);
        } else await addMomentFromFile(file, m);
      } else upsert('moments', m, null);
      haptic('success'); toast(initial ? 'Saved' : 'Key moment saved 💛'); close();
    } catch (e) {
      toast(/full|quota/i.test(String(e)) ? 'The phone is out of space for photos' : 'Could not save that file', 'warn');
    } finally { setBusy(false); }
  };
  const isVid = file ? file.type.startsWith('video') : m.type === 'video';
  return (
    <div class="form">
      <div class="mo-preview">
        {preview ? (isVid ? <video src={preview} muted autoPlay loop playsInline /> : <img src={preview} alt="" />)
          : initial ? <Media m={initial} play fit="cover" /> : <span class="muted">📸</span>}
      </div>
      <PickMedia onPick={pick} label={initial || file ? 'Choose a different one' : 'Choose a photo or video'} />
      <Field label="What's the moment?" hint="Shown over the picture on the Look back card">
        <textarea class="input" rows="2" value={m.title} placeholder="e.g. First time on the beach – she wouldn't stop laughing" onInput={(e) => set({ title: e.currentTarget.value })} />
      </Field>
      <Field label="Date"><input class="input" type="date" value={m.date} max={todayIso()} onInput={(e) => set({ date: e.currentTarget.value })} /></Field>
      {milestones.length > 0 && (
        <Field label="Goes with a milestone?">
          <Chips options={[{ value: '__none', label: 'No' }, ...milestones.slice(0, 8).map((x) => ({ value: x.id, label: x.title }))]} value={m.milestoneId || '__none'} onChange={(v) => set({ milestoneId: !v || v === '__none' ? null : v })} />
        </Field>
      )}
      <p class="muted small">Photos and videos stay on this phone. Backups and partner updates carry the words, not the files.</p>
      <div class="row gap sticky-actions">
        {initial && <Btn kind="ghost" onClick={() => confirmDelete('Delete this key moment?', () => { deleteMedia(initial.mediaId); remove('moments', initial.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Btn>
      </div>
    </div>
  );
}

/** Little thumbnail for a milestone that has a key moment. */
export function MomentThumb({ milestoneId }) {
  const m = useStore((s) => (s.moments || []).find((x) => x.milestoneId === milestoneId));
  const url = useMediaUrl(m?.mediaId);
  if (!m || !url) return null;
  return (
    <span class="mo-thumb" onClick={(e) => { e.stopPropagation(); openViewer([m], 0); }}>
      {m.type === 'video' ? <video src={url} muted playsInline preload="metadata" /> : <img src={url} alt="" />}
    </span>
  );
}

