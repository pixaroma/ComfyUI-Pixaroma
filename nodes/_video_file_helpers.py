"""The video FILE behind a core VIDEO wire, for the nodes that can read it directly.

Decoding a whole clip into a float32 batch is what core's get_components() does,
and it is expensive (first-last-frame.md #9, load-video.md #18). When the wire
carries an untouched file there is nothing to decode it for, but ONLY then: the
check here is what keeps a trimmed or cropped video from being read as the file
it was cut from.

SAVING A WHOLE FILE AS MP4 (file_source + file_save_args)
--------------------------------------------------------
Save Mp4's `video` input used to have one road: get_components() decodes the
whole clip into a float32 batch (a 2.5 minute 1080p phone clip peaks near
140 GB, load-video.md #18) and the encoder then makes every frame again. When
the wire carries an untouched file, neither step is needed. The idea came from a
Discord user's own version of the node (2026-11).

Two things can happen instead, both done by the bundled encoder reading the file:

* COPY: the picture is already what the node would save (H.264, 8-bit 4:2:0, in
  an mp4 / mov / mkv). The video stream goes into the new mp4 as it is: no
  quality lost, well under a second for a short clip.
* CONVERT: anything else (a phone's HEVC, VP9, AV1, 10-bit, a gif). It is
  encoded with the node's own settings, but straight from the file, so the
  memory used does not grow with the length of the clip.

WHY NOT ComfyUI'S OWN save_to(), which can also copy. Measured 2026-12-17 on 20
kinds of clip (D:\\Claude Tests\\_fast_video_2026_12_17\\measure_copy.py):
* it copies the source's own tags, so a phone clip's GPS location would travel
  into a file the user shares; this node has never carried those on;
* it keeps 10-bit, 4:4:4 and PCM sound, which browsers do not play;
* it lost 3 of 50 frames of an H.264 avi.
The copy here gave the same frames, rotation and sound start on every H.264 mp4,
mov and mkv clip.

A clip that is trimmed or cropped, comes from memory instead of a file, or is
made of frames (VideoFromComponents) is NOT a plain file: plain_file_path()
answers None and the node keeps its old road.

Nothing here raises for an odd file: file_source() answers None and the caller
falls back. The program itself is started by encode_frames()
(_video_encode_helpers), never here, so there is one place that does it.
"""
from __future__ import annotations

import os

from ._comfy_api_compat import api_attrs

try:
    import comfy.model_management as _mm
except Exception:
    _mm = None

# The two older routes to the same class (a backwards-compat module, then the
# private one), tried after the pinned API and `latest`.
_OLD_VIDEO_MODULES = ("comfy_api.input_impl", "comfy_api.latest._input_impl.video_types")


def video_from_file_classes():
    """Every VideoFromFile class this ComfyUI has, as a tuple: the PINNED
    comfy_api version first, then `latest` (documented as unstable,
    _comfy_api_compat.py), then the two older routes. ALL of them are accepted,
    because the video on the wire was made by whichever one core's Load Video
    uses. Today they are one and the same class. Empty = none found."""
    found = []
    for cls in api_attrs("InputImpl.VideoFromFile") + api_attrs("VideoFromFile", _OLD_VIDEO_MODULES):
        if isinstance(cls, type) and cls not in found:
            found.append(cls)
    return tuple(found)


def plain_file_path(video):
    """The video's own file on disk, but ONLY when reading it directly would
    give the same frames the wire is carrying. None otherwise, which sends the
    caller to get_components().

    Two things this must not get wrong:

    * get_stream_source() is only safe to call on a VideoFromFile. The default
      implementation on the VideoInput base class builds a BytesIO by ENCODING
      the whole video, so calling it hopefully on an unknown subclass would
      quietly re-encode the clip just to ask it a question.
    * A trimmed video (core's Video Slice) is still backed by the untrimmed
      file, so the file's first and last frames are NOT the ones on the wire.
      Fall through and let get_components() apply the trim. The same goes for a
      CROPPED one (core's Crop Video): until 2026-12-17 only the trim was
      checked, and First Last Frame gave the whole picture back.
    """
    classes = video_from_file_classes()
    if not classes or not isinstance(video, classes):
        return None

    # The stored values first. Core could trim (0.14) and crop (0.35) a video
    # long before it could be ASKED about it (get_active_trim_window 0.23,
    # get_active_crop_rect 0.47), so on those versions a missing method does not
    # mean an untouched video. Renamed in core = None here, and the two methods
    # below still decide.
    if any(getattr(video, "_VideoFromFile__" + name, None)
           for name in ("start_time", "duration", "crop")):
        return None

    # Discriminate on PRESENCE, never on exception type. An earlier version of
    # this guard used `except AttributeError: pass` to mean "older build with no
    # trim concept", which left exactly the hole the guard exists to close:
    # get_active_trim_window() is only a pure accessor for a NON-NEGATIVE
    # start_time - for a negative one (core's Trim Video accepts down to -1e5)
    # it calls _get_raw_duration(), which opens the file with PyAV and reaches
    # for things like video_stream.codec.capabilities. An AttributeError from
    # in there is indistinguishable from a missing method, so a PyAV version
    # skew would have been read as "untrimmed" and the untrimmed file read -
    # silently wrong frames. Measured by mutation: of AttributeError /
    # ValueError / RuntimeError raised inside, only AttributeError reached the
    # file; the other two already failed safe.
    getter = getattr(video, "get_active_trim_window", None)
    if getter is not None:
        try:
            start, duration = getter()
        except Exception:
            # Cannot prove it is untrimmed, so do not read the file.
            return None
        if start or duration:
            return None

    getter = getattr(video, "get_active_crop_rect", None)
    if getter is not None:
        try:
            if getter() is not None:
                return None
        except Exception:
            return None

    try:
        source = video.get_stream_source()
    except Exception:
        return None
    if isinstance(source, str) and os.path.isfile(source):
        return source
    return None     # a BytesIO-backed video has no file to read


# The kinds of file that were compared, old road against new. Everything else
# keeps the frames road: a playlist (hls, concat, dash) opens OTHER files or
# addresses, and an avi stores no display times, so its picture came out 80 ms
# behind its sound.
_COPY_FROM = {"mov", "mp4", "matroska", "webm"}
_READ_FROM = _COPY_FROM | {"mpegts", "gif"}

# What the node itself writes: plays in every browser and on every phone.
_PLAIN_H264 = {"yuv420p", "yuvj420p"}
# Lossless H.264 is yuv420p too, but its own profile ("High 4:4:4 Predictive"),
# which few players know. An unknown profile is converted.
_PLAIN_PROFILES = {"Baseline", "Constrained Baseline", "Main", "High"}


def _codec_name(stream):
    ctx = stream.codec_context
    codec = getattr(ctx, "codec", None)
    return str(getattr(codec, "canonical_name", "") or getattr(ctx, "name", "") or "")


def _copies_whole(container, stream):
    """Can this video stream go into a new mp4 exactly as it is?

    Three things say no, and all are only seen on the packets:
    * new codec settings in the middle (a file joined without converting): the
      copy keeps the FIRST settings only, so the rest cannot be decoded - and
      ffmpeg reports success.
    * hidden packets: a clip that was cut without converting still carries the
      removed part, marked as not shown. Converting leaves it out, a copy would
      hand it on.
    * a start that cannot be decoded: a clip cut in the middle of a group of
      pictures begins with frames that need the removed part (they show BEFORE
      its first packet). A copy would start with a moment of nothing.
    """
    first = None
    for number, packet in enumerate(container.demux(stream), 1):
        if packet.size == 0:
            continue
        if packet.is_discard or (number == 1 and not packet.is_keyframe):
            return False
        if number == 1:
            first = packet.pts
        elif first is not None and packet.pts is not None and packet.pts < first:
            return False
        has = getattr(packet, "has_sidedata", None)
        if has is not None and has("new_extradata"):
            return False
        if number % 500 == 0 and _mm is not None:
            _mm.throw_exception_if_processing_interrupted()
    return True


def file_source(path):
    """What is needed to save `path` directly, or None when it cannot be.

    {"path", "format" (so the encoder reads it as the same kind of file),
     "width", "height" (as SHOWN, so after a phone's rotation tag),
     "fps", "copy" (the video stream can go in as it is),
     "audio" (the sound track's number, or None), "audio_codec"}

    Reads the header and ONE frame: the pixel format and the rotation are only
    certain on a decoded frame. A video that could be copied is then read once
    more, without decoding, see _copies_whole. Single-threaded like Load Video, because stopping
    a threaded decoder early can freeze the whole server (load-video.md #19).
    """
    try:
        import av

        with av.open(path) as container:
            kinds = set(str(container.format.name or "").split(","))
            if not (kinds & _READ_FROM) or not container.streams.video:
                return None
            video = container.streams.video[0]
            if video.codec_context is None:
                return None
            video.thread_type = "NONE"
            frame = next(iter(container.decode(video)), None)
            if frame is None:
                return None
            w, h = int(frame.width), int(frame.height)
            if int(round((getattr(frame, "rotation", 0) or 0) // 90)) % 2:
                w, h = h, w
            pix = str(frame.format.name)
            # The LAST track that can be decoded = the one ComfyUI's own loader
            # picks, so a file with several sounds keeps giving the same one.
            # (An iPhone's spatial track has no decoder, hence the check.)
            tracks = list(container.streams.audio)
            number = next((i for i in reversed(range(len(tracks)))
                           if tracks[i].codec_context is not None), None)
            copy = (bool(kinds & _COPY_FROM) and _codec_name(video) == "h264"
                    and pix in _PLAIN_H264
                    and str(video.codec_context.profile) in _PLAIN_PROFILES)
            if copy:
                with av.open(path) as again:
                    copy = _copies_whole(again, again.streams.video[0])
            return {
                "path": os.path.abspath(path),
                "format": str(container.format.name).split(",")[0],
                "width": w,
                "height": h,
                "fps": float(video.average_rate or 0),
                "copy": copy,
                "audio": number,
                "audio_codec": "" if number is None else _codec_name(tracks[number]),
            }
    except Exception as e:
        if _mm is not None and isinstance(e, _mm.InterruptProcessingException):
            raise       # an Exception on older ComfyUI: a Cancel must stay a Cancel
        print(f"[Pixaroma] Save Mp4 - reading the video frame by frame ({type(e).__name__}: {e})")
        return None


def file_save_args(source, *, wired_audio, wav_index, fade_args, trim_to_audio,
                   encode_args):
    """The stream part of the command for `source`, which is input 0.

    wired_audio  something is wired into the node's `audio` input: it replaces
                 the file's own sound, also when it turned out to be unusable
                 (then the mp4 has no sound, the same as the frames road)
    wav_index    the input number of that sound once written to a wav, or None
    fade_args    audio_fade_args(...): a fade has to encode the sound again
    encode_args  how the node encodes a picture (colours, encoder, quality)

    Returns (args, copied, has_audio).
    """
    if wired_audio:
        sound = None if wav_index is None else f"{wav_index}:a:0"
    else:
        sound = None if source["audio"] is None else f"0:a:{source['audio']}"
    # Ending exactly with the sound needs a picture that can end on any frame: a
    # copied stream can only be cut where its own compression allows.
    trim = bool(trim_to_audio) and sound is not None
    copied = source["copy"] and not trim

    args = ["-map", "0:v:0"]
    if sound is not None:
        args += ["-map", sound]
    # Chapters and data tracks (a phone's motion data) stay out, as before.
    args += ["-map_chapters", "-1"]
    if copied:
        args += ["-c:v", "copy"]
    else:
        # ROUNDED colour maths: ffmpeg's quick default rounds down, which is fine
        # from rgb frames but from a video's own yuv made every picture about one
        # level darker.
        args += [a.replace("scale=", "scale=flags=bicubic+accurate_rnd:", 1)
                 if a.startswith("scale=") else a for a in encode_args]
    if sound is not None:
        if not wired_audio and not fade_args and source["audio_codec"] == "aac":
            args += ["-c:a", "copy"]
        else:
            args += ["-c:a", "aac", "-b:a", "192k"] + list(fade_args)
        if trim:
            args += ["-shortest"]
    return args, copied, sound is not None
