"""Builds every app icon from branding/logo-source.jpg (sage square, cream circle, line-art dove).

The dove is lifted off the cream circle as transparent line art ("colour to alpha"), then the circle is
redrawn crisply, so JPEG noise and the soft circle edge never reach the icons. Run: python3 scripts/make-icons.py
"""
from PIL import Image, ImageDraw
import numpy as np, os

SRC = 'branding/logo-source.jpg'
RES = 'android/app/src/main/res'
SAGE = (156, 175, 147)          # brand background (Play Store app), from the logo
GOLD = (222, 184, 98)           # EveryCoo OG (our own phones): golden background
CREAM = (244, 241, 232)         # the logo's cream: also the splash screen and light-mode cards
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

# ---- 1. lift the dove off the circle ----
src = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
lum, sat = src.mean(2), src.max(2) - src.min(2)
ys, xs = np.nonzero((lum > 225) & (sat < 25))
cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
r = (xs.max() - xs.min() + ys.max() - ys.min()) / 4
yy, xx = np.mgrid[:src.shape[0], :src.shape[1]]
inside = ((xx - cx) ** 2 + (yy - cy) ** 2) < (r * 0.95) ** 2
# the cream isn't perfectly flat (paper texture, JPEG): estimate the cream behind every pixel from
# nearby pixels that are clearly background (not line), averaged with a wide blur
c0 = np.array(CREAM, np.float32)
bgmask = (np.abs(src - c0).max(2) < 18) & inside
def box(x, rad, axis):
    cs = np.cumsum(np.pad(x, [(rad + 1, rad) if a == axis else (0, 0) for a in range(2)], mode='edge'), axis=axis)
    hi = np.take(cs, range(2 * rad + 1, cs.shape[axis]), axis=axis); lo = np.take(cs, range(0, cs.shape[axis] - 2 * rad - 1), axis=axis)
    return (hi - lo) / (2 * rad + 1)
def blur(x, rad=24):
    for _ in range(2): x = box(box(x.astype(np.float64), rad, 0), rad, 1)
    return x
wsum = blur(bgmask.astype(np.float32))
c = np.dstack([blur(src[..., i] * bgmask) for i in range(3)]) / np.maximum(wsum[..., None], 1e-3)
c = np.where((wsum[..., None] > 0.02) & inside[..., None], c, c0)
d = src - c
# alpha = how much darker than the cream behind it (every line is darker; brighter specks are just noise)
a = np.clip((np.clip(-d, 0, None) / np.maximum(c, 1)).max(2), 0, 1)
a = a * inside
rgb = c + d / np.maximum(a[..., None], 1e-3)          # the line's true colour (before it was blended on cream)
keep = np.clip((a - 0.08) / 0.08, 0, 1)                # fade out JPEG speckle on the cream (< ~0.1)
dove = np.dstack([np.clip(rgb, 0, 255), a * keep * 255]).astype(np.uint8)
# themed icons: every line solid, whatever its colour. Background sits under ~16 (colour distance), lines over 120.
dist = np.sqrt((d ** 2).sum(2))
solid = np.clip((dist - 20) / 70, 0, 1) * inside
crop_box = (int(cx - r), int(cy - r), int(cx + r), int(cy + r))                  # square, centred on the circle
dove = Image.fromarray(dove, 'RGBA').crop(crop_box)
lines_a = Image.fromarray((solid * 255).astype(np.uint8), 'L').crop(crop_box)

def mark(px, circle=True):
    """Cream circle with the dove, px across (the circle fills it)."""
    ss = 4 if px < 512 else 2                                   # draw big, scale down: smooth edges
    big = Image.new('RGBA', (px * ss, px * ss), (0, 0, 0, 0))
    if circle: ImageDraw.Draw(big).ellipse((0, 0, px * ss - 1, px * ss - 1), fill=CREAM + (255,))
    big.alpha_composite(dove.resize((px * ss, px * ss), Image.LANCZOS))
    return big.resize((px, px), Image.LANCZOS)

def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)

# ---- 2. adaptive icon layers (108dp canvas; launchers show the middle 72dp, safe circle 66dp) ----
CIRCLE_DP = 60                  # cream circle 60dp across: a sage ring shows in every mask shape
for name, k in DENS.items():
    canvas = round(108 * k); m = round(CIRCLE_DP * k)
    fg = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    fg.alpha_composite(mark(m), ((canvas - m) // 2, (canvas - m) // 2))
    save(fg, f'{RES}/mipmap-{name}/ic_launcher_foreground.png')
    # themed icons (Android 13+): the dove alone, as a single-colour shape
    mono = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    white = Image.new('RGBA', (m, m), (255, 255, 255, 255)); white.putalpha(lines_a.resize((m, m), Image.LANCZOS))
    mono.alpha_composite(white, ((canvas - m) // 2, (canvas - m) // 2))
    save(mono, f'{RES}/mipmap-{name}/ic_launcher_monochrome.png')
    p = f'{RES}/mipmap-{name}/ic_launcher_background.png'
    if os.path.exists(p): os.remove(p)                          # background is a colour now

# legacy square / round icons (only for very old launchers; the adaptive icon is used on Android 8+)
def flat(px, bg, round_=False):
    img = Image.new('RGBA', (px, px), bg + (255,))
    m = round(px * CIRCLE_DP / 72)
    img.alpha_composite(mark(m), ((px - m) // 2, (px - m) // 2))
    if round_:
        ss = Image.new('L', (px * 4, px * 4), 0); ImageDraw.Draw(ss).ellipse((0, 0, px * 4 - 1, px * 4 - 1), fill=255)
        img.putalpha(ss.resize((px, px), Image.LANCZOS))
    return img

for flavour, bg in (('main', SAGE), ('personal', GOLD)):
    res = f'android/app/src/{flavour}/res'
    for name, k in DENS.items():
        px = round(48 * k)
        save(flat(px, bg), f'{res}/mipmap-{name}/ic_launcher.png')
        save(flat(px, bg, True), f'{res}/mipmap-{name}/ic_launcher_round.png')

# ---- 3. Play Store listing icon (512 x 512, Play rounds the corners itself) and the web icon ----
save(flat(512, SAGE).convert('RGB'), 'branding/play-store-icon-512.png')
save(flat(512, SAGE), 'public/icon-512.png')


# ---- 4. splash (launch screen before Android 12): the mark on the logo's cream ----
for d in os.listdir(RES):
    p = f'{RES}/{d}/splash.png'
    if not (d.startswith('drawable') and os.path.exists(p)): continue
    w, h = Image.open(p).size
    img = Image.new('RGB', (w, h), CREAM)
    m = round(min(w, h) * 0.34)
    img.paste(mark(m), ((w - m) // 2, (h - m) // 2), mark(m))
    save(img, p)

# ---- 5. in-app logo that follows the accent colour: the line work split into its three colours ----
# terracotta lines → --logo-a, taupe → --logo-b, sage → --logo-c (white masks; CSS paints them)
REFS = {'a': (217, 119, 95), 'b': (187, 149, 124), 'c': (168, 172, 142)}
# classify by the direction each pixel moves away from the cream (anti-aliasing only scales it)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-3)
dirn = unit(src - c)
sims = np.stack([(dirn * unit(np.array(v, np.float32) - np.array(CREAM, np.float32))).sum(2) for v in REFS.values()])
raw = sims.argmax(0)
# only the strong middle of each line decides; soft edges follow the group around them
strong = (a > 0.22) & inside
group = np.stack([blur((strong & (raw == i)).astype(np.float32), 7) for i in range(len(REFS))]).argmax(0)
rgbc = src
alpha = solid
os.makedirs('public/logo', exist_ok=True)
for i, k in enumerate(REFS):
    m = Image.fromarray((alpha * (group == i) * 255).astype(np.uint8), 'L').crop(crop_box).resize((384, 384), Image.LANCZOS)
    img = Image.new('RGBA', m.size, (255, 255, 255, 0)); img.putalpha(m)
    save(img, f'public/logo/line-{k}.png')
    print(k, 'mean colour', np.round(np.median(rgbc[(group == i) & (alpha > 0.3)], 0)), int(((group == i) & (alpha > 0.3)).sum()))

print('icons done: circle centre', round(cx), round(cy), 'radius', round(r))
