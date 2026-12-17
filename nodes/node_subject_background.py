"""Subject and Background Pixaroma - two text boxes, two outputs.

The companion of Prompt Presets Pixaroma: write the subject and the background
once and wire both into as many Prompt Presets nodes as you like, so the same
picture comes out in several styles. The texts live on the node (properties) and
the browser injects them as the hidden SubjectBackgroundState, so the text is
exactly what the boxes show. No IS_CHANGED: the state travels in the prompt.
"""
import json


def _texts(raw):
    """(subject, background) from the injected JSON; anything unreadable is empty text."""
    try:
        data = json.loads(raw) if isinstance(raw, str) else raw
    except Exception:
        data = None
    if not isinstance(data, dict):
        data = {}
    return tuple(data.get(k) if isinstance(data.get(k), str) else "" for k in ("subject", "background"))


class PixaromaSubjectBackground:
    DESCRIPTION = (
        "Subject and Background Pixaroma - two text boxes with an output each, made for Prompt Presets "
        "Pixaroma.\n\n"
        "Write what the picture shows in Subject and where it is in Background, then wire both outputs into two "
        "or more Prompt Presets nodes: every style gets the same subject and the same background, and you "
        "change them in one place.\n\n"
        "Background is optional: left empty, each style uses a plain background or a place that fits the mood, unless the Subject "
        "already says where it is."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "hidden": {"SubjectBackgroundState": ("STRING", {"default": "{}"})},
        }

    RETURN_TYPES = ("STRING", "STRING")
    RETURN_NAMES = ("subject", "background")
    OUTPUT_TOOLTIPS = (
        "The Subject text. Wire it into the subject input of Prompt Presets Pixaroma, or into any text input.",
        "The Background text. Wire it into the background input of Prompt Presets Pixaroma, or into any text input.",
    )
    FUNCTION = "texts"
    CATEGORY = "👑 Pixaroma/💬 Prompt & Text"

    def texts(self, SubjectBackgroundState="{}"):
        return _texts(SubjectBackgroundState)


NODE_CLASS_MAPPINGS = {"PixaromaSubjectBackground": PixaromaSubjectBackground}
NODE_DISPLAY_NAME_MAPPINGS = {"PixaromaSubjectBackground": "Subject and Background Pixaroma"}
