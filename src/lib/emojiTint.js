// The main colour of an emoji, as this phone draws it – for the coloured edge on history rows
// (like the medicine rows), so a feed, a nap or a nappy can be told apart at a glance.
const cache = new Map();
let ctx = null;

function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
const hex = (h, s, l) => {
  const f = (n) => { const k = (n + h / 30) % 12; const a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
};

/** '#rrggbb' for the emoji's most common strong colour, or null if it's all white/grey/black. */
export function emojiColour(e) {
  if (typeof e !== 'string' || !e) return null;
  if (cache.has(e)) return cache.get(e);
  let out = null;
  try {
    if (!ctx) { const c = document.createElement('canvas'); c.width = c.height = 36; ctx = c.getContext('2d', { willReadFrequently: true }); }
    ctx.clearRect(0, 0, 36, 36);
    ctx.font = '30px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillText(e, 18, 19);
    const px = ctx.getImageData(0, 0, 36, 36).data;
    const buckets = Array.from({ length: 12 }, () => ({ w: 0, h: 0, s: 0, l: 0 }));
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 160) continue;
      const [h, s, l] = hsl(px[i], px[i + 1], px[i + 2]);
      if (s < 0.28 || l < 0.12 || l > 0.92) continue;
      const bk = buckets[Math.floor(h / 30) % 12], w = s;
      bk.w += w; bk.h += h * w; bk.s += s * w; bk.l += l * w;
    }
    const best = buckets.reduce((a, b) => (b.w > a.w ? b : a));
    if (best.w > 3) out = hex(best.h / best.w, Math.max(0.6, best.s / best.w), Math.min(0.6, Math.max(0.45, best.l / best.w)));
  } catch { out = null; }
  cache.set(e, out);
  return out;
}

const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
/** Style vars for a tinted history row: from an emoji, or a colour given directly (a medicine's). */
export function tint(emoji, colour) {
  const c = colour || emojiColour(emoji) || '#94a3b8';
  return { '--mc': c, '--mcA': rgba(c, 0.16), '--mcG': rgba(c, 0.32) };
}
