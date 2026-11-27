"""Props Pixaroma - the pure part: reading what the browser injected (no ComfyUI imports, testable alone).

The browser sends, in the hidden PropsState input, only what something downstream reads:
  image / mask / depth / normal / zones
      "pixaroma_props/props_<16 hex>[_mask|_depth|_normal|_zones].png [temp]" (drawn and uploaded at Run)
  w / h                       the picture size
  prop_text / camera_text     the props and the camera in words
Every field is checked here; anything else is dropped.
"""
from __future__ import annotations

import json
import math
import re

CAPTURE_SUBFOLDER = "pixaroma_props"
PASSES = ("image", "mask", "depth", "normal", "zones")
_SUFFIX = {"image": "", "mask": "_mask", "depth": "_depth", "normal": "_normal", "zones": "_zones"}
# exactly the names js/props_pixaroma/index.js writes; a traversal attempt fails this and reads as "no picture"
_CAPTURE_RE = re.compile(r"^pixaroma_props/props_([0-9a-f]{16})(_mask|_depth|_normal|_zones)?\.png \[temp\]$")
SIZE_MIN, SIZE_MAX = 256, 2048
TEXT_MAX = 6000
# control characters except tab and newline
_CTRL_RE = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")


def _side(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if not math.isfinite(value):
        return None
    v = int(round(value))
    return v if SIZE_MIN <= v <= SIZE_MAX else None


def _text(value):
    if not isinstance(value, str):
        return None
    return _CTRL_RE.sub("", value)[:TEXT_MAX].strip()


def parse_state(raw):
    """The injected JSON -> {image, mask, depth, normal, zones, w, h, prop_text, camera_text}.

    A picture field that is missing, malformed, or belongs to ANOTHER run (a different 16-hex key than the other
    pictures sent with it) is "". Texts missing are None.
    """
    st = {}
    if isinstance(raw, str) and raw:
        try:
            st = json.loads(raw)
        except (ValueError, TypeError):
            st = {}
    if not isinstance(st, dict):
        st = {}
    out = {"w": _side(st.get("w")), "h": _side(st.get("h"))}
    key = None
    for name in PASSES:
        value = st.get(name)
        m = _CAPTURE_RE.match(value) if isinstance(value, str) else None
        # the suffix must be this pass's own, and every picture of one run shares one key, so two runs never mix
        if m and (m.group(2) or "") == _SUFFIX[name] and (key is None or m.group(1) == key):
            key = m.group(1)
            out[name] = value
        else:
            out[name] = ""
    for name in ("prop_text", "camera_text"):
        out[name] = _text(st.get(name))
    return out


def outputs_consumed(prompt, unique_id, indexes):
    """True when any node in the API prompt reads one of this node's `indexes` outputs.
    When it cannot tell, it says yes (the strict answer)."""
    if not isinstance(prompt, dict) or unique_id is None:
        return True
    uid = str(unique_id)
    for entry in prompt.values():
        inputs = entry.get("inputs") if isinstance(entry, dict) else None
        if not isinstance(inputs, dict):
            continue
        for value in inputs.values():
            if (isinstance(value, (list, tuple)) and len(value) == 2
                    and str(value[0]) == uid and value[1] in indexes):
                return True
    return False
