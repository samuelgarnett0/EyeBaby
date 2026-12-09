import { isPro, FREE_SOUNDS } from './pro.js';
// Sleep sounds, generated live with Web Audio – no downloads, no files, loop forever.
// White / pink / brown noise, rain, waves, shushing, heartbeat, fan and "womb".

export const SOUNDS = [
  { id: 'white', icon: '🤍', label: 'White noise', sub: 'Bright and steady' },
  { id: 'pink', icon: '🩷', label: 'Pink noise', sub: 'Softer, balanced' },
  { id: 'brown', icon: '🤎', label: 'Brown noise', sub: 'Deep rumble' },
  { id: 'rain', icon: '🌧️', label: 'Rain', sub: 'Gentle shower' },
  { id: 'waves', icon: '🌊', label: 'Waves', sub: 'Slow sea swell' },
  { id: 'shush', icon: '🤫', label: 'Shush', sub: 'Rhythmic shushing' },
  { id: 'heart', icon: '💗', label: 'Heartbeat', sub: 'Calm 70 bpm' },
  { id: 'womb', icon: '🫄', label: 'Womb', sub: 'Muffled + heartbeat' },
  { id: 'fan', icon: '🌀', label: 'Fan', sub: 'Low whirr' },
];

export const TIMERS = [
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 45, label: '45m' },
  { value: 60, label: '1h' },
  { value: 0, label: '∞' },
];

let ctx = null;
let master = null;
let nodes = [];
let timers = [];
let fadeTimer = null;
const buffers = {};
let state = { id: null, endsAt: null, volume: 0.6, minutes: 45 };
const subs = new Set();
const emit = () => subs.forEach((f) => f(state));
export const soundState = () => state;
export function onSound(fn) { subs.add(fn); return () => subs.delete(fn); }

try {
  const saved = JSON.parse(localStorage.getItem('eb-sounds') || '{}');
  if (saved.volume != null) state.volume = saved.volume;
  if (saved.minutes != null) state.minutes = saved.minutes;
  if (saved.last) state.last = saved.last;
} catch { /* ignore */ }
const persist = () => { try { localStorage.setItem('eb-sounds', JSON.stringify({ volume: state.volume, minutes: state.minutes, last: state.last })); } catch { /* ignore */ } };

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// 6 s of noise, looped. Colour shapes the spectrum.
function noise(colour) {
  if (buffers[colour]) return buffers[colour];
  const len = ctx.sampleRate * 6;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (colour === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else if (colour === 'brown') {
        last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5;
      } else d[i] = w * 0.5;
    }
    // smooth the loop seam
    const fade = 2000;
    for (let i = 0; i < fade; i++) { const k = i / fade; d[len - fade + i] = d[len - fade + i] * (1 - k) + d[i] * k; }
  }
  buffers[colour] = buf;
  return buf;
}

function src(colour) {
  const s = ctx.createBufferSource();
  s.buffer = noise(colour);
  s.loop = true;
  s.loopStart = 2000 / ctx.sampleRate;
  s.start(ctx.currentTime, Math.random() * 3);
  nodes.push(s);
  return s;
}
const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; nodes.push(g); return g; };
const filter = (type, f, q = 0.7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; nodes.push(x); return x; };
function lfo(rate, depth, target) {
  const o = ctx.createOscillator(); o.frequency.value = rate;
  const g = gain(depth); o.connect(g).connect(target); o.start(); nodes.push(o);
}
function chain(...xs) { for (let i = 0; i < xs.length - 1; i++) xs[i].connect(xs[i + 1]); return xs[xs.length - 1]; }

// lub-dub, scheduled a little ahead so it keeps time
function heartbeat(out, bpm = 70, level = 1) {
  const beat = 60 / bpm;
  let next = ctx.currentTime + 0.1;
  const thump = (t, f, v) => {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.14);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * level, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.25);
  };
  const plan = () => {
    while (next < ctx.currentTime + 1.5) { thump(next, 62, 0.9); thump(next + 0.28, 55, 0.6); next += beat; }
  };
  plan();
  timers.push(setInterval(plan, 500));
}

function build(id) {
  const out = gain(1);
  out.connect(master);
  switch (id) {
    case 'white': chain(src('white'), filter('lowpass', 9000), gain(0.55), out); break;
    case 'pink': chain(src('pink'), gain(1.1), out); break;
    case 'brown': chain(src('brown'), gain(1.1), out); break;
    case 'rain': {
      chain(src('pink'), filter('highpass', 500), filter('lowpass', 7000), gain(0.9), out);
      const patter = gain(0.25); chain(src('white'), filter('bandpass', 3500, 0.8), patter, out);
      lfo(0.13, 0.12, patter.gain);
      break;
    }
    case 'waves': {
      const g = gain(0.55); chain(src('brown'), filter('lowpass', 1100), g, out);
      lfo(0.085, 0.5, g.gain);
      const hiss = gain(0.12); chain(src('pink'), filter('highpass', 1500), hiss, out);
      lfo(0.085, 0.11, hiss.gain);
      break;
    }
    case 'shush': {
      const g = gain(0.35); chain(src('white'), filter('bandpass', 3000, 0.6), g, out);
      lfo(0.75, 0.34, g.gain);
      break;
    }
    case 'heart': { const f = filter('lowpass', 400); f.connect(out); heartbeat(f, 70, 1.2); break; }
    case 'womb': {
      chain(src('brown'), filter('lowpass', 350), gain(1.2), out);
      const hb = filter('lowpass', 300); hb.connect(out); heartbeat(hb, 72, 0.8);
      break;
    }
    case 'fan': {
      chain(src('brown'), filter('lowpass', 650), gain(1), out);
      chain(src('pink'), filter('bandpass', 1200, 1.2), gain(0.18), out);
      break;
    }
    default: break;
  }
}

function teardown() {
  timers.forEach(clearInterval); timers = [];
  nodes.forEach((n) => { try { n.stop?.(); } catch { /* not started */ } try { n.disconnect(); } catch { /* ignore */ } });
  nodes = [];
}

function ramp(to, secs) {
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(to, t + secs);
}

export function playSound(id, minutes = state.minutes) {
  if (!ensure()) return false;
  clearTimeout(fadeTimer);
  teardown();
  build(id);
  ramp(state.volume * state.volume, 2.5);
  state = { ...state, id, last: id, minutes, endsAt: minutes ? Date.now() + minutes * 60e3 : null };
  if (minutes) fadeTimer = setTimeout(() => stopSound(30), minutes * 60e3 - 30e3);
  persist(); emit();
  setMediaSession(id);
  return true;
}

export function stopSound(fadeSecs = 1.2) {
  clearTimeout(fadeTimer);
  if (!ctx || !state.id) { state = { ...state, id: null, endsAt: null }; emit(); return; }
  ramp(0, fadeSecs);
  const wasId = state.id;
  state = { ...state, id: null, endsAt: null };
  emit();
  fadeTimer = setTimeout(() => { if (!state.id) teardown(); }, fadeSecs * 1000 + 100);
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  return wasId;
}

export function toggleSound(id) {
  if (state.id === id) { stopSound(); return; }
  const want = id || state.last || 'white';
  playSound(isPro() || FREE_SOUNDS.includes(want) ? want : 'white');   // free: the last-played Pro sound falls back to white noise
}

export function setVolume(v) {
  state = { ...state, volume: v };
  if (ctx && state.id) ramp(v * v, 0.15);
  persist(); emit();
}

export function setSoundTimer(minutes) {
  state = { ...state, minutes };
  if (state.id) {
    clearTimeout(fadeTimer);
    state.endsAt = minutes ? Date.now() + minutes * 60e3 : null;
    if (minutes) fadeTimer = setTimeout(() => stopSound(30), minutes * 60e3 - 30e3);
  }
  persist(); emit();
}

function setMediaSession(id) {
  if (!('mediaSession' in navigator)) return;
  const s = SOUNDS.find((x) => x.id === id);
  try {
    navigator.mediaSession.metadata = new window.MediaMetadata({ title: s?.label || 'Sleep sounds', artist: 'everycoo' });
    navigator.mediaSession.playbackState = 'playing';
    navigator.mediaSession.setActionHandler('pause', () => stopSound());
    navigator.mediaSession.setActionHandler('stop', () => stopSound());
    navigator.mediaSession.setActionHandler('play', () => playSound(state.last || 'white'));
  } catch { /* not supported */ }
}
