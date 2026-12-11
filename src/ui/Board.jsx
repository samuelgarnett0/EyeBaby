// Makes any page's cards movable: hold a card to move it (drag or ▲▼), hide it with 👁.
// Each child becomes a card. Layouts are saved per board in settings.boards.
import { toChildArray, createContext, Fragment } from 'preact';
import { createPortal } from 'preact/compat';
import { useState, useContext } from 'preact/hooks';
import { useStore, getState, updateSettings } from '../lib/store.js';
import { useIsPro } from '../lib/pro.js';
import { openPro, ProLockCard } from './pro.jsx';
import { CardBoard, SizeCtx } from './CardBoard.jsx';
import { Btn, Segmented } from './kit.jsx';

/** A stable id for each child, so a card keeps its place when others come and go (and across app updates). */
function idsFor(kids) {
  const seen = {};
  return kids.map((k) => {
    if (k.key != null) return String(k.key);
    const p = k.props || {};
    const sig = p.title ? `t:${p.title}` : `${typeof k.type === 'string' ? k.type : 'c'}:${p.class || ''}`;
    seen[sig] = (seen[sig] || 0) + 1;
    return `${sig}#${seen[sig]}`;
  });
}

function labelOf(k, i) {
  const p = k.props || {};
  if (p.title || p.label) return String(p.title || p.label);
  // first text found inside a SectionTitle-ish child
  const find = (n, depth = 0) => {
    if (n == null || depth > 4) return null;
    if (typeof n === 'string') return n.trim() || null;
    if (Array.isArray(n)) { for (const c of n) { const r = find(c, depth + 1); if (r) return r; } return null; }
    if (n.props) return find(n.props.children, depth + 1);
    return null;
  };
  return find(p.children)?.slice(0, 40) || `Card ${i + 1}`;
}

/** Lets a page's cards be shown somewhere else (the Today screen):
 *  { catalog: Map } – every Board lists its cards into the map and renders nothing;
 *  { board, card, el } – only that card of that board is rendered, into the element `el`. */
export const PickCtx = createContext(null);

export function Board({ id, title = 'this page', children }) {
  const layout = useStore((s) => s.settings.boards?.[id]) || {};
  const pro = useIsPro();
  const [editing, setEditing] = useState(false);
  const pick = useContext(PickCtx);
  // cards grouped in a <>…</> (e.g. the Pro charts) are still separate cards
  const flat = (list) => toChildArray(list).flatMap((k) => (k && typeof k === 'object' && k.type === Fragment ? flat(k.props.children) : [k]));
  const kids = flat(children).filter((k) => k && typeof k === 'object');
  const ids = idsFor(kids);
  // buttons and switches between cards don't have sizes; real cards do
  const sized = (k) => ![Btn, Segmented, ProLockCard].includes(k.type);
  const cards = kids.map((k, i) => ({ id: ids[i], label: labelOf(k, i), icon: '▫️', sizes: sized(k), render: () => <div class="sz-auto">{k}</div> }));
  if (pick) {
    if (pick.catalog) {
      pick.catalog.set(id, { title, cards: cards.filter((c, i) => kids[i].type !== ProLockCard && !/^Card \d/.test(c.label) && !String(kids[i].props?.class || '').includes('disclaimer')).map((c) => ({ id: c.id, label: c.label })) });
      return null;
    }
    if (pick.board !== id || !pick.el) return null;
    const i = ids.indexOf(pick.card);
    return createPortal(<SizeCtx.Provider value={pick.size || 'normal'}>{i >= 0 ? <div class="sz-auto">{kids[i]}</div> : <div class="muted small xcard-missing">Nothing to show here right now.</div>}</SizeCtx.Provider>, pick.el);
  }
  return (
    <CardBoard cards={cards} layout={layout} editing={editing} setEditing={setEditing} title={title} columns={false}
      locked={pro ? null : () => openPro(`Arranging ${title}`)}
      onChange={(l) => updateSettings({ boards: { ...(getState().settings.boards || {}), [id]: l } })} />
  );
}
