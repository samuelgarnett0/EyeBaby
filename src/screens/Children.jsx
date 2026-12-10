import { useState, useRef } from 'preact/hooks';
import { useStore, getState, childList, switchChild, addChild, updateChild, removeChild, CHILD_EMOJI, CHILD_COLORS, AVATAR_GROUPS } from '../lib/store.js';
import { fmtAge, todayIso } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Btn, Field, Segmented, openSheet, closeAllSheets, toast, confirmDelete } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { ProPill, proGate } from '../ui/pro.jsx';
import { isPro } from '../lib/pro.js';

export function Avatar({ child, size = 40, ring }) {
  return (
    <span class={`avatar ${ring ? 'ring-on' : ''}`} style={{ '--c': child?.color || 'var(--accent)', width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.52)}px` }}>
      {child?.emoji || '👶'}
    </span>
  );
}

export function openChildren() {
  openSheet(({ close }) => <ChildSwitcher close={close} />, { title: 'Children' });
}
export function openChildEditor(child) {
  openSheet(({ close }) => <ChildEditor child={child} close={close} />, { title: child ? `Edit ${child.name || 'child'}` : 'Add a child' });
}

// Small avatar pill shown in each screen header – tap to switch child.
/**
 * Flick up or down on a child's name or avatar to jump to the next or previous child.
 * Returns props to spread on the button; a flick swallows the click so the switcher doesn't open.
 */
export function useChildSwipe() {
  const start = useRef(null);
  const swiped = useRef(false);
  const many = useStore((s) => childList(s).length > 1);
  if (!many) return {};
  return {
    'data-swipe': '1',
    onPointerDown: (e) => { start.current = { x: e.clientX, y: e.clientY, t: Date.now() }; swiped.current = false; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } },
    onPointerUp: (e) => {
      const st = start.current; start.current = null;
      if (!st) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (Math.abs(dy) < 28 || Math.abs(dy) < Math.abs(dx) * 1.3 || Date.now() - st.t > 700) return;
      swiped.current = true;
      flickChild(dy < 0 ? 1 : -1);
    },
    onPointerCancel: () => { start.current = null; },
    onClickCapture: (e) => { if (swiped.current) { e.stopPropagation(); e.preventDefault(); swiped.current = false; } },
  };
}

export function flickChild(dir) {
  const s = getState();
  const kids = childList(s);
  if (kids.length < 2) return;
  const i = kids.findIndex((k) => k.id === s.baby.id);
  const k = kids[(i + dir + kids.length) % kids.length];
  switchChild(k.id);
  haptic('medium');
  document.documentElement.dataset.flick = dir > 0 ? 'up' : 'down';
  setTimeout(() => { delete document.documentElement.dataset.flick; }, 450);
  toast(`${k.emoji || '👶'} ${k.name || 'Baby'}`);
}

export function ChildChip() {
  const s = useStore();
  const kids = childList(s);
  const swipe = useChildSwipe();
  if (kids.length < 2) return null;
  return (
    <button type="button" class="child-chip glass" onClick={openChildren} aria-label="Switch child" {...swipe}>
      <Avatar child={s.baby} size={28} />
      <span>{s.baby.name || 'Baby'}</span>
      <Icon name="chevron" size={14} />
    </button>
  );
}

function ChildSwitcher({ close }) {
  const s = useStore();
  const kids = childList(s);
  return (
    <div class="form">
      {kids.length > 1 && <p class="muted small center">Tip: flick up or down on their name to switch without opening this.</p>}
      <div class="child-list">
        {kids.map((k, i) => (
          <div key={k.id} class={`child-row glass pop-in ${k.id === s.baby.id ? 'on' : ''}`} style={{ '--d': `${i * 50}ms`, '--c': k.color }}>
            <button type="button" class="child-main" onClick={() => { if (k.id !== s.baby.id) { switchChild(k.id); haptic('medium'); toast(`Now tracking ${k.name || 'baby'} ${k.emoji || ''}`); } close(); }}>
              <Avatar child={k} size={48} ring={k.id === s.baby.id} />
              <span class="row-main">
                <span class="row-title">{k.name || 'Unnamed'}{k.id === s.baby.id && <span class="tag">active</span>}</span>
                <span class="row-sub">{k.birth ? `${fmtAge(k.birth)} old` : 'No birthday set'}</span>
              </span>
            </button>
            <button type="button" class="icon-btn" onClick={() => openChildEditor(k)} aria-label="Edit"><Icon name="edit" size={18} /></button>
          </div>
        ))}
      </div>
      <Btn kind="secondary" class="full" onClick={kids.length >= 1 ? proGate('More than one child', () => openChildEditor(null)) : () => openChildEditor(null)}><Icon name="plus" size={18} /> Add a child{kids.length >= 1 && !isPro() && <> <ProPill /></>}</Btn>
      <p class="muted small center">Each child has their own feeds, sleep, nappies, health and milestones. Medicines are shared – but double-dose checks are per child.</p>
    </div>
  );
}

function ChildEditor({ child, close }) {
  const kids = childList();
  const [c, setC] = useState(() => child || { name: '', birth: '', emoji: CHILD_EMOJI[kids.length % CHILD_EMOJI.length], color: CHILD_COLORS[kids.length % CHILD_COLORS.length] });
  const set = (p) => setC((x) => ({ ...x, ...p }));
  const save = () => {
    if (!c.name.trim()) { toast('Add a name', 'warn'); return; }
    haptic('success');
    if (child) { updateChild(child.id, c); close(); return; }
    addChild(c);
    toast(`Welcome ${c.name} ${c.emoji} 🎉`);
    closeAllSheets();
  };
  return (
    <div class="form">
      <div class="center"><span class="bounce-in" style={{ display: 'inline-block' }} key={c.emoji + c.color}><Avatar child={c} size={84} ring /></span></div>
      <Field label="Name"><input class="input" value={c.name} onInput={(e) => set({ name: e.currentTarget.value })} placeholder="e.g. Leo" /></Field>
      <Field label="Birthday" hint="Used for age-based sleep guides and fever advice">
        <input class="input" type="date" max={todayIso()} value={c.birth} onInput={(e) => set({ birth: e.currentTarget.value })} />
      </Field>
      <Field label="Growth charts" hint="Boys and girls have different WHO growth curves.">
        <Segmented options={[{ value: 'girl', label: 'Girl' }, { value: 'boy', label: 'Boy' }, { value: '', label: 'Not set' }]} value={c.sex || ''} onChange={(v) => set({ sex: v })} />
      </Field>
      <Field label="Avatar">
        <div class="avatar-groups">
          {AVATAR_GROUPS.map((g) => (
            <div key={g.label} class="avatar-group">
              <small class="muted">{g.label}</small>
              <div class="emoji-grid">{g.items.map((e) => <button type="button" key={e} class={`emoji-opt ${c.emoji === e ? 'on' : ''}`} onClick={() => { haptic('light'); set({ emoji: e }); }}>{e}</button>)}</div>
            </div>
          ))}
        </div>
      </Field>
      <Field label="Colour"><div class="swatches">{CHILD_COLORS.map((col) => <button type="button" key={col} class={`swatch ${c.color === col ? 'on' : ''}`} style={{ '--sw': col }} onClick={() => set({ color: col })}><span /></button>)}</div></Field>
      <div class="row gap sticky-actions">
        {child && kids.length > 1 && <Btn kind="ghost" onClick={() => confirmDelete(`Delete ${child.name || 'this child'} and ALL their logs? This cannot be undone.`, () => { removeChild(child.id); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>{child ? 'Save' : 'Add child'}</Btn>
      </div>
    </div>
  );
}
