import { useEffect, useRef, useState, useLayoutEffect } from 'preact/hooks';
import { haptic } from '../lib/native.js';
import { useCardSize } from './CardBoard.jsx';
import { lastNDays } from '../lib/stats.js';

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

// Bar chart that changes form with its card's size:
//   S – today's figure, the week's average and a tiny 7-day sparkline
//   M – the animated 7-day bar chart
//   L – a tracking graph: 4 weeks (when the card can give daily data) with a weekly average line, highs and the trend
// data: [{label, values:[n,...]}] (stacked series, colours per series), or perDay: ({start,end}) => [n,...] to let L look further back.
export function Bars({ data, perDay, colors, height = 120, format = (v) => v, highlightLast = true, names, unitLabel = 'a day' }) {
  const size = useCardSize();
  const d7 = data || lastNDays(7).map((d) => ({ label: d.label, values: perDay(d) }));
  if (size === 'compact') return <BarsMini data={d7} colors={colors} format={format} unitLabel={unitLabel} daily={!!perDay} />;
  if (size === 'big') {
    const long = perDay ? lastNDays(28).map((d) => ({ label: new Date(d.start).toLocaleDateString([], { day: 'numeric', month: 'short' }), values: perDay(d) })) : d7;
    return <TrendGraph data={long} colors={colors} format={format} names={names} unitLabel={unitLabel} daily={!!perDay} />;
  }
  return <BarsChart data={d7} colors={colors} height={height} format={format} highlightLast={highlightLast} />;
}

const totalOf = (d) => d.values.reduce((a, b) => a + (b || 0), 0);
const avgOf = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function BarsMini({ data, colors, format, unitLabel, daily }) {
  const totals = data.map(totalOf);
  const last = totals[totals.length - 1] || 0;
  const before = totals.slice(0, -1).filter((v, i, a) => v > 0 || a.slice(0, i).some((x) => x > 0));
  const avg = avgOf(before.length ? before : totals);
  const max = Math.max(1, ...totals);
  const diff = avg ? (last - avg) / avg : 0;
  return (
    <div class="bars-mini">
      <div class="bm-nums">
        <span class="bm-now"><b>{format(last)}</b><small>{daily ? 'today so far' : 'latest'}</small></span>
        <span class="bm-avg"><b>{avg ? format(avg) : '—'}</b><small>usual {unitLabel}</small></span>
        {avg > 0 && !daily && <span class={`bm-trend ${diff >= 0 ? 'up' : 'down'}`}>{diff >= 0 ? '▲' : '▼'} {Math.abs(Math.round(diff * 100))}%</span>}
      </div>
      <div class="bm-spark" aria-hidden="true">
        {data.map((d, i) => <i key={i} class={i === data.length - 1 ? 'now' : ''} style={{ height: `${Math.max(4, (totals[i] / max) * 100)}%`, background: colors[0] }} />)}
      </div>
    </div>
  );
}

function BarsChart({ data, colors, height, format, highlightLast }) {
  const [grown, setGrown] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setGrown(true)); return () => cancelAnimationFrame(t); }, []);
  const totals = data.map(totalOf);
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

/** The large form: a line per series over time, the rolling weekly average, and the numbers that matter for tracking. */
function TrendGraph({ data, colors, format, names, unitLabel, daily }) {
  const W = 340, H = 190, L = 40, R = 8, T = 12, B = 24;
  const totals = data.map(totalOf);
  // ignore the empty days before anything was logged
  const first = Math.max(0, totals.findIndex((v) => v > 0));
  const pts = data.slice(first), tot = totals.slice(first);
  if (!tot.some((v) => v > 0)) return <p class="muted small">Nothing logged yet. The graph fills in as you log.</p>;
  const n = pts.length;
  const multi = colors.length > 1 && pts.some((d) => d.values.filter((v) => v > 0).length > 1);
  const max = Math.max(1, ...tot) * 1.1;
  const X = (i) => L + (n === 1 ? (W - L - R) / 2 : (i / (n - 1)) * (W - L - R));
  const Y = (v) => T + (1 - v / max) * (H - T - B);
  const line = (vals) => vals.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const roll = tot.map((_, i) => avgOf(tot.slice(Math.max(0, i - 6), i + 1)));
  const area = `${line(tot)} L${X(n - 1).toFixed(1)},${Y(0)} L${X(0).toFixed(1)},${Y(0)} Z`;
  // finished days only for the averages: today is still going
  const done = daily ? tot.slice(0, -1) : tot;
  const last7 = avgOf(done.slice(-7)), prev7 = avgOf(done.slice(-14, -7));
  const change = prev7 ? (last7 - prev7) / prev7 : null;
  const hi = Math.max(...done.length ? done : tot), lo = Math.min(...(done.length ? done : tot).filter((v) => v > 0).concat(hi));
  const every = n > 14 ? 7 : n > 7 ? 2 : 1;
  const gid = `tg${colors[0].replace(/[^a-z0-9]/gi, '')}`;
  return (
    <div class="trend">
      <svg class="trend-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Trend graph">
        <defs><linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color={colors[0]} stop-opacity="0.35" /><stop offset="1" stop-color={colors[0]} stop-opacity="0" /></linearGradient></defs>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={Y(max * f / 1.1)} y2={Y(max * f / 1.1)} class="tg-grid" />
            <text x={L - 6} y={Y(max * f / 1.1) + 3.5} text-anchor="end" class="tg-axis">{format(max * f / 1.1)}</text>
          </g>
        ))}
        {!multi && <path d={area} fill={`url(#${gid})`} />}
        {multi
          ? <>{colors.map((c, j) => <path key={j} d={line(pts.map((d) => d.values[j] || 0))} fill="none" stroke={c} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" class="draw-line" />)}<path d={line(tot)} fill="none" class="tg-total" /></>
          : <path d={line(tot)} fill="none" stroke={colors[0]} stroke-width="2" stroke-linejoin="round" class="draw-line" opacity="0.7" />}
        {n > 3 && <path d={line(roll)} fill="none" class="tg-avg" />}
        {tot.map((v, i) => (i === n - 1 ? <circle key={i} cx={X(i)} cy={Y(v)} r="4.5" fill={multi ? 'var(--text)' : colors[0]} stroke="var(--bg)" stroke-width="1.5" /> : null))}
        {pts.map((d, i) => ((n - 1 - i) % every === 0 ? <text key={i} x={X(i)} y={H - 6} text-anchor="middle" class="tg-axis">{d.label}</text> : null))}
      </svg>
      <div class="legend tg-legend">
        {multi && names && colors.map((c, j) => <span key={j}><i style={{ background: c }} />{names[j]}</span>)}
        {multi && <span><i class="tg-total-key" />total</span>}
        {n > 3 && <span><i class="tg-avg-key" />weekly average</span>}
      </div>
      <div class="tg-stats">
        <span><b>{format(last7)}</b><small>{daily ? `avg ${unitLabel}, last 7 days` : 'recent average'}</small></span>
        {change != null && <span class={change >= 0 ? 'up' : 'down'}><b>{change >= 0 ? '▲' : '▼'} {Math.abs(Math.round(change * 100))}%</b><small>vs the week before</small></span>}
        <span><b>{format(hi)}</b><small>highest</small></span>
        <span><b>{format(lo)}</b><small>lowest</small></span>
      </div>
    </div>
  );
}

// Line chart for temperature etc. points: [{x, y}]
export function LineChart({ points, height: h0 = 150, yMin, yMax, bands = [], format = (v) => v, color = 'var(--accent)' }) {
  const size = useCardSize();
  const height = size === 'compact' ? Math.round(h0 * 0.55) : size === 'big' ? Math.round(h0 * 1.5) : h0;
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
