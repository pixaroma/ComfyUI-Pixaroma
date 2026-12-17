"""The video FILE behind a core VIDEO wire, for the nodes that can read it directly.

Decoding a whole clip into a float32 batch is what core's get_components() does,
and it is expensive (first-last-frame.md #9, load-video.md #18). When the wire
carries an untouched file there is nothing to decode it for, but ONLY then: the
check here is what keeps a trimmed or cropped video from being read as the file
it was cut from.
"""
from __future__ import annotations

import os

from ._comfy_api_compat import api_attrs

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
