"""Prompt Presets Pixaroma - the pure part (no ComfyUI imports, testable on its own).

Two jobs:

1. build_text(template, values): the final prompt. A template like
   "{style}, showing {subject}. The background fills the whole picture."
   gets its {words} filled. An EMPTY word is dropped together with the comma or
   the small word glued to it ("to", "of", "as"...), so the output never shows a
   literal "{subject}" or a dangling ", as ." (DESIGN.md section 3). The browser
   has a byte-identical copy in js/prompt_presets/build.mjs for the live preview;
   `D:\\Claude Tests\\_prompt_presets\\parity.py` keeps the two equal. Only plain
   ASCII whitespace classes are used on purpose: Python's \\s and JavaScript's \\s
   disagree on a handful of Unicode spaces (prompt-each.md #37).

2. The user's own file: <ComfyUI user dir>/pixaroma/prompt_presets.json. ONE file,
   never a path built from user text (path-containment.md #1). Copied from
   _ai_prompt_presets.py: utf-8-sig read, an unreadable file is NOT read as empty
   and the write path refuses, atomic write through a per-process temp name. NEW:
   a `rev` counter, so a save from a stale tab is refused instead of undoing the
   other tab's edits (the cross-tab loss Prompt Pixaroma still has, prompt.md #32).
   The user's pictures live INSIDE this file as small data URLs (256 px WebP made
   in the browser): no picture upload route and no picture files, so no new
   filesystem write surface for the Registry scanner (registry-compliance.md 4e.2).
"""
import json
import os
import re
import threading

MAX_ITEMS = 150          # = js MAX_RUN, every category whole (biggest 143, 12-18); prompts one Run may produce ("Run them all" on a big Favorites list)
MAX_TEXT = 20_000        # one template / one value
MAX_NAME = 80
MAX_USER_PRESETS = 2000
MAX_USER_CATS = 200
MAX_PICTURE = 160_000    # characters of one data URL (a 256 px WebP is ~10-20 KB = ~14-27k chars)
MAX_FILE = 40_000_000    # bytes of the whole user file

_WS = "[ \\t\\n\\r]"
_KEY_RE = re.compile(r"\{([a-z0-9_]+)\}")
# re.ASCII: Python's IGNORECASE would also fold the long s, the dotless i and the Kelvin sign into s / i / k,
# which JS /i (no u flag) does not, so the face and the Run could build different text (review 2026-12-14).
_GLUE_BEFORE = re.compile(
    r"(?:,[ \t\n\r]*|[ \t\n\r]+(?:of|with|in|to|at|as|from|for|on|into|like|showing)[ \t\n\r]+)$",
    re.IGNORECASE | re.ASCII)
# "showing" is glue since the medium-first template "{style}, showing {subject}." (tested 2026-12-14 22:08).
# A lone full stop right after an emptied box at a sentence start goes too: both boxes empty made
# ". The artwork fills ..." (554 shipped cases); never part of an ellipsis.
_LEAD_AFTER = re.compile(r"^[ \t\n\r]*(?:,[ \t\n\r]*(?:(?:as|showing)[ \t\n\r]+)?|\.(?!\.))",
                         re.IGNORECASE | re.ASCII)
_ID_RE = re.compile(r"^[a-z0-9][a-z0-9\-]{0,63}$")
_USER_ID_RE = re.compile(r"^u-[a-z0-9\-]{1,62}$")
_FIELD_KEY_RE = re.compile(r"^[a-z0-9_]{1,40}$")
_PICTURE_RE = re.compile(r"^data:image/(?:webp|png|jpeg|avif);base64,[A-Za-z0-9+/=]+$")


def _strip_ws(s):
    return re.sub("^" + _WS + "+|" + _WS + "+$", "", s)


def clean_value(v):
    """A box value as it goes into the text: trimmed, no trailing full stop or comma."""
    if not isinstance(v, str):
        return ""
    v = _strip_ws(v[:MAX_TEXT])
    return re.sub("[.,;" + _WS[1:-1] + "]+$", "", v)


def _ends_sentence(s):
    t = _strip_ws(s)
    return t == "" or t[-1] in ".!?:"


def tidy(s):
    s = re.sub(r"[ \t]{2,}", " ", s)
    s = re.sub(r"[ \t]+([,.;:!?])", r"\1", s)
    s = re.sub(r"[,;]+([ \t\n\r]*[.!?])", r"\1", s)
    s = re.sub(r"(?<!\.)\.\.(?!\.)", ".", s)
    s = re.sub(r"^[ \t\n\r,;]+", "", s)
    s = _strip_ws(s)
    if s and "a" <= s[0] <= "z":
        s = s[0].upper() + s[1:]
    return s


def build_text(template, values):
    """Fill {words}; an empty word takes its glue with it. Values are never re-scanned
    for {words}, so a box holding "{style}" stays literal text."""
    if not isinstance(template, str):
        return ""
    template = template[:MAX_TEXT]
    values = values if isinstance(values, dict) else {}
    out = ""
    pos = 0
    skip_lead = False
    for m in _KEY_RE.finditer(template):
        chunk = template[pos:m.start()]
        if skip_lead:
            chunk = _LEAD_AFTER.sub("", chunk, count=1)
            skip_lead = False
        out += chunk
        pos = m.end()
        v = clean_value(values.get(m.group(1)))
        if v:
            out += v
            continue
        g = _GLUE_BEFORE.search(out)
        if g and not _ends_sentence(out[:g.start()]):
            out = out[:g.start()]
        elif _ends_sentence(out):
            skip_lead = True
    tail = template[pos:]
    if skip_lead:
        tail = _LEAD_AFTER.sub("", tail, count=1)
    return tidy(out + tail)


# ---- the Background box (12-17). A mirror of build.mjs (namesPlace / joinBackground / buildPrompt): the value is
# JOINED to the subject instead of being a word of every template, so the user's own presets and older snapshots take
# it too. An empty background adds nothing, except EMPTY_BG below. A template with its own {background} word gets
# the value there. parity.py covers all three.
_WSP = "[ \\t\\n\\r]+"
_PREPS = ("in|on|at|under|inside|against|near|by|beside|through|across|over|above|outside|behind|along|around|among"
          "|into|within|beneath|between|before|crossing|amid|amidst")
_PLACES = (
    "background|backdrop|paper|street|highway|road|alley|sidewalk|city|town|village|market|square|park|garden|yard"
    "|courtyard|field|meadow|lawn|grass|forest|clearing|prairie|savanna|bamboo|woods|wood|jungle|swamp|desert|dunes?|sand|beach|shore|coast|sea|ocean|water"
    "|lake|pond|river|stream|waterfall|harbou?r|pier|bridge|island|cliff|mountain|mountainside|hill|hillside|valley|canyon"
    "|cave|snow|ice|rain|fog|mist|storm|sky|clouds?|outer space|deep space|moon|stars|sunset|sunrise|dusk|dawn|night|room|bedroom|kitchen"
    "|bathroom|office|studio|workshop|garage|library|school|classroom|cafe|bar|restaurant|shop|store|museum|gallery|church"
    "|temple|castle|palace|house|home|barn|farm|tower|station|train|stage|stadium|arena|gym|rooftop|balcony|porch|window|ballroom|hallway|airport|mars|arctic"
    "|windowsill|doorway|wall|floor|table|desk|shelf|bench|pedestal|ruins|battlefield|landscape|scene|environment|setting|surroundings"
    "|countryside|orchard|vineyard|greenhouse|pool|bay|lagoon|reef|tunnel|corridor|lobby|hotel|hospital"
    "|factory|warehouse|laboratory|lab|theat(?:er|re)|circus|carnival|diner|pub|bakery|attic|basement"
    "|cellar|cabin|cottage|tent|campsite|playground|zoo|aquarium|spaceship|planet|crater|volcano|glacier"
    "|iceberg|trail|path|railway|subway|platform|dock|deck|horizon|wilderness|marsh|moor|plaza|avenue"
    "|lane|downtown|suburbs?|waves|canal|doorstep|stairway|trees?|flowers|mushrooms|bushes|ferns|reeds"
    "|cathedral|monastery|chapel|dungeon|cockpit|bathtub|cage|treehouse|fireplace|campfire|car|boat|nature|wild|slope"
    "|mountaintop|wild west|old west|waters|concert|party|bus stop|sofa|couch|bed|armchair|chair|throne|café|cafÉ"
    "|new york|london|paris|rome|venice|tokyo|berlin|barcelona|amsterdam")
_SCENES = ("landscape|cityscape|seascape|skyline|scenery|coastline|village|city|town|street|forest|jungle|valley|beach"
           "|harbou?r|meadow|garden|mountain|mountains|waterfall|canyon|desert|river|lake|island"
           "|living room|room|bedroom|kitchen|bathroom|cafe|library|classroom|office|workshop|interior|market"
           "|square|park|field|road|highway|alley|courtyard|farm|swamp|cave|ruins|battlefield|sunset|sunrise"
           "|panorama|sea|ocean|coast|shore|bay|pond|glacier|volcano|dunes|countryside|scene|hallway|corridor|pool")
_WORDS = "(?:[^ \\t\\n\\r,.;:!?]+" + _WSP + "){0,4}"
# "in a forest green coat" is clothes, not a place
_COLORS = ("green|blue|white|black|red|yellow|orange|pink|purple|violet|brown|grey|gray|gold|silver|beige|cream"
           "|teal|turquoise|dark|light|pale|deep|bright|style|styled|wool|leather|denim|silk|cotton|linen|knit"
           "|knitted|velvet")
_CLOTHES = ("coat|raincoat|jacket|dress|suit|tuxedo|hat|shirt|t-shirt|blouse|hoodie|sweater|pullover|cardigan"
            "|vest|boots|shoes|sneakers|trousers|pants|jeans|skirt|gown|robe|cloak|scarf|gloves|uniform|outfit"
            "|costume|overalls|pajamas|pyjamas|shorts|armou?r|helmet|apron")
_WORN = "(?!" + _WSP + "(?:(?:" + _COLORS + ")" + _WSP + "){0,3}(?:" + _CLOTHES + ")s?(?![a-z]))"
# "in space" on its own only: "in view with space around it" is not a place
_PLACE_RE = re.compile("(?:^|[^a-z])(?:(?:" + _PREPS + ")" + _WSP + _WORDS + "(?:" + _PLACES + ")s?|in" + _WSP
                       + "space|(?:white|black|empty) space|underwater|outdoors|indoors)(?![a-z])" + _WORN, re.IGNORECASE | re.ASCII)
# A name with a capital letter after in / at / near: "in Paris" (not "in Victorian dress")
_NAMED_RE = re.compile("(?:^|[^A-Za-z])(?:[Ii]n|[Aa]t|[Nn]ear)" + _WSP + "(?:the" + _WSP + ")?[A-Z][a-z]+(?![A-Za-z])(?!" + _WSP
                       + "(?:[a-z]+" + _WSP + "){0,2}(?:" + _CLOTHES + "|style|fashion)s?(?![a-z]))")
# \Z, not $: Python's $ also matches before a trailing newline, JavaScript's does not
_SCENE_RE = re.compile("^" + _WORDS + "(?:" + _SCENES + ")s?(?:\\Z|[,.;]|" + _WSP
                       + "(?:with|at|in|under|by|on|of|and|from|during|near|after|before|covered|full|seen)(?![a-z]))",
                       re.IGNORECASE | re.ASCII)


def names_place(subject):
    """True when the subject already says where it is: a preset's EXAMPLE background then
    stands down and no words are added for an empty box. When in doubt it is a place (= nothing is added)."""
    s = clean_value(subject)
    return bool(_PLACE_RE.search(s) or _SCENE_RE.search(s) or _NAMED_RE.search(s))


def _example_steps_aside(subject):
    """The example background goes when the user's own subject is empty (nothing to put behind it: "showing on a plain
    dark backdrop") or says where it is."""
    return not clean_value(subject) or names_place(subject)


def join_background(subject, background):
    s, b = clean_value(subject), clean_value(background)
    if not b:
        return s
    return s + ", " + b if s else b


# An EMPTY box and a subject that names no place: the template says which words come in (build.mjs EMPTY_BG, the same
# words). Graphic styles end in "The background fills ...", photo looks and atmospheric styles in "The scene fills ...";
# sculpture, edits and older texts have neither sentence: nothing is added there.
EMPTY_BG = (
    ("The background fills", "large in the picture, on a plain one-color background"),
    ("The scene fills", "in an environment that fits the subject and the mood"),
)


# A style's own fallback background (build.mjs GROUND_LEAD, `ground`): replaces only the plain words of "The background
# fills"; "The scene fills" keeps its place words.
GROUND_LEAD = "large in the picture, "
MAX_GROUND = 300


def empty_background(template, subject, background, ground=""):
    """Those words, or "" when none are needed (a template with its own {background} has its own words around it)."""
    if not isinstance(template, str) or "{subject}" not in template or "{background}" in template or clean_value(background):
        return ""
    if not re.search("[A-Za-z]", clean_value(subject)) or names_place(subject):
        return ""
    hit = next((i for i, (sentence, _w) in enumerate(EMPTY_BG) if sentence in template), None)
    if hit is None:
        return ""
    g = clean_value(ground[:MAX_GROUND]) if isinstance(ground, str) else ""
    return GROUND_LEAD + g if g and hit == 0 else EMPTY_BG[hit][1]


def build_prompt(template, values, bg=False, bg_auto=False, ground=""):
    """One item of a Run -> its final text. bg = this text takes a background (Text to image); bg_auto = the
    background is the preset's example AND the subject is the user's own (typed or wired)."""
    v = dict(values) if isinstance(values, dict) else {}
    has_subject = isinstance(template, str) and "{subject}" in template
    if bg_auto and has_subject and _example_steps_aside(v.get("subject")):
        v["background"] = ""
    if bg:
        v["background"] = clean_value(v.get("background")) or empty_background(template, v.get("subject"), v.get("background"), ground)
    if bg and has_subject and "{background}" not in template:
        if clean_value(v.get("background")):
            v["subject"] = join_background(v.get("subject"), v.get("background"))
    return build_text(template, v)


def build_items(items, subject=None, background=None):
    """parse_state's items + the WIRED subject / background (None = not wired) -> (prompts, names), the empty ones left
    out. The node's whole build, here so the metadata readers (_civitai_graph_walk.py) give the text the node sent."""
    wired = subject if isinstance(subject, str) else None
    wired_bg = background if isinstance(background, str) else None
    prompts, names = [], []
    for it in items:
        values = dict(it["values"])
        if wired is not None:
            values["subject"] = wired
        # The example background stands down when the user's own subject names a place. A wired background is
        # the user's own choice, so it never does.
        auto = wired_bg is None and it["bgEx"] and (wired is not None or not it["subjEx"])
        if wired_bg is not None:
            values["background"] = wired_bg
        text = build_prompt(it["template"], values, it["bg"], auto, it["ground"])
        if text:
            prompts.append(text)
            names.append(it["name"])
    return prompts, names


def parse_state(raw):
    """The injected run state -> [{"name", "template", "values", "bg", "bgEx", "subjEx", "ground"}] (at most MAX_ITEMS).

    The browser decides WHAT runs (one preset, a random one picked at Run, or every
    visible one of a category) and sends each item's template and box values. Python
    only builds the text, because only Python sees a WIRED subject. Mix with (a second style): the browser sends the
    template with the mix words in it and the second style as the value of {style_b}, so nothing is special here; the
    name is "First + Second"."""
    try:
        data = json.loads(raw) if isinstance(raw, str) else raw
    except Exception:
        return []
    items = data.get("items") if isinstance(data, dict) else None
    if not isinstance(items, list):
        return []
    out = []
    for it in items[:MAX_ITEMS]:
        if not isinstance(it, dict):
            continue
        tpl = it.get("template")
        if not isinstance(tpl, str) or not tpl.strip():
            continue
        vals = it.get("values") if isinstance(it.get("values"), dict) else {}
        vals = {str(k)[:40]: (v if isinstance(v, str) else "") for k, v in list(vals.items())[:60]}
        name = it.get("name") if isinstance(it.get("name"), str) else ""
        out.append({"name": name[:2 * MAX_NAME + 3], "template": tpl[:MAX_TEXT], "values": vals,
                    "bg": it.get("bg") is True, "bgEx": it.get("bgEx") is True, "subjEx": it.get("subjEx") is True,
                    "ground": it["ground"][:MAX_GROUND] if isinstance(it.get("ground"), str) else ""})
    return out


# ---------------------------------------------------------------- OURS (shipped, read only)

_OURS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                     "assets", "prompt_presets", "presets.json")
_ours_cache = {"mtime": None, "data": None}
_ours_lock = threading.Lock()


def load_ours():
    """The shipped library, re-read only when the file changes. Never raises."""
    try:
        mtime = os.path.getmtime(_OURS)
    except OSError:
        return {"version": 1, "categories": [], "presets": []}
    with _ours_lock:
        if _ours_cache["mtime"] != mtime:
            try:
                with open(_OURS, "r", encoding="utf-8-sig") as fh:
                    _ours_cache["data"] = json.load(fh)
            except Exception:
                _ours_cache["data"] = {"version": 1, "categories": [], "presets": []}
            _ours_cache["mtime"] = mtime
        return _ours_cache["data"]


# ---------------------------------------------------------------- THEIRS (one file)

def user_store_path():
    """<ComfyUI user dir>/pixaroma/prompt_presets.json, or None if unknown."""
    try:
        import folder_paths
        base = folder_paths.get_user_directory()
    except Exception:
        return None
    if not base:
        return None
    return os.path.join(base, "pixaroma", "prompt_presets.json")


def empty_user():
    return {"version": 1, "rev": 0, "categories": [], "presets": [], "hidden": [], "favorites": [],
            "template_overrides": {}, "order": {"mode": "ours", "categories": []}}


def _s(v, cap):
    return v[:cap] if isinstance(v, str) else ""


def _fields(raw):
    out = {}
    if isinstance(raw, dict):
        for k, f in list(raw.items())[:20]:
            if isinstance(k, str) and _FIELD_KEY_RE.match(k) and isinstance(f, dict):
                out[k] = {"label": _s(f.get("label"), 60), "default": _s(f.get("default"), 2000)}
    return out


def _templates(raw):
    out = {}
    if isinstance(raw, dict):
        for mode in ("t2i", "edit"):
            v = raw.get(mode)
            out[mode] = v[:MAX_TEXT] if isinstance(v, str) else None
    return out


def _norm_preset(p):
    if not isinstance(p, dict):
        return None
    pid = p.get("id")
    if not isinstance(pid, str) or not (_USER_ID_RE.match(pid) or _ID_RE.match(pid)):
        return None
    name = _s(p.get("name"), MAX_NAME).strip()
    cat = p.get("cat")
    if not name or not isinstance(cat, str) or not (_USER_ID_RE.match(cat) or _ID_RE.match(cat)):
        return None
    out = {"id": pid, "cat": cat, "name": name, "style": _s(p.get("style"), MAX_TEXT)}
    text = p.get("text")
    if isinstance(text, dict):
        t = {m: text[m][:MAX_TEXT] for m in ("t2i", "edit") if isinstance(text.get(m), str) and text[m].strip()}
        if t:
            out["text"] = t
    f = _fields(p.get("fields"))
    if f:
        out["fields"] = f
    rep = p.get("replaces")
    if isinstance(rep, str) and _ID_RE.match(rep):
        out["replaces"] = rep
        br = p.get("base_rev")
        out["base_rev"] = br if isinstance(br, int) and 0 <= br < 10**6 else 0
    elif not _USER_ID_RE.match(pid):
        return None  # an id that is not ours-shaped "u-" must be an edited copy of ours
    for k in ("sub", "note"):
        v = _s(p.get(k), 200).strip()
        if v:
            out[k] = v
    # the style's own fallback background; an EMPTY one is kept too: on an edited copy of ours it switches ours off
    if isinstance(p.get("ground"), str):
        out["ground"] = _s(p["ground"], MAX_GROUND).strip()
    pic = p.get("picture_data")
    if isinstance(pic, str) and len(pic) <= MAX_PICTURE and _PICTURE_RE.match(pic):
        out["picture_data"] = pic
    tested = p.get("tested")
    if isinstance(tested, dict):
        t = {}
        for model, verdict in list(tested.items())[:12]:
            if isinstance(model, str) and re.match(r"^[a-z0-9.\-]{1,40}$", model) and isinstance(verdict, dict):
                t[model] = {m: verdict[m] for m in ("t2i", "edit")
                            if verdict.get(m) in ("works", "weak", "fails")}
        if t:
            out["tested"] = t
    return out


def _norm_cat(c):
    if not isinstance(c, dict):
        return None
    cid = c.get("id")
    name = _s(c.get("name"), MAX_NAME).strip()
    if not isinstance(cid, str) or not _USER_ID_RE.match(cid) or not name:
        return None
    out = {"id": cid, "name": name, "group": "Mine", "templates": _templates(c.get("templates"))}
    f = _fields(c.get("fields"))
    if f:
        out["fields"] = f
    return out


def _id_list(raw, cap=5000):
    out = []
    if isinstance(raw, list):
        for x in raw[:cap]:
            if isinstance(x, str) and len(x) <= 80 and re.match(r"^(cat:)?[a-z0-9][a-z0-9\-]*$", x) and x not in out:
                out.append(x)
    return out


def normalise_user(data):
    """A user file dict with every field present and bounded, or None when the shape is not ours."""
    if not isinstance(data, dict) or not isinstance(data.get("presets", []), list):
        return None
    out = empty_user()
    rev = data.get("rev")
    out["rev"] = rev if isinstance(rev, int) and 0 <= rev < 10**9 else 0
    cats = data.get("categories")
    cats = cats if isinstance(cats, list) else []
    out["categories"] = [c for c in (_norm_cat(c) for c in cats[:MAX_USER_CATS]) if c]
    seen = set()
    for p in (data.get("presets") or [])[:MAX_USER_PRESETS]:
        n = _norm_preset(p)
        if n and n["id"] not in seen:
            seen.add(n["id"])
            out["presets"].append(n)
    out["hidden"] = _id_list(data.get("hidden"))
    out["favorites"] = _id_list(data.get("favorites"))
    tov = data.get("template_overrides")
    if isinstance(tov, dict):
        for cid, t in list(tov.items())[:400]:
            if isinstance(cid, str) and _ID_RE.match(cid):
                out["template_overrides"][cid] = _templates(t)
    order = data.get("order")
    if isinstance(order, dict):
        mode = order.get("mode")
        out["order"] = {"mode": mode if mode in ("ours", "az", "mine") else "ours",
                        "categories": _id_list(order.get("categories"), 600),
                        # A-Z unless "Our order" was picked (store.mjs presetOrder): a file saved before the key
                        # existed has none, and turning that into "ours" flipped the list after the first save
                        "presets": "ours" if order.get("presets") == "ours" else "az"}
    return out


def read_user_checked(path=None):
    """(data, ok). ok is False ONLY when the file exists and could not be understood:
    an unreadable file read as empty is how the next save destroys a library
    (_ai_prompt_presets._read_checked, reference_lazy_store_write_back_destroys_data)."""
    path = path or user_store_path()
    if not path or not os.path.isfile(path):
        return empty_user(), True
    try:
        if os.path.getsize(path) == 0:
            return empty_user(), True
    except OSError:
        pass
    try:
        with open(path, "r", encoding="utf-8-sig") as fh:
            raw = json.load(fh)
    except Exception:
        return empty_user(), False
    if isinstance(raw, dict) and isinstance(raw.get("version"), int) and raw["version"] > 1:
        return empty_user(), False   # written by a NEWER Pixaroma: read as empty, the next save would wipe it
    data = normalise_user(raw)
    if data is None:
        return empty_user(), False
    if raw.get("presets") and not data["presets"]:
        return empty_user(), False   # the container looked right, not one entry did: a future schema
    return data, True


def _write(path, blob):
    """Write the already-encoded text (the one whose size was checked) through a temp file + os.replace."""
    tmp = "%s.%d.%d.tmp" % (path, os.getpid(), threading.get_ident())
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(tmp, "wb") as fh:
            fh.write(blob)
        os.replace(tmp, path)
        return True
    except Exception:
        return False
    finally:
        try:
            if os.path.exists(tmp):
                os.remove(tmp)
        except OSError:
            pass


_UNREADABLE = ("Your presets file could not be read, so nothing was saved rather than overwrite what is "
               "inside it. Move this file somewhere safe and try again:\n%s")
_save_lock = threading.Lock()


def save_user(data, base_rev, path=None):
    """Write the whole user file. Returns (ok, message, rev, conflict).

    base_rev is the rev the browser STARTED from. If the file moved on since (another
    tab saved), nothing is written and conflict is True: the browser re-reads and
    tells the user, instead of silently undoing the other tab's work."""
    path = path or user_store_path()
    if not path:
        return False, "ComfyUI's user folder is unknown, so presets cannot be saved.", 0, False
    new = normalise_user(data)
    if new is None:
        return False, "That is not a presets file this node understands.", 0, False
    with _save_lock:
        cur, ok = read_user_checked(path)
        if not ok:
            return False, _UNREADABLE % path, 0, False
        if not isinstance(base_rev, int) or base_rev != cur["rev"]:
            return False, "Your presets were changed in another tab. They were reloaded: please do it again.", \
                cur["rev"], True
        new["rev"] = cur["rev"] + 1
        try:
            blob = json.dumps(new, indent=1, ensure_ascii=False).encode("utf-8")
        except (UnicodeEncodeError, ValueError):   # half of an emoji pair in a name (a lone surrogate)
            return False, "A name or text holds a broken character, so nothing was saved.", cur["rev"], False
        if len(blob) > MAX_FILE:
            return False, "That is more than the presets file can hold (pictures take the most room).", \
                cur["rev"], False
        if not _write(path, blob):
            return False, "Could not write the presets file.", cur["rev"], False
        return True, "Saved.", new["rev"], False
