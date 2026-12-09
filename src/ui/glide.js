// Thumb glide: when a finger slides across a row of buttons, whatever is under it grows,
// with a little tick each time it moves onto a new one. The bottom bar and segmented
// switches also "scrub": let go over an item and it is selected.
import { haptic } from '../lib/native.js';

const GROUPS = [
  { sel: '.tabbar', item: '.tab', scrub: true, lens: true },
  { sel: '.segmented', item: 'button', scrub: true },
  { sel: '.mood-row', item: 'button', scrub: true },
  { sel: '.quick-grid:not(.editing):not(.dragging)', item: '.quick' },
  { sel: '.add-grid', item: '.quick' },
  { sel: '.chips', item: '.chip' },
  { sel: '.more-grid', item: '.more-tile' },
  { sel: '.glow-grid', item: 'button' },
];

let g = null; // { group, cfg, start, cur, x, y, moved, items }

function findGroup(target) {
  for (const cfg of GROUPS) {
    const group = target.closest?.(cfg.sel);
    if (!group) continue;
    const item = target.closest(cfg.item);
    if (item && group.contains(item)) return { group, cfg, item };
  }
  return null;
}

function itemAt(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el || !g) return null;
  const item = el.closest(g.cfg.item);
  if (item && g.group.contains(item) && !item.disabled) return item;
  // the tab bar: keep tracking along its row even if the thumb drifts a little above or below
  if (g.cfg.lens) {
    const r = g.group.getBoundingClientRect();
    if (y > r.top - 60 && y < r.bottom + 40) {
      let best = null, bd = Infinity;
      g.items.forEach((it) => { const b = it.getBoundingClientRect(); const d = Math.abs(b.left + b.width / 2 - x); if (d < bd) { bd = d; best = it; } });
      return best;
    }
  }
  return null;
}

function setLens(x) {
  // dock-style magnification: the closer to the thumb, the bigger
  g.items.forEach((it) => {
    const b = it.getBoundingClientRect();
    const d = Math.abs(b.left + b.width / 2 - x) / b.width;
    const s = 1 + 0.32 * Math.max(0, 1 - d / 1.4) ** 2;
    it.style.setProperty('--mag', s.toFixed(3));
    it.style.setProperty('--lift', `${(-(s - 1) * 26).toFixed(1)}px`);
  });
}

function mark(item) {
  if (g.cur === item) return;
  g.cur?.classList.remove('under-thumb');
  g.cur = item;
  if (item) { item.classList.add('under-thumb'); if (g.moved) haptic('light'); }
}

function clear() {
  if (!g) return;
  g.cur?.classList.remove('under-thumb');
  g.group.classList.remove('gliding');
  g.items.forEach((it) => { it.style.removeProperty('--mag'); it.style.removeProperty('--lift'); });
  g = null;
}

function down(e) {
  if (e.button > 0) return;
  const hit = findGroup(e.target);
  if (!hit) return;
  clear();
  g = { ...hit, start: hit.item, cur: null, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId,
    items: [...hit.group.querySelectorAll(hit.cfg.item)].filter((it) => it.closest(hit.cfg.sel) === hit.group) };
  g.group.classList.add('gliding');
  mark(hit.item);
  if (g.cfg.lens) setLens(e.clientX);
}

function move(e) {
  if (!g || e.pointerId !== g.id) return;
  if (!g.group.isConnected || !g.group.matches(g.cfg.sel)) { clear(); return; } // e.g. the home grid went into edit mode
  if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return;
  g.moved = true;
  // a finger dragged mostly up/down outside the bar is a scroll, not a glide
  if (!g.cfg.lens && Math.abs(e.clientY - g.y) > 28 && Math.abs(e.clientY - g.y) > Math.abs(e.clientX - g.x) * 1.4) { clear(); return; }
  mark(itemAt(e.clientX, e.clientY));
  if (g.cfg.lens) setLens(e.clientX);
}

function up(e) {
  if (!g || e.pointerId !== g.id) return;
  const { cur, start, moved, cfg } = g;
  clear();
  // released somewhere other than where the finger went down: the browser sends no click there, so select it ourselves
  if (cfg.scrub && moved && cur && cur !== start) cur.click();
}

export function installGlide() {
  document.addEventListener('pointerdown', down, { passive: true });
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerup', up, { passive: true });
  document.addEventListener('pointercancel', clear, { passive: true });
}
