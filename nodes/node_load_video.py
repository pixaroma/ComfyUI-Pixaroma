"""Load Video Pixaroma — upload/pick a video, decode it to a frame batch plus
audio and metadata, with a built-in <video> preview on the node body.

The `video` output (2026-12-17, an idea from a Discord user's own version of the
node) is ComfyUI's VIDEO type: the untouched file itself, or the loaded frames
when any setting changed them. With only that output wired there is nothing to
decode, so a long clip loads at once and takes no memory - see _what_is_used.

The partner to Save Mp4 Pixaroma: Load Video's `frames`/`audio` outputs wire
straight into Save Mp4's `video_frames`/`audio` inputs. Decode + audio logic
lives in nodes/_video_helpers.py (PyAV primary, imageio fallback, ffmpeg for
audio) so the node file stays thin.
"""

import os
from fractions import Fraction

import folder_paths

from ._comfy_api_compat import api_attr
from ._video_encode_helpers import frame_rate_arg
from ._video_helpers import (
    VIDEO_EXTS,
    VideoTooBigError,
    decode,
    extract_audio,
    trim_audio,
    whole_clip_info,
)

_NOT_LOADED = (
    "Load Video Pixaroma did not load this output, because nothing was wired to it "
    "when the workflow was sent. Press Run again from the canvas."
)


def _blocked(message):
    """ComfyUI's own "this output cannot be used" marker, or None on a build without it."""
    try:
        from comfy_execution.graph_utils import ExecutionBlocker
    except Exception:
        return None
    return ExecutionBlocker(message)


def _what_is_used(needs, prompt, video):
    """What this run uses: "all" (the frames), "audio" (the sound, no frames) or
    "info" (neither). "all" whenever it is not certain.

    `needs` comes from the browser (js/load_video) with every Run and is part of
    the node's cache key, so wiring the frames later makes the node run again. A
    prompt without it (an exported file, another tool) says "all". The prompt is
    then read as well and can only ADD: a prompt taken out of a saved picture can
    be re-wired by hand while its old `needs` stays in it.

    The node has no id of its own here (see INPUT_TYPES), so it looks for nodes
    on the same video with the same `needs`: without the second half, a Load
    Video whose frames are used made every other one on that clip load them too.
    """
    if needs not in ("audio", "info"):
        return "all"
    try:
        mine = {str(i) for i, node in prompt.items()
                if node.get("class_type") == "PixaromaLoadVideo"
                and node["inputs"].get("PixNeeds") == needs
                and (isinstance(node["inputs"].get("video"), list)
                     or node["inputs"].get("video") == video)}
        used = {v[1] for node in prompt.values() for v in node.get("inputs", {}).values()
                if isinstance(v, list) and len(v) == 2 and str(v[0]) in mine}
    except Exception:
        return "all"
    if not mine or 0 in used:
        return "all"
    return "audio" if 1 in used else needs


def _sound_of(path, skip_first, result):
    """The clip's sound, cut to the frames: Skip first frames moves its start and
    Max frames its end, both counted at the output fps (load-video.md #14)."""
    audio = extract_audio(path)
    fps = float(result["fps"] or 0.0)
    if audio is not None and fps > 0:
        audio = trim_audio(audio, max(0, int(skip_first or 0)) / fps,
                           result["frame_count"] / fps)
    return audio


def _video_output(path, result, audio):
    """The `video` output: the file itself (result None), or the loaded frames with
    their sound and frame rate."""
    if result is None:
        made = api_attr("InputImpl.VideoFromFile")
        if made is not None:
            return made(path)
    else:
        made, parts = api_attr("InputImpl.VideoFromComponents"), api_attr("Types.VideoComponents")
        if made is not None and parts is not None:
            return made(parts(images=result["frames"], audio=audio,
                              frame_rate=Fraction(frame_rate_arg(result["fps"]))))
    return _blocked("Load Video Pixaroma: this ComfyUI is too old for the video output. "
                    "Update ComfyUI, or use video_frames and audio.")


def _list_input_videos():
    """Video files in ComfyUI's input/ folder (walked recursively so uploads in
    input/pixaroma/ and any user subfolders appear). Paths are relative to
    input/ with forward slashes, matching folder_paths.get_annotated_filepath."""
    input_dir = folder_paths.get_input_directory()
    files = []
    if os.path.isdir(input_dir):
        for root, _dirs, fnames in os.walk(input_dir):
            rel_root = os.path.relpath(root, input_dir)
            for fname in fnames:
                ext = fname.rsplit(".", 1)[-1].lower() if "." in fname else ""
                if ext not in VIDEO_EXTS:
                    continue
                rel = fname if rel_root == "." else os.path.join(rel_root, fname)
                files.append(rel.replace("\\", "/"))
    return sorted(files)


class PixaromaLoadVideo:
    DESCRIPTION = (
        "Load Video Pixaroma - upload or pick a video and decode it to a frame "
        "batch, with a built-in video preview on the node so you can watch the "
        "source without leaving ComfyUI. The size of the chosen video is shown "
        "on the top left of the node, beside the outputs.\n\n"
        "Outputs: video_frames (the video as an image batch), audio, "
        "frame_count, fps, width, height, duration and video - so you usually do "
        "not need a separate video-info node. Pairs with Save Mp4 Pixaroma: wire "
        "video_frames and audio straight across.\n\n"
        "video is the whole clip as one wire, picture and sound together, for "
        "nodes with a video input such as Save Mp4 Pixaroma or ComfyUI's own "
        "video nodes. When only this output is used and the settings are left as "
        "they are, the frames are not loaded at all, so even a long phone clip is "
        "ready at once and takes no memory. With any setting changed it carries "
        "the changed frames.\n\n"
        "Loading controls: Max frames sets how many frames to load (a safety "
        "valve for long clips), Skip first frames trims the front, and "
        "max_frames_after_skip says whether Max frames counts after the skip "
        "(on: Max 100 + Skip 5 = 100 frames) or from the start (off: 95). "
        "Force FPS resamples to a steady frame rate, and Custom "
        "width/height resize each frame (set both to crop-to-fill that size "
        "without stretching).\n\n"
        "Reads with PyAV when available, otherwise imageio; audio is pulled with "
        "ffmpeg. No extra setup is needed on most ComfyUI installs."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "video": (_list_input_videos(), {
                    "tooltip": "The video to load from ComfyUI's input folder. Use the 'choose video to upload' button, or pick one from the dropdown (and the arrows to flip through)."}),
                "max_frames": ("INT", {"default": 0, "min": 0, "max": 100000, "step": 1,
                    "tooltip": "How many frames to load. 0 = load all of them. With 'max_frames_after_skip' on, you get exactly this many frames after the skipped ones (Max 100 with Skip 5 gives 100). With it off, it counts from the start of the video, so Max 100 with Skip 5 gives 95. A clip too big for your free memory stops with a message giving the Max frames that fits."}),
                "force_fps": ("FLOAT", {"default": 0.0, "min": 0.0, "max": 240.0, "step": 1.0,
                    "tooltip": "Force a steady frames-per-second by dropping or duplicating frames (e.g. a 60fps clip forced to 24). 0 = keep the video's original rate. AI video models usually expect a fixed rate like 24."}),
                "skip_first_frames": ("INT", {"default": 0, "min": 0, "max": 100000, "step": 1,
                    "tooltip": "Skip this many frames from the start, like trimming an intro. 0 = start at the beginning. The sound is cut the same way, so it stays in sync. See 'max_frames_after_skip' for how this works with Max frames."}),
                "custom_width": ("INT", {"default": 0, "min": 0, "max": 8192, "step": 1,
                    "tooltip": "Resize frames as they load. 0 = keep the original. Set only width OR only height to scale proportionally. Set BOTH to crop-to-fill that exact size: it scales to fill the box, keeps the picture's proportions, and trims the overflow (like Resize Crop). It never stretches."}),
                "custom_height": ("INT", {"default": 0, "min": 0, "max": 8192, "step": 1,
                    "tooltip": "Resize frames as they load. 0 = keep the original. Set only width OR only height to scale proportionally. Set BOTH to crop-to-fill that exact size: it scales to fill the box, keeps the picture's proportions, and trims the overflow (like Resize Crop). It never stretches."}),
            },
            "optional": {
                # Added 2026-11-19 (load-video.md #20). OPTIONAL so a saved API
                # prompt without it still runs, with the old behaviour (False).
                # A fresh node shows True; js/load_video turns it off for a
                # workflow saved before it existed.
                "max_frames_after_skip": ("BOOLEAN", {"default": True,
                    "label_on": "on", "label_off": "off",
                    "tooltip": "On: Max frames is how many frames you get AFTER the skip, so Max 100 with Skip 5 gives exactly 100 (handy when Max frames comes from a node that gives the frame count a video model needs). Off: Max frames counts from the start of the video, so Max 100 with Skip 5 gives 95 (how workflows saved before this switch keep working). Max frames 0 loads everything either way."}),
            },
            # PixNeeds: what the wires on the outputs ask for, see _what_is_used.
            # No UNIQUE_ID here on purpose: it would give every copy of this node
            # its own cache, and a loop would load the same clip on every turn.
            "hidden": {"PixNeeds": "STRING", "prompt": "PROMPT"},
        }

    CATEGORY = "👑 Pixaroma/🖼️ Image"
    # `video` was added LAST, so a saved workflow's wires keep their outputs.
    RETURN_TYPES = ("IMAGE", "AUDIO", "INT", "FLOAT", "INT", "INT", "FLOAT", "VIDEO")
    RETURN_NAMES = ("video_frames", "audio", "frame_count", "fps", "width", "height", "duration", "video")
    OUTPUT_TOOLTIPS = (
        "The video as a batch of image frames, after any trim and resize.",
        "The video's soundtrack (no audio is passed on if the file has none). Wire into Save Mp4 to keep the sound.",
        "How many frames were loaded.",
        "Frames per second of the loaded clip (matches Force FPS when set).",
        "Frame width in pixels, after any resize.",
        "Frame height in pixels, after any resize.",
        "Length of the loaded clip in seconds.",
        "The whole clip as one wire, picture and sound together, for a video input such as Save Mp4 Pixaroma's. Used on its own with the settings left as they are, it loads no frames, so a long clip is ready at once.",
    )
    FUNCTION = "load"

    def load(self, video, max_frames=0, force_fps=0.0, skip_first_frames=0,
             custom_width=0, custom_height=0, max_frames_after_skip=False,
             PixNeeds="all", prompt=None):
        if not video:
            raise ValueError(
                "[Pixaroma] Load Video — no video selected. Click 'choose video "
                "to upload' or pick one from the dropdown."
            )
        path = folder_paths.get_annotated_filepath(video)
        if not path or not os.path.exists(path):
            raise ValueError(f"[Pixaroma] Load Video — file not found: {video}")

        untouched = not (max_frames or force_fps or skip_first_frames
                         or custom_width or custom_height)
        used = _what_is_used(PixNeeds, prompt, video)
        if untouched and used != "all":
            info = whole_clip_info(path)
            if info is not None:
                audio = (_sound_of(path, 0, info) if used == "audio"
                         else _blocked(_NOT_LOADED))
                print(f"[Pixaroma] Load Video - {os.path.basename(path)}: "
                      f"{info['frame_count']} frames @ {info['fps']:.3f}fps, "
                      f"{info['width']}x{info['height']}, {info['duration']:.3f}s, frames not "
                      f"loaded (nothing uses them)")
                return (_blocked(_NOT_LOADED), audio, info["frame_count"], info["fps"],
                        info["width"], info["height"], info["duration"],
                        _video_output(path, None, None))

        try:
            result = decode(
                path,
                max_frames=max_frames,
                force_fps=force_fps,
                skip_first=skip_first_frames,
                custom_w=custom_width,
                custom_h=custom_height,
                max_after_skip=bool(max_frames_after_skip),
            )
        except VideoTooBigError as e:
            # A plain ValueError: ComfyUI titles the error with the class's full
            # module path otherwise (load-video.md #18).
            raise ValueError(str(e)) from None
        audio = _sound_of(path, skip_first_frames, result)

        print(
            f"[Pixaroma] Load Video — {os.path.basename(path)}: "
            f"{result['frame_count']} frames @ {result['fps']:.3f}fps, "
            f"{result['width']}x{result['height']}, {result['duration']:.3f}s"
            f"{' +audio' if audio else ''}"
        )
        return (
            result["frames"], audio, result["frame_count"], result["fps"],
            result["width"], result["height"], result["duration"],
            _video_output(path, None if untouched else result, audio),
        )

    @classmethod
    def IS_CHANGED(cls, video, **kwargs):
        # Re-run when the file's bytes could have changed. Widget values are
        # already part of the prompt, so ComfyUI re-runs on those automatically;
        # IS_CHANGED only needs the file signature. Cheaper than hashing content.
        try:
            path = folder_paths.get_annotated_filepath(video)
            st = os.stat(path)
            return f"{st.st_mtime_ns}:{st.st_size}"
        except Exception:
            return float("nan")

    @classmethod
    def VALIDATE_INPUTS(cls, video, **kwargs):
        if not video:
            return "No video selected."
        if not folder_paths.exists_annotated_filepath(video):
            return f"Video not found: {video}"
        return True


NODE_CLASS_MAPPINGS = {"PixaromaLoadVideo": PixaromaLoadVideo}
NODE_DISPLAY_NAME_MAPPINGS = {"PixaromaLoadVideo": "Load Video Pixaroma"}
