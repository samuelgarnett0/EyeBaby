// A customisable stack of cards, like an iPhone home screen:
// hold any card → everything wobbles → drag to move, 👁 to hide/show, S · M · L to resize.
// On wide screens (foldables, tablets) cards sit in two columns – drag across to change side.
import { Component, createContext } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useLayoutEffect, useRef, useState, useContext } from 'preact/hooks';
import { fitCols } from '../lib/cols.js';
import { haptic } from '../lib/native.js';
import { onBack } from '../lib/nav.js';
import { toast } from './kit.jsx';

const LONG_MS = 450;   // hold to start editing
const EDIT_MS = 140;   // hold to pick up a card while editing
const SLOP = 9;

/** The size of the card something is drawn in (S · M · L): charts and lists inside read it to change form. */
export const SizeCtx = createContext('normal');
export const useCardSize = () => useContext(SizeCtx);

export const SIZES = [{ value: 'compact', label: 'S' }, { value: 'normal', label: 'M' }, { value: 'big', label: 'L' }];

export function useWide(px = 720) {
  const q = `(min-width: ${px}px)`;
  const [wide, setWide] = useState(() => window.matchMedia?.(q).matches || false);
  useEffect(() => {
    const mq = window.matchMedia?.(q);
    if (!mq) return undefined;
    const on = () => setWide(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return wide;
}

/** Fill in defaults so new cards always appear somewhere. */
export function resolveLayout(cards, layout = {}) {
  const removed = layout.removed || [];
  const ids = cards.map((c) => c.id).filter((id) => !removed.includes(id));
  const order = [...(layout.order || []).filter((id) => ids.includes(id)), ...ids.filter((id) => !(layout.order || []).includes(id))];
  const side = {};
  cards.forEach((c) => { side[c.id] = layout.side?.[c.id] || (c.tall ? 'right' : 'left'); });
  return { order, hidden: (layout.hidden || []).filter((id) => ids.includes(id)), size: { ...(layout.size || {}) }, side, removed };
}

const TrashIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
  </svg>
);

const EyeIcon = ({ off }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
    {off && <path d="M3 3l18 18" />}
  </svg>
);

// Card contents only re-render when their size changes (or their own store data does) –
// never just because a card is being dragged around them.
class CardBody extends Component {
  shouldComponentUpdate(n) { return n.size !== this.props.size || n.render !== this.props.render; }
  render() { return <SizeCtx.Provider value={this.props.size}><div class="cb-body">{this.props.render(this.props.size)}</div></SizeCtx.Provider>; }
}

const EDGE = 110;           // px from the top/bottom of the screen where dragging scrolls the page
const MAX_SPEED = 22;       // px per frame

export function CardBoard({ cards, layout, onChange, editing, setEditing, title = 'home screen', locked, columns = true, comeBack = 'Reset brings it back' }) {
  const wideScreen = useWide();
  useEffect(() => { fitCols(); });
  const wide = columns && wideScreen;
  const L = resolveLayout(cards, layout);
  const [live, setLive] = useState(L);
  const [dragId, setDragId] = useState(null);
  const board = useRef();
  const els = useRef({});
  const pos = useRef({});
  const pending = useRef(null);
  const drag = useRef(null);              // { id, grabX, grabY, cx, cy, raf }
  const liveRef = useRef(live); liveRef.current = live;
  const editRef = useRef(editing); editRef.current = editing;
  const wideRef = useRef(wide); wideRef.current = wide;
  const suppress = useRef(false);
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));

  useEffect(() => {
    document.documentElement.dataset.boardedit = editing ? '1' : '0';
    // Android back button / back swipe finishes editing (changes are already saved)
    const off = editing ? onBack(() => { haptic('success'); setEditing(false); }) : null;
    return () => { document.documentElement.dataset.boardedit = '0'; off?.(); };
  }, [editing]);

  // Entering edit mode adds placeholders for empty cards: keep the held card exactly where it was on screen.
  const anchor = useRef(null);
  useLayoutEffect(() => {
    const a = anchor.current;
    if (!a) return;
    anchor.current = null;
    const el = els.current[a.id];
    const sc = board.current?.closest('.scroller');
    if (!el || !sc) return;
    const prevT = el.style.transform; el.style.transform = '';
    const dy = el.getBoundingClientRect().top - a.top;
    el.style.transform = prevT;
    if (Math.abs(dy) > 0.5) sc.scrollTop += dy;
    placeLifted();
  }, [editing]);

  const key = JSON.stringify(L);
  useEffect(() => { if (!drag.current) setLive(L); }, [key]);

  // Put the lifted card under the finger.
  const placeLifted = () => {
    const d = drag.current;
    const el = d && els.current[d.id];
    if (!el || !board.current) return;
    const r = board.current.getBoundingClientRect();
    const tx = d.cx - d.grabX - r.left - el.offsetLeft;
    const ty = d.cy - d.grabY - r.top - el.offsetTop;
    el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.035)`;
  };

  // FLIP: cards glide to their new place after a reorder.
  useLayoutEffect(() => {
    const next = {};
    const d = drag.current;
    Object.entries(els.current).forEach(([id, el]) => {
      next[id] = { x: el.offsetLeft, y: el.offsetTop };
      if (d?.id === id) return;
      const prev = pos.current[id];
      if (prev && (prev.x !== next[id].x || prev.y !== next[id].y)) {
        el.style.transition = 'none';
        el.style.translate = `${prev.x - next[id].x}px ${prev.y - next[id].y}px`;
        el.getBoundingClientRect();
        el.style.transition = 'translate 300ms cubic-bezier(.2, .8, .2, 1)';
        el.style.translate = '';
      }
    });
    pos.current = next;
    if (d) placeLifted();
  });

  // Stop the page scrolling under a dragged card, and swallow the click that ends a long press.
  useEffect(() => {
    const block = (e) => { if (drag.current) e.preventDefault(); };
    const click = (e) => { if (suppress.current) { e.preventDefault(); e.stopPropagation(); suppress.current = false; } };
    document.addEventListener('touchmove', block, { passive: false });
    const b = board.current;
    b?.addEventListener('click', click, true);
    return () => { document.removeEventListener('touchmove', block); b?.removeEventListener('click', click, true); };
  }, []);

  // Where would the card go if dropped now? Decided by the finger, against the other cards' middles.
  const reorder = () => {
    const d = drag.current;
    const cur = liveRef.current;
    const r = board.current.getBoundingClientRect();
    const x = d.cx - r.left, y = d.cy - r.top;
    const side = wideRef.current ? (x < r.width / 2 ? 'left' : 'right') : cur.side[d.id];
    const col = cur.order.filter((id) => id !== d.id && (!wideRef.current || cur.side[id] === side) && els.current[id]);
    let before = null;
    for (const id of col) { const el = els.current[id]; if (y < el.offsetTop + el.offsetHeight / 2) { before = id; break; } }
    const rest = cur.order.filter((id) => id !== d.id);
    let idx;
    if (before) idx = rest.indexOf(before);
    else { const lastInCol = col[col.length - 1]; idx = lastInCol ? rest.indexOf(lastInCol) + 1 : rest.length; }
    const order = [...rest.slice(0, idx), d.id, ...rest.slice(idx)];
    if (order.join() !== cur.order.join() || cur.side[d.id] !== side) {
      const nl = { ...cur, order, side: { ...cur.side, [d.id]: side } };
      liveRef.current = nl;
      setLive(nl);
      haptic('light');
    }
  };

  // One loop per frame while dragging: follow the finger, scroll near the edges, reorder.
  const frame = () => {
    const d = drag.current;
    if (!d) return;
    const sc = board.current?.closest('.scroller');
    if (sc) {
      const h = window.innerHeight;
      let v = 0;
      if (d.cy < EDGE) v = -MAX_SPEED * Math.min(1, (EDGE - d.cy) / EDGE);
      else if (d.cy > h - EDGE - 40) v = MAX_SPEED * Math.min(1, (d.cy - (h - EDGE - 40)) / EDGE);
      if (v) sc.scrollTop += v;
    }
    placeLifted();
    reorder();
    d.raf = requestAnimationFrame(frame);
  };

  const cleanup = () => {
    const p = pending.current;
    if (p) clearTimeout(p.timer);
    pending.current = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };

  const pickUp = () => {
    const p = pending.current;
    const el = p && els.current[p.id];
    if (!el) return;
    if (!editRef.current && locked) { suppress.current = true; cleanup(); locked(); return; }   // free: explain Pro instead
    const rect = el.getBoundingClientRect();
    suppress.current = true;
    if (!editRef.current) { anchor.current = { id: p.id, top: rect.top }; setEditing(true); }
    haptic('medium');
    el.style.transition = 'none';
    el.style.translate = '';
    const sc = board.current?.closest('.scroller');
    if (sc) sc.style.overflowAnchor = 'none';   // otherwise the browser "helpfully" scrolls back as cards move
    drag.current = { id: p.id, grabX: p.cx - rect.left, grabY: p.cy - rect.top, cx: p.cx, cy: p.cy };
    setDragId(p.id);
    drag.current.raf = requestAnimationFrame(frame);
  };

  function onMove(e) {
    const p = pending.current;
    if (drag.current) { drag.current.cx = e.clientX; drag.current.cy = e.clientY; return; }
    if (p && Math.hypot(e.clientX - p.cx, e.clientY - p.cy) > SLOP) cleanup();
  }

  function onUp() {
    const d = drag.current;
    cleanup();
    if (d) {
      cancelAnimationFrame(d.raf);
      drag.current = null;
      const sc = board.current?.closest('.scroller');
      if (sc) sc.style.overflowAnchor = '';
      const el = els.current[d.id];
      if (el) {   // settle into its slot
        el.style.transition = 'transform 260ms cubic-bezier(.2, .8, .2, 1)';
        el.style.transform = '';
        setTimeout(() => { if (!drag.current) el.style.transition = ''; }, 280);
      }
      setDragId(null);
      onChange(liveRef.current);
    }
    setTimeout(() => { suppress.current = false; }, 80);
  }

  const onDown = (id) => (e) => {
    if (e.button > 0 || drag.current) return;
    if (!editRef.current && e.target.closest?.('.quick-grid .quick, input, textarea, select, .no-board-hold, .hold-btn, .cat-scroll')) return;
    if (e.target.closest?.('.cb-eye, .cb-del, .cb-sizes, .cb-lock, .cb-arrows')) return;
    cleanup();
    pending.current = { id, cx: e.clientX, cy: e.clientY, timer: setTimeout(pickUp, editRef.current ? EDIT_MS : LONG_MS) };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  useEffect(() => () => { cleanup(); if (drag.current) cancelAnimationFrame(drag.current.raf); }, []);

  const toggleHide = (id) => {
    haptic('light');
    const hidden = live.hidden.includes(id) ? live.hidden.filter((x) => x !== id) : [...live.hidden, id];
    onChange({ ...live, hidden });
  };
  // delete: off the board altogether (not just hidden). A card can bring its own (e.g. a borrowed card is dropped);
  // otherwise it's remembered in layout.removed until it's added back or the board is reset.
  const del = (id) => {
    const c = byId[id];
    haptic('medium');
    const before = liveRef.current;
    if (c.onDelete) c.onDelete();
    else onChange({ ...before, removed: [...(before.removed || []), id], hidden: before.hidden.filter((x) => x !== id) });
    toast(`${c.label} deleted`, 'ok', { label: 'Undo', run: () => (c.onUndo ? c.onUndo() : onChange(before)) });
  };
  const setSize = (id, v) => { haptic('light'); onChange({ ...live, size: { ...live.size, [id]: v } }); };
  // ↑ ↓ for people who'd rather not drag: swap with the neighbour in the same column
  const nudge = (id, dir) => {
    const cur = liveRef.current;
    const same = cur.order.filter((x) => (!wideRef.current || cur.side[x] === cur.side[id]) && (editRef.current || !cur.hidden.includes(x)) && byId[x]);
    const i = same.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= same.length) return;
    const other = same[j];
    const order = [...cur.order];
    const a = order.indexOf(id), b = order.indexOf(other);
    [order[a], order[b]] = [order[b], order[a]];
    haptic('light');
    const nl = { ...cur, order };
    liveRef.current = nl; setLive(nl); onChange(nl);
  };

  const renderCard = (id, i) => {
    const c = byId[id];
    if (!c) return null;
    const hidden = live.hidden.includes(id);
    if (hidden && !editing) return null;
    const size = live.size[id] || 'normal';
    const sizeIdx = SIZES.findIndex((s) => s.value === size);
    const colIds = live.order.filter((x) => (!wide || live.side[x] === live.side[id]) && byId[x]);
    const pos = colIds.indexOf(id);
    return (
      <div key={id} class={`cb-card size-${size} ${editing ? 'editing' : ''} ${hidden ? 'cb-hidden' : ''} ${dragId === id ? 'lifted' : ''}`}
        ref={(el) => { if (el) els.current[id] = el; else delete els.current[id]; }}
        style={{ '--j': `${(i % 5) * 55}ms` }} onPointerDown={onDown(id)} onContextMenu={(e) => e.preventDefault()}>
        <CardBody size={size} render={c.render} />
        {editing && <div class="cb-ph"><span>{c.icon}</span><b>{c.label}</b><small>{c.empty || 'Shows here when there\'s something to show'}</small></div>}
        {editing && (
          <div class="cb-overlay">
            <span class="cb-arrows">
              <button type="button" aria-label={`Move ${c.label} up`} disabled={pos <= 0} onClick={() => nudge(id, -1)}>▲</button>
              <button type="button" aria-label={`Move ${c.label} down`} disabled={pos >= colIds.length - 1} onClick={() => nudge(id, 1)}>▼</button>
            </span>
            {c.hideable !== false
              ? <button type="button" class={`cb-eye ${hidden ? 'off' : ''}`} aria-label={hidden ? `Show ${c.label}` : `Hide ${c.label}`} onClick={() => toggleHide(id)}><EyeIcon off={hidden} /></button>
              : <span class="cb-lock" title={`${c.label} is always shown`}>🔒</span>}
            {c.hideable !== false && <button type="button" class="cb-del" aria-label={`Delete ${c.label}`} title={comeBack} onClick={() => del(id)}><TrashIcon /></button>}
            {c.sizes !== false && !hidden && (
              <span class="cb-sizes" style={{ '--i': sizeIdx }} role="radiogroup" aria-label={`${c.label} size`}>
                <i class="cb-thumb" />
                {SIZES.map((s) => <button type="button" key={s.value} class={size === s.value ? 'on' : ''} onClick={() => setSize(id, s.value)} aria-label={`${s.value} size`} aria-checked={size === s.value} role="radio">{s.label}</button>)}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const col = (side) => live.order.filter((id) => live.side[id] === side);
  return (
    <div ref={board} class={`card-board ${wide ? 'wide' : ''} ${editing ? 'editing' : ''} ${dragId ? 'dragging' : ''}`}>
      {editing && createPortal(
        <div class="cb-bar glass-strong pop-in">
          <div class="grow"><b>Editing {title}</b><small>Drag{wide ? ' (left or right)' : ''} or use ▲▼ · 👁 hide · 🗑 delete</small></div>
          <button type="button" class="link small" onClick={() => { haptic('light'); onChange({}); }}>Reset</button>
          <button type="button" class="btn btn-primary cb-done" onClick={() => { haptic('success'); setEditing(false); }}>Done</button>
        </div>,
        document.body,
      )}
      {wide ? (
        <div class="cb-cols">
          <div class="cb-col">{col('left').map(renderCard)}</div>
          <div class="cb-col">{col('right').map(renderCard)}</div>
        </div>
      ) : live.order.map(renderCard)}
    </div>
  );
}
