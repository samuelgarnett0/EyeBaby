// Makes any page's cards movable: hold a card to move it (drag or ▲▼), hide it with 👁.
// Each child becomes a card. Layouts are saved per board in settings.boards.
import { toChildArray } from 'preact';
import { useState } from 'preact/hooks';
import { useStore, getState, updateSettings } from '../lib/store.js';
import { useIsPro } from '../lib/pro.js';
import { openPro } from './pro.jsx';
import { CardBoard } from './CardBoard.jsx';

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

export function Board({ id, title = 'this page', children }) {
  const layout = useStore((s) => s.settings.boards?.[id]) || {};
  const pro = useIsPro();
  const [editing, setEditing] = useState(false);
  const kids = toChildArray(children).filter((k) => k && typeof k === 'object');
  const ids = idsFor(kids);
  const cards = kids.map((k, i) => ({ id: ids[i], label: labelOf(k, i), icon: '▫️', sizes: false, render: () => k }));
  return (
    <CardBoard cards={cards} layout={layout} editing={editing} setEditing={setEditing} title={title} columns={false}
      locked={pro ? null : () => openPro(`Arranging ${title}`)}
      onChange={(l) => updateSettings({ boards: { ...(getState().settings.boards || {}), [id]: l } })} />
  );
}
