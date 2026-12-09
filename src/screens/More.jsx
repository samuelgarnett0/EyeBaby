import { openSymptomHelper } from './SymptomHelper.jsx';
import { anyFeature, featureOn } from './Activities.jsx';
import { openChangelog } from './Changelog.jsx';
import { openFamily } from './Family.jsx';
import { VERSION } from '../lib/changelog.js';
import { useStore, updateSettings, childList } from '../lib/store.js';
import { haptic } from '../lib/native.js';
import { Card, Btn, SectionTitle, openSheet, toast } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { ChildChip, openChildren } from './Children.jsx';
import { openSettings } from './Settings.jsx';
import { openExport } from './Export.jsx';
import { GrowthPanel } from './Growth.jsx';
import { AllergyPanel } from './Allergy.jsx';

// Pages that can sit in the bottom bar. Today is always first and More always last.
export const PAGES = [
  { id: 'feed', label: 'Feed', icon: 'feed', emoji: '🍼', desc: 'Feeds, solids, pumping & feeding guide' },
  { id: 'sleep', label: 'Sleep', icon: 'sleep', emoji: '💤', desc: 'Naps, nights & sleep sweet spots' },
  { id: 'nappy', label: 'Nappy', icon: 'nappy', emoji: '🧷', desc: 'Wet & dirty nappies, colours' },
  { id: 'health', label: 'Health', icon: 'health', emoji: '💊', desc: 'Medicines, sickness & illness' },
  { id: 'allergy', label: 'Allergy', icon: 'shield', emoji: '🛡️', desc: 'Allergies & the milk ladder' },
  { id: 'growth', label: 'Growth', icon: 'ruler', emoji: '📏', desc: 'Weight, height & centiles' },
  { id: 'milestones', label: 'Moments', icon: 'star', emoji: '⭐', desc: 'Milestones, first words & firsts' },
  { id: 'activities', label: 'Activities', icon: 'blocks', emoji: '🧸', desc: 'Play, books, screen time & baths', when: (s) => anyFeature(s) },
  { id: 'occasions', label: 'Occasions', icon: 'gift', emoji: '🎁', desc: 'Birthdays, Christmas, Easter & presents', when: (s) => featureOn(s, 'occasions') },
];
/** Pages that are switched on (Activities only shows when a tracker is enabled). */
export const visiblePages = (s) => PAGES.filter((p) => !p.when || p.when(s));
export const MAX_DOCK = 4;
export const DOCK_DEFAULT = ['feed', 'sleep', 'health'];

export function dockIds(s) {
  const d = (s.settings.dock || DOCK_DEFAULT).filter((id) => visiblePages(s).some((p) => p.id === id));
  return d.slice(0, MAX_DOCK);
}

function Page({ title, children }) {
  return (
    <div class="screen">
      <header class="screen-head"><h1>{title}</h1><ChildChip /></header>
      {children}
    </div>
  );
}
export const GrowthScreen = () => <Page title="Growth"><GrowthPanel /></Page>;
export const AllergyScreen = () => <Page title="Allergies"><AllergyPanel /></Page>;

export function MoreScreen({ go }) {
  const s = useStore();
  const dock = dockIds(s);
  const rest = visiblePages(s).filter((p) => !dock.includes(p.id));
  const inDock = visiblePages(s).filter((p) => dock.includes(p.id));
  return (
    <div class="screen">
      <header class="screen-head"><h1>More</h1><ChildChip /></header>
      <div class="more-grid">
        {[...rest, ...inDock].map((p, i) => (
          <button type="button" key={p.id} class="more-tile glass pop-in" style={{ '--d': `${i * 40}ms` }} onClick={() => { haptic('light'); go(p.id); }}>
            <span class="more-emoji">{p.emoji}</span>
            <b>{p.label}</b>
            <small>{p.desc}</small>
            {dock.includes(p.id) && <i class="more-pin">in bar</i>}
          </button>
        ))}
      </div>
      <Card>
        <button type="button" class="list-row" onClick={openChildren}><span class="row-ico">👨‍👩‍👧</span><span class="row-main"><span class="row-title">Children</span><span class="row-sub">{childList(s).length} · add, switch or edit</span></span><Icon name="chevron" size={18} /></button>
        <button type="button" class="list-row" onClick={openSymptomHelper}><span class="row-ico">🩺</span><span class="row-main"><span class="row-title">Symptom helper</span><span class="row-sub">Not sure what's wrong? Step-by-step, with NHS links</span></span><Icon name="chevron" size={18} /></button>
        <button type="button" class="list-row" onClick={openFamily}><span class="row-ico">💞</span><span class="row-main"><span class="row-title">Family sharing</span><span class="row-sub">Link your partner's phone – same logs, live</span></span><Icon name="chevron" size={18} /></button>
        <button type="button" class="list-row" onClick={openExport}><span class="row-ico">📤</span><span class="row-main"><span class="row-title">Export, share & import</span><span class="row-sub">PDFs for GP & nursery, backup, Huckleberry</span></span><Icon name="chevron" size={18} /></button>
        <button type="button" class="list-row" onClick={openDockEditor}><span class="row-ico">🧭</span><span class="row-main"><span class="row-title">Customise the bottom bar</span><span class="row-sub">Pick up to {MAX_DOCK} pages to keep one tap away</span></span><Icon name="chevron" size={18} /></button>
        <button type="button" class="list-row" onClick={openSettings}><span class="row-ico">⚙️</span><span class="row-main"><span class="row-title">Settings</span><span class="row-sub">Look & feel, units, reminders, lists</span></span><Icon name="chevron" size={18} /></button>
        <button type="button" class="list-row" onClick={openChangelog}><span class="row-ico">✨</span><span class="row-main"><span class="row-title">What's new</span><span class="row-sub">everycoo {VERSION} · alpha changelog</span></span><Icon name="chevron" size={18} /></button>
      </Card>
    </div>
  );
}

export function openDockEditor() {
  openSheet(() => <DockEditor />, { title: 'Bottom bar' });
}

function DockEditor() {
  const s = useStore();
  const dock = dockIds(s);
  const set = (d) => { updateSettings({ dock: d }); haptic('light'); };
  const toggle = (id) => {
    if (dock.includes(id)) set(dock.filter((x) => x !== id));
    else if (dock.length >= MAX_DOCK) toast(`Up to ${MAX_DOCK} – remove one first`, 'warn');
    else set([...dock, id]);
  };
  const move = (id, d) => { const i = dock.indexOf(id), j = i + d; if (j < 0 || j >= dock.length) return; const n = dock.slice(); [n[i], n[j]] = [n[j], n[i]]; set(n); };
  return (
    <div class="form">
      <p class="muted small">Today and More are always there. Everything else lives in More, so nothing is ever lost.</p>
      <div class="dock-preview glass">
        <span><Icon name="today" size={20} /><small>Today</small></span>
        {dock.map((id) => { const p = PAGES.find((x) => x.id === id); return <span key={id} class="pop-in"><Icon name={p.icon} size={20} /><small>{p.label}</small></span>; })}
        <span><Icon name="more" size={20} /><small>More</small></span>
      </div>
      <SectionTitle>In the bar</SectionTitle>
      {dock.map((id, i) => {
        const p = PAGES.find((x) => x.id === id);
        return (
          <div class="dock-row" key={id}>
            <span class="row-ico">{p.emoji}</span><b class="grow">{p.label}</b>
            <button type="button" class="mini-btn" disabled={i === 0} onClick={() => move(id, -1)} aria-label="Move left">◀</button>
            <button type="button" class="mini-btn" disabled={i === dock.length - 1} onClick={() => move(id, 1)} aria-label="Move right">▶</button>
            <button type="button" class="mini-btn" onClick={() => toggle(id)} aria-label="Remove">✕</button>
          </div>
        );
      })}
      <SectionTitle>Available</SectionTitle>
      <div class="chips">
        {visiblePages(s).filter((p) => !dock.includes(p.id)).map((p) => <button type="button" key={p.id} class="chip" onClick={() => toggle(p.id)}>{p.emoji} {p.label} ＋</button>)}
      </div>
      <Btn kind="ghost" class="full" onClick={() => set(DOCK_DEFAULT.slice())}>Reset to default</Btn>
    </div>
  );
}
