"""Save Video Pixaroma - save an mp4 to ANY folder on disk (or output/), with
filename tokens, a live "Will save as" preview, two quality formats, and an
in-node player.

Save Image Pixaroma's face married to Save Mp4's encoder. Save Mp4 stays exactly
as it is: it is the quick one, this is the full one.

The node face and the settings panel live in js/save_video/. State arrives via
the hidden SaveVideoState input, injected by the frontend at graphToPrompt time
(Vue Compat #9). %NodeName.widget% tokens (e.g. %Seed Pixaroma.seed%) are
resolved FRONTEND-side before injection; everything else is resolved here.

The encoder itself is nodes/_video_encode_helpers.py, shared with Save Mp4 - read
.claude/patterns/save-mp4.md before touching anything it does.
"""

import json
import os
import re
import time
import uuid
from fractions import Fraction
from collections import OrderedDict

import folder_paths

from ._path_guard import (
    folder_allowed as _pix_folder_allowed,
    prescreen_folder_field as _pix_prescreen_field,
    denied_message as _pix_denied_message,
)
from ._save_helpers import (
    _expand_date_tokens,
    _metadata_disabled,
    _next_counter,
    _resolve_save_folder,
    _safe_prefix,
    fill_run_time,
    note_run_start,
    run_time_text,
    strip_stale_preview,
)
from ._video_encode_helpers import (
    audio_fade_args,
    build_video_meta_tags,
    civitai_video_prompt,
    claim_counter_path,
    color_args,
    encode_frames,
    frame_rate_arg,
    validate_rgb_frames,
    metadata_movflags,
    write_ffmetadata_tags,
    _cleanup,
    _resolve_ffmpeg,
    _write_wav_pcm16,
)

LABEL = "Save Video"

# Keys MUST match js/save_video/state.mjs::DEFAULT_STATE.
DEFAULT_STATE = {
    "version": 1,
    "folder": "",
    "pattern": "Video_%date:yyyy-MM-dd%_%counter%",
    "format": "mp4",            # "mp4" (H.264 8-bit) | "mp4hq" (H.265 10-bit)
    "quality": 75,              # 1-100, mapped to the encoder's CRF below
    "rateMode": "quality",      # "quality" | "bitrate"
    "bitrateMbps": 20,          # 1-100, only read when rateMode is "bitrate"
    "encoder": "cpu",           # "cpu" | "nvidia" (falls back to the CPU, see save())
    "bitDepth": 10,             # 8 | 10 - only read for mp4hq
    "trimToAudio": False,
    "audioFadeMs": 0,           # ms of fade-in on the sound; 0 = off (see audio_fade_args)
    "embedWorkflow": True,
    # Write a plain stand-in graph Civitai's video reader understands into the
    # `prompt` tag (civitai-meta.md #17). Off by default, like Save Image's.
    "civitaiMeta": False,
    "saveOnRun": True,
    "dateStyle": "yyyy-MM-dd",  # JS-only (what the + Date chip inserts)
    "counterDigits": 3,         # %counter% zero-padding (001 = 3)
    "folded": False,            # JS-only (node body collapsed on the canvas)
    "hideBarWhenFolded": False, # JS-only (also hide the toolbar when folded)
    # JS-only: which optional buttons the face shows. Absent/true = shown, so an
    # older saved workflow keeps every button.
    "showOpen": True,
    "showDownload": True,
    "showFolder": True,
    "showMp4": True,
    "showMp4Hq": True,
}

# The two formats, single source of truth for the encoder flags AND the quality
# mapping. Adding a third (WebM/VP9 for transparency, ProRes for editing) should
# be one row here plus one row in the JS FORMATS table.
#
# Bit depth rides along with the FORMAT on purpose. A bare "8 or 10 bit" switch
# would let someone pick 10-bit H.264 (High 10), which is the option that sounds
# most obvious and is the least playable thing here: no hardware decoder
# implements it, so plenty of players and phones simply refuse the file. H.265
# Main 10 is a real, widely implemented profile, so that is the 10-bit route.
FORMATS = {
    "mp4": {
        "ext": ".mp4",
        "vcodec": "libx264",
        "nvenc": "h264_nvenc",
        "tag": None,
        "pix8": "yuv420p",
        "pix10": None,          # deliberately no 10-bit H.264 - see above
        "crf_best": 14,
        "crf_worst": 32,
        "extra": [],
    },
    "mp4hq": {
        "ext": ".mp4",
        "vcodec": "libx265",
        "nvenc": "hevc_nvenc",
        # Without hvc1 the stream is tagged hev1, which Safari, QuickTime and
        # several players refuse outright. Measured: the file plays with it.
        "tag": "hvc1",
        "pix8": "yuv420p",
        "pix10": "yuv420p10le",
        "crf_best": 16,
        "crf_worst": 34,
        # x265 prints a dozen [info] banner lines to stderr regardless of
        # ffmpeg's own -loglevel, which buries a real error in the console.
        "extra": ["-x265-params", "log-level=error"],
    },
}

_DEFAULT_FORMAT = "mp4"

# NVENC's quality number (CQ) sits 2 above CRF for the same picture and size:
# measured against x264 and x265 on a real clip at 1088x1920, 2026-11-05.
# JS mirror: js/save_video/state.mjs::NVENC_CQ_OFFSET.
NVENC_CQ_OFFSET = 2
# Without a maxrate NVENC's quality mode stops near 10 Mbps (H.265) or 16 Mbps
# (H.264) whatever CQ asks for, so the top of the Quality slider did nothing.
# Measured: CQ 1, 10 and 18 all gave 10.1 Mbps; CQ 18 with this gave 16.6.
NVENC_MAXRATE = "200M"

MIN_MBPS = 1
MAX_MBPS = 100
DEFAULT_MBPS = 20


def format_def(fmt):
    """Look up a format, tolerating an unknown value from a hand-edited state
    blob rather than raising mid-save."""
    return FORMATS.get(str(fmt or "").lower(), FORMATS[_DEFAULT_FORMAT])


def quality_to_crf(quality, fmt):
    """Map the face's Quality 1-100 to the encoder's CRF.

    CRF runs BACKWARDS (lower means better), which is a bad thing to put in
    front of anyone, so the UI shows quality and this converts.

    The anchor that matters: quality_to_crf(75, "mp4") == 19, which is exactly
    what Save Mp4 hardcodes - so a default Save Video and a default Save Mp4
    produce the same encode. The harness pins that.

    JS mirror: js/save_video/state.mjs::qualityToCrf - keep the two in lockstep.
    """
    f = format_def(fmt)
    try:
        q = max(1, min(100, int(quality)))
    except Exception:
        q = 75
    span = f["crf_worst"] - f["crf_best"]
    # floor(x + 0.5) rather than round(), because Python's round() is banker's
    # rounding and JS's Math.round is not - the mirror would drift by one at
    # every .5 (the Longest Side parity trap).
    return int(f["crf_best"] + (100 - q) / 99.0 * span + 0.5)


def clamp_mbps(value):
    """A bitrate in whole Mbps from the state blob. Never raises: the blob can be
    hand-edited, and json.loads accepts `Infinity`, on which int() raises
    OverflowError rather than ValueError."""
    try:
        return max(MIN_MBPS, min(MAX_MBPS, int(float(value))))
    except (TypeError, ValueError, OverflowError):
        return DEFAULT_MBPS


def video_args(fmt_id, pix_fmt, crf, mbps=None, nvidia=False):
    """The encoder part of the ffmpeg command. `mbps` None = aim at a quality
    (`crf`), a number = aim at that bitrate. With nvidia False and mbps None this
    is the encode the node has always made, and Save Mp4 makes the same one."""
    f = format_def(fmt_id)
    if nvidia:
        args = ["-c:v", f["nvenc"], "-preset", "p5", "-rc", "vbr"]
        if mbps is None:
            args += ["-cq", str(crf + NVENC_CQ_OFFSET), "-b:v", "0", "-maxrate", NVENC_MAXRATE]
        else:
            args += ["-b:v", f"{mbps}M"]
        args += ["-pix_fmt", pix_fmt]
    else:
        args = ["-c:v", f["vcodec"], "-preset", "medium"]
        args += ["-crf", str(crf)] if mbps is None else ["-b:v", f"{mbps}M"]
        args += ["-pix_fmt", pix_fmt]
        args += f["extra"]
    if f["tag"]:
        args += ["-tag:v", f["tag"]]
    return args


def format_duration(n_frames, fps):
    """Clip length in seconds as a FILENAME-SAFE string.

    Whole numbers print plain ("5"), anything else gets one decimal with a
    HYPHEN instead of a dot ("3-4"), because a dot in the middle of a filename
    reads like a file extension.

    JS mirror: js/save_video/state.mjs::formatDuration.
    """
    try:
        fps = float(fps)
        if fps <= 0:
            return "0"
        secs = int(n_frames) / fps
    except Exception:
        return "0"
    rounded = int(secs * 10 + 0.5) / 10.0
    if abs(rounded - round(rounded)) < 1e-9:
        return str(int(round(rounded)))
    return ("%.1f" % rounded).replace(".", "-")


# Extensions stripped off a wired `name` value so "clip.mp4" doesn't become
# "clip.mp4_00001.mp4". Only known media extensions - "take_v1.2" keeps its dot.
_MEDIA_EXT_RE = re.compile(
    r"\.(png|jpe?g|webp|gif|bmp|tiff?|avif|mp4|mov|webm|mkv|m4v)$", re.IGNORECASE
)

# ── token-served previews (files saved OUTSIDE ComfyUI's folders) ────────────
# /view can only serve input/output/temp, so the node's player fetches an
# external file through /pixaroma/api/save_video/file?t=<token>. The registry
# maps opaque tokens to EXACT paths this session wrote - the client never sends
# a path, so there is no traversal surface. Bounded FIFO; dies with the process.
_SERVE_TOKENS = OrderedDict()
_SERVE_CAP = 64


def _register_serve_token(path):
    tok = uuid.uuid4().hex
    _SERVE_TOKENS[tok] = path
    while len(_SERVE_TOKENS) > _SERVE_CAP:
        _SERVE_TOKENS.popitem(last=False)
    return tok


def resolve_serve_token(tok):
    """Exact-token lookup used by the serving route. None for anything else."""
    return _SERVE_TOKENS.get(str(tok or ""))


def _expand_native_tokens(s):
    """Expand ComfyUI's native %year% %month% %day% %hour% %minute% %second%
    tokens. This node bypasses folder_paths.get_save_image_path (it saves to
    arbitrary folders), so it has to expand them itself, exactly as Save Image
    does - a real user report when Save Image first shipped without it."""
    if not isinstance(s, str) or "%" not in s:
        return s
    now = time.localtime()
    for k, v in (
        ("%year%", f"{now.tm_year:04}"),
        ("%month%", f"{now.tm_mon:02}"),
        ("%day%", f"{now.tm_mday:02}"),
        ("%hour%", f"{now.tm_hour:02}"),
        ("%minute%", f"{now.tm_min:02}"),
        ("%second%", f"{now.tm_sec:02}"),
    ):
        s = s.replace(k, v)
    return s


def _strip_stale_preview(extra):
    """Drop every Save Video node's remembered clip (`pixSvLastRun`) from the
    EMBEDDED workflow copy, so a video dragged back into ComfyUI does not show
    the PREVIOUS run's clip. Reasoning + the copy-never-mutate rule live in
    _save_helpers.strip_stale_preview."""
    return strip_stale_preview(extra, "PixaromaSaveVideo", "pixSvLastRun")


class PixaromaSaveVideo:
    DESCRIPTION = (
        "Save Video Pixaroma - save an mp4 to any folder on your computer, not just ComfyUI's "
        "output folder, with the same filename tools as Save Image Pixaroma and a player built "
        "into the node. Type or paste a folder path, or click Browse to pick one with your "
        "system's own folder dialog; leave the field empty to use the output folder. The "
        "filename field supports tokens and shows a live 'Will save as' preview of the exact "
        "file that will be written. Tokens: %input% (the wired name input), %date:yyyy-MM-dd% "
        "(and any date or time format), %counter% (auto-incrementing, never overwrites), "
        "%width%, %height%, %fps%, %frames%, %duration%, %run_time% (how long the run took "
        "until this node saved, e.g. 42s or 1m05s), plus node references like "
        "%Seed Pixaroma.seed%. Use / in the name to create subfolders.\n\n"
        "Two formats. MP4 is H.264 at 8-bit and plays everywhere, which is why it is the "
        "default. MP4 HQ is H.265 at 10-bit: gradients like skies and fades stay smooth "
        "instead of banding, and the file is roughly half the size, but it needs a reasonably "
        "recent player. Open the settings with the gear on the node or by right-clicking it "
        "for quality or a set bitrate, the encoder (CPU or NVIDIA card), colour depth, date "
        "style, counter digits, trim to audio, workflow embedding, Civitai generation info "
        "(so Civitai shows the prompt, steps, seed and sampler of videos you upload), and "
        "which buttons the node shows.\n\n"
        "The whole workflow is saved inside the mp4, so you can drag the video back onto "
        "the canvas later and get the graph back, exactly like dragging a PNG. It is "
        "stored the same way ComfyUI's own video saving stores it, so ComfyUI reads it "
        "back on its own.\n\n"
        "The Save and Preview buttons switch between writing to your folder on every run and "
        "writing to ComfyUI's temp folder instead, which is cleared on restart, so you can "
        "iterate without filling your folder. ffmpeg is found automatically: it prefers the "
        "one bundled with imageio-ffmpeg (pip install imageio-ffmpeg, no system setup) and "
        "falls back to ffmpeg on your PATH. Both formats need even width and height, and the "
        "node says so clearly rather than letting ffmpeg fail."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "video_frames": ("IMAGE", {
                    "tooltip": "The frames to encode, as an image batch. Wire a video source, an "
                               "AudioReact Pixaroma video_frames output, or any node that produces "
                               "a batch of images. They must be RGB and have even width and height."}),
                "fps": ("FLOAT", {
                    "default": 24.0, "min": 1.0, "max": 240.0, "step": 1.0,
                    "tooltip": "Frames per second for the saved video. Wire the fps output of "
                               "whatever produced the frames so the two always agree, or type a "
                               "number. Also available in the filename as the %fps% token."}),
            },
            "optional": {
                "audio": ("AUDIO", {
                    "tooltip": "Optional sound track, mixed into the mp4 as AAC 192k. If the audio "
                               "cannot be read the video is still saved, just without it. Turn on "
                               "'Trim to audio' in the settings to end the video where the audio ends."}),
                "name": ("STRING", {
                    "forceInput": True,
                    "tooltip": "Optional text used by the %input% token in the filename, for example "
                               "wire the filename output of a loader here to keep the original name. "
                               "To save into a folder named after this text, put a slash after the "
                               "token: %input%/clip_%counter%."}),
            },
            "hidden": {
                "SaveVideoState": "STRING",
                "prompt": "PROMPT",
                "extra_pnginfo": "EXTRA_PNGINFO",
                "unique_id": "UNIQUE_ID",
            },
        }

    RETURN_TYPES = ()
    FUNCTION = "save"
    OUTPUT_NODE = True
    CATEGORY = "👑 Pixaroma/🖼️ Image"

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        # ComfyUI calls this once at the START of every run, before any node
        # executes: that is the %run_time% clock (_save_helpers.note_run_start,
        # which never raises).
        note_run_start()
        # Always re-execute so every Run actually saves. Without this, deleting
        # the saved files and clicking Run again does NOTHING (ComfyUI's
        # input-hash cache skips the node) - a real day-one report on Save Image.
        # Touches no filesystem, so there is no second guarded entry point here.
        return float("nan")

    def save(self, video_frames, fps, audio=None, name=None, SaveVideoState="",
             prompt=None, extra_pnginfo=None, unique_id=None):
        # %run_time%: read FIRST, the moment this node starts on the run (the
        # encode that follows is not part of it)
        run_time = run_time_text()
        state = dict(DEFAULT_STATE)
        try:
            data = json.loads(SaveVideoState) if SaveVideoState else {}
            if isinstance(data, dict):
                state.update(data)
        except Exception:
            pass

        fmt_id = str(state.get("format", _DEFAULT_FORMAT)).lower()
        if fmt_id not in FORMATS:
            fmt_id = _DEFAULT_FORMAT
        fmt = FORMATS[fmt_id]
        ext = fmt["ext"]
        crf = quality_to_crf(state.get("quality", 75), fmt_id)
        # Compared against fixed words, so this hidden state can only ever
        # pick one of our own encoders.
        nvidia = str(state.get("encoder", "cpu")).lower() == "nvidia"
        by_bitrate = str(state.get("rateMode", "quality")).lower() == "bitrate"
        mbps = clamp_mbps(state.get("bitrateMbps", DEFAULT_MBPS)) if by_bitrate else None
        # 10-bit only where the format actually supports it; MP4 (H.264) has no
        # pix10 entry, so it stays 8-bit whatever the setting says.
        # guarded like its neighbours below: a hand-edited state blob can hold a
        # string or a dict here, and an unguarded int() would raise a raw
        # traceback instead of degrading
        try:
            want10 = int(state.get("bitDepth", 10) or 8) >= 10
        except Exception:
            want10 = True
        pix_fmt = fmt["pix10"] if (want10 and fmt["pix10"]) else fmt["pix8"]
        embed = bool(state.get("embedWorkflow", True))
        trim_to_audio = bool(state.get("trimToAudio", False))
        save_on = bool(state.get("saveOnRun", True))
        try:
            digits = max(1, min(8, int(state.get("counterDigits", 3))))
        except Exception:
            digits = 3

        fps_int = max(1, int(round(float(fps))))
        # The ENCODE gets the exact rate (29.97 -> 30000/1001), or the picture
        # runs fast against its sound (save-mp4.md #34). fps_int stays for the
        # %fps% / %duration% name tokens, which the JS "Will save as" line
        # mirrors with a rounded widget value.
        rate_arg = frame_rate_arg(fps)

        frames = video_frames
        # Shape and even-dimension refusal FIRST, before anything claims a file,
        # so a refusal cannot orphan a 0-byte mp4 (save-mp4 pattern #14).
        n_frames, H, W = validate_rgb_frames(frames, LABEL, pix_fmt)

        # CONTAINMENT (path-containment pattern). `folder` arrives in the hidden
        # SaveVideoState blob, which /prompt takes as sent, so this string can be
        # any text. prescreen FIRST, on the raw string with no filesystem touch,
        # because _resolve_save_folder calls realpath, which on Windows contacts
        # the host of a UNC path before we would otherwise get a look at it. It must be the _FIELD variant: _resolve_save_folder
        # expandvars() the string before resolving, so the plain prescreen would
        # screen a DIFFERENT value than the one that gets realpath'd.
        folder_raw = state.get("folder", "")
        if not _pix_prescreen_field(folder_raw):
            raise ValueError(_pix_denied_message(str(folder_raw)))
        folder_abs, inside_output = _resolve_save_folder(folder_raw)
        if not _pix_folder_allowed(folder_abs):
            raise ValueError(_pix_denied_message(folder_abs))

        # Preview mode: write to ComfyUI's temp/ (cleared on restart) instead of
        # the user's folder, keeping the SAME name so the "Will save as" line
        # stays honest. /view serves temp, so the player needs no token here.
        if not save_on:
            # realpath, to match how the output branch resolves its root. The
            # relpath at the end of this function realpaths the root it compares
            # against, so a RAW temp dir here disagrees with it whenever
            # <base>/temp is a junction or symlink - which is the exact
            # split-across-drives setup the path guard exists to support. Same
            # drive it yields a subfolder full of "..", which /view refuses and
            # the player shows blank; different drive os.path.relpath RAISES,
            # killing a run whose file had already been written.
            folder_abs = os.path.realpath(folder_paths.get_temp_directory())
            inside_output = False
            file_type = "temp"
        else:
            file_type = "output" if inside_output else "external"

        ffmpeg_path = _resolve_ffmpeg(LABEL)

        # ---- resolve the filename pattern ----
        pattern = str(state.get("pattern") or DEFAULT_STATE["pattern"])
        input_name = ""
        if name is not None:
            input_name = name if isinstance(name, str) else str(name)
            input_name = _MEDIA_EXT_RE.sub("", input_name.strip())
            # Separators in a WIRED value would create surprise subfolders;
            # folders belong to the PATTERN (type / there), not to a wired name.
            input_name = input_name.replace("\\", "_").replace("/", "_")
        resolved = pattern.replace("%input%", input_name)
        resolved = _expand_date_tokens(resolved)
        resolved = _expand_native_tokens(resolved)
        resolved = (
            resolved.replace("%width%", str(W))
            .replace("%height%", str(H))
            .replace("%fps%", str(fps_int))
            .replace("%frames%", str(n_frames))
            .replace("%duration%", format_duration(n_frames, fps_int))
        )
        note = None
        rel = _safe_prefix(resolved)
        if not rel:
            rel = "Video_%counter%"
            note = "filename pattern was invalid, used 'Video_%counter%'"

        parts = [p for p in rel.split("/") if p]
        base_tpl = parts[-1] if parts else "Video_%counter%"
        sub_dirs = parts[:-1]
        # %counter% in a FOLDER segment resolves against existing sibling dirs,
        # so take_%counter%/clip makes take_001, take_002 per run rather than a
        # folder literally named take_%counter%. %run_time% is filled AFTER each
        # %counter% scan, so the counter keeps counting across run times.
        if sub_dirs and any("%counter%" in d for d in sub_dirs):
            resolved_dirs = []
            parent = folder_abs
            for d in sub_dirs:
                if "%counter%" in d:
                    d = d.replace("%counter%", f"{_next_counter(parent, d):0{digits}}")
                d = fill_run_time(d, run_time)
                resolved_dirs.append(d)
                parent = os.path.join(parent, d)
            sub_dirs = resolved_dirs
        else:
            sub_dirs = [fill_run_time(d, run_time) for d in sub_dirs]
        target_dir = os.path.join(folder_abs, *sub_dirs) if sub_dirs else folder_abs
        try:
            os.makedirs(target_dir, exist_ok=True)
        except Exception as e:
            raise RuntimeError(f"{LABEL} Pixaroma: cannot create folder '{target_dir}': {e}")

        # Claim the name atomically so files NEVER overwrite. A pattern without
        # %counter% auto-suffixes instead of bumping a counter.
        has_counter = "%counter%" in base_tpl
        if has_counter:
            def _make_name(n):
                return fill_run_time(base_tpl.replace("%counter%", f"{n:0{digits}}"), run_time) + ext
            start = lambda: _next_counter(target_dir, base_tpl + ext)  # noqa: E731
        else:
            def _make_name(n):
                stem = fill_run_time(base_tpl, run_time)
                return (stem + ext) if n == 0 else f"{stem}_{n:0{digits}}{ext}"
            start = 0
        out_path, out_filename, _n = claim_counter_path(
            target_dir, _make_name, start=start, limit=99999999, label=LABEL,
        )

        # ---- audio ----
        # The WHOLE block is inside the try, not just the write. `audio` is an
        # OPTIONAL input and nothing guarantees it is the standard
        # {"waveform", "sample_rate"} dict: an any-type passthrough node (ours or
        # anyone's) can hand over a list, a bare tensor or a string, and
        # audio.get(...) would then raise AttributeError straight out of save()
        # AFTER out_path was claimed - crashing the run AND orphaning a 0-byte
        # mp4. Deliberately NO isinstance(audio, dict) gate: a legitimate mapping
        # that is not literally a dict still works, and anything else degrades
        # here with its reason printed (save-mp4 pattern #13).
        temp_audio_path = None
        try:
            if audio is not None and audio.get("waveform") is not None \
                    and audio["waveform"].numel() > 0:
                temp_audio_path = os.path.join(
                    folder_paths.get_temp_directory(),
                    f"pixaroma_save_video_{uuid.uuid4().hex}.wav",
                )
                os.makedirs(os.path.dirname(temp_audio_path), exist_ok=True)
                _write_wav_pcm16(temp_audio_path, audio["waveform"],
                                 audio["sample_rate"], LABEL)
        except Exception as e:
            print(f"[Pixaroma] {LABEL} — could not prepare audio ({e}); encoding without it.")
            if temp_audio_path is not None and os.path.exists(temp_audio_path):
                try:
                    os.remove(temp_audio_path)
                except OSError:
                    pass
            temp_audio_path = None

        # ---- workflow metadata ----
        # Written as separate workflow/prompt tags via an FFMETADATA FILE (not a command
        # line arg) so a big workflow cannot blow the Windows command-line length
        # limit. The stale-preview strip matters here for the same reason it does
        # on Save Image: the workflow is frozen at QUEUE time, so the node's
        # memory of its last clip is the run BEFORE this one.
        # "Add Civitai generation info" puts a plain stand-in graph in the `prompt`
        # tag (civitai-meta.md #17) and works with "Save workflow" off too, the
        # way Save Image's does; with it off this block is byte-identical to before.
        metadata_path = None
        if not _metadata_disabled():
            civ = civitai_video_prompt(state.get("civitaiMeta", False), prompt,
                                       unique_id, W, H, LABEL)
            meta_tags = build_video_meta_tags(
                prompt if embed else None,
                _strip_stale_preview(extra_pnginfo) if embed else None,
                civitai_prompt=civ,
            ) if (embed or civ) else {}
            if meta_tags:
                try:
                    metadata_path = os.path.join(
                        folder_paths.get_temp_directory(),
                        f"pixaroma_save_video_meta_{uuid.uuid4().hex}.txt",
                    )
                    os.makedirs(os.path.dirname(metadata_path), exist_ok=True)
                    write_ffmetadata_tags(metadata_path, meta_tags)
                except Exception as e:
                    print(f"[Pixaroma] {LABEL} — could not prepare metadata ({e}); saving without it.")
                    if metadata_path is not None and os.path.exists(metadata_path):
                        try:
                            os.remove(metadata_path)
                        except OSError:
                            pass
                    metadata_path = None

        # ---- build the ffmpeg command ----
        # Inputs and outputs are kept apart so the encoder part in the middle can
        # be swapped when the NVIDIA encoder has to hand over to the CPU.
        cmd_in = [
            ffmpeg_path, "-y",
            "-loglevel", "error",
            "-f", "rawvideo",
            "-vcodec", "rawvideo",
            "-pix_fmt", "rgb24",
            "-s", f"{W}x{H}",
            "-r", rate_arg,
            "-i", "-",
        ]
        if temp_audio_path is not None:
            cmd_in += ["-i", temp_audio_path]
        # The FFMETADATA input has no A/V streams, so it never disturbs ffmpeg's
        # stream auto-selection or -shortest; it goes last and is pulled in with
        # -map_metadata <its input index>.
        meta_input_index = None
        if metadata_path is not None:
            meta_input_index = 1 + (1 if temp_audio_path is not None else 0)
            cmd_in += ["-i", metadata_path]
        cmd_in += color_args()
        cmd_out = []
        if temp_audio_path is not None:
            cmd_out += ["-c:a", "aac", "-b:a", "192k"]
            # Only when there IS audio - an -af with no audio stream is an error.
            cmd_out += audio_fade_args(state.get("audioFadeMs", 0))
            if trim_to_audio:
                cmd_out += ["-shortest"]
        if meta_input_index is not None:
            cmd_out += ["-map_metadata", str(meta_input_index)]
            # Both flags are the read-back contract - see metadata_movflags().
            cmd_out += metadata_movflags()

        depth = "10-bit" if pix_fmt.endswith("10le") else "8-bit"

        def _encode(path, filename, on_nvidia):
            vcodec = fmt["nvenc"] if on_nvidia else fmt["vcodec"]
            if mbps is not None:
                rate = f"{mbps} Mbps"
            elif on_nvidia:
                rate = f"cq={crf + NVENC_CQ_OFFSET}"
            else:
                rate = f"crf={crf}"
            print(f"[Pixaroma] {LABEL} [{'preview' if not save_on else 'save'}] — "
                  f"{n_frames} frames @ {rate_arg}fps ({W}x{H}, {vcodec}, {depth}, "
                  f"{rate}{', +audio' if temp_audio_path else ''}) -> {filename}")
            # The temp files stay until the finally below: the CPU encode after a
            # failed NVIDIA one still needs them.
            return encode_frames(
                cmd_in + video_args(fmt_id, pix_fmt, crf, mbps, on_nvidia) + cmd_out + [path],
                frames, path, temp_paths=(), label=LABEL,
            )

        try:
            if nvidia:
                # A render can take many minutes, so a card that cannot do this
                # must never cost the video. There is no list of what fails to
                # check first: no NVIDIA card, an old driver, no free encoder
                # session, or a size NVENC refuses (128x128 is too small, and
                # H.264 stops at 4096). ffmpeg simply exits, so the CPU takes
                # over. Both refusals measured here end as RuntimeError; OSError
                # is for Python's documented Windows case, where writing into a
                # dead child is EINVAL rather than BrokenPipeError. Stop is a
                # BaseException (save-mp4.md #1), so it is never caught here.
                try:
                    broke_pipe = _encode(out_path, out_filename, True)
                except (RuntimeError, OSError) as e:
                    nvidia = False
                    why = str(e).encode("ascii", "replace").decode()[-300:]
                    print(f"[Pixaroma] {LABEL}: the NVIDIA encoder did not start, "
                          f"using the CPU instead. {why}")
                    fell_back = "NVIDIA encoder not available, used the CPU"
                    note = f"{note}, {fell_back}" if note else fell_back
                    # encode_frames removed the claimed file, so claim again
                    out_path, out_filename, _n = claim_counter_path(
                        target_dir, _make_name, start=start, limit=99999999, label=LABEL,
                    )
            if not nvidia:
                broke_pipe = _encode(out_path, out_filename, False)
        finally:
            _cleanup([temp_audio_path, metadata_path])
        if broke_pipe:
            print(f"[Pixaroma] {LABEL} — video trimmed to the audio length (trim to audio is on).")
        print(f"[Pixaroma] {LABEL} — saved {out_path}")

        # ---- ui payload ----
        # Inside output/ (or temp/ in preview mode): a standard /view entry, and
        # the `images` key as well so the Assets panel refreshes - Save Mp4 does
        # the same and the frontend copes with a video there.
        # Outside: only our own key, with an opaque token, because /view cannot
        # serve an arbitrary path.
        entry = {"filename": out_filename, "format": "video/mp4"}
        status = {
            "saved": 1,
            "folder": target_dir,
            "w": W,
            "h": H,
            "frames": n_frames,
            "fps": fps_int,
            # the length of the file as written, so the exact rate (#34)
            "duration": round(n_frames / float(Fraction(rate_arg)), 2),
            "format": fmt_id,
            "depth": depth,
            "crf": crf,
            "inside_output": inside_output,
            "saved_to_disk": bool(save_on),
        }
        if nvidia:
            status["encoder"] = "NVIDIA"
        if mbps is not None:
            status["mbps"] = mbps
        if note:
            status["note"] = note
        entry["_pixaroma_status"] = status

        if file_type == "external":
            entry["path"] = out_path
            entry["token"] = _register_serve_token(out_path)
            entry["type"] = "external"
            return {"ui": {"pixaroma_save_video": [entry]}}

        root = (folder_paths.get_temp_directory() if file_type == "temp"
                else folder_paths.get_output_directory())
        sub = os.path.relpath(target_dir, os.path.realpath(root))
        entry["subfolder"] = "" if sub == "." else sub.replace("\\", "/")
        entry["type"] = file_type
        return {"ui": {"images": [entry], "pixaroma_save_video": [entry]}}


NODE_CLASS_MAPPINGS = {"PixaromaSaveVideo": PixaromaSaveVideo}
NODE_DISPLAY_NAME_MAPPINGS = {"PixaromaSaveVideo": "Save Video Pixaroma"}
