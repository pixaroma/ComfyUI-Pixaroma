"""The finished prompt, where OTHER tools look for it in a saved picture.

Our prompt nodes keep their text in a hidden state (PromptState, PromptStackState...). A tool that opens a picture
follows the wire from CLIP Text Encode to our node, looks for an input called `text`, finds none, and then shows
nothing, the raw JSON of that state, or the OLD text still typed in the CLIP Text Encode box under the wire: a wrong
prompt (Discord 2026-12-23, measured with Civitai's own reader on 60 real files, core Save Image included).

So the text each of these nodes sends is ALSO written beside its state, under a name those tools read. ComfyUI hands a
node only the inputs it declares, so an extra one changes nothing it does. It is written on the server when a Run
arrives (server_routes.py), so every saver gets it, and once more where our own savers write the prompt, for pictures
saved from the browser.

THE NAME MUST NEVER BE AN INPUT THE NODE DECLARES: ComfyUI would hand it over and the node would work with it (Prompt
Each would run its prompts twice). Nor the name of a box the node has in the browser: ComfyUI fills it when it opens a
file that holds only the prompt. Those nodes use `value`, the next name the tools try. Guards: D:/Claude Tests/
_readable_text_test.py (every class against its INPUT_TYPES) and _live_readable_text_load_test.mjs (the browser).

Only a text known EXACTLY is written. Part of it from a node we do not know, a model writing it, several prompts in
one Run: nothing is written and the picture reads as it did before (civitai-meta.md #2: omit, never guess).
"""
import json

if __package__:
    from . import _civitai_graph_walk as walk
else:   # a test that puts nodes/ on sys.path
    import _civitai_graph_walk as walk

# {class: (extra input name, output slot of its text)}
FIELDS = {
    "PixaromaPrompt": ("text", 0),
    "PixaromaPromptStack": ("text", 0),
    "PixaromaPromptMulti": ("text", 0),
    "PixaromaPromptPack": ("text", 0),
    "PixaromaPromptFromList": ("text", 0),
    "PixaromaPromptPresets": ("text", 0),
    "PixaromaPromptReader": ("text", 0),
    "PixaromaTextJoinTwo": ("text", 0),
    "PixaromaTextJoinThree": ("text", 0),
    "PixaromaTextJoinFour": ("text", 0),
    "PixaromaSketch": ("text", 1),
    "PixaromaSwitch": ("text", 0),
    # its own box in the browser is called `text`: opening a file that holds only the prompt would type ours into it
    "PixaromaShowText": ("value", 0),
    # these declare a real `text` input
    "PixaromaPromptEach": ("value", 0),
    "PixaromaReferenceImages": ("value", 0),
    "PixaromaFindReplace": ("value", 0),
    "PixaromaPauseText": ("value", 0),
    # None = whichever output is wired. A tool does not look at which output it came from, so with two of them wired
    # one name would be the wrong text for the other, and nothing is written. On a Run only a Dropdown with ONE output
    # gets it: the text is part of what ComfyUI caches by, so if it hung on the wiring, connecting the second output
    # somewhere would make the sampler behind the first one run again.
    "PixaromaDropdown": ("text", None),
    "PixaromaSubjectBackground": ("text", None),
}

# the inputs of our text nodes that carry a piece of their text
_PIECES = ("text", "text_in", "text_1", "text_2", "text_3", "text_4", "subject", "background")
_MAX_DEPTH = 12


def _exact(prompt, node_id, slot, depth=0):
    """True when every piece of the text this output carries comes from a node whose text we know exactly."""
    node = prompt.get(str(node_id))
    inputs = node.get("inputs") if isinstance(node, dict) else None
    if not isinstance(inputs, dict) or depth > _MAX_DEPTH:
        return False
    ct = node.get("class_type")
    if ct in walk.TYPED_TEXT_NODES:
        v = inputs.get(walk.TYPED_TEXT_NODES[ct])
        return _exact(prompt, v[0], v[1], depth + 1) if walk.is_link(v) else isinstance(v, str)
    if ct == "PixaromaSwitch":
        # The browser sends only the active row. An exported API file keeps them all, and the walk would try each.
        links = [v for k, v in inputs.items() if k.startswith("input_") and walk.is_link(v)]
        return len(links) == 1 and _exact(prompt, links[0][0], links[0][1], depth + 1)
    if ct == "PixaromaSwitchSource":
        prh = walk._pix_mod("_prompt_reader_helpers")
        link = prh._pix_switch_source_active_link(inputs, int(slot) + 1) if prh else None
        return walk.is_link(link) and _exact(prompt, link[0], link[1], depth + 1)
    if ct == "PixaromaShowText":
        names = ("source",)
        if not walk.is_link(inputs.get("source")):
            return False
    elif ct in walk._CORE_TEXT_SOURCES:
        names = ("string_a", "string_b", "delimiter")
    elif ct in FIELDS:
        names = _PIECES
    else:
        return False
    return all(_exact(prompt, inputs[n][0], inputs[n][1], depth + 1) for n in names if walk.is_link(inputs.get(n)))


def _wired_slot(prompt, node_id):
    """The one output of this node that is wired to anything, or None when none or several are."""
    slots = {int(v[1]) for n in prompt.values() if isinstance(n, dict) and isinstance(n.get("inputs"), dict)
             for v in n["inputs"].values() if walk.is_link(v) and str(v[0]) == str(node_id)}
    return slots.pop() if len(slots) == 1 else None


def _one_output(node):
    """True for a Dropdown that has only one output by its own state, whatever is wired to it."""
    try:
        state = json.loads(node["inputs"].get("DropdownState") or "")
    except Exception:
        return False
    if not isinstance(state, dict) or isinstance(state.get("values"), list):
        return False
    outs = state.get("outs")
    return not isinstance(outs, list) or len(outs) < 2


def _spec(node):
    ct = node.get("class_type") if isinstance(node, dict) else None
    return FIELDS.get(ct) if isinstance(ct, str) else None


def exact_text(prompt, node_id, slot):
    """The text this node sends on output `slot`, or None when any part of it is not known exactly."""
    if slot is None:
        slot = _wired_slot(prompt, node_id)
        if slot is None:
            return None
    if not _exact(prompt, node_id, slot):
        return None
    if prompt[str(node_id)].get("class_type") == walk._SKETCH_CLASS:
        return walk._sketch_prompt(prompt, [node_id, slot])   # read_text only answers it through a consumer's wire
    text = walk.read_text(prompt, str(node_id), _slot=slot, _via="text")
    return text if isinstance(text, str) and text.strip() else None


def write_readable_text(prompt, running=False):
    """Write each prompt node's finished text into `prompt` (an API prompt), in place. Never raises.
    `running` = the prompt is about to run: nothing that hangs on where the outputs go (see FIELDS)."""
    if not isinstance(prompt, dict):
        return prompt
    for node_id, node in prompt.items():
        spec = _spec(node)
        if not spec or not isinstance(node.get("inputs"), dict):
            continue
        name, slot = spec
        try:
            if running and slot is None:
                text = exact_text(prompt, node_id, 0) if _one_output(node) else None
            else:
                text = exact_text(prompt, node_id, slot)
        except Exception:
            text = None
        if text is not None:
            node["inputs"][name] = text
        else:
            # One left from an earlier save would be another prompt's text.
            node["inputs"].pop(name, None)
    return prompt


def _copy(prompt):
    return {k: dict(n, inputs=dict(n["inputs"])) if isinstance(n, dict) and isinstance(n.get("inputs"), dict) else n
            for k, n in prompt.items()}


def with_readable_text(prompt):
    """A copy of `prompt` with the texts written in, for a file about to be saved. The Run's own dict is not touched."""
    if not isinstance(prompt, dict) or not any(_spec(n) for n in prompt.values()):
        return prompt
    return write_readable_text(_copy(prompt))


def without_readable_text(prompt):
    """A copy of `prompt` without the texts, for a file with no room for them (a JPG)."""
    if not isinstance(prompt, dict) or not any(_spec(n) for n in prompt.values()):
        return prompt
    out = _copy(prompt)
    for node in out.values():
        spec = _spec(node)
        if spec and isinstance(node.get("inputs"), dict):
            node["inputs"].pop(spec[0], None)
    return out
