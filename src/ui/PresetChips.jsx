// Quick-pick amounts you can change right where you use them: tap ✏️ to remove or add sizes,
// or save the amount you've just set with "＋ Save as preset". Amounts are stored in ml.
import { useState } from 'preact/hooks';
import { toDisplayVol, fromDisplayVol, volUnit } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { toast } from './kit.jsx';

export function PresetChips({ list, value, onPick, onSave, usual, extra = [], unit = false }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const u = volUnit();
  const lbl = (a) => `${toDisplayVol(a)}${unit ? ` ${u}` : ''}`;
  const save = (next) => { onSave([...new Set(next.filter((x) => x > 0))].sort((a, b) => a - b)); haptic('light'); };
  const v = Math.round(value || 0);
  const custom = v > 0 && !list.includes(v) && !extra.some((e) => e.value === value);
  if (editing) {
    const add = () => {
      const ml = Math.round(fromDisplayVol(Number(draft)));
      if (!ml) { toast('Type an amount first', 'warn'); return; }
      save([...list, ml]); setDraft('');
    };
    return (
      <div class="preset-edit pop-in">
        <div class="chips">
          {list.map((a) => (
            <button type="button" key={a} class="chip preset-del" onClick={() => (list.length > 1 ? save(list.filter((x) => x !== a)) : toast('Keep at least one', 'warn'))} aria-label={`Remove ${lbl(a)}`}>
              {lbl(a)} <span class="x">✕</span>
            </button>
          ))}
        </div>
        <div class="row gap">
          <input class="input" type="number" inputMode="decimal" placeholder={`Add an amount (${u})`} value={draft}
            onInput={(e) => setDraft(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <button type="button" class="mini-btn" onClick={add}>＋ Add</button>
          <button type="button" class="mini-btn on" onClick={() => setEditing(false)}>Done</button>
        </div>
        <div class="muted small">Tap an amount to remove it.</div>
      </div>
    );
  }
  return (
    <div class="chips preset-chips">
      {list.map((a) => (
        <button type="button" key={a} class={`chip ${a === v ? 'on' : ''}`} onClick={() => { haptic('light'); onPick(a); }}>
          {lbl(a)}{usual === a && <span class="usual-star" title="Your usual">★</span>}
        </button>
      ))}
      {extra.map((e) => (
        <button type="button" key={String(e.value)} class={`chip ${e.value === value ? 'on' : ''}`} onClick={() => { haptic('light'); onPick(e.value); }}>{e.label}</button>
      ))}
      {custom && <button type="button" class="chip preset-save pop-in" onClick={() => { save([...list, v]); toast(`${lbl(v)} added to your amounts`); }}>＋ Save {lbl(v)}</button>}
      <button type="button" class="chip preset-pen" onClick={() => { haptic('light'); setEditing(true); }} aria-label="Edit amounts">✏️ Edit</button>
    </div>
  );
}
