// Prompt Presets Pixaroma - help for the toolbar ? and the Help browser. Plain words, no em dashes.
export const PROMPT_PRESETS_HELP = {
  title: "Prompt Presets Pixaroma",
  tagline: "Ready-made prompts you pick instead of write, each with a picture.",
  sections: [
    {
      heading: "What it does",
      body:
        "Over 1200 ready prompts in 19 categories, starting with Pixa Favorites (the styles we like best, also in their own categories): art styles (painting, drawing, illustration, 3D, comics, "
        + "posters and more, many of them looks we found and liked, each turned into a style that works on "
        + "any subject), photo looks and edit prompts (restore an old photo, change the season, remove "
        + "an object, product shots). Pick one, type your subject, and the node outputs the finished prompt.\n\n"
        + "It only makes text, so it works with any model: wire the prompt output into CLIP Text Encode or "
        + "any text input.",
    },
    {
      heading: "Picking a preset",
      body:
        "Choose a Category, then a Preset. The presets of a category are listed A to Z (the gallery can switch "
        + "to Our order). The arrows step through the category.\n\n"
        + "At the top of the Category list, All presets puts every category in one list (the arrows then walk "
        + "all of them), next to Favorites and Recent.\n\n"
        + "The search box at the top of the node searches every category at once: type a word (pencil, neon, "
        + "film) and pick from the list, or press Enter for the first one. Accents do not matter (acuarela also "
        + "finds acuarelă), so presets you write in any language are found.\n\n"
        + "The small picture shows what that preset makes. Click it for a big view with the full text.\n\n"
        + "Beside the picture, under the buttons: Works on: Ideogram, Klein 9B, Ming, Krea means we tested that "
        + "preset on those models and it works on very different subjects (a face, a landscape, a car). Hover the "
        + "line for the full model names (Ideogram 4.6, Flux 2 Klein 9B, Ming Image 0.2, Krea 2) and for the models "
        + "where it came out weak. Weak on means it only partly works there, "
        + "for example a glass style that turns a face into glass but leaves a car as it is. Best for people "
        + "and animals means the style is made for characters (chibi, plush, action figure); on a landscape or "
        + "a building it does less.\n\n"
        + "Browse opens the gallery: every preset with its picture, a search, Favorites and Recent at the top.",
    },
    {
      heading: "Text to image or Edit",
      body:
        "Text to image makes a new picture from your subject in that style.\n\n"
        + "Edit is for edit models (Flux Klein, Qwen Image Edit, Kontext and others): it tells the model to "
        + "change the picture you give it. Edit prompts have only this mode, so Text to image is greyed out.\n\n"
        + "A style in Edit mode needs an edit model that can restyle the whole picture (Flux 2 Klein and Qwen "
        + "Image Edit do). Some edit models are made for small changes and give the photo back almost as it was.",
    },
    {
      heading: "The boxes",
      body:
        "Each word in curly brackets in a preset becomes a box: Subject for the styles (plus a Background box, see "
        + "below), and things like Season, "
        + "Person or Product for the edit prompts. A box starts with an example that suits the preset (a slice "
        + "of cake for Recipe Illustration, a lighthouse for Cutaway View); type your own.\n\n"
        + "The Subject box runs the whole width of the node under the picture and grows with your text, from two "
        + "lines up to four; an orange ... at its end means there is more, click in it to see all of it. Its "
        + "three buttons sit under the word Subject. The boxes of an edit prompt are one line each, with their "
        + "buttons on the right. The buttons: paste (green) puts in what you copied and replaces the text, x "
        + "(red) empties the box, and the round arrow brings the example back.\n\n"
        + "With a bigger text size (right-click the node > Text size) the text in the boxes grows as far as the "
        + "node has room. Drag the node taller to give it more.\n\n"
        + "Enter finishes typing. Alt+Enter or Shift+Enter starts a new line (handy for a person, then the "
        + "clothes, then the place); the line break goes into the prompt as it is.\n\n"
        + "Your Subject stays when you change category or preset.\n\n"
        + "Leave a box empty and its word is dropped cleanly from the prompt.\n\n"
        + "The styles only describe the look; they show whatever your Subject says, close or far. They add no "
        + "words of their own (models tend to invent made-up words). For a title on a poster, write it in the "
        + "Subject in quotes, for example: a lighthouse by the sea, with the title \"NORTH LIGHT\" in big letters.\n\n"
        + "Styles from East Asian art (ink wash, woodblock, webtoon and others) can make a person look East Asian. "
        + "To keep your person as they are, describe them in the Subject, for example: a fair-skinned Scottish "
        + "fisherman with a red beard.\n\n"
        + "Wire text into the subject input to use another node's text as the subject (for example a Prompt "
        + "node, or Subject and Background Pixaroma). The box then says (subject from the wire) "
        + "in orange, and so does the prompt text below it.",
    },
    {
      heading: "Background",
      body:
        "Says where the subject is, or gives it a plain color: in a snowy forest, at a night market, on a plain blue "
        + "background. It goes into the prompt right after your Subject, so start it with a small word like in, on, at "
        + "or with. Leave it empty and the style decides: drawn and graphic styles (drawing, print, comics, 3D, "
        + "pixel art) use a plain one-color background; paintings, photo looks, film and fantasy use a place that fits the "
        + "subject and the mood. A drawn or graphic style can bring its own background instead, like the soft gradient or "
        + "colored ground of the pictures it comes from (your own presets too: Fallback background in the preset editor). "
        + "The box says which one in grey. Nothing is added when your Subject already says where it is. "
        + "The node knows place words in English only; in another language, write the place in the Background box.\n\n"
        + "Some presets start with a background of their own, because they look best on a plain one (stickers, "
        + "figurines, icons). Change it or empty it with the red x. When you type a Subject that already says where it "
        + "is (a wolf on a snowy mountain), that example steps aside by itself; a background you typed always stays.\n\n"
        + "Wire text into the background input to use another node's text. Your Background stays when you change "
        + "preset, like your Subject.\n\n"
        + "Edit prompts have no Background box: they change the picture you give them.",
    },
    {
      heading: "Mix two styles",
      body:
        "Click + Mix with a second style, under the preset, and pick another style from the list (type to search, or "
        + "take Browse with pictures at the top). The first style is how the picture is drawn, the second one "
        + "gives the colors and the mood. Your Subject and Background stay the same, and the words that come from the "
        + "second style are orange in the prompt text.\n\n"
        + "The arrows button swaps the two styles, which can give a very different picture. The x takes the second "
        + "one out. Click its name to try another. If the subject shows up twice, pick another second style, or swap "
        + "the two. Very dark styles do this most often.\n\n"
        + "Works on then shows the models that draw both styles well, each tested on its own; the mix itself is "
        + "not tested, so try a few.\n\n"
        + "Random and All change the first style and keep the second. The name output gives both names, like "
        + "Linocut + Synthwave.\n\n"
        + "The dice button on the Mix with row makes the second style random too: every Run picks a new one from "
        + "the category of the second style you picked (pick a style of another category to draw from there). The "
        + "row then says Random from Painting, and the text under the picture says which style is fixed and which "
        + "is random. With All on, every preset gets its own random second style. Click the dice again to keep the "
        + "last one.\n\n"
        + "Mixing works in Text to image, with the styles. Edit prompts, and a preset of your own that has its own "
        + "sentence, cannot be mixed: the button is then grey and says why. A second style that cannot be used "
        + "right now stays on the node, marked (not used).",
    },
    {
      heading: "The same picture in several styles",
      body:
        "Add a Subject and Background Pixaroma node and wire its two outputs into the subject and background inputs "
        + "of two or more Prompt Presets nodes. Each one makes the same scene in its own style, and you change the text "
        + "in one place.",
    },
    {
      heading: "Run: This one, Random, All",
      body:
        "The Category list says where the presets come from; this switch says what each Run does with them.\n\n"
        + "This one runs the preset shown, every time.\n\n"
        + "Random picks a random preset from the chosen list on every Run and keeps it on the node, so the saved "
        + "picture's workflow says which preset made it. The preset box then shows a dice instead of the coloured "
        + "dot. For a random preset from every category, pick All presets in the Category list. Liked the last "
        + "pick? Click This one to keep it.\n\n"
        + "All runs every preset of the category in ONE Run, one picture each, one after another (it uses no "
        + "more memory than one picture). Wire the name output into Image Grid's names input for a labelled "
        + "sheet. All works on Favorites too, so you can make your own set. One Run makes at most 150 pictures, "
        + "so All is greyed out while the list is All presets: pick a category first.\n\n"
        + "Careful when two Prompt Presets nodes are chained (one wired into the other's subject): if both run "
        + "All you get every pair, 40 x 40 = 1,600 pictures in one Run, and the names come from the second "
        + "node only.",
    },
    {
      heading: "Your own presets",
      body:
        "In the gallery: + New preset, or a card's menu (the three dots, or right-click the card): Edit, "
        + "Duplicate, Hide, Back to original, Delete. To put a preset in a category of your own, pick + New category at the top of its "
        + "Category list and type the name: it is made when you save, under Mine (or use + New category in the "
        + "gallery's left column). Editing one of ours keeps your version in its place; Back to original brings ours "
        + "back.\n\n"
        + "Hide takes a preset (card menu) or a whole category (Hide category, or right-click it) out of the "
        + "node's lists, the gallery and search, without deleting it. Everything hidden is under Hidden in the "
        + "gallery's left column, below Recent: right-click a card there for Show again, or a (hidden) category "
        + "for Show category.\n\n"
        + "Templates (above a category's cards) changes the words around the style for every preset of that "
        + "category at once; for a category of yours it also renames it. Right-click a category in the left "
        + "column for the same actions: Rename and templates, Hide category, and for your own categories Delete "
        + "category (red; it asks first, and Undo brings it back).\n\n"
        + "Everything you add or change is kept in one file in your ComfyUI user folder "
        + "(user/pixaroma/prompt_presets.json), so updates of the node never touch it. When an update drops one "
        + "of our presets or categories, your edited copy and your own presets in it stay (a dropped category is "
        + "then listed under Mine).\n\n"
        + "Export saves everything of yours, or one category, to a file. Import always shows what is inside first. "
        + "Every preset you import is added as your own, also your edited copies of ours. Favorites, Hidden and "
        + "changed Templates are listed apart and not ticked: tick them when the file is your own backup. They are "
        + "added to what you have, and nothing of yours is replaced unless you choose Replace mine.",
    },
    {
      heading: "When we improve a preset",
      body:
        "A workflow keeps the text it was made with, so it makes the same picture later. When our version of "
        + "that preset has changed since, the node shows a small note with Use the new one. The same goes for the second style of a mix.",
    },
  ],
};
