// Props Pixaroma - the help page. Written for someone making pictures, not for someone reading the code.

export const PROPS_HELP = {
  title: "Props Pixaroma",
  tagline: "A library of 3D props built from code: pick one, shape it with sliders and presets, and get a clay picture, a mask, depth, normal, zones and the prop in words.",
  keywords: "props prop object objects 3d model library clay render grey render product shot still life "
    + "bottle vase jar mug bowl teapot can candle gem crystal plant cactus leaf mushroom shell tree rock chair "
    + "table sofa bed lamp desk shelf kitchen plate pan kettle knife glass toaster fridge bathroom bedroom office "
    + "furniture tools toys music instruments piano guitar sport gym camping garden street bench lamp post "
    + "architecture column arch door window room tower bridge fantasy sword shield chest potion podium stand "
    + "pedestal display packaging box product mockup depth normal mask zones colour zones material prompt "
    + "edit model reference flux klein qwen image edit moss controlnet depth control shape sliders presets scene "
    + "several props add object floor",
  sections: [
    {
      heading: "What it does",
      body:
        "Shows a 3D prop built from code, in smooth clay, with a soft ground shadow. There are nearly 900 of them in "
        + "93 categories, from bottles, lipsticks and chairs to rocks, plants, food, tools and toys, each with its own sliders "
        + "and presets. When you press Run it gives you the clay picture, a mask, a depth picture, a normal "
        + "picture, a zones picture with one flat colour per part, the prop and the camera in words, and the "
        + "picture's width and height.\n\n"
        + "Feed the picture to an edit model (FLUX.2 Klein, Qwen Image Edit, MOSS with a depth LoRA and the "
        + "like) as the shape to keep, and write the materials and the scene in your prompt. The model keeps "
        + "the outline and turns the clay into a photo.",
    },
    {
      heading: "On the node",
      defs: [
        ["Search", "Type a word (chair, pot, rock) and the library opens with what matches, props and presets. "
          + "A theme finds a whole category (camping, medical, farm, party)."],
        ["Category", "Furniture, Kitchen, Nature, Tools and many more. The arrows step to the next category."],
        ["Prop", "Opens the library with a picture of every prop. The arrows step through the category."],
        ["Preset", "Ready-made shapes of the prop (a Bordeaux or a Burgundy bottle). Save your own as a preset "
          + "from the list; they stay in your ComfyUI settings."],
        ["The view", "Drag to turn round the prop, right-drag (or Shift and drag) to move it in the frame, the "
          + "wheel zooms, a double-click frames it again. In the new node look, click the view once first."],
        ["W and H", "The size of the pictures that come out, 256 to 2048 in steps of 8. The swap button turns "
          + "portrait into landscape."],
        ["Shadow", "The soft shadow on the ground. Off = the prop alone, for clean cut-outs. With the shadow on, "
          + "the camera stops just above the floor."],
        ["Clay colour", "Studio grey, red wax, brown or green clay, skin, terracotta, jade and more."],
        ["Open editor", "The full-screen editor: the whole library with pictures, every slider, the presets as "
          + "pictures, all the views and looks, and more props on one floor."],
      ],
    },
    {
      heading: "The editor",
      defs: [
        ["Left", "Your scene (one prop, or more with + Add object), the search and the library."],
        ["Middle", "The big view: Front, 3/4, Side, Top, High, Low; Clay, Zones, Depth, Normal, Mask show each "
          + "picture before you run."],
        ["Right", "The sliders in tabs. Pick a preset and watch the sliders glide: the ones it changed light up. "
          + "A dot before a name = it differs from the preset; double-click the name to put it back. Random tries "
          + "a new shape, Reset goes back to the preset. Under them, Turn spins the prop and the two Tilts tip it "
          + "over (90 lays it down); it stays resting on the floor, or on the prop under it. The prompt text the node writes is folded under "
          + "\"Prompt text it writes\": click it to open or close it."],
        ["Several props", "+ Add object puts another prop on the floor beside the others, never inside them. Drag "
          + "a prop on the floor to move it (it slides round the others), Ctrl + drag it to turn it, or set its "
          + "turn and size on the right. The arrow keys move the selected prop a little (Shift: further), Ctrl + "
          + "left / right turns it 15 degrees. The words then say where each one stands."],
        ["Save", "Puts everything back on the node. Close leaves the node as it was."],
      ],
    },
    {
      heading: "The outputs",
      defs: [
        ["image", "The props in clay with the ground shadow, at W x H."],
        ["mask", "White where the props are, black elsewhere."],
        ["depth", "Near is white, far is black, fitted to the props. For depth LoRAs and ControlNets."],
        ["normal", "Which way each surface faces, as colours. For normal ControlNets."],
        ["zones", "One flat colour per part: the node lists what each colour is for the prop you picked (for "
          + "example blue = glass, red = cap, yellow = label). Say it in the prompt: \"the blue part is green "
          + "glass\". With several props, each prop gets its OWN colour (red, blue, yellow ...) so the colours do "
          + "not repeat; the editor's By part / By prop buttons (beside Zones) switch between the two."],
        ["prop_text", "The props in plain words, and where each stands when there are several."],
        ["camera_text", "Only the camera: the view, how high, and how much of the props fill the frame."],
        ["width, height", "The picture's size as numbers, for an empty latent of the same size."],
      ],
    },
    {
      heading: "Good to know",
      bullets: [
        "The pictures are made when you press Run, in the browser, from what the view shows. Only the outputs "
          + "you wire are drawn.",
        "The same props, camera and size make the same pictures, so ComfyUI does not run the rest of the graph "
          + "again when nothing changed.",
        "Every prop is a few KB of code that comes with the pack: no model and no extra files to download.",
        "The clay is plain on purpose: the model takes the shape from it, your prompt gives the materials and the look.",
      ],
    },
  ],
};
