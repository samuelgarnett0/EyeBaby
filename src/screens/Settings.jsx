import { useState } from 'preact/hooks';
import {
  useStore, setState, updateSettings, childList, updateCustom, resetAll, loadDemoData, uid, quickDefaultFor,
} from '../lib/store.js';
import { GLOWS } from '../lib/themes.js';
import { haptic } from '../lib/native.js';
import { fmtAge, todayIso, toDisplayVol, fromDisplayVol } from '../lib/format.js';
import { Segmented, Field, Toggle, Btn, Card, SectionTitle, Stepper, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { openMedEditor } from './Health.jsx';
import { restoreMed } from './Meds.jsx';
import { openChangelog } from './Changelog.jsx';
import { VERSION } from '../lib/changelog.js';
import { openChildren } from './Children.jsx';
import { openExport } from './Export.jsx';
import { openDockEditor } from './More.jsx';
import { ProRow } from '../ui/pro.jsx';
import { isPro, useIsPro, PRO_PRICE } from '../lib/pro.js';
import { openAddFood } from './Solids.jsx';
import { FoodIcon } from '../ui/FoodIcon.jsx';
import { scheduleGrowthReminder } from './Growth.jsx';
import { FeaturePicker, FEATURES } from './Activities.jsx';
import { WidgetSettings } from './WidgetSettings.jsx';
import { checkNow } from '../ui/UpdatePrompt.jsx';
import { updatesSupported } from '../lib/updater.js';
import { METHODS, feedMethods, setFeedMethod } from '../lib/feedMethods.js';

export function openSettings() {
  openSheet(({ close }) => <Settings close={close} />, { title: 'Settings' });
}

export function GlowPicker() {
  const glow = useStore((s) => s.settings.glow);
  return (
    <div class="glow-grid">
      {Object.entries(GLOWS).map(([id, g], i) => (
        <button type="button" key={id} class={`glow-opt pop-in ${glow === id ? 'on' : ''}`} style={{ '--d': `${i * 30}ms` }}
          onClick={() => { haptic('medium'); updateSettings({ glow: id }); }}>
          <span class="glow-prev" style={{ background: `radial-gradient(circle at 30% 30%, ${g.blobs[0]}, transparent 60%), radial-gradient(circle at 75% 40%, ${g.blobs[1]}, transparent 55%), radial-gradient(circle at 45% 85%, ${g.blobs[2]}, transparent 60%), #0d0a1a` }} />
          <span>{g.name}</span>
        </button>
      ))}
    </div>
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

function Settings({ close }) {
  const s = useStore();
  const pro = useIsPro();
  const st = s.settings;
  const set = updateSettings;
  return (
    <div class="form settings">
      <Card>
        <SectionTitle>You & your children</SectionTitle>
        <Field label="Your name"><input class="input" value={st.parentName} placeholder="So everycoo can say hello" onInput={(e) => set({ parentName: e.currentTarget.value })} /></Field>
        <Toggle label="Daily check-in for you" sub="A quick 'how are you doing?' on the Today screen" value={st.wellbeing} onChange={(v) => set({ wellbeing: v })} />
        <Btn kind="secondary" onClick={openChildren}>👨‍👩‍👧 Manage children ({childList(s).length})</Btn>
        <Field label="Name (active child)"><input class="input" value={s.baby.name} onInput={(e) => setState((x) => ({ baby: { ...x.baby, name: e.currentTarget.value } }))} /></Field>
        <Field label="Birthday" hint={s.baby.birth ? `${fmtAge(s.baby.birth)} old – used for age-based sleep guides and fever advice` : 'Used for age-based sleep guides and fever advice'}>
          <input class="input" type="date" max={todayIso()} value={s.baby.birth} onInput={(e) => setState((x) => ({ baby: { ...x.baby, birth: e.currentTarget.value } }))} />
        </Field>
      </Card>

      <Card>
        <SectionTitle>Look & feel</SectionTitle>
        {pro ? <>
          <Field label="Ambient glow"><GlowPicker /></Field>
          <Field label={`Glow intensity · ${Math.round(st.glowIntensity * 100)}%`}>
            <input type="range" class="range" min="0.2" max="1.4" step="0.05" value={st.glowIntensity} onInput={(e) => set({ glowIntensity: +e.currentTarget.value })} />
          </Field>
        </> : <ProRow ico="🎨" title="Colours & glow" sub="Pick the app's colours and how strong the glow is" feature="Colours & glow" />}
        <Field label="Theme"><Segmented options={[{ value: 'system', label: 'System', icon: '📱' }, { value: 'dark', label: 'Dark', icon: '🌙' }, { value: 'light', label: 'Light', icon: '☀️' }]} value={st.theme} onChange={(v) => set({ theme: v, themeChosen: true })} /></Field>
        <Field label="Glass" hint="Lite uses less blur – smoother on older phones."><Segmented options={[{ value: 'high', label: 'Liquid' }, { value: 'lite', label: 'Lite' }]} value={st.glass} onChange={(v) => set({ glass: v })} /></Field>
        <Field label="Animations"><Segmented options={[{ value: 'bouncy', label: 'Bouncy' }, { value: 'smooth', label: 'Smooth' }, { value: 'calm', label: 'Calm' }]} value={st.motion} onChange={(v) => set({ motion: v })} /></Field>
        {pro ? <>
          <Toggle label="Moving background" sub="The glow slowly drifts. Turn off to save battery" value={st.bgAnim} onChange={(v) => set({ bgAnim: v })} />
          <Btn kind="secondary" onClick={openDockEditor}>🧭 Customise the bottom bar</Btn>
        </> : <>
          <ProRow ico="🌊" title="Moving background" sub="The glow slowly drifts behind everything" />
          <ProRow ico="🧭" title="Customise the bottom bar" sub="Pick the pages that sit one tap away" />
        </>}
        <Toggle label="Haptic feedback" value={st.haptics} onChange={(v) => set({ haptics: v })} />
        <Toggle label="Tummy / hunger bar" sub="Learns how much they usually eat and shows how full they are" value={st.hunger} onChange={(v) => set({ hunger: v })} />
      </Card>

      <FeedMethodsCard />

      <Card>
        <SectionTitle>Trackers</SectionTitle>
        <p class="muted small">Optional extras. Each one adds a Quick log button and a tab on the Activities page.</p>
        <FeaturePicker />
      </Card>

      <WidgetSettings />

      <Card>
        <SectionTitle>Units & time</SectionTitle>
        <Field label="Volume"><Segmented options={[{ value: 'ml', label: 'ml' }, { value: 'oz', label: 'fl oz' }]} value={st.units} onChange={(v) => set({ units: v })} /></Field>
        <Field label="Temperature"><Segmented options={[{ value: 'C', label: '°C' }, { value: 'F', label: '°F' }]} value={st.temp} onChange={(v) => set({ temp: v })} /></Field>
        <Field label="Clock"><Segmented options={[{ value: '24', label: '24 hour' }, { value: '12', label: '12 hour' }]} value={st.clock} onChange={(v) => set({ clock: v })} /></Field>
        <div class="grid2">
          <Field label="Night starts"><Stepper value={st.nightStart} step={1} min={0} max={23} unit=":00" onChange={(v) => set({ nightStart: +v })} /></Field>
          <Field label="Night ends"><Stepper value={st.nightEnd} step={1} min={0} max={23} unit=":00" onChange={(v) => set({ nightEnd: +v })} /></Field>
        </div>
      </Card>

      <Card>
        <SectionTitle>Reminders</SectionTitle>
        <Toggle label="Medicine window reminders" sub="Notify when the next dose is allowed" value={st.medReminders} onChange={(v) => set({ medReminders: v })} />
        <Toggle label="Medicine running low" sub="Notify when a tracked bottle is low, empty or past its use-by" value={st.stockReminders} onChange={(v) => set({ stockReminders: v })} />
        <Toggle label="Predicted feed reminders" sub="Notify 5 min before the estimated next feed" value={st.feedReminders} onChange={(v) => set({ feedReminders: v })} />
        <Toggle label="Weight & height reminders" sub={st.growthReminderDays ? `Every ${st.growthReminderDays} days – change in Health → Growth` : 'Off'} value={!!st.growthReminderDays} onChange={(v) => { set({ growthReminderDays: v ? 30 : 0 }); scheduleGrowthReminder(); }} />
      </Card>

      <Card>
        <SectionTitle>Customise</SectionTitle>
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
        <Field label={`Quick bottle amounts (${st.units})`}>
          <ListEditor items={s.custom.bottleAmounts} placeholder="e.g. 120" format={(x) => toDisplayVol(x)} parse={(x) => Math.round(fromDisplayVol(x))} onChange={(v) => updateCustom({ bottleAmounts: v.sort((a, b) => a - b) })} />
        </Field>
        <Field label="A made-up bottle is good for" hint="Starts counting when you tap Made bottle. NHS advice for formula is to use it within 2 hours of making it, and throw away any left once a feed is over.">
          <Segmented small options={[60, 90, 120, 180, 240].map((m) => ({ value: m, label: m % 60 ? `${m / 60}h` : `${m / 60}h` }))} value={st.bottleLifeMin || 120} onChange={(v) => set({ bottleLifeMin: v })} />
        </Field>
        <Field label="Once they've drunk from it" hint="Saliva gets into the milk, so a bottle that's been started should be finished within about an hour and the rest thrown away.">
          <Segmented small options={[30, 60, 90].map((m) => ({ value: m, label: m === 60 ? '1h' : m === 90 ? '1.5h' : '30m' }))} value={st.bottleOpenedMin || 60} onChange={(v) => set({ bottleOpenedMin: v })} />
        </Field>
        <Field label="…or kept in the fridge for" hint="Made-up formula kept at the back of the fridge (5°C or below) should be used within 24 hours.">
          <Segmented small options={[6, 12, 24].map((h) => ({ value: h, label: `${h}h` }))} value={st.bottleFridgeH || 24} onChange={(v) => set({ bottleFridgeH: v })} />
        </Field>
        <Field label="Breast milk colours"><MilkColourEditor /></Field>
        <Field label="Symptoms"><ListEditor items={s.custom.symptoms} placeholder="Add symptom" onChange={(v) => updateCustom({ symptoms: v })} /></Field>
        <Field label="Your foods" hint="Built-in foods come with pictures & nutrition. Add your own and everycoo finds a cartoon picture online.">
          <div class="chips">
            {s.custom.customFoods.map((f) => <button type="button" class="chip on" key={f.id} onClick={() => openAddFood(f.name, f)}><FoodIcon food={f} size={18} /> {f.name}</button>)}
            <button type="button" class="chip ghost" onClick={() => openAddFood()}>+ Add</button>
          </div>
        </Field>
      </Card>

      <Card>
        <SectionTitle>Data</SectionTitle>
        <p class="muted small">Everything is stored privately on this phone.</p>
        <Btn class="full" onClick={openExport}>📤 Export, share, backup & import</Btn>
        <div class="grid2">
          <Btn kind="ghost" onClick={() => confirmDelete('Add a week of sample data? (Good for exploring – your entries are kept.)', () => { loadDemoData(); toast('Demo week loaded ✨'); })}>Load demo week</Btn>
          <Btn kind="danger" onClick={() => confirmDelete('Erase ALL data on this phone? This cannot be undone.', () => { resetAll(); close(); })}>Erase all</Btn>
        </div>
      </Card>
      <p class="muted small center disclaimer">everycoo estimates are averages from your own logs, not medical advice. Always follow medicine labels and professional guidance.</p>
      <button type="button" class="muted small center version-link" onClick={openChangelog}>everycoo {VERSION} · what's new</button>
      {updatesSupported() && <Btn kind="secondary" class="full" onClick={() => { toast('Checking…'); checkNow(true); }}>⬇️ Check for updates</Btn>}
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
      return { onboarded: true, settings: { ...x.settings, parentName: parent.trim(), trackersIntro: true, trackersIntro2: true }, baby: { ...x.baby, name: name.trim() || x.baby.name, birth: birth || x.baby.birth }, quick: [...quickDefaultFor(birth || x.baby.birth), ...extra] };
    });
    if (demo) loadDemoData();
    haptic('success');
  };
  return (
    <div class="onboard">
      <div class="onboard-card glass-strong bounce-in" key={step}>
        {step === 0 ? (
          <>
            <div class="onboard-logo float">🕊️</div>
            <h1>Welcome to everycoo</h1>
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
              <p class="muted">Logging, medicine safety checks and partner file swap are all free. Colours, widgets, insights and more come with <b>everycoo Pro</b>, a one-off {PRO_PRICE}, whenever you'd like it.</p>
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
    <Card>
      <SectionTitle>Ways of feeding {s.baby.name ? <span class="muted small">for {s.baby.name}</span> : null}</SectionTitle>
      <p class="muted small">Hide the ones you don't use – their buttons disappear from the Feed tab and Quick log. Bring them back any time (or hold a button on the Feed tab).</p>
      <div class="chips">
        {METHODS.map((m) => (
          <button key={m.id} type="button" class={`chip ${on[m.id] ? 'on' : ''}`}
            onClick={() => { if (!setFeedMethod(m.id, !on[m.id])) toast('Keep at least one way of feeding', 'warn'); }}>
            {m.icon} {m.label}
          </button>
        ))}
      </div>
    </Card>
  );
}
