
export const EXACT_TITLE_OVERRIDES = {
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

export const TYPO_FIXES = [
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

export const UPPER_ACRONYMS = new Set([
  '2d', '3d', '4d', 'ai', 'bmx', 'cd', 'dj', 'dos', 'ds', 'dx', 'ex', 'fnf', 'fnaf',
  'fps', 'gb', 'gba', 'gbc', 'gg', 'gta', 'hd', 'ii', 'iii', 'iv', 'vi', 'vii', 'viii',
  'ix', 'xi', 'xii', 'mmo', 'n64', 'nds', 'nes', 'npc', 'ps1', 'ps2', 'psp', 'pvp',
  'pvz', 'rpg', 'rts', 'snes', 'td', 'tv', 'ufo', 'usa', 'vr', 'ww2', 'wwii', 'x3m',
  'xl', 'xp', 'zx', 'adofai', 'btd', 'sm64', 'smb', 'oot'
]);

export const LOWER_CONNECTORS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'off', 'on',
  'or', 'the', 'til', 'till', 'to', 'vs', 'with'
]);

// Compact gaming & common-English lexicon for DP word segmentation of space-less UGS names.
export const GAME_WORDS_RAW = `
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

export const LEXICON = new Set(
  GAME_WORDS_RAW.trim().split(/\s+/).map((w) => w.toLowerCase()).filter(Boolean)
);
export const MAX_WORD_LEN = 16;

export const NON_IO_WORDS = new Set([
  'mario', 'wario', 'radio', 'studio', 'audio', 'trio', 'patio', 'ratio', 'bio',
  'folio', 'scenario', 'cardio', 'brio', 'rio', 'curio', 'tokio', 'portfolio'
]);

export const PREFERRED_CONNECTORS = new Set(['and', 'the', 'of', 'in', 'to', 'for', 'vs']);

