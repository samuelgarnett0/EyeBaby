// Sleep mode: a true-black night screen with a dim clock, the sleep sound and a few big quick actions.
// The screen stays on (black pixels cost almost nothing on OLED) and the controls fade after a while.
// On a folding phone in tent mode it splits: an ambient glow on one half, the clock on the other.
import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore, getState, updateSettings } from '../lib/store.js';
import { fmtDur } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { useNow } from '../ui/kit.jsx';
import { useIsPro } from '../lib/pro.js';
import { ProPill, openPro } from '../ui/pro.jsx';
import { SOUNDS, toggleSound, stopSound } from '../lib/sounds.js';
import { useSound } from './SleepSounds.jsx';
import { quickCatalog } from './Today.jsx';
import { feedMethods } from '../lib/feedMethods.js';
import { onBack } from '../lib/nav.js';

export const NIGHT_COLOURS = [
  { id: 'red', c: '#ff5a4f', label: 'Red' },
  { id: 'amber', c: '#ffb347', label: 'Amber' },
  { id: 'moon', c: '#e8e4d8', label: 'Moon' },
  { id: 'lavender', c: '#b8a6ff', label: 'Lavender' },
  { id: 'teal', c: '#5fe0d0', label: 'Teal' },
  { id: 'pink', c: '#ff8fc1', label: 'Pink' },
];

let open = false;
const subs = new Set();
const set = (v) => { open = v; subs.forEach((f) => f(v)); };
export const openSleepMode = () => { haptic('light'); set(true); };
export const closeSleepMode = () => set(false);

/** Mount once at the app root. */
export function SleepModeHost() {
  const [o, setO] = useState(open);
  useEffect(() => { subs.add(setO); return () => subs.delete(setO); }, []);
  return o ? <SleepMode /> : null;
}

function useFoldSplit() {
  const q = () => {
    try {
      if (window.viewport?.segments?.length === 2) return true;
      return matchMedia('(vertical-viewport-segments: 2)').matches || matchMedia('(horizontal-viewport-segments: 2)').matches;
    } catch { return false; }
  };
  const [split, setSplit] = useState(q);
  useEffect(() => {
    const on = () => setSplit(q());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return split;
}

function Clock({ color, big }) {
  const now = useNow(1000);
  const st = getState().settings;
  const d = new Date(now);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  let ampm = '';
  if (st.clock === '12') { ampm = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; }
  return (
    <div class={`sm-clock ${big ? 'big' : ''}`} style={{ color }}>
      <span>{h}<i>:</i>{m}</span>{ampm && <small>{ampm}</small>}
      <div class="sm-date">{d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    </div>
  );
}

function Glows({ color }) {
  return (
    <div class="sm-glows" aria-hidden="true" style={{ '--c': color }}>
      <span class="g1" /><span class="g2" /><span class="g3" />
    </div>
  );
}

function SleepMode() {
  const s = useStore();
  const st = s.settings;
  const pro = useIsPro();
  const sound = useSound();
  const autoSplit = useFoldSplit();
  const now = useNow(15e3);
  const [awake, setAwake] = useState(true);
  const idle = useRef(null);
  const colour = NIGHT_COLOURS.find((c) => c.id === st.nightColour) || NIGHT_COLOURS[0];
  const glow = pro && st.nightGlow !== false;
  const split = st.nightSplit === 'on' || (st.nightSplit !== 'off' && autoSplit);
  const [picker, setPicker] = useState(false);

  // keep the screen on while sleep mode is open
  useEffect(() => {
    let lock = null;
    const get = () => navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    get();
    const vis = () => { if (!document.hidden) get(); };
    document.addEventListener('visibilitychange', vis);
    const back = (e) => { if (e.key === 'Escape') closeSleepMode(); };
    window.addEventListener('keydown', back);
    const unBack = onBack(closeSleepMode);
    return () => { unBack(); lock?.release?.(); document.removeEventListener('visibilitychange', vis); window.removeEventListener('keydown', back); };
  }, []);

  // controls fade to almost nothing after 12 s without a touch
  const poke = () => {
    setAwake(true);
    clearTimeout(idle.current);
    idle.current = setTimeout(() => { setAwake(false); setPicker(false); }, 12e3);
  };
  useEffect(() => { poke(); return () => clearTimeout(idle.current); }, []);

  const asleep = s.sleeps.find((x) => !x.end);
  const lastWake = s.sleeps.filter((x) => x.end).sort((a, b) => b.end - a.end)[0];
  const status = asleep ? `Asleep for ${fmtDur(now - asleep.start)}` : lastWake ? `Awake for ${fmtDur(now - lastWake.end)}` : '';
  const cat = quickCatalog(s);
  const fm = feedMethods(s);
  const feedKey = fm.breast ? 'breast' : fm.bottle ? 'bottle' : 'solids';
  const actions = [feedKey, 'nappy', 'sleep', 'meds'].map((k) => cat[k] && { k, ...cat[k] }).filter(Boolean);
  const playing = SOUNDS.find((x) => x.id === sound.id);
  const tap = (fn) => (e) => { e.stopPropagation(); haptic('light'); poke(); fn(); };

  const front = (
    <div class={`sm-front ${st.nightFlip ? 'flip' : ''}`}>
      <Clock color={colour.c} big={!split} />
      {status && <div class="sm-status" style={{ color: colour.c }}>{s.baby.name ? `${s.baby.name} · ` : ''}{status}</div>}
      <div class="sm-controls">
        <div class="sm-actions">
          {actions.map((a) => (
            <button type="button" key={a.k} class="sm-act" style={{ '--c': colour.c }} onClick={tap(a.run)}>
              <span>{a.icon}</span><small>{a.label}</small>
            </button>
          ))}
        </div>
        <button type="button" class="sm-sound" style={{ '--c': colour.c }} onClick={tap(() => (sound.id ? stopSound() : toggleSound()))}>
          {playing ? <>{playing.icon} {playing.label} · tap to stop</> : <>🎶 Play {SOUNDS.find((x) => x.id === sound.last)?.label || 'white noise'}</>}
        </button>
        <div class="sm-tools">
          <button type="button" onClick={tap(() => setPicker(!picker))} aria-label="Colour"><i class="sm-dot" style={{ background: colour.c }} /> Colour</button>
          <button type="button" onClick={tap(() => (pro ? updateSettings({ nightGlow: !glow }) : openPro('Sleep mode glow')))}>✨ Glow {pro ? (glow ? 'on' : 'off') : <ProPill />}</button>
          <button type="button" onClick={tap(() => updateSettings({ nightSplit: split ? 'off' : 'on' }))}>📖 {split ? 'One screen' : 'Fold split'}</button>
          {split && <button type="button" onClick={tap(() => updateSettings({ nightSwap: !st.nightSwap }))}>⇅ Swap</button>}
          <button type="button" onClick={tap(() => updateSettings({ nightFlip: !st.nightFlip }))}>↻ Flip</button>
          <button type="button" onClick={tap(closeSleepMode)}>✕ Exit</button>
        </div>
        {picker && (
          <div class="sm-colours">
            {NIGHT_COLOURS.map((c) => (
              <button type="button" key={c.id} class={c.id === colour.id ? 'on' : ''} style={{ background: c.c }} aria-label={c.label} onClick={tap(() => updateSettings({ nightColour: c.id }))} />
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div class={`sleep-mode ${awake ? 'awake' : 'dozing'} ${split ? 'split' : ''} ${st.nightSwap ? 'swap' : ''}`} onClick={poke} onTouchStart={poke}>
      {split ? (
        <>
          <div class="sm-half sm-glow-half">{glow ? <Glows color={colour.c} /> : <div class="sm-soft" style={{ '--c': colour.c }} />}</div>
          <div class="sm-hinge" />
          <div class="sm-half">{front}</div>
        </>
      ) : (
        <>
          {glow && <Glows color={colour.c} />}
          {front}
        </>
      )}
    </div>
  );
}
