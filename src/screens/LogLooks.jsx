// Customise → Log colours & icons: each kind of log has its own colour (the edge on history rows) and icon.
import { useStore, updateSettings, setState } from '../lib/store.js';
import { LOOKS } from '../lib/emojiTint.js';
import { MED_HUES } from '../ui/medicon.jsx';
import { Field, Btn, Card, SectionTitle, openSheet } from '../ui/kit.jsx';
import { haptic } from '../lib/native.js';

const ICONS = {
  breast: ['🤱', '🍼', '💗', '🫶'], bottle: ['🍼', '🥛', '🧴', '🫙'], pump: ['💧', '🫙', '🥛', '⚙️'], solids: ['🥣', '🥄', '🥕', '🍌'],
  night: ['🌙', '🌜', '⭐', '🛏️'], nap: ['💤', '😴', '☁️', '🛌'],
  wet: ['💧', '💦', '🌊', '🩲'], dirty: ['💩', '🟤', '🧷', '🩲'], mixed: ['💩', '🌀', '🧻', '🩲'], dry: ['✨', '🌵', '☀️', '✅'],
  sick: ['🤮', '🤢', '🥴', '🧺'], temp: ['🌡️', '🤒', '🔥', '🩹'], appt: ['🩺', '🏥', '📅', '👩‍⚕️'], growth: ['📏', '⚖️', '🌱', '📈'],
  tv: ['📺', '📱', '🎬', '💻'], play: ['🧸', '🪀', '🧩', '🎈'], books: ['📚', '📖', '🐛', '🔖'], bath: ['🛁', '🫧', '🦆', '🧼'],
};

function LookRow({ l }) {
  const own = useStore((s) => s.settings.logLooks?.[l.k]) || {};
  const c = own.color || l.color;
  return (
    <button type="button" class="list-row tinted lk-row" style={{ '--mc': c }} onClick={() => openSheet(({ close }) => <LookEditor l={l} close={close} />, { title: l.label })}>
      <span class="row-ico">{own.icon || l.icon}</span>
      <span class="grow"><b>{l.label}</b>{(own.color || own.icon) && <small class="muted"> · changed</small>}</span>
      <span class="lk-dot" />
    </button>
  );
}

function LookEditor({ l, close }) {
  const own = useStore((s) => s.settings.logLooks?.[l.k]) || {};
  const color = own.color || l.color;
  const icon = own.icon || l.icon;
  const set = (patch) => {
    haptic('light');
    setState((s) => {
      const st = s.settings;
      const next = { ...(st.logLooks?.[l.k] || {}), ...patch };
      Object.keys(next).forEach((k) => { if (!next[k] || next[k] === l[k]) delete next[k]; });
      return { settings: { ...st, logLooks: { ...(st.logLooks || {}), [l.k]: next } } };
    });
  };
  const hues = [l.color, ...MED_HUES.map((h) => h.c).filter((c) => c !== l.color)];
  return (
    <div class="form">
      <div class="list-row tinted" style={{ '--mc': color }}><span class="row-ico">{icon}</span><span class="grow"><b>{l.label}</b><small class="muted"> · how it looks in your history</small></span></div>
      <Field label="Colour" hint="The edge and glow on its history rows. Pick something that stands apart from the others.">
        <div class="swatches med-hues">
          {hues.map((c) => <button type="button" key={c} class={`swatch ${color.toLowerCase() === c.toLowerCase() ? 'on' : ''}`} style={{ '--sw': c }} onClick={() => set({ color: c })} aria-label="Colour"><span /></button>)}
          <label class={`swatch custom ${hues.some((c) => c.toLowerCase() === color.toLowerCase()) ? '' : 'on'}`} style={{ '--sw': color }} aria-label="Any colour"><span>🎨</span><input type="color" value={color} onInput={(e) => set({ color: e.currentTarget.value })} /></label>
        </div>
      </Field>
      <Field label="Icon" hint="Or type any emoji.">
        <div class="ml-grid emoji">
          {(ICONS[l.k] || [l.icon]).map((e) => <button type="button" key={e} class={`ml-opt ${icon === e ? 'on' : ''}`} onClick={() => set({ icon: e })}>{e}</button>)}
          <input class="input lk-own" maxLength={8} placeholder="✏️" value={(ICONS[l.k] || []).includes(icon) ? '' : icon} onInput={(e) => { const v = [...e.currentTarget.value.trim()].slice(0, 4).join(''); set({ icon: v || l.icon }); }} />
        </div>
      </Field>
      <div class="lk-btns">
        <Btn kind="secondary" onClick={() => set({ color: l.color, icon: l.icon })}>Reset</Btn>
        <Btn onClick={close}>Done</Btn>
      </div>
    </div>
  );
}

export function LogLooks() {
  const groups = [...new Set(LOOKS.map((l) => l.group))];
  const any = useStore((s) => Object.values(s.settings.logLooks || {}).some((v) => v && Object.keys(v).length));
  return (
    <div class="form">
      <p class="muted">Each kind of log has its own colour and icon, so you can tell your history apart at a glance.</p>
      {groups.map((g) => (
        <div key={g}>
          <SectionTitle>{g}</SectionTitle>
          <Card class="lk-list">{LOOKS.filter((l) => l.group === g).map((l) => <LookRow key={l.k} l={l} />)}</Card>
        </div>
      ))}
      {any && <Btn kind="secondary" class="full" onClick={() => { haptic('light'); updateSettings({ logLooks: {} }); }}>Reset all to EveryCoo's colours</Btn>}
    </div>
  );
}
