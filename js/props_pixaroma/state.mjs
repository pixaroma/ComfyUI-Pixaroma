// Props Pixaroma - the node's state: what is saved on node.properties.pixPropsState, and the key that names a Run's
// picture files (same state = same files = ComfyUI's cache holds).
//
// The state is a SCENE: a list of objects (one at first, "+ Add object" adds more), each a prop of the library with
// its slider values P, a preset name, and where it stands on the floor. The camera is stored RELATIVE to the fit of the
// whole scene (az / el in degrees, zoom = distance / fitted distance, px / py = pan in fitted distances), so a shape
// edit keeps the same framing and a Run draws exactly what the face shows.
// This file never imports the library: the shape-aware checks (P against the prop's own sliders) happen where the
// library is loaded (engine.mjs propValues).
// `import * as` (Version Check's rule): a stale cached shared module gives undefined here, not a link error that
// would stop the whole node from loading
import * as SHARED from "../shared/index.mjs";

export const PROP_KEY = "pixPropsState";
// Bump when the picture for the SAME state changes: always for the engine (lights, shadow, camera fit, passes), and for
// library shape changes made BETWEEN releases (the pack version in the key covers them only at a release; until then a
// running ComfyUI keeps a cached Run of the same file names and shows the old picture).
export const ENGINE_VERSION = 159;   // 159 (12-06, slider sweep): parts that went through others or floated at a slider's end: the router's back ports fit a narrow router (the last ones hung past its side); the curved monitor's LED sits on the panel at full curve; the laser printer's paper drawer stays under the deck's round edge on a low printer; long thin pebbles are spaced by their long side (they went through each other); an hourglass keg's top head follows the staves (it stuck 4 cm out through them); a narrow desk's drawer pedestals fit its width (two lay inside each other); a lying willow leaf rests on its blade, not on its stem's end only (2.4 mm up); 158 (12-06, slider sweep): parts that floated at a slider's end now rest on what holds them: the gaming chair's head and lumbar pillows follow a short back; the folding chair's seat reaches both bars at a shallow depth and its back panel reaches the posts on a wide seat; the skateboard's trucks stay under the deck at a long wheelbase; the arch backdrop's round opening stays inside the frame on a low arch (the podium floated 74 mm up); the sandstone rock's layers stay on each other on a thin rock; the crook and flail rest on their fattest ends (they hung 1.5 mm up, 9 mm at 2 m); the laurel wreath's knot sits on the floor (the whole wreath was 1 mm up); 157 (12-06, slider sweep + contact audit): a single locker's open door hangs on hinge leaves from the frame (it hung in the air, its barrels 1 cm off); the desk lamp's upper arm bends up just enough that the head's rim never goes into the base or the floor at a low lean (a low preset dipped 8 mm into the base); the dog house kibble and the popcorn heap settle onto what is under them (a piece 1-3 mm up in the air); a chest of drawers with 2 to 4 columns has a divider between the columns (the middle drawer fronts held on nothing and the gap showed the empty inside); 156 (12-06, contact audit): kitchen parts that stood off what holds them now sit on it: the teapot lids on their rims (1 mm up), the drink in every mug and the food in every bowl and open tin reach the wall (1-2 mm short), the coffee tin's plastic lid sits on the rolled seam (3 mm up), the clip-top jar's rubber seal lies on the mouth and the glass lid (now a thick-rimmed shallow dome) rests on it with the wires on top, the espresso machine's cup-rail posts stand under the rail's corners, the molcajete's pestle lies on the floor; 155 (12-06): the round kitchen scale's display is a curved panel bent with the round wall and its two buttons sit half-sunk in the wall along its slope (they were placed by the flat scale's front: the buttons stood 5 mm off the wall, the display's corners 2 mm), and the mixing bowl on the flat scale sits on its platform (it floated 1 mm over it); 154 (12-06): both corkscrews rebuilt from model sheets: the wing corkscrew stands on a hollow bell with the worm inside, a toothed rack rising through a two-cheek yoke to a flat round knob, its two wings down at its sides on pins, each a gear meshing the rack and a tapered lever with a spoon end (was a turned post with rings and two flat sticks raised in the air); the waiter's friend lies on its side as a gently curved two-scale handle with rivets and a folded knife's back, its worm on a shank resting on the table and a two-step lever with two teeth (was a plain box with a wedge, the worm floating 9 mm up); 153 (12-06): the cocktail shaker with its cap off is open: a short neck rolled at its rim, the strainer plate down inside with about 40 punched holes, the little domed cap a hollow shell lying upside down beside it (was a closed flat top with a dot in its middle and a solid cap); cap on looks as before; 152 (12-06, float audit): the crown regalia's sceptre rests on the cushion (it hovered 3.6 mm over it); 151 (12-06, contact audit): parts that floated off what holds them now touch it, in 38 props (C-stand, beam scale, thumbs-up, grain sack, ukulele, skates, sneaker, crown, fire helmet, piano, fruit piles, softbox, tape dispenser, wall torch, moai, stela, aquarium, street light, motorcycle, book return, photo frame, atomizer, lute, brick pallet, mop bucket, katana, camera, drum, cassette, extinguisher, hydrant, film reel, music stand, safe, crossing sign, canoe); 150 (12-06): the kitchen tongs rebuilt after real locking tongs: U-channel arms with rolled edges that widen into their own cupped scalloped heads, grip sleeves, a rounded hinge on a pin with the pull-ring lock out the back; lying on their side, open in a V or locked with the heads touching; 149 (12-06): the floor's shadow without the sun's depth bias (the floor casts nothing; the bias hid any part within 2-5 mm of it): a thin wire's contact shadow no longer breaks round the point where it touches (the small whisk), contact lines fuller on flat bottoms; 148 (12-06): the colander's holes cut through the steel (a perforated shell, light and the table show through; were rings on the surface), the three feet's tops follow the bowl's underside (they poked through the floor inside); 147 (12-06): the measuring jug's spout a clean pinched lip (no dark slivers: a dense wall turned on 160 sides), the marks raised beads bent onto the tapered wall; 146 (12-06): the open lunch box is the same rounded rectangle as the closed one (rounded rim, inner fillet, floors and divider inside), latch ridges on the body for the clips, the open lid upside down with its clips folded out; 145 (12-06, contact audit): the office chairs' back post starts inside the seat, the gaming chair's side wings touch the back, the desk lamp's shade closes round its cap; 144 (12-06): the column radiators' hubs and feet are smooth rounded cast knuckles, not square blocks; 143 (12-06): the fireplace's flames stay inside the firebox (none through the back, none floating), one board covers the back; the campfire's stones and logs sit on the floor; 142 (12-06): the arc floor lamp's shade rim is a rolled bead, no more saw teeth; 141 (12-06): the knife block with real slots cut into its slanted top (down the slope, recessed) and fix 21's knives standing in them. 140 (12-06): the upside-down ketchup bottle's label wraps the body's own profile (+0.3 mm, edges tucked), no ring at its edges. 139 (12-06): the turner rebuilt: a tapered blade one piece with a flat offset neck, an oval handle with a ferrule, slots fanning with the blade's taper and centred. 138 (12-06): the ladle rebuilt: a flat strip handle leaving the rim at 68 degrees and ending in a hook, laid down the way it really rests (bowl edge + hook on the floor). 137 (12-06): salt and pepper shakers: a classic glass body under a metal screw cap with a rolled edge, the holes cut and sunk into the cap (no raised dots); the pepper mill a smooth turned body with a rounded head and a round finial. 136 (12-06): cutlery rebuilt as one matching set from cross-section rings (rounded handles with a gentle S, a dished spoon bowl, fork tines curving up to round points, a slim knife with a thin edge). 135 (12-06): drinking glasses: every stemmed glass one smooth spline (foot fillet, stem, flare into the bowl, a round inner bottom), the tumbler / pint / shot bottoms rounded, no centre dots on the axis. 134 (12-06): the kitchen knives rebuilt from cross-sections (a thick spine to a thin edge, pointed tips, the bread knife's scallops cut into the edge, the bolster grown into blade and handle, flush rivets). 133 (12-06): the desk lamp's head joint: the hinge pin no longer pokes out of the ball behind the shade, and the ball is smooth. 132 (12-06): the cutting boards without the raised oval handle slot that crossed the juice groove (the user: a bump near the corner), the round paddle board's hanging hole a real hole through its handle (was a raised disc). 131 (12-06): the kettles rebuilt from model sheets (the user: the stovetop lid a thin disc floating over the body, the knob floating, the spout a straight tube with a ball; the tall electric kettle's spout a flat wedge with a gap under it): the stovetop kettle's lid sits in the top opening on a rolled rim with its knob sunk in it, one smooth tapered spout grows out of the lower body under a whistle cap, the arched handle turns on pins held by lugs on the shoulder; the electric jug kettles have a pouring lip moulded into the body, a lid with a hinge, a thick C handle grown out of the body with its switch, a water window set in the side. 130 (12-06): the floor's shadow without the sun's normal offset (the user: a pale disc under the wok and the small frying pan, as if lit from below): the shadow now reaches right under every pan, bowl and low curved base, contact shadows fuller on every prop. 129 (12-06): pan and pot handles join the wall (the user: the stock pot's flat bracket stood off the curved wall with gaps, the loop ends faceted lumps, the knob a faceted cone): the pot's loops sit in soft plates bent round the wall, flared where they enter; every stick handle (frying pan, saucepan, wok) one smooth piece whose root follows the sloped wall below the rim (the bracket block hung off the wall and over the rim); a smooth turned lid knob. 128 (12-06): cabinet handles follow the door: a low wardrobe kept its hinged and sliding handles on the doors (half the door long, kept inside it), its drawers at most 45 % of the front, and a low bookshelf its door knobs. 127 (12-06): sofa throw pillows soft and plump, resting on the seat and leaning on the back cushion (they were hard boxes sunk into both). 126 (12-06): table aprons run into the legs (the user: parts don't touch; a gap at every corner), and a column table's flare is a smooth trumpet (a star of spikes under the top seen from below): dining, farmhouse, writing desk, round table on a column, bistro, bar stool on a column. 125 (12-06): the Z chair's four boards mitred from one side profile, every joint a clean line (the user: a strange thing where they join; the diagonal's end poked out of the back as a ridge). 124 (12-06): the deep soup plate's well slants in through a broad round bottom onto a low foot ring (the user: a straight vertical wall to a flat floor), stacked soup plates nest on their foot rings; no dot at the centre of any plate (a 0.8 mm hole at the axis). 123 (12-06): the gaming chair padded (the user: not comfortable, bricks): plump soft head and lumbar pillows strapped on, sunk into the back; the back wings and the seat sides soft padded bolsters half inside the back and the seat (were rounded boxes and logs). 122 (12-06): the office, gaming and executive chairs' back post runs 4 cm into the back panel at every Back leans value (the user: things in the air; it ended 1 cm under the panel, its cut end showing). 121 (12-06): the tea light's foil cup with fine soft pleats that fade out at the base edge and under the rolled rim (the user: a jagged edge; the pleats were uneven saw teeth sticking out along the floor line and under the rim). 120 (12-06): the chopsticks round with a soft round-over on the thick end and a round tip (were 8-sided with a hard flat cut, the user: end abruptly, a bit squarish), resting on a small ceramic dog-bone rest with a dip where they lie (was a hard block). 119 (12-06): the bottles' ribbed screw caps soft and fluted (the user: the nail polish cap's ridges too sharp, its top read as a saw blade): each rib a smooth wave of 8 points (was 3) and on a small cap no deeper than a share of its width (water, olive oil, hip flask, both nail polish, insulated steel bottle); the jar's screw lid ribs a smooth wave too (Mason, canister, spice jar, small round). 118 (12-04): the rotary phone and the brain rebuilt from model sheets (the user: check brain, gloves, phone, fire helmet for problems): the phone a 1960s desk set (a skirted body with a 42-degree dial slope, a raised cradle with two saddle posts and a plunger, an arched handset with bell cups and the ear-cap seam, the cord hanging from the left cup to a grommet; was a pillow with a crease, two small blocks and a straight bar); the brain with winding gyri of one width (stripe noise along the surface, a narrow fissure, the Sylvian fissure over the temporal lobe), a cerebellum with fine folia fanning from the stem, the pons and the medulla (were blobs split by cracks, a stack of rings and a plain post). 117 (12-04): the fire helmet's ribs are raised in the shell (were rods standing off it), the boxing gloves' thumbs flat pads along the fist (were sausages). 116 (12-04): the sedan and the taxi rebuilt from a ChatGPT four-view blueprint. 115 (12-04): the bison rebuilt from a model sheet (the user: something wrong): a huge hump over the front legs flowing into a big low head with a forehead mop, muzzle and beard, short thick curved horns, a rounded chest, small hindquarters on slim legs, a tufted tail; smooth sculpted hair (was a hippo head and a noisy fleece on tube legs). 114 (12-04): the car family against a sedan model sheet (the user: something wrong): the cabin is one body-coloured shape whose sides lean in, the windows set into it (was a glass box with a roof slab on round rods), the body at a real ride height (was riding at its axles); the passenger cars with a rounded nose and tail, an arched roof (sedan), headlights, tail lights and grilles set into the body. 113 (12-04): the starfish rebuilt as one smooth mesh (the user: something wrong): arms tapering evenly to round tips (were wobbly at every joint), a domed top with rows of bumps along each arm (was a random grid), a clean rounded edge, no lump in the middle. 112 (12-04): the toucan and the dragonfly / damselfly stand on their own feet with nothing under them (the user: no branch, no lily pad, so they can be put on plants); the toucan holds a flat tail out behind, the damselfly's folded wings a smooth mesh (their edge was saw-toothed). 111 (12-04): the toucan's bill as two smooth sweeps (the upper one curving down to the tip, a lower one under it): in the field its 2 mm mouth step left a jagged line down both sides. 110 (12-04): the seal and the walrus with smooth backs (the body was a row of lumps: six round cones smooth-joined bulge at every joint; now a spine sampled along a curve and joined hard). 109 (12-04): the sand mounds of the beach parasol, the surfboard and the sandcastle without the black saw-teeth round their edge (the flat bottom and the skirt shared one row of points, its averaged normal shaded every other rim triangle black). 108 (12-04): the dragonfly's and damselfly's lily pad as a smooth mesh with a thin notch, the dragonfly's leaf curling up at its rim (flat it read as a pie; in the field its edge was a staircase). 107 (12-04): the totem pole's thunderbird against a model sheet: level wing boards with seven round-tipped feathers each (were saw teeth), a hooked beak. 106 (12-04): the Roman eagle standard's eagle rebuilt from a model sheet: wings raised high, each a fan of separate feathers with a shorter covert layer (were stepped blocks), a full chest, a turned head with a hooked beak, a fanned tail, talons round a thunderbolt with zigzag ends, a round plinth. 105 (12-04): the pallet jack rebuilt from a model sheet: round-tipped forks thinning toward the tip, a solid fork frame, the pump housing as an upright with a leaning front, the steer wheels under its back, the tiller standing upright with a D loop; the raised pallet rests on the forks. 104 (12-04): the dragonfly's wings and legs as their own smooth meshes (in the 1 mm field their edges were saw-toothed and the legs lumpy in a close-up). 103 (12-04): the excavator rebuilt from a model sheet (side view overlap 0.78 -> 0.83): track loops with round ends and grouser ribs, a house with a round counterweight tail and an engine hood, a one-block cab with a leaning windscreen, a curved boom, the stick hanging down with its bucket under it. 102 (12-04): the dragonfly measured against a model sheet: it stands on its legs, a big thorax and a head of two large eyes, a segmented abdomen, four long egg-shaped wings leaning out (were flat paddles); the lily pad a bigger leaf with a thin slit (both kinds). 101 (12-04): fire helmet against a model sheet: the ribs radiate from the crown's top (parallel arches read as a bike helmet), the eagle a small ornament. 100 (12-04): boxing gloves rebuilt from a model sheet (a boxy padded fist, the thumb lying along its top, a short cuff with its strap and a real opening; the pair's second glove is a left glove). 99 (12-04): the pine cone measured against its model sheet: 6 big shingle scales per row (about 10 rows, each lower edge over the next), the base narrowing to the stalk, the widest at 40 %. 98 (12-04): the swan and the kangaroo checked against their model sheets: the swan's folded wings and a fuller body section, almond eyes; the kangaroo's chest no longer cut back, its arms in front of it, full-length feet, broader ears, the joey peeking out under the paws. 97 (12-04): the horse family checked against its model sheet: real pointed ears, almond eyes, a cheek, a tail hanging free behind the buttock (the donkey's a thin rope with a tuft), a smooth neck. 96 (12-04): the pine cone, the swan, the horse family (horse, pony, unicorn, zebra, donkey) and the kangaroo rebuilt from model sheets (a closed cone of puffy diamond scales; the animals from their traced side, front and top views). 95 (12-03): laces pulled tight, straight from eyelet to eyelet with one soft arch over the other lace (no more waves). 94 (12-03): the high-top's and the lace-up boot's tongues soft and rounded (no board top, no jagged bits inside the boot), the boot's eyelet strips with a round edge (no white scratch). 93 (12-03): calmer lacing, one eyelet pair fewer on every shoe and thinner laces (3 mm). 92 (12-03): the sneaker tongue's base tucks inside the side panels (no saw-tooth line behind the top eyelet). 91 (12-03): at the throat the tongue BENDS up out of the vamp (no folded corner) and a laced shoe's collar sinks into the rim instead of ending in a horn. 90 (12-03): real lacing, no lace ends shown and no lace through another (each lace goes into an eyelet, the next comes out from under it, the upper of each crossing lies on the lower). 89 (12-03): no shading line down the side at the throat. 88 (12-03): the sneaker's tongue leans back 43 deg (measured on the side view). 87 (12-03): the sneaker's tongue upright and broad over the throat, wider lacing, the collar front rising to meet it. 86 (12-03): the boot's shaft a vase across (heel bulge, ankle waist), the sneaker's tongue wider and upright, its lacing top flatter (3D reference). 85 (12-03): the boot's forefoot upright and boxier (measured on a TRELLIS.2 3D reference). 84 (12-03): the sole's bottom and top follow the toe spring and heel seat again (flat caps were straight chords). 83 (12-03): the sneaker's sole cup edge rounder, its collar flush in the rim. 82 (12-03): shoes rounder (sole from its plan outline, round toe tips, padded tongue, measured heel and ankle curve at the back). 81 (12-03): Chelsea shaft 57 % of the forefoot (measured front view 0.84 -> 0.92), sneaker sides straighter. 80 (12-03): pull loops on the back seam, padded sneaker tongue leaning back, Chelsea elastic panel with a bead (measured: 93 % side overlap both). 79 (12-03): the Chelsea shaft narrower (measured front view).   // 78 (12-03): the low sneaker + both boots driven by tables MEASURED from ChatGPT's blueprint views (refmatch.py): top line, collar, widths, shaft position. 77 (12-03): sneaker + Chelsea proportions matched to ChatGPT's pictures (long low toe, lower throat + collar, the boot's foot 58 % of its length, narrower, 180 mm shaft). 76 (12-03): taco filling without a pit, tomato bits as sunk chunks; Chelsea toe as one ramp, deeper gussets; sneaker toe lower, bolder laces, thicker collar. 75 (12-03): sneaker + boots rebuilt from ChatGPT's simple pictures (superellipse sections, level collar, quarter panel, Chelsea gussets + pull loop + block heel); taco shell edge clean; cake slice alone with round top corners. 74 (12-03): sneaker (rubber toe cap, toe spring, higher instep, bigger tongue) and boot (shaft 16 cm from the floor, wider ankle, bigger elastic sides, a pull loop over the rim) after real references; 73 (12-03): the user's sheet-2 notes: taco filled end to end (no cave), fries less tall at the back, the cake cherry sunk in a low dollop, the cap's peak points forward and is narrower; 72 (12-03): shape sorter cylinder moved to the front-left in full view, rounded edges; 71 (12-03): peacock feathers have vanes along their shafts (ChatGPT round 2); 70 (12-03): wardrobe: a 'Door fronts: Panelled' option (frame + recessed panels with raised fields, a classic skirting base); the Two-door and Old presets use it with a cornice and knobs; 69 (12-03): pine cone scales smooth (were flat-shaded bands), fuller flame tongues (campfire, fireplace, brazier: they read as needles), brain grooves wider (fewer jagged steps); 68 (12-03): broccoli a dome of budded florets on branches, carrot leafy tops (+ a Trimmed option), sandwich layers resting on each other, rounded rose petals (roses, bouquet, wedding cake), orchid lip + column, peacock separate eye feathers, starfish one smooth body, denser brain folds, garlic round cloves; 67 (12-03): light-plane window frames, barrow axle hangers end at the axle, C-stand turtle base, grater hood teeth, pet carrier seen from the front; 66 (12-03): beam-scale head with free beams + trig loop, tambourine slots, lute seen lower, bison hump + side view, chariot sides sweeping to an open back, pistol fuel nozzles, propane collar handle holes, totem wing boards, aquila eagle wings; 65 (12-03): violin f-holes wider, accordion black keys 11 mm proud, moka pouring channel, broad swan bill, taller horse mane + side view (all equines), kangaroo and seal side-on, car wheel arches + axles; 64 (12-03): pine cone wedge scales + an outer lip, square-cut fries, flush cake cream, toothbrush tufts, toucan mouth line, tape pulled out, longer xylophone graduation, crossbow lever under the stock, hollow smoker nozzle, pallet-jack rollers under the tips, soft sand edges (parasol, sandcastle, surfboard), French press spout, flutes filled 2/3, airliner windscreen, dragonfly side-on, higher views (shape sorter, pool table, tyres, fishing stool); 63 (12-03): stump bark ridges (anvil, hammer stump), anvil horn grown from the body, aquarium plants growing from the gravel + fish mid-water, laundry as one soft cloth heap + a draping sleeve, fir-sprig wreath, leafy tree crowns + a thicker oak trunk, one flame builder for the campfire / fireplace / brazier, blanket folds, hay bale flakes; 62 (12-03): puffy popcorn, coal heap of lumps, pretzel seen from above, taco filling in the shell, croissant rounded ends + slanted wraps, pine cone smooth wedge scales, one continuous quill vane, no solid smoke on the incense stick; 61 (12-03): duck wings moulded in, atomizer spray nozzle + tassel + smooth bottle, treasure heap flat foot + coins over the mound + cut gems, boxing fist + thicker thumb (view shows the thumbs), earbuds sunk in the case with ear tips + hinge, sneaker / boot / skate lacing (tongue, eyelets, criss-cross laces), locomotive spoked wheels, squeegee station first + grip, rim, bail, slimmer window squeegee handle; 60 (12-03): kettle open spout, figure skate blade on two stanchions, cap brim edge closed + linear droop, bike helmet finer vents + loose straps, fire helmet rounder crown + curved shield + smooth eagle wings, excavator open scoop bucket (monkey bars + softbox: views only); 59 (12-03): toilet rear deck under the cistern, stopwatch domed back + higher camera, flat screwdriver blade, anchor rebuilt (stock across, spade flukes, rests on stock + fluke, chain links on the floor), grain sack thin folded top, stand mixer pedestal + tapered head + flat base, sandbag slumped pouches + fabric centre, rotary phone smooth cups + one-piece body; 58 (12-03): bowling pin, hand bell handle, genie lamp, alembic, coconut, bowl pot smooth; 57 (12-03): calculator display window, screwdriver blade edge (donut card view only); 56 (12-03): fireplace / campfire / brazier soft merging flames; 55 (12-03): citrus juicer strainer rests on the jug rim; 54 (12-03): rice cooker + waffle maker smooth lids; 53 (12-03): cocktail shaker rounded shoulder + domed cap; 52 (12-03): corkscrew tip pointed, colander handles on the rim, wooden spoon one piece; 51 (12-03): lunch box flat-sided, fridge 3 cm off the floor; 50 (12-03): sundial column, stamp handle, alarm bells smooth (bells right side out); 49 (12-03): extruded curves smooth (no steps); 48 (12-03): flat faces evenly lit (roundBoxGeo rows) + real corners crisp (creaseGeo); 47 (12-01): the forge hearth, the cuckoo clock, the bellows, the squeegee and the price sign rebuilt from references; 46 (12-01 audit): 7 weak animals removed, the T-shirt laid flat, the peach leaf, the hammer stump bark + rings; 29 (12-01): the sphinx rebuilt from a traced side view (face, paws, tail); 30: the Chac Mool rebuilt; 31: the Olmec head;
// 32: the Maya stela and the Maya cylinder vase reliefs carved after reference pictures; 33: the tiki face polish + the
// statue's real legs, feet and held belly; 34: the stela + vase reliefs from black-and-white stencils (sculpt_refs);
// 35: the tiki statue's body from its model sheet (sculpt_x1); 36: the Olmec head from its model sheet (sculpt_04);
// 37: the sphinx from its model sheet (sculpt_x2); 38: the Chac Mool from its model sheet (sculpt_03); 39 (12-02): the
// sphinx from the user's ChatGPT sheet, the stela + vase carved from clean shapes, the molcajete in place of the Chac Mool; 40: the sphinx face from the sheet's depth detail, real ears; 41: the sphinx outline matched to the sheet by overlay; 42: the sphinx's forms (thigh, nemes arch, ear) from a depth comparison; 43: the sphinx compared big with the sheet on a grid (lappets, hood hem, legs, thigh, tail, toes); 44: from line art + depth contours (the hood's bevelled front edge, the bell chest, the cheek turning round); 45: the sphinx REPLACED by the crook and flail (the user: too complex)   // 2 (11-27): the scene unit is capped by its real size (small props' depth + shadow)
// 3 (11-28): zones by prop (one colour per prop) for scenes of several props
// 4 (11-28): library shape fixes (banana, skates, gloves, dice cup, the parts that drew dark inside out)
// 5 (11-29): the 11-29 shape changes to existing props (the chess knight's smooth outline, the day's fixes)
// 6 (11-29 night): the chess knight carved after a real German Staunton knight (traced outline, new collar)
// 7 (11-30): the nutcracker's sword / sceptre hand moved forward (the blade ran through the arm); the bat's new keys
// 8 (11-30): the nutcracker's sword guard on the fist (forearm bent forward), hair hanging to the collar, lever on the back
// 9 (11-30): the nutcracker's back lever removed (the user)
// 10 (11-30): a flying prop's fit takes in the floor under it (its shadow shows); the saucer's new keys (hover, beam)
// 11 (11-30): smooth letters / icons / flag skull / horseshoe / ankh / poster letters (bicubic field), the new heart, the smooth flutes
// 12 (11-30): the scarab's legs rebuilt (out of the body, a knee, a round foot on a bigger base), the sun now a ball
// 13 (11-30): the Christmas stocking's rim smooth (bicubic outline field, 2.5 mm mesh steps)
// 14 (11-30): the canopic jar heads (eyes, beak, muzzle, face), the pirate flag's deeper wave, corrected words (bookshelf,
//     stool, lantern, router, ...), the umbrella light held on its stand at every tilt, the teapot spout above the floor
// 15 (11-30): light stands under 1 m stand on their feet (the desk ring light's legs hung 20 cm in the air)
// 16 (11-30): smooth tricorn brim edge + cowboy hat band (smooth cut), round canopic jars + Japanese teapot (curved profiles)
// 17 (11-30): words name parts they left out (wardrobe drawers, chair stretchers, window sill, spin bike console, buffer
//     stop sleepers, tree fruit / coconuts; a Christmas tree with no ornaments no longer says it has them)
// 18 (11-30): a standing crystal point with a broken base rests on its fracture (it stood on one sharp corner)
// 19 (11-30): review fixes to the words: no fruit on spruce / willow, ornaments only when drawn, cherry fruit, shell chair wires
// 20 (11-30): lying crystal points rest flat on a face of their hull (they balanced on one corner)
// 21 (11-30): words sweep: cornice, legs, shelves, table rails / stretchers / back panel, pipe caps, sofa, podium plates, ...
// 22 (11-30): round desk bell dome and room service cloches (curved profiles)
// 23 (11-30): review 3: a 3-leg round stool with an apron builds (it threw); table / monstera / apple / bookshelf words
// 24 (11-30): review 4: bookshelf bottom doors with no handles; the lower shelf only said on four drawn legs
// 25 (11-30 night): sweep2: "an" before a vowel in every prop's words, "R.I.P.." -> "R.I.P.", the mic's dark grille named,
//     a neckless jar no longer NaN, extreme bottle caps / bowl waves / vase handles stay above the floor, true heights
//     in the lighthouse / robot arm / ankh words, zones notes name every colour drawn (spider web, skates, kitchen set)

export const SIZE_MIN = 256, SIZE_MAX = 2048, SIZE_STEP = 8;
export const MAX_OBJECTS = 8;
export const LOOKS = ["clay", "zones", "depth", "normal", "mask"];
// What the zones picture colours (the user 11-28: "in zones with a lot of objects the colours keep repeating for each
// object"): "part" = the 5 part colours of each prop (the same 5 on every prop), "prop" = one colour per prop, "auto" =
// parts for one prop, one colour per prop for several.
export const ZONE_BY = ["auto", "part", "prop"];
export const zoneByOf = (st) => (st.zoneBy === "part" || st.zoneBy === "prop" ? st.zoneBy : (st.objects?.length || 1) > 1 ? "prop" : "part");
export const LOOK_LABEL = { clay: "Clay", zones: "Zones", depth: "Depth", normal: "Normal", mask: "Mask" };

// The views the buttons jump to (az = degrees round the scene, 0 = the camera in front; el = camera height in degrees).
export const VIEWS = [
  { id: "front", label: "Front", az: 0, el: 4 },
  { id: "q", label: "3/4", az: 34, el: 13 },
  { id: "side", label: "Side", az: 90, el: 4 },
  { id: "top", label: "Top", az: 0, el: 80 },
  { id: "high", label: "High", az: 28, el: 36 },
  { id: "low", label: "Low", az: 28, el: -3 },
];

export const DEFAULT_PROP = "bottle";
export const DEFAULT_CAM = Object.freeze({ az: 34, el: 13, zoom: 1, px: 0, py: 0 });
export const DEFAULT_STATE = Object.freeze({
  objects: [{ id: DEFAULT_PROP, preset: "", P: {}, x: 0, z: 0, y: 0, turn: 0, scale: 1, on: -1 }],
  sel: 0, cam: DEFAULT_CAM, w: 1024, h: 1024, shadow: true, clay: "grey", look: "clay", zoneBy: "auto",
});

const num = (v, d) => (Number.isFinite(+v) && v !== null && v !== "" && typeof v !== "boolean" ? +v : d);
const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const snap = (v) => clampN(Math.round(v / SIZE_STEP) * SIZE_STEP, SIZE_MIN, SIZE_MAX);
const round = (v, k = 1e4) => Math.round(v * k) / k;
const ID_RE = /^[a-z0-9_]{1,40}$/;

/** A prop's slider values as stored: plain numbers / short strings / booleans only, at most 200 keys. */
function cleanP(p) {
  const out = {};
  if (!p || typeof p !== "object" || Array.isArray(p)) return out;
  let n = 0;
  for (const k of Object.keys(p)) {
    if (n >= 200 || !/^[A-Za-z0-9_]{1,40}$/.test(k)) continue;
    const v = p[k];
    if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (typeof v === "string" && v.length <= 60) out[k] = v;
    else if (typeof v === "boolean") out[k] = v;
    else continue;
    n++;
  }
  return out;
}

function cleanObject(o) {
  const s = o && typeof o === "object" ? o : {};
  const turn = ((num(s.turn, 0) % 360) + 360) % 360;
  // the category it was picked from (12-02, browser.mjs catOf): only when present, so an older state saves unchanged
  const cat = typeof s.cat === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(s.cat) ? { cat: s.cat } : {};
  return {
    ...cat,
    id: typeof s.id === "string" && ID_RE.test(s.id) ? s.id : DEFAULT_PROP,
    preset: typeof s.preset === "string" ? s.preset.slice(0, 80) : "",
    P: cleanP(s.P),
    x: round(clampN(num(s.x, 0), -100, 100)),
    z: round(clampN(num(s.z, 0), -100, 100)),
    y: round(clampN(num(s.y, 0), 0, 100)),
    turn: round(turn, 100),
    scale: round(clampN(num(s.scale, 1), 0.05, 20)),
    // what it stands on: the index of another object, or -1 = the floor (11-28; checked against the list below)
    on: Number.isInteger(num(s.on, -1)) && num(s.on, -1) >= 0 ? num(s.on, -1) : -1,
  };
}
/** No support past the list's end, none on itself, no loop (a on b on a): such a link falls to the floor. */
function cleanSupports(objects) {
  objects.forEach((o, i) => { if (o.on >= objects.length || o.on === i) o.on = -1; });
  objects.forEach((o, i) => {
    let j = o.on, n = 0;
    while (j >= 0 && n++ < objects.length + 1) { if (j === i) { o.on = -1; break; } j = objects[j].on; }
  });
  return objects;
}

/** Any stored value -> a whole, safe state (unknown values fall back, numbers clamp). Never throws. */
export function normalize(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const D = DEFAULT_STATE;
  let objects = Array.isArray(s.objects) ? s.objects.slice(0, MAX_OBJECTS).map(cleanObject) : [];
  if (!objects.length) objects = D.objects.map(cleanObject);
  cleanSupports(objects);
  const c = s.cam && typeof s.cam === "object" ? s.cam : {};
  const az = ((num(c.az, D.cam.az) % 360) + 360) % 360;
  return {
    objects,
    sel: clampN(Math.round(num(s.sel, 0)), 0, objects.length - 1),
    cam: {
      az: round(az > 180 ? az - 360 : az, 100),
      el: round(clampN(num(c.el, D.cam.el), -89, 89), 100),
      zoom: round(clampN(num(c.zoom, 1), 0.05, 20)),
      px: round(clampN(num(c.px, 0), -5, 5)),
      py: round(clampN(num(c.py, 0), -5, 5)),
    },
    w: snap(num(s.w, D.w)),
    h: snap(num(s.h, D.h)),
    shadow: typeof s.shadow === "boolean" ? s.shadow : D.shadow,
    clay: typeof s.clay === "string" && /^[a-z0-9_]{1,24}$/.test(s.clay) ? s.clay : D.clay,
    look: LOOKS.includes(s.look) ? s.look : D.look,
    zoneBy: ZONE_BY.includes(s.zoneBy) ? s.zoneBy : D.zoneBy,
  };
}

/** The saved state of a node, normalized (a copy: node.properties is a reactive proxy, VC#31). */
export function stateOf(node) {
  let raw = node?.properties?.[PROP_KEY];
  try { raw = raw ? JSON.parse(JSON.stringify(raw)) : null; } catch (_e) { raw = null; }
  return normalize(raw);
}

/** Write a state onto the node (normalized). The caller decides about the undo step (notifyGraphChanged). */
export function writeState(node, st) {
  if (!node) return;
  if (!node.properties) node.properties = {};
  node.properties[PROP_KEY] = normalize(st);
}

export const clone = (st) => JSON.parse(JSON.stringify(st));

// FNV-1a 32-bit, twice with different seeds -> 16 hex characters (a file name, not security)
function fnv(str, seed) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
/** Everything that changes a Run's pictures or texts (NOT `look`, `sel` or an object's `cat`: they only change the face). */
export function renderKey(st) {
  const objects = st.objects.map(({ cat: _c, ...o }) => o);
  const s = JSON.stringify([ENGINE_VERSION, SHARED.PIXAROMA_JS_VERSION || "", objects, st.cam, st.w, st.h, st.shadow, st.clay, zoneByOf(st)]);
  return fnv(s, 0x811c9dc5) + fnv(s, 0x01000193);
}
