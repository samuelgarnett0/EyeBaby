import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { App as CapApp } from '@capacitor/app';
import { useStore, getState } from './lib/store.js';
import { applyTheme } from './lib/themes.js';
import { lookSettings } from './lib/pro.js';
import { applyMotion, haptic, isNative } from './lib/native.js';
import { SheetHost, closeSheet, hasOpenSheet } from './ui/kit.jsx';
import { Icon } from './ui/icons.jsx';
import { UpdatePrompt } from './ui/UpdatePrompt.jsx';
import { TodayScreen, quickCatalog } from './screens/Today.jsx';
import { initWidgets } from './lib/widget.js';
import { FeedScreen } from './screens/Feed.jsx';
import { SleepScreen } from './screens/Sleep.jsx';
import { HealthScreen } from './screens/Health.jsx';
import { MilestonesScreen } from './screens/Milestones.jsx';
import { NappyScreen } from './screens/Nappy.jsx';
import { Onboarding } from './screens/Settings.jsx';
import { openChildren, Avatar, useChildSwipe } from './screens/Children.jsx';
import { fmtAge } from './lib/format.js';
import { MoreScreen, GrowthScreen, AllergyScreen, PAGES, dockIds } from './screens/More.jsx';
import { setNavigator, runBack } from './lib/nav.js';
import { SleepModeHost } from './screens/SleepMode.jsx';
import { DevelopmentScreen } from './screens/Development.jsx';
import { MomentViewerHost } from './screens/Moments.jsx';
import { StoryHost, StoriesScreen } from './screens/Stories.jsx';
import { fitCols } from './lib/cols.js';
import { ActivitiesScreen, PlayScreen, BooksScreen, TvScreen, BathsScreen } from './screens/Activities.jsx';
import { OccasionsScreen } from './screens/Occasions.jsx';
import { SchoolScreen } from './screens/School.jsx';
import { scheduleOccasionReminders } from './lib/occasions.js';
import { GrowingScreen, FamilyLifeScreen } from './screens/Groups.jsx';

const SCREENS = {
  today: TodayScreen, feed: FeedScreen, sleep: SleepScreen, nappy: NappyScreen, health: HealthScreen,
  milestones: MilestonesScreen, growth: GrowthScreen, allergy: AllergyScreen, activities: ActivitiesScreen, occasions: OccasionsScreen, school: SchoolScreen, play: PlayScreen, books: BooksScreen, tv: TvScreen, baths: BathsScreen, stories: StoriesScreen, progress: DevelopmentScreen, growing: GrowingScreen, family: FamilyLifeScreen, more: MoreScreen,
};
const tabsFor = (dock) => [
  { id: 'today', label: 'Today', icon: 'today' },
  ...dock.map((id) => PAGES.find((p) => p.id === id)),
  { id: 'more', label: 'More', icon: 'more' },
];

function Glow() {
  return (
    <div class="ambient" aria-hidden="true">
      <span class="blob b1" /><span class="blob b2" /><span class="blob b3" /><span class="blob b4" />
      <div class="grain" />
    </div>
  );
}

function TabBar({ tab, setTab, tabs }) {
  const ref = useRef();
  const [ind, setInd] = useState(null);
  const [squish, setSquish] = useState(0);
  useLayoutEffect(() => {
    const measure = () => {
      let i = tabs.findIndex((t) => t.id === tab);
      if (i < 0) i = tabs.length - 1;
      const el = ref.current?.querySelectorAll('.tab')[i];
      if (el) setInd({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [tab, tabs.map((t) => t.id).join()]);
  const active = tabs.some((t) => t.id === tab) ? tab : 'more';
  return (
    <nav class="tabbar glass-strong" ref={ref}>
      {ind && <span class="tab-ind" key={squish} style={{ transform: `translateX(${ind.x}px)`, width: `${ind.w}px` }} />}
      {tabs.map((t) => (
        <button key={t.id} class={`tab ${active === t.id ? 'on' : ''}`} onClick={() => { if (t.id !== tab) { haptic('light'); setSquish((n) => n + 1); setTab(t.id); } else document.querySelector('.scroller')?.scrollTo({ top: 0, behavior: 'smooth' }); }}>
          <Icon name={t.icon} size={23} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function App() {
  const settings = useStore((s) => s.settings);
  const onboarded = useStore((s) => s.onboarded);
  const childId = useStore((s) => s.baby.id);
  const dock = useStore((s) => dockIds(s).join());
  const tabs = tabsFor(dock ? dock.split(',') : []);
  const [tab, setTab] = useState('today');
  const fromMore = useRef(false);
  const tabRef = useRef(tab); tabRef.current = tab;
  const [prev, setPrev] = useState(null);
  const scroller = useRef();

  const childGlow = useStore((s) => s.baby.glow);
  useEffect(() => { applyTheme(lookSettings(settings)); }, [childId, childGlow, settings.glow, settings.theme, settings.glass, settings.cards, settings.glowIntensity, settings.bgAnim, settings.pro]);
  // Pause the moving background while the app is in the background (saves battery).
  useEffect(() => {
    const v = () => { document.documentElement.dataset.hidden = document.hidden ? '1' : '0'; };
    document.addEventListener('visibilitychange', v); v();
    return () => document.removeEventListener('visibilitychange', v);
  }, []);
  // Freeze the background while scrolling (any scroller, sheets included) so the glass doesn't re-blur every frame.
  useEffect(() => {
    let t;
    const root = document.documentElement;
    const on = () => {
      if (root.dataset.scrolling !== '1') root.dataset.scrolling = '1';
      clearTimeout(t);
      t = setTimeout(() => { root.dataset.scrolling = '0'; }, 400);
    };
    // a finger on the glass freezes it straight away, so a swipe starts on a still background
    let down = false;
    const touch = () => { down = true; clearTimeout(t); if (root.dataset.scrolling !== '1') root.dataset.scrolling = '1'; };
    const lift = () => { down = false; on(); };
    const on2 = () => { if (!down) on(); };
    document.addEventListener('scroll', on2, { capture: true, passive: true });
    document.addEventListener('touchstart', touch, { capture: true, passive: true });
    document.addEventListener('touchend', lift, { capture: true, passive: true });
    document.addEventListener('touchcancel', lift, { capture: true, passive: true });
    return () => {
      clearTimeout(t);
      document.removeEventListener('scroll', on2, { capture: true });
      document.removeEventListener('touchstart', touch, { capture: true });
      document.removeEventListener('touchend', lift, { capture: true });
      document.removeEventListener('touchcancel', lift, { capture: true });
    };
  }, []);
  // Header hides while scrolling down and slides back in as soon as you scroll up.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return undefined;
    const root = document.documentElement;
    let last = el.scrollTop, acc = 0, raf = 0;
    const set = (k, v) => { if (root.dataset[k] !== v) root.dataset[k] = v; };
    const tick = () => {
      raf = 0;
      fitCols();
      const y = el.scrollTop;
      const dy = y - last; last = y;
      acc = Math.sign(dy) === Math.sign(acc) ? acc + dy : dy;
      if (y < 140) { if (root.dataset.topbar === '1') home(); else if (root.dataset.topbar !== 'home') set('topbar', '0'); }
      else if (acc > 12) set('topbar', '0');
      else if (acc < -14) set('topbar', '1');
    };
    // Back at the top: the pill shrinks into a little ball and pops up out of sight.
    let homeT = 0;
    const home = () => {
      const pill = document.querySelector('.top-bar-pill');
      if (pill) { const r = pill.getBoundingClientRect(); root.style.setProperty('--ball', String(Math.min(1, r.height / Math.max(1, r.width)))); }
      set('topbar', 'home');
      clearTimeout(homeT);
      homeT = setTimeout(() => { if (root.dataset.topbar === 'home') set('topbar', '0'); }, 640);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    el.addEventListener('scroll', on, { passive: true });
    return () => { el.removeEventListener('scroll', on); cancelAnimationFrame(raf); set('topbar', '0'); };
  }, [onboarded]);
  // Follow the phone's day/night setting live when the theme is "System".
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    if (!mq) return undefined;
    const on = () => applyTheme(lookSettings(getState().settings));
    mq.addEventListener?.('change', on);
    document.addEventListener('visibilitychange', on);
    return () => { mq.removeEventListener?.('change', on); document.removeEventListener('visibilitychange', on); };
  }, []);
  useEffect(() => { applyMotion(settings.motion); }, [settings.motion]);
  // Tablets & unfolded phones: each column scrolls on its own ('split', default) or the page scrolls as one ('classic').
  useEffect(() => { document.documentElement.dataset.colscroll = settings.colScroll === 'classic' ? 'classic' : 'split'; fitCols(); }, [settings.colScroll]);
  useEffect(() => { initWidgets((s) => quickCatalog(s)); }, []);
  // Birthday / Christmas / Easter reminders: refresh once a day-ish and whenever the app opens.
  useEffect(() => {
    const go = () => { if (!document.hidden) scheduleOccasionReminders(getState()); };
    const t = setTimeout(go, 2500);
    document.addEventListener('visibilitychange', go);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', go); };
  }, []);

  const order = ['today', ...PAGES.map((p) => p.id), 'more'];
  const go = (id) => {
    if (!SCREENS[id]) return;
    fromMore.current = tabRef.current === 'more' && !tabs.some((t) => t.id === id);
    const from = order.indexOf(tabRef.current), to = order.indexOf(id);
    setPrev(to > from ? 'right' : 'left');
    setTab(id);
    scroller.current?.scrollTo({ top: 0 });
    requestAnimationFrame(() => requestAnimationFrame(fitCols)); setTimeout(fitCols, 450);
    document.documentElement.dataset.topbar = '0';
  };

  // Android back button: close sheet → back to More (if opened from there) → Today → exit
  setNavigator(go);
  useEffect(() => {
    if (!isNative) return;
    const h = CapApp.addListener('backButton', () => {
      if (hasOpenSheet()) closeSheet();
      else if (runBack()) { /* closed a full-screen layer */ }
      else if (fromMore.current) go('more');
      else if (tabRef.current !== 'today') go('today');
      else CapApp.exitApp();
    });
    return () => { h.then((x) => x.remove()); };
  }, []);

  const Active = SCREENS[tab] || TodayScreen;
  return (
    <>
      <Glow />
      {!onboarded ? <Onboarding /> : (
        <>
          <TopBar onTop={() => scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })} />
          <main class="scroller" ref={scroller}>
            <div class={`page slide-${prev || 'none'}`} key={`${tab}-${childId}`}><Active go={go} /></div>
          </main>
          <TabBar tab={tab} setTab={go} tabs={tabs} />
        </>
      )}
      {onboarded && <UpdatePrompt />}
      {onboarded && <SleepModeHost />}
      {onboarded && <MomentViewerHost />}
      {onboarded && <StoryHost />}
      <SheetHost />
    </>
  );
}

// Compact header that slides in when scrolling back up: child, age and settings always within reach.
function TopBar({ onTop }) {
  const baby = useStore((s) => s.baby);
  const swipe = useChildSwipe();
  return (
    <div class="top-bar" aria-hidden="false">
      <div class="top-bar-pill">
        <button type="button" class="tb-kid" onClick={openChildren} {...swipe}>
          <Avatar child={baby} size={28} ring />
          <span class="tb-name">{baby.name || 'Little one'}</span>
          {baby.birth && <span class="tb-age">{fmtAge(baby.birth)}</span>}
        </button>
        <button type="button" class="tb-up" aria-label="Back to top" onClick={onTop}>↑</button>
      </div>
    </div>
  );
}
