import { openSymptomHelper } from './SymptomHelper.jsx';
import { anyFeature, featureOn, setFeature, FEATURES } from './Activities.jsx';
import { openChangelog } from './Changelog.jsx';
import { openFamily } from './Family.jsx';
import { VERSION } from '../lib/changelog.js';
import { useStore, updateSettings, childList, getState, switchChild } from '../lib/store.js';
import { haptic } from '../lib/native.js';
import { Card, Btn, SectionTitle, openSheet, toast } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { ChildChip, openChildren, Avatar } from './Children.jsx';
import { fmtAge } from '../lib/format.js';
import { updatesSupported } from '../lib/updater.js';
import { checkNow } from '../ui/UpdatePrompt.jsx';
import { ProPill, proGate, openPro } from '../ui/pro.jsx';
import { isPro, PRO_PRICE } from '../lib/pro.js';
import { openSettings, openCustomise, openTrackers } from './Settings.jsx';
import { openExport } from './Export.jsx';
import { openInvite } from './Invite.jsx';
import { GrowthPanel } from './Growth.jsx';
import { AllergyPanel } from './Allergy.jsx';

// Pages that can sit in the bottom bar. Today is always first and More always last.
export const PAGES = [
  { id: 'feed', label: 'Feed', icon: 'feed', emoji: '🍼', desc: 'Feeds, solids, pumping & feeding guide' },
  { id: 'sleep', label: 'Sleep', icon: 'sleep', emoji: '💤', desc: 'Naps, nights & sleep sweet spots' },
  { id: 'nappy', label: 'Nappy', icon: 'nappy', emoji: '🧷', desc: 'Wet & dirty nappies, colours' },
  { id: 'health', label: 'Health', icon: 'health', emoji: '💊', desc: 'Medicines, sickness & illness' },
  // Groups: one tile in More, with the pages below as tabs inside. Any page can still go in the bottom bar on its own.
  { id: 'growing', label: 'Growing', icon: 'star', emoji: '🌱', desc: 'Moments, growth and progress, one tab each', isGroup: true },
  { id: 'activities', label: 'Everyday', icon: 'sun', emoji: '🌈', desc: 'Play, books, screen time & baths together, one tab each', isGroup: true },
  { id: 'family', label: 'Family life', icon: 'gift', emoji: '🏡', desc: 'School or nursery and occasions, one tab each', isGroup: true },
  { id: 'allergy', label: 'Allergy', icon: 'shield', emoji: '🛡️', desc: 'Allergies & the milk ladder', group: 'health' },
  { id: 'milestones', label: 'Moments', icon: 'star', emoji: '⭐', desc: 'Milestones, first words & firsts', group: 'growing' },
  { id: 'growth', label: 'Growth', icon: 'ruler', emoji: '📏', desc: 'Weight, height & centiles', group: 'growing' },
  { id: 'progress', label: 'Progress', icon: 'chart', emoji: '📈', desc: 'Every chart in one place: how far they\'ve come', group: 'growing' },
  { id: 'play', label: 'Play', icon: 'blocks', emoji: '🧸', desc: 'Play & tummy time, with ideas', feature: 'play', group: 'activities', when: (s) => featureOn(s, 'play') },
  { id: 'books', label: 'Books', icon: 'book', emoji: '📚', desc: 'Their library and every story read', feature: 'books', group: 'activities', when: (s) => featureOn(s, 'books') },
  { id: 'stories', label: 'Stories', icon: 'book', emoji: '🕊️', desc: 'Picture books starring Coo the dove', when: (s) => !featureOn(s, 'books') },
  { id: 'tv', label: 'Screens', icon: 'play', emoji: '📺', desc: 'Screen time, with gentle nudges', feature: 'tv', group: 'activities', when: (s) => featureOn(s, 'tv') },
  { id: 'baths', label: 'Baths', icon: 'drop', emoji: '🛁', desc: 'Bath times, what went in and how they liked it', feature: 'baths', group: 'activities', when: (s) => featureOn(s, 'baths') },
  { id: 'school', label: 'School', icon: 'school', emoji: '🎒', desc: 'Days & times, holidays, days off and the bag checklist', feature: 'school', group: 'family', when: (s) => featureOn(s, 'school') },
  { id: 'occasions', label: 'Occasions', icon: 'gift', emoji: '🎁', desc: 'Birthdays, Christmas, Easter & presents', feature: 'occasions', group: 'family', when: (s) => featureOn(s, 'occasions') },
];
const shown = (s, p) => (!p.when || p.when(s)) && !(s.settings.hiddenPages || []).includes(p.id);
/** The pages inside a group that are switched on and not hidden. */
export const groupMembers = (s, g) => PAGES.filter((p) => p.group === g && shown(s, p));
/** Pages that are switched on. A group shows when anything in it does. */
export const visiblePages = (s) => PAGES.filter((p) => (p.isGroup ? groupMembers(s, p.id).length > 0 && !(s.settings.hiddenPages || []).includes(p.id) : shown(s, p)));
export const MAX_DOCK = 4;
export const DOCK_DEFAULT = ['feed', 'sleep', 'health'];

export function dockIds(s) {
  // each child can have their own bottom bar; children without one use the shared one
  const d = ((isPro(s) && (s.settings.docks?.[s.baby.id] || s.settings.dock)) || DOCK_DEFAULT).filter((id) => visiblePages(s).some((p) => p.id === id));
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

      <CategoryGrid go={go} />

      <h3 class="more-head">Help & sharing</h3>
      <Card class="more-list">
        <Row ico="🩺" title="Symptom helper" sub="Not sure what's wrong? Step-by-step, with NHS links" onClick={openSymptomHelper} />
        <Row ico="💞" title="Family sharing" sub="Live through your Google Drive, or swap by file" onClick={openFamily} />
        <Row ico="📤" title="Export, share & import" sub="PDFs for GP & nursery, spreadsheets, imports" onClick={openExport} />
        <Row ico="💛" title="Invite friends" sub="Share EveryCoo – unlock exclusive glows and free Pro" onClick={openInvite} />
      </Card>

      <h3 class="more-head">App</h3>
      <Card class="more-list">
        <Row ico="🎨" title="Customise" sub="Colours, glow, bottom bar, widgets and how the app feels" pro={!pro} onClick={openCustomise} />
        <Row ico="⚙️" title="Settings" sub="Reminders, units, your children and your data" onClick={openSettings} />
        {!pro && <Row ico="⭐" title="EveryCoo Pro" sub={`Pay once, ${PRO_PRICE}. All future Pro updates included`} onClick={() => openPro()} />}
      </Card>

      <div class="more-foot-links">
        <button type="button" class="foot-pill" onClick={openChangelog}>✨ What's new</button>
        {updatesSupported() && <button type="button" class="foot-pill" onClick={() => { toast('Checking…'); checkNow(true); }}>⬇️ Check for updates</button>}
      </div>
      <p class="muted small center more-foot">EveryCoo {VERSION}</p>
    </div>
  );
}

/** More: every category that isn't already in the bottom bar, as tiles – then a card to customise them. */
function CategoryGrid({ go }) {
  const s = useStore();
  const pro = isPro(s);
  const dock = dockIds(s);
  const tiles = visiblePages(s).filter((p) => !dock.includes(p.id) && !p.group);
  return (
    <>
      <h3 class="more-head">Categories</h3>
      {tiles.length > 0 && (
        <div class="cat-grid">
          {tiles.map((p, i) => (
            <button type="button" key={p.id} class="cat-tile glass pop-in" style={{ '--d': `${i * 25}ms` }} onClick={() => { haptic('light'); go(p.id); }}>
              <span class="cat-emoji">{p.emoji}</span>
              <span class="cat-label">{p.label}</span>
              {p.isGroup && <span class="cat-sub">{groupMembers(s, p.id).map((m) => m.label).join(' · ')}</span>}
              {p.id === 'progress' && !pro && <span class="cat-pro"><ProPill /></span>}
            </button>
          ))}
        </div>
      )}
      <button type="button" class="settings-hero glass cat-custom" onClick={() => { haptic('light'); openCategories(); }}>
        <span class="sh-top"><span class="sh-ico">🧩</span><span class="sh-text"><b>Customise categories</b><small>Add school, baths, books and more · hide the ones you don't use · their settings</small></span><Icon name="chevron" size={20} /></span>
      </button>
    </>
  );
}

export function openCategories() {
  openSheet(() => <CategoryEditor />, { title: 'Categories' });
}

function CategoryEditor() {
  const s = useStore();
  const pro = isPro(s);
  const hidden = s.settings.hiddenPages || [];
  const dock = dockIds(s);
  const toggleHide = (id) => { haptic('light'); updateSettings({ hiddenPages: hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id] }); };
  const turnOn = (f) => { if (!pro) { openPro('Extra categories'); return; } haptic('success'); setFeature(f, true); updateSettings({ hiddenPages: hidden.filter((x) => x !== f && x !== FEATURE_PAGE[f]) }); };
  const turnOff = (f) => { haptic('light'); setFeature(f, false); };
  const core = PAGES.filter((p) => !p.feature && !p.isGroup);
  const inGroup = (p) => p.group && PAGES.find((g) => g.id === p.group)?.label;
  const extras = FEATURES.map((f) => ({ f, p: PAGES.find((x) => x.feature === f.id) })).filter((x) => x.p);
  const row = (p, right) => (
    <div key={p.id} class={`cat-row ${hidden.includes(p.id) ? 'off' : ''}`}>
      <span class="row-ico">{p.emoji}</span>
      <span class="row-main"><span class="row-title">{p.label}{inGroup(p) && <span class="tag soft">in {inGroup(p)}</span>}{dock.includes(p.id) && <span class="tag">in bar</span>}</span><span class="row-sub">{p.desc}</span></span>
      {right}
    </div>
  );
  const eye = (p) => <button type="button" class={`mini-btn eye ${hidden.includes(p.id) ? '' : 'on'}`} onClick={() => toggleHide(p.id)} aria-label={hidden.includes(p.id) ? `Show ${p.label}` : `Hide ${p.label}`}>{hidden.includes(p.id) ? '🙈' : '👁️'}</button>;
  return (
    <div class="form">
      <p class="muted small">Hidden categories disappear from More and the bottom bar. Nothing is deleted – show them again any time.</p>
      <SectionTitle>Everyday care</SectionTitle>
      {core.map((p) => row(p, eye(p)))}
      <SectionTitle>Groups</SectionTitle>
      {PAGES.filter((p) => p.isGroup).map((p) => row(p, eye(p)))}
      <SectionTitle>Extras</SectionTitle>
      {extras.map(({ f, p }) => {
        const on = !!s.settings.features?.[f.id] && pro;
        return row(p, on
          ? <span class="row-flex">{eye(p)}<button type="button" class="mini-btn" onClick={() => turnOff(f.id)} aria-label={`Turn ${p.label} off`}>✕</button></span>
          : <button type="button" class="foot-pill" onClick={() => turnOn(f.id)}>{pro ? '＋ Add' : <>＋ <ProPill /></>}</button>);
      })}
      <p class="muted small">Moments, Growth and Progress live in <b>Growing</b>; Play, Books, Screens and Baths in <b>Everyday</b>; School and Occasions in <b>Family life</b>; Allergies in <b>Health</b>. Want one a tap away? Put it in the bottom bar on its own.</p>
      <div class="grid2">
        <Btn kind="secondary" onClick={() => openTrackers()}>⚙️ Category settings</Btn>
        <Btn kind="secondary" onClick={() => (pro ? openDockEditor() : openPro('Customising the bottom bar'))}>🧭 Bottom bar</Btn>
      </div>
    </div>
  );
}
const FEATURE_PAGE = { play: 'play', books: 'books', tv: 'tv', baths: 'baths', school: 'school', occasions: 'occasions' };

export function openDockEditor() {
  openSheet(() => <DockEditor />, { title: 'Bottom bar' });
}

function DockEditor() {
  const s = useStore();
  const dock = dockIds(s);
  const kids = childList(s);
  const set = (d) => { updateSettings(kids.length > 1 ? { docks: { ...(getState().settings.docks || {}), [s.baby.id]: d } } : { dock: d }); haptic('light'); };
  const toggle = (id) => {
    if (dock.includes(id)) set(dock.filter((x) => x !== id));
    else if (dock.length >= MAX_DOCK) toast(`Up to ${MAX_DOCK} – remove one first`, 'warn');
    else set([...dock, id]);
  };
  const move = (id, d) => { const i = dock.indexOf(id), j = i + d; if (j < 0 || j >= dock.length) return; const n = dock.slice(); [n[i], n[j]] = [n[j], n[i]]; set(n); };
  return (
    <div class="form">
      {kids.length > 1 && (
        <div class="chips">
          {kids.map((k) => <button type="button" key={k.id} class={`chip ${k.id === s.baby.id ? 'on' : ''}`} onClick={() => k.id !== s.baby.id && switchChild(k.id)}>{k.emoji || '👶'} {k.name || 'Baby'}</button>)}
        </div>
      )}
      <p class="muted small">{kids.length > 1 ? `This bar is ${s.baby.name || 'this child'}'s. Pick another child above to set theirs. ` : ''}Today and More are always there. Everything else lives in More, so nothing is ever lost.</p>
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
