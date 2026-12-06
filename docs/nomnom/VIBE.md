# NomNom's vibe

What the game feels like, for anything the table says or shows beyond the rules: titles, banners, prompts, the
tutorial, sounds. Sources: the owner's words (2026-12-03), the 23 Sector cards, and the flavor line of every card
(`docs/nomnom/faces.jsonl`, field `flavor`).

## In the owner's words

- "The Vibe of NomNom is 80's/90's videogames and cartoons like Heavy Metal." (2026-12-03)
- "The setting of NomNom is a mostly untamed world full of giant jungles, wild dinosaurs and monstrous kaiju." (2026-12-03)
- "Most of NomNom is skill and knowing how to use your cards; there is some chance and luck, but not all of it." (2026-12-03): the table and the AI should reward knowing your cards, and balance numbers from AI games measure the AI as much as the decks.

## The world

Six regions, each with its Sector cards' colours (the table's backdrop draws them in this order):

| Region | Synergy | Sectors | Look |
|---|---|---|---|
| **Mt. City** | City | Belmonti's Arcanum, Cliffview Labs, Dino Mart, Zoe's Garage, Hush Street Alley, Street Top Marketplace, Restful Bonfire | a neon city at night: indigo towers, pink and cyan signs |
| **The Hunger** | Jungle | Hunger's Edge Lumber Co., Rain Master's Canopy, Whispering Swamplands, Tangleroot Ravine, Grove of Silence | deep teal canopy, toxic-green swamp, red roots, a yellow-lit grove |
| **Sunken Harbor** | Water | Dock City Market, The Dark and Deep, The Dockside Kraken | a dusk harbor, deep blue water, a red ship in a kraken's grip |
| **Northern Frost** | Tundra | Slippery Caverns, Northstar Barrier | ice-blue caverns, crystal spires, a glowing orb |
| **The Spine** | Mountain | Rockslide Pass, Lightning Jaw Chasm, Drakkenspear Peak | purple rock, a lightning-lit chasm, pink peaks |
| **Lost Sands** | Desert | Gemstone Oasis, Spiny Gardens, Serpent's Ruins | pale sand and peach light, cacti, ruins |

Every Sector shares one frame: navy label plates with thick orange outlines and green orbs. The table's panels and
buttons use it.

Recurring places and people the flavor text names: **Mt. City** is home (Hunter House Kitchen, Repair Shops,
lumberyards, Dino Mart, Cliffview Labs, Zoe's Garage); **the Hunger** is a living, hungry jungle ("The jungle
consumes all in its path", and The Dawn Tree "is her child and she will protect it"); **Magicorp** builds Mechas that
go rogue (Beta 3); the **Saurus family** made Dino Blood famous; **Gordon Bleu** owns The Dockside Kraken; money is
**Nomicrons**; explorers are **Hunters** ("Luck is with us today, Hunters").

## The look, in the world's voice (2026-12-05)

Owner, 2026-12-05: "now that you have a better understanding of the vibe of NomNom, update the GUI to match it better".
The cards and the lore read as an 80s/90s cartoon in comic-book print: bold outlines, bubbly shouting letters ("NOM
NOM VERSE!", "ARE YOU READY!? Press Start!!!"), kaiju hunters licensed by KAIJU Corp., and the cards' own frame (navy
plates, thick orange outlines, green orbs). So (`retro.css`, `nn-*` classes):
- **Comic shouts** in Bangers (SIL OFL) for the big moments, the pixel faces for the interface: the logo (fat red
  letters, black keyline, yellow outline, VERSE! in a starburst), the turn banner as a burst ("FIGHT!", "YOUR HUNT!",
  "AMOS'S HUNT!"), a played Event ("RALPH PLAYS TAG TEAM!"), the end ("HUNT COMPLETE!" / "GAME OVER").
- **Panels** are the cards' plates: green orbs riveted in the corners, a faint halftone print, their titles on label
  plates with an orb.
- **KAIJU Corp.**: a hazard stripe under the top bar and round a Boss's hearts (a threat gauge); each explorer's
  counts as a Kaiju Hunter licence, XP as a five-segment meter.

## The lore (2026-12-05)

Owner, 2026-12-05: "for more NomNom vibe: read all the lore and pull images" from thenomnomicon.com/category/lore/. The
29 posts, as read that day, are in `docs/nomnom/lore/posts.json`; `scripts/lore.py` makes the table's codex from them
(`src/data/lore.json`, the pictures in `public/lore/`). The table shows it at `/lore`, from a card's side panel
("📖 Lore"), from the Menu, and a line of it under the title.

What the lore says about the world, for anything the table writes or draws:
- **Mt. City** has been attacked by Kaiju weekly for 200 years and survives by the Kaiju Hunting Program of **KAIJU
  Corp.**; there is a Top Kaiju Hunter List (Mugi and Big Red are Rank 3), Hunting Houses (Zoe's Garage is #037),
  the Southern Slums, buskers in the plazas, rock concerts in the arenas (Phoebe Dragonsong), MagiCorp. Labs.
- **Roles**: Hunters ("just built different"), Artificers, Chefs (food is the most celebrated tradition; famous chefs
  are celebrities), Biologists, Adventurers, Tamers, Justicars (the law).
- **Races**: Humans; **Slimernauts** (slimes in exo suits: Mugi, Udoni); **Nothings** (never seen, always clothed or
  in a vessel; the mystical faction, Belmonti, and the mechanical, Ziegler); **Modders** (6–10 ft, honourable leaders:
  Big Daddy Battleship, Cpt. Kudi of the Harbor District, Suds the tavern owner); **Fishdon** (fish-folk of the coast).
- **Orphans of circumstance** run through it: Ralph and Zoe (parents lost to a Kaiju), Döka (raised by Dino Dogs),
  Phoebe. Ralph is vengeful toward Kaiju; Zoe raised him and is "one of the most brilliant artificers".
- **The wild**: the Hunger is ever-expanding, "swallowing up everything in its path"; the Dawn Tree is life
  incarnate, beyond the Whispering Swamplands and the Tanglefoot Ravine; Scytheratops are living lumber mills;
  Lightmarin troops spark in deserted buildings; Agobo worship devices; Bugadon detonate when threatened; Mist
  Howlers lead the fog over the Northern Frost; Grand Azura guards a frostbitten secret; Asterex fell from the sky
  as an asteroid; King Regulos bends Kaiju with a roar and blue flame; Sword Head may be from an older age.

## How it talks

- **Saturday-morning adventure, said out loud.** Exclamations and asides from a crew on the move: "Quitting isn't in
  my vocabulary!", "Take Cover, Rookie-- He's gonna BLOW!!", "That's no wave... RUN!", "For the last time, Ralph,
  it's NOT A TOY!"
- **Jokes that undercut the danger.** "Very cute but quite large.", "Today I learned that I hate cactuses.",
  "*Note: Will not help you speak with serpents.", "Spoopy."
- **80s/90s game and pop-culture nods.** The Game Ghosts: "Let's make this game a speed-run!", "Don't worry, I've got
  an extra life!", "Sweet, Power-Up!", "I'm here to kick nomsters and chew bubblegum..."; "A new challenger has
  appeared!"; a wrestling announcer's "LLL-LET'S GET READY TO CRUMBBB-LE!!"
- **A thread of old, eerie wonder.** The Gods and the deep places speak quietly: "Those eyes know everything. They
  know me better than I know myself.", "And then it had me; pulling me down into the dark.", "The three heads see the
  Past, Present and Future..", "My compass is spinning, yet I feel so at peace..."
- **Food everywhere.** Kaiju Cookies, Bubble Crab Chips, Spicy Swoodlez, Clown Shark Taiyaki; a Chef class; Catana
  "will slice any food in sight".

## For the table

- The table's own words: short and plain, never stiff. Rules text stays as the rules say it. Character lines (the
  flavor's voices) are for later, when the owner asks for them.
- 8-bit and arcade in form (pixel type, chunky buttons, stage banners), 80s airbrushed sci-fi-fantasy in colour, the
  Sectors' palette and frame throughout.
- No character voice lines yet (owner, 2026-12-03). The flavor sets the tone; the table's own words stay plain.
- Arcade nods from the flavor's game references: a STAGE label naming the region and Sector where the fighting is, Boss
  life bars, "FIGHT!" to open, "CONTINUE?" at the end.
- Each region has its own backdrop (`src/components/game/table/RegionBackdrop.tsx`); the table shows the region of
  the Sector the active Party leads in, through any rewrite. `/play?stage=<region>` pins one.

## Sound (2026-12-05)

Owner, 2026-12-05: our own music and sound effects, no outside packs. `src/components/game/table/audio.ts` is a small
chiptune synth in the browser (Web Audio: square, triangle and noise voices); every note is written there, so there is
no licence to track and nothing to download.

- **Music** (owner, 2026-12-05: "make a chiptune song that matches the vibe of each sector and its art"): a song for
  every Sector, each written by hand in `src/components/game/table/songs.ts` from its illustration, its flavor line
  and the lore (thenomnomicon.com), with its own tempo, mode, instruments, beat, melody and the sounds of the place;
  each runs 90 to 120 seconds (an intro, the theme, the theme in harmony, a middle part a fourth up, a drum break,
  the theme again, an outro). In a match the songs play one after another from the playlist (Menu > Playlist: what is
  playing, skip, shuffle or in order, each song on or off, moved up or down, or played now; kept on this device), and
  the backdrop shows the Sector of the song playing. Some of them: Belmonti's Arcanum a music-box waltz over clockwork;
  Dino Mart a shop jingle with the till; Hush Street Alley swung noir with a blue note; Restful Bonfire a campfire
  lullaby; Rain Master's Canopy banjo rolls in the rain; Whispering Swamplands frogs and whispers; Dock City Market and
  The Dockside Kraken sea shanties in 6/8; The Dark and Deep sonar and a heartbeat; Northstar Barrier a march with the
  Mist Howlers; Lightning Jaw Chasm heavy metal and thunder; Spiny Gardens a comic western; Serpent's Ruins a snake
  charmer. The title screen has a heroic hunt of its own. The voices are NES-like: 12.5%/25%/50% pulses, triangle,
  saw and noise, with vibrato, slides and echo. Owner, 2026-12-05: "the music is a little bland and flat, look at old
  keygen music": so it is mixed as the cracktro trackers did: a compressor gluing it, brighter, a stereo ping-pong echo
  timed to each song (three sixteenths), leads doubled and detuned left and right with vibrato, held chords played as
  tracker arpeggios (one voice racing through the chord fifty times a second), a rolling octave bass in the faster
  songs (the calm ones keep a held bass), and a punchier kick.
  Then (owner, 2026-12-05: "read the lore and the flavor text of cards, think about the vibe of NomNom and rework all
  the songs"): NomNom is loud and defiant ("Quitting isn't in my vocabulary!", "Dino's in my blood", "I'm here to kick
  nomsters and chew bubblegum..."), its hunters rock Mt. City the way Phoebe Dragonsong does, and its wild places are
  hungry, mythic and funny. So every song has a chorus of its own (a second melody over its own chords, for the middle
  part, with the full beat), the hunting grounds run faster (Lightning Jaw Chasm 156, Rockslide Pass 140, Rain
  Master's Canopy 132, the Kraken 164), the songs without a backing layer have a keygen arpeggio, and the calm places
  stay calm (Restful Bonfire, Grove of Silence, The Dark and Deep, Whispering Swamplands, Hush Street Alley). The title
  is a new anthem, A minor at 138, its chorus climbing over VI, VII, i. In development, `__nnMusic("sector:116:jungle")` in the console plays a
  song; `src/engine/songs.test.ts` checks every Sector has one and each is well formed.
- **Backdrops** (owner, 2026-12-05: "look at the art and generate an 8 bit background that is a similar vibe"): a
  pixel scene painted for each Sector from its illustration, 320x180, side-on like a console stage, with its set pieces
  and colours (the Arcanum's shelves and crystal, the Kraken's tentacles and ship, Drakkenspear's skull peak, the
  Serpent's statue…), drawn by `scripts/sector-scenes.py` into `public/backdrops/<number>.png`. The table shows the
  Sector where the fighting is, drifting slowly; the title screen walks through all of them.
- **Effects**, in the same voice: a Move is two bongo steps, a Call a war horn and a drum, a KO a double chomp (NOM)
  and an arcade fall, a heal a munch and a sparkle, the dice a rattling gourd, a Level-up a drum roll into a fanfare,
  a win a victory dance on the toms; hits land with a kick drum.
- **Sound** in the table's top bar: Music and Effects volumes, Mute all; kept on this device. Nothing plays until the
  page is first touched (browsers require it).

## Genes, cards, SLAYER and bombs (2026-12-05)

Owner, 2026-12-05: "read every card and make custom chiptune sound effects for each one; start with activated and
triggered genetics; for Zoe and Alpha Bugadon make explosion animations for their attacks; when a Bugadon dies make it
look like a bomb blew up in the sector; when SLAYER triggers make dramatic slash marks and blood splatters."

- **Genes** (`geneSound` in `audio.ts`; the engine notes a `gene` event where each takes effect): Tough Skin a glancing
  tink and clank; Siphon a slurp rising into a heal chime; Defense Mechanism spikes springing and a zap back; Quick
  Reflex a blur and a snapping counter; Focus a charge-up and a critical ding; Hunter the hunter's horn and an XP coin;
  Boost a power-up; Imposing a menacing growl and a stomp; Digger claws scraping into the earth; Genius a light bulb
  and a bleep; Flying wingbeats; Reach a long stretch; Long Range a sniper's ping echoing down the Lane; Nimble quick
  footsteps. Each also pops its icon and name over the card.
- **Every card** (`cardSound`): Items, Foods, Events, Relics, Big Red and the Sectors each have a sound written for
  them (Kaiju Cookies crunch into a happy jingle, Fried Bubble Crab sizzles into a fanfare, Ralph's Arm whirs and
  clanks, the Megaphone blares, Strong Heart beats, Rocket Pack ignites, Cosmic Banishment opens a portal, The Last 3
  Acorns knock three times…); the characters cry in their own voice (`voices.ts`, below). It plays when the card is Called or Played and
  when one of its lines starts to resolve (the engine's `ability` event).
- **SLAYER**: three great slashes torn across the KO'd card, blood sprayed and dripping, a red flash over the table,
  SLAYER!, and a blade drawn three times into a heavy blow.
- **Zoe and Alpha Bugadon**: their Attacks end in an explosion on the target.
- **Bugadons** ("they detonate when threatened", lore): a KO is a bomb going off in their Sector: a flash, a fireball,
  a shockwave, debris, smoke, BOOM!, the board shaking, a fuse and a blast.

## Attacks and falls (2026-12-05)

Owner, 2026-12-05: "attack and death animations based on each card, a unique attack for each character; Bosses a
special attack sound (Big Daddy Battleship: a monster roaring and a fog horn)". `src/components/game/table/attackFx.ts`
gives every Champion, Nomster, Boss and Transformation its own attack, chosen from its art, name and kind:
- **a style:** slash, bite, lightning, beam, shots, punch, tackle, flame, water, frost, magic, sting, quake, sound
  rings or a ghostly wail;
- **its colour;**
- **how it falls when KO'd:** shatters, poofs, fades up as a ghost, wilts, explodes, or melts away.

The drawn styles also include a **rocket** (Zoe), a **chainsaw** (Ralph) and **banjo notes** in the rain (Rain Master).
Every other character also draws its **emblem** into its Attack (owner, 2026-12-05: "did you do this for all cards?"),
from its art: Kangoroh's 🥊, Bell Dragon's 🔔, Televine's 📺, Nomkey's 🔑, Peanut's 🦴 bone club, King Regulos's flame
turned blue. It is thrown at the target from afar, or lands on it up close (`TOKENS` in `attackFx.ts`).

## The Lanes and the pips (2026-12-05)

Owner, 2026-12-05: "the lane is still unclear who's in what sector; the pips are too small and auto-fit the space,
distorting the face; with more than one on a space make sure they all display clearly; when you hover over a card in
play its pip needs to glow". In `Playmat.tsx`:
- **Each Sector is a band:** its Party Lane spaces, the card and its Nomster Lane spaces in one frame of its region's
  colours, numbered on both Lanes.
- **Pips are square faces:** never squeezed, as large as the space allows. A space holding several takes height from
  the empty spaces beside it and shows them two to a row, none covering another.
- **Pointing at a card in play** (in its slot or on the Lane) makes its pip and its card glow gold.

Then (owner, 2026-12-05: "the lane can be bigger; clean up the pip overlay and move it outside the picture frame; the
card overlays need to include Genetics"):
- **Wider Lanes:** the table draws its own slots, a little smaller than the printed ones (the printed mat is a soft
  background now), so each Lane is nearly twice as wide.
- **Pip plates outside the face:** slot, hearts and Power on a plate beside the face, its text sized to the pip. One or
  two pips on a space each get a row with a plate; three or more go two or three to a row as faces, the plate showing
  on the pointer.
- **Card plates:** name, level and state; hearts, Power and AP; and the card's Genetics, their icons with their names
  when they fit (all of them in the tooltip).
- **Whole card faces in the slots** (owner, 2026-12-06: "use the whole card face, take out the full arts"): a card in
  play shows its printed face; the artists' full art stays in the side panel and the lore.

## Each character's voice (2026-12-05)

Owner, 2026-12-05: "the sound effects are bland and generic. Does each card have its own unique sound effects that
match the vibe of the card? Look at what each card's art is and what it does. Zoe has a rocket launcher, Ralph has a
chainsaw sword, Rain Maker plays a banjo, Voltaraptor is an electric dinosaur." `src/components/game/table/voices.ts`
gives all 90 characters (and their alternate arts) two sounds of their own, written from the face: an **attack** and a
**cry** (when Called, or when one of its lines resolves). A few:
- **Ralph Branch:** the pull cord, a chainsaw revving and biting; the idle putter as his cry.
- **Zoe Branch:** the launch tube's thump, the rocket's fizz and whistle, then the blast on the target; a reload and a
  lock-on beep.
- **Rain Master:** a banjo lick, rain, thunder for Rainsong; a banjo strum and a ribbit.
- **Voltaraptor:** crackling jaws and an electric arc. **Voltaraptor Amos:** a crackling roar and a lightning strike.
- **Kangoroh:** a one-two and the ring bell. **Gamma Bat:** screeching shockwaves. **Bell Dragon:** its great bell.
- **Televine:** static and channel clicks. **Game Ghost:** handheld-console blips; its Kaiju Hunter art a combo and a 1-up.
- **Big Daddy Battleship:** three cannon blasts after its roar and fog horn. **King Regulos:** blue breath charging into fire.
- **Döka the Wild:** a tribal drum call, a whistle and the Dino's answer. **Sir Nameless:** a cape, a blade, a fanfare.
The synth parts (a gated "chop" for engines, drills and wings; plucked strings; crackle; growls) are in `audio.ts`;
`attackfx.test.ts` checks every character has a voice and no two sound the same.

The Bosses' signatures (played before their attack):
- **Big Daddy Battleship:** a roar and a fog horn;
- **Asterex:** a rex roar and a stomp;
- **King Regulos:** a thunder roar with crackling;
- **Lily:** a hiss and snapping jaws;
- **The Dawn Tree:** creaking wood and a choir;
- **Alpha Horned Fly:** a swarm.

A Boss's attack, or a quake, also shakes the board. `AttackLayer.tsx` draws them card to card over the table. Turning
Animations off stops them.
