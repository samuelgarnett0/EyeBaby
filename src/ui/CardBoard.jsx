// A customisable stack of cards, like an iPhone home screen:
// hold any card → everything wobbles → drag to move, 👁 to hide/show, S · M · L to resize.
// On wide screens (foldables, tablets) cards sit in two columns – drag across to change side.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { haptic } from '../lib/native.js';

const LONG_MS = 520;   // hold to start editing
const EDIT_MS = 140;   // hold to pick up a card while editing
const SLOP = 9;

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
  const ids = cards.map((c) => c.id);
  const order = [...(layout.order || []).filter((id) => ids.includes(id)), ...ids.filter((id) => !(layout.order || []).includes(id))];
  const side = {};
  cards.forEach((c) => { side[c.id] = layout.side?.[c.id] || (c.tall ? 'right' : 'left'); });
  return { order, hidden: (layout.hidden || []).filter((id) => ids.includes(id)), size: { ...(layout.size || {}) }, side };
}

const EyeIcon = ({ off }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
    {off && <path d="M3 3l18 18" />}
  </svg>
);

export function CardBoard({ cards, layout, onChange, editing, setEditing, title = 'home screen' }) {
  const wide = useWide();
  const L = resolveLayout(cards, layout);
  const [live, setLive] = useState(L);           // working copy while dragging
  const [drag, setDrag] = useState(null);        // { id, offX, offY, px, py }
  const board = useRef();
  const els = useRef({});
  const pos = useRef({});
  const pending = useRef(null);
  const dragRef = useRef(drag); dragRef.current = drag;
  const liveRef = useRef(live); liveRef.current = live;
  const editRef = useRef(editing); editRef.current = editing;
  const suppress = useRef(false);
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));

  useEffect(() => {
    document.documentElement.dataset.boardedit = editing ? '1' : '0';
    return () => { document.documentElement.dataset.boardedit = '0'; };
  }, [editing]);

  const key = JSON.stringify(L);
  useEffect(() => { if (!dragRef.current) setLive(L); }, [key]);

  // FLIP: cards glide to their new place. The lifted card follows the finger (set after layout so it never jumps).
  useLayoutEffect(() => {
    const next = {};
    const d = dragRef.current;
    Object.entries(els.current).forEach(([id, el]) => {
      next[id] = { x: el.offsetLeft, y: el.offsetTop };
      if (d?.id === id) {
        el.style.transition = 'none';
        el.style.transform = `translate(${d.px - d.offX - el.offsetLeft}px, ${d.py - d.offY - el.offsetTop}px) scale(1.03)`;
        return;
      }
      if (el.style.transform) {   // just dropped: settle into place
        el.style.transition = 'transform 480ms var(--spring)';
        el.style.transform = '';
      }
      const prev = pos.current[id];
      if (prev && (prev.x !== next[id].x || prev.y !== next[id].y) && id !== dragRef.current?.id) {
        el.style.transition = 'none';
        el.style.translate = `${prev.x - next[id].x}px ${prev.y - next[id].y}px`;
        el.getBoundingClientRect();
        el.style.transition = 'translate 520ms var(--spring)';
        el.style.translate = '';
      }
    });
    pos.current = next;
  });

  // While dragging, stop the page scrolling (touch) and swallow the click that follows a long press.
  useEffect(() => {
    const block = (e) => { if (dragRef.current) e.preventDefault(); };
    const click = (e) => { if (suppress.current) { e.preventDefault(); e.stopPropagation(); suppress.current = false; } };
    document.addEventListener('touchmove', block, { passive: false });
    board.current?.addEventListener('click', click, true);
    const b = board.current;
    return () => { document.removeEventListener('touchmove', block); b?.removeEventListener('click', click, true); };
  }, []);

  const local = (e) => { const r = board.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  const cancel = () => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    window.removeEventListener('pointermove', p.move);
    window.removeEventListener('pointerup', p.up);
    window.removeEventListener('pointercancel', p.up);
    pending.current = null;
  };

  const pickUp = () => {
    const p = pending.current;
    if (!p) return;
    const el = els.current[p.id];
    if (!el) return;
    suppress.current = true;
    if (!editRef.current) setEditing(true);
    haptic('medium');
    setDrag({ id: p.id, offX: p.x - el.offsetLeft, offY: p.y - el.offsetTop, px: p.x, py: p.y, w: el.offsetWidth });
  };

  function onMove(e) {
    const p = pending.current;
    if (!p) return;
    const pt = local(e);
    const d = dragRef.current;
    if (!d) { if (Math.hypot(pt.x - p.x, pt.y - p.y) > SLOP) cancel(); return; }
    const cur = liveRef.current;
    const mid = board.current.offsetWidth / 2;
    const side = wide ? (pt.x < mid ? 'left' : 'right') : cur.side[d.id];
    const cy = pt.y - d.offY + (els.current[d.id]?.offsetHeight || 0) / 2;
    // where in that column does it go?
    const col = cur.order.filter((id) => id !== d.id && (!wide || cur.side[id] === side) && els.current[id]);
    let before = null;
    for (const id of col) { const el = els.current[id]; if (cy < el.offsetTop + el.offsetHeight / 2) { before = id; break; } }
    const rest = cur.order.filter((id) => id !== d.id);
    let idx;
    if (before) idx = rest.indexOf(before);
    else { const lastInCol = col[col.length - 1]; idx = lastInCol ? rest.indexOf(lastInCol) + 1 : rest.length; }
    const order = [...rest.slice(0, idx), d.id, ...rest.slice(idx)];
    if (order.join() !== cur.order.join() || cur.side[d.id] !== side) {
      setLive({ ...cur, order, side: { ...cur.side, [d.id]: side } });
      haptic('light');
    }
    setDrag({ ...d, px: pt.x, py: pt.y });
  }

  function onUp() {
    const d = dragRef.current;
    cancel();
    if (d) { setDrag(null); onChange(liveRef.current); }
    setTimeout(() => { suppress.current = false; }, 80);
  }

  const onDown = (id) => (e) => {
    if (e.button > 0) return;
    // Quick log tiles have their own hold-to-reorder; leave them alone outside edit mode.
    if (!editRef.current && e.target.closest?.('.quick-grid .quick, input, textarea, select, .no-board-hold')) return;
    const pt = local(e);
    cancel();
    pending.current = { id, ...pt, move: onMove, up: onUp, timer: setTimeout(pickUp, editRef.current ? EDIT_MS : LONG_MS) };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const toggleHide = (id) => {
    haptic('light');
    const hidden = live.hidden.includes(id) ? live.hidden.filter((x) => x !== id) : [...live.hidden, id];
    onChange({ ...live, hidden });
  };
  const setSize = (id, v) => { haptic('light'); onChange({ ...live, size: { ...live.size, [id]: v } }); };

  const renderCard = (id, i) => {
    const c = byId[id];
    if (!c) return null;
    const hidden = live.hidden.includes(id);
    if (hidden && !editing) return null;
    const size = live.size[id] || 'normal';
    const lifted = drag?.id === id;
    const style = { '--j': `${(i % 5) * 55}ms` };
    return (
      <div key={id} class={`cb-card size-${size} ${editing ? 'editing' : ''} ${hidden ? 'cb-hidden' : ''} ${lifted ? 'lifted' : ''}`}
        ref={(el) => { if (el) els.current[id] = el; else delete els.current[id]; }}
        style={style} onPointerDown={onDown(id)} onContextMenu={(e) => e.preventDefault()}>
        <div class="cb-body">{c.render(size)}</div>
        {editing && <div class="cb-ph"><span>{c.icon}</span><b>{c.label}</b><small>{c.empty || 'Shows here when there\'s something to show'}</small></div>}
        {editing && (
          <div class="cb-overlay">
            <div class="cb-tools" onPointerDown={(e) => e.stopPropagation()}>
              {c.hideable !== false
                ? <button type="button" class={`cb-eye ${hidden ? 'off' : ''}`} aria-label={hidden ? `Show ${c.label}` : `Hide ${c.label}`} onClick={() => toggleHide(id)}><EyeIcon off={hidden} /></button>
                : <span class="cb-lock" title="Always shown">🔒</span>}
              <span class="cb-name">{c.label}</span>
              {c.sizes !== false && !hidden && (
                <span class="cb-sizes">
                  {SIZES.map((s) => <button type="button" key={s.value} class={size === s.value ? 'on' : ''} onClick={() => setSize(id, s.value)} aria-label={`${s.value} size`}>{s.label}</button>)}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const col = (side) => live.order.filter((id) => live.side[id] === side);
  return (
    <div ref={board} class={`card-board ${wide ? 'wide' : ''} ${editing ? 'editing' : ''} ${drag ? 'dragging' : ''}`}>
      {editing && (
        <div class="cb-bar glass-strong pop-in">
          <div class="grow"><b>Editing {title}</b><small>Drag to move{wide ? ' (left or right)' : ''} · 👁 hide · S M L size</small></div>
          <button type="button" class="link small" onClick={() => { haptic('light'); onChange({}); }}>Reset</button>
          <button type="button" class="btn btn-primary cb-done" onClick={() => { haptic('success'); setEditing(false); }}>Done</button>
        </div>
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
