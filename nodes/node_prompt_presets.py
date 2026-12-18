"""Prompt Presets Pixaroma - ready-made prompts you PICK: art styles, photo looks and edit prompts.

The browser decides what runs (one preset, a random one, or every visible preset
of a category) and injects each item's template and box values as the hidden
PromptPresetsState. Python builds the final text, because only Python sees a
WIRED subject. Deliberately NO IS_CHANGED: the state travels in the prompt, so
ComfyUI caches correctly, and a NaN would re-run everything downstream
(free-vram.md). Outputs are lists (OUTPUT_IS_LIST), Prompt Each's way: "Run them
all" makes one picture per preset in ONE queue entry (prompt-each.md).
"""
from ._prompt_presets_helpers import build_prompt, parse_state


class PixaromaPromptPresets:
    DESCRIPTION = (
        "Prompt Presets Pixaroma - ready-made prompts you pick instead of write: over 1200 art styles, photo "
        "looks and edit prompts in 27 categories (the Pixa ones hold looks we found and liked), each with a "
        "small picture of what it makes.\n\n"
        "Pick a Category and a Preset (or step with the arrows, or open Browse for the gallery with search), "
        "choose Text to image or Edit, and type your Subject and, if you like, a Background. The node outputs the finished prompt. It only "
        "makes text, so it works with any model.\n\n"
        "Mix with a second style puts two styles in one picture: the first one draws, the second gives the "
        "colors and the mood. The dice on that row picks a random second style on every Run.\n\n"
        "Run: This one runs the preset shown. Random picks one preset of the chosen list each Run (a "
        "category, or All presets for every category) and keeps it on the node, so you can see which one "
        "made the picture. All runs every preset of the category in one Run, one picture each: wire the name "
        "output into Image Grid's names to get a labelled sheet.\n\n"
        "Your own presets, your edits of ours, your favorites and the ones you hide are kept in one file in "
        "your ComfyUI user folder, so updates of the node never touch them."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "subject": ("STRING", {
                    "forceInput": True,
                    "tooltip": (
                        "Optional. Text from another node used as the Subject, instead of the box on the "
                        "node. To combine two styles use Mix with on the node. If two chained Prompt Presets nodes both run "
                        "All, you get every pair (40 x 40 = 1,600 pictures), named by this node's presets only."
                    ),
                }),
                "background": ("STRING", {
                    "forceInput": True,
                    "tooltip": (
                        "Optional. Text from another node used as the Background, instead of the box on the "
                        "node: a plain backdrop or a place. Subject and Background Pixaroma feeds several "
                        "Prompt Presets nodes with the same two texts. Used in Text to image only."
                    ),
                }),
            },
            "hidden": {"PromptPresetsState": ("STRING", {"default": "{}"})},
        }

    RETURN_TYPES = ("STRING", "STRING")
    RETURN_NAMES = ("prompt", "name")
    OUTPUT_IS_LIST = (True, True)
    OUTPUT_TOOLTIPS = (
        "The finished prompt. Wire it to CLIP Text Encode or any text input. With Run: All it is one prompt "
        "per preset, and the rest of the workflow runs once for each.",
        "The preset's name (two styles: First + Second), for Image Grid labels or Save Image file names.",
    )
    FUNCTION = "build"
    CATEGORY = "👑 Pixaroma/💬 Prompt & Text"

    def build(self, subject=None, background=None, PromptPresetsState="{}"):
        items = parse_state(PromptPresetsState)
        if not items:
            # An empty output list skips the whole downstream graph without a word (prompt-each.md #2).
            raise ValueError(
                "Prompt Presets Pixaroma: nothing to run. Pick a preset on the node (a preset that has no "
                "text for the chosen mode, Text to image or Edit, is skipped)."
            )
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
        if not prompts:
            raise ValueError("Prompt Presets Pixaroma: every prompt came out empty. Fill the boxes on the node.")
        return (prompts, names)


NODE_CLASS_MAPPINGS = {"PixaromaPromptPresets": PixaromaPromptPresets}
NODE_DISPLAY_NAME_MAPPINGS = {"PixaromaPromptPresets": "Prompt Presets Pixaroma"}
