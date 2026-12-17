// Palette Pixaroma - help for the toolbar ? and the Help browser. Plain words, no em dashes.
export const PALETTE_HELP = {
  title: "Palette Pixaroma",
  tagline: "Find the colors of a picture, change single ones, or move it to your own colors.",
  sections: [
    {
      heading: "What it does",
      body:
        "Wire a picture into image and press Run. The node shows its main colors with a hex code, a plain color name and "
        + "how much of the picture each one fills.\n\n"
        + "It can also change them: swap one color for another (a red car becomes green), or give it your brand colors "
        + "and it moves the whole picture to them. Image models often "
        + "miss the hex codes in a prompt, so it is safer to fix the colors after the picture is made.",
    },
    {
      heading: "Find colors",
      defs: [
        ["Colors", "How many main colors to look for, 3 to 12. A picture with fewer colors shows fewer."],
        ["A color row", "Click it to copy its hex code."],
        ["Copy hex / Copy names", "Copies the whole list. The names are ready to paste into a prompt."],
        ["Lock to these", "Switches to Lock colors with this palette typed in."],
      ],
      bullets: [
        "On a logo or flat artwork you get the exact color of each area. On a photo you get the average of each group of colors.",
        "Small strong colors are kept, so a bright logo on a gray photo is not lost. Small pale ones can be missed: raise Colors.",
        "A faded list is from the last Run. Run again to update it.",
        "Make the node taller and the swatches grow.",
      ],
    },
    {
      heading: "Change colors",
      body:
        "1. Run once, so the node knows the colors of the picture.\n2. Click the color to change and pick a new one.\n"
        + "3. Run again. Light, shadow and texture stay, and the other colors are not touched.",
      defs: [
        ["A color row", "The old color is on the left, the new one on the right. Change as many as you like."],
        ["The x on a row", "Keeps the old color."],
        ["Reach", "How far the change spreads. 0 is only that color, 30 also its lighter and darker shades, 100 also its pale reflections."],
        ["Clear changes", "Takes all the changes away."],
      ],
      bullets: [
        "Shiny things like a car need more Reach, about 75 to 100. If something else changes too, like lips above a red dress, lower it.",
        "Two things of the same color change together. Wire a mask to change only one of them.",
        "The changes stay on the node and work on the next pictures too. One marked not in this list belongs to a color this list does not show.",
      ],
    },
    {
      heading: "Lock colors",
      defs: [
        ["The text box", "Your hex codes, up to 32, like #f66744 #1d2d50. Commas, new lines and other words around them are fine."],
        ["Keep shading", "Every area goes to the nearest of your colors and keeps its light and shade, so it can be a bit lighter or darker than the code."],
        ["Flat colors", "Only your exact colors, nothing in between, with hard edges. For print separations, cutting or pixel work. Below Strength 100 the old picture is mixed back in."],
        ["Strength", "100 is fully your colors, 0 is the picture as it came in."],
      ],
      bullets: [
        "Best on logos, posters, icons and illustrations. On a photo of people it is a strong effect: skin goes to your colors too.",
        "Give it a light and a dark color as well, not only the bright brand ones, or whites and shadows have nowhere to go.",
      ],
    },
    {
      heading: "Colors from another picture",
      body:
        "Wire the hex output of one Palette into the colors input of a second one. The first reads the colors of picture A, "
        + "the second puts them on picture B. While something is wired into colors, the node always locks.",
    },
    {
      heading: "Only a part of the picture",
      body:
        "Wire a mask into mask and the node works only inside it: it reads the colors there and only that area changes. A soft mask gives a soft change. "
        + "An empty mask means the whole picture.",
    },
    {
      heading: "Outputs",
      defs: [
        ["image", "The picture: unchanged in Find colors, in its new colors in Change colors and Lock colors."],
        ["swatches", "A picture of the palette, to save or share. In Change colors it shows the new colors."],
        ["names", "The color names as text, for a prompt."],
        ["hex", "The hex codes as text."],
      ],
    },
    {
      heading: "Good to know",
      body:
        "A batch or a video gets one palette for all its frames, so the colors do not flicker. The names come from the XKCD "
        + "color survey, which is free to use (CC0).",
    },
  ],
};
