// Home-screen action grid: hold & drag to reorder (with springy FLIP animation),
// plus an edit mode (jiggle, remove, add).
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { haptic } from '../lib/native.js';

const HOLD_MS = 380;
const EDIT_HOLD_MS = 90;

export function QuickGrid({ order, actions, editing, onReorder, onRemove, onAdd, onLongPressEdit, locked }) {
  const grid = useRef();
  const els = useRef({});
  const layout = useRef({});      // last known layout offset of each tile
  const [live, setLive] = useState(order);
  const [drag, setDrag] = useState(null); // { key, offX, offY, px, py, slots }
  const pending = useRef(null);
  const dragRef = useRef(null); dragRef.current = drag;
  const liveRef = useRef(live); liveRef.current = live;
  const suppressClick = useRef(false);

  useEffect(() => { if (!dragRef.current) setLive(order); }, [order.join('|')]);

  // FLIP: animate tiles that moved slots
  useLayoutEffect(() => {
    const next = {};
    live.forEach((k) => {
      const el = els.current[k];
      if (!el) return;
      next[k] = { x: el.offsetLeft, y: el.offsetTop };
      const prev = layout.current[k];
      if (prev && (prev.x !== next[k].x || prev.y !== next[k].y) && k !== dragRef.current?.key) {
        el.style.transition = 'none';
        el.style.transform = `translate(${prev.x - next[k].x}px, ${prev.y - next[k].y}px)`;
        el.getBoundingClientRect();
        el.style.transition = 'transform 620ms var(--spring)';
        el.style.transform = '';
      }
    });
    layout.current = next;
  }, [live.join('|')]);

  // Stop the page scrolling while a tile is being dragged (touch)
  useEffect(() => {
    const block = (e) => { if (dragRef.current) e.preventDefault(); };
    document.addEventListener('touchmove', block, { passive: false });
    return () => document.removeEventListener('touchmove', block);
  }, []);

  const local = (e) => {
    const r = grid.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const activate = () => {
    const p = pending.current;
    if (!p) return;
    if (!editing && locked) { pending.current = null; suppressClick.current = true; locked(); return; }
    const el = els.current[p.key];
    const slots = liveRef.current.map((k) => ({ x: els.current[k].offsetLeft, y: els.current[k].offsetTop }));
    const w = el.offsetWidth, h = el.offsetHeight;
    setDrag({ key: p.key, offX: p.x - el.offsetLeft, offY: p.y - el.offsetTop, px: p.x, py: p.y, slots, w, h });
    haptic('medium');
    suppressClick.current = true;
    if (!editing) onLongPressEdit?.();
  };

  const onMove = (e) => {
    const p = pending.current;
    if (!p) return;
    const pt = local(e);
    const d = dragRef.current;
    if (!d) {
      // moved before the long-press fired → it's a scroll, not a drag
      if (Math.hypot(pt.x - p.x, pt.y - p.y) > 9) cancel();
      return;
    }
    const cx = pt.x - d.offX + d.w / 2, cy = pt.y - d.offY + d.h / 2;
    let best = 0, bd = Infinity;
    d.slots.forEach((s, i) => { const dist = Math.hypot(s.x + d.w / 2 - cx, s.y + d.h / 2 - cy); if (dist < bd) { bd = dist; best = i; } });
    const cur = liveRef.current;
    if (cur.indexOf(d.key) !== best) {
      const next = cur.filter((k) => k !== d.key);
      next.splice(best, 0, d.key);
      setLive(next);
      haptic('light');
    }
    setDrag({ ...d, px: pt.x, py: pt.y });
  };

  // Listeners are stored on the pending gesture so we always remove the exact ones we added.
  const cancel = () => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    window.removeEventListener('pointermove', p.move);
    window.removeEventListener('pointerup', p.up);
    window.removeEventListener('pointercancel', p.up);
    pending.current = null;
  };

  function onUp() {
    const d = dragRef.current;
    cancel();
    if (d) {
      setDrag(null);
      onReorder(liveRef.current);
      haptic('light');
    }
    setTimeout(() => { suppressClick.current = false; }, 60);
  }

  const onDown = (key) => (e) => {
    if (e.button > 0) return;
    const pt = local(e);
    cancel();
    pending.current = { key, ...pt, move: onMove, up: onUp, timer: setTimeout(activate, editing ? EDIT_HOLD_MS : HOLD_MS) };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const tileStyle = (key) => {
    if (drag?.key !== key) return undefined;
    const slot = drag.slots[live.indexOf(key)];
    return { transform: `translate(${drag.px - drag.offX - slot.x}px, ${drag.py - drag.offY - slot.y}px) scale(1.12)`, transition: 'none', zIndex: 20 };
  };

  return (
    <div class={`quick-grid ${editing ? 'editing' : ''} ${drag ? 'dragging' : ''}`} ref={grid}>
      {live.filter((k) => actions[k]).map((k, i) => {
        const a = actions[k];
        return (
          <div key={k} class={`qg-cell ${drag?.key === k ? 'lifted' : ''}`} ref={(el) => { if (el) els.current[k] = el; else delete els.current[k]; }} style={tileStyle(k)}>
            <button
              type="button"
              class="quick glass pop-in"
              style={{ '--d': `${i * 40}ms`, '--j': `${(i % 3) * 70}ms` }}
              onPointerDown={onDown(k)}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => { if (suppressClick.current || editing) return; a.run(); }}
            >
              <span class="quick-ico">{a.icon}</span><span class={`quick-label ${String(a.label).length > 10 && !String(a.label).includes(" ") ? "long" : ""}`}>{a.label}</span>
            </button>
            {a.pill && !editing && a.pill}
            {editing && (
              <button type="button" class="qg-remove bounce-in" aria-label={`Remove ${a.label}`}
                onPointerDown={(e) => e.stopPropagation()} onClick={() => { haptic('light'); onRemove(k); }}>−</button>
            )}
          </div>
        );
      })}
      {editing && (
        <div class="qg-cell">
          <button type="button" class="quick qg-add pop-in" onClick={onAdd}><span class="quick-ico">＋</span><span class="quick-label">Add</span></button>
        </div>
      )}
    </div>
  );
}
