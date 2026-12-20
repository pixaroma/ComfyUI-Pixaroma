"""Pure helpers for Palette Pixaroma (no ComfyUI import, numpy + PIL only).

Colours are compared in OKLab (Bjorn Ottosson, public domain / MIT); names by
CIEDE2000 against the XKCD colour survey (CC0). See .claude/patterns/palette.md.
"""

import json
import os
import re

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

MIN_COLORS = 3
MAX_COLORS = 12
MAX_LOCK = 32
SAMPLE_PIXELS = 60000

_ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets")
_NAMES_FILE = os.path.join(_ASSETS, "palette", "color_names.json")
_names_cache = None


# ---- colour spaces ---------------------------------------------------------

def srgb_to_linear(c):
    c = np.asarray(c, dtype=np.float32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


def linear_to_srgb(c):
    c = np.clip(c, 0.0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


_M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929],
                [0.2119034982, 0.6806995451, 0.1073969566],
                [0.0883024619, 0.2817188376, 0.6299787005]], dtype=np.float32)
_M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468],
                [1.9779984951, -2.4285922050, 0.4505937099],
                [0.0259040371, 0.7827717662, -0.8086757660]], dtype=np.float32)
_M1I = np.linalg.inv(_M1.astype(np.float64)).astype(np.float32)
_M2I = np.linalg.inv(_M2.astype(np.float64)).astype(np.float32)


def rgb_to_oklab(rgb):
    """sRGB 0..1, (..., 3) -> OKLab."""
    return np.cbrt(srgb_to_linear(rgb) @ _M1.T) @ _M2.T


def oklab_to_rgb(lab):
    lms = np.asarray(lab, dtype=np.float32) @ _M2I.T
    return np.clip(linear_to_srgb((lms ** 3) @ _M1I.T), 0.0, 1.0)


def rgb_to_cielab(rgb):
    m = np.array([[0.4124564, 0.3575761, 0.1804375],
                  [0.2126729, 0.7151522, 0.0721750],
                  [0.0193339, 0.1191920, 0.9503041]])
    xyz = srgb_to_linear(rgb).astype(np.float64) @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 216 / 24389, np.cbrt(xyz), (24389 / 27 * xyz + 16) / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]),
                     200 * (f[..., 1] - f[..., 2])], axis=-1)


def ciede2000(lab1, lab2):
    l1, a1, b1 = np.moveaxis(np.asarray(lab1, dtype=np.float64), -1, 0)
    l2, a2, b2 = np.moveaxis(np.asarray(lab2, dtype=np.float64), -1, 0)
    cm = (np.hypot(a1, b1) + np.hypot(a2, b2)) / 2
    g = 0.5 * (1 - np.sqrt(cm ** 7 / (cm ** 7 + 25.0 ** 7)))
    a1p, a2p = (1 + g) * a1, (1 + g) * a2
    c1, c2 = np.hypot(a1p, b1), np.hypot(a2p, b2)
    h1 = np.degrees(np.arctan2(b1, a1p)) % 360
    h2 = np.degrees(np.arctan2(b2, a2p)) % 360
    grey = (c1 * c2) == 0
    dh = (h2 - h1 + 180) % 360 - 180
    dh = np.where(grey, 0, dh)
    dl, dc = l2 - l1, c2 - c1
    dH = 2 * np.sqrt(c1 * c2) * np.sin(np.radians(dh / 2))
    lm, cpm = (l1 + l2) / 2, (c1 + c2) / 2
    hm = np.where(np.abs(h1 - h2) <= 180, (h1 + h2) / 2,
                  np.where(h1 + h2 < 360, (h1 + h2 + 360) / 2, (h1 + h2 - 360) / 2))
    hm = np.where(grey, h1 + h2, hm)
    t = (1 - 0.17 * np.cos(np.radians(hm - 30)) + 0.24 * np.cos(np.radians(2 * hm))
         + 0.32 * np.cos(np.radians(3 * hm + 6)) - 0.20 * np.cos(np.radians(4 * hm - 63)))
    sl = 1 + 0.015 * (lm - 50) ** 2 / np.sqrt(20 + (lm - 50) ** 2)
    sc, sh = 1 + 0.045 * cpm, 1 + 0.015 * cpm * t
    rt = (-2 * np.sqrt(cpm ** 7 / (cpm ** 7 + 25.0 ** 7))
          * np.sin(np.radians(60 * np.exp(-(((hm - 275) / 25) ** 2)))))
    x, y, z = dl / sl, dc / sc, dH / sh
    return np.sqrt(np.maximum(x * x + y * y + z * z + rt * y * z, 0))


# ---- hex and names ---------------------------------------------------------

def to_hex(rgb8):
    return "#%02x%02x%02x" % tuple(int(v) for v in rgb8)


# A # code may touch other words; a bare one must stand alone and hold a digit,
# so "facade" or "decade" inside a pasted sentence is not a colour.
_HEX_RE = re.compile(r"#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z])"
                     r"|(?<![0-9a-zA-Z#])(?=[0-9a-fA-F]*[0-9])([0-9a-fA-F]{6})(?![0-9a-zA-Z])")


def parse_hex_list(text, limit=MAX_LOCK):
    """Every hex colour in a text, in order, without repeats -> ['#rrggbb', ...]."""
    out = []
    for m in _HEX_RE.finditer(str(text or "")):
        h = (m.group(1) or m.group(2)).lower()
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        h = "#" + h
        if h not in out:
            out.append(h)
            if len(out) >= limit:
                break
    return out


def hex_to_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) / 255.0


def _load_names():
    global _names_cache
    if _names_cache is None:
        with open(_NAMES_FILE, encoding="utf-8") as f:
            items = json.load(f)["colors"]
        names = [n for n, _ in items]
        rgb = np.stack([hex_to_rgb(h) for _, h in items])
        _names_cache = (names, rgb_to_cielab(rgb))
    return _names_cache


def name_colors(hexes):
    """A plain name per colour; two colours of one palette never share a name
    while another name is nearly as close."""
    names, labs = _load_names()
    used, out = set(), []
    for h in hexes:
        d = ciede2000(rgb_to_cielab(hex_to_rgb(h))[None], labs)
        order = np.argsort(d, kind="stable")[:12]
        best = order[0]
        pick = next((i for i in order if names[i] not in used and d[i] <= d[best] + 4.0), best)
        used.add(names[pick])
        out.append(names[pick])
    return out


# ---- finding the colours ---------------------------------------------------

def _sample(rgb8):
    """Even sample of real pixels (no averaging: an average invents colours)."""
    h, w = rgb8.shape[:2]
    if h * w <= SAMPLE_PIXELS:
        return rgb8.reshape(-1, 3)
    # fixed spots with no rhythm: a regular grid can fall only on every second
    # line of pixel art or scanlines and never see the other colour
    i = np.arange(SAMPLE_PIXELS, dtype=np.float64) + 0.5
    return rgb8[(i * 0.7548776662466927 % 1 * h).astype(np.intp),
                (i * 0.5698402909980532 % 1 * w).astype(np.intp)]


def _clusters(lab, wt, k, rounds=12):
    """Deterministic weighted k-means: far-apart starts, so no random seed."""
    k = min(k, len(lab))
    first = int(np.argmax(wt))
    centers = [lab[first]]
    d = ((lab - centers[0]) ** 2).sum(1)
    for _ in range(k - 1):
        i = int(np.argmax(d * np.sqrt(wt)))
        if d[i] <= 1e-10:
            break
        centers.append(lab[i])
        d = np.minimum(d, ((lab - lab[i]) ** 2).sum(1))
    c = np.stack(centers)
    who = None
    for _ in range(rounds):
        dist = ((lab[:, None] - c[None]) ** 2).sum(2)
        new = dist.argmin(1)
        if who is not None and np.array_equal(new, who):
            break
        who = new
        mass = np.bincount(who, weights=wt, minlength=len(c))
        for j in range(3):
            s = np.bincount(who, weights=wt * lab[:, j], minlength=len(c))
            c[:, j] = np.where(mass > 0, s / np.maximum(mass, 1e-12), c[:, j])
    return who, len(c)


MERGE_POWER = 0.6     # < 1 keeps small but strong accents alive
SAME_COLOR = 0.025    # distance under which two groups are one colour
HUE_WEIGHT = 2.2      # hue counts more than light, or six beiges hide the one pink


def find_palette(rgb8, count):
    """uint8 (H, W, 3) -> [{'hex', 'rgb', 'share'}] biggest share first.

    Fewer than `count` colours come back when the picture has fewer.
    """
    px = _sample(rgb8)
    packed = (px[:, 0].astype(np.int64) << 16) | (px[:, 1].astype(np.int64) << 8) | px[:, 2]
    uniq, inv = np.unique(packed, return_inverse=True)
    uw = np.bincount(inv.reshape(-1)).astype(np.float64)
    urgb = np.stack([uniq >> 16 & 255, uniq >> 8 & 255, uniq & 255], 1).astype(np.uint8)
    # close colours share a bin, so k-means stays quick on a photo
    bins = (urgb >> 3).astype(np.int64)
    _, binv = np.unique(bins[:, 0] << 10 | bins[:, 1] << 5 | bins[:, 2], return_inverse=True)
    binv = binv.reshape(-1)
    bw = np.bincount(binv, weights=uw)
    ulab = rgb_to_oklab(urgb / 255.0).astype(np.float64)
    blab = np.stack([np.bincount(binv, weights=uw * ulab[:, j]) / bw for j in range(3)], 1)
    blab[:, 1:] *= HUE_WEIGHT
    total = bw.sum()
    bwho, k = _clusters(blab, bw / total, max(32, count * 4))

    mass = np.bincount(bwho, weights=bw / total, minlength=k)
    cen = np.stack([np.bincount(bwho, weights=bw / total * blab[:, j], minlength=k)
                    for j in range(3)], 1) / np.maximum(mass, 1e-12)[:, None]
    alive = [i for i in range(k) if mass[i] > 0]
    owner = np.arange(k)
    while len(alive) > 1:
        a = np.array(alive)
        d2 = ((cen[a][:, None] - cen[a][None]) ** 2).sum(2)
        m = mass[a]
        cost = (m[:, None] * m[None] / (m[:, None] + m[None])) ** MERGE_POWER * d2
        np.fill_diagonal(cost, np.inf)
        near = np.where(d2 < SAME_COLOR ** 2, d2, np.inf)
        np.fill_diagonal(near, np.inf)
        if np.isfinite(near).any():
            i, j = divmod(int(near.argmin()), len(a))
        elif len(a) > count:
            i, j = divmod(int(cost.argmin()), len(a))
        else:
            break
        i, j = int(a[i]), int(a[j])
        tot = mass[i] + mass[j]
        cen[i] = (cen[i] * mass[i] + cen[j] * mass[j]) / tot
        mass[i], mass[j] = tot, 0.0
        owner[owner == j] = i
        alive.remove(j)

    who = owner[bwho][binv]
    out = []
    for i in alive:
        sel = np.flatnonzero(who == i)
        w = uw[sel]
        top = int(w.argmax())
        # flat art: the exact colour that fills the area, never a blend of its edges
        if w[top] >= 0.25 * w.sum():
            rgb = urgb[sel[top]]
        else:
            rgb = np.rint(oklab_to_rgb(cen[i] / [1, HUE_WEIGHT, HUE_WEIGHT]) * 255).astype(np.uint8)
        out.append({"hex": to_hex(rgb), "rgb": [int(v) for v in rgb],
                    "share": float(mass[i])})
    out.sort(key=lambda c: -c["share"])
    return out


# ---- locking a picture to given colours ------------------------------------

_BLOCK = 60000
GRAIN = 0.06         # a step this small from the median is grain, not drawing
LOCK_GROUPS = 12
TARGET_HUE = 1.75    # a gray shadow goes to a dark gray, not to a dark blue
TINT_KEPT = 0.35     # how much of an area's own colour wobble stays; its light stays whole


def _by_blocks(flat, fn, width):
    """fn over slices of (N, C), one after the other (small blocks keep memory low).

    NEVER in threads: fn does matrix products (@), and numpy 2.4's OpenBLAS 0.3.31
    hangs or crashes on Windows when several threads call it at once (numpy issue
    27989): Palette froze ComfyUI for good (EP48 bug hunt, 2026-12-19). The threads
    only saved ~20 % (2 MP: 5.5 s vs 6.9 s); the loop gives the same bytes.
    """
    out = np.empty((len(flat),) + width, dtype=np.float32)
    for s in range(0, len(flat), _BLOCK):
        out[s:s + _BLOCK] = fn(flat[s:s + _BLOCK])
    return out


def _nearest(lab, targets, hue=1.0):
    """Index of the closest target; hue > 1 counts hue more than light."""
    scale = np.array([1.0, hue, hue], dtype=np.float32)
    targets = targets * scale

    def fn(p):
        p = p * scale
        return ((p[:, None] - targets[None]) ** 2).sum(2).argmin(1)
    return _by_blocks(lab.reshape(-1, 3), fn, ()).astype(np.int32).reshape(lab.shape[:-1])


def _blends(rgb):
    """Soft edge pixels: where a pixel is a mix of the two areas beside it.

    Returns (index, a, b, t): flat positions, the flat positions of the two
    areas and how far the pixel is from a to b. Recoloured on its own, such a
    pixel lands on a THIRD colour (a teal line round navy letters on cream).
    """
    h, w = rgb.shape[:2]
    flat = rgb.reshape(-1, 3)
    edge = np.zeros((h, w), dtype=bool)
    for ax in (0, 1):
        d = np.abs(np.diff(rgb, axis=ax)).max(2) > 0.04
        if ax == 0:
            edge[1:] |= d
            edge[:-1] |= d
        else:
            edge[:, 1:] |= d
            edge[:, :-1] |= d
    ys, xs = np.nonzero(edge)
    idx = ys * w + xs
    p = flat[idx]
    best = np.zeros(len(idx), dtype=np.float32)
    ba, bb = idx.copy(), idx.copy()
    bt = np.zeros(len(idx), dtype=np.float32)
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        for m, n in ((1, 1), (1, 2), (2, 1), (2, 2), (3, 3)):
            ia = np.clip(ys - m * dy, 0, h - 1) * w + np.clip(xs - m * dx, 0, w - 1)
            ib = np.clip(ys + n * dy, 0, h - 1) * w + np.clip(xs + n * dx, 0, w - 1)
            a = flat[ia]
            ab = flat[ib] - a
            size2 = (ab * ab).sum(1)
            t = ((p - a) * ab).sum(1) / np.maximum(size2, 1e-9)
            off = p - a - t[:, None] * ab
            good = ((size2 > 0.05) & (t > 0.03) & (t < 0.97)
                    & ((off * off).sum(1) < 0.02 * size2) & (size2 > best * 1.02))
            best[good] = size2[good]
            ba[good], bb[good], bt[good] = ia[good], ib[good], t[good]
    keep = best > 0
    return idx[keep], ba[keep], bb[keep], bt[keep]


def _targets(hexes):
    return np.stack([hex_to_rgb(h) for h in hexes])


def _calm(rgb):
    """The picture without its grain, only to DECIDE where a pixel goes: grain
    would throw single pixels of one area onto another colour. Lines and
    corners stay (a pixel far from its median is not grain)."""
    im = Image.fromarray(np.rint(rgb * 255).astype(np.uint8))
    med = np.asarray(im.filter(ImageFilter.MedianFilter(5)), dtype=np.float32) / 255.0
    grain = np.abs(med - rgb).max(2, keepdims=True) < GRAIN
    return np.where(grain, med, rgb)


def lock_plan(rgb8, hexes, groups=LOCK_GROUPS):
    """Where each main colour of a picture goes. One plan for a whole batch, so
    a video does not flicker.

    An area moves as a WHOLE (its group picks the colour, not its pixels), or a
    leaf half way between two given colours breaks up into both. Groups that go
    to the same colour share ONE anchor, the biggest of them, which lands on the
    colour exactly; the others keep their lighter or darker step from it, so
    leaf veins do not melt into the leaf.
    """
    pal = find_palette(rgb8, max(groups, len(hexes)))   # fewer groups than codes = codes never used
    src = rgb_to_oklab(np.array([p["rgb"] for p in pal]) / 255.0)
    tg = rgb_to_oklab(_targets(hexes))
    who = _nearest(src, tg, TARGET_HUE)
    anchor = np.stack([src[int(np.argmax(who == k))] for k in who])  # pal is biggest first
    return {"src": src, "who": who, "anchor": anchor, "dst": tg[who], "rgb": _targets(hexes)}


def _drop_specks(label, count):
    """A pixel with at most one neighbour of its own colour takes the colour
    around it (a one pixel line has two, so lines stay)."""
    pad = np.pad(label, 1, mode="edge")
    h, w = label.shape
    near = [pad[1 + y:1 + y + h, 1 + x:1 + x + w]
            for y in (-1, 0, 1) for x in (-1, 0, 1) if y or x]
    lone = np.nonzero(sum((n == label).astype(np.int8) for n in near) <= 1)
    if len(lone[0]):
        votes = np.zeros((len(lone[0]), count), dtype=np.int16)
        rows = np.arange(len(votes))
        for n in near:
            votes[rows, n[lone]] += 1
        label = label.copy()
        label[lone] = votes.argmax(1)
    return label


def lock_flat(rgb, plan):
    """Every pixel becomes one of the given colours, exactly."""
    group = _nearest(rgb_to_oklab(_calm(rgb)), plan["src"])
    label = plan["who"][group].reshape(-1)
    idx, a, b, t = _blends(rgb)
    out = label.copy()
    out[idx] = np.where(t < 0.5, label[a], label[b])
    out = _drop_specks(out.reshape(rgb.shape[:2]), len(plan["rgb"]))
    return plan["rgb"][out].reshape(rgb.shape)


def lock_shaded(rgb, plan):
    """Moves each area to its given colour and keeps its light and shade.

    Every pixel follows the main colours near it (soft weights), so no hard
    line appears inside a gradient.
    """
    src, anchor, dst = plan["src"], plan["anchor"], plan["dst"]

    def fn(both):
        own, calm = rgb_to_oklab(both[:, :3]), rgb_to_oklab(both[:, 3:])
        d2 = ((calm[:, None] - src[None]) ** 2).sum(2)
        w = np.exp(-(d2 - d2.min(1, keepdims=True)) / (2 * 0.03 ** 2))
        w /= w.sum(1, keepdims=True)
        home_lab = w @ dst
        lab = home_lab + (own - w @ anchor) * np.array([1.0, TINT_KEPT, TINT_KEPT], dtype=np.float32)
        return _to_srgb(lab, home_lab)

    flat = _by_blocks(np.concatenate([rgb, _calm(rgb)], 2).reshape(-1, 6), fn, (3,))
    idx, a, b, t = _blends(rgb)
    base = flat.copy()
    flat[idx] = base[a] + t[:, None] * (base[b] - base[a])
    # Save Image cuts decimals off: a hair under the code would save one step darker
    return np.clip(flat + 2e-5, 0.0, 1.0).reshape(rgb.shape)


def lock_shares(rgb8, hexes):
    """How much of a picture is nearest to each given colour."""
    px = _sample(rgb8)
    who = _nearest(rgb_to_oklab(px / 255.0), rgb_to_oklab(_targets(hexes)))
    return (np.bincount(who, minlength=len(hexes)) / max(1, len(who))).tolist()


# ---- changing single colours -------------------------------------------------

CHANGE_GROUPS = 16
CHANGE_IS_NEAR = 0.05     # OKLab: a change belongs to a listed colour this near (state.mjs changeRows uses the same number)
SHADE_ANGLE = 0.45    # radians: how far a hue may turn in light and shade and still be the same material
SHADE_FROM = 0.01     # OKLab L: a light step under this is grain and is not made bigger
EDGE_REACH = 8        # px: how far an anti-aliased edge may spread before its two sides
FLAT_ART = 0.85       # share of settled pixels from which a picture is flat art (logos 95 %, photos 22 to 71 %)


def _same_material(a, b):
    """A lighter or darker shade of the same colour. Light scales a and b of
    OKLab together with L, so (a, b) / L stays put from shadow to sun."""
    ua, ub = a[1:] / max(a[0], 0.05), b[1:] / max(b[0], 0.05)
    ca, cb = float(np.hypot(*ua)), float(np.hypot(*ub))
    if min(ca, cb) < 0.05 or max(ca, cb) > 2.2 * min(ca, cb):
        return False      # grays have no shades to follow; cream is not a pale orange
    return float(ua @ ub) / (ca * cb) >= np.cos(SHADE_ANGLE)


def change_plan(rgb8, changes, count, reach=0.3):
    """changes = [(from_hex, to_hex)]. One plan per batch. Which of the
    picture's groups move, and with which change; the others stay as they are.

    reach 0..1: 0 = only the chosen colour, 0.3 = its light and dark shades too,
    1 = also pale reflections. A red car wants more, a red dress beside red
    lips less, so it is the user's slider and not a constant.
    """
    frm = rgb_to_oklab(_targets([c[0] for c in changes]))
    dst = rgb_to_oklab(_targets([c[1] for c in changes]))
    def labs(n):
        return rgb_to_oklab(np.array([c["rgb"] for c in find_palette(rgb8, n)]) / 255.0)
    # the colours on the face decide what belongs to a changed colour
    # (each change IS its nearest listed colour; a second one as near, white beside off-white, is a colour to keep)
    listed = labs(count)
    gap = np.sqrt(((frm[:, None] - listed[None]) ** 2).sum(2))
    own = {int(g.argmin()) for g in gap if g.min() <= CHANGE_IS_NEAR}
    rest = [c for i, c in enumerate(listed) if i not in own]
    far = min((float(gap[:, i].min()) for i in range(len(listed)) if i not in own), default=1.0)
    homes = np.array(list(frm) + rest, dtype=np.float32)
    src = np.concatenate([frm, labs(max(CHANGE_GROUPS, count))]).astype(np.float32)
    who = _nearest(src, homes, HUE_WEIGHT)
    who = np.where(who < len(frm), who, -1)
    if reach > 0:
        # only a change NEAR a listed colour takes shades: a leftover orange rule 0.12 away took the listed red dress
        # through the 26-degree shade angle (EP48 bug hunt, 12-20). Up to TWICE the near distance, not once: the same
        # red saved from another seed drifts 0.06 to 0.08, and at 0.05 the car then changed in patches (7 to 12 %)
        for g in np.flatnonzero(who < 0):
            kin = [i for i in range(len(frm)) if gap[i].min() <= 2 * CHANGE_IS_NEAR and _same_material(frm[i], src[g])]
            if kin:
                who[g] = min(kin, key=lambda i: ((frm[i] - src[g]) ** 2).sum())
    return {"src": src, "who": who, "frm": frm, "dst": dst, "reach": float(reach),
            "soft": min(0.03, max(0.004, far / 4))}      # a narrower blend only when a kept colour is very near


def _repaint(lab, a, b, art=False):
    """lab moved from colour a to colour b: a lands on b exactly, darker stays
    darker, a white shine stays white."""
    la, lb = max(float(a[0]), 0.02), float(b[0])
    down = min(lb / la, 3.0)
    up = min((1.0 - lb) / max(1.0 - la, 0.02), 3.0)
    d = lab[:, :1] - float(a[0])      # not la: a pure black must land on b exactly
    gain = np.where(d < 0, down, up)
    # a wobble of a few levels is the picture's grain, not its shading: it keeps its own size
    # (navy -> cream multiplied it by 3 and a flat logo came out blotchy); real shade and light scale as before
    gain = np.where(gain > 1, 1 + (gain - 1) * _ease(np.abs(d), SHADE_FROM, 3 * SHADE_FROM), gain)
    light = np.clip(lb + d * gain, 0.0, 1.0)
    home = a[1:] / la * lab[:, :1]
    size = float(a[1:] @ a[1:])
    # how much of the old colour is in the pixel (0 = a white shine); a gray has none to measure
    much = np.clip((lab[:, 1:] @ a[1:])[:, None] / max(size, 1e-9) * la / np.maximum(lab[:, :1], 0.05), 0.0, 1.5)
    much = 1.0 + (much - 1.0) * min(1.0, np.sqrt(size) / 0.05)
    if art:
        # flat art: a few per cent of strength either way is grain (a photo's cloth keeps every fold)
        much = 1.0 + (much - 1.0) * _ease(np.abs(much - 1.0), 0.05, 0.2)
    tint = lab[:, 1:] - home * much
    return np.concatenate([light, b[1:] / max(lb, 0.05) * light * much + tint * TINT_KEPT], 1)


def _to_srgb(lab, home_lab):
    """OKLab -> sRGB; out of range is pulled back towards home_lab, so its hue stays."""
    lin = (lab @ _M2I.T) ** 3 @ _M1I.T
    home = np.clip((home_lab @ _M2I.T) ** 3 @ _M1I.T, 0.0, 1.0)
    d = lin - home
    room = np.where(d > 1e-6, (1.0 - home) / np.maximum(d, 1e-6),
                    np.where(d < -1e-6, home / np.maximum(-d, 1e-6), 1.0))
    return linear_to_srgb(home + np.clip(room.min(1, keepdims=True), 0.0, 1.0) * d)


def _settled(rgb):
    """Pixels whose neighbours differ by 3 levels at most."""
    settled = np.ones(rgb.shape[:2], dtype=bool)
    for ax in (0, 1):
        d = np.abs(np.diff(rgb, axis=ax)).max(2) > 0.012
        if ax == 0:
            settled[1:] &= ~d
            settled[:-1] &= ~d
        else:
            settled[:, 1:] &= ~d
            settled[:, :-1] &= ~d
    return settled


def _edge_sides(rgb, art=None):
    """Anti-aliased edge pixels and the two settled areas they mix.

    Returns (index, a, b, t): flat positions of the edge pixels, of the first
    calm pixel on each side and how far the pixel is from a to b. Unlike
    `_blends` the sides are looked for past the whole edge, so a wide or
    sharpened edge (a light ring beside a dark line) is still one mix.
    Only for FLAT ART: in a photo skin beside a red dress also looks like a
    mix of red and white, and it turned blue.
    """
    h, w = rgb.shape[:2]
    flat = rgb.reshape(-1, 3)
    edge = np.zeros((h, w), dtype=bool)
    for ax in (0, 1):
        d = np.abs(np.diff(rgb, axis=ax)).max(2) > 0.04
        if ax == 0:
            edge[1:] |= d
            edge[:-1] |= d
        else:
            edge[:, 1:] |= d
            edge[:, :-1] |= d
    ys, xs = np.nonzero(edge)
    idx = ys * w + xs
    p = flat[idx]
    best = np.zeros(len(idx), dtype=np.float32)
    ba, bb = idx.copy(), idx.copy()
    bt = np.zeros(len(idx), dtype=np.float32)
    # a side is where the colour has SETTLED (a step of 3 levels at most), not where the edge test stops
    settled = _settled(rgb)
    if not (settled.mean() >= FLAT_ART if art is None else art):
        return idx[:0], idx[:0], idx[:0], bt[:0]

    def side(dy, dx, sign):
        at = np.full(len(idx), -1, dtype=np.int64)
        for k in range(1, EDGE_REACH + 1):
            y, x = ys + sign * k * dy, xs + sign * k * dx
            inside = (y >= 0) & (y < h) & (x >= 0) & (x < w)
            y, x = np.clip(y, 0, h - 1), np.clip(x, 0, w - 1)
            new = (at < 0) & inside & settled[y, x]
            at[new] = (y * w + x)[new]
        return at

    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        ia, ib = side(dy, dx, -1), side(dy, dx, 1)
        found = (ia >= 0) & (ib >= 0)
        ia, ib = np.where(found, ia, idx), np.where(found, ib, idx)
        a = flat[ia]
        ab = flat[ib] - a
        size2 = (ab * ab).sum(1)
        t = np.clip(((p - a) * ab).sum(1) / np.maximum(size2, 1e-9), 0.0, 1.0)
        off = p - a - t[:, None] * ab
        good = found & (size2 > 0.05) & ((off * off).sum(1) < 0.02 * size2) & (size2 > best * 1.02)
        best[good] = size2[good]
        ba[good], bb[good], bt[good] = ia[good], ib[good], t[good]
    keep = best > 0
    return idx[keep], ba[keep], bb[keep], bt[keep]


def _ease(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _strength_of(lab, a, strict=False):
    """How much of colour a's strength each pixel has, whatever its light.
    1 = as strong, 0 = gray. A gray `a` has no strength to compare."""
    ua = a[1:] / max(float(a[0]), 0.05)
    full = float(ua @ ua)
    if full < 0.08 ** 2:
        return np.ones((len(lab), 1), dtype=np.float32)
    part = (lab[:, 1:] @ ua)[:, None] / np.maximum(lab[:, :1], 0.05) / full
    if strict:
        return part
    # a weak colour (brown leather) is uneven by nature: the same small step is a big share of it
    return np.where(part < 1, 1 - (1 - part) * min(1.0, full ** 0.5 / 0.25), part)


def _same_hue(lab, a):
    """0..1 per pixel: its hue is the hue of `a`. Never for a gray `a`."""
    size = float(np.hypot(*a[1:]))
    if size / max(float(a[0]), 0.05) < 0.08:
        return np.zeros((len(lab), 1), dtype=np.float32)
    own = np.hypot(lab[:, 1], lab[:, 2])
    cos = (lab[:, 1:] @ a[1:]) / np.maximum(own * size, 1e-6)
    return _ease(cos, np.cos(0.5), np.cos(0.3))[:, None]


def change_colors(rgb, plan):
    """The picture with the planned colours moved; every other pixel unchanged.

    A pale pixel of the same hue moves only NEXT TO the changed area: the
    reflections on a red car belong to the car, the lips above a red dress do
    not belong to the dress.
    """
    src, who, reach = plan["src"], plan["who"], plan["reach"]
    h, w = rgb.shape[:2]
    sure_at, beside_at = 0.8 - 0.6 * reach, 0.28 - 0.26 * reach
    # flat art or not is decided ONCE per batch (plan["art"], set by the node), or a grainy logo video flickers
    art = plan.get("art")
    if art is None:
        art = bool(_settled(rgb).mean() >= FLAT_ART)

    def fn(both):
        own, calm = rgb_to_oklab(both[:, :3]), rgb_to_oklab(both[:, 3:])
        d2 = ((calm[:, None] - src[None]) ** 2).sum(2)
        near = np.exp(-(d2 - d2.min(1, keepdims=True)) / (2 * plan["soft"] ** 2))
        near /= near.sum(1, keepdims=True)
        out = np.zeros((len(own), 7), dtype=np.float32)   # sure move, all move, how sure
        claims = np.zeros((len(own), 1), dtype=np.float32)
        for i in range(len(plan["frm"])):
            k = near[:, who == i].sum(1, keepdims=True)
            part = _strength_of(calm, plan["frm"][i])
            wide = k * _ease(part, 0.1, 0.25)
            if reach > 0:
                # beside the area the pixel's own hue decides, not its group: a dark reflection sits in a gray group
                # (the strict strength: a warm white wall has the hue of brown leather too)
                strict = _strength_of(calm, plan["frm"][i], strict=True)
                wide = np.maximum(wide, _ease(strict, 0.2, 0.4) * _same_hue(calm, plan["frm"][i]))
                for j in range(len(plan["frm"])):
                    if j != i:
                        wide = wide * (1 - near[:, who == j].sum(1, keepdims=True))
            on = np.flatnonzero(np.maximum(k, wide)[:, 0] > 0.004)
            if not len(on):
                continue
            lab = _repaint(own[on], plan["frm"][i], plan["dst"][i], art).astype(np.float32)
            gray = np.concatenate([lab[:, :1], np.zeros((len(on), 2), np.float32)], 1)
            step = _to_srgb(lab, gray) - both[on, :3]
            sure = k[on] * _ease(part[on], sure_at, sure_at + 0.3)
            out[on, :3] += sure * step
            out[on, 3:6] += wide[on] * step
            claims[on] += wide[on]
            out[on, 6:] += sure
        out[:, 3:6] /= np.maximum(claims, 1.0)   # two changed shades of one hue share a pale pixel, not move it twice
        return out

    res = _by_blocks(np.concatenate([rgb, _calm(rgb)], 2).reshape(-1, 6), fn, (7,))
    sure = Image.fromarray(np.rint(np.clip(res[:, 6], 0, 1) * 255).astype(np.uint8).reshape(h, w))
    sure = sure.filter(ImageFilter.BoxBlur(max(2, round(min(h, w) * 0.015))))
    # a big changed area reaches its neighbours; a small spot (lips) does not
    beside = _ease(np.asarray(sure, dtype=np.float32).reshape(-1, 1) / 255, beside_at, beside_at + 0.4 - 0.2 * reach)
    move = res[:, :3] + beside * (res[:, 3:6] - res[:, :3])
    # an edge pixel is the same mix of the two new colours as it was of the old ones (not a gray dotted line):
    # first the near neighbours (a corner where three colours meet has no settled side), then past the whole edge
    i0, a0, b0, t0 = _blends(rgb)
    base = move.copy()
    move[i0] = base[a0] + t0[:, None] * (base[b0] - base[a0])
    touched = np.abs(move).max(1, keepdims=True) > 1e-4
    flat = rgb.reshape(-1, 3)
    out = np.where(touched, np.clip(flat + move + 2e-5, 0.0, 1.0), flat)
    idx, a, b, t = _edge_sides(rgb, art)
    moved = touched[a, 0] | touched[b, 0]
    idx, a, b, t = idx[moved], a[moved], b[moved], t[moved]
    out[idx] = out[a] + t[:, None] * (out[b] - out[a])
    return out.astype(np.float32).reshape(rgb.shape)


# ---- the swatches picture --------------------------------------------------

SHEET_W = 1200


def share_text(share):
    pct = share * 100
    return "<1%" if 0 < pct < 1 else "%d%%" % int(pct + 0.5)


def _font(name, size):
    try:
        return ImageFont.truetype(os.path.join(_ASSETS, "fonts", name), size)
    except Exception:
        return ImageFont.load_default(size)


def _fit(draw, text, font, width):
    if draw.textlength(text, font=font) <= width:
        return text
    while text and draw.textlength(text + "...", font=font) > width:
        text = text[:-1]
    return text.rstrip() + "..."


def swatch_sheet(colors):
    """PIL picture: a bar with every colour at its share, then one card each.
    Every row is full: a shorter last row gets wider cards."""
    gap, pad, bar, block, text_h = 20, 48, 110, 200, 84
    n = max(1, len(colors))
    rows = 1 if n <= 4 else 2 if n <= 12 else -(-n // 6)
    per = [n // rows + (1 if r < n % rows else 0) for r in range(rows)]
    height = pad * 2 + bar + rows * (gap + block + text_h)
    im = Image.new("RGB", (SHEET_W, height), (255, 255, 255))
    d = ImageDraw.Draw(im)
    edge = (214, 214, 214)
    inner = SHEET_W - 2 * pad
    shown = [c for c in colors if c["share"] > 0]
    parts = [max(c["share"], 0.006) for c in shown]
    x, total = float(pad), sum(parts) or 1.0
    for c, part in zip(shown, parts):
        x2 = x + inner * part / total
        d.rectangle([round(x), pad, max(round(x), round(x2) - 1), pad + bar - 1], fill=tuple(c["rgb"]))
        x = x2
    d.rectangle([pad, pad, SHEET_W - pad - 1, pad + bar - 1], outline=edge)
    name_font = _font("Inter-Variable.ttf", 24)
    code_font = _font("JetBrainsMono-Variable.ttf", 21)
    left = iter(colors)
    for r, k in enumerate(per):
        y = pad + bar + gap + r * (gap + block + text_h)
        w = (inner - gap * (k - 1)) / k
        for j in range(k):
            c = next(left, None)
            if c is None:
                break
            x1 = round(pad + j * (w + gap))
            x2 = round(pad + j * (w + gap) + w) - 1
            d.rectangle([x1, y, x2, y + block - 1], fill=tuple(c["rgb"]), outline=edge)
            d.text((x1, y + block + 12), _fit(d, c["name"], name_font, x2 - x1), fill=(26, 26, 26), font=name_font)
            d.text((x1, y + block + 47), c["hex"], fill=(80, 80, 80), font=code_font)
            pct = share_text(c["share"])
            d.text((x2 - d.textlength(pct, font=code_font), y + block + 47), pct, fill=(80, 80, 80), font=code_font)
    return im
