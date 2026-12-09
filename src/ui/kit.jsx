import { useEffect, useRef, useState, useLayoutEffect } from 'preact/hooks';
import { haptic } from '../lib/native.js';

// ---------------- tiny global UI bus: sheets & toasts ----------------
const uiListeners = new Set();
let sheets = [];
let toasts = [];
const emit = () => uiListeners.forEach((l) => l());

export function openSheet(render, opts = {}) {
  const id = Math.random().toString(36).slice(2);
  sheets = [...sheets, { id, render, opts, closing: false }];
  haptic('light');
  emit();
  return id;
}
export function closeSheet(id) {
  const target = id ? sheets.find((s) => s.id === id) : sheets[sheets.length - 1];
  if (!target || target.closing) return;
  target.closing = true;
  sheets = [...sheets];
  emit();
  setTimeout(() => { sheets = sheets.filter((s) => s !== target); emit(); }, 320);
}
export function closeAllSheets() {
  sheets.forEach((s) => { if (!s.closing) closeSheet(s.id); });
}
export const hasOpenSheet = () => sheets.some((s) => !s.closing);

/** toast('Saved') or toast('Deleted', 'ok', { label: 'Undo', run: () => … }) – toasts with an action stay up longer. */
export function toast(text, kind = 'ok', action = null) {
  const id = Math.random().toString(36).slice(2);
  toasts = [...toasts, { id, text, kind, action }];
  emit();
  const life = action ? 6000 : 2200;
  setTimeout(() => { toasts = toasts.map((t) => (t.id === id ? { ...t, out: true } : t)); emit(); }, life);
  setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); emit(); }, life + 400);
}
function runToastAction(t) {
  toasts = toasts.filter((x) => x.id !== t.id); emit();
  t.action.run();
}

function useUiBus() {
  const [, f] = useState(0);
  useEffect(() => { const l = () => f((n) => n + 1); uiListeners.add(l); return () => uiListeners.delete(l); }, []);
}

export function SheetHost() {
  useUiBus();
  // Lets CSS freeze the moving background while a sheet is up.
  document.documentElement.dataset.sheet = sheets.length ? '1' : '0';
  return (
    <>
      {sheets.map((s, i) => (
        <SheetFrame key={s.id} sheet={s} depth={sheets.length - 1 - i} />
      ))}
      <div class="toasts">
        {toasts.map((t) => (
          <div key={t.id} class={`toast glass ${t.kind} ${t.out ? 'out' : ''} ${t.action ? 'has-action' : ''}`}>
            {t.text}
            {t.action && <button type="button" class="toast-action" onClick={() => runToastAction(t)}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </>
  );
}

function SheetFrame({ sheet, depth }) {
  const panel = useRef();
  const drag = useRef(null);
  const [dy, setDy] = useState(0);
  const close = () => closeSheet(sheet.id);

  const onDown = (e) => {
    drag.current = { y: e.clientY, t: Date.now() };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const d = e.clientY - drag.current.y;
    setDy(d > 0 ? d : d / 6);
  };
  const onUp = (e) => {
    if (!drag.current) return;
    const d = e.clientY - drag.current.y;
    const v = d / Math.max(1, Date.now() - drag.current.t);
    drag.current = null;
    if (d > 120 || v > 0.8) close();
    setDy(0);
  };

  return (
    <div class={`sheet-wrap ${sheet.closing ? 'closing' : ''}`} style={{ zIndex: 100 + (10 - depth) }}>
      <div class="sheet-backdrop" onClick={close} />
      <div
        ref={panel}
        class={`sheet glass-strong ${dy ? 'dragging' : ''}`}
        style={dy ? { transform: `translateY(${dy}px)` } : undefined}
        role="dialog"
      >
        <div class="sheet-grab" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span />
        </div>
        {sheet.opts.title && (
          <div class="sheet-head">
            <h2>{sheet.opts.title}</h2>
            <button class="icon-btn" onClick={close} aria-label="Close">✕</button>
          </div>
        )}
        <div class="sheet-body">{sheet.render({ close })}</div>
      </div>
    </div>
  );
}

// ---------------- primitives ----------------
export function Card({ children, class: cls = '', style, onClick, delay = 0 }) {
  return (
    <div class={`card glass pop-in ${onClick ? 'pressable' : ''} ${cls}`} style={{ '--d': `${delay}ms`, ...style }} onClick={onClick}>
      {children}
    </div>
  );
}

export function Btn({ children, kind = 'primary', onClick, class: cls = '', disabled, type = 'button', style }) {
  return (
    <button
      type={type}
      class={`btn btn-${kind} ${cls}`}
      disabled={disabled}
      style={style}
      onClick={(e) => { haptic(kind === 'danger' ? 'medium' : 'light'); onClick?.(e); }}
    >
      {children}
    </button>
  );
}

export function Segmented({ options, value, onChange, small }) {
  const ref = useRef();
  const [thumb, setThumb] = useState(null);
  const idx = options.findIndex((o) => (o.value ?? o) === value);
  useLayoutEffect(() => {
    const el = ref.current?.children[idx + 1];
    if (el) setThumb({ left: el.offsetLeft, width: el.offsetWidth });
  }, [idx, options.length]);
  return (
    <div class={`segmented ${small ? 'small' : ''}`} ref={ref}>
      <div class="seg-thumb" style={thumb ? { transform: `translateX(${thumb.left}px)`, width: `${thumb.width}px` } : { opacity: 0 }} />
      {options.map((o) => {
        const v = o.value ?? o, l = o.label ?? o;
        return (
          <button type="button" key={v} class={v === value ? 'on' : ''} onClick={() => { haptic('light'); onChange(v); }}>
            {o.icon && <span class="seg-ico">{o.icon}</span>}{l}
          </button>
        );
      })}
    </div>
  );
}

export function Chips({ options, value, onChange, multi, render }) {
  const sel = multi ? new Set(value || []) : null;
  const isOn = (v) => (multi ? sel.has(v) : v === value);
  const toggle = (v) => {
    haptic('light');
    if (!multi) return onChange(v === value ? null : v);
    const next = new Set(sel);
    next.has(v) ? next.delete(v) : next.add(v);
    onChange([...next]);
  };
  return (
    <div class="chips">
      {options.map((o) => {
        const v = o.value ?? o;
        return (
          <button type="button" key={v} class={`chip ${isOn(v) ? 'on' : ''}`} onClick={() => toggle(v)}>
            {render ? render(o, isOn(v)) : o.label ?? o}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, children, hint }) {
  return (
    <div class="field">
      {label && <span class="field-label">{label}</span>}
      {children}
      {hint && <span class="field-hint">{hint}</span>}
    </div>
  );
}

export function Stepper({ value, onChange, step = 5, min = 0, max = 9999, unit, decimals = 0 }) {
  const timer = useRef();
  const v = Number(value) || 0;
  const set = (n) => onChange(+Math.min(max, Math.max(min, n)).toFixed(decimals));
  const hold = (d) => {
    set(v + d); haptic('light');
    let cur = v + d, speed = 260;
    const tick = () => { cur = Math.min(max, Math.max(min, cur + d)); onChange(+cur.toFixed(decimals)); speed = Math.max(50, speed * 0.8); timer.current = setTimeout(tick, speed); };
    timer.current = setTimeout(tick, 420);
  };
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  return (
    <div class="stepper">
      <button type="button" onPointerDown={() => hold(-step)} onPointerUp={stop} onPointerLeave={stop} aria-label="decrease">−</button>
      <div class="stepper-val">
        <input type="number" inputMode="decimal" value={value} onInput={(e) => onChange(e.currentTarget.value)} />
        {unit && <span>{unit}</span>}
      </div>
      <button type="button" onPointerDown={() => hold(step)} onPointerUp={stop} onPointerLeave={stop} aria-label="increase">+</button>
    </div>
  );
}

export function Toggle({ value, onChange, label, sub }) {
  return (
    <button type="button" class="toggle-row" onClick={() => { haptic('light'); onChange(!value); }}>
      <span class="toggle-text"><span>{label}</span>{sub && <small>{sub}</small>}</span>
      <span class={`switch ${value ? 'on' : ''}`}><span /></span>
    </button>
  );
}

export function Ring({ progress = 0, size = 64, stroke = 7, color = 'var(--accent)', children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div class="ring" style={{ width: `${size}px`, height: `${size}px` }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--track)" stroke-width={stroke} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} stroke-width={stroke} fill="none" stroke-linecap="round"
          stroke-dasharray={c} stroke-dashoffset={c * (1 - Math.max(0, Math.min(1, progress)))}
          style={{ transition: 'stroke-dashoffset 900ms var(--spring-soft)' }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div class="ring-inner">{children}</div>
    </div>
  );
}

export function Stat({ label, value, sub, color }) {
  return (
    <div class="stat">
      <div class="stat-val" style={color ? { color } : undefined}>{value}</div>
      <div class="stat-label">{label}</div>
      {sub && <div class="stat-sub">{sub}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }) {
  return (
    <div class="section-title">
      <h3>{children}</h3>
      {action}
    </div>
  );
}

export function Empty({ icon = '🌙', text, action }) {
  return (
    <div class="empty pop-in">
      <div class="empty-ico float">{icon}</div>
      <p>{text}</p>
      {action}
    </div>
  );
}

// Animated SVG bar chart. data: [{label, values:[n,...]}], colors per stacked series.
export function Bars({ data, colors, height = 120, format = (v) => v, highlightLast = true }) {
  const [grown, setGrown] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setGrown(true)); return () => cancelAnimationFrame(t); }, []);
  const totals = data.map((d) => d.values.reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals);
  return (
    <div class="bars" style={{ height: `${height}px` }}>
      {data.map((d, i) => (
        <div class={`bar-col ${highlightLast && i === data.length - 1 ? 'today' : ''}`} key={i}>
          <div class="bar-val">{totals[i] ? format(totals[i]) : ''}</div>
          <div class="bar-stack" style={{ height: grown ? `${(totals[i] / max) * 100}%` : '0%', transitionDelay: `${i * 45}ms` }}>
            {d.values.map((v, j) => (
              <div key={j} class="bar-seg" style={{ flexGrow: totals[i] ? v / totals[i] : 0, background: colors[j] }} />
            ))}
          </div>
          <div class="bar-label">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

// Line chart for temperature etc. points: [{x, y}]
export function LineChart({ points, height = 150, yMin, yMax, bands = [], format = (v) => v, color = 'var(--accent)' }) {
  const w = 320, h = height, pad = 26;
  if (points.length === 0) return null;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 1);
  const lo = yMin ?? Math.min(...ys) - 0.5, hi = yMax ?? Math.max(...ys) + 0.5;
  const X = (x) => pad + ((x - x0) / (x1 - x0)) * (w - pad * 1.5);
  const Y = (y) => h - pad + -((y - lo) / (hi - lo)) * (h - pad * 1.6);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  return (
    <svg class="linechart" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ height: `${height}px` }}>
      {bands.map((b, i) => (
        <g key={i}>
          <rect x={pad} width={w - pad * 1.5} y={Y(Math.min(hi, b.to))} height={Math.max(0, Y(Math.max(lo, b.from)) - Y(Math.min(hi, b.to)))} fill={b.color} opacity="0.13" />
          <text x={w - pad / 2 - 2} y={Y(Math.max(lo, b.from)) - 3} class="band-label" text-anchor="end">{b.label}</text>
        </g>
      ))}
      <path d={path} fill="none" stroke={color} stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" class="draw-line" />
      {points.map((p, i) => (
        <g key={i} class="pt" style={{ animationDelay: `${300 + i * 60}ms` }}>
          <circle cx={X(p.x)} cy={Y(p.y)} r="4.5" fill={p.color || color} stroke="var(--bg)" stroke-width="1.5" />
          {i === points.length - 1 && <text x={X(p.x)} y={Y(p.y) - 9} text-anchor="middle" class="pt-label">{format(p.y)}</text>}
        </g>
      ))}
    </svg>
  );
}

// 24-hour ribbon showing when events happen (sleep blocks & feed ticks)
export function DayRibbon({ blocks = [], ticks = [], dayStart }) {
  const pct = (t) => Math.max(0, Math.min(100, ((t - dayStart) / 864e5) * 100));
  return (
    <div class="ribbon">
      {blocks.map((b, i) => (
        <div key={i} class={`rib-block ${b.kind}`} style={{ left: `${pct(b.start)}%`, width: `${Math.max(0.6, pct(b.end) - pct(b.start))}%`, animationDelay: `${i * 30}ms` }} />
      ))}
      {ticks.map((t, i) => <div key={`t${i}`} class={`rib-tick ${t.kind}`} style={{ left: `${pct(t.t)}%`, animationDelay: `${i * 30}ms` }} />)}
      <div class="rib-now" style={{ left: `${pct(Date.now())}%` }} />
    </div>
  );
}

/** Re-renders every `ms`, and always returns the real current time – never a stale tick, so something
 *  logged "now" (a dose, a feed) shows straight away instead of looking like it's in the future. */
export function useNow(ms = 1000) {
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), ms); return () => clearInterval(t); }, [ms]);
  return Date.now();
}

export function Confirm({ text, confirmLabel = 'Delete', onConfirm, close }) {
  return (
    <div class="confirm">
      <p>{text}</p>
      <div class="row gap">
        <Btn kind="ghost" onClick={close}>Cancel</Btn>
        <Btn kind={confirmLabel === 'Delete' ? 'danger' : 'primary'} onClick={() => { onConfirm(); close(); }}>{confirmLabel}</Btn>
      </div>
    </div>
  );
}

export function confirmDelete(text, onConfirm, confirmLabel = 'Delete') {
  openSheet(({ close }) => <Confirm text={text} confirmLabel={confirmLabel} onConfirm={onConfirm} close={close} />, { title: 'Are you sure?' });
}
