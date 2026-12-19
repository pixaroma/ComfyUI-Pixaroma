"""Remove Background Pixaroma - one-node background removal with a built-in
model dropdown.

All the heavy lifting (BiRefNet loader, LRU cache, filename->resolution
rule, sentinel + install message) lives in nodes/_bg_removal_helpers.py
so the /pixaroma/remove_bg route used by Image Composer + Paint can reuse
the exact same code path.
"""

import os

import torch
import folder_paths

from ._bg_removal_helpers import (
    SENTINEL_NO_MODELS,
    SENTINEL_NEED_COMFY_UPDATE,
    _install_message,
    _roots_block,
    _get_cached_model,
    _list_models,
    _resolution_for_filename,
)


class PixaromaRemoveBackground:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "image": ("IMAGE", {"tooltip": "The image to remove the background from."}),
                "model": (_list_models(), {"tooltip": "Which BiRefNet model to use. Filenames containing 'matt' or 'hr' run at 2048px (better for hair / fine edges); all others run at 1024px. BiRefNet v2 files (birefnet_v2_*.safetensors) need ComfyUI 0.48 or newer. Models are read from ComfyUI/models/background_removal/ and from any background_removal folder added by extra_model_paths.yaml."}),
            }
        }

    RETURN_TYPES = ("IMAGE", "MASK", "MASK")
    RETURN_NAMES = ("image", "mask", "inverted_mask")
    OUTPUT_TOOLTIPS = (
        "The cutout image (RGBA) with the background made transparent.",
        "Mask where the kept foreground is white.",
        "Mask where the removed background is white (the foreground mask, inverted).",
    )
    FUNCTION = "execute"
    CATEGORY = "👑 Pixaroma/🖼️ Image"
    DESCRIPTION = (
        "Remove an image background with a BiRefNet model and return the "
        "cutout (RGBA), the foreground mask, and the inverted mask in one "
        "node.\n\n"
        "Models load from ComfyUI/models/background_removal/, and from any "
        "background_removal folder configured in extra_model_paths.yaml, so a "
        "shared-models install can keep them on another drive. Filename "
        "controls preprocessing resolution: 'matt' or 'hr' in the name "
        "(case-insensitive) preprocesses at 2048; all others at 1024. "
        "Recommended names: birefnet.safetensors (standard), "
        "birefnet-hr.safetensors (HR), birefnet-matting.safetensors "
        "(HR matting for hair / fur), birefnet_v2_dis5k_bf16.safetensors "
        "(BiRefNet v2, fine detail, needs ComfyUI 0.48 or newer)"
        ".\n\n"
        "Downloads:\n"
        "  https://huggingface.co/Comfy-Org/BiRefNet/tree/main/background_removal\n"
        "  https://huggingface.co/ZhengPeng7/BiRefNet_HR\n"
        "  https://huggingface.co/ZhengPeng7/BiRefNet_HR-matting\n"
        "  https://huggingface.co/Comfy-Org/BiRefNet-v2/tree/main/background_removal"
    )

    def execute(self, image, model):
        if model == SENTINEL_NEED_COMFY_UPDATE:
            raise ValueError(
                "Remove Background Pixaroma: your ComfyUI is missing the "
                "comfy.bg_removal_model core module. Update ComfyUI via "
                "Manager or 'git pull' inside the ComfyUI folder, then "
                "restart. All other Pixaroma nodes work normally even on "
                "this older ComfyUI - only BiRefNet background removal "
                "needs the newer core."
            )
        if model == SENTINEL_NO_MODELS:
            raise ValueError(_install_message())

        ckpt_path = folder_paths.get_full_path("background_removal", model)
        if not ckpt_path or not os.path.isfile(ckpt_path):
            raise ValueError(
                f"Remove Background Pixaroma: model file {model!r} not found.\n"
                "Searched these folders (this includes any added by "
                "extra_model_paths.yaml):\n"
                + _roots_block() + "\n"
                "The dropdown may also be stale - reload the page to refresh it."
            )

        image_size = _resolution_for_filename(model)
        bg_model = _get_cached_model(ckpt_path, image_size)

        mask = bg_model.encode_image(image)
        if mask.ndim == 4 and mask.shape[1] == 1:
            mask = mask.squeeze(1)
        elif mask.ndim == 4 and mask.shape[-1] == 1:
            mask = mask.squeeze(-1)

        mask = mask.to(device=image.device, dtype=image.dtype)

        image_rgba = torch.cat([image[..., :3], mask.unsqueeze(-1)], dim=-1)

        inverted = 1.0 - mask
        return (image_rgba, mask, inverted)


NODE_CLASS_MAPPINGS = {
    "PixaromaRemoveBackground": PixaromaRemoveBackground,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "PixaromaRemoveBackground": "Remove Background Pixaroma",
}
