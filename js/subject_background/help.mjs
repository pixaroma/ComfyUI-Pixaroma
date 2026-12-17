// Subject and Background Pixaroma - help for the toolbar ? and the Help browser. Plain words, no em dashes.
export const SUBJECT_BACKGROUND_HELP = {
  title: "Subject and Background Pixaroma",
  tagline: "Write a subject and a background once, use them in several styles.",
  sections: [
    {
      heading: "What it does",
      body:
        "Two text boxes with an output each. It is made for Prompt Presets Pixaroma: wire subject into subject and "
        + "background into background on two or more Prompt Presets nodes, and every style gets the same subject "
        + "and the same background. Change the text here and all of them follow.\n\n"
        + "Both outputs are plain text, so they also go into any other text input.",
    },
    {
      heading: "The two boxes",
      defs: [
        ["Subject", "What the picture shows: a red fox, an old lighthouse keeper in a yellow raincoat."],
        ["Background", "Where it is, or a plain color: in a snowy forest, on a plain blue background. Start with a "
          + "small word like in, on or at and it reads naturally in the prompt. Optional: leave it empty and each "
          + "style uses a plain background or a place that fits the mood, unless the Subject already says where it is."],
      ],
      bullets: [
        "The three buttons above each box: copy its text, paste what you copied (it replaces the text), and the red x empties the box.",
        "Make the node bigger and both boxes grow.",
      ],
    },
    {
      heading: "Compare styles, or mix two",
      body:
        "Compare: wire this node into several Prompt Presets nodes, each with its own style and its own picture at the "
        + "end.\n\n"
        + "Mix two styles in one picture: wire this node into the first Prompt Presets node, then the first one's "
        + "prompt output into the subject input of the second. The second node's own example background steps aside "
        + "when that text says where the subject is; if it does not, empty that box with the red x.",
    },
  ],
};
