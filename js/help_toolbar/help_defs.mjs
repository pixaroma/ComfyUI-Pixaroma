// ╔═══════════════════════════════════════════════════════════════╗
// ║  Pixaroma - Help content for the selection-toolbar Help button ║
// ╚═══════════════════════════════════════════════════════════════╝
//
// One place to edit the in-app help for most Pixaroma nodes. Each entry maps a
// node's comfyClass -> a help-definition object (see js/shared/help.mjs for the
// schema). The selection-toolbar Help button (js/help_toolbar/index.js) shows
// the matching help whenever one of these nodes is selected.
//
// A few nodes register their OWN help from their node file because the help def
// lives next to that node's code: Image Compare (js/compare/index.js), Text
// (js/text/index.js), XY Plot (js/xy_plot/ui.mjs), Find and Replace
// (js/find_replace/render.mjs). Everything else lives here.
//
// To edit a node's help: find its entry below and change the text. To add help
// for a NEW node: add an entry keyed by its exact comfyClass.

import { registerNodeHelp } from "../shared/index.mjs";

const HELP = {
  "PixaromaLoadImageMini": {
    title: "Load Image Mini Pixaroma",
    tagline: "A compact Load Image: upload, pick, preview, and just two outputs. All the resize controls tuck into the gear.",
    sections: [
      {
        heading: "What it does",
        body: "This is the small version of Load Image Pixaroma. It loads a picture from ComfyUI's input folder and gives you a clean, minimal node - a toolbar, the file picker, and a preview - with only two outputs so it does not clutter the canvas.\n\nEverything the full Load Image can do is still here. The upload, paste and drag-drop all work, and Open in MaskEditor and Copy/Paste (Clipspace) behave exactly as they do on the full node.",
      },
      {
        heading: "The toolbar",
        defs: [
          ["Upload", "Choose an image file from your computer."],
          ["Paste", "Paste an image from the clipboard (or press Ctrl+V while the node is selected)."],
          ["Gear", "Open the settings panel: the resize modes, snap, resample, upscaling, your picture folders, and this node's accent colour."],
        ],
      },
      {
        heading: "Picking a file",
        body: "Use the arrows to flip through the images in your input folder one at a time (PageUp / PageDown also work), or click the filename to open the picker and choose from thumbnails. You can also drag an image straight onto the node.",
      },
      {
        heading: "Your own picture folders",
        body: "Pictures do not have to be in ComfyUI's input folder. Click `+ Folder` in the picker (or `Add folder…` in the gear) and pick a folder in the window that opens. It then shows up on the left of the picker, under `Folders`.\n\nClick a picture to use it. It is copied into ComfyUI's input folder, so everything else works as usual, and at each Run it is refreshed from the original, so changes you make in another program are used. While the picture comes from a folder, the arrows step through that folder. The folder list is shared with Load Image Pixaroma.",
      },
      {
        heading: "Resize lives in the gear",
        body: "To keep the face small, all the resizing lives in the gear settings panel: Max megapixels, Longest side, Scale by, Fit inside, Crop to fill, and Match ratio, plus snap and the resample filter. It is the same resize engine as the full Load Image. Padding is not here on purpose - use Outpaint Pixaroma for that.\n\nThe two small cards on the face show the input size and the resulting output size so you can see the resize at a glance.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The loaded picture, after any resize you set in the gear."],
          ["image_info", "A small bundle carrying the mask, width, height and filename. Wire it into Image Info Pixaroma only when you need those extras - that is what keeps this loader small."],
        ],
      },
      {
        heading: "In App mode",
        body: "Add this loader to an app in ComfyUI's App mode and it is named after the node's title, so give it a title like `Face photo`. With Nodes 2.0 on, the app shows the whole face: the size cards, Upload, the file picker with its arrows, and the preview. In the classic node look, App mode shows it empty.",
      },
    ],
    footer: "Need the mask, width, height or filename? Add an Image Info Pixaroma node and wire image_info into it.",
  },

  "PixaromaImageInfo": {
    title: "Image Info Pixaroma",
    tagline: "Unpacks the image_info bundle from Load Image Mini into the mask, size and filename you need.",
    sections: [
      {
        heading: "What it does",
        body: "Load Image Mini keeps its face small by sending everything except the image through a single image_info output. This node opens that bundle back up. Wire it in only when you actually need the extras, so the loader itself stays compact.\n\nThe width, height and filename also show on this node's own face (in the Classic renderer), so a quick glance often saves you from pulling any wires at all.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The picture (the same one the loader's image output carries)."],
          ["mask", "The mask from the image's transparency, ready for inpainting. Blank if the image has no alpha."],
          ["width", "The image width in pixels, after any resize."],
          ["height", "The image height in pixels."],
          ["filename", "The image's file name."],
        ],
      },
    ],
    footer: "Connect the image_info output of a Load Image Mini Pixaroma node into this node's image_info input.",
  },

  "PixaromaOutpaint": {
    title: "Outpaint Pixaroma",
    tagline: "Add a solid-colour border around your image so an outpainting model can paint new scenery into it.",
    sections: [
      {
        heading: "What it does",
        body: "Outpainting means extending a picture beyond its edges. This node makes the room for that: it pads your image with a plain fill colour, and an outpainting model then replaces that fill by continuing the scene into it.\n\nThe fill is neutral grey by default. Grey is used because a strongly coloured fill can tint the whole result - a model trained to replace green tends to leave a green cast everywhere. You can change the fill by clicking the colour swatch, but grey is the safe choice.",
      },
      {
        heading: "The two modes",
        defs: [
          ["To ratio", "Grow the image to a target shape, like 16:9 or 3:2. The node works out how much fill to add. Pick which ratios appear in the settings (the gear), or type your own, like `7:3` or `2.39:1`, and press Add. Up to six ratio buttons show on the node."],
          ["By side", "Add an exact number of pixels to a chosen edge. Drag a fill edge in the preview to set it by hand; this also switches you to By side automatically. Or type the numbers straight into the `L` `T` `R` `B` boxes."],
        ],
      },
      {
        heading: "Setting the four edges by hand",
        body: "By side mode shows a box per edge: `L` left, `T` top, `R` right, `B` bottom, each in pixels of fill to add.",
        bullets: [
          "Type a number and press Enter, or click away, to apply it. The preview and the size cards update as you go.",
          "Sums work too, so `512*2` or `1024+128` are fine.",
          "Arrow keys nudge by 1, and Shift with an arrow nudges by 10.",
          "Dragging an edge in the preview fills the matching box in live, so the two ways always agree.",
          "The `↺` button at the end of the row puts all four edges back to 0 in one click. It is also on the node's right-click menu.",
        ],
      },
      {
        heading: "Add space: which side gets the fill",
        body: "In To ratio mode, only one direction ever grows. The Add space row picks the side the new fill goes on:",
        bullets: [
          "`Left` / `Right` (or `Top` / `Bottom`) put all the new fill on that one side, so the original image sits against the opposite edge.",
          "`Both` splits the new space evenly across both sides, keeping the image centered.",
          "If the ratio already matches your image, nothing grows and the row is greyed out.",
        ],
      },
      {
        heading: "Limit and the size cards",
        body: "The limit chips optionally shrink the padded result to a megapixel target so it stays a sane size to generate. `Off` means no scaling at all - the output is exactly the padded size.\n\nThe INPUT and OUTPUT cards show the real sizes, and the OUTPUT card turns orange when the size changes. The badge on the preview always shows the true final numbers.",
      },
      {
        heading: "Preview: picture vs badge",
        body: "The preview draws the composition - your image with the fill bands around it, at the same proportions the output will have. After a megapixel limit the real output is smaller than the picture looks, so trust the badge for the true size. The picture shows the shape; the badge shows the numbers.\n\nBehind a Load Image the preview is live right away. Behind a generated image (a VAE Decode), it appears after one Run.",
      },
      {
        heading: "Keeping the original at full quality",
        body: "When you scale a large image down with the limit so the model can handle it, the whole picture goes through the model and the original half comes back a little softer and smaller. If you want the original part back at full quality, wire the `outpaint_info` output into an Outpaint Stitch Pixaroma node along with the finished image. It puts your original back exactly and keeps only the new area the model made. This is optional - if you do not wire it, nothing changes.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "Your image with the fill border added (and scaled to the limit, if one is set)."],
          ["width", "The final width in pixels - the badge number."],
          ["height", "The final height in pixels."],
          ["outpaint_info", "Optional. Carries your original image and where it sits, for Outpaint Stitch Pixaroma. Leave it unused if you do not need the original restored."],
        ],
      },
    ],
    footer: "This node only adds the fill area. The actual outpainting is done by your model or LoRA, which usually needs its own trigger words in the prompt to know it should fill the solid area - set those up with your prompt and loader nodes as that model requires.",
  },

  "PixaromaOutpaintStitch": {
    title: "Outpaint Stitch Pixaroma",
    tagline: "Put your pristine original back onto an outpaint result, keeping only the newly generated area.",
    sections: [
      {
        heading: "What it does",
        body: "When you outpaint a large image, you usually have to scale it down first so the model can handle it. That sends the whole picture - including the part you wanted to keep - through the model, which softens it. This node fixes that: it scales the finished result back up to full size and drops your original image back over its own area, pixel-for-pixel. Only the new area the model painted is kept from the generated image.",
      },
      {
        heading: "How to wire it",
        bullets: [
          "Wire the `outpaint_info` output of Outpaint Pixaroma into `outpaint_info` here.",
          "Wire the finished image (after VAE Decode) into `image`.",
          "That is it - the node knows where the original goes from the info.",
        ],
      },
      {
        heading: "Feather",
        body: "`feather` softens the join between your original and the new area, fading the original edge into the generated part over that many pixels. A little usually looks best, because the new area was blended to a re-encoded copy of your original, not the exact one, so there can be a faint step at the seam. Set it to 0 for a hard edge. Only the edges next to the new area are softened - the real picture edges stay sharp.",
      },
      {
        heading: "Color match",
        body: "On a plain background (a flat wall, sky, floor, or studio backdrop) you can sometimes see a tone step where the new area meets your original, because the model matched a slightly shifted copy of your image. `color match` fixes it by continuing your original's colour along the seam out into the new area, so the join disappears. It follows the background per region, so it evens out a scene with a light wall over a darker floor, not just a single flat colour. It only shifts overall tone, never texture or detail, so it cannot add artefacts.\n\nStarts at 100, which is a full match and usually the sweet spot. Turn it down toward 0 to leave the model's colours as they are (handy if the new area has genuinely different content you do not want shifted). You can push above 100 for the rare case a faint step still shows, but that starts to over-match.",
      },
      {
        heading: "About the seam",
        body: "This will not always be as invisible as Image Uncrop, and that is expected. The whole picture went through the model, so the generated area is a slightly shifted version of your original. Color match evens out the tone (per region) and feather blends the edge, and for extending scenery (sky, ground, walls, water) the join is usually not noticeable. If a background is very smooth and a step still shows, raise feather and nudge color match up.",
      },
      {
        heading: "Sliders and the dots",
        body: "Feather and Color Match are sliders: drag across one to set it, or double-click to type an exact number (hold Shift while dragging for fine control). Each has a small dot on the left of its row, so you can wire a number node straight into it. When you do, that slider greys out and locks - the connected number is in charge, and the dimmed value shown is just the slider's own fallback. Unplug the wire to use the slider again. Right-click the node and choose Slider colour to recolour the sliders, and you can save that colour as the default for every new Outpaint Stitch node.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The full-size image: the model's new area with your pristine original pasted back over its region."],
          ["mask", "White marks the new area, black the untouched original. Feed it into a refine or inpaint pass if you want to sharpen just the new part."],
        ],
      },
    ],
    footer: "Optional companion to Outpaint Pixaroma. Skip it and the plain Outpaint result works fine; add it when you scaled a big image down and want the original half back at full quality.",
  },

  "PixaromaSeed": {
    title: "Seed Pixaroma",
    tagline: "A seed source with one-click random and fixed control - wire it into any sampler's seed input.",
    sections: [
      {
        heading: "What it does",
        body: "Holds a seed number and sends it out as `seed`. Drag the output into the seed input of KSampler (or any node that takes a seed). One Seed node can feed several samplers at once so they all stay on the same seed.",
      },
      {
        heading: "Modes",
        defs: [
          ["Random", "Rolls a fresh seed every time you Run, and the big number updates to show the seed that actually made the latest image (so it changes each Run)."],
          ["Fixed", "Keeps the same seed every Run, so the result is repeatable."],
        ],
      },
      {
        heading: "Buttons",
        defs: [
          ["New fixed random", "Rolls a brand-new random seed and locks it (switches to Fixed). Use it when a random result is great and you want to keep that exact seed."],
          ["Use last seed", "Loads the seed from the previous run and locks it. Perfect for making variations off the image you just liked. It works within the current session only, so after you reload or reopen the workflow it stays greyed out until you Run once."],
          ["Copy", "Copies the current seed to your clipboard."],
          ["Up / down arrows", "The small ▲ / ▼ arrows next to the seed nudge it by one and lock it (Fixed). Hold an arrow to keep counting. Great for trying the seeds right next to one you like."],
        ],
      },
      {
        heading: "Size and settings",
        body: "Right-click the node for a few things: a one-click Compact size / Full size flip, a Seed settings panel, and a Seed history list. Compact shrinks the node to a single row (the seed with small up/down arrows, a Random/Fixed toggle, and an N button that rolls a new fixed random seed) so it takes less room; Full brings all the buttons back. To copy the seed in compact mode, hover over the number: a small popup shows the full seed with a copy button (handy since a long seed can get trimmed in the small field). Your choice of size is saved with the workflow.\n\nThe Seed settings panel also sets the size every NEW Seed node starts at (the same as ComfyUI Settings, under Pixaroma then Seed), so you can have them all come in compact if you like.",
      },
      {
        heading: "Random seed digits",
        body: "In the Seed settings panel you can cap how big a Random seed is, from 3 up to 16 digits. Lower it if you want short, easy-to-remember seeds or another tool expects a smaller number (3 digits gives seeds from 0 to 999; 8 digits gives 0 to 99999999). It only changes the Random roll; typing an exact seed always works, whatever the setting.",
      },
      {
        heading: "Seed history",
        body: "Open it from the H button (in Full size, top row next to New fixed random) or by right-clicking the node and choosing Seed history. It shows the last 10 seeds you have run. From the list you can Use a seed (it loads onto this node and locks to Fixed), Copy it, or Export the whole list as a text file. The history is shared across all your Seed nodes and is kept even after you reload, so a seed you liked earlier is still there.",
      },
      {
        heading: "Put the seed in your file names",
        body: "You can print the seed into a saved file name. In a Save Image, Save Mp4 Pixaroma, or Preview Image Pixaroma node's filename field, type `%Seed Pixaroma.seed%` where you want the number, for example `portrait_%Seed Pixaroma.seed%`. On save it becomes `portrait_2137`.\n\nAlways point at THIS node, not the sampler: `%Seed Pixaroma.seed%`, not `%KSampler.seed%` (once wired, the sampler no longer holds the number, this node does). If you rename this node on the canvas, use the new name in the token, or use `%PixaromaSeed.seed%`, which works whatever the node is called (a name with a dot in it, like `Seed (4. fixed)`, can never work as a token). The `+ Seed` button in Save Image and Save Video Pixaroma writes the right one for you. With more than one Seed node, rename them so each token points at the right one.",
      },
      {
        heading: "Tips",
        bullets: [
          "Type a number in the big field to set an exact seed (it switches to Fixed).",
          "In Fixed mode the same seed runs every time; in Random mode a new one rolls each Run.",
          "When you wire this into KSampler it takes over the seed, so KSampler's own seed control greys out. Use the Random and Fixed buttons here instead.",
          "The seed is picked in your browser. If you run a workflow through the API with no browser open, use Fixed with a set number (Random falls back to 0 there).",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["seed", "The chosen seed as a whole number."],
        ],
      },
    ],
    footer: "Found a seed you love in Random mode? Hit Use last seed to lock it (New fixed random would roll a different one), then tweak the rest of your workflow with confidence.",
  },

  "PixaromaLoopStart": {
    title: "Loop Start Pixaroma",
    tagline: "The opening bracket of a loop - repeat a section of your workflow a set number of times.",
    sections: [
      {
        heading: "What it does",
        body: "Put your nodes BETWEEN Loop Start and Loop End and that whole section runs again and again. Set `total` to the number of rounds. Use it to build a long video in chunks, grow a batch of images, or run the same step over and over.\n\nIt always comes as a pair with `Loop End` - wire Loop Start's `loop` output into Loop End's `loop` input so the two brackets know they belong together.",
      },
      {
        heading: "Carrying values between rounds",
        body: "The `value` slots are for things you want to hand from one round to the next - the frames built so far, a running total, the last image, and so on. Whatever a round produces, feed it back into the matching slot on `Loop End`, and `Loop Start` hands it to the next round. Leave the value slots empty if your loop does not need to carry anything.",
      },
      {
        heading: "Outputs",
        defs: [
          ["value1...value5", "The carried values for this round. Only use as many as you need."],
          ["loop", "Wire this into Loop End's loop input to pair the two brackets."],
          ["index", "Which round you are on, counting from 0 (0, 1, 2 ...). Handy for picking a different frame or value each round."],
        ],
      },
      {
        heading: "Tips",
        bullets: [
          "Pair it with `Combine Pixaroma` inside the loop to pile up each round's result (round 1 + round 2 + ...).",
          "`total` is how many rounds run. The loop body runs exactly that many times.",
          "If a value slot is empty it just carries nothing - that is fine.",
        ],
      },
    ],
    footer: "Loop Start and Loop End always work together: put your work between them, and feed Loop End's values back to carry them forward.",
  },

  "PixaromaLoopEnd": {
    title: "Loop End Pixaroma",
    tagline: "The closing bracket of a loop - sends each round back around, then outputs the final result.",
    sections: [
      {
        heading: "What it does",
        body: "Marks the end of the repeating section. Wire `loop` from `Loop Start`. Into the `value` slots, feed whatever you want carried to the next round (often a `Combine` node that gathers each round's frames). After the last round finishes, the value slots output the final carried values.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire `loop` from Loop Start's loop output.",
          "Put your generation nodes between Loop Start and Loop End.",
          "Feed the result you want to keep building into a `value` slot here - it loops back to Loop Start for the next round.",
          "Wire the matching output (value1, value2 ...) onward to use the final result after all rounds are done.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["value1...value5", "The final carried values after the last round. Match them to the value slots you fed in."],
        ],
      },
    ],
    footer: "Think of Loop Start and Loop End as brackets around the part you want to repeat. Everything between them runs each round.",
  },

  "PixaromaCombine": {
    title: "Combine Pixaroma",
    tagline: "Join two inputs into one batch - images, video frames, latents, numbers, or text.",
    sections: [
      {
        heading: "What it does",
        body: "Takes any two inputs and merges them into one. Images and video frames are stacked into a single bigger batch; latents are batched the same way; numbers and text are gathered into a list. If different-sized images come in, the second is resized to match the first.",
      },
      {
        heading: "What you can join",
        body: "Both inputs must be the SAME kind of thing:",
        bullets: [
          "image + image -> one bigger image batch (for example 3 frames stacked together)",
          "video frames + video frames -> a longer clip",
          "latent + latent -> a batched latent",
          "number + number -> a list, like 0 then 1 then 2",
          "text + text -> a list of words",
        ],
      },
      {
        heading: "Good to know",
        bullets: [
          "You can't mix kinds. An image plus text, or a latent plus a number, stops with a clear message - wire two of the same kind instead.",
          "An empty input is fine - Combine just passes the other side through. That is why it works as a loop accumulator from round 1.",
          "Different-sized images: the second one is resized to match the first (whatever you wire into `any1` sets the size).",
        ],
      },
      {
        heading: "Using it in a loop",
        body: "Combine shines as the 'pile-up' node inside a loop. Wire the running total into `any1` and the new round's result into `any2`, then carry the output back through `Loop End`. Each round adds onto the pile. On the very first round one side is empty - Combine just passes the other side through, so it works from round 1 with no special setup.",
      },
      {
        heading: "Outputs",
        defs: [
          ["batch", "The two inputs joined together. For images and frames this is one larger batch; for numbers and text it is a list."],
        ],
      },
    ],
    footer: "Empty input? Combine passes the other side through, so it is safe to use as an accumulator from the very first round.",
  },

  "Pixaroma3D": {
    title: "3D Builder Pixaroma",
    tagline: "A full 3D scene editor inside ComfyUI - build, light, and render scenes without leaving your workflow.",
    sections: [
      {
        heading: "What it does",
        body: "Opens a fullscreen 3D editor where you can place primitives (cubes, spheres, cylinders, torus, blob, terrain, rock, teapot, hollow vessels), composite assets (trees, houses, furniture, flowers), or import your own `.glb` / `.obj` models.\n\nThe editor includes orbit / pan / zoom camera controls, realistic lighting, and live preview. Keyboard shortcuts follow the Blender layout: `G` to grab, `S` to scale, `R` to rotate, `Shift+D` to duplicate, and `Numpad 1/3/7` for view presets. Full undo / redo is built in.",
      },
      {
        heading: "How to use",
        bullets: [
          "Click `Open 3D Builder` on the node to open the fullscreen editor.",
          "Add shapes from the toolbar or import a `.glb` / `.obj` file.",
          "Position, scale, and rotate objects using the handles or keyboard shortcuts.",
          "Adjust the background image, lighting, and canvas size in the settings panel.",
          "Click `Save` to write the render back to the node.",
          "Run the workflow to get the rendered image as output.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The rendered 3D scene as a flat RGB image."],
          ["width", "Width of the render in pixels."],
          ["height", "Height of the render in pixels."],
        ],
      },
    ],
    footer: "Wire `image` into a ControlNet preprocessor for instant depth maps, line art, or normal maps.",
  },

  "PixaromaPaint": {
    title: "Paint Pixaroma",
    tagline: "A layered painting editor inside ComfyUI - draw, retouch, and compose on stacked layers.",
    sections: [
      {
        heading: "What it does",
        body: "Opens a fullscreen painting canvas with multiple layers, Photoshop-style controls (drag to reorder, opacity, blend modes, merge, flatten), and a full brush engine. Tools include pencil, brush, eraser, smudge, fill, shape, and color picker. The smudge tool gives smooth color blending; brush hardness and opacity are fully adjustable.\n\nDrag an image file onto the closed node body to load it as a new top layer and open the editor automatically. The `AI Remove Background` button on image layers extracts subjects with one click. A `Transparent BG` checkbox in the toolbar lets you save a PNG with a transparent background directly to disk.\n\nTurn on `Canvas size from added image` (under `Add Image`) and every picture you add sets the canvas to that picture's size, up to 4096, so a photo you want to paint over fills the canvas exactly. Like changing W and H by hand, a smaller picture crops what does not fit and undo is cleared, so turn it off before adding a small picture to a finished painting. The switch is remembered for next time.",
      },
      {
        heading: "How to use",
        bullets: [
          "Drag an image onto the node body to pre-load a layer, or click `Open Paint Studio` to start from scratch.",
          "Use the layer panel on the right to add, reorder, merge, or delete layers.",
          "Pick a tool from the left toolbar and paint on the canvas.",
          "Click `Save` when done; run the workflow to output the result.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The final composited painting."],
          ["width", "Width of the canvas in pixels."],
          ["height", "Height of the canvas in pixels."],
        ],
      },
    ],
  },

  "PixaromaImageComposition": {
    title: "Image Composer Pixaroma",
    tagline: "A layer-based image compositor inside ComfyUI - arrange, blend, and grade multiple images on one canvas.",
    sections: [
      {
        heading: "What it does",
        body: "Opens a fullscreen compositor where you stack images as layers and control each one independently: move, scale, rotate, set opacity, choose a blend mode, apply Gaussian blur, or remove its background with AI.\n\nThe eraser tool masks any layer non-destructively, with a `Restore` mode to paint areas back in. An FX adjustment layer (like a Photoshop grade layer) applies color-grade effects (exposure, contrast, saturation, tone) plus 14 cinematic presets to everything below it. Text layers let you add styled, editable text directly on the canvas.\n\nDrag an image onto the closed node body to add it as a new layer. Wire upstream IMAGE inputs into placeholder slots for generative workflows.",
      },
      {
        heading: "How to use",
        bullets: [
          "Drag an image onto the node body to add a layer and open the editor, or click `Open Image Composer`.",
          "Add more layers via drag-drop, paste, the `+` button, or by wiring an upstream IMAGE into a placeholder slot.",
          "Select a layer in the panel to move / scale / rotate it with handles, or use the right sidebar to set opacity, blend mode, and blur.",
          "Add an FX layer to apply a color grade or cinematic preset above any layer group.",
          "Click `Save` when done; run the workflow to composite and output the result.",
        ],
      },
      {
        heading: "Using your own fonts",
        body: "Text layers can use your own fonts. Put your `.ttf` or `.otf` files in `ComfyUI/models/fonts`, then click the `↻` button at the top of the font list to pick them up without restarting. They appear under `Custom`. The full details are on the Add your own fonts page.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The fully composited image."],
          ["width", "Width of the canvas in pixels."],
          ["height", "Height of the canvas in pixels."],
        ],
      },
    ],
  },

  "PixaromaCrop": {
    title: "Image Crop Pixaroma",
    tagline: "Crop any image visually with a draggable handle - no typing pixel coordinates.",
    sections: [
      {
        heading: "What it does",
        body: "Shows a draggable crop rectangle over your image with corner and edge handles. The on-node panel exposes `Width`, `Height`, `X` and `Y` fields plus `Ratio` and `Alignment` dropdowns - math expressions like `1024+512` or `512*2` work in any number field. Click a dropdown to pick from the list. Picking a non-Free alignment places the crop rectangle for you and fills in X and Y.\n\nThree ways to load a source image: wire any upstream IMAGE into the input slot, drag and drop a file onto the node body, or paste from the clipboard with `Ctrl+V`. Drag-drop and paste auto-disconnect the upstream wire so your loaded image takes over.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire an upstream IMAGE, drag a file onto the node, or paste with `Ctrl+V`.",
          "To keep transparency, also wire a MASK into the `mask` input (for example Load Image's MASK output) - it gets cut with the exact same box.",
          "Adjust the crop rectangle using the panel fields or click `Open Crop Editor` for the fullscreen editor with handles.",
          "Choose a preset ratio (1:1, 16:9, 9:16, and more) or leave it on `Free`.",
          "Run the workflow to output the cropped result.",
          "To put an edited crop back later, wire the `crop_info` output into Image Uncrop Pixaroma.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The cropped image."],
          ["mask", "The cropped mask, cut with the same box as the image. Wire a MASK in (such as Load Image's MASK) to carry transparency through the crop; otherwise it is a fully-opaque mask sized to the crop."],
          ["crop_info", "Feed this into Image Uncrop Pixaroma to paste an edited version of the crop back onto the original image at the exact same spot."],
          ["width", "Width of the cropped area in pixels."],
          ["height", "Height of the cropped area in pixels."],
        ],
      },
    ],
  },

  "PixaromaUncrop": {
    title: "Image Uncrop Pixaroma",
    tagline: "Paste an edited crop back onto the original image at the exact spot it came from.",
    sections: [
      {
        heading: "What it does",
        body: "The other half of the crop, fix, then put it back workflow. After you crop a region with Image Crop Pixaroma and edit it (upscale, inpaint, face-fix, color work, anything), this node drops the edited piece back onto the full original image at the exact same place, leaving everything else untouched.\n\nIt knows where to paste from the `crop_info` wire, and it automatically resizes the edited crop to fit the original region (so upscaling the crop first is fine). Transparency travels through too: the `mask` output is the whole image's mask, not just the cropped rectangle.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire the `crop_info` output of Image Crop Pixaroma into this node's `crop_info`.",
          "Wire your edited crop into `image`.",
          "To keep transparency, wire Image Crop's `mask` straight across into `mask` (it lines up under image). The mask comes back out full-frame.",
          "Optionally raise `feather` for a soft, seamless edge where the crop meets the original.",
          "Run the workflow to get the recombined full image.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The original image with the edited crop pasted back in place."],
          ["mask", "The full-frame mask: the original mask with the crop region updated. Use it to keep transparency (e.g. into Join Image with Alpha)."],
          ["crop_info", "The same crop_info passed straight through, so you can forward it on without re-routing the wire from Image Crop."],
        ],
      },
    ],
  },

  "PixaromaInpaintCrop": {
    title: "Inpaint Crop Pixaroma",
    tagline: "The easy way to set up an inpaint - paint a mask, get a model-ready crop automatically.",
    sections: [
      {
        heading: "What it does",
        body: "Open the fullscreen editor and paint a mask over the part of the image you want to fix. The node finds the box around your mask, adds a context margin so the model can see the surroundings, and crops a clean, model-friendly piece (sized to a multiple of 8 and scaled toward your target, so even a small masked area gets enough resolution to look sharp).\n\nWire the cropped `image` and `mask` into your inpaint model (KSampler, Flux, edit models), then send `crop_info` into Inpaint Stitch Pixaroma to drop the result back in place. The orange box in the editor shows exactly what will be cropped as you paint. You also set how the seam blends here, with the `Softness` slider, and watch it preview live in a tint color you can switch (red, green, blue, yellow, orange) so it stays visible on any subject.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire an image in, or drag-drop / paste one onto the node body.",
          "Click `Open mask editor` and paint over the area to change. Use Brush / Erase (B / E), the size slider or `[` `]`, Clear and Invert. Scroll the wheel to zoom in for fine detail; hold Space and drag (or middle-drag) to pan.",
          "In the editor, drag `Softness` to set how soft the seam blends - the preview shows it live. Softness, blend mode, mask grow, crop size and context are on the node AND mirrored in the editor, so set them wherever is handier.",
          "Click `Save` to keep the mask on the node, then wire `image` and `mask` into your inpaint model. Saving is what stores your painting: if you close the editor with unsaved strokes it asks first, so you cannot lose them by accident.",
          "The picture on the node is always the image you paint on, before and after a Run. To see the crop itself, wire a Preview Image to `image`.",
          "Send `crop_info` to Inpaint Stitch Pixaroma.",
        ],
      },
      {
        heading: "Settings",
        defs: [
          ["softness", "How far the seam feathers when the crop is pasted back. Higher values grow the crop a little so the soft blend has room (you'll see the crop box expand). The editor previews it live; it travels to Inpaint Stitch automatically."],
          ["blend mode", "How the result is pasted back. Mask: only the area you painted is replaced, the rest of the crop keeps the original (the normal inpaint). Whole crop: the ENTIRE cropped box is replaced with the model's version - use when the model also relit or changed the surroundings, or for an img2img-style pass."],
          ["size mode", "Keep shape scales the long side to the target with no stretching (best quality). Force size outputs a square. Free keeps the natural size, up to 2048 on the long side, or up to the target when you set it higher (the target goes up to 16384)."],
          ["context px", "How much surrounding area to include around your mask."],
          ["mask grow / blur", "Expand the mask before cropping, and soften the mask the model sees."],
          ["invert mask", "Flip the mask so the inpaint hits the OPPOSITE area (swap subject and background). Works on a wired or painted mask - no separate Invert Mask node needed."],
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The cropped region, sized for the model."],
          ["mask", "The matching cropped mask. Wire it into SetLatentNoiseMask or your inpaint conditioning."],
          ["crop_info", "Carries the original and where the crop came from. Wire it into Inpaint Stitch Pixaroma."],
          ["width / height", "The crop size in pixels, handy for an empty latent or edit models."],
        ],
      },
    ],
    footer: "The `crop_info` wire is the same type Image Crop uses, so the two are interchangeable.",
  },

  "PixaromaInpaintStitch": {
    title: "Inpaint Stitch Pixaroma",
    tagline: "Paste your inpainted crop back onto the original, blended so the seam disappears.",
    sections: [
      {
        heading: "What it does",
        body: "The other half of the inpaint workflow. After Inpaint Crop Pixaroma cropped a region and you ran your model on it, this node resizes the result back and blends it into the original at the exact spot. By default only the painted area changes, so everything else stays pixel-perfect.\n\nThe seam softness and blend mode start from the Inpaint Crop Pixaroma node and ride the `crop_info` wire, but you can OVERRIDE them right here (`softness` -1 = use the crop's) along with `color match`. The big win: this node is AFTER the sampler, so changing any of them re-runs only this node - the sampler stays cached on a fixed seed - meaning you can fine-tune the blend instantly without re-generating the image. `color match` corrects a color or tone shift the model introduced by matching the unchanged surroundings around your mask (keep it Off when you deliberately changed colors). It also hands back the untouched `original` so you can compare before and after.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire the `crop_info` output of Inpaint Crop Pixaroma into `crop_info`.",
          "Wire your inpainted crop (after the model) into `image`. It is resized back automatically.",
          "Run the workflow to get the finished full image.",
          "To fine-tune the blend WITHOUT re-generating: change `softness`, `blend mode` or `color match` HERE and run again - only this node re-runs, the sampler is cached (fixed seed), so it's instant.",
          "Wire `image` and `original` into Image Compare Pixaroma for an instant before / after.",
        ],
      },
      {
        heading: "Settings",
        defs: [
          ["softness", "Seam feather, overriding the Crop node's. -1 = use the Crop node's value; 0-150 tunes the blend here, instantly (no re-sample). Bigger than the room the crop left may show a slightly harder edge - raise the Crop node's softness for more room."],
          ["blend mode", "from crop = use what the Crop node set. mask = replace only the painted area. whole crop = replace the entire cropped box. Changing it here re-runs only this node."],
          ["color match", "Correct a color/tone shift the model introduced, matching the unchanged surroundings around your mask. Off for deliberate color changes (it would pull them back). No live preview - set it and re-run."],
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The original image with the inpainted crop blended back in place."],
          ["original", "The full original uncropped image, for a before / after compare."],
        ],
      },
    ],
  },

  "PixaromaAudioStudio": {
    title: "AudioReact Pixaroma",
    tagline: "Turn a still image into an audio-reactive video - motion and effects that move with the beat.",
    sections: [
      {
        heading: "What it does",
        body: "Opens a fullscreen editor with a live WebGL preview that reacts to audio in real time as you drag sliders. Choose one of 15 motion modes (Pulse Zoom, Camera Shake, Glitch, Pinch, Wave, Tilt, Pixelate, RGB Split, and more) and layer up to 8 overlay effects (chroma shift, bloom, vignette, hue shift, cinematic grade, letterbox, scanlines, film grain).\n\nBoth the image and audio inputs are optional - you can wire upstream sources or load them inline inside the editor by drag-drop or file pick. No extra models are needed. It needs a browser with 3D graphics support, which almost every current browser has.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire an upstream IMAGE and AUDIO, or click `Open AudioReact` and load them inside the editor.",
          "Pick a motion mode and adjust its intensity and other settings in the sidebar.",
          "Add overlay effects from the effects panel.",
          "Use the transport bar to scrub and preview the animation in real time.",
          "Click `Save` to store the settings; run the workflow to render all frames.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["video_frames", "All rendered animation frames as a batch of images."],
          ["audio", "The audio track, passed through so it can be combined into a video later."],
          ["fps", "Frames per second of the render."],
        ],
      },
    ],
    footer: "Pair with `Save Mp4 Pixaroma` to mux the audio and frames into a single MP4 file.",
  },

  "PixaromaNote": {
    title: "Note Pixaroma",
    tagline: "A rich-text annotation that lives on your canvas - no wires, no outputs.",
    sections: [
      {
        heading: "What it does",
        body: "Lets you write styled, multi-paragraph notes directly on the canvas. Double-click (or use the pencil button) to open a fullscreen editor.\n\nSupported formatting: bold, italic, underline, strikethrough, headings, bulleted and numbered lists, code blocks with a copy button, tables, horizontal rules, and inline icons (CLIP, LORA, GGUF, model badges and 30+ more). You can also insert custom-colored buttons (Download, View Page, Read More, or plain links) and pre-styled YouTube and Discord buttons.",
      },
      {
        heading: "How to use",
        bullets: [
          "Drop the node anywhere on the canvas.",
          "Double-click the node body (or click the pencil icon) to open the editor.",
          "Write and format your content using the toolbar buttons.",
          "Click `Save` to close and persist your note.",
          "Right-click the node to change its background and title color via the standard Colors menu.",
        ],
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["Edit", "Opens the full note editor, where you can format text and add links, images, icons and code blocks."],
          ["Copy", "Appears on any code block in the note and copies just that code to your clipboard."],
        ],
      },
    ],
    footer: "This node never runs during a workflow - it is pure decoration and shows no timing badge.",
  },

  // PixaromaLabel is registered in js/label/index.js instead, next to the
  // editor it describes. It used to ALSO have an entry here, and a class
  // registered twice means the later module load silently wins while the
  // other def becomes dead writing nobody ever sees. The two sections that
  // lived here were merged into LABEL_HELP in js/label/core.mjs.

  "PixaromaPromptMulti": {
    title: "Prompt Multi Pixaroma",
    tagline: "A prompt library with two run modes - queue one image per prompt, or send all prompts as a list.",
    sections: [
      {
        heading: "What it does",
        body: "Holds a list of prompts you can toggle on/off, label, and reorder. The buttons at the top switch between two behaviors:\n\n`Queue Text` mode: clicking Run queues the workflow once per enabled prompt in sequence, one prompt per run. Wire the `text` output to CLIP Text Encode to generate one image per prompt.\n\n`List Prompts` mode: clicking Run fires the workflow once and makes the full list available as a bundle. Wire the `prompts` output into Prompt From List Pixaroma nodes downstream so different parts of the workflow can each pull a different prompt.",
      },
      {
        heading: "How to use",
        bullets: [
          "Click `+ Add prompt` to add a row, then type a prompt into each.",
          "Toggle the orange switch on each row to include or exclude it from runs.",
          "Drag the handle on the left edge of a row to reorder.",
          "Pick `Queue Text` or `List Prompts` mode using the buttons at the top.",
          "Wire `text` to CLIP Text Encode (Queue mode) or wire `prompts` to Prompt From List nodes (List mode).",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["text", "The active row's prompt for the current queue run. Use this in Queue mode."],
          ["prompts", "All enabled prompts as a list. Use this in List mode with Prompt From List Pixaroma nodes."],
        ],
      },
    ],
    footer: "Both outputs are always visible - the mode buttons only control whether the queue loops.",
  },

  "PixaromaPromptPack": {
    title: "Prompt Pack Pixaroma",
    tagline: "Paste a block of prompts and queue one workflow run per prompt automatically.",
    sections: [
      {
        heading: "What it does",
        body: "You paste multiple prompts into one big textarea. When you click Run the node queues the workflow once per non-empty prompt, looping automatically. The counter in the textarea's corner shows the total count at idle, then counts down during a run.\n\nThe buttons at the top say how your prompts are separated: `Blank line`, `New line`, or `--- line`. If the counter is not the number of prompts you expect, you have picked the wrong button. The reverse is not a guarantee: now and then a wrong button lands on the right number by chance, so if a run comes out strange, look at the first prompt as well as the count.",
      },
      {
        heading: "Reusing a Save Text collection",
        body: "Save Text Pixaroma keeps every prompt you tried in a .txt file. Those same three names are its Separator setting, so the two nodes fit together with nothing to convert.\n\nOpen the .txt, copy everything, press `Replace` here, then press the button with the same name you chose in Save Text. The counter should show the number of prompts you collected. Click Run and it works through all of them.\n\nOne thing to watch: if you collected with Save Text's `Timestamp each entry` turned on, the date line is stored inside each entry and comes along with the prompt. On `New line` it even counts as a prompt of its own, doubling the number. Collect with timestamps off if you mean to reuse the file.",
      },
      {
        heading: "How to use",
        bullets: [
          "Paste or type your prompts into the textarea.",
          "Press the button that matches how they are separated.",
          "Check the counter reads the number of prompts you expect.",
          "Wire the `text` output to CLIP Text Encode.",
          "Click Run - the node queues one workflow per prompt automatically.",
          "Empty or whitespace-only entries are silently skipped.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["text", "The current prompt for this queue run - one entry from the block."],
        ],
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["Blank line", "Prompts are separated by an empty line. Best for long prompts that run over several lines."],
          ["New line", "Every single line is its own prompt. Best for a long list of short ones."],
          ["--- line", "Prompts are separated by a line of dashes. Use this when the prompts themselves contain blank lines, which would otherwise split one prompt into several."],
          ["Copy all", "Copies everything in the box to your clipboard."],
          ["Replace", "Overwrites the box with whatever text is on your clipboard."],
          ["Clear", "Empties the box straight away, with no confirmation."],
          ["The counter", "Shows how many prompts are in the box, and counts down while a run works through them. A number you did not expect means the wrong button is selected."],
        ],
      },
    ],
    footer: "If the textarea is empty when you click Run, nothing queues and a message appears.",
  },

  "PixaromaPromptStack": {
    title: "Prompt Stack Pixaroma",
    tagline: "Build one combined prompt from a list of toggleable chunks.",
    sections: [
      {
        heading: "What it does",
        body: "Holds an ordered list of prompt pieces. All enabled pieces are joined into a single string using your chosen separator (a comma and a space to start with, changed in this node's own settings, opened with the gear button on the node toolbar, or by right-clicking the node).\n\nUseful for building prompts modularly: you can mute a style chunk, a color description, or a quality suffix without deleting it.",
      },
      {
        heading: "How to use",
        bullets: [
          "Click `+ Add row` to add a chunk, then type a piece of your prompt into each.",
          "Click the orange switch on a row to toggle it on or off.",
          "Drag the handle on the left edge of a row to reorder.",
          "Wire the `text` output to CLIP Text Encode or a downstream text node.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["text", "All enabled chunks joined into one string, in top-to-bottom order."],
        ],
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["The drag handle", "Drag it to move a row up or down and change the order the pieces are joined in."],
          ["ON / OFF", "Leaves a row out of the combined prompt without deleting it, so you can try a version quickly."],
          ["The label field", "An optional name to remind you what a row is for. It is never sent as part of the prompt."],
          ["The delete cross", "Removes that row. It is greyed out on the last row, since one always has to remain."],
          ["Add row", "Adds a new empty row at the bottom."],
          ["Clear all", "Empties the text in every row but keeps the rows, their names and their on/off state."],
          ["Reset", "Puts the node back to a single empty row, as if it were new."],
        ],
      },
      {
        heading: "In App mode",
        body: "Add the stack to an app in ComfyUI's App mode and it is named after the node's title, so give each stack its own title, like `FACE PROMPT`, and two stacks in one app are easy to tell apart. The rows show there with Nodes 2.0 on. In the classic node look, App mode shows the stack empty.",
      },
    ],
    footer: "Trailing commas on each chunk are stripped automatically, so you can be loose with punctuation.",
  },

  "PixaromaPromptFromList": {
    title: "Prompt From List Pixaroma",
    tagline: "Picks one prompt by number from a Prompt Multi list.",
    sections: [
      {
        heading: "What it does",
        body: "A tiny single-purpose node. Connect the `prompts` output of a Prompt Multi Pixaroma node (set to List Prompts mode) and set the `index` to choose which prompt you want. Index 1 returns the first enabled prompt, index 2 the second, and so on.\n\nDrop several of these in a workflow - all wired to the same Prompt Multi - so each section uses a different prompt from the same library.",
      },
      {
        heading: "How to use",
        bullets: [
          "Set your Prompt Multi node to `List Prompts` mode.",
          "Wire its `prompts` output to this node's `prompts` input.",
          "Set `index` to the position of the prompt you want (1-based).",
          "Wire `text` to CLIP Text Encode or any downstream text input.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["text", "The prompt at the chosen index. Returns an empty string if the index is out of range."],
        ],
      },
    ],
  },

  "PixaromaShowText": {
    title: "Show Text Pixaroma",
    tagline: "Inspect anything flowing through your workflow - images, prompts, numbers - in a readable text box.",
    sections: [
      {
        heading: "What it does",
        body: "Displays a compact, human-readable description of whatever you wire in. Strings and numbers print as-is. Images show their size, colour format, and their darkest and brightest values. Latents, the compressed form a sampler works in, show their internal size.\n\nThe text box is read-only and scrollable, so long output never forces the node to grow. Hover over the node to reveal a `Copy` button in the corner.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire any output - prompt text, an IMAGE, a latent, a number - into `source`.",
          "The box updates on every Run.",
          "Hover the node and click `Copy` to copy the displayed text.",
          "The same text is also on the `text` output, so you can chain it forward.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["text", "The text shown in the box, passed through unchanged so you can keep wiring it downstream."],
        ],
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["Copy", "Appears when you hover the box, and copies the text currently shown to your clipboard."],
        ],
      },
    ],
    footer: "Useful for checking what a text node produces, or confirming an image's size before a sampler.",
  },

  "PixaromaTextMatch": {
    title: "Text Match Pixaroma",
    tagline: "Does this text contain one of your words? Get a yes or no, and let things through only on a match.",
    sections: [
      {
        heading: "What it does",
        body: "Checks a text for the words you type and turns the answer into something a workflow can use: `match` (yes or no), `index` (which word matched, 1 for the first) and `word` (the word itself).\n\nWire anything into `value` (a picture, a prompt, a latent) and two gates appear: `if_match` lets it through only when the text matches, `if_no_match` only when it does not. Whatever comes after a closed gate simply does not run, with no error. With nothing in `value`, the gates pass the text itself.",
      },
      {
        heading: "Filter a whole folder with an AI",
        bullets: [
          "Load Images from Folder sends each picture to AI Prompt Pixaroma with a vision model, and a formula like: Is the face sharp and in focus? Answer only yes or no.",
          "Wire the AI's `text` into Text Match and keep the word `yes`.",
          "Wire the picture into `value` and `if_match` into Save Image Pixaroma: only the pictures the AI said yes to are saved. Use `if_no_match` to collect the others.",
        ],
      },
      {
        heading: "Settings",
        defs: [
          ["words", "The words or phrases to look for, one per line or separated by commas."],
          ["mode", "`contains any word` (the default), `contains all words`, `is exactly one of them` (Yes. and \"yes\" count as yes) or `starts with one of them`."],
          ["ignore_case", "On: Yes, YES and yes are the same."],
          ["whole_words", "On: cat does not match category. Off: a word may be part of a longer one."],
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["match", "True or False."],
          ["index", "The number of the word that matched, 0 when none did. Handy to pick a branch by number."],
          ["word", "The word that matched."],
          ["if_match", "The value (or the text) when it matches; nothing runs after it otherwise."],
          ["if_no_match", "The value (or the text) when it does not match."],
        ],
      },
    ],
    footer: "The words are plain text, never a code pattern, so any symbol you type is matched as it is.",
  },

  "PixaromaImageGrid": {
    title: "Image Grid Pixaroma",
    tagline: "Every picture of a Run in one grid image, with each file name under its picture.",
    sections: [
      {
        heading: "What it does",
        body: "When Load Images from Folder, Prompt Each or a Loop sends many pictures through a workflow, a preview only shows the last one. Image Grid collects ALL of them into one picture, laid out in a grid, so you can see the whole Run at once, share it, or compare.\n\nThe grid shows on the node and comes out of the `grid` output. Wire it into Save Image Pixaroma to keep it.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire the results into `images`.",
          "Wire Load Images from Folder's `filename` into `names` to write each file name under its picture. Without it the pictures are numbered.",
          "Wire the original pictures into `before` for a before and after grid: each original sits above its result.",
          "`columns` 0 picks a near-square grid by itself. `cell_size` is the size of each picture, `gap` the space between them, and `title` writes a line across the top.",
        ],
      },
      {
        heading: "Good to know",
        bullets: [
          "It works on a plain batch too, for example the 4 pictures of one KSampler.",
          "The cells take the shape of the pictures: wide pictures get wide cells, tall pictures tall ones, so there is no empty band around them. A mix of wide and tall gets square cells, and every picture keeps its shape.",
          "Very big grids are scaled down to 8192 pixels on the long side, and up to 1024 pictures are used.",
          "Do not put it after a gate that holds pictures back (Text Match's if_match): ComfyUI then skips the whole grid. Wire it to the pictures BEFORE the gate.",
        ],
      },
    ],
    footer: "Perfect for a contact sheet of a folder Run, a before and after for a tutorial, or a quick look at 100 prompts.",
  },

  "PixaromaLoadTextsFolder": {
    title: "Load Texts from Folder Pixaroma",
    tagline: "Read the .txt files of a folder and send them through the workflow one by one.",
    sections: [
      {
        heading: "What it does",
        body: "The text version of Load Images from Folder: it reads every .txt file in a folder and the workflow runs once per text. Use it for a folder of prompts, or for the captions Save Text writes with One file per entry.\n\nWire Load Images from Folder's `filename` into `names` and it gives the text that belongs to EACH picture instead, in the pictures' order: 01_Cat.png gets 01_Cat.txt. A picture with no text file gets an empty text, so pictures and texts always stay together.",
      },
      {
        heading: "The folder",
        bullets: [
          "Empty: ComfyUI's output folder.",
          "A name like Training Set: a folder inside output.",
          "A full path: any folder you approved. Click `Browse folder` and pick it once in the system dialog to approve it.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["text", "Each text in turn."],
          ["filename", "Each file name without .txt, or the wired picture name."],
          ["index", "Which text this is, counting from 1."],
          ["total", "How many texts this Run sends."],
        ],
      },
    ],
    footer: "Fix a few captions by hand (Caption Review Pixaroma makes that easy), then Run again with them. Files over 1 MB are skipped.",
  },

  "PixaromaCaptionReview": {
    title: "Caption Review Pixaroma",
    tagline: "Every picture of a folder with its caption under it: read and fix a training set in one window.",
    sections: [
      {
        heading: "What it does",
        body: "A training set is a folder of pictures with a .txt caption for each one (01_Cat.png and 01_Cat.txt). Caption Review opens them all in one window, the picture above its caption, so you can read what the AI wrote and fix it right there. It is a tool on the canvas: it never runs and needs no wires.",
      },
      {
        heading: "How to use",
        bullets: [
          "Type the folder or click `Browse folder`. Empty means ComfyUI's output folder; a name like Training Set means a folder inside output.",
          "Click `Review captions`. Each picture shows its caption, editable. A picture with no caption yet says so: type one to create it.",
          "Changed captions get an orange frame. Click `Save changes` (or press Ctrl+S) to write them to their .txt files.",
          "Type in `Find a word` to show only the captions with that word, or use `Only without a caption` and `Only changed`.",
          "Close (or Esc) asks first when something is not saved.",
        ],
      },
      {
        heading: "Good to know",
        bullets: [
          "A caption is always saved to the .txt file with the picture's own name. A picture whose name has characters a saved file name cannot keep (such as a _ at the start) is shown read-only: rename it, or edit its .txt file directly.",
          "Ctrl+Z inside a caption undoes your typing, not the workflow behind the window.",
          "Up to 2000 pictures are shown.",
        ],
      },
    ],
    footer: "Pairs with Save Text's One file per entry (an AI writes the captions) and Load Texts from Folder (Run again with your fixed captions).",
  },

  "PixaromaPromptReader": {
    title: "Prompt Reader Pixaroma",
    tagline: "Pull the positive prompt saved inside a ComfyUI, Automatic1111 or Civitai image back out as usable text.",
    sections: [
      {
        heading: "What it does",
        body: "Reads the metadata embedded in an image (PNG, JPG or WebP) and extracts the positive prompt that generated it. Works with ComfyUI workflows (including chained text nodes, SDXL dual encoders, and switch/combine graphs), with Automatic1111 / Forge images, and with images made on Civitai.\n\nThe readout updates the moment you pick a file, so you can read the prompt before running. If the image has no embedded prompt (a screenshot, a photo, or a file whose metadata was removed), the readout explains why.",
      },
      {
        heading: "How to use",
        bullets: [
          "Click `Upload Image` to pick an image, or drag one onto the node.",
          "Or use the file dropdown to choose from images already in ComfyUI's input folder.",
          "The prompt appears in the text area immediately.",
          "Wire the `text` output into a CLIP Text Encode or any other text input to reuse the prompt.",
        ],
      },
      {
        heading: "Follow a connected image",
        body: "Wire an image's filename into the optional `filename` input (for example from Load Image Pixaroma's `filename` output) and the node reads that image's prompt automatically. While the wire is connected it ignores its own picker, and the readout follows the connected node live as you switch images.\n\nTo go back to picking manually, just upload, drop, or pick a file on the node - that takes over and disconnects the wire.\n\nOnly images that actually have a prompt baked in (made by ComfyUI, A1111, Forge or Civitai) can be read. A screenshot or plain photo carries no prompt.\n\nNote: the connected filename does not include the subfolder, so if you keep two images with the exact same name in different input subfolders, the run may read the wrong one. Give them distinct names to be safe (the live readout in the node always shows the correct one).",
      },
      {
        heading: "Read every picture in a folder",
        body: "Wire Load Images from Folder Pixaroma's `path` output into `filename` and press Run once: the node reads the prompt saved in EVERY picture of the folder, one after the other, and sends each one on. Wire `text` into CLIP Text Encode and a new model makes each of your old pictures again from its own prompt.\n\nA full path is only read from ComfyUI's input, output or temp folder, or from a folder you picked once with Browse (on Load Images from Folder, Save Image or Save Text). A folder anywhere else is refused with a message that says how to allow it.\n\nWhile it is fed by a folder, the readout on the node says the prompts are read on Run; the live preview is only for a picture from the input folder.\n\nA picture you make this way does not carry the prompt it was made from: Prompt Reader read it from another file while the workflow ran. Reading that new picture again tells you so instead of showing a wrong prompt.",
      },
      {
        heading: "Inputs",
        defs: [
          ["filename (optional)", "A filename to read from, usually wired from Load Image Pixaroma's `filename` output, or a full path, from Load Images from Folder Pixaroma's `path` output. When connected it drives the read and overrides the picker."],
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["text", "The recovered prompt, or an explanatory message when none was found."],
        ],
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["Upload Image", "Opens a file picker so you can choose an image and read the prompt saved inside it."],
          ["The arrows", "Step to the previous or next uploaded image and read its prompt automatically."],
          ["The file name", "Click it to pick a different uploaded image from a list."],
          ["Copy", "Copies the prompt it found to your clipboard."],
        ],
      },
    ],
    footer: "Use the Previous / Next arrow buttons to step through images in the input folder quickly.",
  },

  "PixaromaLoadImage": {
    title: "Load Image Pixaroma",
    tagline: "Load an image with built-in resize - max megapixels, longest side, fit inside, crop to fill, and more - in one node.",
    sections: [
      {
        heading: "What it does",
        body: "A drop-in replacement for the native Load Image node with an inline resize panel, so you rarely need a separate resize node downstream. Supports all native features: upload, drag-drop, paste, animated images, and alpha-to-mask extraction.\n\nResize modes: `Off`, `Max megapixels`, `Longest side`, `Scale by`, `Fit inside`, `Crop to fill`, `Match aspect ratio`, and `Pad`. Snap chips, a resample picker, and an upscale toggle round out the controls.",
      },
      {
        heading: "How to use",
        bullets: [
          "Click `Upload`, drag a file onto the node, or paste from the clipboard to load an image.",
          "Use the thumbnail dropdown (with subfolder groups) or the `◀ ▶` arrows to switch between images.",
          "Pick a resize mode chip in the panel. Its controls appear below.",
          "The node shows a live INPUT to OUTPUT size card so you can confirm the final dimensions before running.",
          "The gear beside `Upload Image` opens this node's settings: your picture folders, the thumbnail size, and the button colour.",
        ],
      },
      {
        heading: "Your own picture folders",
        body: "Pictures do not have to be in ComfyUI's input folder. Click `+ Folder` in the picker (or `Add folder…` in the gear) and pick a folder in the window that opens. It then shows up on the left of the picker, under `Folders`, with its subfolders grouped inside.\n\nClick a picture to use it. It is copied into ComfyUI's input folder, so everything else (the preview, the Mask Editor, saved workflows) works as usual, and at each Run it is refreshed from the original, so changes you make in another program are used. While the picture comes from a folder, the `◀ ▶` arrows step through that folder.\n\nThe folder window opens on the computer running ComfyUI; picking a folder there is also what gives Pixaroma permission to read it. The ✕ in the gear removes a folder from the list without touching its pictures.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The loaded image, after any resize."],
          ["mask", "Alpha channel as a mask (blank if the image has no alpha)."],
          ["width", "Output width in pixels, after any resize."],
          ["height", "Output height in pixels, after any resize."],
          ["filename", "The image filename (without extension)."],
          ["original_width", "Width of the original image before any resize."],
          ["original_height", "Height of the original image before any resize."],
        ],
      },
    ],
    footer: "Replaces Get Image Size + Image Scale chains in most workflows.",
  },

  "PixaromaSaveImage": {
    title: "Save Image Pixaroma",
    tagline: "Save images to any folder on your computer, with a live preview of the exact filename.",
    sections: [
      {
        heading: "What it does",
        body: "Saves every image it receives to the folder you choose: type or paste any path, click `Browse` to pick one with the normal system dialog, or leave the field empty to use ComfyUI's output folder. The `Will save as` line shows the file the next run will create, so complex naming patterns are never a surprise. One case it cannot show ahead of time: with no `%counter%` in the name, a run whose file already exists quietly adds a `_001` style ending, so the second save of `myimage` lands as `myimage_001.png` while the line still reads `myimage.png`. Nothing is ever overwritten either way.\n\nBatches are handled automatically: every frame is saved with the counter increasing, and files never overwrite existing ones. Type `/` in the name to create subfolders, so `%date:yyyy-MM-dd%/image_%counter%` makes a folder per day.\n\nThe saved images show in a big preview on the node, so you do not need a separate preview node: one image fills the area, a batch shows as a grid. Click a picture in the grid to view it big, click it (or hover for the `◀ ▶` arrows) to flip through, and `✕` returns to the grid. Very large batches preview the first 16 images (every frame still saves). Resize the node to make the preview bigger.",
      },
      {
        heading: "Examples: what to type, and what you get",
        body: "Every one of these was run and the result copied from the node's own `Will save as` line, with a Text Pixaroma holding `bunny` wired into `name`, starting each time from a Filename box holding `image_%counter%`.\n\nThat starting point matters for the two chip rows: `+ Input folder` and `+ Date folder` put a folder in FRONT of whatever is already in the box, they do not replace it. So clicking `+ Date folder` on a node still holding its shipped default (which already contains the date) gives you `2026-08-10/image_2026-08-10_001.png`, with the date twice. Clear the box or trim the name first if that is not what you want.",
        table: {
          headers: ["What you want", "Filename box", "What lands on disk"],
          rows: [
            ["Just a numbered file", "image_%counter%", "image_001.png"],
            ["Keep the original picture's name", "%input%", "bunny.png"],
            ["Original name, numbered so nothing clashes", "%input%_%counter%", "bunny_001.png"],
            ["A folder for each picture you feed in", "click + Input folder", "bunny\\image_001.png"],
            ["A folder for each day", "click + Date folder", "2026-08-10\\image_001.png"],
            ["The date in the name instead", "%date:yyyy-MM-dd%_%counter%", "2026-08-10_001.png"],
            ["Group by size", "%width%x%height%_%counter%", "1024x1024_001.png"],
            ["A folder per picture, then per day", "%input%/%date:yyyy-MM-dd%/shot_%counter%", "bunny\\2026-08-10\\shot_001.png"],
          ],
        },
      },
      {
        heading: "The name input, in plain English",
        body: "The `name` dot is optional. Wire any text into it and `%input%` in the Filename box becomes that text: wire the `filename` output of Load Image Pixaroma and your results keep the original picture's name, or wire a Text Pixaroma and they all get the word you typed.\n\nThe part that trips everyone up is that `%input%` on its own is just TEXT. What decides whether you get a folder is the slash, exactly like typing one yourself:",
        defs: [
          ["%input%_%counter%", "bunny_001.png - the wired text is part of the FILE NAME."],
          ["%input%/image_%counter%", "bunny\\image_001.png - the slash after it makes it a FOLDER. This is all the `+ Input folder` chip does: it puts `%input%/` at the front for you."],
        ],
      },
      {
        heading: "When the wired text already contains folders",
        body: "Only relevant if what you wire in looks like `portraits/cat` rather than `cat` - which happens with Load Images from Folder when `Include subfolders` is on.\n\nBy default those folders are squashed into the name, so two pictures called cat.png from different folders cannot overwrite each other:",
        defs: [
          ["default", "portraits/cat becomes portraits_cat_001.png - one flat folder, safe."],
          ["Keep folders from the wired name (settings)", "portraits\\cat_001.png - your source folders are rebuilt in the save folder. Switch on `Keep folder structure in the name` in Load Images from Folder too, or it never sends the folders in the first place."],
          ["Nothing wired at all", "`%input%` simply vanishes, and the leftovers are tidied up: `%input%_%counter%` gives 001.png (the stray underscore is trimmed) and `%input%` on its own falls back to image_001.png rather than a file with no name. Nothing breaks, so it is safe to leave the token in a pattern you sometimes wire up and sometimes do not."],
        ],
      },
      {
        heading: "Filename tokens (click the chips to insert them)",
        defs: [
          ["%input%", "The wired name input, e.g. the filename from Load Image Pixaroma, so results keep the original name. To put every picture in a folder named after that text, click the `+ Input folder` chip: it puts `%input%/` in front, and the slash is what makes the folder. Separately, if the wired text ALREADY contains folders (portraits/cat), those are normally squashed to portraits_cat, and `Keep folders from the wired name` in the settings keeps them instead."],
          ["%date:yyyy-MM-dd%", "The save date and time. Codes: yyyy year, MM month, dd day, hh hours, mm minutes, ss seconds. Careful: capital MM is the MONTH, lowercase mm is MINUTES (same rule as ComfyUI's built-in Save Image), so a date is yyyy-MM-dd and a time is hh-mm-ss."],
          ["%counter%", "An auto-increasing number that continues from the highest one already in the folder. Without %counter% in the name, the node still never overwrites: a taken name gets a _001 style ending added automatically (batches too, following your counter digits setting)."],
          ["%year% %month% %day% %hour% %minute% %second%", "Native ComfyUI tokens, same values as the built-in Save Image node. %date:...% does the same thing in a shorter form."],
          ["%width% / %height%", "The image size in pixels."],
          ["%batch_num%", "The frame's position inside a batch (0, 1, 2 ...)."],
          ["%run_time%", "How long the run took until this node saved, like 42s, 1m05s or 1h02m05s. The clock starts when ComfyUI starts the run, so time spent waiting in the queue does not count, and it stops when this node saves, so it can be a little under ComfyUI's own \"Prompt executed in\" time. The counter keeps counting whatever the time: `image_%counter%_%run_time%` gives image_001_42s.png, then image_002_47s.png. Keep a _ or - between %counter% and %run_time%, or the two numbers run together and the counter jumps. `Save now` after a Preview writes the time of the run that made the picture. The `Will save as` line shows it as ‹run time› until a run fills it in. If ComfyUI is started with --cache-none it cannot tell when a run began, and the name gets the word unknown instead."],
          ["%Seed Pixaroma.seed%", "A node reference: prints another node's value into the name, like the seed that made the image. The `+ Seed` chip builds it for the Seed Pixaroma node in this workflow (when that node was renamed it writes `%PixaromaSeed.seed%`, which works whatever the title), and the `+ Model` chip builds one for your model loader, so the model's name lands in the filename."],
        ],
      },
      {
        heading: "Format and settings",
        bullets: [
          "`PNG` is lossless, keeps transparency, and embeds the workflow: drag a saved PNG back into ComfyUI to reload everything with the exact seed that made it.",
          "`WebP` is the middle road and usually the best pick: far smaller than PNG, still keeps transparency, and it still reloads the workflow when you drag it back into ComfyUI. See the size table below for what it costs.",
          "`JPG` makes small, universally accepted files with a quality setting, but it has no transparency and ComfyUI cannot reload a workflow from a JPG. Pick PNG or WebP when reloading matters.",
          "The `Save` / `Preview` pair of buttons switches between writing files on every run and only showing the images on the node, with nothing written to your folder (those frames go to ComfyUI's temporary folder, cleared on restart). So the node can also replace a preview node while you iterate.",
          "Liked a picture you made in `Preview`? Click `Save now` on the line under the image. It writes every picture of that preview (all of a batch, up to 16) into your folder with the node's current folder, filename and format, without running the workflow again, so a random seed cannot change the picture first. The wired name in the filename is the one that made the picture, and so is a node value such as `%KSampler.seed%`, as long as you do not edit the filename after the run (an edited filename uses the values shown now). It works until ComfyUI restarts, which empties the temporary folder, or until many newer previews (a few hundred pictures) have replaced it.",
          "`Copy`, `Open`, and `Folder` sit in the button row: Copy puts the shown image on your clipboard, Open shows it in a new browser tab, Folder opens the save location in your file explorer (the window can appear on the taskbar instead of in front; that is a Windows limitation). Right-clicking the preview image gives the same `Open image`, `Copy image`, and `Save image` (download) options.",
          "The `gear` next to the fold triangle opens the settings (right-clicking the node still works too): date style (the order the + Date chip inserts, e.g. dd-MM-yyyy), counter digits (how many zeros %counter% uses), JPG / WebP quality, WebP lossless, Print resolution (300 ppi: PNG and JPG files open at print size, so a 3000 px picture is 10 inches wide; off = no print size, which apps read as 72 ppi for screens; the pixels are the same either way), workflow embedding, Civitai generation info, and whether folders in a wired name are kept. `Reset node size` in the right-click menu returns the node to its default size.",
          "`Buttons on the node`, in the settings, hides the ones you never use. Handy if `Folder` does nothing helpful on your system, or if you only ever save in one or two formats and want the others out of the way. The last remaining format cannot be switched off, and when only one is left the format buttons disappear entirely, since there is nothing left to choose.",
          "Other programs can read your prompt from the picture: when it comes from Prompt Pixaroma or another Pixaroma text node, the finished text is saved inside the file as well, so a tool that opens it shows the prompt you really used. This needs `Save workflow inside the image` on. Not saved this way: a text that a language model wrote or a node read from a text file while the workflow ran, a text that comes partly from another pack's node, and one Run that made several prompts.",
          "If ComfyUI itself was started with `--disable-metadata`, nothing is written into your images: no workflow, no prompt, no Civitai info, whatever the settings above say. That is a ComfyUI-wide switch you would have added yourself, and it is off unless you did.",
        ],
      },
      {
        heading: "Which format, and what WebP lossless is for",
        body: "The three buttons on the node pick the FORMAT. `WebP lossless`, in the settings, is a separate thing: WebP can be written two different ways, and that switch chooses which. It does nothing at all unless WebP is the format you picked.\n\nReal numbers from one 1024 x 1024 render, so the trade-off is concrete:",
        table: {
          headers: ["Setting", "File size", "Next to the PNG", "Quality"],
          rows: [
            ["PNG", "1,103 KB", "-", "perfect, keeps transparency"],
            ["WebP, lossless ON", "784 KB", "71%", "perfect, pixel for pixel identical"],
            ["WebP, lossless OFF, quality 100", "188 KB", "17%", "no visible change"],
            ["WebP, lossless OFF, quality 90", "74 KB", "7%", "no visible change on a photo"],
          ],
        },
        bullets: [
          "Leave `WebP lossless` OFF for pictures you post, share or just keep: a fifth of the size and you cannot see the difference.",
          "Turn it ON when the file has to be exact: a master you will edit, upscale or re-run later, or flat colour and line art, where lossy compression shows around hard edges. You still save about a quarter over PNG.",
          "The quality slider is the thing lossless replaces, so it is ignored while that switch is on. With it off, a lower number means a smaller file.",
        ],
      },
      {
        heading: "Sharing on Civitai",
        body: "Turn on `Add Civitai generation info` in the right-click settings and the saved image also carries its settings in the format Civitai reads. Post that image there and it fills in the model and every LoRA you used with its strength, plus the steps, seed, sampler and size, so anyone can see how you made it.\n\nYou do not wire anything into this node for it: the values are read from your workflow, including when they come from Control Panel Pixaroma or Seed Pixaroma rather than typed on the sampler.\n\nThe very first save after you add a new model takes a moment while it fingerprints the file, which is what lets Civitai recognise it. That happens once per model and is remembered afterwards. Leave the switch off and nothing changes: the file is written exactly as before.",
      },
    ],
    footer: "The preview and the line under it show exactly what landed on disk in the last run.",
  },

  "PixaromaLoadImagesFolder": {
    title: "Load Images from Folder Pixaroma",
    tagline: "Load many images from any folder and run your workflow on each one, one at a time.",
    sections: [
      {
        heading: "What it does",
        body: "Point it at a folder of images and pick which ones to process. When you Run, it feeds the selected images through your workflow one at a time and gives you a finished result for each. It is a drop-in for Load Image when you want to batch a whole folder: swap it in, wire it the same way, and one Run handles every image. Images can be different sizes.\n\nIt has the same resize options as Load Image Pixaroma (`Max megapixels`, `Longest side`, `Scale by`, `Fit inside`, `Crop to fill`, `Match aspect ratio`), applied to each image as it loads. Resize is `Off` by default.",
      },
      {
        heading: "How to use",
        bullets: [
          "Set the folder: click `Browse` and pick it in your system's folder window. A new folder starts with every image in it picked, so you can Run right away (the button shows how many).",
          "Typing or pasting a path works only for a folder you already picked once with `Browse`, or one inside ComfyUI's input or output folder. Picking a folder with `Browse` approves it for good, together with every folder inside it. So pick your main pictures folder once, and after that you can paste the path of any folder in it.",
          "To do only some of them, click `Pick images` to open the gallery. Click `None` and then individual thumbnails to choose exactly what you want, or type a number in the `First` box to grab the first few (it selects as you type). `Select all` picks them all again.",
          "Wire `image` into your workflow (upscale, restyle, etc.) and `filename` into a Save node so each result keeps its original name.",
          "`Include subfolders` in the gallery also loads images from folders inside your folder. Their names then come out flattened, so an image at portraits/ana.png is called portraits_ana and cannot clash with a same-named file elsewhere.",
          "`Keep folder structure in the name`, next to it, hands over the real path (portraits/ana) instead. Switch on `Keep folders from the wired name` in Save Image Pixaroma's settings as well and your whole folder tree is rebuilt in the save folder, so processing a folder of folders gives you back the same arrangement.",
          "Click Run once and leave the batch count at 1. The node processes every selected image by itself.",
          "If the `Pick images` button turns into a yellow warning (for example `Folder not approved on this PC: click Browse`), the folder cannot be used yet. This happens with a workflow made on another computer. Click `Browse` and pick the folder once, or pick your own folder. Hover the button for the full explanation.",
        ],
      },
      {
        heading: "Skip pictures already done",
        body: "Do a big folder in parts, or only the pictures you added since the last Run (open `Pick images` and click `Select all` again: new pictures are not picked by themselves), without making the finished ones again. In the `Pick images` gallery, switch on `Skip pictures already done in` and type the folder where the results are saved: empty means ComfyUI's output folder, a name like AI Scenes means a folder inside output, a full path works for any folder you approved with Browse.\n\nEvery picture that already has a file with the same name in that folder (any extension; files in its subfolders do not count, unless Keep folder structure is on) is left out, so the Run makes only what is missing. It works when the results keep the picture's name: `%input%` in Save Image Pixaroma's file name, or Save Text's One file per entry (captions saved next to the pictures count too). When every picture is done, the Run stops without an error and a notice in the corner says so. Switch it off to run them all again.\n\nIt helps from one Run to the next, not inside one Run: ComfyUI runs each node over the whole folder before the next node starts, so the results are saved together at the end of the Run. A Run you stop or that crashes halfway has saved nothing yet. For a very big folder, pick a part first (for example `First` 100), Run, then click `Select all` and Run again.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "Each selected image, one per item, after any resize."],
          ["mask", "Each image's mask from its alpha channel (blank if it has none)."],
          ["width", "Each image's width in pixels (after any resize). Wire into an empty latent so it matches the image's size."],
          ["height", "Each image's height in pixels (after any resize)."],
          ["filename", "Each image's filename without the extension, for naming saved results. With subfolders included this is flattened (portraits/ana becomes portraits_ana) unless `Keep folder structure in the name` is on."],
          ["index", "The 1-based position of each image in this batch (1, 2, 3 ...)."],
          ["total", "How many images are in this batch (how many loaded; same for every item)."],
          ["path", "Each image's full file path, with its extension. Wire it into Prompt Reader Pixaroma's filename input to read the prompt saved inside every picture of the folder, for example to make your old pictures again with a new model."],
        ],
      },
    ],
    footer: "Pick 5 images and you get 5 results from one Run. No need to match any batch number.",
  },

  "PixaromaPreview": {
    title: "Preview Image Pixaroma",
    tagline: "Inline image preview with Save, Copy, and Open buttons - batch-aware, with a Strip or Grid layout.",
    sections: [
      {
        heading: "What it does",
        body: "Shows every image in a batch as thumbnails on the node. Click a thumbnail to expand it; use the `◀ ▶` arrow keys (or click the image) to flip through the batch; press `Esc` to collapse. Toggle `Strip` (one row) and `Grid` (fills the body) layouts with the small icon in the preview's top-right corner.\n\nFour buttons act on the selected frame: `Save Disk` saves to a folder you choose, `Save Output` writes to ComfyUI's output folder, `Copy` puts the frame on your clipboard, `Open` opens it in a new tab. Both Save buttons embed the workflow into the PNG so you can drag it back in later.\n\nSet `save_mode` to `save` and the node becomes a drop-in for the native Save Image node: every frame is written to output on each Run.\n\nIf ComfyUI itself was started with `--disable-metadata`, nothing is written into your images: no workflow, no prompt, no Civitai info. That is a ComfyUI-wide switch you would have added yourself, and it is off unless you did.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire any IMAGE source into `image`.",
          "Leave `save_mode` on `preview` while iterating; switch to `save` for automatic saves.",
          "In `preview` mode the node does not force the rest of the workflow to run again: when nothing before it has changed, ComfyUI reuses what the nodes after it made, so changing a late setting and pressing Run only redoes the steps after that setting. If its preview file is deleted, the next Run makes it again.",
          "Use `filename_prefix` to control the output name. Supports subfolders with `/`, date tokens like `%date:yyyy-MM-dd%`, and node references like `%Seed Pixaroma.seed%` that print another node's value into the name (in `save` mode, and the Save Disk / Save Output buttons).",
          "Click a thumbnail to expand it, then use the arrow keys to browse the batch.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The image(s) passed through unchanged so you can keep wiring downstream."],
        ],
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["Save Disk", "Saves the picture to a folder on your computer, letting you choose where and what to call it."],
          ["Save Output", "Saves it straight into ComfyUI's output folder using your filename prefix."],
          ["Copy", "Copies the picture to your clipboard, ready to paste into another app."],
          ["Open", "Opens the picture in a new browser tab for a closer look."],
          ["The layout button", "Switches a batch between Grid and Strip."],
          ["A thumbnail", "Click one to blow it up inside the node. Click again to step to the next frame."],
        ],
      },
      {
        heading: "Sharing on Civitai",
        body: "Turn on `Add Civitai generation info` in the node's right-click settings and the saved image also carries its settings in the format Civitai reads, so posting it there fills in the model and every LoRA with its strength, plus steps, seed, sampler and size. The values are read from your workflow, so nothing needs wiring in, including when they come from Control Panel Pixaroma or Seed Pixaroma.\n\nThe first save after adding a new model pauses briefly to fingerprint it, which is what lets Civitai recognise the file; that happens once per model. Left off, nothing about the file changes.",
      },
    ],
    footer: "Preview state (selected frame, layout) survives switching workflow tabs.",
  },

  "PixaromaSaveMp4": {
    title: "Save Mp4 Pixaroma",
    tagline: "Encode a frame batch or a whole video to an H.264 mp4 with optional audio, and watch it play right on the node.",
    sections: [
      {
        heading: "What it does",
        body: "Takes a batch of frames, or a whole video, plus an optional AUDIO track, and encodes them to a single mp4 using ffmpeg. A video preview plays on the node body so you can check the result without leaving ComfyUI. Audio is combined in the same pass.\n\nOnce it has made a video, the size and length are shown on the top right of the node, on the same line as the first input. Before the first run there is nothing to show, so it stays empty.\n\nThe ffmpeg binary is auto-located: if imageio-ffmpeg is installed its bundled exe is used; otherwise ffmpeg on your system PATH is tried.",
      },
      {
        heading: "Frames or a video: which input to use",
        body: "ComfyUI has two different kinds of video on the wire, and this node accepts both, so there are two inputs. You only ever need one of them.",
        defs: [
          ["video_frames", "A batch of frames. This is what Load Video Pixaroma's `video_frames` output gives you, and what a video model produces."],
          ["video", "ComfyUI's own video type, such as the `video` output of Load Video Pixaroma or ComfyUI's own Load Video node. The sound stored in the video comes along with it, so you do not need to wire `audio` as well. It also keeps its own frame rate, so it comes out the same length it went in and the `fps` setting is ignored for it."],
        ],
      },
      {
        heading: "How a video wired into video is saved",
        body: "A whole video file is saved straight from the file. Its frames are not loaded into memory, so a long or 4K phone clip is quick. An H.264 video, which is what most mp4 files are, keeps its picture exactly as it is, with no quality loss; only a new mp4 is written around it, with your workflow inside. Anything else is converted on the way: HEVC from a phone, a webm, and a few special H.264 files, such as lossless ones or clips that were cut without converting. With `trim_to_audio` on, the picture is always encoded again, because it has to end at an exact moment.\n\nA video that was trimmed, cropped or made inside the workflow is unpacked into frames first and then encoded. That is slower and a long clip needs a lot of memory.\n\nIf you connect both inputs, `video_frames` is the one used, and the node prints a line saying so rather than quietly picking for you. A trimmed video (from ComfyUI's Video Slice) saves the trimmed part, not the whole file.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire an IMAGE batch into `video_frames` and the frame rate into `fps` (from AudioReact, connect its `video_frames` and `fps`). Or wire a video into `video` instead.",
          "Optionally connect an `audio` output to add a soundtrack. It overrides the sound that came in with a video, which is how you replace a clip's audio.",
          "Set `save_mode` to `preview` (temp, auto-cleared on restart) or `save` (kept in output).",
          "The preview remembers the last clip, so it comes back when you switch workflows. If that file has since been deleted, moved, or cleared from temp by a restart, the node tells you instead of showing a black player: just run again.",
          "Set `filename_prefix` to name the file; a 5-digit counter is added automatically. You can print another node's value into the name with a token like `%Seed Pixaroma.seed%`.",
          "Put `%run_time%` in `filename_prefix` to write how long the run took until this node saved, like 42s or 1m05s: `Clip_%run_time%` gives Clip_1m05s_00001.mp4. The clock starts when ComfyUI starts the run, so waiting in the queue does not count, and the counter keeps going up whatever the time. If ComfyUI is started with --cache-none it cannot tell when a run began, and the name gets the word unknown instead.",
          "Enable `trim_to_audio` to end the video at the audio length.",
          "Set `audio_fade_ms` to fade the sound in at the very start. AI video models often begin their audio at full level in a single step, which is heard as a click; about `120` removes it and is too short to notice as a fade. Leave it at `0` when you are re-saving a video whose sound you do not want changed.",
        ],
      },
      {
        heading: "Requirements",
        body: "Save Mp4 needs a free tool called ffmpeg to turn the frames into a video. Most ComfyUI setups already have it, because anything else that works with video brings it along, so usually there is nothing to install. One rule: the frame width and height must both be even numbers, and the node shows a clear message instead of crashing if they are odd.\n\nOnly if you see an \"ffmpeg not found\" message, add it one of these ways:",
        bullets: [
          "Easiest: in ComfyUI Manager, open its pip install option and enter `imageio-ffmpeg`.",
          "Portable ComfyUI (Windows): open a command window in your ComfyUI folder (the one that holds the `python_embeded` folder) and run `python_embeded\\python.exe -m pip install imageio-ffmpeg`.",
          "Installed with your own Python (venv or conda): activate that environment and run `pip install imageio-ffmpeg`.",
        ],
      },
      {
        heading: "Workflow inside the video",
        body: "The full workflow is saved inside the mp4, the same way it is saved inside a PNG, so you can drag a saved mp4 back onto the canvas later and rebuild the whole graph. It is stored the same way ComfyUI's own video saving stores it, so ComfyUI reads it back on its own. The frame width and height must be even numbers.",
      },
      {
        heading: "Civitai generation info",
        body: "Turn on `Add Civitai generation info` in the node's settings (right-click the node, or the gear) and Civitai shows the prompt, negative prompt, steps, CFG, seed, sampler and model name of the videos you upload. Without it Civitai often shows no prompt at all for a video, or nothing, because it cannot read most custom nodes.\n\nYour workflow stays inside the video exactly as before, so dragging it back onto the canvas still rebuilds the whole graph. The setting applies to every Save Mp4 node. Unlike an image, a video cannot link the model or LoRAs to their Civitai pages, because Civitai does not read model fingerprints from videos.",
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["Play and Pause", "Starts or stops the preview. Clicking the picture itself does the same."],
          ["The scrub bar", "Click or drag anywhere along it to jump to that point in the clip."],
          ["Download", "Saves the finished mp4 to your computer."],
          ["The speaker", "Sets how loud the preview plays. Point at it and a slider comes out. Click the speaker to silence it and click again to bring it back at the same level. Whatever level you leave it at is used by every Pixaroma video node from then on, in every workflow, so you only set it once. It belongs to you rather than to the workflow, so sharing a workflow does not carry your volume to anyone else, and changing it never marks a workflow as edited."],
          ["Fullscreen", "Expands the video preview to fill your screen."],
        ],
      },
      {
        heading: "If you want folders and filenames",
        body: "Save Mp4 is the quick one: drop it in and press Run. If you want to save into your own folder, build the filename from tokens, or see the exact file before it is written, use Save Video Pixaroma instead. It has the same encoder plus Save Image's folder and filename tools, and it can also write H.265 at 10-bit.",
      },
    ],
    footer: "This is a terminal save node, it has no outputs.",
  },

  "PixaromaSaveVideo": {
    title: "Save Video Pixaroma",
    tagline: "Save an mp4 to any folder on your computer, name it however you like, and watch it play on the node.",
    sections: [
      {
        heading: "What it does",
        body: "Save Image Pixaroma's folder and filename tools with a video encoder behind them. Type or paste a folder, or click Browse to pick one with your own system dialog; leave it empty for ComfyUI's output folder. Build the name from tokens and the line underneath shows the exact file that will be written, before you run anything. Videos never overwrite: the counter carries on from the highest number already in the folder.\n\nSave Mp4 Pixaroma is still there and is unchanged. That one is the quick one; this is the one with folders, naming and settings.",
      },
      {
        heading: "The two formats",
        body: "The buttons on the node pick both the format and the colour depth together, because whether a video plays depends on the format, not on the number of bits.",
        defs: [
          ["MP4", "H.264 at 8-bit. Plays on everything, everywhere. This is the default and the safe choice for anything you are sending to someone else."],
          ["MP4 HQ", "H.265 at 10-bit. Smooth gradients where MP4 would band (skies, fades to black, soft lighting), and roughly half the file size for the same picture. It needs a reasonably recent player, so keep it for your own masters and for footage you will edit or grade."],
        ],
      },
      {
        heading: "Why there is no 100 percent",
        body: "Video is always compressed. An mp4 stores what your eye will accept, not the frames themselves, which is why a few seconds of video is under a megabyte instead of the fifty or so the raw frames would take. So there is no setting here, or in any video tool, that saves your frames untouched.\n\nThat is why the Quality slider shows a word rather than a percentage. High is the setting where the difference stops being visible, and it is the standard choice for delivering video: Save Mp4 Pixaroma uses the same one, and it is a little sharper than what ComfyUI's own video saving defaults to. Going above High is not wrong, it just makes a bigger file for something you are unlikely to see.\n\nIf you want the picture to hold up to editing and grading afterwards, the setting that genuinely helps is MP4 HQ, because 10-bit keeps gradients smooth. That does more for you than pushing the quality slider up.",
      },
      {
        heading: "About 10-bit",
        body: "ComfyUI works in far more than 8 bits internally, so saving to 8-bit throws real information away. Where you notice it is banding: a sky or a fade that should be smooth comes out in visible steps. 10-bit keeps that smoothness, and it helps again if you are going to grade the footage afterwards. It does NOT make the picture sharper, which is what people usually expect.\n\nColour depth lives in the settings and only applies to MP4 HQ. MP4 stays 8-bit on purpose: 10-bit H.264 exists but almost nothing can play it, so offering it would just hand you a file that will not open.",
      },
      {
        heading: "Examples: what to type, and what you get",
        body: "A fresh node starts with `Video_%date:yyyy-MM-dd%_%counter%` in the Filename box, which writes `Video_2026-08-10_001.mp4`. The examples below assume you have CLEARED that and typed the pattern shown, because the chips add to whatever is already there rather than replacing it. The crux, in one line: the SLASH is what makes a folder.",
        table: {
          headers: ["What you want", "Filename box", "What lands on disk"],
          rows: [
            ["Just a numbered file", "Video_%counter%", "Video_001.mp4"],
            ["Inside a subfolder", "clips/Video_%counter%", "clips\\Video_001.mp4"],
            ["A folder per day", "%date:yyyy-MM-dd%/Video_%counter%", "2026-08-10\\Video_001.mp4"],
            ["The frame rate in the name", "Video_%fps%fps_%counter%", "Video_24fps_001.mp4"],
            ["The length in the name", "Video_%duration%s_%counter%", "Video_3-4s_001.mp4"],
            ["The frame count in the name", "Video_%frames%f_%counter%", "Video_81f_001.mp4"],
            ["How long the run took", "Video_%counter%_%run_time%", "Video_001_1m05s.mp4"],
            ["Keep the wired name", "%input%_%counter%", "bunny_001.mp4"],
            ["A folder named after the wired name", "%input%/Video_%counter%", "bunny\\Video_001.mp4"],
          ],
        },
      },
      {
        heading: "Why some tokens stay as words until you run",
        body: "The preview line can only show what it already knows. The frame rate is on the node, so `%fps%` fills in straight away. But `%frames%`, `%duration%`, `%width%` and `%height%` come from the video itself, so they stay written out as `%frames%` and so on until the first run, then fill in from then on. `%Seed Pixaroma.seed%` is the same: it fills in once there is a Seed Pixaroma node in the workflow. Nothing is wrong when you see them spelled out, and the saved file always gets the real values.\n\n`%run_time%` is how long the run took until this node saved, like 42s, 1m05s or 1h02m05s, timed from when ComfyUI starts the run (waiting in the queue does not count; the encoding that follows does not either). Only a run can know it, so the line always shows it as ‹run time›. The counter keeps counting whatever the time, so `Video_%counter%_%run_time%` goes Video_001_1m05s.mp4, then Video_002_58s.mp4. Keep a _ or - between %counter% and %run_time%, or the two numbers run together and the counter jumps. If ComfyUI is started with --cache-none it cannot tell when a run began, and the name gets the word unknown instead.",
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["The orange triangle", "Folds the node down to just the video. There is a setting to tuck the buttons away too."],
          ["The gear", "Opens the settings. Right-clicking the node does the same."],
          ["Browse", "Picks a folder with your own system dialog. Doing that once approves the folder for good, so afterwards you can type or paste it."],
          ["The chips", "Add a token at the cursor. The two folder chips add to the FRONT instead, because a folder has to come first."],
          ["Open", "Opens the video in a new browser tab."],
          ["Download", "Saves a copy through your browser. Handy in Preview mode, where the only copy is in ComfyUI's temp folder."],
          ["Folder", "Opens the save folder in your file explorer. The window can appear on the taskbar rather than in front."],
          ["Save and Preview", "Save writes to your folder on every run. Preview plays the video on the node but writes to ComfyUI's temp folder instead, which is cleared on restart, so you can try things without filling your folder."],
          ["Play, the scrub bar, and fullscreen", "Under the video. Clicking the picture plays and pauses too, and you can drag anywhere along the bar to move through the clip."],
          ["The speaker", "Sets how loud the preview plays. Point at it and a slider comes out. Click the speaker to silence it and click again to bring it back at the same level. Whatever level you leave it at is used by every Pixaroma video node from then on, in every workflow, so you only set it once. It belongs to you rather than to the workflow, so sharing a workflow does not carry your volume to anyone else, and changing it never marks a workflow as edited."],
        ],
      },
      {
        heading: "In the settings",
        defs: [
          ["Quality", "Shows a word beside the number: Small file, Medium, High or Maximum. It is NOT a percentage. High is the default and the point where you cannot see the difference; it is also exactly what Save Mp4 Pixaroma uses, so moving a workflow between the two changes nothing. Winding it to Maximum mostly just grows the file."],
          ["By quality, by bitrate", "By quality lets the encoder give each moment what it needs, so the bitrate changes from clip to clip. By bitrate aims at a number you set, from 1 to 100 Mbps, so the file size is predictable: 20 Mbps is about 2.5 MB per second. A higher number is not always a better picture, because a simple clip has nothing to spend it on."],
          ["Encoder", "CPU works on every PC and is the default. NVIDIA card uses the video chip on an NVIDIA graphics card, which is quicker on long videos. MP4 stays H.264 and MP4 HQ stays H.265 either way. If the card cannot do it (no NVIDIA card, an old driver, or a very small video), the video is saved with the CPU instead and the line under the player says so, so a long render is never lost."],
          ["Colour depth", "8 or 10 bit, for MP4 HQ only."],
          ["Trim to audio", "Ends the video exactly where the sound ends, for when the audio is the master. Off keeps every frame and the sound simply stops when it stops."],
          ["Audio fade-in", "Fades the sound in at the very start. AI video clips often begin with a click because the model starts the audio at full level in one step; about 120 ms removes it and is too short to hear as a fade. Leave it off when re-saving audio you do not want altered."],
          ["Save workflow inside the video", "Writes the whole workflow into the mp4, so you can drag the video back onto the canvas later and get the graph back, exactly like dragging a PNG. It is stored the same way ComfyUI's own video saving stores it, so ComfyUI reads it back on its own. Turn it off if you would rather the file carried nothing about how it was made (and leave Add Civitai generation info off too)."],
          ["Add Civitai generation info", "Civitai then shows the prompt, negative prompt, steps, CFG, seed, sampler and model name of the videos you upload. Without it Civitai often shows no prompt at all for a video, or nothing, because it cannot read most custom nodes. With Save workflow on, your workflow stays inside the video as before; with it off, dragging the video back onto the canvas gives a small basic graph with those settings instead of your workflow. Unlike an image, a video cannot link the model or LoRAs to their Civitai pages, because Civitai does not read model fingerprints from videos."],
          ["Date style, counter digits", "What the + Date chip inserts, and how many digits the counter uses."],
          ["Buttons on the node", "Hide the ones you never use. The format you are currently saving as always stays visible."],
        ],
      },
      {
        heading: "Requirements",
        body: "This node needs a free tool called ffmpeg to turn the frames into a video. Most ComfyUI setups already have it, because anything else that works with video brings it along, so usually there is nothing to install. Both formats need the frame width and height to be even numbers, and the node says so clearly instead of crashing if they are odd.\n\nOnly if you see an \"ffmpeg not found\" message, add it one of these ways:",
        bullets: [
          "Easiest: in ComfyUI Manager, open its pip install option and enter `imageio-ffmpeg`.",
          "Portable ComfyUI (Windows): open a command window in your ComfyUI folder (the one that holds the `python_embeded` folder) and run `python_embeded\\python.exe -m pip install imageio-ffmpeg`.",
          "Installed with your own Python (venv or conda): activate that environment and run `pip install imageio-ffmpeg`.",
        ],
      },
    ],
    footer: "This is a terminal save node, it has no outputs.",
  },

  "PixaromaLoadVideo": {
    title: "Load Video Pixaroma",
    tagline: "Upload or pick a video, decode it to frames plus audio and info, and preview it right on the node.",
    sections: [
      {
        heading: "What it does",
        body: "Loads a video from ComfyUI's input folder and turns it into a batch of image frames you can feed into any image or video workflow. A video preview plays on the node body so you can check the clip without leaving ComfyUI.\n\nThe size of the chosen video is shown on the top left of the node, beside the outputs, so you can see what you are working with at a glance. That is the size of the source file; if you set `custom_width` or `custom_height` the frames come out at that size instead, and the `width` and `height` outputs always report what actually leaves the node.\n\nPhone videos come out the right way up. A phone filming upright (every iPhone) saves the picture sideways with a note telling players to turn it; the node turns the frames the same way your video player does.\n\nThe details you usually need are built in as separate outputs, so you do not need a second 'video info' node.",
      },
      {
        heading: "How to use",
        bullets: [
          "Click `choose video to upload` to add a file from your computer, or pick one from the dropdown (use the arrows to flip through).",
          "Or drag a video file from your computer and drop it on the node: it is uploaded and loaded into this node.",
          "Wire `video_frames` into an image or video node. To rebuild a video later, send `video_frames` and `audio` straight into Save Mp4 Pixaroma.",
          "Only need the clip as it is, to save it again, take its first and last frame or send it to a node with a video input? Wire the `video` output instead. The frames are then not loaded at all, so even a long phone clip is ready at once.",
          "The clip plays in the preview as soon as it is selected, no need to run first.",
        ],
      },
      {
        heading: "Loading controls",
        defs: [
          ["Max frames", "How many frames to load. 0 = all. The safety valve for long clips. How it works with Skip first frames depends on `max_frames_after_skip` (below). A long or 4K clip loaded whole can need more memory than your computer has (2.5 minutes of 1080p phone video is about 140 GB while loading): the node then stops, usually within a second, and tells you the Max frames that fits, instead of freezing the run."],
          ["Force FPS", "Force a steady frames-per-second by dropping or duplicating frames (a 60fps clip forced to 24). 0 = keep the original rate. AI video models usually expect a fixed rate."],
          ["Skip first frames", "Skip this many frames from the start, like trimming an intro. The audio output is cut the same way (and to Max frames), so the sound stays in sync with the picture."],
          ["max_frames_after_skip", "On (the default for a new node): Max frames is how many frames you get after the skip. Max 100 with Skip 5 gives exactly 100. Use this when Max frames comes from a node that gives the exact frame count a video model needs, like Duration Pixaroma. Off: Max frames counts from the start of the video, so Max 100 with Skip 5 gives 95. Workflows saved before this switch existed open with it off, so they work as before. Max frames 0 loads the whole clip either way."],
          ["Custom width / height", "Resize each frame as it loads. 0 = keep original. Set one to scale proportionally; set both to crop-to-fill that exact size (keeps proportions and trims overflow, like Resize Crop). It never stretches."],
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["video_frames", "The video as a batch of image frames."],
          ["audio", "The soundtrack (empty if the file has none). Wire into Save Mp4 to keep the sound."],
          ["frame_count", "How many frames were loaded."],
          ["fps", "Frames per second of the loaded clip."],
          ["width / height", "Frame size in pixels, after any resize."],
          ["duration", "Length of the loaded clip in seconds."],
          ["video", "The whole clip as one wire, picture and sound together, for nodes with a video input: Save Mp4 Pixaroma, First Last Frame Pixaroma and ComfyUI's own video nodes. With the loading controls left as they are it is the file itself. With any of them changed it carries the changed frames and the cut sound."],
        ],
      },
      {
        heading: "When the frames are not loaded",
        body: "Loading every frame is what takes the time and the memory. So when nothing is wired to `video_frames` and the loading controls are left as they are, the node skips it: it reads the size, the frame rate and the number of frames, and passes the file on through `video`. Wire `video_frames` later and the next run loads them. Nothing to switch on. A few unusual files are loaded anyway, because their frames can only be counted that way.",
      },
      {
        heading: "Requirements",
        body: "Load Video reads frames with PyAV (or imageio as a fallback) and gets audio with ffmpeg. Most ComfyUI setups already have these, so usually there is nothing to install. If you ever see a 'video reader' message, install PyAV: in ComfyUI Manager use its pip install option and enter `av` (portable Windows: run `python_embeded\\python.exe -m pip install av` in your ComfyUI folder).",
      },
    ],
    footer: "Pairs with Save Mp4 Pixaroma; video_frames and audio wire straight across, or just the one video wire.",
  },

  "PixaromaLoadVideoFrame": {
    title: "Load Video Frame Pixaroma",
    tagline: "Load a video and pick one exact frame to use as an image. Like a Load Image node, but for video.",
    sections: [
      {
        heading: "What it does",
        body: "Loads a video and pulls out a single frame you choose, then sends it on as an image. Use it when you want one still picture from a clip without exporting the frame in another program first.\n\nThe frame you pick shows in a preview right on the node, and it reads the video's frame count for you so the slider knows how far it can go.",
      },
      {
        heading: "How to pick a frame",
        bullets: [
          "Click `choose video to upload` to add a file, or pick one from the dropdown.",
          "Drag the slider under the preview to scrub to any spot. The preview updates as you drag.",
          "Use the `◀` and `▶` buttons to step exactly one frame back or forward for a pinpoint choice.",
          "Or type the exact frame number in the `frame` box above the preview.",
        ],
      },
      {
        heading: "Good to know",
        bullets: [
          "The frame number is 0-based, so `frame 0` is the very first frame.",
          "If you enter a number past the end of the video, the last frame is used.",
          "The preview is a quick guide; the frame the node sends out is always exact. On heavy phone videos (HEVC) the preview can lag a little, same as the Load Video node.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The frame you picked, as an image."],
          ["mask", "A blank mask that matches the frame, so it fits the same slots as Load Image."],
          ["frame_count", "How many frames the whole video has."],
          ["fps", "Frames per second of the video."],
          ["width / height", "Frame size in pixels."],
        ],
      },
      {
        heading: "Requirements",
        body: "Reads frames with PyAV (or imageio as a fallback). Most ComfyUI setups already have these. If you ever see a 'video reader' message, install PyAV: in ComfyUI Manager use its pip install option and enter `av` (portable Windows: run `python_embeded\\python.exe -m pip install av` in your ComfyUI folder).",
      },
    ],
    footer: "For loading a whole clip as a batch of frames instead, use Load Video Pixaroma.",
  },

  "PixaromaFirstLastFrame": {
    title: "First Last Frame Pixaroma",
    tagline: "Takes the very first and the very last frame out of a video, as two images.",
    sections: [
      {
        heading: "What it does",
        body: "Give it a video and it hands you back two pictures: the frame the video starts on and the frame it ends on. Wire either one into Save Image to keep it.\n\nThe reason most people want this is to carry on from where a clip ended. Render a video, take its last frame, use that as the starting picture for the next video, and the two clips join up. Repeat that and you can build a long scene out of short ones.",
      },
      {
        heading: "Which input to use",
        body: "There are two inputs because ComfyUI has two different kinds of video travelling on wires, and they do not fit the same slot. Connect whichever one you have. You never need both.",
        defs: [
          ["video_frames", "For a batch of frames. This is what Load Video Pixaroma gives you from its `video_frames` output. Any image batch works here, including the frames coming out of a video model before they are saved."],
          ["video", "For ComfyUI's own video type, the purple `VIDEO` wire. This is what its Load Video node gives you."],
        ],
      },
      {
        heading: "Good to know",
        bullets: [
          "If you connect both inputs, `video_frames` is the one that gets used.",
          "Reading a video file only costs the two frames it needs, so pointing this at a long clip does not fill your memory with the whole thing.",
          "If you wire in a single picture instead of a batch, both outputs give you that same picture. Nothing breaks.",
          "The frames come out exactly as they are in the video. Nothing is resized, cropped or recoloured.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["first_frame", "The frame the video opens on."],
          ["last_frame", "The frame the video ends on. This is the one to feed into your next video when you want the clips to join up."],
        ],
      },
    ],
    footer: "To pick any frame in the middle rather than the two ends, use Load Video Frame Pixaroma.",
  },

  "PixaromaImageResize": {
    title: "Image Resize Pixaroma",
    tagline: "Resize an image (and its mask) mid-workflow using a set of smart resize modes.",
    sections: [
      {
        heading: "What it does",
        body: "Applies one of eight resize modes to the wired image and its optional mask, then outputs the result with its final pixel dimensions. You can also wire a width, height, or longest-side value from another node to drive the size automatically.",
      },
      {
        heading: "Resize modes",
        defs: [
          ["Off", "Passes the image through unchanged."],
          ["Max megapixels", "Scales down so the image does not exceed a total pixel count. Uses 1 MP = 1024x1024 to stay aligned with standard AI sizes."],
          ["Longest side", "Scales so the longer edge hits the number you set. Works for portrait or landscape without picking an axis."],
          ["Scale by", "Multiplies both dimensions by a factor (2.0 doubles, 0.5 halves)."],
          ["Fit inside", "Fits the image inside a W x H box while keeping the whole image visible and the aspect ratio intact."],
          ["Crop to fill", "Scales and center-crops so the image completely fills a W x H box. Edges may be trimmed."],
          ["Match aspect ratio", "Resizes to a chosen preset ratio, either cropping or padding."],
          ["Pad", "Adds a colored border to reach the target size. The padded area becomes white in the mask (the inpaint region)."],
        ],
      },
      {
        heading: "Wiring a target size",
        body: "Connect a value to `width`, `height`, or `longest_side` from another node (e.g. Resolution Pixaroma) to drive the size. Wire only width or only height for an aspect-preserving scale. Wire both for an exact box. `longest_side` takes priority when connected.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The resized image."],
          ["mask", "The resized mask. In Pad mode the added border is white. If you leave the mask input empty and the picture already has a see-through background, that transparency comes out here instead of being lost."],
          ["width", "Final output width in pixels."],
          ["height", "Final output height in pixels."],
          ["longest_side", "The longer of the output width and height."],
        ],
      },
      {
        heading: "Pictures with a see-through background",
        body:
          "If you feed in a picture whose background has been removed, wire the mask output along with the image into Join Image with Alpha, and you get the cut-out back at the new size, ready to save as a transparent PNG.\n\n" +
          "You do not need to wire anything into the mask input for this: when that input is empty, the picture's own transparency is used, and it is cropped and resized exactly the same way the picture is. If you do wire a mask in, yours is used instead.\n\n" +
          "The image output itself always stays a normal picture, on purpose. Transparency travels in the mask in ComfyUI, and a picture carrying a see-through channel cannot be fed to a sampler: it stops the run with an error. Keeping the two apart means this node fits anywhere.",
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["The mode chips", "Off, Max MP, Longest side, Scale by, Fit inside, Crop to fill, Match ratio and Pad. Pick how the image is resized."],
          ["Snap", "Rounds the final width and height to a multiple of 8, 16, 32 or 64, which most models prefer."],
          ["Resample", "How the pixels are recalculated when scaling. Auto suits almost everything."],
          ["Upscaling", "Whether the image is allowed to grow beyond its original size."],
          ["Fill and Crop", "In Crop to fill: Fill scales to cover then trims, Crop takes a piece at original size with no scaling."],
          ["The anchor grid", "Which part of the picture to keep when something has to be trimmed."],
        ],
      },
    ],
  },

  "PixaromaResizeCrop": {
    title: "Resize Crop Pixaroma",
    tagline: "Force an image to an exact width and height by crop-to-fill - no stretching, no letterboxing.",
    sections: [
      {
        heading: "What it does",
        body: "Scales the image so it completely fills the target box, then crops the overflow from the center. The result is always exactly the width and height you set. Smaller images are scaled up to fill. Great for forcing image or video frames to a fixed size like 512x896 or 704x1280.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire an image into `image`.",
          "Type the size into the `width` and `height` fields, or wire a number into them from another node (e.g. Resolution Pixaroma or a Number node).",
          "The fields default to 1024 x 1024. The up/down arrows step by 8 since AI/video sizes are usually multiples of 8, but you can type any exact value.",
          "Optionally wire a `mask` - it gets cropped to the same size.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The cropped image, exactly width x height pixels."],
          ["mask", "The cropped mask, matching the output size (blank when no mask is wired in)."],
          ["width", "The output width in pixels."],
          ["height", "The output height in pixels."],
        ],
      },
    ],
    footer: "Need to scale without cropping, fit inside a box, or pad instead? Use Image Resize Pixaroma, which has all eight resize modes.",
  },

  "PixaromaPortraitLandscape": {
    title: "Portrait Landscape Pixaroma",
    tagline: "Flip a width and height between portrait (tall) and landscape (wide) with one click.",
    sections: [
      {
        heading: "What it does",
        body: "Takes two dimensions and outputs them in the orientation you choose. Click Portrait and the smaller number becomes the width (a tall image); click Landscape and the larger number becomes the width (a wide image). One node replaces keeping two WH nodes and a switch just to flip orientation.",
      },
      {
        heading: "How to use",
        bullets: [
          "Enter your two sizes in the width and height fields, or wire them in from another node (e.g. WH Pixaroma or Resolution Pixaroma).",
          "Click Portrait or Landscape - the active one lights up orange.",
          "Wire the width and height outputs into your Empty Latent (or anywhere a size is needed).",
          "The order you type the two numbers does not matter: Portrait always gives the tall arrangement, Landscape the wide one.",
        ],
      },
      {
        heading: "Rounding sizes to a step",
        body:
          "Models are usually fussy about sizes, wanting them in steps of 8, 16, 32 or 64. The small "
          + "button at the top left of the node sets that. Click it to step through Off, 8, 16, 32 and "
          + "64, and back to Off.\n\n"
          + "When a step is set, both numbers are rounded to the NEAREST one before they go out, so at "
          + "64 a width of 900 leaves as 896. It never rounds down to nothing: the smallest you can get "
          + "is one step. Off sends your numbers exactly as typed.\n\n"
          + "Each node keeps its own step, so one workflow can hold several set up differently. The "
          + "gear beside the button opens the same choice as a row of buttons, along with the node's "
          + "colour.\n\n"
          + "Beside the gear the node shows the size it will actually send, like `896x1312`, and it "
          + "updates as you change the step, flip the orientation or edit the numbers, so you can see "
          + "the result before you run. If a size is coming in from a wire it says 'from input' "
          + "instead, because the value is only known once the workflow runs.",
      },
      {
        heading: "Outputs",
        defs: [
          ["width", "The output width. Portrait = the smaller of your two numbers, Landscape = the larger."],
          ["height", "The output height. Portrait = the larger of your two numbers, Landscape = the smaller."],
        ],
      },
    ],
    footer: "Need two genuinely different sizes (not just the same numbers swapped)? Use Switch WH Pixaroma instead, which picks between two separate width/height pairs.",
  },

  "PixaromaRemoveBackground": {
    title: "Remove Background Pixaroma",
    tagline: "Cut out the foreground from an image using a BiRefNet AI model.",
    sections: [
      {
        heading: "What it does",
        body: "Runs a BiRefNet model over the image and returns a cutout with a transparent background (RGBA), plus a foreground mask and an inverted mask - all three in one pass.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire an image into `image` and pick a model from the `model` dropdown.",
          "Models live in `ComfyUI/models/background_removal/`, and in any `background_removal` folder you have added to `extra_model_paths.yaml` - so a shared-models install can keep them on another drive.",
          "If the dropdown is empty, download a model from HuggingFace first. Pick the empty entry and run, and the error names every folder that was searched.",
          "Filenames containing `matt` or `hr` preprocess at 2048px - better for hair and fine edges. Others use 1024px.",
          "Connect the cutout `image` for compositing, `mask` for inpainting (white = kept foreground), or `inverted_mask`.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The cutout in RGBA - the background is fully transparent."],
          ["mask", "Foreground mask: white where the subject was kept."],
          ["inverted_mask", "Background mask: the foreground mask flipped."],
        ],
      },
    ],
    footer: "Common models: `birefnet.safetensors` (standard), `birefnet-hr.safetensors` (high-res), `birefnet-matting.safetensors` (best for hair / fur), `birefnet_v2_dis5k_bf16.safetensors` (BiRefNet v2, fine detail like hair strands and wires; needs ComfyUI 0.48 or newer).",
  },

  "PixaromaPauseImage": {
    title: "Pause Image Pixaroma",
    tagline: "Pause your workflow mid-run to review an image before the expensive part runs.",
    sections: [
      {
        heading: "What it does",
        body: "Acts as an inline gate on any IMAGE wire. Drop it between an image source (e.g. a KSampler) and expensive downstream work (an upscale, a second pass). In Pause mode only the upstream runs and the image is shown; you then decide whether to continue.",
      },
      {
        heading: "The three modes",
        defs: [
          ["Pause", "Run stops here. The image is shown and a snapshot is saved. The downstream does not run yet."],
          ["Continue", "The upstream is skipped and the saved snapshot is fed downstream. Use this after reviewing, so only the cheaper downstream work runs."],
          ["Pass", "The whole workflow runs end to end, as if this node were not there."],
        ],
      },
      {
        heading: "How to use",
        bullets: [
          "Wire your image source into `image` and wire the output onward.",
          "Set the toggle to `Pause` and click Run. Review the image.",
          "Switch to `Continue` and click Run again - only the downstream runs, fed from the image you saw.",
          "Use `Regenerate` to roll a fresh image at the same point.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The image continuing downstream: the live input in Pause/Pass, or the saved snapshot in Continue."],
        ],
      },
    ],
  },

  "PixaromaPauseText": {
    title: "Pause Text Pixaroma",
    tagline: "Pause your workflow to read and fix a piece of text before the rest runs.",
    sections: [
      {
        heading: "What it does",
        body: "Acts as an inline gate on any text wire. Made for text that comes from a language model, where you have no control over the exact words. Drop it between your text source and the rest of the workflow. In Pause mode the run stops here and shows the model's text; you edit it, then only the downstream runs, fed the words you approved.",
      },
      {
        heading: "The three modes (the toggle)",
        defs: [
          ["Pause", "Run stops here and shows the model's text so you can edit it. Press Continue to make one image from it. The downstream does not run until you continue."],
          ["Pass", "The whole workflow runs end to end with the model's text untouched, as if this node were not there. Each Run writes a fresh prompt. Any edit you made is replaced."],
          ["Keep", "The model is skipped and your current text is reused. Click Run again and again for more images of the same prompt, each with a new seed. Fast, and your text is never lost. You can still tweak the text and it stays kept."],
        ],
      },
      {
        heading: "The buttons",
        defs: [
          ["Continue / Run", "The main button. In Pause mode it reads Continue: skip the model and send your edited text downstream to make one image. In Keep mode it reads Run: make a new image with the current text (same as the top Run button)."],
          ["Regenerate", "Get fresh text: it finds the node making the text upstream and rolls its seed, so you get a different prompt. Works in Pause mode; it's greyed out in Keep (where the text is being reused - switch to Pause to get a new prompt)."],
          ["Revert", "The arrow in the box header - put the model's original text back."],
        ],
      },
      {
        heading: "How to use",
        bullets: [
          "Wire your text source (an LLM / prompt node) into `text` and wire the output onward.",
          "Set the toggle to `Pause` and click Run. Read the text, fix it in the box, press `Continue`.",
          "To make many images of the same prompt: flip the toggle to `Keep`, then click Run as often as you like. The prompt stays; only the image changes.",
        ],
      },
      {
        heading: "Good to know",
        bullets: [
          "A fresh Run in Pause replaces the box with the model's new text; your edit is kept across Continue and across save and reload.",
          "In Keep mode, each new image needs your image sampler's seed set to randomize - that is what makes each Run different.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["text", "The text continuing downstream: the model's text in Pause/Pass, or your edited text in Continue."],
        ],
      },
    ],
  },

  "PixaromaSwitch": {
    title: "Switch Pixaroma",
    tagline: "Route one of many wired inputs to a single output by clicking a row.",
    sections: [
      {
        heading: "What it does",
        body: "Accepts up to 32 wired inputs of any type (MODEL, CLIP, IMAGE, STRING, AUDIO, and so on) and passes exactly one of them through to the output unchanged. You choose which row is active by clicking it on the node. Only the active row's upstream branch runs - the others are skipped.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire upstream nodes into the rows. A new empty row appears as you fill each one.",
          "Click anywhere on a row to make it active (the orange highlight marks it).",
          "Double-click a row's name to rename it, so you remember what each input is. A single click only activates the row, so you will not change a label by accident. (In the new node interface, click into the name field to rename.)",
          "Disconnect a wire to remove its row.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["output", "The value from the active row, passed through unchanged. The output type adapts to whatever is connected."],
        ],
      },
      {
        heading: "The controls on the node",
        defs: [
          ["The toggle", "Click the oval beside a wired row to send that one through. Only one row can be on at a time."],
          ["The row name", "Click a row to make it the active one. Double-click its name to call it something of your own."],
        ],
      },
    ],
  },

  "PixaromaSwitchWH": {
    title: "Switch WH Pixaroma",
    tagline: "Toggle between two width/height pairs with one click.",
    sections: [
      {
        heading: "What it does",
        body: "Takes two pairs of width and height values (A and B) and passes one pair to the output. Click `A` or `B` on the node to choose. Useful for flipping between a source image's native size and a chosen resolution without rewiring.",
      },
      {
        heading: "How to use",
        bullets: [
          "Wire a width/height pair (e.g. from Load Image Pixaroma) into `width_a` and `height_a`.",
          "Wire a second pair (e.g. from Resolution Pixaroma) into `width_b` and `height_b`.",
          "Click `A` or `B` to pick which pair flows out.",
          "Always wire both width and height for a side.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["width", "The width from the active source."],
          ["height", "The height from the active source."],
        ],
      },
    ],
  },

  "PixaromaSwitchSource": {
    title: "Switch Source Pixaroma",
    tagline: "Flip a whole set of wires between two setups (A and B) with one toggle.",
    sections: [
      {
        heading: "What it does",
        body: "Each row has an A input and a B input and one output. A single A/B toggle picks which side feeds every row at once. Designed for swapping an entire pipeline in one click - for example switching between local models and API nodes without touching individual wires. Only the chosen side runs.",
      },
      {
        heading: "How to use",
        bullets: [
          "Set the number of rows you need using the `Rows` field.",
          "Wire your first setup into the A inputs (`a_1`, `a_2`, ...) and your second into the B inputs.",
          "Click `A` or `B` to choose which bank runs.",
          "Click an output label to rename it for the row.",
          "`Allow empty` leaves a row blank when its active side has no wire; `Show error` raises a clear error instead.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["output_1 ... output_N", "Each row's output carries its A or B input, depending on the active toggle."],
        ],
      },
      {
        heading: "The controls on the node",
        defs: [
          ["Rows", "How many A and B pairs the node shows, from 1 to 16."],
          ["A", "Sends every row through its A input. Use it to swap the whole node to one setup."],
          ["B", "Sends every row through its B input, the other setup."],
          ["Allow empty", "Leaves an output blank instead of erroring when the active side of a row has no wire."],
          ["Show error", "Warns when the active side is empty but the other side is wired, which usually means the wrong bank."],
          ["The output names", "Click one to give that row a name of your own instead of the type name."],
        ],
      },
    ],
  },

  "PixaromaMuteSwitch": {
    title: "Mute Switch Pixaroma",
    tagline: "Toggle whole workflow branches on and off with per-scene switches.",
    sections: [
      {
        heading: "What it does",
        body: "Wire the last node of each branch (usually a KSampler) into a row. Clicking a row's switch skips or enables that branch on the next Run. Useful for workflows with several scenes or style variants where you only want to render a subset at a time.\n\nOnly the node you wired into the row greys out on the canvas. Everything feeding just that node is skipped along with it, because ComfyUI never runs anything the result no longer needs. That is why the row wants the LAST node of a branch rather than the first.",
      },
      {
        heading: "Mode buttons",
        defs: [
          ["Single / Multi", "Single is like a radio button - exactly one scene runs. Multi lets any combination run together."],
          ["Mute / Bypass", "Mute means an off scene does not run at all. Bypass means each node passes its input through unchanged."],
        ],
      },
      {
        heading: "How to use",
        bullets: [
          "Wire the last node of each branch into a row (`input_1`, `input_2`, ...).",
          "Click a row's switch to toggle it on (orange) or off (grey).",
          "Rename a row by clicking its label.",
          "Right-click the node for `Enable all rows` / `Disable all rows` shortcuts in Multi mode.",
        ],
      },
      {
        heading: "Outputs",
        defs: [
          ["out", "A phantom pass-through used only to chain Mute Switches together. Carries no real data - do not wire it into regular nodes."],
        ],
      },
    ],
  },

  "PixaromaResolution": {
    title: "Resolution Pixaroma",
    tagline: "One-click resolution picker for AI image sizes, with ratio chips, snap, custom ratios, and math.",
    sections: [
      {
        heading: "What it does",
        body: "Shows a grid of aspect-ratio chips (1:1, 16:9, 9:16, 2:1, 3:2, 2:3, 4:3, 3:4, 4:5). Click a ratio to see its most popular sizes, then click a size to set it. Outputs `width` and `height` as integers for any size input, plus an empty `latent` at that size.",
      },
      {
        heading: "The latent output",
        body: "The latent is the same as ComfyUI's Empty Latent Image, so you can wire it straight into the KSampler and skip that node. It works for image models: SD 1.5, SDXL, SD3, Flux, Flux 2, Qwen Image and others, because the KSampler adapts it to the model.\n\nThat adapting step is in ComfyUI's own samplers (KSampler, SamplerCustomAdvanced). Some samplers from other packs (Easy-Use, Impact Pack) skip it, so with Flux 2, Qwen Image 2.1 and similar models the picture comes out twice the size. With those samplers, wire `width` and `height` into the model's own latent node.\n\nThe `batch` box on the same line as the latent output sets how many pictures one Run makes, from 1 to 64: click `+` or `-`, or click the number and type. It only changes the latent; `width` and `height` stay the same.\n\nFor video models, wire `width` and `height` into that model's own latent node instead. For Flux 2, a size that is a multiple of 16 gives exactly the same size as its own latent node.",
      },
      {
        heading: "Modes",
        defs: [
          ["Preset", "Pick a ratio chip, then a preset size for that ratio. Covers SDXL, AI video, and social media sizes."],
          ["Normal / Big", "The switch on the same line as the width output picks which sizes the ratio chips show. Normal: the usual sizes, up to about 4 MP. Big: about 4 to 17 MP, every side a multiple of 32, from 2K and 4K up to the 16 MP sizes of MiniMax H3 Image (4096 x 4096, 5472 x 3072, 4736 x 3552)."],
          ["Custom Ratio", "Type any W:H (such as 21:9) and get auto-computed AI-friendly sizes. Sizes stay between 64 and 8192: when one side would go past that, both sides shrink or grow together, so the ratio holds."],
          ["Custom Resolution", "Type exact pixel dimensions, from 64 to 8192 (16 MP pictures such as 5472 x 3072 fit). Math expressions like `1024+128` or `512*2` work in the W and H fields."],
        ],
      },
      {
        heading: "Snap",
        body: "In the two Custom modes, the `8`, `16`, `32` and `64` buttons round the width and height to that multiple (VAE-friendly). 16 is the default.",
      },
      {
        heading: "Outputs",
        defs: [
          ["width", "Chosen width in pixels."],
          ["height", "Chosen height in pixels."],
          ["latent", "An empty latent at this size, as many pictures as the batch box beside it says. Wire it into the KSampler's latent_image."],
        ],
      },
    ],
  },

  "PixaromaNumber": {
    title: "Number Pixaroma",
    tagline: "One number field that outputs the same value as both INT and FLOAT.",
    sections: [
      {
        heading: "What it does",
        body: "Type a number once and get two outputs: `int` (rounded to the nearest whole number) and `float` (kept with decimals). Handy when one downstream node needs an integer and another needs a decimal from the same value. The field accepts whole numbers, decimals, and math like `1024+64` or `512*2`.",
      },
      {
        heading: "Outputs",
        defs: [
          ["int", "The value rounded to the nearest whole number."],
          ["float", "The value as-is, with decimals preserved."],
        ],
      },
    ],
  },

  "PixaromaWH": {
    title: "WH Pixaroma",
    tagline: "Two number fields for width and height, passed straight through as outputs.",
    sections: [
      {
        heading: "What it does",
        body: "A minimal node with just a `width` and `height` field. Type the size you want and the values come out the other side. Pair it with Switch WH Pixaroma to toggle between a typed size and a size coming from another node.",
      },
      {
        heading: "Outputs",
        defs: [
          ["width", "The width you typed, in pixels."],
          ["height", "The height you typed, in pixels."],
        ],
      },
    ],
  },

  "PixaromaTextOverlay": {
    title: "Text Overlay Pixaroma",
    tagline: "Adds a styled text layer on top of an image, with a fullscreen editor for precise placement.",
    sections: [
      {
        heading: "What it does",
        body: "Draws a single block of styled text over the input image. Configure font, size, weight, italic, alignment, line height, letter spacing, color, opacity, rotation, position, and an optional background bar on the node panel. Click `Open Text Editor` for a fullscreen canvas where you can drag the text to move it, drag a corner to scale, drag the handle to rotate, use snap guides, or align to canvas edges.",
      },
      {
        heading: "Inputs",
        defs: [
          ["image", "Required image to draw the text on. A transparent picture (for example from Qwen Image 2.1 or Ming Image) stays transparent, with the text drawn over it."],
          ["text", "Optional wire from any STRING source. When connected it replaces whatever text is typed on the panel (the box greys out as a reminder)."],
        ],
      },
      {
        heading: "Using your own fonts",
        body: "Put your `.ttf` or `.otf` files in `ComfyUI/models/fonts`, then click the `↻` button at the top of the font list to pick them up without restarting. They appear under `Custom`. The full details are on the Add your own fonts page.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The input image with your text drawn on top."],
        ],
      },
    ],
    footer: "Vertical text direction is supported via the `Horizontal | Vertical` toggle in the panel.",
  },

  "PixaromaTextWatermark": {
    title: "Text Watermark Pixaroma",
    tagline: "Stamps a styled text watermark at a fixed anchor on every image in a batch.",
    sections: [
      {
        heading: "What it does",
        body: "Adds a text watermark to an image or a whole batch. Unlike Text Overlay there is no fullscreen editor - you configure everything on the node panel and click Run. Position is set by choosing one of nine anchor points (a corner, edge midpoint, or center) plus a margin inset, so the watermark lands in the same relative spot on every image regardless of its size.",
      },
      {
        heading: "Size mode",
        body: "Switch between `px` (a fixed pixel size) and `% width` (a percentage of each image's width). Percentage mode keeps the watermark visually the same across a batch of mixed resolutions.",
      },
      {
        heading: "Inputs",
        defs: [
          ["image", "Image or batch to stamp the watermark onto. A transparent picture (for example from Qwen Image 2.1 or Ming Image) stays transparent, with the watermark drawn over it."],
          ["text", "Optional wire from any STRING source. When connected it replaces the panel text (the box greys out)."],
        ],
      },
      {
        heading: "Using your own fonts",
        body: "Put your `.ttf` or `.otf` files in `ComfyUI/models/fonts`, then click the `↻` button at the top of the font list to pick them up without restarting. They appear under `Custom`. Handy for stamping a signature or brand font. The full details are on the Add your own fonts page.",
      },
      {
        heading: "Outputs",
        defs: [
          ["image", "The input image(s) with the watermark drawn on top."],
        ],
      },
    ],
    footer: "Vertical text direction is supported via the `Horizontal | Vertical` toggle.",
  },

  "NotifyPixaroma": {
    title: "Notify Pixaroma",
    tagline: "Plays a sound when the workflow reaches this node, and times how long the run took to get there.",
    sections: [
      {
        heading: "What it does",
        body: "Drop one at the end of a workflow to hear when rendering is done, or branch one off any node to get an audio alert at a checkpoint. Useful when you are in another tab or app while ComfyUI runs. Every Run it also measures how long the workflow took to REACH this node and shows that time on the node face. The sound fires every Run even when upstream is cached.",
      },
      {
        heading: "The checkpoint timer",
        body: "The clock starts the moment you click Run and stops when this node is reached, so it answers 'how long did it take to get this far'. One node at the end gives you the whole run; branch several through the graph and the gaps between their times are the per-segment times.\n\nTiming does not depend on the sound. The time is still recorded when this node's `enabled` toggle is off and when the master mute is on, so you can time a workflow in complete silence.",
      },
      {
        heading: "Reading the node face",
        body: "The clock row shows the last time as minutes : seconds . milliseconds (for example `02:47.318`), switching to hours : minutes : seconds . milliseconds if a run goes past an hour. It reads `--:--.---` until the first Run, and `timer off` when Record time is unticked for this node. A mute marker appears in the row whenever the ding will not play, whether that is this node's own toggle or the master mute - so a silent node never looks like a working one. The small arrow on the RIGHT of the clock row folds the node down to just the clock; click it again to bring the sound controls back.",
      },
      {
        heading: "Notify time history",
        body: "Right-click the node and pick `Notify time history` to see the last 10 times THIS node was reached, newest first. Each line shows the label (or the sound name if you left the label blank) and the time of day it ran, next to how long the workflow took to reach here, and the fastest one is marked with a lightning bolt. You can copy a single line, export the whole list as a text file, or clear it.\n\nEvery Notify node keeps its own separate list, so a workflow with several checkpoints gives you one history per checkpoint rather than one shared pile.",
      },
      {
        heading: "Settings (right-click the node)",
        defs: [
          ["Collapse / Expand", "Folds the node down to just the clock, or brings the sound controls back. The same thing the arrow on the clock row does."],
          ["Record time", "Turns the checkpoint timer on or off for this one node. While it is off the clock reads `timer off` and nothing is added to this node's history. The sound is unaffected."],
          ["Notify time history", "Opens this node's list of the last 10 times, with Copy, Export .txt, and Clear."],
          ["Mute all Notify sounds", "The master mute: no Notify node plays a sound, in any workflow. It is the same switch as the one in this node's own settings, so flipping either one flips both. Checkpoint timers keep recording while it is on."],
        ],
      },
      {
        heading: "Where the times are kept",
        body: "The recorded times are stored on THIS machine, not inside the workflow. Sharing or exporting a workflow never carries your times along with it, and whoever opens it starts with an empty list. Duplicating a Notify node also starts a fresh list rather than inheriting the original's. The times are remembered between sessions, so they are still there after you reload the page or restart ComfyUI.",
      },
      {
        heading: "Good to know",
        bullets: [
          "A Notify node inside a SUBGRAPH does not record a checkpoint time - the sound still plays, but nothing lands on the clock or in the history. Put it in the main graph to time it.",
          "A cached re-run shows a near-zero time. Nothing upstream had to be recomputed, so there was genuinely nothing to wait for.",
          "The time is measured in your browser, from the start of the Run to the moment this node reports back.",
        ],
      },
      {
        heading: "Inputs",
        defs: [
          ["any", "Wire any node output here. The data passes through untouched - this node only listens for when it is reached."],
          ["enabled", "Per-node mute switch. Turn it off to silence just this node. The checkpoint timer keeps recording."],
          ["sound", "Which sound to play. Lists every `.mp3`, `.wav`, and `.ogg` in the `assets/sounds/` folder. Add your own there (then restart ComfyUI)."],
          ["volume", "Playback volume from 0 (silent) to 100 (full)."],
          ["label", "Optional name shown in the browser console when the node fires, and used to name this node's rows in the time history. Helpful with several Notify nodes in one workflow."],
        ],
      },
    ],
    footer: "The `Preview` button plays the sound now, ignoring the toggles. The on and off switch for every Notify node lives in this node's own settings, opened with the gear button on the node toolbar, or by right-clicking the node.",
  },

  "PixaromaReferenceNode": {
    title: "Reference Node",
    tagline: "An internal test node used while building Pixaroma. It has no use in a normal workflow.",
    sections: [
      {
        heading: "What it does",
        body: "An internal example node used during development to test the custom DOM widget pattern. It outputs a STRING and is not useful in regular workflows.",
      },
    ],
  },

  "Pixaroma_VueReferenceNode": {
    title: "Pixaroma Vue Reference Node",
    tagline: "An internal test node used while building Pixaroma. It has no use in a normal workflow.",
    sections: [
      {
        heading: "What it does",
        body: "An internal example node used during development to test the Nodes 2.0 (Vue) API. It inverts an input image as a demo and is not useful in regular workflows.",
      },
    ],
  },

  "PixaromaVersionCheck": {
    title: "Version Check Pixaroma",
    tagline: "Shows your ComfyUI, frontend, node renderer, and Pixaroma version numbers in one place.",
    sections: [
      {
        heading: "What it does",
        body: "Displays four lines: ComfyUI backend version, ComfyUI frontend version, which node interface is active (`Nodes 2.0` or `Legacy`), and the installed Pixaroma version. Click `Copy` to copy all four as plain text for a bug report. Click the `Node UI` row to switch renderers (the page reloads). Click `Refresh` for a hard cache-clearing reload.",
      },
      {
        heading: "Spotting an out-of-date browser cache",
        body: "After an update the browser sometimes keeps running the OLD cached version of the nodes even though the files on disk are already new. This node compares the version the browser actually loaded against the version on disk. If they differ, the `Pixaroma` line turns orange and a warning tells you to press `Ctrl+Shift+R`. This catches the sneaky case where everything looks updated but the browser is still running old code, which can make workflows behave strangely or fail. The `Copy` text includes the warning too, so a pasted bug report shows it.",
      },
      {
        heading: "If Ctrl+Shift+R does not clear it",
        body: "Some browsers cache very stubbornly. To force a clean reload:",
        bullets: [
          "Press `F12` to open the developer tools.",
          "Click the `Network` tab.",
          "Tick the `Disable cache` checkbox at the top of that tab.",
          "Keep the tools open and refresh the page (`Ctrl+Shift+R` / `Cmd+Shift+R`).",
        ],
      },
      {
        heading: "The buttons on the node",
        defs: [
          ["Node UI", "Shows which node renderer you are on, and switches between them. The page reloads to rebuild every node."],
          ["Copy", "Copies all the version lines as text, ready to paste into a question."],
          ["Refresh", "Clears the cache and reloads. For a guaranteed refresh use Ctrl+Shift+R instead."],
        ],
      },
    ],
    footer: "No inputs, no outputs, no work on Run - it is a pure info panel.",
  },
  "PixaromaH3LongVideo": {
    title: "H3 Long Video Pixaroma",
    tagline: "Make a MiniMax H3 video LONGER than 15 seconds (30 seconds, a minute or more) in one run, with no joins.",
    sections: [
      {
        heading: "When to use it",
        body: "Only when your MiniMax H3 video is longer than about 15 seconds, for example a whole song or a long talk with H3 Audio Sync.\n\nFor a video of 15 seconds or less you do not need it. If it is on the wire anyway, nothing changes: the video is made in one piece as usual.",
      },
      {
        heading: "What it does",
        body: "MiniMax H3 was trained on clips of up to about 15 seconds. Longer videos used to mean making several clips and joining them, and every join showed: the next clip came out a little darker and softer, which you see as a flash and a drop in quality.\n\nThis node makes the whole video as ONE piece instead. On every step the model looks at it in overlapping windows of about 10 seconds, each with its own part of your song, and the windows are blended where they overlap. Because every window is worked on at every step, they agree with each other all the way through, so there is nothing to join.\n\nIt is also lighter and faster than one long run. A minute at 480x864 took 4.5 minutes instead of 9.4 on a 4090, and with 12 GB of graphics memory free it ran at the same speed, while one long run of a minute could not even finish its first step.",
      },
      {
        heading: "Where it goes",
        body: "On the MODEL wire, after your LoRAs and BEFORE H3 Audio Sync: model, then H3 Long Video, then H3 Audio Sync, then the sampler. In that order Audio Sync can see the windows and skips its 15 second warning.\n\nThen make the video as long as you need: set the length on the latent node (or Duration Pixaroma) to the whole song, and cut the same length of song with Load Audio Pixaroma. Everything else in the workflow stays the same.\n\nOne run can be at most about 149 seconds: ComfyUI's own MiniMax H3 nodes stop at 3600 frames, which is 150 seconds at 24 fps, and refuse a longer length before the run starts. For a longer song, make it in parts (for example two of 88 seconds) and join them with Video Tools Pixaroma. The longest run we tested is one minute.",
      },
      {
        heading: "Example",
        body: "Open the EP41 workflow \"Minimax H3 - Audio Sync - Make a Picture Sing\". Add H3 Long Video Pixaroma between ModelAttentionBackend and H3 Audio Sync. In Duration Pixaroma open the gear and add 30 to the lengths, then click 30. In Load Audio Pixaroma pick a song that is at least 30 seconds long. Run: you get one 30 second singing video with no joins.",
      },
      {
        heading: "Window and overlap",
        body: "Window is how much of the video the model looks at at once. 10 seconds is the tested default and it held up best; 5 second windows worked too but drifted a little more in brightness. Overlap is how much two neighbouring windows share; 1.5 seconds is the tested default.\n\nBoth are snapped to H3's frame grid, so 10 becomes 10.12 and 1.5 becomes 1.62. A video no longer than one window is made in one piece exactly as without this node.",
      },
      {
        heading: "Tips",
        bullets: [
          "Use MiniMax H3 Reference to Video. Your picture reaches every window. With Image to Video's first frame, only the first window sees the picture.",
          "Use your real song or voice with H3 Audio Sync. Every window sings its own part of the track, so the sound has no seam at all.",
          "Each window leans a little toward the pose in your picture. A striking pose there, like a hand on the chest, can come back now and then in a long video (more at 480x864 than at 576x1024). A picture in a relaxed pose avoids it.",
          "Make sure your song is as long as the video. Where the track ends, H3 Audio Sync fills the rest with silence, and the character stops singing there.",
          "It makes new video from scratch. Running it over an upscaled low-resolution video does NOT sharpen it: H3 keeps a soft input soft.",
        ],
      },
    ],
    footer: "This node only works with MiniMax H3. On any other model it changes nothing.",
  },
  "PixaromaH3LatentUpscale": {
    title: "H3 Latent Upscale Pixaroma",
    tagline: "Makes a MiniMax H3 video bigger in latent form, so H3 can re-draw it in Full HD or 2K with new detail.",
    sections: [
      {
        heading: "What it does",
        body: "A MiniMax H3 video made small (for example 480 x 864) is quick and keeps the person well, but it is soft. This node enlarges the video's latent with a trained upscaler. H3 then re-draws the bigger latent in a few steps, and that re-draw is what adds the detail: skin, hair, fabric, metal.\n\nThe node alone makes the video bigger, not sharper. Always follow it with the re-draw.",
      },
      {
        heading: "Where it goes",
        body: "Your video, then VAE Encode with the H3 video VAE, then H3 Latent Upscale Pixaroma, then H3 Audio Sync with your clip's own sound, then the sampler that re-draws it.\n\nIt also takes the latent straight out of an H3 sampler, so a first pass can be enlarged without decoding it.",
      },
      {
        heading: "Width and height",
        body: "The new size in picture pixels, rounded to a multiple of 32 (H3 needs that). Keep the shape of your video: 1088 x 1920 is Full HD portrait, 1440 x 2560 is 2K portrait, 2560 x 1440 is 2K landscape.\n\nIt only makes a latent bigger and keeps its shape. A size smaller than the video on either side, or a different shape (a portrait size for a landscape video), stops the run with a message that names a size that fits. The same size hands the picture back unchanged.",
      },
      {
        heading: "Picture and sound",
        body: "A latent that holds picture and sound keeps its sound exactly as it was. A latent with only a picture (from VAE Encode) gets a silent sound part of the right length, so it can go straight on to H3 Audio Sync or a sampler.\n\nLock your clip's real sound with H3 Audio Sync before the re-draw. In our test the mouth followed the speech much more closely than with silence.",
      },
      {
        heading: "The model file",
        body: "Needs an H3 latent upscaler file in ComfyUI/models/latent_upscale_models: minimax_h3_latent_upscaler_3d_conv_v1 (bf16 or fp16) from the LBH-123-AI page on Hugging Face. Press R in ComfyUI after adding it so the list shows it.\n\nThe enlarging itself takes a few seconds on a 24 GB card (about 4 seconds for 5 seconds of video to 1088 x 1920). The model is loaded onto the graphics card only for that and handed back right after.",
      },
      {
        heading: "Where it comes from",
        body: "It is the 3D latent upscaler node from Comfyui_Minimax_h3_latent_Upscaler by LBH-123-AI (MIT licence). The math is the same, so the result matches the original node exactly with the same model file and size. You do not need that pack installed for this node.",
      },
    ],
    footer: "Works with MiniMax H3 latents only. Any other latent stops the run with a message.",
  },
  "Krea2EnhancerPixaroma": {
    title: "Krea2 Enhancer Pixaroma",
    tagline: "Makes a Krea 2 model follow your prompt more closely.",
    sections: [
      {
        heading: "What it does",
        body: "Krea 2 sometimes skips details you wrote in the prompt. This node makes the model lean harder on the prompt while it draws, so more of what you asked for ends up in the picture.\n\nIt does not change your prompt and needs no extra nodes or downloads. It changes nothing on disk either: it works on a copy of the model inside the run.",
      },
      {
        heading: "Where it goes",
        body: "On the MODEL wire: the Krea 2 model loader, then any LoRA loaders, then Krea2 Enhancer Pixaroma, then the sampler.",
      },
      {
        heading: "Strength",
        body: "0 does nothing. Higher values push harder on the prompt. Our Krea 2 workflows use 0.1 for most, and 0.5 for most of the extra pass and 2K ones. Try a few values with the same seed and keep the one you like.\n\nToo much can look overcooked, and it can change logos, brand names and lettering. If text in the picture comes out wrong, lower the strength or turn the node off.",
      },
      {
        heading: "Compare with and without",
        body: "Turn `enabled` off and Run with the same seed to see the picture without the enhancer, then turn it on again.",
      },
      {
        heading: "Where it comes from",
        body: "It is the ComfyUI-Krea2T-Enhancer node by capitan01R (MIT licence). Its author removed it from GitHub and the Comfy Registry in October 2026, so the Pixaroma Krea 2 workflows now use this copy. The math is the same, so the pictures match the original node with the same settings and seed.",
      },
    ],
    footer: "Works with Krea 2 models only. Any other model passes through unchanged.",
  },

  "SeamlessTilePixaroma": {
    title: "Seamless Tile Pixaroma",
    tagline: "Makes the picture repeat with no edge, every time.",
    sections: [
      {
        heading: "What it does",
        body: "A seamless pattern or texture has to join on all four sides: its right edge continues into its left edge, its bottom edge into its top edge. Newer models never learned that, so you only get it on a lucky seed.\n\nThis node changes the model and the VAE so the picture they make has no edge at all. It joins on every seed, with any prompt. Nothing downloaded, and the loaded models are not changed: it works on a copy inside the run.\n\nOn ComfyUI 0.49 or newer, Z-Image uses ComfyUI's own seamless wrap instead of ours, about half a second slower per picture. Ours left a faint cross where the tiles meet on flat materials like plain fabric; ComfyUI's does not. The other models keep ours, which is as good there and faster.",
      },
      {
        heading: "Where it goes",
        body: "Wire the model (after any LoRA loaders) and the VAE into it. Then use its model output in the KSampler and its vae output in VAE Decode. Both matter: the model makes a picture that joins, the VAE keeps the edge clean when it turns it into pixels. A normal VAE leaves a faint line. A node that rebuilds the VAE (VAE Compute Dtype, a MultiGPU VAE loader) goes before this node, never after it.\n\nAdd Seamless Preview Pixaroma after VAE Decode to see the repeat and get a PASS / FAIL check.",
      },
      {
        heading: "Tile",
        defs: [
          ["Both", "Joins in every direction. For patterns and textures."],
          ["Left and right", "Only the left and right edges join: a strip that repeats sideways, like a border or a panorama loop."],
          ["Up and down", "Only the top and bottom edges join."],
          ["Off", "The model and VAE pass through unchanged, to compare with and without."],
        ],
      },
      {
        heading: "Models and sizes",
        body: "Works with Krea 2, Z-Image, FLUX.2 Klein (4B and 9B), FLUX 3 Klein, SDXL and SD 1.5, text to picture. Any other model stops the Run with a message instead of silently making a picture that does not join. FLUX.2 [dev] shares Klein's design and runs too, but was not tested. Qwen Image 2.1 was tested and left out: its patterns joined but lost their big motifs.\n\nThe width and height must be multiples of 16 px (32 px for SDXL, 64 px for SD 1.5), or the Run stops and names a size that works. Krea 2 looks best at 1536 x 1536; at 1024 its motifs come out a little smaller and more regular. Z-Image, FLUX.2 Klein and FLUX 3 Klein are good at 1024.",
      },
      {
        heading: "Prompts",
        body: "The node makes the edges join, the prompt makes the picture worth repeating. Describe a flat, evenly spread pattern or a texture seen straight from above with flat light. Words like centered, vignette, depth of field or cinematic work against a repeat. AI Prompt Pixaroma has presets for this: \"Seamless pattern - prompt from an idea\" for any pattern or material, \"Seamless textile print\" for fabric and wallpaper prints, and \"Seamless game texture\" for floors, walls and panels in games and 3D. Type a few words (candy cane, oak wood, ditsy floral, sci-fi floor) and it writes the prompt. To get something like a pattern you already have, use \"Seamless pattern - prompt from an image\": wire in the picture (a print on a cushion or a dress works too) and type any changes, such as \"with cats\".\n\nThe hardest case is long straight diagonal stripes across the whole picture, like candy cane stripes: the edges still join, but the model may bend the stripes or shift them halfway to make them meet. Horizontal and vertical stripes, plaid, chevrons, waves and small angled motifs (tossed candy canes) come out clean.",
      },
      {
        heading: "Low memory",
        body: "If the card has too little memory for one VAE decode, ComfyUI decodes in tiles. The edges are then wrapped around before decoding: very close to seamless but not exact. The console says so, and Seamless Preview's check shows the result.",
      },
      {
        heading: "Licences and credit",
        body: "The picture is yours, but the model's licence still applies: Krea 2 is free for companies under US$1M a year, Z-Image is Apache-2.0, and the FLUX models each have their own licence, so read it before you sell what you make. The idea of snapping the position code to the tile follows the SpheRoPE paper (Hirschorn et al., 2026); the code is our own.",
      },
    ],
    footer: "Text to picture only. A video model, a reference image, area prompts or a tiled upscaler (Ultimate SD Upscale) are not supported yet.",
  },

  "SeamlessBorderPrepPixaroma": {
    title: "Seamless Border Prep Pixaroma",
    tagline: "Gets a border strip ready for painting a matching corner.",
    sections: [
      {
        heading: "What it does",
        body: "Seamless Tile set to Left and right makes border strips that repeat sideways. A frame also needs corners, and a corner has to join two strips at once: the top one on its right, the side one below it. This node finds the band in your strip and lays out a canvas for painting that corner: the corner square top-left, the strip running right from it, the strip turned down the side, and a mask.\n\nThe corner starts as a mitred join (45 degrees, like a picture frame). Denoise 1.0 paints a new corner; lower keeps it closer to the mitre.",
      },
      {
        heading: "Where it goes",
        body: "Put it after VAE Decode of your strip. Inpaint its canvas and mask with your usual setup (VAE Encode, Set Latent Noise Mask or InpaintModelConditioning, KSampler, VAE Decode) and a prompt for the corner, such as \"ornate corner piece of the same border\". Use the model WITHOUT Seamless Tile here, or the corner tries to join the bottom of the canvas. Then give the result and border_info to Seamless Border Kit Pixaroma.\n\nFor a mitred frame with no model, wire canvas straight into Seamless Border Kit.",
      },
      {
        heading: "Good to know",
        bullets: [
          "The band is found by itself, also on parchment, plaster or a wall that is a different colour above and below it. Wire report into Show Text: it says which rows became the band. If they are wrong, set band_top and band_bottom (its first and last row).",
          "When the band runs off the top or bottom of the strip picture, the report says so: that edge of the border is cut off, so make the strip again with another seed.",
          "outer_edge says which edge of the band faces out of the frame. Bottom turns the band upside down.",
          "repaint: Seam (the default) masks only a band along the corner's diagonal, so every band of the strip carries on round the corner and the model only redraws where they turn. seam_width sets how wide that band is. Corner repaints the whole corner square, for a separate corner block.",
          "corner_at: Mirror line (the default) turns the corner where the pattern mirrors itself, such as a motif's centre or a tile edge, so both halves of the corner match and a motif sits on the turn. The mitre alone often looks like a designed corner. Strip edge turns it at the strip's own left edge. The strips Kit outputs start at the same point, so every join still matches.",
          "In the prompt, describe the border's style and the corner, not a plain background: the model fills the masked area with whatever the prompt asks for. Words like diagonal, tiled or meet make it draw a line along the join; \"the pattern turns the corner smoothly and continuously, one ornate symmetrical ornament on the corner\" works well.",
          "Denoise about 0.8 paints an ornament on the turn. 0.9 and up can paint a bar along the diagonal; 0.7 stays close to the mitre.",
          "Keep the strip's full width: the width is one repeat.",
          "One strip at a time: pick one from a batch first.",
        ],
      },
    ],
  },

  "SeamlessBorderKitPixaroma": {
    title: "Seamless Border Kit Pixaroma",
    tagline: "Builds a whole frame from a strip and its corner.",
    sections: [
      {
        heading: "What it does",
        body: "Takes the inpainted canvas from Seamless Border Prep's setup, cuts out the corner and fades its last few pixels (blend) into both strips, so every join matches exactly whatever the model painted. The same corner is turned for all four corners, and the strip for all four sides, so the outer edge faces out all the way round.\n\nA batch of inpainted pictures gives one kit per picture, so you can paint several corners and keep the best.",
      },
      {
        heading: "Outputs",
        defs: [
          ["kit", "A 9-slice image: four corners and one repeat of each side. Save it as border.png."],
          ["css", "The CSS line for a box with this border, using border.png."],
          ["corner", "The top-left corner. Turn it 90 degrees clockwise for each next corner."],
          ["top_strip / side_strip", "One repeat of the top and the left side, for pattern brushes in Photoshop or Illustrator."],
          ["frame_preview", "A whole frame, to check the joins by eye (made at most 4096 px wide; the kit and the pieces keep full size)."],
        ],
      },
    ],
    footer: "A corner is only as good as the model's inpainting: try a few seeds, and a denoise between 0.7 and 1.0.",
  },

  "SeamlessMaterialPixaroma": {
    title: "Seamless Material Pixaroma",
    tagline: "Turns a seamless tile into a 3D material for Blender.",
    sections: [
      {
        heading: "What it does",
        body: "A 3D program needs more than a picture to make a surface look real. It needs to know how rough the surface is, where it is high and low, and which way each bump faces the light. This node makes those maps from your seamless tile: color, roughness, normal, height and AO.\n\nEvery map is seamless too, because all the math wraps around the edges. So the material repeats on a floor or a wall with no line. No model and no download: it is plain image math and takes about a second.",
      },
      {
        heading: "Where it goes",
        body: "Put it after VAE Decode of a seamless tile made with Seamless Tile Pixaroma. A tile you already have works too, from Load Image. Put Seamless Preview Pixaroma on any output to see that map repeated, with its PASS / WARN / FAIL edge check.\n\nWith save_files on, new maps are saved in a new folder inside ComfyUI's output folder. materials/stone saves output/materials/stone_001/stone_color.png, stone_roughness.png, stone_normal.png, stone_height.png and stone_ao.png. New maps go to the next number, so the highest number is the newest. A Run with nothing changed saves nothing new.",
      },
      {
        heading: "In Blender",
        body: "Blender's Node Wrangler loads all five files in one step and connects four of them. It comes with Blender but starts switched off.",
        defs: [
          ["Once", "In Edit > Preferences > Add-ons, search Node Wrangler and tick it."],
          ["Step 1", "Add a plane. Open the Shading tab and click New to give it a material."],
          ["Step 2", "Click the Principled BSDF node and press Ctrl+Shift+T."],
          ["Step 3", "Open the folder the node saved, press A to select all five files, and click Add Principled Texture Setup."],
          ["Step 4", "In the Mapping node, set Scale X and Y to 4. The tile now repeats 4 times each way."],
        ],
      },
      {
        heading: "What Node Wrangler connects",
        bullets: [
          "Color goes to Base Color, roughness to Roughness.",
          "The normal map goes through a Normal Map node.",
          "The height goes through a Displacement node and works as bump, in Cycles and EEVEE.",
          "The AO file is loaded but left unconnected: Blender makes its own shadows.",
          "A Mapping node is added in front of every texture. Its Scale sets how often the tile repeats.",
          "Tested in Blender 5.2.2.",
        ],
      },
      {
        heading: "Good to know",
        body: "The relief comes from the tile's brightness, so dark means deep. That is right for stone, bricks with dark gaps, wood planks, tiles and woven fabric. It is wrong where a dark colour is not deeper: a dark red flower on a pale print becomes a hole. So use it on materials, not on printed patterns.\n\nA tile that does not join gives maps that do not join either: check the tile first.\n\nOther shapes in Blender: the default cube turns the pattern sideways on its side faces, so bricks and planks lie on their side. Fix it in Edit Mode: press A, then U and Cube Projection. On a UV Sphere set the Mapping Scale X to twice Y (8 and 4), because the picture goes all the way round but only from pole to pole. Its top and bottom squeeze together, as they do with any texture.",
      },
    ],
    footer: "Height is saved as a 16-bit PNG, so a displacement shows no steps. The workflow is stored in the color file, so you can drag it back into ComfyUI.",
  },
};

for (const [cls, def] of Object.entries(HELP)) registerNodeHelp(cls, def);
