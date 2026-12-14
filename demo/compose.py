"""Turns the raw frames from record.js into a polished demo (screen-recorder style):
gradient backdrop, rounded screen with shadow, smooth camera zooms that follow the action,
keystroke badges, captions and an end card. Writes composed PNG frames.

    python3 demo/compose.py <raw-dir> <out-dir>
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

RAW, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
ROOT = Path(__file__).resolve().parent.parent

W, H = 1280, 800                 # output frame
SW, SH = 1440, 900               # raw screen
MARGIN = 64
VW, VH = W - 2 * MARGIN, H - 2 * MARGIN   # 1152 x 720 viewport (same 16:10 ratio)
RADIUS = 18
FPS = 30
END_CARD = 13.0                  # s


def font(name, size):
    for path in (f"/usr/share/fonts/opentype/inter/{name}.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


MONO = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", 22)
F_KEY, F_CAP = font("Inter-Bold", 26), font("Inter-SemiBold", 24)
F_TITLE, F_SUB, F_SMALL = font("Inter-ExtraBold", 76), font("Inter-SemiBold", 30), font("Inter-Medium", 22)


def gradient(w, h, stops):
    """Diagonal gradient through a list of RGB stops."""
    base = Image.new("RGB", (w, h))
    px = base.load()
    for y in range(h):
        for x in range(0, w):
            k = (x / w * 0.65 + y / h * 0.35)
            seg = min(int(k * (len(stops) - 1)), len(stops) - 2)
            f = k * (len(stops) - 1) - seg
            a, b = stops[seg], stops[seg + 1]
            px[x, y] = tuple(int(a[i] + (b[i] - a[i]) * f) for i in range(3))
    return base


BACKDROP = gradient(W, H, [(251, 146, 60), (236, 72, 153), (124, 58, 237)])

MASK = Image.new("L", (VW, VH), 0)
ImageDraw.Draw(MASK).rounded_rectangle((0, 0, VW - 1, VH - 1), RADIUS, fill=255)

SHADOW = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(SHADOW).rounded_rectangle((MARGIN, MARGIN + 18, MARGIN + VW, MARGIN + VH + 18), RADIUS, fill=(30, 10, 40, 150))
SHADOW = SHADOW.filter(ImageFilter.GaussianBlur(26))

BASE = BACKDROP.convert("RGBA")
BASE.alpha_composite(SHADOW)

ICON = Image.open(ROOT / "assets" / "icon.png").convert("RGBA").resize((150, 150), Image.LANCZOS)


def ease(k):
    k = max(0.0, min(1.0, k))
    return 4 * k ** 3 if k < 0.5 else 1 - (-2 * k + 2) ** 3 / 2


def fade(age, left, fade_in=0.18, fade_out=0.22):
    return max(0.0, min(1.0, age / fade_in, left / fade_out))


def pill(draw, box, fill, radius=None):
    draw.rounded_rectangle(box, radius or (box[3] - box[1]) // 2, fill=fill)


def draw_badge(layer, keys, alpha, pop):
    """Keystroke badge, bottom center of the screen: [Ctrl] + [Alt] + [F]."""
    d = ImageDraw.Draw(layer)
    parts, widths = [], []
    for i, k in enumerate(keys):
        if i:
            parts.append(("+", None)); widths.append(d.textlength("+", font=F_KEY) + 16)
        tw = d.textlength(k, font=F_KEY)
        parts.append((k, tw)); widths.append(tw + 34)
    total = sum(widths) + 32
    s = 0.85 + 0.15 * pop
    cx, cy = W / 2, MARGIN + VH - 62
    h = 62 * s
    x = cx - total * s / 2
    a = int(255 * alpha)
    pill(d, (x, cy - h / 2, x + total * s, cy + h / 2), (17, 17, 24, int(215 * alpha)), radius=int(16 * s))
    x += 16 * s
    for (label, tw), w in zip(parts, widths):
        if tw is None:
            d.text((x + w * s / 2, cy), "+", font=F_KEY, fill=(200, 200, 210, a), anchor="mm")
        else:
            d.rounded_rectangle((x, cy - 21 * s, x + (w - 6) * s, cy + 21 * s), int(8 * s), fill=(255, 255, 255, a))
            d.text((x + (w - 6) * s / 2, cy + 1), label, font=F_KEY, fill=(17, 17, 24, a), anchor="mm")
        x += w * s


def draw_caption(layer, text, alpha):
    d = ImageDraw.Draw(layer)
    tw = d.textlength(text, font=F_CAP)
    x, y = W / 2 - (tw + 40) / 2, MARGIN + 20
    slide = (1 - alpha) * 12
    pill(d, (x, y + slide, x + tw + 40, y + 46 + slide), (255, 255, 255, int(235 * alpha)))
    d.text((x + 20, y + 23 + slide), text, font=F_CAP, fill=(24, 24, 32, int(255 * alpha)), anchor="lm")


def end_card(t):
    card = BACKDROP.copy().convert("RGBA")
    d = ImageDraw.Draw(card)
    rise = lambda delay: (1 - ease((t - END_CARD - delay) / 0.5)) * 24
    card.alpha_composite(ICON, (W // 2 - 75, int(150 + rise(0))))
    d.text((W / 2, 370 + rise(0.05)), "shipit4claude", font=F_TITLE, fill="white", anchor="mm")
    d.text((W / 2, 440 + rise(0.1)), "Whip-cracking stickmen that react to Claude Code", font=F_SUB, fill=(255, 255, 255, 235), anchor="mm")
    cmd = "/plugin install shipit4claude --marketplace BryanBradfo/shipit4claude"
    tw = d.textlength(cmd, font=MONO)
    y = 520 + rise(0.15)
    pill(d, (W / 2 - tw / 2 - 26, y - 30, W / 2 + tw / 2 + 26, y + 30), (17, 17, 24, 230), radius=14)
    d.text((W / 2, y), cmd, font=MONO, fill=(255, 255, 255), anchor="mm")
    d.text((W / 2, 600 + rise(0.2)), "or  npx shipit4claude   ·   purely visual, no keys sent", font=F_SMALL, fill=(255, 255, 255, 220), anchor="mm")
    return card


meta = json.loads((RAW / "meta.json").read_text())
fx, fy = SW / 2, SH / 2
for i, m in enumerate(meta):
    t = m["t"]
    # Camera: ease toward the focus point; the crop never leaves the screen.
    fx += (m["focus"]["x"] - fx) * 0.08
    fy += (m["focus"]["y"] - fy) * 0.08
    z = m["zoom"]
    cw, ch = SW / z, SH / z
    k = min(1.0, (z - 1) / 0.25)          # at zoom 1 stay centered, then follow
    cx = SW / 2 + (fx - SW / 2) * k
    cy = SH / 2 + (fy - SH / 2) * k
    cx = min(max(cx, cw / 2), SW - cw / 2)
    cy = min(max(cy, ch / 2), SH - ch / 2)
    box = (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)

    raw = Image.open(RAW / f"f{i:04d}.png").convert("RGB")
    view = raw.transform((VW, VH), Image.EXTENT, box, Image.BICUBIC)
    frame = BASE.copy()
    frame.paste(view, (MARGIN, MARGIN), MASK)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    if m["caption"]:
        draw_caption(layer, m["caption"]["text"], fade(m["caption"]["age"], m["caption"]["left"]))
    if m["badge"]:
        b = m["badge"]
        draw_badge(layer, b["keys"], fade(b["age"], b["left"]), ease(b["age"] / 0.2))
    frame.alpha_composite(layer)

    if t >= END_CARD - 0.5:
        a = ease((t - (END_CARD - 0.5)) / 0.5)
        frame = Image.blend(frame, end_card(max(t, END_CARD)), a)

    frame.convert("RGB").save(OUT / f"c{i:04d}.png")
    if i % 90 == 0:
        print(f"composed {i}/{len(meta)}", flush=True)
