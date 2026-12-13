/**
 * ============================================================================
 *  UgsHubApp.js — UGS Hub (Standalone HTML5 Archive Library for VaultOS)
 * ============================================================================
 *
 *  Dedicated VaultOS app giving credit to the UGS community & public
 *  single-file HTML5 archive on jsDelivr (~2,956 standalone web applets).
 *
 *  Features:
 *   - Live jsDelivr catalog sync with session cache (zero eval / safe JSON parse)
 *   - Smart title formatter (cleans concatenated lowercase IDs into Title Case)
 *   - Instant search (`/` shortcut), A–Z / # letter filter, Favorites & Recent
 *   - In-window sandboxed viewer (`iframe.srcdoc` without `allow-same-origin`,
 *     with safe in-memory Storage polyfill) + Fullscreen + Pop-Out to new tab
 *   - Dedicated Attribution modal linking to the UGS community resources
 * ============================================================================
 */

import { getAppIconSvg } from '../ui/IconRegistry.js';
import { mountFocusEscapeStrip } from '../core/ShortcutManager.js';

const UGS_CATALOG_URLS = [
  'https://cdn.jsdelivr.net/gh/bubbls/ugs-singlefile@main/games.js',
  'https://cdn.jsdelivr.net/gh/bubbls/ugs-singlefile@latest/game.js'
];
const UGS_FILE_BASE = 'https://cdn.jsdelivr.net/gh/bubbls/ugs-singlefile/UGS-Files/';
const UGS_DOC_URL = 'https://docs.google.com/document/d/1_FmH3BlSBQI7FGgAQL59-ZPe8eCxs35wel6JUyVaG8Q/';
const UGS_DISCORD_URL = 'https://discord.gg/rmVsAqkpkA';
const UGS_REPO_URL = 'https://github.com/bubbls/ugs-singlefile';

const STORAGE_FAVS_KEY = 'vault_ugs_favorites_v1';
const STORAGE_RECENT_KEY = 'vault_ugs_recent_v1';
const SESSION_CATALOG_KEY = 'vault_ugs_catalog_cache_v1';
const CATALOG_TTL_MS = 30 * 60 * 1000;
const BATCH_SIZE = 84;
const MAX_RECENT = 40;
const BLANK_TARGET = ['about', 'blank'].join(':');

const mountedCleanup = new WeakMap();
const htmlCache = new Map();
let memoryCatalog = null;

// ---------------------------------------------------------------------------
// 1. Smart UGS Filename -> Clean Readable Title Formatter
// ---------------------------------------------------------------------------

const EXACT_TITLE_OVERRIDES = {
  '1': '1',
  '1v1lol': '1v1.LOL',
  '1v1tennis': '1v1 Tennis',
  '1on1soccer': '1 on 1 Soccer',
  '1on1basketball': '1 on 1 Basketball',
  '2048': '2048',
  '2048cupcakes': '2048 Cupcakes',
  '2doom': '2Doom',
  '3dash': '3Dash',
  '3dasheditor': '3Dash Editor',
  '3dpinballspacecadet': '3D Pinball Space Cadet',
  '9007199254740992': '9007199254740992',
  '99nightsitf': '99 Nights in the Forest',
  'adofai': 'A Dance of Fire and Ice (ADOFAI)',
  'adarkroom': 'A Dark Room',
  'agariolite': 'Agar.io Lite',
  'amongus': 'Among Us',
  'aquaparkio': 'Aquapark.io',
  'btd': 'Bloons TD',
  'btd2': 'Bloons TD 2',
  'btd3': 'Bloons TD 3',
  'btd4': 'Bloons TD 4',
  'btd5': 'Bloons TD 5',
  'btd6': 'Bloons TD 6',
  'diepio': 'Diep.io',
  'fnaf': 'FNAF',
  'fnaf2': 'FNAF 2',
  'fnaf3': 'FNAF 3',
  'fnaf4': 'FNAF 4',
  'fnafworld': 'FNAF World',
  'fnf': 'Friday Night Funkin',
  'holeio': 'Hole.io',
  'krunkerio': 'Krunker.io',
  'paperio': 'Paper.io',
  'paperio2': 'Paper.io 2',
  'pvz': 'Plants vs. Zombies',
  'slitherio': 'Slither.io',
  'sm64': 'Super Mario 64',
  'smb': 'Super Mario Bros',
  'smb2': 'Super Mario Bros 2',
  'smb3': 'Super Mario Bros 3',
  'ultrakill': 'ULTRAKILL'
};

const TYPO_FIXES = [
  [/Capatalist/g, 'Capitalist'],
  [/capatalist/gi, 'capitalist'],
  [/Achievment/g, 'Achievement'],
  [/achievment/gi, 'achievement'],
  [/Ambulence/g, 'Ambulance'],
  [/ambulence/gi, 'ambulance'],
  [/Classesment/g, 'Assessment'],
  [/classesment/gi, 'assessment'],
  [/streangerope/gi, 'strangerope']
];

const UPPER_ACRONYMS = new Set([
  '2d', '3d', '4d', 'ai', 'bmx', 'cd', 'dj', 'dos', 'ds', 'dx', 'ex', 'fnf', 'fnaf',
  'fps', 'gb', 'gba', 'gbc', 'gg', 'gta', 'hd', 'ii', 'iii', 'iv', 'vi', 'vii', 'viii',
  'ix', 'xi', 'xii', 'mmo', 'n64', 'nds', 'nes', 'npc', 'ps1', 'ps2', 'psp', 'pvp',
  'pvz', 'rpg', 'rts', 'snes', 'td', 'tv', 'ufo', 'usa', 'vr', 'ww2', 'wwii', 'x3m',
  'xl', 'xp', 'zx', 'adofai', 'btd', 'sm64', 'smb', 'oot'
]);

const LOWER_CONNECTORS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'off', 'on',
  'or', 'the', 'til', 'till', 'to', 'vs', 'with'
]);

// Compact gaming & common-English lexicon for DP word segmentation of space-less UGS names.
const GAME_WORDS_RAW = `
a about absolute abandoned abyss ace achievement across action adam advance advent adventure
after agar age ages agent ahoy air airline airship aladdin alchemy alex alien aliens all
allocation alone alpha altered amaze amazing ambulance amidst amigo among amorphous ancient
and anemone anemones angel angry animal animals ant antarctica antimatter ants ape apes
apocalypse apple apples aqua arcanoid arcade arch archer archers archery arena aria arkanoid
armor army around arrow art arthur ascent ash assassin assessment asteroid asteroids astro
atari atomic attack auto autumn awakening away awesome axe axis
baby back bad bag baker bakeria balance balatro baldi ball balloon balloons balls banban
band bandicoot bandit bandits banjo bank bar bare barrel base baseball bash basic basics
basket basketball bat bath battle battles battleship battlezone beach beam bear bears beast
beasts beat beats beauty bee bees before begin beginning behind bell bendy best bet between
beyond big bike bikes bill billiards billion billionaire binding bio bird birds bit bitlife
black blackjack blade blades blast blaster blaze blazing blind blitz block blocker blocks
blood bloons blox blue bmx board boat bob boggle boing bomb bomber bomberman bonk bonus
book boom boost boot border boss bosses bottle bounce bouncy bow bowl bowling box boxer
boxing boy boys brain brake brass brawl brazil bread break breaker breaking breakout breath
brewing brick bricks bridge bright bring bro broken bros brotato brother brothers brown
browser brush bubble bubbles buckshot buddy bug buggy bugs build builder building bullet
bullets bullseye bump bumper bunker burger burgeria burn burning burst burrito bus bush
business but button buy by
cabin cactus cadet cafe cage cake cakes caliber call camp can canal candy cannon canoe
canvas canyon cap cape capitalist capybara car card cards cargo carnival carp cars cart
carve case cash casino castle cat catan catch cats cave cavern cell cells celeste center
centipede chain challenge champ champion championship change chaos chapter charge chase
chat cheap check checkers cheese cheeseria chef chess chicken chief child chill china
chip chips chocolate choice chop chrome chrono church circle circus citadel city civilization
claim clan clash class classic classroom claw clay clean clear click clicker cliff climb
climber climbing clock clone close cloud clouds clown club cluckeria cluster coach coast
coat cobra code coffee coin coins cold collect collector college colony color colors combat
combo come command commander commando company complete completing complex computer cone
conflict conker connect connections conquer conquest construct content contest control cook
cookie cooking cool coop cop cops copy core corner corp cosmic cosmos cost cotton couch
count counter country court cover cow cowboy crab crack craft crafter crash crate crawl
crawler crazy create creator creature creep creeper crew cricket crime crimson crisis
critical cross crossing crow crown crush crust crypt crystal cube cubes cue cup cupcake
cupcakeria cupcakes cuphead cure curl curse cursed custom cut cute cyber cyborg cycle
dad daily damage dance danger dangerous dare dark darkness dart darts dash data date dawn
day daylight days dead deal dealer death deck deep deer defeat defend defender defense
degenerate deltarune deluxe demands demo demon demons derby desert design destiny destroy
destruction detective devil dexter diamond diamonds dice die diep dig digger digital dim
dimension dimensions dino dinosaur dinosaurs dirt dirty disco discovery disk dissonance
distant dive diver divide division do doc dock doctor dodge dog doge dogs doll dollar
dolphin domain dome dominate don donkey donut donuteria doodle doom door doors dot dots
double down downhill draco dragon dragons draw dream dreamland dress drift drill drink
drive driver driving drop dropper drum drums dual duck ducklife ducks dude duel duelist
dug duke dumb dummy dune dungeon dungeons dunk duo dust duty dwarf
each eagle eaglercraft earn earth earthbound east easter easy eat echo eclipse edge editor
egg eggy eight eighth eights electric element elemental elements elephant elevator elf
elite elk else emblem emerald emergency emperor empire employee empty end endless enemy
enemies energy engine enter epic episode era escape escaping eternal euro eve even
evening ever every evil evolution evolve exam examination extreme eye eyes
fable face factory fade fail fair fairy fall fallen falling family famous fancy fang
fantasy farm farmer farming fast fat fate father fault fear feast feather feed feel feet
fence feral festival fever few field fierce fifteen fifth fifty fight fighter fighting
figure file fill film final find fine finger finish fire fireboy firefox firewall first
fish fisher fishing fist fit five fix flag flame flames flash flat flee fleeing fleet
flesh flight flip float flood floor flora flow flower flowers flu fly flying foam focus
fog fold follow food fool foot football for force forces ford forest forever forge forget
fork form fort fortress fortune forty forward fossil foul found fountain four fourth fox
fraction fragment frame france freak freddy freddys free freecell freedom freeze freezeria
french frenzy fresh friday fried friend friendly friends fright frog frogies frogs from
front frontier frontiers frost frozen fruit fruits fry fuel full fun funkin funny fur
furnace fury fusion future
gaia galactic galaxy galaga galaxian gamble gambler gamblers game games gaming gang
gangster gap garage garbage garden garlic garten gas gate gates gather gear gears gecko
gem gemcraft gems general genesis genie gentle geometry get getaway ghost ghosts giant
giants gift girl girls give glacier gladihoppers gladiator glass glazed glide glider
glimmer glitch global globe gloom glory glove glow glue go goal goat goblin goblins god
gods going gold golden goldeneye golf golem good goose gorilla got grab grace grade
grand granny grant grape grass grave graveyard gravity gray great greed greedy green
grenade grey grid griffin grill grim grind grindcraft grip grit groan groove ground group
grow growth grub guard guardian guess guest guide guild guitar gun gungeon gunner guns
guy guys gym
hack hacker hades hair half hall halloween halo ham hammer hamster hand hands hang hangman
happy harbor hard hardest harmony harvest hat hatch hate haunt haunted have haven hawk
hazard hazards head heads heal health heart hearts heat heaven heavy hedge hedgehog
heel height heist heli helicopter hell hello helmet help henry her herb herd here hero
heroes hex hexagon hey hidden hide high highway hike hill him hippo his history hit
hive hockey hold hole holiday hollow home homeless hominid honey hood hook hoop hoops
hop hopper horde horizon horn horror horse hospital host hot hotdoggeria hotel hound
hour hourglass hours house hover how howl hub huge human humble hump hundred hunger
hungry hunt hunter hunters hunting hurdle hurricane hurry hurt hut hybrid hydra hyper
ice icicle icy icon idea ideal idle igloo ignite illusion image imagine impact imperial
impossible in inc inch incident include incoming incredible incremental indie industrial
infantry infect infection infinite infinity infiltrating info ink inn inner insane insect
inside inspect instant instlife instinct intel intense interactive interest interstellar
into invade invader invaders invasion invent iron is isaac island islands it italy item
items its ivory
jack jacksmith jade jail jam japan jar jaw jazz jeep jelly jester jet jetpack jewel jewels
jigsaw job johnny join joint joke joker jolly journey joust joy joyride judge juice jump
jumper jumpers jumping jungle junior junk just justice
kaiju kangaroo karate karlson kart karts katana kazooie keep keeper key keyboard keys
kick kid kids kill killer kind king kingdom kings kirby kiss kitchen kite kitten kittens
kitty knight knights knock knot know koopa kong kombat kraken krunker kung
lab label labyrinth ladder lady lag lagoon lair lake lamb lamp lance land lander landing
lands lane lantern lap large laser last late launch launcha lava lawn layer lazy lead
leader leaf league leak lean leap learn least leather leave led ledge left leg legacy
legend legendary legends lego lemon lemonade length lens leopard less lesson let lethal
letter letters level levels lever liar liberty library license lid lie life lift light
lightning like lil lily limb lime limit line linear link links lion lip liquid list lit
lite little live lives lizard load loaf lobby local location lock locker loco lodge log
logic lol lone lonely long look loop loot lord lords lore lose loser lost lot lotus loud
lounge love lover low lower loyal luck lucky luigi lumber lunar lunch lunge lure lush
machine mad madalin madness mafia magma magic magical magnet maid mail main major
majora make maker mall mama mammoth man manager mania manor mansion manual map maple
marble march mario mark market mars marsh mart martial mask mass master masters mat
match math matrix matter max mayhem maze mazes mccoy me meadow meal mean meat mech
mecha mechanic medal media medieval mega melee melon melt meltdown member memory men
mental menu meow merchant mercy merge mesa mesh mess metal meteor method metro mice
micro mid middle midnight might mighty mike military milk mill millipede million
millionaire mimic mind mine minecraft miner mineral mines minesweeper mini minimal
minish minor minus minute minutes miracle mirror missile mission missions mist mister
mix mixer mo mocharia mod mode model modern mods mole moment monkey monkeys monster
monsters month mood moon moose mop moral more morning mortal moss most motel mother
motion moto motor motorcycle mount mountain mountains mouse mouth move movers movie
movies mr ms muck mud muffin mug multi multiplayer mummy murder muscle museum mushroom
music mutant mute my mystery myth
nail name nano nap narrow nation native natural nature naval navy near neat nebula neck
need needle negative neighbor neon nerd nes nest net network neutral never new news next
nexus ngu nice nick night nightmare nights nine ninja nitro no noble nod node noise
nomad nonogram noodle noon nordic normal north nose not note notes nothing notice nova
novel now nuclear nukem number numbers nurse nut
oak oar oasis oat obey object ocean ocarina odd odds odyssey of off office officer
offline ogre oh oil old olive olympic omega omori on once one online only ooze open ops
optic orange orbit orbital orc order ore organ origami origin origins orphan ostrich
othello other otter our out outbreak outlast outlaw outpost outrun outside oval oven
over overdrive overflow overhead overland overload override overtake owl own owner ox
oxygen
pace pack package pacman pad paddle page paid pain paint painter pair palace paladin palm
pan pancake pancakeria panda pandas pandemic panic panther pants papa papas paper
paperclips paperio paradise paradox parallel park parking parrot part particle party pass
passage password past pasta pastaria paste pat patch path patrol pattern pause paw pawn
pay payload peace peach peak peanut pearl peasant pebble pedal pedro peek peel peg
penguin penny people pepper perfect peril period perk perm pest pet petal phantom phase
phoenix phone photo photon physics piano pick pickle picnic pico picross picture pie
piece pieces pier pig piggies piggy pike pile pill pillar pilot pin pinball pine ping
pink pint pioneer pipe pirate pirates pit pitch pixel pizza pizzeria place plague plain
plan plane planet planets plank plant plants plasma plastic plate platform platformer
platinum play player players playground playtime plaza please plot plow plug plum
plunder plunge plus plush pocket pod podium poem point points poison poke pokemon poker
polar pole police policy polish polo poly polygon pond pong pony pool poor pop popcorn
poppy popular porch pork port portal porter pose position positive possess post pot
potato potion potions pouch pound pour powder power powers practice prairie praise
prank pray predator prehistoric premier prepare present preserve press pressure pretty
price pride priest primal prime prince princess principal print prison prisoner private
prix prize pro probe problem process prod produce product prowl profile profit program
progress project prom promise promo prompt proof prop propel proper property prophet
protect protest proto prototype proud prove provide ps1 ps2 psp psycho pub public puck
puddle puff pug pull pulse pump pumpkin punch punk pup puppet puppy pure purple purpose
purse pursue pursuit push putt puzzle puzzles puyo pyramid
quad quake quality quantum quarry quarter quartz quasar queen quest quick quiet quill
quilt quit quiz
rabbit race racer racers racing rack radar radical radio radish radius raft rage raid
rail railroad rain rainbow raise rake rally ram ramp ranch random range ranger rank rapid
rare rat rate ratio rattle rave raven raw ray raze reach react reaction read ready real
realm reap reaper rear reason rebel rebellion reborn rebuild recall receive recent recipe
reckon record recover recruit red redeem redo reduce reef reel ref reflect reform refuge
refund regal region register regret regular reign rein reject relate relax relay release
relic relief reload rely remain remake remastered remember remind remote remove render
rent repair repeat replace replay reply report republic request require rescue research
reserve reset reside resist resolve resort resource resources respect respond rest
restaurant restore result resume retail retain retire retreat retro return returns reveal
revenge revenue reverse reversi review revise revive revolt revolution reward rewritten
rex rhythm rib ribbon rice rich riddle ride rider ridge rifle rift right rigid rim ring
rings riot rip ripe rise rising risk rival river road roam roar roast rob robber robbery
robe robin robo robot robotic robots rock rocket rocks rocky rod rodeo rogue roll roller
roman romance roof rooftop rook rookie room rooms roost root rope rose rot rotate rotor
rotten rough roulette round route routine rover row royal royale rub rubber ruby rudder
rude ruff rug ruin ruins rule ruler rumble run runaway rune runner running rush rust
rusty
saber sack sacred sad saddle safari safe safety saga sage sail sailor saint salad sale
salon salt salute salvage same samurai sand sandals sandbox sandwich sane santa sapphire
sash sat satellite satin satisfy sauce saucer sauna savage save savior savor saw say
scale scalp scam scan scar scare scarecrow scarf scarlet scary scatter scene scent
school science scissor scissors scoop scooperia scooter scope score scorpion scout
scrabble scrap scrape scratch scream screen screw script scroll scrub scuba sculpture
sea seal seam search season seat second seconds secret secrets sector secure security
see seed seek seeker seem seen seep segment seize select self sell semi send senior
sense sensor sent sentry separate sequel sequence serene series serious serpent servant
serve server service session set settle seven seventh seventy several severe sew sewer
shade shadow shadows shaft shake shallow sham shame shape share shark sharp shatter
shave she shear shed sheep sheer sheet shelf shell shells shelter shepherd sheriff shield
shift shimmer shin shine shiny ship shire shirt shiver shoal shock shockers shoe shoes
shoot shooter shooters shooting shootout shop shopping shore short shot shotgun should
shoulder shout shove shovel show showdown shower shred shrew shriek shrimp shrine shrink
shrub shrug shuffle shut shutter shuttle shy sibling sick side siege sift sigh sight
sign signal silent silk silly silver sim similar simple simulator sin since sing single
sink sins sip sir siren sister sit site six sixth sixty size skate skater skeleton sketch
ski skid skill skills skim skin skip skirt skull sky skies slab slack slam slap slash
slate slave slay slayer sled sledge sleep sleepy sleet sleeve slice slices slick slide
slight slime slimy sling slingshot slip slipper slit slope slot slots slow slug slumber
slump slurp sly smack small smart smash smear smell smile smirk smith smoke smoky
smooth snack snag snail snake snap snare snarl snatch sneak sneaker sneer sneeze sniff
sniper snipers snooker snoop snore snorkel snout snow snowboard snowy snug soak soap
soar sob soccer social society sock socket soda sofa soft soil solar sold soldier sole
solid solo solitaire solve some somebody someone something sometime son sonar song sonic
soon soot soothe sore sorrow sort soul sound soup sour source south space spaces
spade spades spam span spank spare spark sparkle sparrow spasm spawn speak spear
special species speck spectacle speed spell spells spend sphere spice spicy spider
spike spikes spill spin spinal spindle spine spinner spiral spire spirit spirits spit
spite splash splat splice splinter split spoil spoke sponge sponsor spook spooky spool
spoon sport sports spot spotlight spout sprain sprawl spray spread spree sprig spring
sprint sprite sprout spruce spud spun spur spurn spy spyro squad squadron square squash
squat squeak squeal squeeze squid squint squire squirm squirrel squirt stab stable
stack stadium staff stage stagger stain stair stairs stake stale stalk stall stallion
stamina stamp stampede stand standard star stare starfish stark stars start starter
startup starve stash state static station statue status stay steady steak steal stealing
stealth steam steed steel steep steer stem step stereo stern stew stick stickman
stickmin sticky stiff still stilt sting stinger stink stint stir stitch stock stocking
stomp stone stones stony stood stool stoop stop storage store stork storm story stout
stove stow straight strain strait strand strands strange stranger strap straw strawberry
stray streak stream street strength stress stretch strict stride strife strike striker
string strip stripe strive stroke stroll strong struck structure struggle strum strut
stub stubborn stuck stud student studio study stuff stumble stump stun stunt stunts
stupid sturdy style sub subject submarine submit subzero subway succeed success such
suck sudden sudoku suffer sugar suit suite sulfur sum summer summit summon sun sunday
sunflower sunk sunlight sunny sunrise sunset sunshine super superhero supernova supply
support supreme sure surf surfer surfers surge surgeon surplus surprise surrender
surround survey survival survive survivor sushi sushiria suspect suspend swamp swan swap
swarm swat sway swear sweat sweater sweep sweet swell swept swerve swift swim swimmer
swing swipe swirl switch sword swords sworn symbol symphony sync synth system
table tablet tack tackle taco tactics tag tail tailor taint take tale tales talk tall
tame tan tangle tank tanks tap tape tar target tariff tarmac tart task taste tasty
tatter tattoo taunt tavern tax taxi tea teach teacher team tear tease tech techno
teddy tee teen teeth teleport telescope tell temp temper tempest temple tempo tempt ten
tenant tend tender tennis tenor tense tent tenth term terminal terrace terrain terraria
terrible terrific territory terror test tetris tetrio text texture thank that thaw the
theater theft their them theme then theory there thermal these they thick thief thigh
thin thing things think third thirst thirteen thirty this thorn thorough those though
thought thousand thread threat three threes thresh threshold threw thrift thrill thrive
throat throne throng throttle through throw thrust thud thug thumb thump thunder thursday
thus thwart thy tick ticket tickle tidal tide tidy tie tiger tight tile tiles till tilt
timber time timer times timid tin tingle tinker tinsel tint tiny tip tiptoe tire tired
tissue titan title to toad toast today toddler toe together toil token told tolerate toll
tomb tome tomorrow ton tone tongs tongue tonight too took tool tools toot tooth top topic
topple torch tore torment tornado torpedo torrent tortoise toss tossing tot total totem
touch tough tour tourist tournament tow toward towel tower towers town toxic toy trace
track tracks tractor trade trader traffic tragedy trail trailer train trainer trait
traitor tram tramp trance tranquil transfer transform transit translate transport
transporter trap trash travel tray tread treasure treat treaty tree trees trek tremble
trench trend trial trials triangle tribe trick tricky trident trigger trim trimps trio
trip triple triumph trivia troll trolley troop troops trophy tropic tropical trot trouble
trough troupe trouser trout truce truck true truly trump trumpet trunk trust truth try
tub tuba tube tuck tuesday tuft tug tulip tumble tuna tune tunnel turban turbo turf
turkey turmoil turn turnip turret turtle tusk tutor tutorial tuxedo tv tweak tweed tweet
twelve twenty twice twig twilight twin twine twinkle twirl twist twitch two tycoon type
typhoon tyrant
ufo ugly ultimate ultra ultrakill umbrella umpire unable unblocked unbound uncle uncover
under underground understand undertale undo undead unfair unfold unicorn uniform union
unique unit unite unity universal universe unknown unless unlike unlock unlocked unlucky
uno unpack unreal unseen unstable until up update upgrade uphold upon upper upright
uprising uproar upset upside upward urban urge urgent us usa use user usual utility
vacation vacuum vague vain vale valet valid valley valor value valve vampire van vandal
vane vanilla vanish vanity vapor variable variety various varnish varsity vary vase vast
vault veal vector veer vegan vegetable vehicle veil vein velvet vend vendor venge
vengeance venom vent venture venue verb verdict verge verify verse version versus very
vessel vest veteran veto vex via vial vibrant vibrate vice vicious victim victor victory
video view vigil vigor viking vile villa village villain vine vinegar vineyard vintage
violet violin viper viral virgin virtual virtue virus visa vise visible vision visit
visitor visor vista visual vital vitamin vivid vixen vocal vodka vogue voice void volcano
volley volleyball volt voltage volume volunteer vomit vote vouch vow vowel voyage vr
vulture
wad waddle wade wafer waffle wag wage wager wagon waist wait waiter wake waker walk
walker wall wallet wallop wallow walnut walrus wand wander want war ward warden ware
warehouse warfare warm warmth warn warp warrant warrior wars wart wary wash wasp waste
wasteland watch water waterfall watergirl watermelon wave waves wax way ways we weak
wealth weapon weapons wear weary weather weave web wed wedding wedge wednesday weed week
weekend weekly weep weigh weight weird welcome weld welfare well welt went wept were
werewolf west western wet whack whale wharf what wheat wheel wheely wheels when where
whether which whiff while whim whine whip whir whirl whisk whisker whiskey whisper whistle
white whittle whiz who whole whom whoop whose why wick wicked wicket wide widow width
wield wife wig wiggle wild wilderness wildlife will willow wilt wimp win wince winch wind
window windy wine wing wingeria wings wink winner winter wipe wire wisdom wise wish wisp
wit witch with wither within without witness wizard wobble woe wok woke wolf woman womb
won wonder wood wooden woods woof wool word wordle words wore work worker world worlds
worldwide worm worn worry worse worst worth worthy would wound wove wrangle wrap wrath
wreath wreck wren wrench wrestle wretch wriggle wring wrinkle wrist write writer wrong
wrote wrung wry
xenon xray
yacht yahoo yak yam yank yard yarn yawn yay yeah year yearly years yeast yell yellow yelp
yes yesterday yet yeti yield yoga yogurt yoke yolk yonder yoshi you young your yours
yourself youth yoyo yule yummy
zany zap zebra zen zero zest zigzag zinc zip zipper zombie zombies zombs zone zoo zoom
zucchini
`;

const LEXICON = new Set(
  GAME_WORDS_RAW.trim().split(/\s+/).map((w) => w.toLowerCase()).filter(Boolean)
);
const MAX_WORD_LEN = 16;

const NON_IO_WORDS = new Set([
  'mario', 'wario', 'radio', 'studio', 'audio', 'trio', 'patio', 'ratio', 'bio',
  'folio', 'scenario', 'cardio', 'brio', 'rio', 'curio', 'tokio', 'portfolio'
]);

const PREFERRED_CONNECTORS = new Set(['and', 'the', 'of', 'in', 'to', 'for', 'vs']);

function segmentConcatenatedWord(token) {
  const lower = token.toLowerCase();
  if (lower.length <= 3 || LEXICON.has(lower)) return [lower];

  const n = lower.length;
  // dp[i] = { score, prev } where lower score is better
  const dp = new Array(n + 1);
  dp[0] = { score: 0, prev: -1, known: true };

  for (let i = 1; i <= n; i++) {
    let best = { score: Infinity, prev: 0, known: false };
    const startMin = Math.max(0, i - MAX_WORD_LEN);
    for (let j = startMin; j < i; j++) {
      const sub = lower.slice(j, i);
      const len = i - j;
      if (LEXICON.has(sub)) {
        let wordCost;
        if (len === 1) wordCost = sub === 'a' ? 3.2 : 6.0;
        else if (PREFERRED_CONNECTORS.has(sub)) wordCost = len === 2 ? 1.15 : 0.72;
        else if (len === 2) wordCost = 1.9;
        else wordCost = 1.0 - Math.min(0.45, len * 0.04);
        const cand = dp[j].score + wordCost;
        if (cand < best.score) {
          best = { score: cand, prev: j, known: true };
        }
      }
    }
    // Allow absorbing an unknown chunk (proper noun / brand name) instead of fracturing it into letters
    for (let j = Math.max(0, i - 14); j < i; j++) {
      const len = i - j;
      if (len < 2) continue;
      const cand = dp[j].score + 3.6 + len * 0.42;
      if (cand < best.score) {
        best = { score: cand, prev: j, known: false };
      }
    }
    if (!Number.isFinite(best.score)) {
      best = { score: dp[i - 1].score + 7, prev: i - 1, known: false };
    }
    dp[i] = best;
  }

  // Reconstruct segments and merge adjacent unknown fragments
  const rawParts = [];
  let cur = n;
  while (cur > 0) {
    const step = dp[cur];
    rawParts.push({ text: lower.slice(step.prev, cur), known: step.known });
    cur = step.prev;
  }
  rawParts.reverse();

  const merged = [];
  for (const part of rawParts) {
    if (merged.length > 0 && !part.known && !merged[merged.length - 1].known) {
      merged[merged.length - 1].text += part.text;
    } else {
      merged.push({ ...part });
    }
  }

  // Trailing `.io` game suffix check (only when the last segment isn't a real -io word like mario/studio)
  if (lower.endsWith('io') && lower.length >= 6) {
    const lastSeg = merged[merged.length - 1];
    if (!lastSeg || (!NON_IO_WORDS.has(lastSeg.text) && !lastSeg.known)) {
      const stem = lower.slice(0, -2);
      if (!stem.endsWith('t') && !stem.endsWith('c') && !stem.endsWith('n') && !stem.endsWith('s')) {
        const stemParts = segmentConcatenatedWord(stem);
        if (stemParts.length > 0) {
          stemParts[stemParts.length - 1] = stemParts[stemParts.length - 1] + '.io';
          return stemParts;
        }
      }
    }
  }

  // If almost nothing matched dictionary words, keep the original token intact
  const knownChars = merged.reduce((sum, p) => sum + (p.known && p.text.length >= 2 ? p.text.length : 0), 0);
  if (knownChars < n * 0.45) {
    return [lower];
  }

  return merged.map((p) => p.text);
}

function formatSingleWord(word, isFirst) {
  if (!word) return '';
  if (word.endsWith('.io') && word.length > 3) {
    const base = word.slice(0, -3);
    return base.charAt(0).toUpperCase() + base.slice(1) + '.io';
  }
  const lower = word.toLowerCase();
  if (/^\d+(st|nd|rd|th)$/i.test(lower)) return lower;
  if (/^v\d+(\.\d+)*$/i.test(lower)) return lower;
  if (/^\d+[a-z]?$/i.test(lower) && UPPER_ACRONYMS.has(lower)) return lower.toUpperCase();
  if (UPPER_ACRONYMS.has(lower)) return lower.toUpperCase();
  if (lower === 'vs') return 'vs.';
  if (!isFirst && LOWER_CONNECTORS.has(lower)) return lower;
  if (lower === 'papas') return "Papa's";
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function formatUgsTitle(rawFile) {
  let base = String(rawFile || '').trim();
  base = base.replace(/\.html?$/i, '');
  if (/^cl/i.test(base) && base.length > 2) {
    base = base.slice(2);
  }
  base = base.trim();
  if (!base) return String(rawFile || 'Untitled Game');

  const compactKey = base.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (EXACT_TITLE_OVERRIDES[compactKey]) {
    return EXACT_TITLE_OVERRIDES[compactKey];
  }

  for (const [pattern, replacement] of TYPO_FIXES) {
    base = base.replace(pattern, replacement);
  }

  // Preserve parenthetical suffixes like (v10) or (ALT)
  let suffix = '';
  const parenMatch = base.match(/\s*(\([^)]{1,24}\))\s*$/);
  if (parenMatch) {
    suffix = ' ' + parenMatch[1];
    base = base.slice(0, parenMatch.index).trim();
  }

  // Split camelCase, underscores, hyphens, and number boundaries while preserving 2D/3D/1v1/1on1/x3m/ordinals
  let spaced = base
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/\b(2d|3d|4d|n64|ps1|ps2|ww2|1v1|1on1|x3m)\b/gi, (m) => ` ${m} `)
    .replace(/(2d|3d)/gi, ' $1 ')
    .replace(/(\d+)(st|nd|rd|th)(?=[a-z]|$)/gi, ' $1$2 ')
    .replace(/([a-z])(\d)/gi, (m, a, b) => {
      if ((a === 'n' && b === '6') || (a === 'v' || a === 'V')) return a + b;
      return `${a} ${b}`;
    })
    .replace(/(\d)([a-z])/gi, (m, a, b, offset, str) => {
      const rest = str.slice(offset).toLowerCase();
      if (/^(2d|3d|4d|1v1|1on1|\d+(?:st|nd|rd|th)(?:\s|$)|\d+in1(?:\s|$))/.test(rest)) return a + b;
      return `${a} ${b}`;
    })
    .replace(/\s+/g, ' ')
    .trim();

  const rawTokens = spaced.split(' ').filter(Boolean);
  const finalWords = [];

  for (const tok of rawTokens) {
    // Only run dictionary segmentation on purely lowercase alphabetical runs of 5+ chars
    if (/^[a-z]{5,}$/.test(tok) && !UPPER_ACRONYMS.has(tok)) {
      const parts = segmentConcatenatedWord(tok);
      for (const p of parts) finalWords.push(p);
    } else {
      finalWords.push(tok);
    }
  }

  // Handle trailing `ALT` cleanly as `(Alt)`
  if (finalWords.length > 1 && finalWords[finalWords.length - 1].toLowerCase() === 'alt') {
    finalWords.pop();
    suffix = ' (Alt)' + suffix;
  }

  const formatted = finalWords
    .map((w, idx) => formatSingleWord(w, idx === 0))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  return (formatted || base) + suffix;
}

// ---------------------------------------------------------------------------
// 2. Storage, Helpers & Safe Game Loader
// ---------------------------------------------------------------------------

function readStoredIds(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()) : [];
  } catch {
    return [];
  }
}

function writeStoredIds(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}
}

function normalizeUgsFileName(raw) {
  const s = String(raw || '').trim();
  if (s.includes('.') && s.lastIndexOf('.') > 0) return s;
  return s + '.html';
}

function getUgsFileUrl(raw) {
  return UGS_FILE_BASE + encodeURIComponent(normalizeUgsFileName(raw));
}

function getLetterBucket(title) {
  const ch = String(title || '').trim().charAt(0).toUpperCase();
  return ch >= 'A' && ch <= 'Z' ? ch : '#';
}

function hashHue(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 360;
}

function getMonogram(title) {
  const words = String(title || '').replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return (words[0] || 'UG').slice(0, 2).toUpperCase();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseCatalogFromScriptText(scriptText) {
  // Safely extract `let files = [ ... ];` without executing third-party code.
  const startIdx = scriptText.indexOf('[');
  const endIdx = scriptText.indexOf('];');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error('Could not locate UGS item list in catalog payload.');
  }
  const arraySlice = scriptText.slice(startIdx, endIdx + 1);
  // Extract quoted strings safely even if trailing commas exist in JS source.
  const entries = [];
  const seen = new Set();
  const strRegex = /"((?:\\.|[^"\\])*)"/g;
  let match;
  while ((match = strRegex.exec(arraySlice)) !== null) {
    let raw = match[1];
    try {
      raw = JSON.parse(`"${raw}"`);
    } catch {
      // keep raw string if escape decode fails
    }
    const trimmed = String(raw || '').trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    const title = formatUgsTitle(trimmed);
    entries.push({
      id: trimmed,
      title,
      letter: getLetterBucket(title),
      searchKey: `${title.toLowerCase()} ${trimmed.toLowerCase()}`,
      hue: hashHue(title)
    });
  }
  if (!entries.length) {
    throw new Error('UGS catalog was empty.');
  }
  entries.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
  return entries;
}

async function fetchUgsCatalog(forceRefresh = false) {
  if (!forceRefresh && Array.isArray(memoryCatalog) && memoryCatalog.length > 0) {
    return memoryCatalog;
  }

  if (!forceRefresh) {
    try {
      const rawCache = sessionStorage.getItem(SESSION_CATALOG_KEY);
      if (rawCache) {
        const parsed = JSON.parse(rawCache);
        if (parsed && Array.isArray(parsed.ids) && Date.now() - Number(parsed.ts || 0) < CATALOG_TTL_MS) {
          memoryCatalog = parsed.ids.map((id) => {
            const title = formatUgsTitle(id);
            return {
              id,
              title,
              letter: getLetterBucket(title),
              searchKey: `${title.toLowerCase()} ${id.toLowerCase()}`,
              hue: hashHue(title)
            };
          });
          memoryCatalog.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
          return memoryCatalog;
        }
      }
    } catch {}
  }

  let lastErr = null;
  for (const url of UGS_CATALOG_URLS) {
    try {
      const res = await fetch(url, { cache: forceRefresh ? 'no-cache' : 'default' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const catalog = parseCatalogFromScriptText(text);
      memoryCatalog = catalog;
      try {
        sessionStorage.setItem(SESSION_CATALOG_KEY, JSON.stringify({
          ts: Date.now(),
          ids: catalog.map((item) => item.id)
        }));
      } catch {}
      return catalog;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Failed to load the UGS catalog from jsDelivr.');
}

async function fetchGameHtml(gameId) {
  if (htmlCache.has(gameId)) {
    return htmlCache.get(gameId);
  }
  const res = await fetch(getUgsFileUrl(gameId));
  if (!res.ok) {
    throw new Error(`Could not download applet file (HTTP ${res.status}).`);
  }
  const html = await res.text();
  if (!html || html.length < 40) {
    throw new Error('Downloaded applet file was empty.');
  }
  // Keep memory footprint bounded to last 4 played single-file games
  if (htmlCache.size >= 4) {
    const oldestKey = htmlCache.keys().next().value;
    htmlCache.delete(oldestKey);
  }
  htmlCache.set(gameId, html);
  return html;
}

// Prepend a safe in-memory Storage polyfill for opaque-origin srcdoc iframes
// so games that touch window.localStorage / sessionStorage don't throw SecurityError,
// while staying 100% isolated from VaultOS cookies and Firebase auth tokens.
function wrapHtmlForSandboxedFrame(rawHtml) {
  const storageShim = `<script>(function(){function makeMemStorage(){var d=Object.create(null);return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,String(k))?d[String(k)]:null;},setItem:function(k,v){d[String(k)]=String(v);},removeItem:function(k){delete d[String(k)];},clear:function(){d=Object.create(null);},key:function(i){return Object.keys(d)[i]||null;},get length(){return Object.keys(d).length;}};}try{void window.localStorage;}catch(e){try{Object.defineProperty(window,'localStorage',{value:makeMemStorage(),configurable:true});}catch(_){}}try{void window.sessionStorage;}catch(e){try{Object.defineProperty(window,'sessionStorage',{value:makeMemStorage(),configurable:true});}catch(_){}}})();<\/script>`;
  if (/<head[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<head[^>]*>/i, (m) => `${m}\n${storageShim}`);
  }
  return `${storageShim}\n${rawHtml}`;
}

// ---------------------------------------------------------------------------
// 3. Styles (VaultOS Obsidian aesthetic, crisp 1px borders, tabular counts)
// ---------------------------------------------------------------------------

function injectStyles() {
  if (document.getElementById('vault-ugs-hub-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-ugs-hub-styles';
  s.textContent = `
    .ugs-root {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #0a0b10;
      color: #f4f4f7;
      font-family: var(--vault-font-sans, 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      position: relative;
      overflow: hidden;
    }

    /* Top Header */
    .ugs-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 12px 18px;
      background: rgba(14, 15, 22, 0.96);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      flex-shrink: 0;
      flex-wrap: wrap;
    }

    .ugs-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex-shrink: 0;
    }

    .ugs-brand-title {
      font-family: var(--vault-font-display, 'Plus Jakarta Sans', sans-serif);
      font-size: 15px;
      font-weight: 700;
      letter-spacing: -0.015em;
      color: #f4f4f7;
      white-space: nowrap;
    }

    .ugs-meta-line {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 12px;
      color: #8b8ca0;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .ugs-credit-trigger {
      appearance: none;
      border: none;
      background: none;
      color: #34d399;
      font: inherit;
      font-weight: 500;
      padding: 0;
      cursor: pointer;
      text-decoration: underline;
      text-decoration-color: rgba(52, 211, 153, 0.35);
      text-underline-offset: 3px;
      transition: color 140ms ease;
    }

    .ugs-credit-trigger:hover {
      color: #6ee7b7;
    }

    .ugs-search-wrap {
      flex: 1 1 240px;
      max-width: 420px;
      position: relative;
      display: flex;
      align-items: center;
    }

    .ugs-search-icon {
      position: absolute;
      left: 11px;
      color: #78788a;
      pointer-events: none;
      display: inline-flex;
    }

    .ugs-search-input {
      width: 100%;
      height: 36px;
      padding: 0 34px 0 34px;
      background: rgba(8, 8, 14, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.10);
      border-radius: 8px;
      color: #f4f4f7;
      font-size: 13px;
      font-family: inherit;
      transition: border-color 140ms ease;
    }

    .ugs-search-input:focus {
      outline: none;
      border-color: rgba(16, 185, 129, 0.55);
    }

    .ugs-search-clear {
      position: absolute;
      right: 6px;
      width: 24px;
      height: 24px;
      border: none;
      background: transparent;
      color: #8b8ca0;
      border-radius: 5px;
      cursor: pointer;
      display: none;
      align-items: center;
      justify-content: center;
      font-size: 15px;
    }

    .ugs-search-clear.visible {
      display: inline-flex;
    }

    .ugs-search-clear:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #ffffff;
    }

    .ugs-toolbar-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }

    .ugs-seg {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 3px;
      background: rgba(8, 8, 14, 0.78);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 8px;
    }

    .ugs-seg-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: #9b9cb0;
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      height: 28px;
      padding: 0 11px;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 140ms ease, color 140ms ease;
    }

    .ugs-seg-btn:hover {
      color: #f4f4f7;
    }

    .ugs-seg-btn.active {
      background: rgba(16, 185, 129, 0.18);
      color: #ecfdf5;
    }

    .ugs-btn {
      appearance: none;
      border: 1px solid rgba(255, 255, 255, 0.11);
      background: rgba(255, 255, 255, 0.045);
      color: #e4e4ee;
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 500;
      height: 34px;
      padding: 0 12px;
      border-radius: 8px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      flex-shrink: 0;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }

    .ugs-btn:hover {
      background: rgba(255, 255, 255, 0.09);
      border-color: rgba(255, 255, 255, 0.20);
      color: #ffffff;
    }

    .ugs-btn--accent {
      background: #10b981;
      border-color: rgba(167, 243, 208, 0.30);
      color: #042016;
      font-weight: 600;
    }

    .ugs-btn--accent:hover {
      background: #34d399;
      border-color: rgba(167, 243, 208, 0.50);
      color: #031912;
    }

    /* A-Z Filter Strip */
    .ugs-alpha-bar {
      display: flex;
      align-items: center;
      gap: 3px;
      padding: 8px 18px;
      background: rgba(11, 12, 18, 0.94);
      border-bottom: 1px solid rgba(255, 255, 255, 0.065);
      overflow-x: auto;
      scrollbar-width: none;
      flex-shrink: 0;
    }

    .ugs-alpha-bar::-webkit-scrollbar {
      display: none;
    }

    .ugs-alpha-btn {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: #8b8ca0;
      font-family: var(--vault-font-mono, monospace);
      font-size: 11.5px;
      font-weight: 500;
      min-width: 28px;
      height: 26px;
      padding: 0 7px;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
    }

    .ugs-alpha-btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.06);
      color: #f4f4f7;
    }

    .ugs-alpha-btn.active {
      background: rgba(16, 185, 129, 0.16);
      border-color: rgba(16, 185, 129, 0.42);
      color: #a7f3d0;
    }

    .ugs-alpha-btn:disabled {
      opacity: 0.28;
      cursor: default;
    }

    /* Main Scrollable Library */
    .ugs-library {
      flex: 1;
      overflow-y: auto;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .ugs-credit-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
      padding: 12px 16px;
      background: rgba(16, 185, 129, 0.06);
      border: 1px solid rgba(16, 185, 129, 0.18);
      border-radius: 10px;
      font-size: 12.5px;
      color: #c8cbd8;
    }

    .ugs-credit-strip strong {
      color: #ecfdf5;
      font-weight: 600;
    }

    .ugs-credit-links {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }

    .ugs-credit-links a {
      color: #6ee7b7;
      text-decoration: none;
      font-weight: 500;
      white-space: nowrap;
    }

    .ugs-credit-links a:hover {
      text-decoration: underline;
    }

    .ugs-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(215px, 1fr));
      gap: 10px;
    }

    .ugs-card {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 10px 11px;
      background: rgba(18, 19, 28, 0.84);
      border: 1px solid rgba(255, 255, 255, 0.075);
      border-radius: 10px;
      cursor: pointer;
      text-align: left;
      min-width: 0;
      transition: background-color 140ms ease, border-color 140ms ease, transform 140ms ease;
    }

    .ugs-card:hover {
      background: rgba(25, 27, 40, 0.94);
      border-color: rgba(16, 185, 129, 0.36);
      transform: translateY(-1px);
    }

    .ugs-card-badge {
      width: 38px;
      height: 38px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: var(--vault-font-display, 'Plus Jakarta Sans', sans-serif);
      font-size: 12.5px;
      font-weight: 700;
      letter-spacing: -0.02em;
      flex-shrink: 0;
      border: 1px solid rgba(255, 255, 255, 0.09);
    }

    .ugs-card-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .ugs-card-title {
      font-size: 13px;
      font-weight: 600;
      color: #f4f4f7;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ugs-card-sub {
      font-size: 11px;
      color: #7c7d92;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-family: var(--vault-font-mono, monospace);
    }

    .ugs-card-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
    }

    .ugs-icon-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: #78798e;
      width: 28px;
      height: 28px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background-color 120ms ease, color 120ms ease;
    }

    .ugs-icon-btn:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #f4f4f7;
    }

    .ugs-icon-btn.is-fav {
      color: #fbbf24;
    }

    .ugs-load-more-wrap {
      display: flex;
      justify-content: center;
      padding: 8px 0 18px;
    }

    .ugs-state {
      flex: 1;
      min-height: 240px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 10px;
      padding: 36px 20px;
      color: #9b9cb0;
    }

    .ugs-state h3 {
      margin: 0;
      font-family: var(--vault-font-display, 'Plus Jakarta Sans', sans-serif);
      font-size: 16px;
      font-weight: 600;
      color: #f4f4f7;
    }

    .ugs-state p {
      margin: 0;
      max-width: 420px;
      font-size: 13px;
      line-height: 1.55;
    }

    /* Player View */
    .ugs-player {
      position: absolute;
      inset: 0;
      background: #06070b;
      display: none;
      flex-direction: column;
      z-index: 20;
    }

    .ugs-player.active {
      display: flex;
    }

    .ugs-player-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 12px;
      background: rgba(14, 15, 22, 0.98);
      border-bottom: 1px solid rgba(255, 255, 255, 0.085);
      flex-shrink: 0;
      position: relative;
      z-index: 5;
    }

    .ugs-player-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      flex: 1 1 auto;
    }

    .ugs-player-left .ugs-btn {
      flex-shrink: 0;
      white-space: nowrap;
    }

    .ugs-player-title {
      font-family: var(--vault-font-display, 'Plus Jakarta Sans', sans-serif);
      font-size: 14px;
      font-weight: 600;
      color: #f4f4f7;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
    }

    .ugs-player-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .ugs-more-wrap {
      position: relative;
      display: none;
      flex-shrink: 0;
    }

    .ugs-more-menu {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      min-width: 168px;
      padding: 6px;
      border-radius: 12px;
      background: rgba(16, 17, 26, 0.98);
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 18px 42px rgba(0, 0, 0, 0.58);
      display: none;
      flex-direction: column;
      gap: 4px;
      z-index: 40;
    }

    .ugs-more-menu.open {
      display: flex;
    }

    .ugs-more-item {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      min-height: 40px;
      padding: 8px 10px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: #f4f4f7;
      font-family: inherit;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      text-align: left;
      white-space: nowrap;
    }

    .ugs-more-item:hover,
    .ugs-more-item:active {
      background: rgba(255, 255, 255, 0.08);
    }

    .ugs-more-item--accent {
      color: #6ee7b7;
    }

    [data-shell-mode="phone"] .ugs-header,
    [data-touch-layout="tablet-slideover"] .ugs-header {
      padding: 10px 12px;
      gap: 8px;
    }

    [data-shell-mode="phone"] .ugs-toolbar-right,
    [data-touch-layout="tablet-slideover"] .ugs-toolbar-right {
      width: 100%;
      justify-content: space-between;
    }

    [data-shell-mode="phone"] .ugs-player-bar,
    [data-touch-layout="tablet-slideover"] .ugs-player-bar {
      padding: 6px 10px;
      gap: 6px;
    }

    [data-shell-mode="phone"] .ugs-player-bar .ugs-btn,
    [data-touch-layout="tablet-slideover"] .ugs-player-bar .ugs-btn {
      min-height: 40px;
      min-width: 40px;
      padding: 0 10px;
      justify-content: center;
    }

    [data-shell-mode="phone"] #ugs-back-btn span,
    [data-touch-layout="tablet-slideover"] #ugs-back-btn span,
    [data-shell-mode="phone"] #ugs-player-fav span,
    [data-touch-layout="tablet-slideover"] #ugs-player-fav span,
    [data-shell-mode="phone"] #ugs-player-fs span,
    [data-touch-layout="tablet-slideover"] #ugs-player-fs span {
      display: none;
    }

    [data-shell-mode="phone"] #ugs-player-reload,
    [data-touch-layout="tablet-slideover"] #ugs-player-reload,
    [data-shell-mode="phone"] #ugs-player-popout,
    [data-touch-layout="tablet-slideover"] #ugs-player-popout {
      display: none;
    }

    [data-shell-mode="phone"] .ugs-more-wrap,
    [data-touch-layout="tablet-slideover"] .ugs-more-wrap {
      display: inline-flex;
    }

    @media (max-width: 600px) {
      .ugs-player-bar {
        padding: 6px 10px;
        gap: 6px;
      }
      .ugs-player-bar .ugs-btn {
        min-height: 40px;
        min-width: 40px;
        padding: 0 10px;
        justify-content: center;
      }
      #ugs-back-btn span,
      #ugs-player-fav span,
      #ugs-player-fs span {
        display: none;
      }
      #ugs-player-reload,
      #ugs-player-popout {
        display: none;
      }
      .ugs-more-wrap {
        display: inline-flex;
      }
    }

    .ugs-player-stage {
      flex: 1;
      position: relative;
      background: #000000;
      overflow: hidden;
    }

    .ugs-player-iframe {
      width: 100%;
      height: 100%;
      border: none;
      display: block;
      background: #000000;
    }

    .ugs-player-overlay {
      position: absolute;
      inset: 0;
      background: rgba(8, 9, 14, 0.92);
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 24px;
      text-align: center;
    }

    .ugs-player-overlay.visible {
      display: flex;
    }

    .ugs-spinner {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 2.5px solid rgba(16, 185, 129, 0.22);
      border-top-color: #10b981;
      animation: ugsSpin 0.8s linear infinite;
    }

    @keyframes ugsSpin {
      to { transform: rotate(360deg); }
    }

    /* Credits Modal */
    .ugs-modal-backdrop {
      position: absolute;
      inset: 0;
      background: rgba(4, 5, 10, 0.74);
      backdrop-filter: blur(6px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      z-index: 30;
    }

    .ugs-modal-backdrop.open {
      display: flex;
    }

    .ugs-modal {
      width: 100%;
      max-width: 460px;
      background: #12131d;
      border: 1px solid rgba(255, 255, 255, 0.11);
      border-radius: 12px;
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ugs-modal h3 {
      margin: 0;
      font-family: var(--vault-font-display, 'Plus Jakarta Sans', sans-serif);
      font-size: 16px;
      font-weight: 700;
      color: #f4f4f7;
    }

    .ugs-modal p {
      margin: 0;
      font-size: 13px;
      line-height: 1.6;
      color: #b4b5c6;
    }

    .ugs-modal-links {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px 0;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .ugs-modal-links a {
      color: #6ee7b7;
      font-size: 13px;
      text-decoration: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 8px;
      border-radius: 6px;
      transition: background-color 120ms ease;
    }

    .ugs-modal-links a:hover {
      background: rgba(16, 185, 129, 0.10);
    }

    .ugs-modal-footer {
      display: flex;
      justify-content: flex-end;
    }
  `;
  document.head.appendChild(s);
}

// Crisp inline SVGs
const SVG_SEARCH = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
const SVG_SHUFFLE = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`;
const SVG_STAR = (filled) => `<svg width="13" height="13" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
const SVG_POPOUT = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
const SVG_BACK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>`;
const SVG_RELOAD = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`;
const SVG_FULLSCREEN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
const SVG_MORE = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;

const LETTERS = ['ALL', '#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

// ---------------------------------------------------------------------------
// 4. App Manifest & Mount Lifecycle
// ---------------------------------------------------------------------------

const UgsHubApp = {
  id: 'ugs-hub',
  name: 'UGS Hub',
  icon: 'ugs-hub',
  category: 'Web Apps',
  description: 'Browse and open nearly 3,000 standalone HTML5 web applets from the UGS community archive.',
  defaultSize: { width: 1060, height: 700 },
  minSize: { width: 640, height: 440 },
  singleton: true,

  mount(containerEl) {
    injectStyles();

    const cleanups = [];
    let catalog = [];
    let filtered = [];
    let renderedCount = 0;
    let activeView = 'all'; // 'all' | 'favorites' | 'recent'
    let activeLetter = 'ALL';
    let searchQuery = '';
    let activeGame = null;
    let activeGameHtml = '';
    let loadSeq = 0;
    let favSet = new Set(readStoredIds(STORAGE_FAVS_KEY));
    let recentIds = readStoredIds(STORAGE_RECENT_KEY);

    containerEl.innerHTML = `
      <div class="ugs-root">
        <header class="ugs-header">
          <div class="ugs-brand">
            ${getAppIconSvg('ugs-hub', { size: 28, variant: 'tile' })}
            <div>
              <div class="ugs-brand-title">UGS Hub</div>
              <div class="ugs-meta-line">
                <span id="ugs-count">Loading library...</span>
                <span aria-hidden="true">·</span>
                <span>by <button type="button" class="ugs-credit-trigger" id="ugs-credits-btn">UGS Community</button></span>
              </div>
            </div>
          </div>

          <div class="ugs-search-wrap">
            <span class="ugs-search-icon">${SVG_SEARCH}</span>
            <input type="text" id="ugs-search" class="ugs-search-input" placeholder="Search library... (press /)" autocomplete="off" spellcheck="false" />
            <button type="button" id="ugs-search-clear" class="ugs-search-clear" aria-label="Clear search">×</button>
          </div>

          <div class="ugs-toolbar-right">
            <div class="ugs-seg" role="tablist" aria-label="Library view">
              <button type="button" class="ugs-seg-btn active" data-view="all" role="tab" aria-selected="true">All</button>
              <button type="button" class="ugs-seg-btn" data-view="favorites" role="tab" aria-selected="false">Favorites</button>
              <button type="button" class="ugs-seg-btn" data-view="recent" role="tab" aria-selected="false">Recent</button>
            </div>
            <button type="button" class="ugs-btn" id="ugs-random-btn" title="Open a random item">
              ${SVG_SHUFFLE}
              <span>Random</span>
            </button>
          </div>
        </header>

        <nav class="ugs-alpha-bar" id="ugs-alpha-bar" aria-label="Filter by starting letter">
          ${LETTERS.map((l) => `<button type="button" class="ugs-alpha-btn ${l === 'ALL' ? 'active' : ''}" data-letter="${l}">${l === 'ALL' ? 'All' : l}</button>`).join('')}
        </nav>

        <div class="ugs-library" id="ugs-library">
          <div class="ugs-credit-strip">
            <span>Standalone HTML5 archive curated by the <strong>UGS Community</strong> &amp; streamed via jsDelivr.</span>
            <div class="ugs-credit-links">
              <a href="${UGS_DOC_URL}" target="_blank" rel="noopener noreferrer">Official UGS Doc</a>
              <a href="${UGS_DISCORD_URL}" target="_blank" rel="noopener noreferrer">Community Server</a>
              <a href="${UGS_REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub Mirror</a>
            </div>
          </div>

          <div class="ugs-grid" id="ugs-grid"></div>
          <div class="ugs-state" id="ugs-state" hidden></div>
          <div class="ugs-load-more-wrap" id="ugs-load-more-wrap" hidden>
            <button type="button" class="ugs-btn" id="ugs-load-more-btn">Load More Items</button>
          </div>
        </div>

        <section class="ugs-player" id="ugs-player" aria-label="Applet viewer">
          <div class="ugs-player-bar">
            <div class="ugs-player-left">
              <button type="button" class="ugs-btn" id="ugs-back-btn">
                ${SVG_BACK}
                <span>Library</span>
              </button>
              <span class="ugs-player-title" id="ugs-player-title"></span>
            </div>
            <div class="ugs-player-actions">
              <button type="button" class="ugs-btn" id="ugs-player-fav" title="Toggle Favorite">
                ${SVG_STAR(false)}
                <span>Favorite</span>
              </button>
              <button type="button" class="ugs-btn" id="ugs-player-reload" title="Reload view">
                ${SVG_RELOAD}
                <span>Reload</span>
              </button>
              <button type="button" class="ugs-btn" id="ugs-player-fs" title="Fullscreen">
                ${SVG_FULLSCREEN}
                <span>Fullscreen</span>
              </button>
              <button type="button" class="ugs-btn ugs-btn--accent" id="ugs-player-popout" title="Open in a new tab">
                ${SVG_POPOUT}
                <span>Pop Out</span>
              </button>
              <div class="ugs-more-wrap">
                <button type="button" class="ugs-btn" id="ugs-player-more-btn" title="More actions" aria-label="More player actions" aria-haspopup="menu" aria-expanded="false">
                  ${SVG_MORE}
                </button>
                <div class="ugs-more-menu" id="ugs-player-more-menu" role="menu">
                  <button type="button" class="ugs-more-item" id="ugs-more-reload" role="menuitem">
                    ${SVG_RELOAD}
                    <span>Reload Applet</span>
                  </button>
                  <button type="button" class="ugs-more-item ugs-more-item--accent" id="ugs-more-popout" role="menuitem">
                    ${SVG_POPOUT}
                    <span>Pop Out in New Tab</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div class="ugs-player-stage" id="ugs-player-stage">
            <iframe
              id="ugs-player-iframe"
              class="ugs-player-iframe"
              sandbox="allow-scripts allow-forms allow-pointer-lock allow-modals allow-popups"
              allow="fullscreen; gamepad; autoplay"
              referrerpolicy="no-referrer"
              title="UGS Viewer"
            ></iframe>
            <div class="ugs-player-overlay" id="ugs-player-overlay"></div>
          </div>
        </section>

        <div class="ugs-modal-backdrop" id="ugs-credits-modal" role="dialog" aria-modal="true" aria-labelledby="ugs-credits-heading">
          <div class="ugs-modal">
            <h3 id="ugs-credits-heading">Credits &amp; Attribution</h3>
            <p>
              UGS Hub streams standalone HTML5 applets from the <strong>UGS</strong> community archive and the public <code>bubbls/ugs-singlefile</code> repository on jsDelivr. All rights to individual projects belong to their respective creators and publishers.
            </p>
            <div class="ugs-modal-links">
              <a href="${UGS_DOC_URL}" target="_blank" rel="noopener noreferrer">
                <span>UGS Community Index Doc</span>
                ${SVG_POPOUT}
              </a>
              <a href="${UGS_DISCORD_URL}" target="_blank" rel="noopener noreferrer">
                <span>UGS Community Discord</span>
                ${SVG_POPOUT}
              </a>
              <a href="${UGS_REPO_URL}" target="_blank" rel="noopener noreferrer">
                <span>bubbls/ugs-singlefile Archive</span>
                ${SVG_POPOUT}
              </a>
            </div>
            <div class="ugs-modal-footer">
              <button type="button" class="ugs-btn" id="ugs-credits-close">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const countEl = containerEl.querySelector('#ugs-count');
    const searchInput = containerEl.querySelector('#ugs-search');
    const searchClear = containerEl.querySelector('#ugs-search-clear');
    const alphaBar = containerEl.querySelector('#ugs-alpha-bar');
    const libraryEl = containerEl.querySelector('#ugs-library');
    const gridEl = containerEl.querySelector('#ugs-grid');
    const stateEl = containerEl.querySelector('#ugs-state');
    const loadMoreWrap = containerEl.querySelector('#ugs-load-more-wrap');
    const loadMoreBtn = containerEl.querySelector('#ugs-load-more-btn');
    const randomBtn = containerEl.querySelector('#ugs-random-btn');
    const creditsBtn = containerEl.querySelector('#ugs-credits-btn');
    const creditsModal = containerEl.querySelector('#ugs-credits-modal');
    const creditsClose = containerEl.querySelector('#ugs-credits-close');
    const viewButtons = Array.from(containerEl.querySelectorAll('.ugs-seg-btn[data-view]'));
    const alphaButtons = Array.from(alphaBar.querySelectorAll('.ugs-alpha-btn[data-letter]'));

    const playerEl = containerEl.querySelector('#ugs-player');
    const playerTitleEl = containerEl.querySelector('#ugs-player-title');
    const playerStageEl = containerEl.querySelector('#ugs-player-stage');
    const playerIframe = containerEl.querySelector('#ugs-player-iframe');
    const playerOverlay = containerEl.querySelector('#ugs-player-overlay');
    const backBtn = containerEl.querySelector('#ugs-back-btn');
    const playerFavBtn = containerEl.querySelector('#ugs-player-fav');
    const playerReloadBtn = containerEl.querySelector('#ugs-player-reload');
    const playerFsBtn = containerEl.querySelector('#ugs-player-fs');
    const playerPopoutBtn = containerEl.querySelector('#ugs-player-popout');
    const playerMoreBtn = containerEl.querySelector('#ugs-player-more-btn');
    const playerMoreMenu = containerEl.querySelector('#ugs-player-more-menu');
    const moreReloadBtn = containerEl.querySelector('#ugs-more-reload');
    const morePopoutBtn = containerEl.querySelector('#ugs-more-popout');

    function updateCountLabel() {
      if (!catalog.length) return;
      const total = catalog.length.toLocaleString();
      if (filtered.length === catalog.length && activeView === 'all' && activeLetter === 'ALL' && !searchQuery) {
        countEl.textContent = `${total} items`;
      } else {
        countEl.textContent = `${filtered.length.toLocaleString()} of ${total} items`;
      }
    }

    function updateAlphaAvailability() {
      const counts = Object.create(null);
      for (const item of catalog) {
        counts[item.letter] = (counts[item.letter] || 0) + 1;
      }
      for (const btn of alphaButtons) {
        const l = btn.dataset.letter;
        btn.classList.toggle('active', l === activeLetter);
        if (l !== 'ALL') {
          btn.disabled = !counts[l];
          btn.title = counts[l] ? `${l} (${counts[l]})` : `${l} (0)`;
        }
      }
    }

    function recordRecent(gameId) {
      recentIds = [gameId, ...recentIds.filter((id) => id !== gameId)].slice(0, MAX_RECENT);
      writeStoredIds(STORAGE_RECENT_KEY, recentIds);
    }

    function toggleFavorite(gameId) {
      if (favSet.has(gameId)) {
        favSet.delete(gameId);
      } else {
        favSet.add(gameId);
      }
      writeStoredIds(STORAGE_FAVS_KEY, Array.from(favSet));
      syncPlayerFavButton();
      // Update any rendered card star button
      const cardStar = gridEl.querySelector(`[data-fav-id="${CSS.escape(gameId)}"]`);
      if (cardStar) {
        const isFav = favSet.has(gameId);
        cardStar.classList.toggle('is-fav', isFav);
        cardStar.innerHTML = SVG_STAR(isFav);
        cardStar.setAttribute('aria-pressed', String(isFav));
      }
      if (activeView === 'favorites') {
        applyFilters();
      }
    }

    function syncPlayerFavButton() {
      if (!activeGame) return;
      const isFav = favSet.has(activeGame.id);
      playerFavBtn.innerHTML = `${SVG_STAR(isFav)}<span>${isFav ? 'Favorited' : 'Favorite'}</span>`;
      playerFavBtn.style.color = isFav ? '#fbbf24' : '';
    }

    function createCardEl(item) {
      const card = document.createElement('div');
      card.className = 'ugs-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.dataset.gameId = item.id;

      const badge = document.createElement('div');
      badge.className = 'ugs-card-badge';
      badge.textContent = getMonogram(item.title);
      badge.style.background = `hsla(${item.hue}, 58%, 42%, 0.22)`;
      badge.style.color = `hsl(${item.hue}, 82%, 82%)`;

      const info = document.createElement('div');
      info.className = 'ugs-card-info';
      const titleEl = document.createElement('div');
      titleEl.className = 'ugs-card-title';
      titleEl.textContent = item.title;
      titleEl.title = item.title;
      const subEl = document.createElement('div');
      subEl.className = 'ugs-card-sub';
      subEl.textContent = item.id.replace(/^cl/i, '');
      info.append(titleEl, subEl);

      const actions = document.createElement('div');
      actions.className = 'ugs-card-actions';

      const isFav = favSet.has(item.id);
      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = `ugs-icon-btn${isFav ? ' is-fav' : ''}`;
      favBtn.dataset.favId = item.id;
      favBtn.title = isFav ? 'Remove from Favorites' : 'Add to Favorites';
      favBtn.setAttribute('aria-label', favBtn.title);
      favBtn.setAttribute('aria-pressed', String(isFav));
      favBtn.innerHTML = SVG_STAR(isFav);
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(item.id);
      });

      const popBtn = document.createElement('button');
      popBtn.type = 'button';
      popBtn.className = 'ugs-icon-btn';
      popBtn.title = 'Open in new tab';
      popBtn.setAttribute('aria-label', `Open ${item.title} in new tab`);
      popBtn.innerHTML = SVG_POPOUT;
      popBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        popOutGame(item);
      });

      actions.append(favBtn, popBtn);
      card.append(badge, info, actions);

      card.addEventListener('click', () => openGameInWindow(item));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openGameInWindow(item);
        }
      });

      return card;
    }

    function renderNextBatch() {
      const slice = filtered.slice(renderedCount, renderedCount + BATCH_SIZE);
      if (!slice.length) {
        loadMoreWrap.hidden = true;
        return;
      }
      const frag = document.createDocumentFragment();
      for (const item of slice) {
        frag.appendChild(createCardEl(item));
      }
      gridEl.appendChild(frag);
      renderedCount += slice.length;
      const remaining = filtered.length - renderedCount;
      if (remaining > 0) {
        loadMoreWrap.hidden = false;
        loadMoreBtn.textContent = `Load More (${remaining.toLocaleString()} remaining)`;
      } else {
        loadMoreWrap.hidden = true;
      }
    }

    function showEmptyState(title, message, actionLabel, onAction) {
      gridEl.innerHTML = '';
      loadMoreWrap.hidden = true;
      stateEl.hidden = false;
      stateEl.innerHTML = '';
      const h = document.createElement('h3');
      h.textContent = title;
      const p = document.createElement('p');
      p.textContent = message;
      stateEl.append(h, p);
      if (actionLabel && typeof onAction === 'function') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ugs-btn';
        btn.textContent = actionLabel;
        btn.addEventListener('click', onAction);
        stateEl.appendChild(btn);
      }
    }

    function applyFilters() {
      const q = searchQuery.trim().toLowerCase();
      let source = catalog;

      if (activeView === 'favorites') {
        source = catalog.filter((item) => favSet.has(item.id));
      } else if (activeView === 'recent') {
        const byId = new Map(catalog.map((item) => [item.id, item]));
        source = recentIds.map((id) => byId.get(id)).filter(Boolean);
      }

      if (activeLetter !== 'ALL') {
        source = source.filter((item) => item.letter === activeLetter);
      }

      if (q) {
        const terms = q.split(/\s+/).filter(Boolean);
        source = source.filter((item) => terms.every((t) => item.searchKey.includes(t)));
      }

      filtered = source;
      renderedCount = 0;
      gridEl.innerHTML = '';
      libraryEl.scrollTop = 0;
      updateCountLabel();

      if (!filtered.length) {
        if (activeView === 'favorites' && !q) {
          showEmptyState(
            'No favorites pinned yet',
            'Click the star on any item card to pin it here for quick access.',
            'Browse All Items',
            () => setView('all')
          );
        } else if (activeView === 'recent' && !q) {
          showEmptyState(
            'Nothing opened yet',
            'Items you open in UGS Hub will show up here for quick access.',
            'Open a Random Item',
            () => launchRandomGame()
          );
        } else {
          showEmptyState(
            'No matching items',
            'Try a shorter search term or reset your active letter filter.',
            'Clear Filters',
            () => {
              searchQuery = '';
              searchInput.value = '';
              searchClear.classList.remove('visible');
              activeLetter = 'ALL';
              updateAlphaAvailability();
              applyFilters();
            }
          );
        }
        return;
      }

      stateEl.hidden = true;
      renderNextBatch();
    }

    function setView(view) {
      activeView = view;
      viewButtons.forEach((btn) => {
        const on = btn.dataset.view === view;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', String(on));
      });
      applyFilters();
    }

    function showPlayerOverlay(mode, message) {
      playerOverlay.classList.add('visible');
      playerOverlay.innerHTML = '';
      if (mode === 'loading') {
        const spin = document.createElement('div');
        spin.className = 'ugs-spinner';
        const label = document.createElement('div');
        label.style.cssText = 'font-size:13.5px;color:#d4d5e2;';
        label.textContent = message || 'Loading item from jsDelivr...';
        playerOverlay.append(spin, label);
      } else {
        const h = document.createElement('h3');
        h.style.cssText = 'margin:0;font-size:15px;color:#fca5a5;';
        h.textContent = 'Could not load this item';
        const p = document.createElement('p');
        p.style.cssText = 'margin:0;max-width:420px;font-size:12.5px;color:#a8a9bc;line-height:1.5;';
        p.textContent = message || 'The file could not be fetched from jsDelivr.';
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:10px;margin-top:6px;';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'ugs-btn';
        retry.textContent = 'Retry';
        retry.addEventListener('click', () => {
          if (activeGame) openGameInWindow(activeGame, true);
        });
        const pop = document.createElement('button');
        pop.type = 'button';
        pop.className = 'ugs-btn ugs-btn--accent';
        pop.textContent = 'Try Pop Out';
        pop.addEventListener('click', () => {
          if (activeGame) popOutGame(activeGame);
        });
        row.append(retry, pop);
        playerOverlay.append(h, p, row);
      }
    }

    function hidePlayerOverlay() {
      playerOverlay.classList.remove('visible');
    }

    async function openGameInWindow(item, bypassCache = false) {
      const seq = ++loadSeq;
      activeGame = item;
      activeGameHtml = '';
      recordRecent(item.id);
      playerTitleEl.textContent = item.title;
      syncPlayerFavButton();
      playerEl.classList.add('active');
      playerIframe.removeAttribute('srcdoc');
      showPlayerOverlay('loading', `Downloading ${item.title}...`);

      try {
        if (bypassCache) htmlCache.delete(item.id);
        const html = await fetchGameHtml(item.id);
        if (seq !== loadSeq || !activeGame || activeGame.id !== item.id) return;
        activeGameHtml = html;
        playerIframe.srcdoc = wrapHtmlForSandboxedFrame(html);
        hidePlayerOverlay();
      } catch (err) {
        if (seq !== loadSeq) return;
        showPlayerOverlay('error', err?.message || String(err));
      }
    }

    function closePlayer() {
      loadSeq++;
      activeGame = null;
      activeGameHtml = '';
      playerEl.classList.remove('active');
      playerIframe.srcdoc = '';
      hidePlayerOverlay();
      if (activeView === 'recent') {
        applyFilters();
      }
    }

    // Open blank tab synchronously inside the click handler so popup blockers never stop it.
    function popOutGame(item, preloadedHtml = '') {
      recordRecent(item.id);
      let win = null;
      try {
        win = window.open(BLANK_TARGET, '_blank');
      } catch {
        win = null;
      }
      if (!win || win.closed) {
        // Fallback: open inside the UGS Hub window if popups are blocked
        openGameInWindow(item);
        return;
      }

      const writeGame = (html) => {
        try {
          win.document.open();
          win.document.write(html);
          win.document.close();
          if (item.title && (!win.document.title || win.document.title === BLANK_TARGET)) {
            win.document.title = item.title;
          }
          win.focus();
        } catch {}
      };

      const cached = preloadedHtml || htmlCache.get(item.id);
      if (cached) {
        writeGame(cached);
        return;
      }

      try {
        win.document.open();
        win.document.write(`<!DOCTYPE html><html><head><title>${escapeHtml(item.title)}</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#09090f;color:#e4e4ee;font-family:system-ui,sans-serif;font-size:14px;}</style></head><body>Loading ${escapeHtml(item.title)} from UGS archive...</body></html>`);
        win.document.close();
      } catch {}

      fetchGameHtml(item.id)
        .then((html) => {
          if (!win.closed) writeGame(html);
        })
        .catch((err) => {
          if (!win.closed) {
            try {
              win.document.body.textContent = `Could not load ${item.title}: ${err?.message || err}`;
            } catch {}
          }
        });
    }

    function launchRandomGame() {
      const pool = filtered.length ? filtered : catalog;
      if (!pool.length) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      openGameInWindow(pick);
    }

    // Bind UI events
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      searchClear.classList.toggle('visible', searchQuery.length > 0);
      applyFilters();
    });

    searchClear.addEventListener('click', () => {
      searchQuery = '';
      searchInput.value = '';
      searchClear.classList.remove('visible');
      applyFilters();
      searchInput.focus();
    });

    viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    alphaButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        activeLetter = btn.dataset.letter;
        updateAlphaAvailability();
        applyFilters();
      });
    });

    loadMoreBtn.addEventListener('click', renderNextBatch);
    randomBtn.addEventListener('click', launchRandomGame);

    backBtn.addEventListener('click', closePlayer);
    playerFavBtn.addEventListener('click', () => {
      if (activeGame) toggleFavorite(activeGame.id);
    });
    playerReloadBtn.addEventListener('click', () => {
      if (activeGame) openGameInWindow(activeGame, true);
    });
    playerFsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        playerStageEl.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
    playerPopoutBtn.addEventListener('click', () => {
      if (activeGame) popOutGame(activeGame, activeGameHtml);
    });

    const closeMoreMenu = () => {
      playerMoreMenu?.classList.remove('open');
      playerMoreBtn?.setAttribute('aria-expanded', 'false');
    };
    playerMoreBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !playerMoreMenu.classList.contains('open');
      playerMoreMenu.classList.toggle('open', willOpen);
      playerMoreBtn.setAttribute('aria-expanded', String(willOpen));
    });
    moreReloadBtn?.addEventListener('click', () => {
      closeMoreMenu();
      if (activeGame) openGameInWindow(activeGame, true);
    });
    morePopoutBtn?.addEventListener('click', () => {
      closeMoreMenu();
      if (activeGame) popOutGame(activeGame, activeGameHtml);
    });
    const onDocClickForMenu = (e) => {
      if (!playerMoreMenu?.classList.contains('open')) return;
      if (!playerMoreMenu.contains(e.target) && e.target !== playerMoreBtn) {
        closeMoreMenu();
      }
    };
    document.addEventListener('click', onDocClickForMenu);
    cleanups.push(() => document.removeEventListener('click', onDocClickForMenu));

    const unmountEscapeStrip = mountFocusEscapeStrip(playerStageEl, { label: 'UGS Hub' });
    cleanups.push(unmountEscapeStrip);

    creditsBtn.addEventListener('click', () => creditsModal.classList.add('open'));
    creditsClose.addEventListener('click', () => creditsModal.classList.remove('open'));
    creditsModal.addEventListener('click', (e) => {
      if (e.target === creditsModal) creditsModal.classList.remove('open');
    });

    // Infinite scroll auto-load when nearing bottom of library
    const onScroll = () => {
      if (loadMoreWrap.hidden) return;
      const remainingPx = libraryEl.scrollHeight - libraryEl.scrollTop - libraryEl.clientHeight;
      if (remainingPx < 320) {
        renderNextBatch();
      }
    };
    libraryEl.addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => libraryEl.removeEventListener('scroll', onScroll));

    // `/` shortcut focuses search when UGS Hub is active and not in player
    const onKeydown = (e) => {
      if (!containerEl.isConnected) return;
      if (e.key === 'Escape') {
        if (creditsModal.classList.contains('open')) {
          creditsModal.classList.remove('open');
        }
        return;
      }
      if (e.key === '/' && !playerEl.classList.contains('active')) {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        searchInput.focus();
      }
    };
    window.addEventListener('keydown', onKeydown);
    cleanups.push(() => window.removeEventListener('keydown', onKeydown));

    // Initial catalog load
    async function initCatalog(force = false) {
      countEl.textContent = 'Loading library...';
      showEmptyState('Loading UGS Hub...', 'Fetching the UGS catalog from jsDelivr.');
      try {
        catalog = await fetchUgsCatalog(force);
        updateAlphaAvailability();
        applyFilters();
      } catch (err) {
        countEl.textContent = 'Offline';
        showEmptyState(
          'Could not load UGS catalog',
          err?.message || 'Unable to reach cdn.jsdelivr.net for the UGS archive.',
          'Retry',
          () => initCatalog(true)
        );
      }
    }

    initCatalog(false);

    mountedCleanup.set(containerEl, () => {
      loadSeq++;
      playerIframe.srcdoc = '';
      for (const fn of cleanups) {
        try { fn(); } catch {}
      }
    });
  },

  unmount(containerEl) {
    const fn = mountedCleanup.get(containerEl);
    if (fn) {
      fn();
      mountedCleanup.delete(containerEl);
    }
  }
};

export default UgsHubApp;
