"""Palette Pixaroma - the main colours of a picture, single colours changed, or a picture locked to given colours.

Find colors: 3 to 12 main colours with hex, a plain name and their share.
Change colors: swaps single colours for new ones, shades included; the rest of the picture stays.
Lock colors: moves the picture to a typed (or wired) list of hex codes, because
image models follow hex codes in a prompt poorly.

The settings live on the node (properties) and the browser injects them as the
hidden PaletteState. No IS_CHANGED: the state travels in the prompt. The colour
maths is in _palette_helpers.py (numpy + PIL). Patterns: .claude/patterns/palette.md
"""
import json

from . import _palette_helpers as P


def read_state(raw):
    """A clean state dict; anything missing or unreadable is the default."""
    try:
        data = json.loads(raw) if isinstance(raw, str) else raw
    except Exception:
        data = None
    if not isinstance(data, dict):
        data = {}

    def number(key, default, lo, hi):
        try:
            return min(hi, max(lo, int(round(float(data.get(key, default))))))
        except (TypeError, ValueError, OverflowError):
            return default

    changes, seen = [], set()
    for pair in data.get("changes") if isinstance(data.get("changes"), list) else []:
        if isinstance(pair, (list, tuple)) and len(pair) == 2:
            a, b = (P.parse_hex_list(x, 1) for x in pair)
            if a and b and a != b and a[0] not in seen and len(changes) < P.MAX_LOCK:
                seen.add(a[0])
                changes.append((a[0], b[0]))

    return {
        "mode": data.get("mode") if data.get("mode") in ("change", "lock") else "find",
        "changes": changes,
        "reach": number("reach", 30, 0, 100),
        "count": number("count", 8, P.MIN_COLORS, P.MAX_COLORS),
        "text": data.get("text") if isinstance(data.get("text"), str) else "",
        "look": "flat" if data.get("look") == "flat" else "shade",
        "strength": number("strength", 100, 0, 100),
    }


class PixaromaPalette:
    DESCRIPTION = (
        "Palette Pixaroma - finds the main colors of a picture, changes single colors, or moves the whole picture to the colors you give it.\n\n"
        "Find colors: 3 to 12 main colors with their hex code, a plain color name and how much of the picture each "
        "one fills. Click a color to copy its hex. The names go into a prompt, the hex codes into any text input.\n\n"
        "Change colors: click a color of the picture and pick a new one. Its lighter and darker shades move with it, the "
        "rest of the picture stays as it is.\n\n"
        "Lock colors: type your brand colors as hex codes, or wire them in, and the picture is moved to them. "
        "Best on logos, posters and illustrations."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "image": ("IMAGE", {
                    "tooltip": "The picture to read the colors from, or to lock to your colors. A batch gets one "
                               "palette for all its pictures.",
                }),
            },
            "optional": {
                "colors": ("STRING", {
                    "forceInput": True,
                    "tooltip": "Hex codes from another node, for example the hex output of a second Palette. When "
                               "something is wired here the node locks the picture to these colors.",
                }),
                "mask": ("MASK", {
                    "tooltip": "Optional. Work only inside the mask: the colors are read there and only that area "
                               "changes. An empty mask means the whole picture.",
                }),
            },
            "hidden": {"PaletteState": ("STRING", {"default": "{}"})},
        }

    RETURN_TYPES = ("IMAGE", "IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "swatches", "names", "hex")
    OUTPUT_TOOLTIPS = (
        "Find colors: the same picture, unchanged. Change colors and Lock colors: the picture in its new colors.",
        "A picture of the palette: every color with its name, hex code and share.",
        "The color names as text for a prompt, for example: cream white, pine green, bright orange.",
        "The hex codes as text, for example: #fbecd7, #0f3f25. Wire it into the colors input of another Palette.",
    )
    FUNCTION = "run"
    OUTPUT_NODE = True
    CATEGORY = "👑 Pixaroma/🖼️ Image"

    def run(self, image, colors=None, mask=None, PaletteState="{}"):
        import numpy as np
        import torch

        st = read_state(PaletteState)
        # the face shows Lock whenever the input is wired, so a wired text decides here too
        mode = "lock" if colors is not None else st["mode"]
        pixels = torch.nan_to_num(image[..., :3].detach().cpu().float(), nan=0.0).clamp(0, 1)
        if pixels.shape[-1] < 3:
            pixels = pixels[..., :1].repeat(1, 1, 1, 3)
        frames = pixels.numpy()
        area = self._area(mask, frames)
        tall = self._tall(frames, area)

        out = image
        shown = None
        if mode != "lock":
            found = shown = P.find_palette(tall, st["count"])
            if mode == "change" and st["changes"]:
                plan = P.change_plan(tall, st["changes"], st["count"], st["reach"] / 100.0)
                # flat art (a logo) or a photo: one answer for the whole batch, so a video does not flicker
                plan["art"] = float(np.mean([P._settled(f).mean() for f in frames])) >= P.FLAT_ART
                done = self._paint(frames, area, P.change_colors, plan)
                out = torch.from_numpy(done)
                found = P.find_palette(self._tall(done, area), st["count"])
        else:
            hexes = P.parse_hex_list(colors if colors is not None else st["text"])
            if not hexes:
                where = ("The text wired into colors has no hex code in it."
                         if colors is not None else "Lock colors has no colors yet.")
                raise ValueError("Palette Pixaroma: " + where + " Give it codes like #f66744, or use Find colors.")
            if st["strength"] > 0:
                paint = P.lock_flat if st["look"] == "flat" else P.lock_shaded
                done = self._paint(frames, area, paint, P.lock_plan(tall, hexes), st["strength"] / 100.0)
                out, tall = torch.from_numpy(done), self._tall(done, area)
            found = [{"hex": x, "rgb": [int(x[i:i + 2], 16) for i in (1, 3, 5)], "share": s}
                     for x, s in zip(hexes, P.lock_shares(tall, hexes))]
        for colors_of in (found, shown or []):
            for c, name in zip(colors_of, P.name_colors([c["hex"] for c in colors_of])):
                c["name"] = name

        sheet = np.asarray(P.swatch_sheet(found), dtype=np.float32) / 255.0
        # the face lists the colours that came IN, also when some were changed: those are the ones to click
        ui = {"mode": "lock" if mode == "lock" else "find", "count": st["count"],
              "colors": [[c["hex"], c["name"], round(c["share"], 4)] for c in shown or found]}
        return {
            "ui": {"pixaroma_palette": [ui]},
            "result": (out, torch.from_numpy(sheet)[None],
                       ", ".join(c["name"] for c in found), ", ".join(c["hex"] for c in found)),
        }

    @staticmethod
    def _area(mask, frames):
        """MASK -> (n, H, W) at the picture's size, or None for the whole picture."""
        import torch

        if mask is None:
            return None
        m = torch.nan_to_num(mask.detach().cpu().float(), nan=0.0).clamp(0, 1)
        m = m.reshape(-1, *m.shape[-2:])
        if not bool((m > 0.004).any()):      # asked before resizing; a soft mask under .5 is not an empty one
            return None
        if m.shape[1:] != frames.shape[1:3]:
            m = torch.nn.functional.interpolate(m[:, None], size=frames.shape[1:3], mode="bilinear")[:, 0]
        return m.numpy()

    @staticmethod
    def _tall(frames, area=None):
        """The batch as ONE tall uint8 picture (one palette for all of it), thinned on a long video.
        With a mask: a column of the pixels inside it."""
        import numpy as np

        b, h, w = frames.shape[:3]
        thin = max(1, int((b * h * w / 4_000_000) ** 0.5))
        small = np.rint(frames[:, ::thin, ::thin] * 255).astype(np.uint8)
        if area is not None:
            inside = np.stack([area[i % len(area)][::thin, ::thin] > 0.5 for i in range(b)])
            if inside.any():
                return small[inside][:, None]
        return small.reshape(-1, small.shape[2], 3)

    @staticmethod
    def _paint(frames, area, paint, plan, strength=1.0):
        import comfy.model_management as mm
        import comfy.utils
        import numpy as np

        out = np.empty_like(frames)
        bar = comfy.utils.ProgressBar(len(frames))
        for i, frame in enumerate(frames):
            mm.throw_exception_if_processing_interrupted()
            done = paint(frame, plan)
            k = strength if area is None else strength * area[i % len(area)][..., None]
            out[i] = done if area is None and strength >= 1 else np.where(k >= 1, done, frame + (done - frame) * k)
            bar.update(1)
        return out


NODE_CLASS_MAPPINGS = {"PixaromaPalette": PixaromaPalette}
NODE_DISPLAY_NAME_MAPPINGS = {"PixaromaPalette": "Palette Pixaroma"}
