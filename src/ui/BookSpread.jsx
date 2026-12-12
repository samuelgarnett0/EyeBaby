// A picture book on a wide screen (unfolded foldables, tablets, phones on their side): the cover on its own,
// then two pages side by side. Pages turn like paper: grab a page and it follows your finger, curling as
// it lifts; let go past halfway (or flick) and it falls over, otherwise it springs back. Tapping the left or
// right of the screen turns back or forward.
import { useEffect, useRef, useState } from 'preact/hooks';
import { mediaUrl } from '../lib/media.js';
import { haptic } from '../lib/native.js';

export const spreadOf = (i) => (i <= 0 ? 0 : Math.ceil(i / 2));
export const firstOf = (s) => (s <= 0 ? 0 : 2 * s - 1);
const leftOf = (s) => (s <= 0 ? -1 : 2 * s - 1);
const rightOf = (s) => (s <= 0 ? 0 : 2 * s);

const STRIPS = 9;      // the turning page is made of thin strips, each bent a little more: that's the curl
const CURL = 4.2;      // degrees of bend between strips at the middle of a turn
const K = 0.00009;     // spring stiffness (per ms²)
const DAMP = 0.022;    // spring damping (per ms)

/** Whether a book should open as spreads in a stage this size. */
export function wantsSpread(w, h, ratio) {
  return w >= 600 && w >= 1.15 * h * ratio;
}

/** Resolves each page to something an <img>/background can show: a bundled file or a saved picture. */
function usePageUrls(pages) {
  const [urls, setUrls] = useState(() => pages.map((p) => p.src || null));
  useEffect(() => {
    let live = true;
    Promise.all(pages.map((p) => (p.src ? p.src : mediaUrl(p.img)))).then((u) => live && setUrls(u));
    return () => { live = false; };
  }, [pages]);
  return urls;
}

function Face({ url, w, h, x, back, shade }) {
  return (
    <div class={`bk-face ${back ? 'back' : ''}`} style={{ backgroundImage: url ? `url("${url}")` : 'none', backgroundSize: `${w}px ${h}px`, backgroundPosition: `${-x}px 0` }}>
      <i style={{ opacity: shade }} />
    </div>
  );
}

/** The turning page as a chain of strips hinged at the spine. dir 1 = turning forward (a right page), -1 = back. */
function Leaf({ dir, theta, front, back, W, H }) {
  const w = W / STRIPS;
  const lift = Math.sin((theta * Math.PI) / 180);
  const bend = CURL * lift;
  const base = theta - (bend * (STRIPS - 1)) / 2;
  const strip = (k) => {
    if (k >= STRIPS) return null;
    const a = k === 0 ? base : bend;
    // front shows this strip's slice of the page being lifted; back shows the matching slice of the page behind
    const fx = dir > 0 ? k * w : W - (k + 1) * w;
    const bx = dir > 0 ? W - (k + 1) * w : k * w;
    const along = k / (STRIPS - 1);
    return (
      <div key={k} class={`bk-strip ${dir > 0 ? 'fwd' : 'bwd'} ${k ? 'next' : ''}`} style={{ width: `${w + 0.6}px`, transform: `rotateY(${dir > 0 ? -a : a}deg)` }}>
        <Face url={front} w={W} h={H} x={fx} shade={lift * (0.08 + 0.22 * along)} />
        <Face url={back} w={W} h={H} x={bx} back shade={lift * (0.3 - 0.22 * along)} />
        {strip(k + 1)}
      </div>
    );
  };
  return <div class={`bk-leaf ${dir > 0 ? 'fwd' : 'bwd'}`} style={{ width: `${W}px`, height: `${H}px` }}>{strip(0)}</div>;
}

export function BookSpread({ pages, i, ratio, onPage, onTap }) {
  const box = useRef(null);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const urls = usePageUrls(pages);
  const total = spreadOf(pages.length - 1);
  const target = spreadOf(i);
  const [shown, setShown] = useState(target);
  const [flip, setFlip] = useState(null);          // { dir, theta }
  const anim = useRef(null);
  const drag = useRef(null);
  const sim = useRef({ theta: 0, v: 0 });

  useEffect(() => {
    const el = box.current?.parentElement;
    if (!el) return undefined;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const W = Math.floor(Math.min(r.width / 2, r.height * ratio));
      setSize({ W, H: Math.floor(W / ratio) });
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, [ratio]);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // turned from outside (arrows, narration): animate one spread at a time towards it
  useEffect(() => {
    if (target === shown || drag.current || anim.current) return;
    const dir = target > shown ? 1 : -1;
    sim.current = { theta: 0, v: 0.22 };
    run(dir, 180, false);
  }, [target, shown]);

  const canTurn = (dir) => (dir > 0 ? shown < total : shown > 0);

  /** Spring the page to `to` (0 or 180); landing on 180 completes the turn. */
  function run(dir, to, report = true) {
    cancelAnimationFrame(anim.current);
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(32, now - last); last = now;
      const s = sim.current;
      const a = -K * (s.theta - to) - DAMP * s.v;
      s.v += a * dt; s.theta += s.v * dt;
      if (to === 180 && s.theta >= 179.5) s.theta = 180;   // a page lies flat once it lands; no bouncing through the book
      if (s.theta < 0) { s.theta = 0; s.v = Math.abs(s.v) * 0.15; }
      setFlip({ dir, theta: s.theta });
      if (Math.abs(s.theta - to) < 0.4 && Math.abs(s.v) < 0.02 || s.theta === 180) {
        anim.current = null;
        setFlip(null);
        if (to === 180) {
          const next = shown + dir;
          setShown(next);
          haptic('light');
          if (report) onPage(dir > 0 ? firstOf(next) : firstOf(next));
        }
        return;
      }
      anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }

  const spineX = () => {
    const r = box.current.getBoundingClientRect();
    return r.left + r.width / 2;
  };

  const down = (e) => {
    if (anim.current) return;
    drag.current = { x0: e.clientX, y0: e.clientY, t0: e.timeStamp, dir: 0, pts: [[e.timeStamp, e.clientX]], id: e.pointerId };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    d.pts.push([e.timeStamp, e.clientX]); if (d.pts.length > 6) d.pts.shift();
    if (!d.dir) {
      const dx = e.clientX - d.x0;
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - d.y0)) return;
      const sx = spineX();
      const dir = d.x0 >= sx ? (dx < 0 ? 1 : 0) : (dx > 0 ? -1 : 0);
      if (!dir || !canTurn(dir)) { d.dir = 0; return; }
      d.dir = dir;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    // the page's free edge follows the finger: edge position = spine + W·cos θ
    const fx = (e.clientX - spineX()) * d.dir;
    const theta = (Math.acos(Math.max(-1, Math.min(1, fx / size.W))) * 180) / Math.PI;
    sim.current = { theta, v: 0 };
    setFlip({ dir: d.dir, theta });
  };
  const up = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.dir) {
      // a tap: left or right side of the screen
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12 && e.timeStamp - d.t0 < 500) {
        const side = e.clientX < window.innerWidth * 0.4 ? -1 : e.clientX > window.innerWidth * 0.6 ? 1 : 0;
        if (side && canTurn(side)) { sim.current = { theta: 0, v: 0.22 }; run(side, 180); }
        else if (side > 0) onTap?.(1);
        else if (!side) onTap?.(0);
      }
      return;
    }
    // finger speed → page speed, so a flick carries the page over
    const [t1, x1] = d.pts[0], [t2, x2] = d.pts[d.pts.length - 1];
    const vx = (x2 - x1) / Math.max(1, t2 - t1) * -d.dir;                     // px/ms in the turning direction
    const theta = sim.current.theta;
    const vDeg = (vx / Math.max(40, size.W * Math.sin((Math.max(8, theta) * Math.PI) / 180))) * (180 / Math.PI);
    sim.current.v = Math.max(-0.6, Math.min(0.6, vDeg));
    const done = vx > 0.45 || (theta > 90 && vx > -0.3);
    run(d.dir, done ? 180 : 0);
  };

  const { W, H } = size;
  const f = flip;
  // what lies flat under the turning page
  const s = shown;
  const L = f && f.dir < 0 ? leftOf(s - 1) : leftOf(s);
  const R = f && f.dir > 0 ? rightOf(s + 1) : rightOf(s);
  const p = f ? f.theta / 180 : 0;
  // a closed book (cover only, or nothing after the last page) sits centred on its one page
  const closedNow = s === 0, closedNext = f ? (s + f.dir === 0) : closedNow;
  const shift = (closedNow ? 1 - (f ? p : 0) : 0) * (-W / 2) + (f && closedNext && !closedNow ? p * (-W / 2) : 0);
  const pageAt = (k) => (k >= 0 && k < pages.length ? urls[k] : null);
  const shade = f ? Math.sin(p * Math.PI) : 0;
  return (
    <div class="bk-wrap" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div ref={box} class="bk" style={{ width: `${2 * W}px`, height: `${H}px`, transform: `translateX(${shift}px)` }}>
        {L >= 0 && (pageAt(L) || L < pages.length) && (
          <div class="bk-page left" style={{ width: `${W}px`, height: `${H}px`, backgroundImage: pageAt(L) ? `url("${pageAt(L)}")` : 'none' }}>
            <i class="bk-spine" />
            {f && f.dir > 0 && <i class="bk-cast" style={{ opacity: Math.max(0, p - 0.5) * 0.9 }} />}
          </div>
        )}
        {R >= 0 && R < pages.length && (
          <div class="bk-page right" style={{ width: `${W}px`, height: `${H}px`, backgroundImage: pageAt(R) ? `url("${pageAt(R)}")` : 'none' }}>
            {(L >= 0 || f) && <i class="bk-spine" />}
            {f && f.dir < 0 && <i class="bk-cast" style={{ opacity: Math.max(0, p - 0.5) * 0.9 }} />}
          </div>
        )}
        {f && f.dir > 0 && <i class="bk-under right" style={{ width: `${W}px`, opacity: shade * 0.55 }} />}
        {f && f.dir < 0 && <i class="bk-under left" style={{ width: `${W}px`, opacity: shade * 0.55 }} />}
        {f && W > 0 && (
          <div class={`bk-hinge ${f.dir > 0 ? 'fwd' : 'bwd'}`} style={{ width: `${W}px`, height: `${H}px` }}>
            <Leaf dir={f.dir} theta={f.theta} W={W} H={H}
              front={pageAt(f.dir > 0 ? rightOf(s) : leftOf(s))}
              back={pageAt(f.dir > 0 ? leftOf(s + 1) : rightOf(s - 1))} />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * One page at a time (a phone held upright): the page is hinged at its left edge like the right-hand page of
 * a book. Turning forward lifts it, curls it and lays it over to the left, showing the next page underneath;
 * turning back brings the previous page in from the left. Same finger-following, flicks and springs as spreads.
 */
export function BookPage({ pages, i, ratio, onPage, onTap }) {
  const box = useRef(null);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const urls = usePageUrls(pages);
  const last = pages.length - 1;
  const target = Math.min(i, last);
  const [shown, setShown] = useState(target);
  const [flip, setFlip] = useState(null);          // { dir, theta }: theta 0 → 180 is the turn's progress
  const anim = useRef(null);
  const drag = useRef(null);
  const sim = useRef({ theta: 0, v: 0 });

  useEffect(() => {
    const el = box.current?.parentElement?.parentElement;
    if (!el) return undefined;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const W = Math.floor(Math.min(r.width - 8, r.height * ratio));
      setSize({ W, H: Math.floor(W / ratio) });
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, [ratio]);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  useEffect(() => {
    if (target === shown || drag.current || anim.current) return;
    sim.current = { theta: 0, v: 0.22 };
    run(target > shown ? 1 : -1, 180, false);
  }, [target, shown]);

  const canTurn = (dir) => (dir > 0 ? shown < last : shown > 0);

  function run(dir, to, report = true) {
    cancelAnimationFrame(anim.current);
    let t = performance.now();
    const step = (now) => {
      const dt = Math.min(32, now - t); t = now;
      const s = sim.current;
      s.v += (-K * (s.theta - to) - DAMP * s.v) * dt; s.theta += s.v * dt;
      if (to === 180 && s.theta >= 179.5) s.theta = 180;
      if (s.theta < 0) { s.theta = 0; s.v = Math.abs(s.v) * 0.15; }
      setFlip({ dir, theta: s.theta });
      if ((Math.abs(s.theta - to) < 0.4 && Math.abs(s.v) < 0.02) || s.theta === 180) {
        anim.current = null;
        setFlip(null);
        if (to === 180) {
          const next = shown + dir;
          setShown(next);
          haptic('light');
          if (report) onPage(next);
        }
        return;
      }
      anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }

  const hingeX = () => box.current.getBoundingClientRect().left;

  const down = (e) => {
    if (anim.current) return;
    drag.current = { x0: e.clientX, y0: e.clientY, t0: e.timeStamp, dir: 0, pts: [[e.timeStamp, e.clientX]], id: e.pointerId };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    d.pts.push([e.timeStamp, e.clientX]); if (d.pts.length > 6) d.pts.shift();
    if (!d.dir) {
      const dx = e.clientX - d.x0;
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - d.y0)) return;
      const dir = dx < 0 ? 1 : -1;
      if (!canTurn(dir)) return;
      d.dir = dir;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    // the page's free edge follows the finger: edge = hinge + W·cos(angle of the page)
    const angle = (Math.acos(Math.max(-1, Math.min(1, (e.clientX - hingeX()) / size.W))) * 180) / Math.PI;
    const theta = d.dir > 0 ? angle : 180 - angle;
    sim.current = { theta, v: 0 };
    setFlip({ dir: d.dir, theta });
  };
  const up = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.dir) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12 && e.timeStamp - d.t0 < 500) {
        const side = e.clientX < window.innerWidth * 0.4 ? -1 : e.clientX > window.innerWidth * 0.6 ? 1 : 0;
        if (side && canTurn(side)) { sim.current = { theta: 0, v: 0.22 }; run(side, 180); }
        else if (side > 0) onTap?.(1);
        else if (!side) onTap?.(0);
      }
      return;
    }
    const [t1, x1] = d.pts[0], [t2, x2] = d.pts[d.pts.length - 1];
    const vx = ((x2 - x1) / Math.max(1, t2 - t1)) * -d.dir;
    const theta = sim.current.theta;
    const vDeg = (vx / Math.max(40, size.W * Math.sin((Math.max(8, theta) * Math.PI) / 180))) * (180 / Math.PI);
    sim.current.v = Math.max(-0.6, Math.min(0.6, vDeg));
    run(d.dir, vx > 0.45 || (theta > 90 && vx > -0.3) ? 180 : 0);
  };

  const { W, H } = size;
  const f = flip;
  const pageAt = (k) => (k >= 0 && k <= last ? urls[k] : null);
  // forward: the shown page lifts off the next one; back: the previous page comes down onto the shown one
  const under = f ? (f.dir > 0 ? shown + 1 : shown) : shown;
  const leafPage = f ? (f.dir > 0 ? shown : shown - 1) : -1;
  const angle = f ? (f.dir > 0 ? f.theta : 180 - f.theta) : 0;            // how far the leaf has swung over
  const p = angle / 180;
  return (
    <div class="bk-wrap" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div ref={box} class="bk one" style={{ width: `${W}px`, height: `${H}px` }}>
        <div class="bk-page right" style={{ width: `${W}px`, height: `${H}px`, backgroundImage: pageAt(under) ? `url("${pageAt(under)}")` : 'none' }}>
          <i class="bk-spine" />
        </div>
        {f && <i class="bk-under one" style={{ width: `${W}px`, opacity: Math.sin(p * Math.PI) * 0.55 }} />}
        {f && W > 0 && (
          // the leaf fades as it swings past the spine and out of the book
          <div class="bk-hinge one" style={{ width: `${W}px`, height: `${H}px`, opacity: angle > 110 ? Math.max(0, (180 - angle) / 70) : 1 }}>
            <Leaf dir={1} theta={angle} W={W} H={H} front={pageAt(leafPage)} back={null} />
          </div>
        )}
      </div>
    </div>
  );
}
