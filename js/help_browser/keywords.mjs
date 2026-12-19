// ╔═══════════════════════════════════════════════════════════════╗
// ║  Pixaroma Help browser - search aliases                       ║
// ╚═══════════════════════════════════════════════════════════════╝
//
// The words people TYPE, which are often not the words the help is written in.
// Somebody who wants a bigger image searches "upscale" or "make it bigger", not
// "resize modes", and without this they get nothing and give up.
//
// These live here rather than inside each help def on purpose: a help def is
// about explaining a node to a reader, and stuffing search bait into its prose
// would make it worse to read. Nothing here is ever displayed - it only feeds
// the search index.
//
// A help def may ALSO carry its own `keywords` string; the two are merged, so a
// node that keeps its aliases next to its own code still works.
//
// To add a node: one line, keyed by its exact comfyClass. Missing entries are
// fine - the node is still found by its name, tagline and full help text.

export const KEYWORDS = {
  "canvas:workflows": "workflow manager browse organise organize my workflows folder rename move file explorer thumbnail cover picture star favourite favorite duplicate junk tidy messy find lost which workflow used broken image missing picture video mp4 card blank grey map",
  // ── Resize and crop: the biggest source of missed searches ──
  // ONE key per node: a second literal key silently replaces the first (this one was lost
  // to a later transparency entry until 2026-10-03; lint_js.py's no-dupe-keys now catches it).
  PixaromaImageResize: "upscale enlarge bigger smaller shrink scale megapixel resolution downscale make it bigger "
    + "alpha transparency transparent background removed rmbg cutout "
    + "png black background lost preserve keep join image with alpha mask channel rgba",
  PixaromaLongestSide: "longest side long edge longest edge biggest side largest side resize simple small resize quick resize downscale shrink smaller bigger make it 864 1024 1216 1536 2048 832 scale to size crop to square crop to ratio centre crop center crop crop to 16:9 9:16 2:3 phone shape aspect shape chips tall wide sdxl size multiple of 8 16 32 64 round size one number resize without width height",
  PixaromaResizeCrop: "exact size cover fill stretch squash aspect force size",
  PixaromaCrop: "trim cut region area chop",
  PixaromaSketch: "sketch draw drawing doodle scribble mark marker markup annotate annotation red box rectangle square circle oval ellipse lasso loop outline arrow point pointer text label highlight circle it edit instruct instructions flux klein kontext qwen edit nano banana edit model tell what to change change this here visual prompt draw on image draw on picture pen tablet",
  PixaromaProps: "props prop object objects 3d model mockup mock-up product product photo packshot bottle vase mug cup jar can chair table sofa furniture plant cactus pot gem crystal clay grey model blockout block out layout scene composition reference shape guide depth depth map normal map mask zones several objects many objects arrange place floor shadow tilt tilted tip over tipped lay down lying on its side lean leaning rotate rotation klein qwen edit model turn into photo real photo library presets lipstick soap lotion pump bottle deodorant cosmetics beauty diffuser salt pepper mill rolling pin ladle spatula turner juice carton tumbler cocktail martini coupe tomato avocado croissant food vinyl record cd burger pizza sushi sneaker shoe shoes trainers drone game console handheld earbuds smartwatch watch wallet keys belt toothbrush hairbrush knife block tulips flowers eggs egg carton cheese brie light bulb edison moka pot french press coffee chocolate cookie strawberry cherries grapes fruit drill cordless drill power tool tools scissors pliers whisk tape measure measuring tape",
  PixaromaLayoutBoxes: "layout boxes box bounding box bounding boxes bbox bboxes create bounding boxes region regions area areas "
    + "composition compose arrange arrangement placement place position where things go put object here obj_1 tag elements element "
    + "flux 3 flux3 flux.3 klein layout prompt ideogram json prompt draw boxes rectangle canvas text box sign title exact words "
    + "moss moss-image moss image moss layout character boxes "
    + "classic nodes 2.0 only works in classic",
  PixaromaReferenceImages: "reference references reference image reference images reference pictures several pictures "
    + "multiple images multi image multi-image many images more images image 1 image 2 picture 1 picture 2 "
    + "<image1> image1 ref_image ref_image_0 <picture 1> tag tags character outfit clothes pose style background "
    + "face product object roles role swap try on try-on virtual try on combine images mix images merge people "
    + "qwen qwen image 2.1 qwen edit flux 3 flux3 klein flux 2 klein minimax h3 ref2v reference to video "
    + "load several images load many images drop pictures paste prompt with tags",
  PixaromaVideoTools: "video tools join videos join clips merge videos combine videos concatenate append stitch clips "
    + "trim video cut video cut frames remove frames first frame skip frames reverse backwards rewind "
    + "loop looping loop video ping pong pingpong boomerang seamless loop repeat crossfade cross fade dissolve "
    + "transition fade to black fade in fade out dip to black color match colour match brightness match drift "
    + "video editor edit video wan ltx h3 minimax long video extend video audio sound "
    + "music video song soundtrack background music add music to video first last frame segments shots",
  PixaromaUncrop: "paste back restore put back region",
  PixaromaInpaintCrop: "inpaint mask repair fix retouch face hands blemish",
  PixaromaInpaintStitch: "seam blend feather merge join invisible edge",
  PixaromaOutpaint: "extend expand wider taller border pad zoom out uncrop background aspect ratio custom ratio cinema widescreen",
  PixaromaOutpaintStitch: "restore original seam blend outpaint",

  // ── Image ──
  PixaromaLoadImage: "open file input picker photo import folder folders directory browse my pictures outside",
  PixaromaLoadImageMini: "small compact loader tidy folder folders directory browse my pictures app mode",
  PixaromaImageInfo: "width height mask filename size dimensions",
  PixaromaLoadImagesFolder: "batch folder directory many bulk each one by one subfolders recursive keep structure tree mirror flatten skip done resume continue already finished crash halfway in parts only new path",
  PixaromaPreview: "view result thumbnail show display civitai metadata parameters resources share",
  PixaromaSaveImage: "export write disk output filename png jpg jpeg webp lossless quality compression file size smaller folder subfolders tree mirror civitai metadata parameters resources share lora hash embed settings gear hide buttons save now keep preview later run time render time how long it took elapsed generation time timing benchmark speed test",
  PixaromaCompare: "before after slider difference ab side by side overlay opacity fade",
  PixaromaRemoveBackground: "cutout transparent alpha matte birefnet birefnet v2 rembg erase background",
  PixaromaLoadVideo: "mp4 movie frames clip import whole video wire fast without loading memory long phone video size resolution dimensions phone iphone rotated sideways portrait drag drop skip trim start max frames count after skip",
  PixaromaLoadVideoFrame: "still grab frame single picture screenshot",
  PixaromaFirstLastFrame: "first last frame start end continue continuation extend chain join carry on next video ending beginning still grab last frame from video",
  PixaromaSaveMp4: "export video render encode movie mp4 h264 civitai metadata generation info audio fade click tick pop start onset resave re-save size resolution dimensions length duration volume loud loudness sound level mute muted silence silent speaker too loud turn down run time render time how long it took elapsed generation time timing benchmark speed test",
  PixaromaSaveVideo: "export video render encode movie mp4 h264 civitai metadata generation info h265 hevc 10 bit 10bit ten bit colour color depth banding gradient smooth quality crf bitrate mbps megabit nvenc nvidia gpu graphics card hardware encoder folder subfolders filename tokens counter name fps duration frames seconds length trim audio soundtrack player preview scrub settings gear hide buttons master grade edit audio fade click tick pop start onset volume loud loudness sound level mute muted silence silent speaker too loud turn down run time render time how long it took elapsed generation time timing benchmark speed test",
  PixaromaSaveText: "save text txt export write disk file collect collection gather accumulate keep store log history journal notebook remember lost losing prompts prompt list library archive append add each run every run batch llm generated prompts edit copy clear folder filename counter separator blank line timestamp reuse later one file per entry per picture per image caption captions captioning lora training dataset alt text name",
  PixaromaPauseImage: "stop check gate review approve interrupt",

  // ── Prompt and text ──
  PixaromaPrompt: "tag library wildcard random autocomplete snippet phrase reorder order sort rearrange move category colour color highlight underline resize sidebar rename weight emphasis attention ctrl up down brackets",
  PixaromaPromptPresets: "presets styles art style artist look looks photo photography film camera painting watercolor oil anime manga comic pixel cartoon 3d clay sketch drawing illustration poster retro vintage edit prompts restore old photo colorize season night background remove object product ready made library gallery browse favorites moodboard mood board random dice surprise shuffle all every category all presets templates examples inspiration ideas search find alphabetical paste subject background backdrop gradient ground fallback scene place mix blend combine merge fuse two styles second style swap",
  PixaromaSubjectBackground: "subject background backdrop scene place where two text boxes same subject several styles compare styles mix combine two presets prompt presets share feed split",
  PixaromaPromptMulti: "batch queue many list prompts",
  PixaromaPromptEach: "list batch bulk many multiple prompts one per line each every all at once single run output_is_list brackets combinations variations expand queue several",
  PixaromaPromptPack: "batch paste queue block many prompts separator split blank line new line dashes --- paragraph reuse rerun run again txt file import load collected save text",
  PixaromaPromptStack: "assemble parts toggle build pieces chunks app mode",
  PixaromaPromptFromList: "index pick number choose",
  PixaromaFindReplace: "replace swap substitute rules change words",
  PixaromaText: "string write field type note textbox weight emphasis attention ctrl up down",
  PixaromaShowText: "debug display print inspect see value preview text",
  PixaromaTextMatch: "contains match find word check yes no if condition filter gate keep only pass block branch boolean answer ai vision sort",
  PixaromaImageGrid: "grid contact sheet collage overview all pictures montage gallery tile before after compare results whole run folder batch list",
  PixaromaLoadTextsFolder: "txt text files folder captions prompts read load list each one by one dataset lora training pair names",
  PixaromaCaptionReview: "captions caption review edit fix check training dataset lora txt folder pictures text files tagger",
  PixaromaPromptReader: "metadata png jpg jpeg webp civitai extract read recover steal prompt from image exif folder batch path re-create remake old pictures new model",
  PixaromaPauseText: "llm edit review gate check interrupt cache cached runs again re-runs ksampler restarts fixed seed slow",
  PixaromaTextJoinTwo: "concat combine merge glue join",
  PixaromaTextJoinThree: "concat combine merge glue join",
  PixaromaTextJoinFour: "concat combine merge glue join",

  // ── Notes and overlay ──
  PixaromaNote: "comment sticky documentation annotate",
  PixaromaLabel: "caption title heading name explain",
  PixaromaInfo: "info button read me readme help manual guide instructions documentation notes popup models download tips starter template peek preview hover text size reading window delete remove trash",
  PixaromaTextOverlay: "caption title font subtitle words on image ttf otf typeface custom font own font install font fonts folder",
  PixaromaTextWatermark: "signature logo copyright brand stamp font ttf otf typeface custom font own font install font fonts folder",

  // ── Values ──
  PixaromaResolution: "size width height ratio dimensions aspect latent empty latent image batch batch size megapixel mp 16mp large big 4k 2k uhd h3 image",
  PixaromaSizes: "preset list dimensions size resolution star starred recommended favourite favorite mark best supported latent empty latent image batch batch size tag tags label labels hd full hd fullhd 720p 1080p 1k 2k 4k 8k uhd",
  PixaromaSliders: "slider knob dashboard remote control panel dropdown checkpoint list filter refresh new model search find folder subfolder lora",
  PixaromaSeed: "random fixed number sampler noise",
  PixaromaNumber: "int float value amount",
  PixaromaNumberPick: "number pick picker buttons chips presets preset whole number int integer decimal float value steps batch size cfg denoise strength fps frame rate quick set favourite numbers click instead of typing one number switch between values control knob set get reroute megapixels",
  PixaromaDuration: "duration seconds length how long video length frames frame count fps frame rate clip length 5 seconds 10 seconds convert seconds to frames how many frames minimax h3 wan hunyuan ltx 4n+1 8n+1 17n+5 multiple of 4 plus 1 length must be math expression formula video too short video too long sampler rejected frame count type it snaps back goes back to 10 max 10 limit 10 seconds cannot type more range min max longer than 10 seconds",
  // ── Sound ──
  PixaromaLoadAudio: "audio sound music song track wav mp3 flac ogg m4a load audio open audio import audio waveform wave shape see the sound trim cut clip chop shorten crop audio start at start time offset pick the chorus drag select selection window play preview listen upload voice speech dialogue voiceover narration soundtrack backing track how long silence pad loop repeat no sound silent play does nothing not playing cannot hear sound blocked by the browser notallowederror firefox linux",
  PixaromaH3LongVideo: "h3 minimax minimax h3 long video longer video 30 seconds 60 seconds one minute 1 minute full song whole song music video seamless no joins no seams no cuts continuous one shot extend video longer than 15 seconds past 15 seconds windows windowed context windows sliding window overlap low vram 12gb out of memory oom too long chain clips color shift colour shift flash quality drop 150 seconds 2 minutes 3 minutes 3600 frames maximum length max length bigger than max",
  PixaromaH3Timeline: "h3 minimax minimax h3 timeline storyboard story board scenes scene by scene shots sequence prompt per scene prompt schedule prompt travel several prompts multiple prompts change over time action changes then dance wave sing talk act new look outfit change hat add person second person someone walks in joins long video music video one shot continuous no cuts crop cut fit inside picture per scene reference to video replace clean cut hard cut scene cut blend keep redo one scene regenerate one scene retake fix one scene window full hd 1080p 1088 bigger size out of memory oom",
  PixaromaH3LatentUpscale: "h3 minimax minimax h3 latent upscale latent upscaler upscaler upscale video bigger enlarge resize full hd 1080p 1088x1920 2k 1440p 1440x2560 2560x1440 4k regenerate regenerate 2k open h3 regenerate refine refiner second pass sharper detail soft video blurry low resolution latent_upscale_models minimax_h3_latent_upscaler_3d_conv_v1 lbh lbh-123-ai comfyui_minimax_h3_latent_upscaler minimaxh3latentupscaler3d missing node",
  PixaromaH3AudioSync: "h3 minimax minimax h3 lipsync lip sync lip-sync mouth singing sing song music video native audio audio lock lock the audio exact audio real audio my own audio use my song talking head speech dialogue av latent joint latent freeze audio noise mask 15 seconds too long clip length audio does not match video sound out of sync drift silent gibberish mumbling made up audio",
  PixaromaDropdown: "dropdown drop down list options preset choose pick select menu combo trigger word lora trigger shortcut saved values my own list named values swap between combination pair two values several outputs sampler scheduler sampler and scheduler width and height steps and cfg set both at once linked values",
  PixaromaAIPrompt: "preset presets example formula load formula save formula recipe krea krea2 krea 2 turbo text to image expand my prompt prompt enhancer enhance temperature too high echoes my formula ignores instructions ai llm local llm language model chatgpt offline no api key no account qwen qwen3 vl vision model caption captioning describe this image alt text rewrite reword rephrase change the style improve my prompt prompt writer prompt generator prompt helper make it better shorter longer summarise summarize translate transcribe mood of the music audio to text video to text formula instruction system prompt chain chained several in a row one after another step by step passthrough pass through no model does nothing text in text out generate text textgen sampling temperature top k top p seed free vram unload model loads twice duplicate copy the formula where are my presets saved presets folder back up my presets share a preset send someone a preset does everyone get the krea formula qwen image qwen image 2.1 qwen image edit edit instruction edit prompt transparent background transparent png cut out rgba alpha filter presets search presets too many presets find a preset which presets are mine which came with the node my own presets orange dot grey dot image to prompt prompt from an image describe a picture make a similar image copy the style of an image reverse prompt what prompt made this tag tags @tag tag library snippet wildcard random slot #list list category autocomplete highlight colour color underline typo expand expanded show what the tags expand to reuse a phrase saved phrases shared library same tags as prompt pixaroma several images multiple images two images more than one image image_2 second image extra image input compare two pictures batch crops batch images different sizes system message system role send the formula as a system message same as text generate flux 3 flux3 flux 3 klein prompt upsampler upsampler bfl black forest labs mtp multi token prediction speculative decoding faster writing cuda error illegal memory access crash qwen3.5 int8 moss moss image moss-image openmoss words in pictures",
  PixaromaMusicPrompt: "music song lyrics caption minimax minimax music music 3 minimax music 3 write me a song songwriter song writer make a song text to music write lyrics write a caption verse verses chorus choruses bridge instrumental intro outro solo section tags how long is the song song length duration seconds max duration cut off ends early too short too long ceiling 360 seconds two outputs caption and lyrics two strings one idea both boxes llm local llm qwen qwen3.5 language model offline no api key genre bpm tempo key scale male voice female voice vocals harmonies arrangement instruments seed re-roll free vram unload model auto verses how many verses it ignores my verses gave me two verses passthrough pass through no model does nothing backing vocals backup vocals harmony doubled vocals ad libs round brackets parentheses square brackets suno style tags does not rhyme doesnt rhyme no rhyme make it rhyme rhyming lyrics stage directions describe the instruments in the lyrics instrumental only no vocals no singing no voice background music bgm score soundtrack karaoke just music without words voice or instrumental switch faster one pass tag tags @tag tag library tags library snippet category autocomplete reuse a phrase saved phrases wildcard wildcards random slot rolls a different one each run #list random line highlight colour color red underline what model was this measured on preset changed my model mtp multi token prediction faster writing cuda error illegal memory access crash qwen3.5 int8",
  PixaromaVideoPrompt: "h3 minimax minimax h3 prompt writer write my prompt video prompt llm local llm qwen qwen3 vl vision model text to video first frame last frame fflf first and last frame image to video prompt generator prompt helper describe the picture soundscape dialogue talking speech what do i type stop copy pasting from chatgpt formula length 5 seconds 8 seconds 10 seconds 15 seconds text box too small cannot edit my idea make the box bigger expand full screen resize the idea box drag the bar mtp multi token prediction faster writing cuda error illegal memory access crash qwen3.5",
  PixaromaWH: "width height size dimensions",
  PixaromaPortraitLandscape: "rotate orientation flip tall wide multiple of 8 16 32 64 round size snap size divisible by step size must be multiple resolution not accepted size error round to nearest",

  // ── Logic and flow ──
  PixaromaSwitch: "route select choose pick multiplexer",
  PixaromaSwitchWH: "ab toggle size swap",
  PixaromaSwitchSource: "ab bank preset swap variant",
  PixaromaMuteSwitch: "bypass disable enable branch off skip",
  PixaromaGroupSwitch: "group bypass mute enable disable jump go to find locate navigate show on canvas scroll to where is my group arrow sort alphabetical by name order manual custom my own order reorder rearrange drag move up down arrange nested group inside outer keep own state independent separate rgthree fast groups muter bypasser",
  PixaromaSetNode: "variable wireless reroute link tidy no wires",
  PixaromaGetNode: "variable wireless reroute link tidy no wires",
  PixaromaLoopStart: "repeat iterate for each again loop",
  PixaromaLoopEnd: "repeat iterate finish end loop",
  PixaromaCombine: "merge batch accumulate gather join",
  PixaromaXYPlot: "grid compare matrix sweep test chart contact sheet lora strength weight side by side versus vs combination example examples which sampler steps cfg",
  PixaromaRunTimer: "time clock how long duration speed stopwatch resize bigger larger size scale font typeface digits mute silent",
  PixaromaRunLog: "history times record log past runs hardware gpu graphics card vram ram memory specs rtx system benchmark",
  PixaromaMonitor: "vram ram memory usage monitor system resources gpu load cpu usage temperature temp hot heat power draw watts performance meter gauge dashboard hud task manager afterburner nvidia smi free vram clear vram unload models out of memory oom how much memory am i using is my card full peak headroom fits will it fit slow overheating fan",
  PixaromaFreeVram: "free vram clear vram empty vram clean vram unload models unload checkpoint release memory out of memory oom cuda out of memory ran out of memory not enough memory low vram torch cache empty cache gc garbage collect purge flush reset memory two models two stages second model wont load model still loaded stuck in memory make room before after in between passthrough trigger vram debug memory manager",
  NotifyPixaroma: "sound alert ding beep finished done chime",
  PixaromaVersionCheck: "version diagnostic about update which version",

  // ── Utility and editors ──
  SeamlessTilePixaroma: "seamless tileable tiling tile repeat repeating pattern surface pattern texture textures "
    + "wallpaper fabric textile print on demand spoonflower etsy game texture material pbr wrap around circular "
    + "torus no seam seams edge edges join make it tile tiles krea krea2 z-image zimage sdxl sd15 rope flux flux2 "
    + "flux 2 klein flux3 flux 3",
  PixaromaPalette: "palette color colors colour colours main colors dominant colors color picker eyedropper hex hex code "
    + "hex codes rgb swatch swatches color name color names brand colors brand palette lock snap recolor recolour "
    + "replace colors match colors change color change one color recolor product clothes car swap color limit reduce colors quantize posterize flat colors spot colors separation copy palette",
  SeamlessPreviewPixaroma: "seamless preview tile check seam checker test repeat 2x2 3x3 offset half drop half-drop "
    + "half brick half-brick mockup mock-up pattern repeat preview does it tile edge check pass fail",
  SeamlessMaterialPixaroma: "seamless material pbr 3d material blender texture maps normal map normalmap bump bump map "
    + "height map heightmap displacement displace roughness rough map ao ambient occlusion albedo base color "
    + "node wrangler principled bsdf shader game texture unreal unity godot opengl directx tileable texture "
    + "stone brick wood planks floor wall make maps from image",
  SeamlessBorderPrepPixaroma: "seamless border prep frame corner corners corner piece border strip edge trim molding moulding "
    + "inpaint corner mitre miter mitred mitered picture frame tile border wall border frieze band",
  SeamlessBorderKitPixaroma: "seamless border kit frame corner corners 9-slice nine slice 9 slice border-image css web website "
    + "table border box border photoshop illustrator pattern brush frame preview mitre miter picture frame",
  Krea2EnhancerPixaroma: "krea krea2 krea 2 turbo enhancer krea2t enhancer comfyui-krea2t-enhancer capitan01r prompt adherence follow the prompt ignores prompt missing details skips details stronger prompt better prompt following model patch missing node not found github 404 deleted",
  PixaromaLoraLoader: "lora stack weight trigger civitai xy plot compare grid sweep "
    + "moved move folder subfolder lost trigger words red name "
    + "api key token login account not found missing nsfw adult uncensored mature "
    + "civitai.red unrestricted thumbnail preview blocked hidden "
    + "own picture custom image replace cover photo change thumbnail drag drop paste "
    + "upload set preview no picture blank empty box",
  Pixaroma3D: "mesh glb obj camera light render scene 3d",
  PixaromaPaint: "brush draw sketch layers erase paint canvas size from image resolution photo match",
  PixaromaImageComposition: "collage blend layers grade montage composite text layer font ttf otf custom font",
  PixaromaAudioStudio: "music sound video beat visualizer audio reactive",
};
