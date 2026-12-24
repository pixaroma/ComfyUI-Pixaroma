"""Prompt Reader Pixaroma - metadata extraction helpers.

Read PNG tEXt/iTXt chunks via PIL, then walk the embedded ComfyUI workflow
JSON to trace the POSITIVE prompt text that drove the image. Falls back to
A1111 / Forge `parameters` style metadata when no ComfyUI workflow is present.

Used by both the Python node (run-time output) and the server route
(/pixaroma/api/prompt_reader/extract for the in-node live readout).
"""

import json
import os
import re
import threading
from typing import Optional

from PIL import Image

# folder_paths is a ComfyUI runtime module; not available in unit-test
# environments. The chase-through-PromptReader feature degrades silently
# when it can't resolve a path.
try:
    import folder_paths as _folder_paths
except ImportError:
    _folder_paths = None


# Extension preference when matching a bare/extension-less name back to a real
# file. PNG first because that is where ComfyUI / A1111 / Forge embed the
# prompt; the others are included so a match is still found for images that
# simply have no prompt (the readout then explains that).
_IMAGE_EXT_PRIORITY = (".png", ".webp", ".jpeg", ".jpg", ".bmp", ".gif", ".tiff", ".tif")

# Upper bound on files scanned by the stem search so a pathological / huge input
# folder (or a client spamming the extract route with non-resolving names) can't
# turn a single lookup into an unbounded tree walk. Real libraries are far under
# this; on hitting it we just return the best match found so far.
_MAX_RESOLVE_SCAN = 50000


def resolve_input_image_name(name):
    """Resolve a possibly extension-less / bare image name to a real file under
    ComfyUI's input directory.

    Load Image Pixaroma's ``filename`` output is the base name WITHOUT its
    extension AND without any subfolder (built that way to double as a
    save-prefix), so a value like ``"BunnyExplorer"`` wired into Prompt Reader
    has to be matched back to the actual file (``"BunnyExplorer.png"``). PNG is
    preferred because that is where prompt metadata lives.

    Returns a name that ``folder_paths.get_annotated_filepath`` resolves to an
    existing file (which may equal the input when it already resolves), or
    ``None`` when nothing matches.
    """
    if not name or _folder_paths is None:
        return name or None
    raw = str(name).strip()
    if not raw:
        return None
    # 1) Direct hit - already a complete, valid reference (handles the "name
    #    [input]" annotation and full "sub/file.png" values untouched).
    try:
        p = _folder_paths.get_annotated_filepath(raw)
        if p and os.path.isfile(p):
            return raw
    except Exception:
        pass
    # 2) Strip any "[input]/[output]/[temp]" annotation, normalise separators,
    #    then search the input dir by file stem (extension-less base name).
    ann = re.sub(r"\s*\[(?:input|output|temp)\]\s*$", "", raw)
    ann = ann.replace("\\", "/").strip().strip("/")
    if not ann:
        return None
    sub_hint, _, base = ann.rpartition("/")
    stem = os.path.splitext(base)[0]
    if not stem:
        return None
    try:
        input_dir = _folder_paths.get_input_directory()
    except Exception:
        input_dir = None
    if not input_dir or not os.path.isdir(input_dir):
        return None
    stem_lower = stem.lower()
    best = None
    best_rank = None
    scanned = 0
    # Recursive walk: Load Image strips the subfolder from its filename output,
    # so a subfolder image arrives as a bare stem and must still be found.
    # os.walk yields the input ROOT first, so root-level files are seen before
    # any subfolder is descended into.
    for root, _dirs, fnames in os.walk(input_dir):
        rel_root = os.path.relpath(root, input_dir).replace("\\", "/")
        rel_sub = "" if rel_root == "." else rel_root
        for fname in fnames:
            scanned += 1
            if scanned > _MAX_RESOLVE_SCAN:
                return best
            fstem, fext = os.path.splitext(fname)
            if fstem.lower() != stem_lower:
                continue
            ext = fext.lower()
            if ext not in _IMAGE_EXT_PRIORITY:
                continue
            rel = fname if rel_sub == "" else rel_sub + "/" + fname
            # Rank (lower is better): a subfolder-hint match wins, then PNG-first
            # extension order, then the shallowest path, then name for stability.
            sub_match = 0 if (sub_hint and rel_sub == sub_hint) else 1
            ext_rank = _IMAGE_EXT_PRIORITY.index(ext)
            depth = rel.count("/")
            rank = (sub_match, ext_rank, depth, rel.lower())
            if best_rank is None or rank < best_rank:
                best_rank = rank
                best = rel
            # Fast path for the common case (a bare name from Load Image, no
            # subfolder hint): a root-level PNG is the best rank achievable, so
            # stop instead of walking the rest of the tree. When a subfolder
            # hint IS present a deeper hint-match could still beat it, so only
            # short-circuit when there is no hint.
            if not sub_hint and rel_sub == "" and ext == ".png":
                return best
    return best


# Known text-bearing input names. Frozenset for O(1) lookup; the regex
# `_TEXT_KEY_RE` below catches the long tail of `text_X` / `string_X`
# / `prompt_X` patterns used by various concat / format / chain nodes.
_TEXT_KEYS = frozenset({
    "text", "text_g", "text_l", "string", "str", "prompt",
    "value", "wildcard_text", "input_string", "positive_prompt",
    "format", "template", "prepend", "append", "prefix", "suffix",
})
# Fallback pattern: covers rgthree-style Text Concatenate (`string_a`,
# `string_b`, ...), numbered variants (`text_1`, `text_2`), and the many
# similar concat / chain nodes in the ecosystem.
_TEXT_KEY_RE = re.compile(r"^(text|string|str|prompt)[_-][a-zA-Z0-9]+$")


def _is_text_key(name: str) -> bool:
    """Return True iff `name` looks like a text-carrying input."""
    return name in _TEXT_KEYS or bool(_TEXT_KEY_RE.match(name))


_COND_LINK_KEYS = frozenset({
    "conditioning", "conditioning_1", "conditioning_2",
    "cond", "positive", "from", "input",
})
_SAMPLER_RE = re.compile(r"sampler", re.IGNORECASE)

# Mux / switch nodes: at workflow-run time these route ONE of several inputs
# to their output. The walker has to mirror the same selection logic, or it
# stops at the switch and the prompt comes back empty even though the wired
# upstream text node IS in the workflow JSON.
#
# Selection strategy per node class:
#   PixaromaSwitch         - inputs.SwitchState is a string "1".."32" set by
#                            the JS app.graphToPrompt hook; follow input_{N}.
#   Any Switch (rgthree)   - no widget; rgthree picks the first non-None
#                            any_NN at run-time. Mirror by scanning any_NN
#                            in numeric order and following the first one
#                            that has a wired link.
_MUX_PIX_SWITCH = "PixaromaSwitch"
_MUX_RGTHREE_ANY_SWITCH = "Any Switch (rgthree)"
_RGTHREE_ANY_KEY_RE = re.compile(r"^any_(\d+)$")

# Prompt Stack Pixaroma: ships its rows + separator as a JSON blob in the
# hidden PromptStackState STRING input. The walker rebuilds the joined output
# in pure Python (mirrors nodes/node_prompt_stack.py's build() logic).
_PROMPT_STACK_CLASS = "PixaromaPromptStack"

# Prompt Multi Pixaroma: holds a library of prompts AND can run in either
# of two modes (Queue or List). The hidden PromptMultiState STRING input is
# {"version":2, "mode":"queue"|"list", "activePrompt":"...", "rowTexts":[...]}.
# Two dynamic outputs (only one visible at a time, depending on mode):
#   - "text"  (queue mode): the active row's prompt this queue iteration
#                            -> read activePrompt directly
#   - "list"  (list mode):  the full enabled-rows list -> downstream Prompt
#                            From List picks one by index
# When the walker reaches a Multi node directly, the slot it came in from
# tells us which path to follow. Output slot 0 always exists in the saved
# workflow (since the JS dynamically reconciles the visible output).
_PROMPT_MULTI_CLASS = "PixaromaPromptMulti"

# Prompt Pack Pixaroma: holds prompts pasted as a text block. The hidden
# PromptPackState STRING input is {"version":1, "activePrompt":"..."} where
# activePrompt is the specific prompt that drove THIS image (baked at
# workflow-submit time by the JS app.graphToPrompt hook in
# js/prompt_pack/index.js). Recovery is a direct read.
_PROMPT_PACK_CLASS = "PixaromaPromptPack"

# Prompt From List Pixaroma: tiny picker that grabs one row from a Prompt
# Multi's list output via an "index" widget. The walker chases its
# `prompts` input back to the upstream Multi and indexes rowTexts.
_PROMPT_FROM_LIST_CLASS = "PixaromaPromptFromList"

# Dropdown Pixaroma: a user-written list of name -> value pairs, one output. The
# browser injects the CHOSEN value into the hidden DropdownState at submit time,
# so what produced this image is a direct read. Two shapes exist: the lean
# {"type","value"} the browser actually sends, and the full {"type","index",
# "options"} a hand-edited API file may carry.
#
# It only contributes when the node is set to TEXT. A whole number, a decimal or
# an on/off is not prompt text, and splicing "1024" into the recovered prompt
# would be worse than recovering nothing.
_DROPDOWN_CLASS = "PixaromaDropdown"

# Prompt Pixaroma: a prompt box whose typed text (with @tags ALREADY expanded and
# every *category / #list random slot ALREADY rolled at submit time by
# js/prompt/index.js's graphToPrompt hook) lives in the hidden
# PromptState STRING input {"text": str, "order": "mine"|"wired", "sep": str},
# plus an OPTIONAL wired `text_in` it JOINS with. The walker reads PromptState AND
# follows text_in, combining exactly like nodes/node_prompt.py run().
_PROMPT_CLASS = "PixaromaPrompt"
_VIDEO_PROMPT_CLASS = "PixaromaVideoPrompt"
_PAUSE_TEXT_CLASS = "PixaromaPauseText"

# Sketch Pixaroma: its `prompt` output (slot 1 of image / prompt / mask) is BUILT
# in Python at run time from the marks and notes in the hidden SketchState, so a
# saved image stores no text for it - only that state. The walker rebuilds it
# with Sketch's OWN parse_state + build_prompt, never a copy that could drift.
# Limit, accepted: an old image is rebuilt with today's wording, exactly like the
# Prompt Stack rebuild above.
_SKETCH_CLASS = "PixaromaSketch"
_SKETCH_PROMPT_SLOT = 1

# Reference Images Pixaroma: the same shape. Its `prompt` output (slot 0) is
# built at run time from the hidden RefImagesState (your words + the picture
# list, in the model's tags), and the model comes from where the prompt was
# wired, which the saved prompt graph still shows. Rebuilt with the node's OWN
# helpers. A wired `text` input is walked first and used in place of the box.
_REF_IMAGES_CLASS = "PixaromaReferenceImages"
_REF_IMAGES_PROMPT_SLOT = 0

# NODES WHOSE TEXT OUTPUT IS WRITTEN BY A MODEL AT RUN TIME. Walking INTO one
# can never find the prompt and can only ever find the INSTRUCTION, so they are
# a dead end for this walker.
#
# ComfyUI embeds the API prompt as SUBMITTED, which is captured BEFORE
# execution - at that moment the language model has not run and its text does
# not exist. What IS in the file is the node's own input, and for an LLM that
# input is the system/instruction text ("You are an expert prompt engineer...").
# Collecting it produced report #79: "Prompt Reader read rules for LLM node not
# prompt text." Reproduced on three real Civitai images, all of which returned
# 2355 characters of instructions.
#
# The same reasoning already governs our own Video Prompt node further down -
# this is that invariant generalised to other people's LLM nodes.
#
# Stopping here is not a loss: an image made this way normally carries the real
# prompt in its A1111 `parameters` chunk (written at SAVE time, after the model
# ran), and read_prompt_from_image falls through to that automatically. All
# three reported images recover their exact prompt that way.
#
# ADDING ONE: it must be a node that ASKS A MODEL for text. A node that merely
# transforms text it was given (concat, replace, wildcards) is not one of these
# and must keep being walked, or a real prompt goes missing.
_RUNTIME_TEXT_NODES = frozenset({
    "TextGenerate",          # ComfyUI core's LLM text node
    "AdvPromptEnhancer",     # Groq / OpenAI / Gemini / Ollama prompt enhancer
    "OllamaGenerate",
    "OllamaVision",
    "IF_LLM",
    "LLMPromptGenerator",
})

# Switch Source Pixaroma: N-output A/B bank switcher. The hidden
# SwitchSourceState carries active side + row count, and the walker follows
# whichever side it names - so this works whether or not the inactive side is
# present (a browser-submitted prompt is pruned to the active side; an
# API-exported one keeps both). To know which row we came from, the walker
# tracks `origin_slot` (the upstream output slot index of the link tuple that
# led here): row = origin_slot + 1, then follow a_r or b_r based on active.
_SWITCH_SOURCE_CLASS = "PixaromaSwitchSource"

_MAX_WALK_DEPTH = 24
# Chase depth caps how many PixaromaPromptReader hops we follow when an image
# was generated from a workflow that itself contained a PromptReader pointing
# at yet another image. Five levels is plenty for realistic histories and
# bounds the work cleanly.
_MAX_CHASE_DEPTH = 5
# The files being read right now, on this thread. Kept here and not handed from walk to walk: a text rebuilt by a node's
# own code (_rebuilt_text) starts a walk of its own, and a picture whose Prompt Reader names a file like itself
# (ComfyUI_00001_.png made from an older ComfyUI_00001_.png) then read files for ever, on ComfyUI's own thread.
_chasing = threading.local()


def _positive_from_file(path: str, chunks: dict):
    """The positive prompt of a saved picture as (text, source), or (None, None). The node itself and the chase both
    read a file through here, so a prompt rebuilt from the graph is the text the node really gave."""
    reading = getattr(_chasing, "files", ())
    if path in reading or len(reading) > _MAX_CHASE_DEPTH:
        return None, None
    if "prompt" in chunks:
        _chasing.files = reading + (path,)
        try:
            positive = extract_positive_from_comfy_prompt(chunks["prompt"])
        finally:
            _chasing.files = reading
        if positive:
            return positive, "comfyui"
    if "parameters" in chunks:
        positive = extract_positive_from_a1111(chunks["parameters"])
        if positive:
            return positive, "a1111"
    return None, None


def _decode_user_comment(raw) -> str:
    """EXIF UserComment (0x9286) -> text. Mirrors Civitai's decodeUserComment
    (@civitai/generation-metadata): an 8-byte charset header, then ASCII / UTF-8,
    or UTF-16 by BOM, else by which byte of each pair holds the zeros. One addition:
    a body with no zero bytes at all cannot be UTF-16 text, so it is read as UTF-8."""
    if isinstance(raw, str):
        return raw.replace("\x00", "")
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 8:
        return ""
    head, body = bytes(raw[:8]), bytes(raw[8:])
    try:
        if head.startswith(b"ASCII"):
            return body.decode("ascii", "replace").replace("\x00", "")
        if head.startswith(b"UTF8"):
            return body.decode("utf-8", "replace").replace("\x00", "")
        if body[:2] == b"\xfe\xff":
            return body[2:].decode("utf-16-be", "replace").replace("\x00", "")
        if body[:2] == b"\xff\xfe":
            return body[2:].decode("utf-16-le", "replace").replace("\x00", "")
        if b"\x00" not in body:
            return body.decode("utf-8", "replace")
        sample = body[:1000]
        even = sum(1 for i in range(0, len(sample) - 1, 2) if sample[i] == 0)
        odd = sum(1 for i in range(0, len(sample) - 1, 2) if sample[i + 1] == 0)
        enc = "utf-16-le" if odd > even else "utf-16-be"
        return body[: len(body) - len(body) % 2].decode(enc, "replace").replace("\x00", "")
    except Exception:
        return ""


def _exif_text_chunks(img) -> dict:
    """The PNG-style keys ("prompt", "workflow", "parameters") a JPG / WebP keeps in
    EXIF, which read_png_text_chunks never saw (prompt-reader.md #21):
      - Make / Model / ImageDescription = "Prompt:{json}" / "Workflow:{json}" - what
        ComfyUI, Save Image Pixaroma and Civitai (Model, lower case) write;
      - UserComment = A1111 text (Civitai's own images, A1111, Save Image Pixaroma), or
        a ComfyUI JSON: the API prompt itself, or {"prompt": ..., "workflow": ...}.
    UserComment counts as A1111 text only with A1111's markers ("Steps: " - Civitai's
    own detection gate - or "Negative prompt:"), so a camera's comment is never shown
    as a prompt. Never raises."""
    out = {}
    try:
        exif = img.getexif()
    except Exception:
        return out
    try:
        for tag in (0x010F, 0x0110, 0x010E):   # Make, Model, ImageDescription
            v = exif.get(tag)
            if isinstance(v, (bytes, bytearray)):
                v = bytes(v).decode("utf-8", "replace")
            if not isinstance(v, str):
                continue
            head, sep, body = v.rstrip("\x00").partition(":")
            key = head.strip().lower()
            if sep and key in ("prompt", "workflow") and body.strip() and key not in out:
                out[key] = body
    except Exception:
        pass
    try:
        text = _decode_user_comment(exif.get_ifd(0x8769).get(0x9286))
    except Exception:
        text = ""
    stripped = text.strip()
    parsed = None
    if stripped.startswith("{"):
        try:
            parsed = json.loads(stripped)
        except Exception:
            parsed = None   # not JSON: an A1111 prompt may itself start with "{"
        if isinstance(parsed, dict) and parsed:
            if "prompt" in parsed or "workflow" in parsed:
                for k in ("prompt", "workflow"):
                    v = parsed.get(k)
                    if isinstance(v, (dict, list)):
                        v = json.dumps(v)
                    if isinstance(v, str) and v.strip():
                        out.setdefault(k, v)
            else:
                # The API prompt itself. Civitai's own generator adds "extra" and
                # "extraMetadata" beside the nodes (measured on a real on-site JPG),
                # so keep the node-shaped entries rather than demand all of them.
                nodes = {k: n for k, n in parsed.items() if isinstance(n, dict) and "class_type" in n}
                if nodes:
                    out.setdefault("prompt", json.dumps(nodes))
    # A1111 text, including one whose prompt starts with "{" ({masterpiece},
    # {red|blue}) and so failed the JSON try above. Never JSON that DID parse.
    if parsed is None and stripped and ("Steps: " in stripped or "Negative prompt:" in stripped):
        out.setdefault("parameters", stripped)
    return out


def read_png_text_chunks(file_path: str) -> dict:
    """Return the image's text metadata as {key: value} strings.

    PNG: every tEXt/iTXt chunk. JPG / WebP (and a PNG's eXIf): the same keys read
    out of EXIF by _exif_text_chunks, only where no text chunk already set them.
    Empty dict for unreadable files - the caller treats that as 'no metadata
    found' and shows the placeholder message.
    """
    try:
        with Image.open(file_path) as img:
            info = dict(img.info or {})
            exif_keys = _exif_text_chunks(img) if "exif" in info else {}
    except Exception:
        return {}
    out = {}
    for k, v in info.items():
        if isinstance(v, (str, bytes)):
            out[str(k)] = v.decode("utf-8", "replace") if isinstance(v, bytes) else v
    for k, v in exif_keys.items():
        out.setdefault(k, v)
    return out


def _pr_filename_is_wired(node: dict) -> bool:
    """True when a PixaromaPromptReader in a saved prompt read a WIRED filename
    (a link, or a non-empty string) instead of its own picker."""
    fn = (node.get("inputs") or {}).get("filename")
    if isinstance(fn, list) and len(fn) == 2:
        return True
    return isinstance(fn, str) and bool(fn.strip())


def _chase_pixaroma_prompt_reader(node: dict) -> Optional[str]:
    """When the walker hits a PixaromaPromptReader node, the embedded workflow
    only records `inputs.image = "<filename>"` - the actual prompt text was a
    runtime output, never saved into the prompt JSON. To recover it, resolve
    the image filename and recursively read THAT file's metadata.

    Returns None when the source file is missing (e.g. the user deleted it),
    when folder_paths isn't available, or when the chase cap is reached.
    """
    if _folder_paths is None:
        return None
    inputs = node.get("inputs") or {}
    image_name = inputs.get("image")
    if not isinstance(image_name, str) or not image_name:
        return None
    try:
        image_path = _folder_paths.get_annotated_filepath(image_name)
    except Exception:
        return None
    if not image_path or not os.path.isfile(image_path):
        return None
    return _positive_from_file(image_path, read_png_text_chunks(image_path))[0]


def _pix_switch_active_link(inputs: dict):
    """Return the active-row link tuple [upstream_id, upstream_output_slot] of
    a PixaromaSwitch.

    SwitchState is injected by js/switch/index.js's app.graphToPrompt hook as
    a string "1".."32". A wired input is stored as [origin_id, origin_slot].
    Returns the full tuple (so the caller can pass origin_slot when recursing
    in case the upstream is itself a Switch Source). Returns None when
    nothing is connected on the active row.
    """
    state = inputs.get("SwitchState")
    try:
        idx = int(str(state)) if state is not None else 0
    except (TypeError, ValueError):
        idx = 0
    if idx < 1:
        return None
    wire = inputs.get(f"input_{idx}")
    if isinstance(wire, list) and len(wire) >= 1:
        return wire
    return None


def _pix_prompt_stack_extract(inputs: dict) -> Optional[str]:
    """Rebuild the joined text from a PixaromaPromptStack's saved state.

    The hidden PromptStackState input is a JSON string of shape:
        { "version": 1, "rows": [{"enabled": bool, "label": str, "text": str}, ...],
          "separator": str }

    Returns the joined text (mirrors node_prompt_stack.py build()), or None
    when nothing is enabled / all rows empty / state malformed.
    """
    raw = inputs.get("PromptStackState")
    if not isinstance(raw, str) or not raw:
        return None
    try:
        state = json.loads(raw)
    except (ValueError, TypeError):
        return None
    if not isinstance(state, dict):
        return None
    rows = state.get("rows")
    if not isinstance(rows, list):
        return None
    parts = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        if not row.get("enabled"):
            continue
        txt = row.get("text", "") or ""
        if not isinstance(txt, str):
            continue
        txt = txt.strip()
        if txt.endswith(","):
            txt = txt[:-1].rstrip()
        if not txt:
            continue
        parts.append(txt)
    if not parts:
        return None
    sep = state.get("separator", ", ")
    if not isinstance(sep, str):
        sep = ", "
    return sep.join(parts)


def _pix_prompt_multi_row_at(inputs: dict, index_1based: int) -> Optional[str]:
    """Return the prompt text at the given 1-based index from a Multi's
    enabled-rows list, or None.

    Used by the From List walker to resolve which library row a downstream
    Prompt From List node was pointing at when this image was generated.
    The rowTexts field already contains ONLY enabled non-empty rows in
    display order, so a From List index of 1 maps to rowTexts[0].
    """
    raw = inputs.get("PromptMultiState")
    if not isinstance(raw, str) or not raw:
        return None
    try:
        state = json.loads(raw)
    except (ValueError, TypeError):
        return None
    if not isinstance(state, dict):
        return None
    rows = state.get("rowTexts")
    if not isinstance(rows, list):
        return None
    idx0 = int(index_1based) - 1
    if idx0 < 0 or idx0 >= len(rows):
        return None
    item = rows[idx0]
    if not isinstance(item, str):
        return None
    item = item.strip()
    return item or None


def _pix_prompt_from_list_resolve(node: dict, nodes: dict) -> Optional[str]:
    """Resolve a PixaromaPromptFromList node to its picked text.

    Reads the node's `index` widget value, follows the `prompts` input back
    to an upstream PixaromaPromptMulti (in List mode), and returns
    rowTexts[index-1]. Returns None when the upstream isn't a Multi, the
    index is missing / out of range, or the resolved row is empty.

    ComfyUI prompt JSON shape: widget values live in inputs (since they
    were promoted to the inputs dict at submit time); link values are
    [upstream_node_id, output_slot_idx] tuples.
    """
    inputs = node.get("inputs") or {}
    if not isinstance(inputs, dict):
        return None
    idx = inputs.get("index", 1)
    if not isinstance(idx, (int, float)):
        try:
            idx = int(idx)
        except (TypeError, ValueError):
            return None
    idx = int(idx)
    link = inputs.get("prompts")
    if not (isinstance(link, list) and len(link) >= 1):
        return None
    upstream_id = link[0]
    upstream = nodes.get(str(upstream_id))
    if not isinstance(upstream, dict):
        return None
    if upstream.get("class_type") != _PROMPT_MULTI_CLASS:
        # Some other node is feeding the list - we can't resolve it here.
        return None
    return _pix_prompt_multi_row_at(upstream.get("inputs") or {}, idx)


def _pix_prompt_multi_extract(inputs: dict) -> Optional[str]:
    """Read the active prompt from a PixaromaPromptMulti's saved state.

    The hidden PromptMultiState input is a JSON string of shape:
        { "version": 2, "mode": "queue"|"list",
          "activePrompt": str, "rowTexts": [str, ...] }
    (v1 schema {version:1, activePrompt} also handled - same field name.)

    Used when the walker reaches a Multi node via its `text` output (queue
    mode). Each queue iteration bakes that row's text into activePrompt at
    submit time, so the PNG embedded workflow captures exactly the prompt
    that produced that image. Recovery is a direct read.

    For Multi nodes reached via a Prompt From List node (list mode), use
    _pix_prompt_from_list_resolve instead - it indexes rowTexts properly.

    Returns the active prompt, or None when missing / malformed / empty.
    """
    raw = inputs.get("PromptMultiState")
    if not isinstance(raw, str) or not raw:
        return None
    try:
        state = json.loads(raw)
    except (ValueError, TypeError):
        return None
    if not isinstance(state, dict):
        return None
    txt = state.get("activePrompt", "")
    if not isinstance(txt, str):
        return None
    txt = txt.strip()
    return txt or None


def _is_text_kind(kind) -> bool:
    """True only for an explicitly text-ish type name."""
    return isinstance(kind, str) and kind.strip().lower() in ("text", "string", "str")


def _pix_dropdown_extract(inputs: dict, slot=0) -> Optional[str]:
    """Read the chosen value from a PixaromaDropdown's saved state.

    The hidden DropdownState is normally the LEAN shape the browser injects:
        { "version": 1, "type": "text"|"int"|"float"|"bool", "value": <chosen> }
    Since the node gained multiple outputs there is a second lean shape, used
    whenever it is set to more than one output - note it has NO "type" key:
        { "version": 1, "types": [...], "values": [...] }
    A hand-written API file may instead carry the FULL shape:
        { "type": ..., "index": N, "options": [{"name","value","v":[...]}, ...],
          "outs": [{"name","type"}, ...] }

    `slot` is the OUTPUT the consumer is wired to, so a node feeding its third
    output into a prompt contributes that value rather than output one's.

    Returns the value only when THAT output is set to TEXT, else None: a number
    or a true/false is not prompt text, and splicing it into the recovered
    prompt would corrupt the reading rather than improve it.
    """
    raw = inputs.get("DropdownState")
    if not isinstance(raw, str) or not raw:
        return None
    try:
        state = json.loads(raw)
    except (ValueError, TypeError, RecursionError):
        return None
    if not isinstance(state, dict):
        return None

    # A JSON `true` is an int in Python, and a short link tuple leaves slot None.
    if isinstance(slot, bool) or not isinstance(slot, int) or slot < 0:
        slot = 0

    # LEAN MULTI. Checked first and by key: only a genuinely multi-output node
    # ever writes `values`. Without this branch the guard below refused every
    # such node for having no "type", so a workflow whose prompt text came from
    # a Dropdown silently stopped recording it the moment a second output was
    # added - invisible until someone re-read an old image.
    values = state.get("values")
    if isinstance(values, list):
        kinds = state.get("types")
        kinds = kinds if isinstance(kinds, list) else []
        # No such output in this state: REFUSE rather than fall back to output
        # one. Clamping recorded output one's text for a consumer wired to
        # output three, which is the "splicing it in corrupts the reading"
        # failure this function exists to avoid - and the full-shape branch
        # below already refuses, so clamping also made the two disagree.
        if slot >= len(values):
            return None
        if not _is_text_kind(kinds[slot] if slot < len(kinds) else None):
            return None
        value = values[slot]
        return value if isinstance(value, str) and value else None

    # Anything that is not explicitly text is refused, INCLUDING a missing type.
    # An unknown/absent type most likely means a newer schema, and guessing
    # "probably text" is how a stray number ends up inside someone's prompt.
    if "value" in state:                       # lean single shape
        # This shape describes exactly ONE output, so it can say nothing about
        # output two onward - same reason as above, don't answer for them.
        if slot != 0:
            return None
        if not _is_text_kind(state.get("type")):
            return None
        value = state.get("value")
    else:                                      # full shape
        # `type` is output ONE's type; the rest live in `outs`.
        outs = state.get("outs")
        outs = outs if isinstance(outs, list) else []
        if slot == 0:
            kind = state.get("type")
        else:
            entry_out = outs[slot] if slot < len(outs) else None
            kind = entry_out.get("type") if isinstance(entry_out, dict) else None
        if not _is_text_kind(kind):
            return None

        options = state.get("options")
        if not isinstance(options, list):
            return None
        idx = state.get("index")
        if isinstance(idx, bool) or not isinstance(idx, (int, float)):
            idx = 0
        try:
            # int() RAISES on NaN (ValueError) and on +/-Infinity (OverflowError),
            # and json.loads accepts both of those as bare literals. Uncaught,
            # that propagated out of _walk_for_text and took down the reading of
            # the WHOLE image, not just this node's contribution - so a single
            # hand-written state in a shared PNG could stop Prompt Reader
            # recovering anything at all. Nothing on this path may raise.
            idx = int(idx)
        except (ValueError, OverflowError):
            return None
        if idx < 0 or idx >= len(options):
            return None
        entry = options[idx]
        if not isinstance(entry, dict):
            return None
        # Output one keeps `value`; outputs two onward live in `v`.
        if slot == 0:
            value = entry.get("value")
        else:
            extra = entry.get("v")
            value = extra[slot - 1] if isinstance(extra, list) and slot - 1 < len(extra) else None

    if not isinstance(value, str):
        return None
    return value or None


def _pix_prompt_pack_extract(inputs: dict) -> Optional[str]:
    """Read the active prompt from a PixaromaPromptPack's saved state.

    The hidden PromptPackState input is a JSON string of shape:
        { "version": 1, "activePrompt": str }

    Each queue iteration bakes that prompt's text into activePrompt at
    submit time, so the PNG embedded workflow captures exactly the prompt
    that produced that image. Recovery is a direct read.

    Returns the active prompt, or None when missing / malformed / empty.
    """
    raw = inputs.get("PromptPackState")
    if not isinstance(raw, str) or not raw:
        return None
    try:
        state = json.loads(raw)
    except (ValueError, TypeError):
        return None
    if not isinstance(state, dict):
        return None
    txt = state.get("activePrompt", "")
    if not isinstance(txt, str):
        return None
    txt = txt.strip()
    return txt or None


def _pix_prompt_parse_state(inputs: dict):
    """Parse a PixaromaPrompt's hidden PromptState into (mine, order, sep).

    Mirrors nodes/node_prompt.py _parse_state: `mine` is the typed prompt with
    @tags expanded and every *category / #list random slot rolled (baked at
    submit time, so this is exactly the text that made the image), `order` is "mine"|"wired",
    `sep` the join separator. Defaults on any malformed / missing state.
    """
    raw = inputs.get("PromptState")
    if not isinstance(raw, str) or not raw:
        return "", "mine", ", "
    try:
        state = json.loads(raw)
    except (ValueError, TypeError):
        return "", "mine", ", "
    if not isinstance(state, dict):
        return "", "mine", ", "
    mine = state.get("text", "")
    if not isinstance(mine, str):
        mine = ""
    order = state.get("order")
    order = order if order in ("mine", "wired") else "mine"
    sep = state.get("sep")
    if not isinstance(sep, str) or len(sep) > 16:
        sep = ", "
    return mine, order, sep


def _pix_prompt_join(mine, other, order: str, sep: str, keep_edges=False) -> Optional[str]:
    """Combine a PixaromaPrompt's typed text with its wired text_in, exactly
    like nodes/node_prompt.py run(): nothing wired -> just mine; empty mine ->
    just other; else join in the chosen order with the chosen separator.
    Returns the stripped result, or None when both are empty. `keep_edges`
    returns the node's exact text instead (the Civitai walker joins it with
    more pieces, where a trimmed edge glued two words together).
    """
    mine = mine if isinstance(mine, str) else ""
    other = other if isinstance(other, str) else ""
    if not other.strip():
        out = mine
    elif not mine.strip():
        out = other
    else:
        out = (other + sep + mine) if order == "wired" else (mine + sep + other)
    if not out.strip():
        return None
    return out if keep_edges else out.strip()


# See _walk_for_text.
_REBUILT_TEXT_WALK_ON = frozenset({
    "PixaromaPrompt", "PixaromaTextJoinTwo", "PixaromaTextJoinThree", "PixaromaTextJoinFour", "PixaromaFindReplace",
})
_REBUILT_TEXT_CLASSES = _REBUILT_TEXT_WALK_ON | {
    "PixaromaPromptPresets", "PixaromaPromptEach", "PixaromaSubjectBackground",
}


def _rebuilt_text(nodes, node_id, node, slot, best_effort) -> Optional[str]:
    """The text a node of ours sent, from its own code; `best_effort` = also when a piece is another pack's. Both
    modules are imported on first use: the walker imports this one back."""
    try:
        if __package__:
            from . import _civitai_graph_walk as civ
            from . import _readable_text as rt
        else:
            import _civitai_graph_walk as civ
            import _readable_text as rt
        text = rt.exact_text(nodes, node_id, slot or 0)
        if text is None and best_effort:
            text = civ._pix_source_text(nodes, node, slot, 0, node_id)
    except Exception:
        return None
    return (text.strip() or None) if isinstance(text, str) else None


_sketch_mod = None


def _load_sketch_helpers():
    """Sketch's own helpers, imported on first use and never at module load, so
    Prompt Reader keeps working even if that module ever fails to import.
    Relative inside ComfyUI; flat when a test puts nodes/ on sys.path."""
    global _sketch_mod
    if _sketch_mod is None:
        try:
            from . import _sketch_helpers as mod
        except Exception:
            try:
                import _sketch_helpers as mod
            except Exception:
                return None
        _sketch_mod = mod
    return _sketch_mod


def _pix_sketch_prompt(inputs: dict) -> Optional[str]:
    """The prompt a PixaromaSketch sent, rebuilt from its hidden SketchState
    exactly as nodes/node_sketch.py run() builds it. None when there is no
    state, no mark has a note, or anything fails.
    """
    raw = inputs.get("SketchState")
    if not isinstance(raw, str) or not raw:
        return None
    sk = _load_sketch_helpers()
    if sk is None:
        return None
    try:
        state = sk.parse_state(raw)
        text = sk.build_prompt(state["marks"], state["remove_marks"])
    except Exception:
        return None
    if not isinstance(text, str):
        return None
    return text.strip() or None


_ref_images_mod = None


def _load_ref_images_helpers():
    """Reference Images' own helpers, imported on first use (see Sketch's)."""
    global _ref_images_mod
    if _ref_images_mod is None:
        try:
            from . import _ref_images_helpers as mod
        except Exception:
            try:
                import _ref_images_helpers as mod
            except Exception:
                return None
        _ref_images_mod = mod
    return _ref_images_mod


def _pix_ref_images_prompt(node_id, inputs: dict, nodes: dict, wired_text) -> Optional[str]:
    """The prompt a PixaromaReferenceImages sent, rebuilt exactly as
    nodes/node_ref_images.py run() builds it. None when it fails or is empty."""
    raw = inputs.get("RefImagesState")
    if not isinstance(raw, str) or not raw:
        return None
    ri = _load_ref_images_helpers()
    if ri is None:
        return None
    try:
        state = ri.parse_state(raw)
        model = state["model"]
        if model == "auto":
            model = ri.detect_model(nodes, node_id)
        text = ri.build_prompt(state, model, wired_text)
    except Exception:
        return None
    if not isinstance(text, str):
        return None
    return text.strip() or None


def _rgthree_any_switch_active_link(inputs: dict):
    """Return the active-input link tuple [upstream_id, upstream_output_slot]
    of rgthree's Any Switch.

    rgthree's Any Switch has no widget: at run-time it picks the first non-
    None any_NN value. The walker mirrors that by scanning any_NN keys in
    numeric order and returning the first one that has a wired link.
    Returns the full tuple (for origin_slot threading when the upstream is a
    Switch Source). Returns None when nothing is connected.
    """
    candidates = []
    for key, v in inputs.items():
        m = _RGTHREE_ANY_KEY_RE.match(key)
        if not m:
            continue
        if isinstance(v, list) and len(v) >= 1:
            candidates.append((int(m.group(1)), v))
    if not candidates:
        return None
    candidates.sort(key=lambda t: t[0])
    return candidates[0][1]


def _pix_switch_source_active_link(inputs: dict, row: int):
    """Return the active-side link tuple [upstream_id, upstream_output_slot]
    for the given row of a PixaromaSwitchSource, or None.

    SwitchSourceState is injected by js/switch_source/index.js's graphToPrompt
    hook as {"version":1, "active":"A"|"B", "rows":N, ...}. We resolve the side
    from that state, so this holds whether the inactive side is present or not
    (a browser-submitted prompt is pruned to the active side at submit time; an
    API-exported one keeps both banks).

    Returns None when state is unparseable, row out of range, or the active
    side has no link on that row (the walker bails cleanly in that case).
    """
    raw = inputs.get("SwitchSourceState")
    if not isinstance(raw, str) or not raw:
        return None
    try:
        state = json.loads(raw)
    except (ValueError, TypeError):
        return None
    if not isinstance(state, dict):
        return None
    active = state.get("active", "A")
    if active not in ("A", "B"):
        return None
    key = f"a_{row}" if active == "A" else f"b_{row}"
    wire = inputs.get(key)
    if isinstance(wire, list) and len(wire) >= 1:
        return wire
    return None


def _walk_for_text(
    node_id: str,
    nodes: dict,
    captured: list,
    visited: set,
    depth: int = 0,
    origin_slot: Optional[int] = None,
) -> None:
    """DFS from `node_id` collecting string text-widget values.

    Follows known conditioning / text link inputs backwards through the graph
    so chains like KSampler -> ConditioningCombine -> CLIPTextEncode resolve
    to the underlying text. Visited-set + depth cap guard against cycles.
    PixaromaPromptReader nodes are special-cased: their text output is a
    runtime value (not stored in the prompt JSON), so we chase the source
    image file and recursively extract its prompt.

    `origin_slot` is the upstream output slot index of the link that led
    here - needed for multi-output nodes like Switch Source where row R is
    fed by output_R. For other nodes it's harmless extra info.
    """
    if depth > _MAX_WALK_DEPTH:
        return
    sid = str(node_id)
    if sid in visited:
        return
    visited.add(sid)

    node = nodes.get(sid)
    if not isinstance(node, dict):
        return

    # Special-case Pixaroma Prompt Reader: chase the source file.
    if node.get("class_type") == "PixaromaPromptReader":
        # A WIRED filename (Load Image's filename, Load Images from Folder's
        # path) is what the node really read, and it is a run-time value the
        # saved prompt does not hold; the chase can only open the PICKER file,
        # which then hands back a real-looking WRONG prompt. Stop instead, the
        # same rule _civitai_graph_walk already follows (prompt-reader.md #23).
        if _pr_filename_is_wired(node):
            return
        chased = _chase_pixaroma_prompt_reader(node)
        if chased:
            captured.append(chased)
        return

    # A node that ASKS A MODEL for its text is a DEAD END - see
    # _RUNTIME_TEXT_NODES. Its answer was produced after the prompt was
    # captured, so the only text stored here is the instruction, and returning
    # that is report #79.
    if node.get("class_type") in _RUNTIME_TEXT_NODES:
        return

    inputs = node.get("inputs") or {}
    if not isinstance(inputs, dict):
        return

    # Pause Text Pixaroma: MIRRORS node_pause_text.py::run exactly, and claims
    # the box text ONLY where that text is provably what ran.
    #   continue      -> the wire was pruned, the box text IS the output.
    #   no wire       -> the box text is the output.
    #   pause / pass WITH a wire -> the output was the WIRE's text. Do NOT claim
    #                    the box: it holds whatever was there at SUBMIT, i.e.
    #                    the PREVIOUS run's text - close enough to look right
    #                    and wrong often enough to mislead. FALL THROUGH to the
    #                    normal walk instead, which is what keeps a plain Text
    #                    node upstream recoverable; an LLM upstream dead-ends
    #                    (_RUNTIME_TEXT_NODES) and the A1111 chunk answers.
    # Without this branch PauseState is not a text key, so an UNWIRED or
    # continued node reported nothing at all.
    if node.get("class_type") == _PAUSE_TEXT_CLASS:
        raw = inputs.get("PauseState")
        mode, box = "pause", ""
        if isinstance(raw, str) and raw:
            try:
                st = json.loads(raw)
                if isinstance(st, dict):
                    mode = st.get("mode", "pause")
                    v = st.get("text", "")
                    box = v.strip() if isinstance(v, str) else ""
            except Exception:
                pass
        if box and (mode == "continue" or not isinstance(inputs.get("text"), list)):
            captured.append(box)
            return
        # else: fall through to the generic walk (the wire is the truth)

    # Mux / switch nodes: pick the active input and recurse through it. If we
    # fall through to the per-input loop instead, the switch's own input names
    # (input_1, any_01, ...) don't match the text/cond heuristics and the
    # walker stops cold at the switch.
    cls = node.get("class_type")
    if cls == _MUX_PIX_SWITCH:
        link = _pix_switch_active_link(inputs)
        if link is not None:
            _walk_for_text(
                link[0], nodes, captured, visited, depth + 1,
                origin_slot=link[1] if len(link) >= 2 else None,
            )
        return
    if cls == _MUX_RGTHREE_ANY_SWITCH:
        link = _rgthree_any_switch_active_link(inputs)
        if link is not None:
            _walk_for_text(
                link[0], nodes, captured, visited, depth + 1,
                origin_slot=link[1] if len(link) >= 2 else None,
            )
        return

    # Switch Source Pixaroma: 16 outputs, each fed by a_r or b_r depending on
    # active side. We need origin_slot to know which row (R = origin_slot + 1)
    # this output corresponds to. The submit-time hook already pruned the
    # inactive side, so only the active a_r OR b_r carries a link.
    if cls == _SWITCH_SOURCE_CLASS:
        if origin_slot is not None:
            link = _pix_switch_source_active_link(inputs, origin_slot + 1)
            if link is not None:
                _walk_for_text(
                    link[0], nodes, captured, visited, depth + 1,
                    origin_slot=link[1] if len(link) >= 2 else None,
                )
        return

    # Prompt Stack Pixaroma: text is NOT a wired input - all rows live as a
    # JSON blob inside the hidden PromptStackState string. Rebuild the joined
    # output the same way the Python node does at run-time.
    if cls == _PROMPT_STACK_CLASS:
        joined = _pix_prompt_stack_extract(inputs)
        if joined:
            captured.append(joined)
        return

    # Prompt Multi Pixaroma: each generated image carries only the prompt
    # that produced THIS image (the active row at queue time), baked into the
    # hidden PromptMultiState as {"activePrompt": "..."}. Read it directly.
    if cls == _PROMPT_MULTI_CLASS:
        text = _pix_prompt_multi_extract(inputs)
        if text:
            captured.append(text)
        return

    # Prompt Pack Pixaroma: same shape as Prompt Multi - each generated
    # image carries only the prompt that produced THIS image, baked into
    # the hidden PromptPackState. Read it directly.
    if cls == _PROMPT_PACK_CLASS:
        text = _pix_prompt_pack_extract(inputs)
        if text:
            captured.append(text)
        return

    # Dropdown Pixaroma: the chosen value is baked into the hidden
    # DropdownState at submit time, so the image carries exactly the entry that
    # produced it. Contributes only when the node is set to text - see
    # _pix_dropdown_extract. Typical chain is Dropdown -> Text Join / Prompt
    # Pixaroma -> the sampler, so without this branch a workflow built that way
    # records a prompt with the trigger words missing.
    if cls == _DROPDOWN_CLASS:
        # Pass the slot we arrived on: the node can carry several values now,
        # and a consumer wired to output three must contribute THAT text, not
        # output one's. Same treatment Switch Source already gets above.
        text = _pix_dropdown_extract(inputs, origin_slot)
        if text:
            captured.append(text)
        return

    # Prompt From List Pixaroma: a tiny picker that grabs one row from a
    # Prompt Multi's `list` output. Read its index widget, walk back to the
    # upstream Multi, and resolve rowTexts[index-1].
    if cls == _PROMPT_FROM_LIST_CLASS:
        text = _pix_prompt_from_list_resolve(node, nodes)
        if text:
            captured.append(text)
        return

    # Show Text hands its `source` on unchanged.
    if cls == "PixaromaShowText":
        link = inputs.get("source")
        if isinstance(link, list) and len(link) >= 1:
            _walk_for_text(link[0], nodes, captured, visited, depth + 1,
                           origin_slot=link[1] if len(link) >= 2 else None)
        return

    # The nodes whose text can be rebuilt with their own code: the exact text, one copy of the rules. When a piece of it
    # is not known exactly (a node from another pack), Prompt, a Join and Find and Replace go on to the walk below,
    # which shows the pieces it can read, as before; the others keep nothing that walk could read, so they give the
    # best the Civitai walker finds.
    if cls in _REBUILT_TEXT_CLASSES:
        text = _rebuilt_text(nodes, sid, node, origin_slot, cls not in _REBUILT_TEXT_WALK_ON)
        if text:
            captured.append(text)
        if text or cls not in _REBUILT_TEXT_WALK_ON:
            return

    # Prompt Pixaroma: the typed prompt (with @tags already expanded) lives in
    # the hidden PromptState; an OPTIONAL wired text_in is JOINED with it. Read
    # PromptState, resolve text_in via a sub-walk, and combine exactly like the
    # Python node does at run-time. (Without this, PromptState isn't a text key
    # so the walker would return empty for an unwired node, or only the wired
    # half for a wired one.)
    if cls == _PROMPT_CLASS:
        mine, order, sep = _pix_prompt_parse_state(inputs)
        other = ""
        ti = inputs.get("text_in")
        if isinstance(ti, list) and len(ti) >= 1:
            sub: list = []
            _walk_for_text(
                ti[0], nodes, sub, visited, depth + 1,
                origin_slot=ti[1] if len(ti) >= 2 else None,
            )
            other = sep.join(s for s in sub if s)
        combined = _pix_prompt_join(mine, other, order, sep)
        if combined:
            captured.append(combined)
        return

    # Video Prompt Pixaroma: return the user's IDEA.
    #
    # ⚠️ THE GENERATED H3 PROMPT CAN NEVER BE RECOVERED FROM A SAVED FILE, and
    # that is not a gap we can close. ComfyUI embeds the API prompt as SUBMITTED,
    # which is captured BEFORE execution - at that moment the language model has
    # not run and the text does not exist. What IS in the file is the node's
    # hidden state, which carries the idea the person typed.
    #
    # Returning the idea is the useful answer to "what did I ask for?", and it
    # is the text you would re-use. Without this the walker reaches this node,
    # finds VideoPromptState is not a text key, and reports nothing at all.
    if cls == _VIDEO_PROMPT_CLASS:
        raw = inputs.get("VideoPromptState")
        idea = ""
        if isinstance(raw, str) and raw:
            try:
                state = json.loads(raw)
                if isinstance(state, dict) and isinstance(state.get("idea"), str):
                    idea = state["idea"].strip()
            except (ValueError, TypeError):
                idea = ""
        if idea:
            captured.append(idea)
        return

    # Sketch Pixaroma: rebuild the prompt from the saved marks and notes - see
    # _SKETCH_CLASS. Only its prompt output carries text; arriving on the image
    # or mask output contributes nothing.
    if cls == _SKETCH_CLASS:
        if origin_slot is None or origin_slot == _SKETCH_PROMPT_SLOT:
            text = _pix_sketch_prompt(inputs)
            if text:
                captured.append(text)
        return

    # Reference Images Pixaroma: rebuild the prompt - see _REF_IMAGES_CLASS.
    # Arriving on a picture output (image_1..) carries no text.
    if cls == _REF_IMAGES_CLASS:
        if origin_slot is None or origin_slot == _REF_IMAGES_PROMPT_SLOT:
            wired = None
            link = inputs.get("text")
            if isinstance(link, list) and len(link) >= 1:
                sub = []
                _walk_for_text(link[0], nodes, sub, visited, depth + 1,
                               origin_slot=link[1] if len(link) >= 2 else None)
                wired = " ".join(sub)
            elif isinstance(link, str):
                wired = link
            text = _pix_ref_images_prompt(sid, inputs, nodes, wired)
            if text:
                captured.append(text)
        return

    # Single pass over inputs. For each one, classify as text-carrying
    # (capture string OR recurse into linked node), conditioning-link
    # (recurse only), or ignore. Pass v[1] as origin_slot so a downstream
    # Switch Source knows which row this output came from.
    for key, v in inputs.items():
        if _is_text_key(key):
            if isinstance(v, str):
                s = v.strip()
                if s:
                    captured.append(s)
            elif isinstance(v, list) and len(v) >= 1:
                _walk_for_text(
                    v[0], nodes, captured, visited, depth + 1,
                    origin_slot=v[1] if len(v) >= 2 else None,
                )
        elif key in _COND_LINK_KEYS:
            if isinstance(v, list) and len(v) >= 1:
                _walk_for_text(
                    v[0], nodes, captured, visited, depth + 1,
                    origin_slot=v[1] if len(v) >= 2 else None,
                )


def extract_positive_from_comfy_prompt(
    prompt_json: str,
) -> Optional[str]:
    """Parse the ComfyUI 'prompt' PNG chunk and return the positive prompt.

    Strategy: find every sampler-like node (class_type matches /sampler/i),
    follow its 'positive' input backwards through the graph, collect every
    string text-widget value reached. De-duplicate while preserving order
    and join with paragraph separators when multiple distinct texts are
    found (e.g. SDXL CLIPTextEncodeSDXL with text_g + text_l).

    Returns None when no sampler exists OR no text is reached - the caller
    then tries the A1111 fallback.
    """
    try:
        nodes = json.loads(prompt_json)
    except Exception:
        return None
    if not isinstance(nodes, dict):
        return None

    samplers = []
    for nid, node in nodes.items():
        if not isinstance(node, dict):
            continue
        cls = node.get("class_type") or ""
        if isinstance(cls, str) and _SAMPLER_RE.search(cls):
            samplers.append(nid)

    if not samplers:
        return None

    captured: list = []
    visited: set = set()
    for sid in samplers:
        node = nodes.get(sid)
        if not isinstance(node, dict):
            continue
        pos = (node.get("inputs") or {}).get("positive")
        if pos is None:
            # SamplerCustomAdvanced (the Flux / FLUX 3 templates) has no positive of its own: it sits on the guider,
            # as `positive` (CFGGuider) or `conditioning` (BasicGuider).
            guider = (node.get("inputs") or {}).get("guider")
            gnode = nodes.get(str(guider[0])) if isinstance(guider, list) and guider else None
            ginputs = gnode.get("inputs") if isinstance(gnode, dict) else None
            if isinstance(ginputs, dict):
                pos = ginputs.get("positive", ginputs.get("conditioning"))
        if isinstance(pos, list) and len(pos) >= 1:
            _walk_for_text(
                pos[0], nodes, captured, visited, 0,
                origin_slot=pos[1] if len(pos) >= 2 else None,
            )
        elif isinstance(pos, str) and pos.strip():
            captured.append(pos.strip())

    if not captured:
        return None

    seen = set()
    unique = []
    for s in captured:
        if s not in seen:
            seen.add(s)
            unique.append(s)
    return "\n\n".join(unique)


_A1111_PARAM_LINE_RE = re.compile(
    r"^(Steps|Sampler|Schedule type|CFG scale|Seed|Size|Model hash|"
    r"Model|VAE|Denoising strength|Clip skip|ENSD|Eta|Hires upscale|"
    r"Hires steps|Hires upscaler|Version):",
    re.MULTILINE,
)


def extract_positive_from_a1111(parameters: str) -> Optional[str]:
    """Pull the positive portion out of an A1111 / Forge 'parameters' string.

    A1111 stores all three sections in one PNG tEXt chunk keyed 'parameters':
        masterpiece, cat
        Negative prompt: ugly, blurry
        Steps: 20, Sampler: Euler, ...

    The positive is everything before either the 'Negative prompt:' marker or
    the first known param line.
    """
    if not isinstance(parameters, str) or not parameters.strip():
        return None
    text = parameters
    # An EMPTY positive: the text opens with the negative (the JPG/WebP path hands it over
    # stripped). Civitai shows no prompt there; never return the negative as the prompt.
    if text.lstrip().startswith("Negative prompt:"):
        return None

    neg_idx = text.find("\nNegative prompt:")
    if neg_idx > 0:
        positive = text[:neg_idx]
    else:
        m = _A1111_PARAM_LINE_RE.search(text)
        positive = text[: m.start()] if m else text

    positive = positive.strip()
    return positive or None


def read_prompt_from_image(file_path: str) -> dict:
    """Orchestrator. Returns one of:

      { "found": True,  "text": "<prompt>", "source": "comfyui" | "a1111" }
      { "found": False, "message": "..." }
    """
    chunks = read_png_text_chunks(file_path)
    if not chunks:
        return {
            "found": False,
            "message": "No prompt metadata found in this image.",
        }

    positive, source = _positive_from_file(file_path, chunks)
    if positive:
        return {"found": True, "text": positive, "source": source}

    # If the workflow contains a Pixaroma Prompt Reader and we still got
    # nothing, the failure mode is almost always "the original source image
    # is no longer in input/" (the chase couldn't resolve it). Surface a
    # specific message rather than the generic one so the user knows what
    # to do.
    if "prompt" in chunks:
        try:
            nodes = json.loads(chunks["prompt"])
            readers = [
                n for n in (nodes.values() if isinstance(nodes, dict) else [])
                if isinstance(n, dict) and n.get("class_type") == "PixaromaPromptReader"
            ]
            if readers and all(_pr_filename_is_wired(n) for n in readers):
                return {
                    "found": False,
                    "message": (
                        "The prompt came from a Prompt Reader Pixaroma that "
                        "read a picture wired into it while the workflow ran, "
                        "so the prompt is not saved in this file."
                    ),
                }
            if readers:
                return {
                    "found": False,
                    "message": (
                        "The prompt came from a Prompt Reader Pixaroma "
                        "node, but its source image is no longer in the "
                        "input folder so the prompt couldn't be traced."
                    ),
                }
        except Exception:
            pass

    return {
        "found": False,
        "message": "Image has metadata but no positive prompt was found.",
    }
