import { openSymptomHelper } from './SymptomHelper.jsx';
import { anyFeature, featureOn } from './Activities.jsx';
import { openChangelog } from './Changelog.jsx';
import { openFamily } from './Family.jsx';
import { VERSION } from '../lib/changelog.js';
import { useStore, updateSettings, childList } from '../lib/store.js';
import { haptic } from '../lib/native.js';
import { Card, Btn, SectionTitle, openSheet, toast } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { ChildChip, openChildren, Avatar } from './Children.jsx';
import { fmtAge } from '../lib/format.js';
import { updatesSupported } from '../lib/updater.js';
import { checkNow } from '../ui/UpdatePrompt.jsx';
import { ProPill, proGate, openPro } from '../ui/pro.jsx';
import { isPro, PRO_PRICE } from '../lib/pro.js';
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
  { id: 'stories', label: 'Stories', icon: 'book', emoji: '📖', desc: 'Picture books with Coo the dove, picked for their age', extra: true },
  { id: 'occasions', label: 'Occasions', icon: 'gift', emoji: '🎁', desc: 'Birthdays, Christmas, Easter & presents', when: (s) => featureOn(s, 'occasions') },
];
/** Pages that are switched on (Activities only shows when a tracker is enabled). */
export const visiblePages = (s) => PAGES.filter((p) => !p.when || p.when(s));
export const MAX_DOCK = 4;
export const DOCK_DEFAULT = ['feed', 'sleep', 'health'];

export function dockIds(s) {
  const d = ((isPro(s) && s.settings.dock) || DOCK_DEFAULT).filter((id) => visiblePages(s).some((p) => p.id === id));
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

/** One settings-style row: icon, title, subtitle, optional tag, chevron. */
export function Row({ ico, title, sub, tag, pro, onClick }) {
  return (
    <button type="button" class="list-row" onClick={() => { haptic('light'); onClick(); }}>
      <span class="row-ico">{ico}</span>
      <span class="row-main"><span class="row-title">{title}</span>{sub && <span class="row-sub">{sub}</span>}</span>
      {tag && <span class="tag">{tag}</span>}
      {pro && <ProPill />}
      <Icon name="chevron" size={18} />
    </button>
  );
}

export function MoreScreen({ go }) {
  const s = useStore();
  const baby = s.baby;
  const dock = dockIds(s);
  const kids = childList(s);
  const pro = isPro(s);
  return (
    <div class="screen more-screen">
      <header class="screen-head"><h1>More</h1></header>
      <Card class="more-profile">
        <button type="button" class="list-row" onClick={() => { haptic('light'); openChildren(); }}>
          <Avatar child={baby} size={52} ring />
          <span class="row-main">
            <span class="row-title big">{baby.name || 'Little one'}</span>
            <span class="row-sub">{baby.birth ? `${fmtAge(baby.birth)} · ` : ''}{kids.length > 1 ? `${kids.length} children · switch or edit` : 'Edit, or add another child'}</span>
          </span>
          <Icon name="chevron" size={18} />
        </button>
      </Card>

      <h3 class="more-head">Trackers</h3>
      <Card class="more-list">
        {visiblePages(s).filter((p) => !p.extra).map((p) => <Row key={p.id} ico={p.emoji} title={p.label} sub={p.desc} tag={dock.includes(p.id) ? 'in bar' : null} onClick={() => go(p.id)} />)}
        <Row ico="🧭" title="Customise the bottom bar" sub={`Pick up to ${MAX_DOCK} pages to keep one tap away`} pro={!pro} onClick={proGate('Customising the bottom bar', openDockEditor)} />
      </Card>

      <h3 class="more-head">For little ones</h3>
      <Card class="more-list">
        {visiblePages(s).filter((p) => p.extra).map((p) => <Row key={p.id} ico={p.emoji} title={`${p.label} with EveryCoo`} sub={p.desc} tag={dock.includes(p.id) ? 'in bar' : null} onClick={() => go(p.id)} />)}
      </Card>

      <h3 class="more-head">Help & sharing</h3>
      <Card class="more-list">
        <Row ico="🩺" title="Symptom helper" sub="Not sure what's wrong? Step-by-step, with NHS links" onClick={openSymptomHelper} />
        <Row ico="💞" title="Family sharing" sub="Swap updates by file, or link phones live" onClick={openFamily} />
        <Row ico="📤" title="Export, share & import" sub="PDFs for GP & nursery, backup, Huckleberry" onClick={openExport} />
      </Card>

      <h3 class="more-head">App</h3>
      <Card class="more-list">
        <Row ico="⚙️" title="Settings" sub="Look & feel, units, reminders, trackers" onClick={openSettings} />
        {!pro && <Row ico="⭐" title="EveryCoo Pro" sub={`Pay once, ${PRO_PRICE}. All future Pro updates included`} onClick={() => openPro()} />}
        <Row ico="✨" title="What's new" sub="Changelog for this alpha" onClick={openChangelog} />
        {updatesSupported() && <Row ico="⬇️" title="Check for updates" sub={`You're on ${VERSION}`} onClick={() => { toast('Checking…'); checkNow(true); }} />}
      </Card>
      <p class="muted small center more-foot">EveryCoo {VERSION}</p>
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
