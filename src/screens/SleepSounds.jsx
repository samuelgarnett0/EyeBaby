// Sleep sounds player (Sleep tab) and a little "now playing" pill for the home screen.
import { useEffect, useState } from 'preact/hooks';
import { ProPill, openPro } from '../ui/pro.jsx';
import { useIsPro, FREE_SOUNDS } from '../lib/pro.js';
import { SOUNDS, TIMERS, soundState, onSound, toggleSound, stopSound, setVolume, setSoundTimer } from '../lib/sounds.js';
import { Card, SectionTitle, useNow } from '../ui/kit.jsx';
import { haptic } from '../lib/native.js';
import { fmtClock } from '../lib/format.js';
import { openSleepMode } from './SleepMode.jsx';

export function useSound() {
  const [s, set] = useState(soundState());
  useEffect(() => onSound((x) => set({ ...x })), []);
  return s;
}

const Eq = () => <span class="eq" aria-hidden="true"><i /><i /><i /></span>;

export function SleepSoundsCard() {
  const s = useSound();
  const now = useNow(1000);
  const [open, setOpen] = useState(!!s.id);
  const pro = useIsPro();
  const playing = SOUNDS.find((x) => x.id === s.id);
  return (
    <Card class={`sounds-card ${s.id ? 'glow-card' : ''}`}>
      <SectionTitle action={<button type="button" class="link small" onClick={() => setOpen(!open)}>{open ? 'Less' : 'All sounds'}</button>}>
        Sleep sounds {playing && <span class="muted small">{playing.label}{s.endsAt ? ` · ${fmtClock(Math.max(0, s.endsAt - now))} left` : ''}</span>}
      </SectionTitle>
      <div class={`sound-grid ${open ? 'open' : ''}`}>
        {(open ? SOUNDS : SOUNDS.filter((x) => ['white', 'shush', 'rain', 'heart'].includes(x.id) || x.id === s.id || x.id === s.last).slice(0, 4)).map((x, i) => (
          <button key={x.id} type="button" class={`sound glass pop-in ${s.id === x.id ? 'on' : ''}`} style={{ '--d': `${i * 30}ms` }}
            onClick={() => { if (!pro && !FREE_SOUNDS.includes(x.id)) { openPro('All sleep sounds'); return; } haptic('light'); toggleSound(x.id); }} aria-pressed={s.id === x.id}>
            {!pro && !FREE_SOUNDS.includes(x.id) && <ProPill class="corner" />}
            <span class="sound-ico">{x.icon}</span>
            <b>{x.label}</b>
            {open && <small>{x.sub}</small>}
            {s.id === x.id && <Eq />}
          </button>
        ))}
      </div>
      <div class="sound-controls">
        <span class="sound-vol-ico">🔈</span>
        <input type="range" class="range grow" min="0.05" max="1" step="0.01" value={s.volume} aria-label="Volume" onInput={(e) => setVolume(+e.currentTarget.value)} />
        <span class="sound-vol-ico">🔊</span>
      </div>
      <div class="row gap sound-timer">
        <span class="muted small">Fade out after</span>
        <div class="chips">
          {TIMERS.map((t) => <button key={t.value} type="button" class={`chip ${s.minutes === t.value ? 'on' : ''}`} onClick={() => { haptic('light'); setSoundTimer(t.value); }}>{t.label}</button>)}
        </div>
      </div>
      <button type="button" class="sleep-mode-btn" onClick={openSleepMode}>🌙 Sleep mode <span class="muted small">black screen, night clock, quick buttons</span></button>
      {open && <p class="muted small">Keep it quieter than a shower (about half volume on most phones) and the phone away from the cot. In the app, sounds keep playing with the screen off. Stop them from the notification or here.</p>}
    </Card>
  );
}

export function SoundMini() {
  const s = useSound();
  const now = useNow(1000);
  if (!s.id) return null;
  const x = SOUNDS.find((y) => y.id === s.id);
  return (
    <div class="sound-mini glass pop-in">
      <span class="sound-ico">{x?.icon}</span>
      <span class="row-main"><b>{x?.label}</b><span class="row-sub">{s.endsAt ? `fades in ${fmtClock(Math.max(0, s.endsAt - now))}` : 'playing'}</span></span>
      <Eq />
      <button type="button" class="mini-btn" onClick={openSleepMode} aria-label="Sleep mode">🌙</button>
      <button type="button" class="mini-btn" onClick={() => { haptic('light'); stopSound(); }}>Stop</button>
    </div>
  );
}
