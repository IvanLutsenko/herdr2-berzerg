# Indicator lamps: a diffused LED lens sitting flush in a drilled panel hole.
# No bezel, no dome, no specular. Lit = flat emissive disk of the exact theme token + light spill on the panel.
# Unlit = dull milky lens of the same hue, shaded by the hole's lip.
# Only the lens is opaque; lip and spill are alpha-black / alpha-white / alpha-token, so one PNG works on any background.
# usage: uv run --with pillow --with numpy python gen.py <outdir> ['{"param": value}']  (second arg overrides P)
# Colors in THEME are the berzerg-light / berzerg-dark tokens; change them together with the themes.
# Writes lamp-{idle,done,working,blocked}-{light,dark}.png and preview.png into <outdir>.
import sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1]
D, SS = 13, 8                      # logical px, supersampling; output is 4x (52 px), downscaled on screen
P = dict(R=4.1,                    # lens radius, logical px
         lip=0.55,                 # width of the chamfer around the hole
         lip_dark=0.34, lip_hi=0.5,  # chamfer: shadowed top edge / lit bottom edge (alpha)
         shade_off=0.9, shade_unlit=0.38, shade_lit=0.10,  # lip shadow falling on the lens from above
         edge_lit=0.18,            # lit lens darkens towards the rim (diffuser falloff); centre stays the token
         spill=0.42, spill_len=1.0)  # light on the panel around a lit lens
if len(sys.argv) > 2: P.update(json.loads(sys.argv[2]))

def hx(c): return np.array([int(c[i:i+2], 16) / 255 for i in (1, 3, 5)])
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

THEME = {
    "light": dict(bg="#fbf1c7", well="#ebdeb6", text="#3c3836", done="#79740e", blocked="#9d0006", working="#b57614",
                  off="#ebdeb6", spill_k=0.0, hi_k=1.0, core_k=0.0),   # unlit: glass in the well color = terminal background (t.background)
    "dark":  dict(bg="#32302f", well="#282828", text="#ebdbb2", done="#b8bb26", blocked="#fb4934", working="#fabd2f",
                  off="#282828", spill_k=1.0, hi_k=0.28, core_k=0.0),   # unlit: glass in the well color = terminal background (t.background)
}

def render(kind, t):
    n = D * SS
    ax = (np.arange(n) + 0.5) / SS - D / 2
    u, v = np.meshgrid(ax, ax)
    r = np.hypot(u, v)
    R, lit = P["R"], kind != "idle"
    emit = hx(t[kind if kind in ("blocked", "working") else "done"])
    rgb = np.zeros((n, n, 3)); a = np.zeros((n, n))          # premultiplied accumulator
    def over(col, al):
        nonlocal rgb, a
        al = np.clip(al, 0, 1)
        rgb = np.asarray(col) * al[..., None] + rgb * (1 - al[..., None]); a = al + a * (1 - al)
    if lit:                                                   # spill on the panel
        over(emit, P["spill"] * t["spill_k"] * np.exp(-np.maximum(r - R, 0) / P["spill_len"]) * (r < D / 2 - 0.3) * sstep(D / 2 - 0.3, D / 2 - 2, r))
    ring = sstep(R + P["lip"], R + P["lip"] - 0.25, r) * (r >= R - 0.2)   # chamfer around the hole
    ny = v / np.maximum(r, 1e-6)
    over([0, 0, 0], ring * P["lip_dark"] * np.clip(-ny + 0.25, 0, 1) * (0.45 if lit else 1))
    over([1, 1, 1], ring * P["lip_hi"] * t["hi_k"] * np.clip(ny - 0.15, 0, 1) * (0.6 if lit else 1))
    q = r / R                                                 # lens
    if lit: col = emit[None, None, :] * (1 - P["edge_lit"] * sstep(0.7, 1, q)[..., None])
    else:   col = np.broadcast_to(hx(t["off"]), (n, n, 3)).copy()
    # berzerg: no glow in the light theme (theme color is darker than the panel): a lit lamp gets a light core, the edge is exactly the token
    if lit and t["core_k"]: col = col + (1 - col) * (t["core_k"] * sstep(0.45, 0.0, q))[..., None]
    sh = sstep(R - 0.9, R + 0.2, np.hypot(u, v - P["shade_off"])) * (P["shade_lit"] if lit else P["shade_unlit"])
    col = col * (1 - sh[..., None])
    over(col, (r <= R).astype(float))
    # berzerg: 4× (52 px), not 2×: on screen the lamp is ~36 physical px, and GPUI downscales it rather than stretching it:
    # when stretched, the edge sampled neighbours in the atlas and drew thin stripes under the lamp
    k = 2
    rgb = rgb.reshape(n // k, k, n // k, k, 3).mean((1, 3)); a = a.reshape(n // k, k, n // k, k).mean((1, 3))
    px = np.dstack([np.where(a[..., None] > 0, rgb / np.maximum(a[..., None], 1e-6), 0), a])
    img = Image.fromarray((px * 255 + 0.5).astype(np.uint8), "RGBA")
    if lit and not t["core_k"]:                               # bulk of the lens must be the exact token (with a core, a ring around it)
        o = np.asarray(img); tok = (emit * 255 + 0.5).astype(np.uint8); full = o[..., 3] == 255
        assert (o[..., :3][full] == tok).all(1).mean() > 0.4, "lens bulk must be the exact token"
    edge = np.asarray(img)[..., 3]; assert max(edge[0].max(), edge[-1].max(), edge[:, 0].max(), edge[:, -1].max()) == 0
    return img

lamps = {}
for tn, t in THEME.items():
    for kind in ("idle", "done", "blocked", "working"):
        lamps[tn, kind] = render(kind, t); lamps[tn, kind].save(f"{out}/lamp-{kind}-{tn}.png")

# preview: per theme, both backgrounds x (1x=26, 36 px as the app shows at zoom 1.4, 4x nearest), then mock rows
def font(s):  # preview only; Menlo on macOS, Pillow's own font elsewhere
    try: return ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", s)
    except OSError: return ImageFont.load_default(s)
W, H = 430, 500
sheet = Image.new("RGB", (W * 2, H))
for j, (tn, t) in enumerate(THEME.items()):
    x0 = j * W; d = ImageDraw.Draw(sheet)
    d.rectangle((x0, 0, x0 + W, H), fill=t["bg"]); d.rectangle((x0, 125, x0 + W, 250), fill=t["well"])
    for b in range(2):
        for i, kind in enumerate(("idle", "done", "blocked")):
            im = lamps[tn, kind]; x, y = x0 + 12 + i * 138, b * 125 + 10
            sheet.paste(im, (x, y + 78), im)
            m = im.resize((36, 36), Image.BICUBIC); sheet.paste(m, (x, y + 30), m)
            big = im.resize((104, 104), Image.NEAREST); sheet.paste(big, (x + 30, y), big)
    for i, kind in enumerate(("idle", "done", "blocked")):
        im = lamps[tn, kind]; name = {"idle": "claude", "done": "codex", "blocked": "pi-2"}[kind]
        for col, (ls, fs) in enumerate(((36, 32), (26, 23), (13, 12))):   # zoom 1.4 physical, 2x, 1x
            x, y = x0 + 12 + (0, 235, 235)[col], 262 + i * 46 + (0, 0, 28)[col]
            if col == 1: d.rectangle((x - 6, y - 4, x0 + W - 6, y + 22), fill=t["well"] if kind == "done" else t["bg"])
            m = im.resize((ls, ls), Image.BICUBIC if ls > 26 else Image.LANCZOS); sheet.paste(m, (x, y), m)
            d.text((x + ls + ls // 3, y + ls / 2), name, font=font(fs), fill=t["text"], anchor="lm")
sheet.crop((0, 0, W * 2, 410)).save(f"{out}/preview.png")
