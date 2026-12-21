"""Video decode helpers for Load Video Pixaroma.

Frame decoding prefers PyAV (`av`) and falls back to imageio (which uses the
same bundled ffmpeg as Save Mp4). Audio is pulled via an ffmpeg subprocess to a
temp WAV and read back with stdlib `wave` + numpy — the mirror of Save Mp4's
`_write_wav_pcm16` — so the AUDIO output never depends on torchaudio.

All third-party imports are wrapped defensively (CLAUDE.md Background Removal
Pattern #0): a missing or broken library must NOT crash the whole plugin at
import time. The node only surfaces a clear, actionable error when it actually
runs and no backend is available.
"""

import io
import math
import os
import shutil
import subprocess
import tempfile
import uuid
import wave

import numpy as np
import torch


def hidden_window():
    """Popen arguments that keep ffmpeg from opening a window on Windows.

    Only matters when ComfyUI runs WITHOUT a console of its own (started by
    another program): Windows then gives ffmpeg a new console, and with Windows
    Terminal as the default an empty "Terminal" window stayed on the taskbar
    after every clip. Not CREATE_NO_WINDOW: started from a console, ffmpeg keeps
    sharing it, so Ctrl+C still stops it.
    """
    if os.name != "nt":
        return {}
    info = subprocess.STARTUPINFO()
    info.dwFlags |= subprocess.STARTF_USESHOWWINDOW  # wShowWindow 0 = hidden
    return {"startupinfo": info}


# ── Optional third-party backends (never crash import) ───────────────────────
try:
    import av  # PyAV — primary decoder (video + accurate metadata)
    _AV_OK = True
except Exception:
    av = None
    _AV_OK = False

try:
    import imageio  # fallback decoder (uses imageio-ffmpeg's bundled binary)
    _IMAGEIO_OK = True
except Exception:
    imageio = None
    _IMAGEIO_OK = False

try:
    import cv2  # used only for fast frame resize when present
    _CV2_OK = True
except Exception:
    cv2 = None
    _CV2_OK = False

try:
    import folder_paths
except Exception:
    folder_paths = None

try:
    import comfy.model_management as _mm
except Exception:
    _mm = None


# Extensions the file picker + uploader accept. Kept here so the node and the
# upload route can share one list.
VIDEO_EXTS = {
    "mp4", "mov", "mkv", "webm", "avi", "m4v", "gif",
    "mpg", "mpeg", "wmv", "flv", "ogv", "ts",
}


def video_backend_available() -> bool:
    return _AV_OK or _IMAGEIO_OK


def _need_backend():
    if not video_backend_available():
        raise RuntimeError(
            "[Pixaroma] Load Video needs a video reader, and none is installed.\n"
            "   Install PyAV (recommended) one of these ways:\n"
            "     ComfyUI Manager: use its pip-install option and enter:  av\n"
            "     Portable ComfyUI (Windows): in your ComfyUI folder (the one with\n"
            "       python_embeded) run:  python_embeded\\python.exe -m pip install av\n"
            "     Your own Python (venv/conda):  pip install av\n"
            "   (Alternatively:  pip install imageio imageio-ffmpeg )\n"
        )


def resolve_ffmpeg():
    """Locate ffmpeg the same way Save Mp4 does: imageio-ffmpeg's bundled exe
    first, then ffmpeg on PATH. Returns None if neither is found (audio is then
    skipped rather than crashing the load)."""
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        pass
    return shutil.which("ffmpeg")


def _interrupt_check():
    """Let the user cancel a long load from the ComfyUI Stop button."""
    if _mm is not None:
        _mm.throw_exception_if_processing_interrupted()


# ── Memory guard (load-video.md #18) ─────────────────────────────────────────
#
# A few minutes of phone video loaded whole is far more than any PC's RAM: the
# user's 2.5 min 1080p clip is 4525 frames = 28 GB of uint8 frames, and decode()
# peaks at 5x that (the per-frame list + np.stack's copy, then the float32
# batch beside the stacked uint8) = ~140 GB. Windows grows its page file to grant
# it, so the run did not fail, it PAGED for many minutes ("stuck in that node").
# So decode() refuses, with what to set, once the frames would not fit in the
# RAM that is free when it starts.

_PEAK_FACTOR = 5    # decode()'s peak RAM / the uint8 frames it holds
_RAM_SHARE = 0.9    # the share of the free RAM a load may use at its peak


class VideoTooBigError(ValueError):
    """The frames would not fit in free RAM. decode() never retries this with
    the imageio fallback (it would only decode the same frames again)."""


def _ram_budget():
    """Bytes decode() may use at its peak, or None when the free RAM is unknown
    (then nothing is refused). ComfyUI's own reading first: it honours a
    container's memory limit."""
    try:
        if _mm is not None:
            free = _mm.get_free_memory(torch.device("cpu"))
        else:
            import psutil
            free = psutil.virtual_memory().available
        free = int(free)
    except Exception:
        return None
    return int(free * _RAM_SHARE) if free > 0 else None


def _expected_out_frames(src_frames, native_fps, force_fps, skip_first, max_frames):
    """How many frames _collect will return, from the header's frame count.
    0 = unknown: then only _collect's running check guards (never refuse on
    Max frames alone, a clip can be much shorter than it)."""
    n = int(src_frames or 0)
    if n <= 0:
        return 0
    if force_fps > 0 and native_fps > 0:
        n = int(math.floor((n - 1) * force_fps / native_fps + 1e-9)) + 1
    if max_frames:
        n = min(n, max_frames)
    return max(0, n - skip_first)


def _too_big(path, n_frames, frame, fps, budget, skip_first, at_least=False,
             force_fps=0.0, native_fps=0.0):
    """The refusal: what it would need, what is free, and what to set.
    at_least = the running check (the total is not known, only that more than
    n_frames do not fit)."""
    def gb(b):
        return f"{b / 1e9:.0f}" if b >= 10e9 else f"{b / 1e9:.1f}"

    per = int(frame.nbytes) * _PEAK_FACTOR
    fit = max(1, budget // per)
    size = f"{frame.shape[1]}x{frame.shape[0]}"
    if at_least:
        what = f"more than {n_frames} frames at {size} need more memory"
    else:
        what = f"{n_frames} frames at {size} need about {gb(n_frames * per)} GB of memory"
    secs = f" (about {fit / fps:.1f} seconds)" if fps > 0 else ""
    # Force FPS 0 (the default) has nothing to lower: say what to set instead.
    if force_fps > 0:
        rate = "lower Force FPS"
    elif native_fps > 0:
        rate = f"set Force FPS below the clip's {native_fps:.0f} fps"
    else:
        rate = "set Force FPS to a lower rate"
    return VideoTooBigError(
        f"[Pixaroma] Load Video - {os.path.basename(path)} is too big to load "
        f"whole: {what} while loading, more than this computer can spare (about "
        f"{gb(budget / _RAM_SHARE)} GB is free). Load part of it instead: set Max "
        f"frames to {skip_first + fit} or less{secs}, or {rate}, or set "
        f"Custom width / height to a smaller size."
    )


# ── Frame transforms ─────────────────────────────────────────────────────────

def _scale_rgb(src, tw, th):
    """Plain (stretch) resize of an HxWx3 uint8 array to exactly (tw, th)."""
    H, W = src.shape[0], src.shape[1]
    if (tw, th) == (W, H):
        return np.ascontiguousarray(src)
    src = np.ascontiguousarray(src)
    if _CV2_OK:
        interp = cv2.INTER_AREA if (tw * th) < (W * H) else cv2.INTER_LANCZOS4
        return cv2.resize(src, (tw, th), interpolation=interp)
    from PIL import Image
    return np.asarray(Image.fromarray(src).resize((tw, th), Image.LANCZOS))


def _resize_rgb(arr, w, h):
    """Resize one HxWx3 uint8 frame:
      both 0    -> unchanged
      one 0     -> scale that axis, the other follows (keeps aspect)
      both set  -> COVER + center-crop to exactly (w, h): scale the frame to
                   fully cover the target box, then trim the overflow. Keeps the
                   picture's proportions and never stretches, matching Resize
                   Crop Pixaroma."""
    src = arr[..., :3]
    H, W = src.shape[0], src.shape[1]
    w = int(w) if w and w > 0 else 0
    h = int(h) if h and h > 0 else 0
    if w == 0 and h == 0:
        return np.ascontiguousarray(src)

    if w > 0 and h > 0:
        # Cover: scale so the frame fully covers (w, h), then center-crop.
        scale = max(w / float(W), h / float(H))
        rw = max(w, int(round(W * scale)))
        rh = max(h, int(round(H * scale)))
        resized = _scale_rgb(src, rw, rh)
        x0 = (rw - w) // 2
        y0 = (rh - h) // 2
        return np.ascontiguousarray(resized[y0:y0 + h, x0:x0 + w])

    # Single axis -> proportional scale.
    if w > 0:
        tw = w
        th = max(1, int(round(H * w / float(W))))
    else:
        th = h
        tw = max(1, int(round(W * h / float(H))))
    return _scale_rgb(src, tw, th)


def _upright(frame, arr):
    """Turn a PyAV frame's pixels the way its display-rotation tag says.

    A phone filming in portrait (iPhones always) stores the frames SIDEWAYS
    plus a tag telling players to turn them. Browsers, ffmpeg and imageio all
    obey it; PyAV's to_ndarray does not, so without this a portrait phone clip
    came out still portrait-sized (custom_width/height crop it to the asked
    shape) but with the picture turned 90 degrees and cropped. Same rule as
    ComfyUI core's own video loader (`_rotation_quadrant` in
    comfy_api/latest/_input_impl/video_types.py): `frame.rotation` is in
    degrees counter-clockwise, `np.rot90` turns counter-clockwise. An older
    PyAV without `frame.rotation` keeps the old behaviour."""
    rot = getattr(frame, "rotation", 0)
    k = int(round(rot // 90)) % 4 if rot else 0
    return np.rot90(arr, k=k, axes=(0, 1)) if k else arr


def _resample_iter(raw_iter, native_fps, force_fps):
    """Nearest-hold resample a frame iterator from native_fps to force_fps.
    Drops frames when force < native, duplicates when force > native."""
    dt = 1.0 / force_fps
    next_t = 0.0
    for i, fr in enumerate(raw_iter):
        t = i / native_fps
        guard = 0
        while next_t <= t + 1e-9:
            yield fr
            next_t += dt
            guard += 1
            if guard > 4096:  # pathological force/native ratio safety
                break


def _collect(raw_iter, native_fps, force_fps, skip_first, max_frames,
             custom_w, custom_h, src_frames=0, budget=None, path="", hint_skip=None):
    """Run the raw frame iterator through resample -> window -> skip, resizing
    each kept frame. Returns (list_of_uint8_frames, out_fps).

    Window model: max_frames is how many frames to read from the START (the
    window; 0 = all). skip_first then trims from the FRONT of that window, so the
    output is source frames [skip_first, max_frames). This bounds the decode to
    at most max_frames source frames.

    Memory guard (budget = _ram_budget(), None = off): right after the FIRST
    kept frame (its real output size, after the rotation and the resize) the
    header's frame count says whether the whole load fits, so a clip that
    cannot fit is refused in seconds; and every kept frame is counted, so a
    header that under-counts (or has no count) is stopped before it pages.
    hint_skip = what the refusal adds to the Max frames that fits (None =
    skip_first; 0 when Max frames counts after the skip, load-video.md #20)."""
    hint = skip_first if hint_skip is None else hint_skip
    if force_fps > 0 and native_fps > 0:
        src = _resample_iter(raw_iter, native_fps, force_fps)
        base_fps = force_fps
    else:
        src = raw_iter
        base_fps = native_fps

    out = []
    idx = -1
    held = 0
    for fr in src:
        _interrupt_check()
        idx += 1
        if max_frames and idx >= max_frames:
            break  # window end reached - stop reading
        if idx < skip_first:
            continue  # trim the front of the window
        kept = _resize_rgb(fr, custom_w, custom_h)
        if budget:
            held += kept.nbytes
            if not out:
                n = _expected_out_frames(src_frames, native_fps, force_fps, skip_first, max_frames)
                if n * kept.nbytes * _PEAK_FACTOR > budget:
                    raise _too_big(path, n, kept, base_fps, budget, hint,
                                   force_fps=force_fps, native_fps=native_fps)
            if held * _PEAK_FACTOR > budget:
                raise _too_big(path, len(out), kept, base_fps, budget, hint, at_least=True,
                               force_fps=force_fps, native_fps=native_fps)
        out.append(kept)

    out_fps = base_fps if base_fps > 0 else 0.0
    return out, out_fps


# ── Backends ─────────────────────────────────────────────────────────────────

def _decode_av(path, force_fps, skip_first, max_frames, custom_w, custom_h, budget=None,
               hint_skip=None):
    container = av.open(path)
    try:
        vstreams = container.streams.video
        if not vstreams:
            raise RuntimeError(
                f"[Pixaroma] Load Video — no video stream in "
                f"{os.path.basename(path)}."
            )
        v = vstreams[0]
        # SINGLE-THREADED on purpose (2026-10-28, load-video.md #19). With
        # FFmpeg's frame threads ("AUTO") a phone HEVC clip FROZE the whole
        # ComfyUI server: stopping at the max_frames window, the decoder is
        # freed with the GIL held while a frame thread waits for the GIL in
        # PyAV's log callback (torchvision turns that callback on). The same
        # frames, about 2x slower on a 1440p 60 fps phone clip.
        try:
            v.thread_type = "NONE"
        except Exception:
            pass
        rate = v.average_rate or v.guessed_rate or getattr(v, "base_rate", None)
        native_fps = float(rate) if rate else 30.0
        if not (native_fps > 0):
            native_fps = 30.0
        cw = int(getattr(v.codec_context, "width", 0) or getattr(v, "width", 0) or 0)
        ch = int(getattr(v.codec_context, "height", 0) or getattr(v, "height", 0) or 0)
        try:
            src_frames = _av_video_meta(v, container)[1]
        except Exception:
            src_frames = 0

        def raw():
            for frame in container.decode(v):
                # a view; _collect's resize makes it contiguous
                yield _upright(frame, frame.to_ndarray(format="rgb24"))

        out, out_fps = _collect(
            raw(), native_fps, force_fps, skip_first,
            max_frames, custom_w, custom_h,
            src_frames=src_frames, budget=budget, path=path, hint_skip=hint_skip,
        )
    finally:
        container.close()

    if out:
        height, width = out[0].shape[0], out[0].shape[1]
    else:
        width, height = cw, ch
    return out, out_fps, width, height


def _decode_imageio(path, force_fps, skip_first, max_frames, custom_w, custom_h, budget=None,
                    hint_skip=None):
    reader = imageio.get_reader(path, "ffmpeg")
    try:
        meta = reader.get_meta_data() or {}
        native_fps = float(meta.get("fps") or 0.0)
        if not (native_fps > 0):
            native_fps = 30.0
        size = meta.get("size") or (0, 0)
        cw, ch = int(size[0]), int(size[1])
        # imageio's count is often inf: then the duration (as _probe_imageio)
        src_frames = 0
        n = meta.get("nframes")
        if isinstance(n, (int, float)) and math.isfinite(n) and n > 0:
            src_frames = int(n)
        elif float(meta.get("duration") or 0.0) > 0:
            src_frames = int(round(float(meta["duration"]) * native_fps))

        def raw():
            for fr in reader:
                a = np.asarray(fr)
                if a.ndim == 2:  # grayscale -> RGB
                    a = np.stack([a, a, a], axis=-1)
                elif a.shape[-1] == 1:  # single channel with axis
                    a = np.repeat(a, 3, axis=-1)
                elif a.shape[-1] == 2:  # gray + alpha -> replicate gray
                    a = np.repeat(a[..., :1], 3, axis=-1)
                yield a[..., :3]

        out, out_fps = _collect(
            raw(), native_fps, force_fps, skip_first,
            max_frames, custom_w, custom_h,
            src_frames=src_frames, budget=budget, path=path, hint_skip=hint_skip,
        )
    finally:
        reader.close()

    if out:
        height, width = out[0].shape[0], out[0].shape[1]
    else:
        width, height = cw, ch
    return out, out_fps, width, height


# ── Public API ───────────────────────────────────────────────────────────────

def decode(path, *, max_frames=0, force_fps=0.0, skip_first=0,
           custom_w=0, custom_h=0, max_after_skip=False) -> dict:
    """Decode a video file to a frame batch + metadata.

    max_after_skip (load-video.md #20): Max frames counts the frames that come
    OUT, after the skip: the window grows to skip_first + max_frames, so the
    result is exactly max_frames long (when the clip has them). Off = the old
    window model (#2), max_frames - skip_first. max_frames 0 = all, either way.

    Returns {frames: IMAGE tensor [N,H,W,3] float32, fps, width, height,
    duration, frame_count}. Raises a clear error when no backend is available
    or no frames could be read.
    """
    _need_backend()
    skip_first = max(0, int(skip_first))
    max_frames = max(0, int(max_frames))
    after = bool(max_after_skip) and max_frames > 0
    if after:
        max_frames += skip_first  # the window = the skipped frames + the kept ones
    hint_skip = 0 if after else None
    force_fps = float(force_fps) if force_fps and force_fps > 0 else 0.0
    budget = _ram_budget()

    if _AV_OK:
        try:
            out, out_fps, width, height = _decode_av(
                path, force_fps, skip_first, max_frames, custom_w, custom_h, budget, hint_skip,
            )
        except VideoTooBigError:
            raise
        except Exception as e:
            if _IMAGEIO_OK:
                print(f"[Pixaroma] Load Video — PyAV could not read this file "
                      f"({e}); falling back to imageio.")
                out, out_fps, width, height = _decode_imageio(
                    path, force_fps, skip_first, max_frames, custom_w, custom_h, budget, hint_skip,
                )
            else:
                raise
    else:
        out, out_fps, width, height = _decode_imageio(
            path, force_fps, skip_first, max_frames, custom_w, custom_h, budget, hint_skip,
        )

    if not out:
        if skip_first > 0 and after:
            raise ValueError(
                f"[Pixaroma] Load Video - Skip first frames ({skip_first}) is "
                f"more than {os.path.basename(path)} has, so no frames are "
                f"left. Lower Skip first frames and try again."
            )
        if skip_first > 0:
            raise ValueError(
                f"[Pixaroma] Load Video — Skip first frames ({skip_first}) "
                f"removed every loaded frame of {os.path.basename(path)}. Lower "
                f"it, or raise Max frames, and try again."
            )
        raise ValueError(
            f"[Pixaroma] Load Video — no frames could be read from "
            f"{os.path.basename(path)}. The file may be corrupt or in an "
            f"unsupported format."
        )

    # Build the float32 IMAGE batch with the SMALLEST peak memory: stack to
    # uint8, release the per-frame list, then convert + scale IN PLACE. The old
    # `.astype(float32) / 255.0` allocated an EXTRA full-size temporary (a ~3GB
    # spike for a 120-frame 1080p clip) on top of the result, which on a busy
    # session can push into swap and make a fast load feel like a hang.
    frames_np = np.stack(out, axis=0)   # uint8 (N, H, W, 3)
    out = None                          # free the per-frame arrays before the float alloc
    frame_count = int(frames_np.shape[0])
    frames_np = frames_np.astype(np.float32)
    frames_np /= 255.0                  # in place - no second full-size copy
    duration = frame_count / out_fps if out_fps > 0 else 0.0
    tensor = torch.from_numpy(frames_np)
    return {
        "frames": tensor,
        "fps": float(out_fps),
        "width": int(width),
        "height": int(height),
        "duration": float(duration),
        "frame_count": frame_count,
    }


# One packet = one shown frame, measured on each of these. Not VP8: it can store
# extra frames that are never shown (189 packets for 180 frames).
_COUNTABLE = {"h264", "hevc", "vp9", "av1", "mpeg4", "mpeg2video", "prores",
              "mjpeg", "gif", "theora", "wmv2", "flv1"}


def whole_clip_info(path):
    """What decode(path) answers for an UNTOUCHED clip, all of it but the frames:
    {fps, width, height, duration, frame_count}. None when that cannot be said
    for certain, and the caller then decodes.

    The frames are COUNTED, as compressed packets, never taken from the header:
    the header also counts frames an edit list hides (89 for a clip that plays
    47) and has no number at all for webm, mkv and ts. Equal to a real decode on
    80 of 80 files and about 20 ms instead of seconds (measured 2026-12-17,
    load-video.md #21). One frame is decoded for the size, because a phone
    clip's rotation is only on the frame (#16).
    """
    if not _AV_OK:
        return None
    try:
        with av.open(path) as container:
            v = container.streams.video[0]
            try:
                v.thread_type = "NONE"      # #19
            except Exception:
                pass
            codec = getattr(v.codec_context, "codec", None)
            if getattr(codec, "canonical_name", "") not in _COUNTABLE:
                return None
            fps = _av_video_meta(v, container)[0]
            frame = next(iter(container.decode(v)), None)
            if frame is None:
                return None
            height, width = _upright(frame, frame.to_ndarray(format="rgb24")).shape[:2]
        count, first, seen = 0, None, False
        with av.open(path) as container:
            for packet in container.demux(container.streams.video[0]):
                if packet.size == 0:
                    continue
                # A clip cut without converting can start with frames that need
                # the removed part. The decoder drops them, so they cannot be
                # counted here; they are the ones shown BEFORE the first packet.
                if not seen:
                    seen, first = True, packet.pts
                    if not packet.is_keyframe:
                        return None
                if packet.is_discard:
                    continue
                if first is not None and packet.pts is not None and packet.pts < first:
                    return None
                count += 1
                if count % 500 == 0:
                    _interrupt_check()
        if count <= 0:
            return None
        return {"fps": float(fps), "width": int(width), "height": int(height),
                "duration": float(count / fps), "frame_count": count}
    except Exception as e:
        if _mm is not None and isinstance(e, _mm.InterruptProcessingException):
            raise       # an Exception on older ComfyUI: a Cancel must stay a Cancel
        print(f"[Pixaroma] Load Video - reading every frame ({type(e).__name__}: {e})")
        return None


# ── Single-frame picker (Load Video Frame Pixaroma) ──────────────────────────
#
# probe_meta() reads fps / frame_count / size WITHOUT decoding every frame, so
# the picker UI can map its slider to frame numbers (the browser <video> exposes
# neither fps nor frame count). decode_one() seeks to a target frame and decodes
# just that one, so grabbing frame 5000 of a long clip stays fast.

def _av_video_meta(v, container):
    """fps / frame_count / duration from a PyAV video stream (no full decode)."""
    rate = v.average_rate or v.guessed_rate or getattr(v, "base_rate", None)
    fps = float(rate) if rate else 30.0
    if not (fps > 0):
        fps = 30.0
    w = int(getattr(v.codec_context, "width", 0) or getattr(v, "width", 0) or 0)
    h = int(getattr(v.codec_context, "height", 0) or getattr(v, "height", 0) or 0)

    duration = 0.0
    try:
        if v.duration is not None and v.time_base is not None:
            duration = float(v.duration * v.time_base)
    except Exception:
        duration = 0.0
    if duration <= 0 and getattr(container, "duration", None):
        try:
            duration = float(container.duration) / 1_000_000.0  # AV_TIME_BASE
        except Exception:
            duration = 0.0

    frame_count = 0
    try:
        frame_count = int(v.frames or 0)
    except Exception:
        frame_count = 0
    if frame_count <= 0 and duration > 0 and fps > 0:
        frame_count = int(round(duration * fps))  # close estimate
    if frame_count < 0:
        frame_count = 0
    return fps, frame_count, w, h, duration


def _probe_av(path):
    container = av.open(path)
    try:
        vstreams = container.streams.video
        if not vstreams:
            raise RuntimeError(
                f"[Pixaroma] Load Video Frame — no video stream in "
                f"{os.path.basename(path)}."
            )
        fps, frame_count, w, h, duration = _av_video_meta(vstreams[0], container)
        return {"fps": float(fps), "frame_count": int(frame_count),
                "width": int(w), "height": int(h), "duration": float(duration)}
    finally:
        container.close()


def _probe_imageio(path):
    reader = imageio.get_reader(path, "ffmpeg")
    try:
        meta = reader.get_meta_data() or {}
        fps = float(meta.get("fps") or 0.0)
        if not (fps > 0):
            fps = 30.0
        size = meta.get("size") or (0, 0)
        w, h = int(size[0]), int(size[1])
        duration = float(meta.get("duration") or 0.0)
        n = meta.get("nframes")
        frame_count = 0
        if isinstance(n, (int, float)) and math.isfinite(n) and n > 0:
            frame_count = int(n)
        if frame_count <= 0 and duration > 0 and fps > 0:
            frame_count = int(round(duration * fps))
        return {"fps": float(fps), "frame_count": int(frame_count),
                "width": int(w), "height": int(h), "duration": float(duration)}
    finally:
        reader.close()


def probe_meta(path) -> dict:
    """Read {fps, frame_count, width, height, duration} WITHOUT decoding every
    frame. frame_count may be a close estimate (duration x fps) when the
    container does not store an exact count."""
    _need_backend()
    if _AV_OK:
        try:
            return _probe_av(path)
        except Exception:
            if _IMAGEIO_OK:
                return _probe_imageio(path)
            raise
    return _probe_imageio(path)


def _decode_one_av(path, frame_index):
    container = av.open(path)
    try:
        vstreams = container.streams.video
        if not vstreams:
            raise RuntimeError(
                f"[Pixaroma] Load Video Frame — no video stream in "
                f"{os.path.basename(path)}."
            )
        v = vstreams[0]
        # IMPORTANT: decode a single frame SINGLE-THREADED. Multi-threaded PyAV
        # decoding (thread_type "AUTO") combined with a seek can DEADLOCK inside a
        # busy multi-threaded process like the ComfyUI server (it ran fine in an
        # isolated process but hung for minutes in ComfyUI). Threading buys almost
        # nothing here — we only decode a handful of frames from the keyframe — so
        # we leave the stream single-threaded, which is deadlock-proof. (Load Video
        # is single-threaded too since 2026-10-28: the frame threads, most likely
        # not the seek, were the cause; see _decode_av.)
        try:
            v.thread_type = "NONE"
        except Exception:
            pass
        fps, frame_count, _w, _h, duration = _av_video_meta(v, container)

        idx = max(0, int(frame_index))
        if frame_count > 0:
            idx = min(idx, frame_count - 1)
        target_t = idx / fps if fps > 0 else 0.0

        # Seek to the keyframe at/just before the target time, then decode
        # forward and keep the frame closest in time to the target (robust to
        # fps rounding + sparse keyframes).
        try:
            tb = v.time_base
            if tb:
                container.seek(max(0, int(target_t / float(tb))),
                               stream=v, any_frame=False, backward=True)
            else:
                container.seek(max(0, int(target_t * 1_000_000)),
                               any_frame=False, backward=True)
        except Exception:
            try:
                container.seek(0)
            except Exception:
                pass

        chosen = None
        best_dt = None
        seen = 0
        for frame in container.decode(v):
            _interrupt_check()
            seen += 1
            try:
                ft = float(frame.time) if frame.time is not None else target_t
            except Exception:
                ft = target_t
            arr = _upright(frame, frame.to_ndarray(format="rgb24"))
            dt = abs(ft - target_t)
            if best_dt is None or dt <= best_dt:
                best_dt = dt
                chosen = arr
            if ft > target_t + (0.5 / fps):
                break
            # Hard safety cap: even a file with no frame timestamps (every ft ==
            # target_t, so the break above never fires) can only walk a bounded
            # number of frames from the keyframe, never the whole stream.
            if seen >= 4096:
                break
        if chosen is None:
            raise RuntimeError(
                f"[Pixaroma] Load Video Frame — could not decode frame {idx} of "
                f"{os.path.basename(path)}."
            )
        h, w = chosen.shape[0], chosen.shape[1]
        return {"frame": np.ascontiguousarray(chosen[..., :3]),
                "fps": float(fps), "frame_count": int(frame_count),
                "width": int(w), "height": int(h),
                "duration": float(duration), "index": int(idx)}
    finally:
        container.close()


def _decode_one_imageio(path, frame_index):
    reader = imageio.get_reader(path, "ffmpeg")
    try:
        meta = reader.get_meta_data() or {}
        fps = float(meta.get("fps") or 0.0)
        if not (fps > 0):
            fps = 30.0
        size = meta.get("size") or (0, 0)
        duration = float(meta.get("duration") or 0.0)
        n = meta.get("nframes")
        frame_count = 0
        if isinstance(n, (int, float)) and math.isfinite(n) and n > 0:
            frame_count = int(n)
        if frame_count <= 0 and duration > 0 and fps > 0:
            frame_count = int(round(duration * fps))

        idx = max(0, int(frame_index))
        if frame_count > 0:
            idx = min(idx, frame_count - 1)

        # imageio can over-report the frame count, so a get_data at the very end
        # may raise; step down to the nearest readable frame.
        fr = None
        for cand in (idx, idx - 1, max(0, idx - 2), 0):
            if cand < 0:
                continue
            try:
                fr = reader.get_data(cand)
                idx = cand
                break
            except Exception:
                continue
        if fr is None:
            raise RuntimeError(
                f"[Pixaroma] Load Video Frame — could not read frame "
                f"{frame_index} of {os.path.basename(path)}."
            )
        a = np.asarray(fr)
        if a.ndim == 2:  # grayscale -> RGB
            a = np.stack([a, a, a], axis=-1)
        elif a.shape[-1] == 1:
            a = np.repeat(a, 3, axis=-1)
        elif a.shape[-1] == 2:  # gray + alpha -> replicate gray
            a = np.repeat(a[..., :1], 3, axis=-1)
        a = np.ascontiguousarray(a[..., :3])
        h, w = a.shape[0], a.shape[1]
        return {"frame": a, "fps": float(fps), "frame_count": int(frame_count),
                "width": int(w), "height": int(h),
                "duration": float(duration), "index": int(idx)}
    finally:
        reader.close()


def _grab_frame_ffmpeg(path, fps, idx):
    """Grab ONE exact frame via an ffmpeg SUBPROCESS. This is process-isolated,
    so it CANNOT deadlock the ComfyUI server the way in-process libav frame
    decoding can (that hang was the whole reason this path exists — the same
    decode ran in milliseconds in a standalone process but froze for minutes
    inside the running ComfyUI process), and subprocess.run's timeout is a real
    safety net (a blocked in-process C decode call cannot be interrupted).

    Accurate + fast seek: `-ss t` BEFORE `-i` fast-seeks to the keyframe then
    decodes forward to t; t = idx / fps lands on exactly frame idx (verified
    frame-accurate against a sequential decode). Output is a self-describing PNG
    on the pipe (no width/height reshape guesswork). Returns HxWx3 uint8, or None
    if ffmpeg is unavailable or the grab fails (the caller then falls back to an
    in-process decode)."""
    if not (fps and fps > 0):
        return None
    ffmpeg = resolve_ffmpeg()
    if not ffmpeg:
        return None
    t = max(0.0, idx / float(fps))
    cmd = [
        ffmpeg, "-nostdin", "-loglevel", "error",
        "-ss", f"{t:.6f}", "-i", path,
        "-frames:v", "1", "-an",
        # rgb24 is load-bearing, not tidiness. Without it a 16-bit GRAYSCALE
        # source (gray16le, or a gray10/12le encode - scientific, astro and
        # medical captures look like this) makes ffmpeg emit a 16-bit grey PNG,
        # which Pillow opens as mode `I;16`, and .convert("RGB") on that mode
        # CLAMPS every sample above 255 instead of scaling it down. Measured:
        # 2 unique values and mean 225 (near-white) against 151 values and mean
        # 125 for the identical 8-bit source. ffmpeg exits 0 and Pillow raises
        # nothing, so the caller's fallback never engages and the user is handed
        # a white picture with no error anywhere. Fixing it in the PIL call
        # instead would have to cover Pillow's `I`, `I;16`, `I;16B` and `I;16L`
        # spellings, which differ between Pillow versions. Verified: ordinary
        # 8-bit output is BYTE-IDENTICAL with and without the flag.
        "-pix_fmt", "rgb24",
        "-f", "image2pipe", "-c:v", "png", "-",
    ]
    try:
        proc = subprocess.run(
            cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120,
            **hidden_window(),
        )
    except Exception:
        return None
    if proc.returncode != 0 or not proc.stdout:
        return None
    try:
        from PIL import Image
        img = Image.open(io.BytesIO(proc.stdout)).convert("RGB")
        return np.ascontiguousarray(np.asarray(img)[..., :3])
    except Exception:
        return None


def decode_one(path, frame_index=0) -> dict:
    """Decode ONE frame at a 0-based index. Returns {frame: HxWx3 uint8, fps,
    frame_count, width, height, duration, index}. Raises a clear error when no
    backend is available or the frame can't be read.

    Primary path is an ffmpeg subprocess (`_grab_frame_ffmpeg`) so a run inside
    the ComfyUI server can never deadlock. Only when ffmpeg is genuinely missing
    does it fall back to an in-process (single-threaded) libav decode."""
    _need_backend()
    frame_index = max(0, int(frame_index))
    # Header-only metadata read — proven safe in-process (the /meta route runs
    # this inside ComfyUI and returns fine). Only frame DECODING was the hazard.
    meta = probe_meta(path)
    fps = float(meta.get("fps") or 0.0) or 30.0
    fc = int(meta.get("frame_count") or 0)
    idx = frame_index
    if fc > 0:
        idx = min(idx, fc - 1)

    arr = _grab_frame_ffmpeg(path, fps, idx)
    if arr is not None:
        return {
            "frame": arr, "fps": float(fps), "frame_count": fc,
            "width": int(arr.shape[1]), "height": int(arr.shape[0]),
            "duration": float(meta.get("duration") or 0.0), "index": int(idx),
        }

    # ffmpeg unavailable / failed -> in-process fallback (rare).
    if _AV_OK:
        try:
            return _decode_one_av(path, idx)
        except Exception as e:
            if _IMAGEIO_OK:
                print(f"[Pixaroma] Load Video Frame — PyAV could not read this "
                      f"file ({e}); falling back to imageio.")
                return _decode_one_imageio(path, idx)
            raise
    return _decode_one_imageio(path, idx)


def trim_audio(audio, start_s, duration_s):
    """Cut a ComfyUI AUDIO dict to [start_s, start_s + duration_s) seconds, so the
    soundtrack covers exactly the frames Load Video returned (Discord 2026-10-07:
    with Skip first frames the sound still started at 0 and ran ahead of the
    picture; Max frames did not shorten it either). The frames are source frames
    [skip_first, skip_first + frame_count) at the OUTPUT fps (_collect counts after
    the force_fps resample), so the caller passes skip_first / fps and
    frame_count / fps. None in = None out; a start past the end of the sound =
    None (those frames have no sound), never an empty waveform. Pure: a slice of
    the tensor, no subprocess."""
    if not audio or "waveform" not in audio:
        return audio
    wf = audio["waveform"]
    sr = int(audio.get("sample_rate") or 0)
    if sr <= 0 or wf is None or wf.shape[-1] <= 0:
        return audio
    n = wf.shape[-1]
    a = max(0, int(round(float(start_s) * sr)))
    b = n if not duration_s or duration_s <= 0 else min(n, a + int(round(float(duration_s) * sr)))
    if a >= n or b <= a:
        return None
    if a == 0 and b == n:
        return audio
    return {**audio, "waveform": wf[..., a:b].contiguous()}


def extract_audio(path):
    """Pull the soundtrack as a ComfyUI AUDIO dict via an ffmpeg subprocess.
    Returns None when the file has no audio, ffmpeg is missing, or extraction
    fails (the node then outputs no audio rather than crashing)."""
    ffmpeg = resolve_ffmpeg()
    if not ffmpeg:
        return None

    temp_dir = None
    if folder_paths is not None:
        try:
            temp_dir = folder_paths.get_temp_directory()
        except Exception:
            temp_dir = None
    if not temp_dir:
        temp_dir = tempfile.gettempdir() or os.path.dirname(path) or "."
    try:
        os.makedirs(temp_dir, exist_ok=True)
    except OSError:
        pass

    wav_path = os.path.join(temp_dir, f"pixaroma_load_video_{uuid.uuid4().hex}.wav")
    cmd = [
        ffmpeg, "-y", "-loglevel", "error",
        "-i", path, "-vn",
        "-acodec", "pcm_s16le",
        wav_path,
    ]
    try:
        try:
            proc = subprocess.run(
                cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
                timeout=180, **hidden_window(),
            )
        except subprocess.TimeoutExpired:
            print("[Pixaroma] Load Video — audio extraction timed out; "
                  "continuing without audio.")
            return None
        if (proc.returncode != 0 or not os.path.exists(wav_path)
                or os.path.getsize(wav_path) < 64):
            return None
        with wave.open(wav_path, "rb") as wf:
            n_ch = wf.getnchannels()
            sr = wf.getframerate()
            n = wf.getnframes()
            raw = wf.readframes(n)
        if n_ch <= 0 or sr <= 0 or not raw:
            return None
        data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        # Guard a truncated WAV whose length isn't a clean multiple of channels.
        usable = (data.shape[0] // n_ch) * n_ch
        if usable == 0:
            return None
        data = data[:usable].reshape(-1, n_ch).T  # (channels, samples)
        waveform = torch.from_numpy(np.ascontiguousarray(data)).unsqueeze(0)  # (1, C, S)
        return {"waveform": waveform, "sample_rate": int(sr)}
    except Exception as e:
        print(f"[Pixaroma] Load Video — audio extraction failed: {e}")
        return None
    finally:
        if os.path.exists(wav_path):
            try:
                os.remove(wav_path)
            except OSError:
                pass
