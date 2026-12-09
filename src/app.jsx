import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { App as CapApp } from '@capacitor/app';
import { useStore, getState } from './lib/store.js';
import { applyTheme } from './lib/themes.js';
import { applyMotion, haptic, isNative } from './lib/native.js';
import { SheetHost, closeSheet, hasOpenSheet } from './ui/kit.jsx';
import { Icon } from './ui/icons.jsx';
import { TodayScreen } from './screens/Today.jsx';
import { FeedScreen } from './screens/Feed.jsx';
import { SleepScreen } from './screens/Sleep.jsx';
import { HealthScreen } from './screens/Health.jsx';
import { MilestonesScreen } from './screens/Milestones.jsx';
import { NappyScreen } from './screens/Nappy.jsx';
import { Onboarding } from './screens/Settings.jsx';

const TABS = [
  { id: 'today', label: 'Today', icon: 'today', C: TodayScreen },
  { id: 'feed', label: 'Feed', icon: 'feed', C: FeedScreen },
  { id: 'sleep', label: 'Sleep', icon: 'sleep', C: SleepScreen },
  { id: 'nappy', label: 'Nappy', icon: 'nappy', C: NappyScreen },
  { id: 'health', label: 'Health', icon: 'health', C: HealthScreen },
  { id: 'milestones', label: 'Moments', icon: 'star', C: MilestonesScreen },
];

function Glow() {
  return (
    <div class="ambient" aria-hidden="true">
      <span class="blob b1" /><span class="blob b2" /><span class="blob b3" /><span class="blob b4" />
      <div class="grain" />
    </div>
  );
}

function TabBar({ tab, setTab }) {
  const ref = useRef();
  const [ind, setInd] = useState(null);
  const [squish, setSquish] = useState(0);
  useLayoutEffect(() => {
    const measure = () => {
      const i = TABS.findIndex((t) => t.id === tab);
      const el = ref.current?.querySelectorAll('.tab')[i];
      if (el) setInd({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [tab]);
  return (
    <nav class="tabbar glass-strong" ref={ref}>
      {ind && <span class="tab-ind" key={squish} style={{ transform: `translateX(${ind.x}px)`, width: `${ind.w}px` }} />}
      {TABS.map((t) => (
        <button key={t.id} class={`tab ${tab === t.id ? 'on' : ''}`} onClick={() => { if (t.id !== tab) { haptic('light'); setSquish((n) => n + 1); setTab(t.id); } else document.querySelector('.scroller')?.scrollTo({ top: 0, behavior: 'smooth' }); }}>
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
  const [tab, setTab] = useState('today');
  const [prev, setPrev] = useState(null);
  const scroller = useRef();

  useEffect(() => { applyTheme(settings); }, [settings.glow, settings.theme, settings.glass, settings.glowIntensity]);
  // Follow the phone's day/night setting live when the theme is "System".
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    if (!mq) return undefined;
    const on = () => applyTheme(getState().settings);
    mq.addEventListener?.('change', on);
    document.addEventListener('visibilitychange', on);
    return () => { mq.removeEventListener?.('change', on); document.removeEventListener('visibilitychange', on); };
  }, []);
  useEffect(() => { applyMotion(settings.motion); }, [settings.motion]);

  const go = (id) => {
    const from = TABS.findIndex((t) => t.id === tab), to = TABS.findIndex((t) => t.id === id);
    setPrev(to > from ? 'right' : 'left');
    setTab(id);
    scroller.current?.scrollTo({ top: 0 });
  };

  // Android back button: close sheet → go to Today → exit
  const tabRef = useRef(tab); tabRef.current = tab;
  useEffect(() => {
    if (!isNative) return;
    const h = CapApp.addListener('backButton', () => {
      if (hasOpenSheet()) closeSheet();
      else if (tabRef.current !== 'today') go('today');
      else CapApp.exitApp();
    });
    return () => { h.then((x) => x.remove()); };
  }, []);

  const Active = TABS.find((t) => t.id === tab).C;
  return (
    <>
      <Glow />
      {!onboarded ? <Onboarding /> : (
        <>
          <main class="scroller" ref={scroller}>
            <div class={`page slide-${prev || 'none'}`} key={`${tab}-${childId}`}><Active /></div>
          </main>
          <TabBar tab={tab} setTab={go} />
        </>
      )}
      <SheetHost />
    </>
  );
}
