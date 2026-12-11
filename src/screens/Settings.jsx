import { useState } from 'preact/hooks';
import {
  useStore, setState, updateSettings, childList, updateCustom, resetAll, loadDemoData, uid, quickDefaultFor, updateChild,
} from '../lib/store.js';
import { GLOWS } from '../lib/themes.js';
import { haptic, isNative } from '../lib/native.js';
import { fmtAge, todayIso, toDisplayVol, fromDisplayVol } from '../lib/format.js';
import { isShared } from '../ui/who.jsx';
import { isStoreBuild } from '../lib/native.js';
import { Segmented, Field, Toggle, Btn, Card, SectionTitle, Stepper, openSheet, toast, confirmDelete, closeAllSheets } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { openMedEditor } from './Health.jsx';
import { restoreMed } from './Meds.jsx';
import { openChangelog } from './Changelog.jsx';
import { VERSION } from '../lib/changelog.js';
import { openChildren } from './Children.jsx';
import { openExport, BackupPanel } from './Export.jsx';

export const openBackup = () => openSheet(() => <BackupPanel />, { title: 'Backup & restore' });
import { openDockEditor, Row, dockIds } from './More.jsx';
import { navigate } from '../lib/nav.js';
import { ProRow, proGate, openPro, ProPill } from '../ui/pro.jsx';
import { Logo } from '../ui/Logo.jsx';
import { SUPPORT_EMAIL, feedbackLink, PRIVACY_URL } from '../lib/feedback.js';
import { isPro, useIsPro, PRO_PRICE } from '../lib/pro.js';
import { openAddFood } from './Solids.jsx';
import { FoodIcon } from '../ui/FoodIcon.jsx';
import { scheduleGrowthReminder } from './Growth.jsx';
import { FeaturePicker, FEATURES, featureOn, anyFeature } from './Activities.jsx';
import { WidgetSettings } from './WidgetSettings.jsx';
import { LogLooks } from './LogLooks.jsx';
import { checkNow } from '../ui/UpdatePrompt.jsx';
import { updatesSupported } from '../lib/updater.js';
import { METHODS, feedMethods, setFeedMethod } from '../lib/feedMethods.js';

const CARD_STYLES = [
  { value: 'raised', label: 'Raised' },
  { value: 'liquid', label: 'Liquid glass' },
  { value: 'frosted', label: 'Frosted glass' },
  { value: 'soft', label: 'Soft' },
  { value: 'solid', label: 'Solid' },
];

export function openSettings() {
  openSheet(({ close }) => <Settings close={close} />, { title: 'Settings' });
}

export function GlowPicker() {
  const s = useStore();
  const kids = childList(s);
  const [who, setWho] = useState('all');
  const child = who === 'all' ? null : kids.find((k) => k.id === who);
  const glow = child ? child.glow || null : s.settings.glow;
  const pick = (id) => {
    haptic('medium');
    if (child) { updateChild(child.id, { glow: id }); if (child.id !== s.baby.id) toast(`${child.name || 'Their'} glow shows when you switch to them`); }
    else updateSettings({ glow: id });
  };
  return (
    <>
      {kids.length > 1 && (
        <div class="glow-who">
          <div class="chips">
            <button type="button" class={`chip ${who === 'all' ? 'on' : ''}`} onClick={() => setWho('all')}>Everyone</button>
            {kids.map((k) => <button type="button" key={k.id} class={`chip ${who === k.id ? 'on' : ''}`} onClick={() => setWho(k.id)}>{k.emoji || '👶'} {k.name || 'Baby'}{k.glow ? ' ✦' : ''}</button>)}
          </div>
          <p class="muted small">{child ? `Pick a glow just for ${child.name || 'them'}. It changes as you switch between children.` : 'The glow for everyone, unless a child has their own (✦).'}</p>
        </div>
      )}
      <div class="glow-grid">
        {child && (
          <button type="button" class={`glow-opt pop-in ${!glow ? 'on' : ''}`} onClick={() => { haptic('light'); updateChild(child.id, { glow: null }); }}>
            <span class="glow-prev same">=</span>
            <span>Same as everyone</span>
          </button>
        )}
        {Object.entries(GLOWS).map(([id, g], i) => {
          const locked = g.reward && isStoreBuild && !(s.settings.rewards || {})[id];
          return (
          <button type="button" key={id} class={`glow-opt pop-in ${glow === id ? 'on' : ''} ${locked ? 'locked' : ''}`} style={{ '--d': `${i * 30}ms` }} onClick={() => (locked ? import('./Invite.jsx').then((m) => m.openInvite()) : pick(id))}>
            <span class="glow-prev" style={{ background: `radial-gradient(circle at 30% 30%, ${g.blobs[0]}, transparent 60%), radial-gradient(circle at 75% 40%, ${g.blobs[1]}, transparent 55%), radial-gradient(circle at 45% 85%, ${g.blobs[2]}, transparent 60%), #0d0a1a` }} />
            <span>{locked ? '🔒 ' : g.reward ? '💛 ' : ''}{g.name}</span>
          </button>
          );
        })}
      </div>
    </>
  );
}

function ListEditor({ items, onChange, placeholder, format = (x) => x, parse = (x) => x }) {
  const [v, setV] = useState('');
  const add = () => {
    const p = parse(v.trim());
    if (!v.trim() || p == null || Number.isNaN(p)) return;
    onChange([...items, p]); setV('');
  };
  return (
    <div>
      <div class="chips">
        {items.map((it, i) => (
          <span class="chip on removable" key={`${it}${i}`}>{format(it)}<button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="remove">×</button></span>
        ))}
      </div>
      <div class="row gap">
        <input class="input" value={v} placeholder={placeholder} onInput={(e) => setV(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button type="button" class="mini-btn" onClick={add}>Add</button>
      </div>
    </div>
  );
}

function MilkColourEditor() {
  const colours = useStore((s) => s.custom.milkColours);
  const [label, setLabel] = useState('');
  const [hex, setHex] = useState('#f3e6c4');
  return (
    <div>
      <div class="chips">
        {colours.map((c) => (
          <span class="chip on removable" key={c.id}><i class="dot-col" style={{ background: c.hex }} />{c.label}
            <button type="button" onClick={() => updateCustom({ milkColours: colours.filter((x) => x.id !== c.id) })}>×</button>
          </span>
        ))}
      </div>
      <div class="row gap">
        <input type="color" class="color-input" value={hex} onInput={(e) => setHex(e.currentTarget.value)} />
        <input class="input" placeholder="Colour name" value={label} onInput={(e) => setLabel(e.currentTarget.value)} />
        <button type="button" class="mini-btn" onClick={() => { if (!label.trim()) return; updateCustom({ milkColours: [...colours, { id: uid(), label: label.trim(), hex, note: 'Custom colour' }] }); setLabel(''); }}>Add</button>
      </div>
    </div>
  );
}

/** The big Trackers button at the top of More and Settings. */
export function TrackersHero() {
  const s = useStore();
  const extras = FEATURES.filter((f) => featureOn(s, f.id));
  return (
    <button type="button" class="settings-hero glass" onClick={() => { haptic('light'); openTrackers(); }}>
      <span class="sh-top"><span class="sh-ico">🧩</span><span class="sh-text"><b>Categories</b><small>Open any category or change its settings: feeding, sleep, nappies, health, growth{extras.length ? ` and ${extras.length} extra${extras.length === 1 ? '' : 's'}` : ' and the extras'}</small></span><Icon name="chevron" size={20} /></span>
      <span class="sh-emojis">{['🍼', '💤', '🧷', '💊', '📏', '🛡️', '⭐', ...extras.map((f) => f.emoji)].map((e) => <i key={e}>{e}</i>)}</span>
    </button>
  );
}

const sub = (title, Comp) => () => openSheet(({ close }) => <Comp close={close} />, { title });

function Settings({ close }) {
  const s = useStore();
  const st = s.settings;
  const units = `${st.units === 'oz' ? 'fl oz' : 'ml'} · °${st.temp} · ${st.clock === '12' ? '12' : '24'} hour`;
  return (
    <div class="form settings">
      <Card class="more-list">
        <Row ico="🔔" title="Reminders" sub="Medicines, stock, feeds, growth – all in one place" onClick={sub('Reminders', ReminderSettings)} />
        <Row ico="📏" title="Units & time" sub={units} onClick={sub('Units & time', UnitSettings)} />
        <Row ico="👨‍👩‍👧" title="You & your children" sub={`${childList(s).length} child${childList(s).length === 1 ? '' : 'ren'} · your name · daily check-in`} onClick={sub('You & your children', YouSettings)} />
        <Row ico="💾" title="Backup & restore" sub={s.settings.lastBackup ? `Last backup ${new Date(s.settings.lastBackup).toLocaleDateString()}` : 'Not backed up yet – keep a copy safe'} onClick={openBackup} />
        <Row ico="📤" title="Data" sub="Export, share, import from other apps, start again" onClick={sub('Data', DataSettings)} />
        {isStoreBuild && <Row ico="⭐" title="EveryCoo Pro" sub={isPro(s) ? 'Unlocked · restore or redeem a code' : `${PRO_PRICE} once · restore a purchase · redeem a promo code`} onClick={() => openPro()} />}
      </Card>
      <Card class="more-list">
        <Row ico="💬" title="Send feedback or report a problem" sub={`Opens an email to ${SUPPORT_EMAIL}`} onClick={() => { window.location.href = feedbackLink(); }} />
        <Row ico="🔒" title="Privacy policy" sub="Everything you log stays on your phone" onClick={() => { if (isNative) window.location.href = PRIVACY_URL; else window.open(PRIVACY_URL, '_blank', 'noopener'); }} />
      </Card>
      <p class="muted small center disclaimer settings-help"><b>EveryCoo is a personal tracker only – it isn't medical advice.</b> If you're worried about your child, contact your GP, health visitor or NHS 111. In an emergency, call 999.</p>
      <p class="muted small center disclaimer">Category settings (feeding, sleep, medicines and more) live in More → Customise categories. Colours, glow and the bottom bar are in More → Customise.</p>
      <p class="muted small center disclaimer">EveryCoo estimates are averages from your own logs, not medical advice. Always follow medicine labels and professional guidance.</p>
    </div>
  );
}

export function openCustomise() {
  openSheet(({ close }) => <Customise close={close} />, { title: 'Customise' });
}

/** Everything about how the app looks and feels, in one place. */
function Customise() {
  const pro = useIsPro();
  return (
    <div class="form">
      <LookSettings />
      <Card class="more-list">
        <Row ico="🧭" title="Bottom bar" sub="Pick the pages that sit one tap away" pro={!pro} onClick={proGate('Customising the bottom bar', openDockEditor)} />
        <Row ico="🎨" title="Log colours & icons" sub="The colour edge and icon for each kind of log in your history" pro={!pro} onClick={proGate('Log colours & icons', sub('Log colours & icons', LogLooks))} />
        <Row ico="📱" title="Home-screen widgets" sub={pro ? 'Buttons, look and see-through' : 'Small widget free · big widget with Pro'} onClick={sub('Home-screen widgets', WidgetSettings)} />
        <Row ico="🏠" title="Today screen" sub="Press and hold a card on Today to move, resize or hide it" pro={!pro} onClick={proGate('Arranging the Today screen', () => { closeAllSheets(); setTimeout(() => navigate('today'), 200); })} />
      </Card>
    </div>
  );
}

function YouSettings() {
  const s = useStore();
  const st = s.settings;
  return (
    <div class="form">
      <Card>
        <Field label="Your name"><input class="input" value={st.parentName} placeholder="So EveryCoo can say hello" onInput={(e) => updateSettings({ parentName: e.currentTarget.value })} /></Field>
        <Field label="Show who logged it" hint={`A little name above the time on entries someone else logged. ${(st.loggedBy || 'auto') === 'auto' ? (isShared(s) ? 'Showing, because this log is shared.' : 'Hidden until you share this log with someone.') : ''}`}>
          <Segmented options={[{ value: 'auto', label: 'Auto' }, { value: 'always', label: 'Always' }, { value: 'never', label: 'Never' }]} value={st.loggedBy || 'auto'} onChange={(v) => updateSettings({ loggedBy: v })} />
        </Field>
        <Toggle label="Daily check-in for you" sub="A quick 'how are you doing?' on the Today screen" value={st.wellbeing} onChange={(v) => updateSettings({ wellbeing: v })} />
      </Card>
      <Card>
        <Field label="Name (active child)"><input class="input" value={s.baby.name} onInput={(e) => setState((x) => ({ baby: { ...x.baby, name: e.currentTarget.value } }))} /></Field>
        <Field label="Birthday" hint={s.baby.birth ? `${fmtAge(s.baby.birth)} old – used for age-based sleep guides and fever advice` : 'Used for age-based sleep guides and fever advice'}>
          <input class="input" type="date" max={todayIso()} value={s.baby.birth} onInput={(e) => setState((x) => ({ baby: { ...x.baby, birth: e.currentTarget.value } }))} />
        </Field>
        <Btn kind="secondary" class="full" onClick={openChildren}>👨‍👩‍👧 Manage children ({childList(s).length})</Btn>
      </Card>
    </div>
  );
}

function LookSettings() {
  const st = useStore((s) => s.settings);
  const pro = useIsPro();
  const set = updateSettings;
  const cards = pro ? st.cards || 'raised' : 'raised';
  return (
    <div class="form">
      <Card>
        <Field label="Theme"><Segmented options={[{ value: 'system', label: 'System', icon: '📱' }, { value: 'dark', label: 'Dark', icon: '🌙' }, { value: 'light', label: 'Light', icon: '☀️' }]} value={st.theme} onChange={(v) => set({ theme: v, themeChosen: true })} /></Field>
        {pro ? <>
          <Field label="Ambient glow"><GlowPicker /></Field>
          <Field label={`Glow intensity · ${Math.round(st.glowIntensity * 100)}%`}>
            <input type="range" class="range" min="0.2" max="1.4" step="0.05" value={st.glowIntensity} onInput={(e) => set({ glowIntensity: +e.currentTarget.value })} />
          </Field>
        </> : <ProRow ico="🎨" title="Colours & glow" sub="Pick the app's colours and how strong the glow is" feature="Colours & glow" />}
      </Card>
      <Card>
        <Field label="Card style">
          <div class="card-styles">
            {CARD_STYLES.map((c) => {
              const lock = !pro && c.value !== 'raised';
              return (
                <button key={c.value} type="button" class={`glass cs ${cards === c.value ? 'on' : ''} ${lock ? 'locked' : ''}`} data-cards={c.value} onClick={() => { haptic('light'); if (lock) openPro('Card styles'); else set({ cards: c.value }); }}>
                  {lock && <ProPill class="corner" />}
                  <span class="cs-bar" /><span class="cs-bar short" /><b>{c.label}</b>
                </button>
              );
            })}
          </div>
        </Field>
        {['liquid', 'frosted'].includes(cards) && <Field label="Blur" hint="Lite uses less blur – smoother on older phones."><Segmented options={[{ value: 'high', label: 'Full' }, { value: 'lite', label: 'Lite' }]} value={st.glass} onChange={(v) => set({ glass: v })} /></Field>}
        <Field label="Animations" hint={pro ? null : 'Bouncy and Calm come with Pro'}><Segmented options={[{ value: 'smooth', label: 'Smooth' }, { value: 'bouncy', label: pro ? 'Bouncy' : <>Bouncy <ProPill /></> }, { value: 'calm', label: pro ? 'Calm' : <>Calm <ProPill /></> }]} value={pro ? st.motion || 'smooth' : 'smooth'} onChange={(v) => (pro || v === 'smooth' ? set({ motion: v }) : openPro('Animation styles'))} /></Field>
        <Field label="Two-column scrolling" hint="On tablets and unfolded phones. Each side: swipe one column and only that side moves. Classic: the whole page scrolls together.">
          <Segmented options={[{ value: 'split', label: 'Each side' }, { value: 'classic', label: 'Classic' }]} value={st.colScroll === 'classic' ? 'classic' : 'split'} onChange={(v) => set({ colScroll: v })} />
        </Field>
        {pro ? <>
          <Toggle label="Moving background" sub="The glow slowly drifts behind everything. Turn off to save battery" value={st.bgAnim !== false} onChange={(v) => set({ bgAnim: v })} />
          <Toggle label="Tilt to move the glow" sub="Tilt your phone and the glow shifts a little, as if it sits behind the screen" value={st.bgTilt !== false} onChange={(v) => set({ bgTilt: v })} />
        </> : <ProRow ico="🌊" title="Moving background" sub="The glow slowly drifts, and shifts as you tilt your phone" />}
        <Toggle label="Haptic feedback" value={st.haptics} onChange={(v) => set({ haptics: v })} />
      </Card>
    </div>
  );
}

function ReminderSettings() {
  const st = useStore((s) => s.settings);
  const set = updateSettings;
  return (
    <div class="form">
      <Card>
        <Toggle label="Medicine window reminders" sub="Notify when the next dose is allowed, and when a required dose is due" value={st.medReminders} onChange={(v) => set({ medReminders: v })} />
        <Toggle label="Medicine running low" sub="Notify when a tracked bottle is low, empty or past its use-by" value={st.stockReminders} onChange={(v) => set({ stockReminders: v })} />
        <Toggle label="Predicted feed reminders" sub="Notify 5 min before the estimated next feed" value={st.feedReminders} onChange={(v) => set({ feedReminders: v })} />
        <Toggle label="Weight & height reminders" sub={st.growthReminderDays ? `Every ${st.growthReminderDays} days – change in Health → Growth` : 'Off'} value={!!st.growthReminderDays} onChange={(v) => { set({ growthReminderDays: v ? 30 : 0 }); scheduleGrowthReminder(); }} />
      </Card>
    </div>
  );
}

function UnitSettings() {
  const st = useStore((s) => s.settings);
  const set = updateSettings;
  return (
    <div class="form">
      <Card>
        <Field label="Volume"><Segmented options={[{ value: 'ml', label: 'ml' }, { value: 'oz', label: 'fl oz' }]} value={st.units} onChange={(v) => set({ units: v })} /></Field>
        <Field label="Temperature"><Segmented options={[{ value: 'C', label: '°C' }, { value: 'F', label: '°F' }]} value={st.temp} onChange={(v) => set({ temp: v })} /></Field>
        <Field label="Clock"><Segmented options={[{ value: '24', label: '24 hour' }, { value: '12', label: '12 hour' }]} value={st.clock} onChange={(v) => set({ clock: v })} /></Field>
      </Card>
      <NightHours />
    </div>
  );
}

function NightHours() {
  const st = useStore((s) => s.settings);
  return (
    <Card>
      <p class="muted small">Night hours decide what counts as a night feed or night sleep.</p>
      <div class="grid2">
        <Field label="Night starts"><Stepper value={st.nightStart} step={1} min={0} max={23} unit=":00" onChange={(v) => updateSettings({ nightStart: +v })} /></Field>
        <Field label="Night ends"><Stepper value={st.nightEnd} step={1} min={0} max={23} unit=":00" onChange={(v) => updateSettings({ nightEnd: +v })} /></Field>
      </div>
    </Card>
  );
}

function DataSettings({ close }) {
  return (
    <div class="form">
      <Card>
        <p class="muted small">Everything is stored privately on this phone.</p>
        <Btn class="full" onClick={openExport}>📤 Export, share & import</Btn>
        <div class="grid2">
          <Btn kind="ghost" onClick={() => confirmDelete('Add a week of sample data? (Good for exploring – your entries are kept.)', () => { loadDemoData(); toast('Demo week loaded ✨'); })}>Load demo week</Btn>
          <Btn kind="danger" onClick={() => confirmDelete('Erase ALL data on this phone? This cannot be undone.', () => { resetAll(); closeAllSheets(); })}>Erase all</Btn>
        </div>
      </Card>
    </div>
  );
}

// ---------- Trackers: every tracker as a card, each holding its own settings ----------
export function openTrackers() {
  openSheet(() => <TrackerSettings />, { title: 'Category settings' });
}

function TrackerCard({ emoji, title, sub, page, children }) {
  const [open, setOpen] = useState(false);
  const s = useStore();
  const has = !!children;
  const inBar = page && dockIds(s).includes(page);
  const go = () => { haptic('light'); closeAllSheets(); setTimeout(() => navigate(page), 200); };
  return (
    <Card class={`tracker-card ${open ? 'open' : ''}`}>
      <button type="button" class="tc-head" onClick={page ? go : () => has && setOpen(!open)}>
        <span class="tc-ico">{emoji}</span>
        <div><b>{title}</b>{inBar && <span class="tag">in bar</span>}{sub && <div class="muted small">{sub}</div>}</div>
        {page && <Icon name="chevron" size={18} />}
      </button>
      {has && (
        <button type="button" class={`tc-more ${open ? 'on' : ''}`} onClick={() => { haptic('light'); setOpen(!open); }}>
          ⚙️ {open ? 'Hide settings' : 'Settings'} <Icon name="chevron" size={14} class={open ? 'rot' : ''} />
        </button>
      )}
      {open && <div class="tc-body pop-in">{children}</div>}
    </Card>
  );
}

function TrackerSettings() {
  const s = useStore();
  const st = s.settings;
  const set = updateSettings;
  return (
    <div class="form trackers-page">
      <TrackerCard emoji="🍼" title="Feeding" page="feed" sub="Breast, bottle, pumping and solids">
        <FeedMethodsCard bare />
        <Toggle label="Tummy / hunger bar" sub="Learns how much they usually eat and shows how full they are" value={st.hunger} onChange={(v) => set({ hunger: v })} />
        <Field label={`Quick bottle amounts (${st.units})`}>
          <ListEditor items={s.custom.bottleAmounts} placeholder="e.g. 120" format={(x) => toDisplayVol(x)} parse={(x) => Math.round(fromDisplayVol(x))} onChange={(v) => updateCustom({ bottleAmounts: v.sort((a, b) => a - b) })} />
        </Field>
        <Field label={`Made-up bottle sizes (${st.units})`} hint="Also editable with ✏️ Edit on the Made bottle form. The one you make most is picked for you.">
          <ListEditor items={s.custom.madeAmounts?.length ? s.custom.madeAmounts : [90, 120, 150, 180, 210, 240]} placeholder="e.g. 180" format={(x) => toDisplayVol(x)} parse={(x) => Math.round(fromDisplayVol(x))} onChange={(v) => updateCustom({ madeAmounts: v.sort((a, b) => a - b) })} />
        </Field>
        <Toggle label="Ask if a new bottle was made" sub="When you log a formula bottle and it looks like a fresh one (nothing made in the last hour, or the last one was binned), so the whole bottle's formula comes out of the tub" value={st.askNewBottle !== false} onChange={(v) => set({ askNewBottle: v })} />
        <Field label="A made-up bottle is good for" hint="Starts counting when you tap Made bottle. NHS advice for formula is to use it within 2 hours of making it, and throw away any left once a feed is over.">
          <Segmented small options={[60, 90, 120, 180, 240].map((m) => ({ value: m, label: `${m / 60}h` }))} value={st.bottleLifeMin || 120} onChange={(v) => set({ bottleLifeMin: v })} />
        </Field>
        <Field label="Once they've drunk from it" hint="Saliva gets into the milk, so a bottle that's been started should be finished within about an hour and the rest thrown away.">
          <Segmented small options={[30, 60, 90].map((m) => ({ value: m, label: m === 60 ? '1h' : m === 90 ? '1.5h' : '30m' }))} value={st.bottleOpenedMin || 60} onChange={(v) => set({ bottleOpenedMin: v })} />
        </Field>
        <Field label="…or kept in the fridge for" hint="Made-up formula kept at the back of the fridge (5°C or below) should be used within 24 hours.">
          <Segmented small options={[6, 12, 24].map((h) => ({ value: h, label: `${h}h` }))} value={st.bottleFridgeH || 24} onChange={(v) => set({ bottleFridgeH: v })} />
        </Field>
        <Field label="Breast milk colours"><MilkColourEditor /></Field>
        <Field label="Your foods" hint="Built-in foods come with pictures & nutrition. Add your own and EveryCoo finds a cartoon picture online.">
          <div class="chips">
            {s.custom.customFoods.map((f) => <button type="button" class="chip on" key={f.id} onClick={() => openAddFood(f.name, f)}><FoodIcon food={f} size={18} /> {f.name}</button>)}
            <button type="button" class="chip ghost" onClick={() => openAddFood()}>+ Add</button>
          </div>
        </Field>
        <Toggle label="Predicted feed reminders" sub="Notify 5 min before the estimated next feed" value={st.feedReminders} onChange={(v) => set({ feedReminders: v })} />
      </TrackerCard>

      <TrackerCard emoji="💤" title="Sleep" page="sleep" sub="Naps, nights, sweet spots and sleep sounds">
        <div class="grid2">
          <Field label="Night starts"><Stepper value={st.nightStart} step={1} min={0} max={23} unit=":00" onChange={(v) => set({ nightStart: +v })} /></Field>
          <Field label="Night ends"><Stepper value={st.nightEnd} step={1} min={0} max={23} unit=":00" onChange={(v) => set({ nightEnd: +v })} /></Field>
        </div>
      </TrackerCard>

      <TrackerCard emoji="🧷" title="Nappies" page="nappy" sub="Wet and dirty, with colours and textures" />

      <TrackerCard emoji="💊" title="Health" page="health" sub="Medicines, temperatures, symptoms, illness and appointments">
        <Field label="Medicines">
          <div class="chips">
            {s.meds.filter((m) => !m.deleted).map((m) => <button type="button" class="chip on" key={m.id} onClick={() => openMedEditor(m)}><i class="dot-col" style={{ background: m.color }} />{m.name}</button>)}
            <button type="button" class="chip ghost" onClick={() => openMedEditor()}>+ Add</button>
          </div>
        </Field>
        {s.meds.some((m) => m.deleted) && (
          <Field label="Recently deleted medicines" hint="Their doses keep their names in the history. Tap to bring one back.">
            <div class="chips">
              {s.meds.filter((m) => m.deleted).map((m) => <button type="button" class="chip" key={m.id} onClick={() => restoreMed(m.id)}>↩️ {m.name}</button>)}
            </div>
          </Field>
        )}
        <Toggle label="Medicine window reminders" sub="Notify when the next dose is allowed, and when a required dose is due" value={st.medReminders} onChange={(v) => set({ medReminders: v })} />
        <Toggle label="Medicine running low" sub="Notify when a tracked bottle is low, empty or past its use-by" value={st.stockReminders} onChange={(v) => set({ stockReminders: v })} />
        <Field label="Symptoms"><ListEditor items={s.custom.symptoms} placeholder="Add symptom" onChange={(v) => updateCustom({ symptoms: v })} /></Field>
      </TrackerCard>

      <TrackerCard emoji="📏" title="Growth" page="growth" sub="Weight, height and head size">
        <Toggle label="Weight & height reminders" sub={st.growthReminderDays ? `Every ${st.growthReminderDays} days – change in Health → Growth` : 'Off'} value={!!st.growthReminderDays} onChange={(v) => { set({ growthReminderDays: v ? 30 : 0 }); scheduleGrowthReminder(); }} />
      </TrackerCard>

      <TrackerCard emoji="🛡️" title="Allergies" page="allergy" sub="Reactions, allergens and the milk ladder" />
      <TrackerCard emoji="⭐" title="Moments" page="milestones" sub="Milestones, first words, signs and languages" />

      <h3 class="more-head">Extras</h3>
      {anyFeature(s) && <TrackerCard emoji="🌈" title="Everyday" sub="Play, books, screen time and baths" page="activities" />}
      {featureOn(s, 'school') && <TrackerCard emoji="🎒" title="School & nursery" sub="Days and times, holidays, days off and the bag checklist" page="school" />}
      {featureOn(s, 'occasions') && <TrackerCard emoji="🎁" title="Occasions" sub="Birthdays, Christmas, Easter and presents" page="occasions" />}
      <p class="muted small">Switch on the ones you'd like. Each adds a Quick log button and its own page – you can put it in the bottom bar too.</p>
      <FeaturePicker />
    </div>
  );
}
export function Onboarding() {
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [birth, setBirth] = useState('');
  const [step, setStep] = useState(0);
  const finish = (demo) => {
    setState((x) => {
      const extra = FEATURES.filter((f) => x.settings.features?.[f.id]).map((f) => f.quick);
      return { onboarded: true, settings: { ...x.settings, parentName: parent.trim(), trackersIntro: true, trackersIntro2: true, quickPickPending: true }, baby: { ...x.baby, name: name.trim() || x.baby.name, birth: birth || x.baby.birth }, quick: [...quickDefaultFor(birth || x.baby.birth), ...extra] };
    });
    if (demo) loadDemoData();
    haptic('success');
  };
  return (
    <div class="onboard">
      <div class="onboard-card glass-strong bounce-in" key={step}>
        {step === 0 ? (
          <>
            <div class="onboard-logo float"><Logo size={88} /></div>
            <h1>Welcome to EveryCoo</h1>
            <p class="muted">Feeds, sleep, medicine safety, health and milestones – with smart estimates learned from your own week.</p>
            <Field label="Your name"><input class="input" value={parent} onInput={(e) => setParent(e.currentTarget.value)} placeholder="e.g. Sam" /></Field>
            <Field label="Baby's name"><input class="input" value={name} onInput={(e) => setName(e.currentTarget.value)} placeholder="e.g. Luna" /></Field>
            <Field label="Birthday"><input class="input" type="date" max={todayIso()} value={birth} onInput={(e) => setBirth(e.currentTarget.value)} /></Field>
            <div class="onboard-extras">
              <b>Want to track anything else?</b>
              <p class="muted small">All optional – change them later in Settings.</p>
              <FeaturePicker compact />
            </div>
            <Btn class="full" onClick={() => setStep(1)}>Next</Btn>
          </>
        ) : (
          <>
            {isPro() ? <>
              <h1>Pick your glow ✨</h1>
              <p class="muted">You can change it any time in settings.</p>
              <GlowPicker />
            </> : <>
              <h1>You're all set ✨</h1>
              <p class="muted">Logging, medicine safety checks and partner file swap are all free. Colours, widgets, insights and more come with <b>EveryCoo Pro</b>, a one-off {PRO_PRICE}, whenever you'd like it.</p>
            </>}
            <Btn class="full" onClick={() => finish(false)}>Start tracking</Btn>
            <Btn class="full" kind="ghost" onClick={() => finish(true)}>Explore with a demo week</Btn>
          </>
        )}
      </div>
    </div>
  );
}



function FeedMethodsCard() {
  const s = useStore();
  const on = feedMethods(s);
  return (
    <Field label={`Ways of feeding${s.baby.name ? ` for ${s.baby.name}` : ''}`} hint="Hide the ones you don't use – their buttons disappear from the Feed tab and Quick log. Bring them back any time.">
      <div class="chips">
        {METHODS.map((m) => (
          <button key={m.id} type="button" class={`chip ${on[m.id] ? 'on' : ''}`}
            onClick={() => { if (!setFeedMethod(m.id, !on[m.id])) toast('Keep at least one way of feeding', 'warn'); }}>
            {m.icon} {m.label}
          </button>
        ))}
      </div>
    </Field>
  );
}
