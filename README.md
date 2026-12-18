# Jet Squad Online

2D jetpack shooter for **phone and laptop**: a 20-level story, offline game modes and online matches for up to 8 players per room (free-for-all, first to 15 kills, or blue vs red teams, first team to 25).

- **Put it online for everyone:** see [HOSTING.md](HOSTING.md) (Render, Railway, Docker).
- **Make an Android app:** see [ANDROID.md](ANDROID.md).

## Run it

1. Install Node.js (version 18 or newer) from https://nodejs.org
2. In this folder:
   ```
   npm install
   npm start
   ```
3. The terminal prints the addresses. Open one in your browser.

## Play on your phone

- **Same Wi-Fi:** open the "Same Wi-Fi" address from the terminal (for example `http://192.168.1.5:3000`) in Chrome or Safari on the phone.
- **Over the internet:** deploy this folder to a Node host (Render, Railway, Fly.io; start command `npm start`) or run a tunnel next to the server, e.g. `npx localtunnel --port 3000`. An https address also lets the phone install the game.
- **Full screen:** the game asks for fullscreen and landscape when you tap Play. On iPhone, use Share -> Add to Home Screen for true full screen. On Android, use the browser menu -> Install app / Add to Home screen (needs https).

### Touch controls
- **Left thumb:** move; push up for the jetpack.
- **Right thumb:** aim; push it far out to fire (a little aim assist helps near enemies).
- **SWAP / RELOAD** buttons on the right, a **scope** button next to SWAP (each gun has its own zoom; the AWM sniper sees furthest), a **PICK UP** button that appears when you stand on a dropped gun, **grenade** and **knife** buttons at the bottom, **II** to pause, corner icon for fullscreen. Settings → Edit layout moves any button.

## Story missions

The 20-level story now mixes up its objectives: escort a supply cart (it only moves while you stay close), free pilgrims and prisoners, blow up relay towers, hold the bridge for 90 seconds, defuse charges before they blow, fight beside an allied squad, and survive until the helicopter arrives. Level 5 ends with the Rath Walker (a walking war chariot) and level 15 with the Vimana Gunship. Mech Ravana gets angrier at half health, and Asura Prime has a third phase with reinforcements. Your Loadout primary gun comes with you into every story level, so Armory upgrades count. Enemy health and damage each grow with the square root of the level boost (so a fight is about 7.5% harder per level overall), and enemies only shoot from where you can see them, except snipers, who show a red laser first. After dying in an objective mission you come back near the objective, and Kabir and Veer get back up after 7 seconds. Every normal level also hides 2 prisoners (36 in total) who give a bonus when freed; the level select shows how many you have freed and your stars.

## Gun art

All 20 guns are drawn as realistic silhouettes, shaded as gunmetal, black polymer, wood or silver, with sights, magazines, seams and ejection ports. The starting sidearm (chakra) is a revolver, like the default gun in Mini Militia. Gun skins from the Shop recolour the metal and polymer parts.

## New guns

- **Flamer:** a short-range flamethrower. Its flames set enemies on fire, and the burn keeps hurting for about 1.6 s.
- **Laser:** an instant, pin-point beam with a 4x scope.
- **Saw:** fires a spinning blade that cuts through every enemy in its path and bounces off one wall.
- **Burst:** a burst rifle that fires three quick shots per pull.

Balance at full damage: the Flamer does about 140 damage per second up close, plus burn. The Laser kills in 4 hits at long range.
All four have their own art, sound and Armory upgrades. They show up in airdrops, drops and bot loadouts, and work online. There are 20 guns in total.

## Arenas

There are five arenas for Quick battle and online play, all the same size:
- Summit Outpost: snowy peaks
- Jungle Ruins: forest
- Desert Fort: sand and cactus
- Crystal Catacombs: a cave with a ceiling
- Neon Rooftops: tech city

Pick one, or 🎲 Random, under Quick battle or in the online lobby. In an online room, the creator's map is used for everyone, and the room list shows it. Capture the Flag works on every arena, and the server knows each map's flag bases. Clients from before this update can only join Summit rooms, and are asked to reload for the others.

## Survival co-op (online)

- Pick **Survival (co-op)** in the lobby, or tap **Quick join · Survival co-op**. Everyone in the room is on one squad against waves of bots.
- Wave n sends 2 + 2n bots, up to 6 at a time. They get tougher guns and more health as the waves go on.
- If you go down, you stay down until your squad clears the wave, then everyone comes back. While you are down, the camera follows a squad mate who is still alive.
- When the whole squad is down, the run ends with your waves-survived score, and a new run starts after the scoreboard.
- XP per wave is only given with 2 or more people, like every other online mode. `SURV_REST_MS` sets the break between waves (default 5000 ms).

## Smoother online play

- Other players are drawn about 0.1 s in the past and smoothly interpolated between updates. The delay grows by itself (up to 0.26 s) on jittery mobile data, so players glide instead of jumping.
- Hit checks favour the shooter: a shot that hit you where the shooter saw you (up to about 0.3 s ago) still counts.
- If the connection drops (bad signal, app sent to the background, server restart), the game rejoins the same room by itself, up to 6 tries. Your kills and deaths come back if you return within 2 minutes.

## Game controller (laptop)

Plug in or pair an Xbox or PlayStation controller and press any button. Left stick moves (push up to fly), right stick aims, RT fires and LT or A flies. RB throws a grenade, LB swaps guns, X reloads, B is the knife, Y toggles the scope, Start pauses. Moving the mouse switches aiming back to the mouse.

## Install on a phone

On Android Chrome, the menu shows **📲 Install the app** when the browser allows it. It puts Jet Squad on your home screen and opens it full-screen. On other browsers, use the browser menu → Add to Home screen.

## Play with a friend online

1. Open the game from your server link (https://jet-squad-india.onrender.com), go to MODES, then Online lobby.
2. Type a room code (for example `sushant77`), tick Private if you like, and tap CREATE. A private room keeps the code you typed; with no code you get a random 5-letter one.
3. In the match, tap INVITE in the ROOM chip at the top. Your phone's share sheet opens, or the join link is copied for you to paste.
4. Your friend opens the link and taps "Join your friend's room". They can also type the code in the lobby and tap JOIN.

Private rooms never show in the public room list.
Untick **Bots** before tapping CREATE for a room with only real players. The game remembers this choice.
Pick **Short**, **Normal** or **Long** match before CREATE. All vs all needs 10, 15 or 25 kills, Teams needs 15, 25 or 40, and Capture the Flag needs 2, 3 or 5 captures. The room list shows the map and who is playing.

## Progress and daily play

- Player level: every story level, kill and mission gives XP. Levels 2 to 25 unlock free colours, hats and jet trails in the Shop.
- Today card on the main menu: three daily missions that change each day, plus the weekly challenge (a fixed story level with a twist such as rockets only, low gravity or glass armour).
- Daily reward calendar: 7 days of coins. Missing a day only pauses it, it never resets.
- Medals: 26 medals with progress bars, each worth 50 coins.
- HUD: smooth health and fuel bars, red arcs that show where hits come from, a gold mark on each kill, coin pop-ups, and different off-screen arrows for enemies, allies, goals and prisoners.

No paid timers, loot boxes or gambling.

## Movement and maps (matched to the reference video)

- Walking and flying are about 25% slower, climbing tops out at about 240 px/s, and falling is softer. The jetpack holds about 5.3 s of fuel.
- In the cartoon look, ground and rock have thick near-black outlines, stones are outlined in black, and grass has a black edge with outlined spiky tufts.
- Soldiers have bolder outlines, a twin-nozzle jetpack with two flames, legs tucked while flying, and a second hand on long guns. Deaths make outlined cartoon smoke puffs with gear flying off.

## Late-level balance (levels 13 to 20)

- In story levels, enemies only shoot when they are on your screen, using the real view size (the phone view is closer now).
- Enemies that stay off screen for about 14 s come back into the fight near you.
- Story bots don't go shopping for dropped guns, and hover a little less than in battles.
- Neon Foundry needs 11 kills (was 13), Void Gate 11 (was 14), Ember Caverns 10 (was 12). Asura Prime has 1050 base HP (was 1400).
- After 3 deaths on a late level with few upgrades, a tip points you to the Armory.
- Autopilot playtest with a modest Armory (gun level 3, armour level 2): L15, L19 and L20 won, and L17 reached 10 of 11 kills in the 5 min test window.

## Smarter bots

- Bots fight in the air like Mini Militia players: they pick a height around their target, jet there and strafe while hovering.
- Bots walk over to a better gun lying nearby and pick it up.
- Grenades come sooner, and badly hurt bots (snipers too) head for a health pack.
- In Capture the Flag, attackers keep pushing for the flag instead of stopping to duel.
- Fix: bots never hold the jet with an empty tank, which used to stop the fuel from refilling and leave them stuck at walls.

## Guns and HUD (Mini Militia style)

- The status card (health and jet fuel) and the weapon card sit side by side at the top centre.
- The weapon card shows a big gun picture, the clip count on the left and spare ammo on the right in pixel digits, a grenade button, and a pixel "RELOADING" over the gun. Tap the card to swap guns.
- The zoom button is top-left and shows each gun's scope (Uzi 3x, M4 5x, AWM 8x and so on). The reload button is top-right.
- Picked-up guns come with 5 spare magazines. Ammo boxes refill them, and when one runs dry you go back to your own gun. Your loadout guns never run out.
- Every gun has a dark cartoon outline. The Uzi and M4 have new detailed art, and the M416 is now called M4.
- Firing effects: thin white tracers, a yellow star muzzle flash, and brass casings (red shells for shotguns) that bounce and tink on the ground.
- Enemies off screen show as red triangle outlines at the screen edge, in every mode.
- On phones the camera matches the reference video: your soldier is about 1/8.6 of the screen height, and about 1/11 with a 5x scope.

## Sensi (touch aim)

Settings has a Sensi section with three presets:
- **Classic (like Mini Militia):** the default. Your aim follows the right stick angle instantly and fires once you push past 60% of the stick.
- **Smooth:** the aim turns gently, with a bigger stick and dead zone.
- **Pro:** fires from 45% of the stick, with a smaller stick and dead zone.

You can also set aim speed, fire point, stick size and dead zone yourself. Laptop controls are unchanged.

## Sound

All sound is made in code with WebAudio, so the game needs no sound files.
- Each gun has its own shot sound. Small random pitch and volume changes keep fast fire from sounding robotic.
- Other players' shots get quieter and duller with distance and are panned left or right. On phones, at most 14 of them play at once.
- Jetpack: a low roar with a flutter. It gets quieter when fuel is low and sputters when the tank is empty.
- Reload plays mag out, mag in and bolt in time with the reload bar. Empty shells tink, and there are separate sounds for the empty click, hits, heavy hits, grenade pin and bounce, and the knife swing.
- Settings has master, music and effects volume.

## Play on a laptop

Same address in any browser. `A`/`D` move, `W`/`Space` jetpack, mouse to aim and click to shoot, `R` reload, `G` or right-click grenade, `F` or middle-click knife, `Z` scope, `E` pick up a gun, `X` lay a mine, `1`/`2`/`3`/`Q`/wheel weapons, `Esc` menu.

Phones and laptops can play in the same room.

## Rooms

Everyone who types the same **Room** name lands in the same match. A link like `http://your-address/?room=friends` pre-fills it.

Tap **Online lobby** to see the open rooms with their player counts and your server ping. Use **Quick join** to drop into the fullest open room, or create your own room. Tick **Private** to get a 5-letter code that only your friends can use, because private rooms never appear in the list. Every player earns XP (10 a kill, 5 a match, 50 for a win, 30 for a team win) and climbs ten ranks from Recruit to General, shown next to their name. The **Leaderboard** tab shows the top 25. In a match, the chat bubble button (or `T`, then 1–6 on a laptop) sends quick messages such as "Attack!" or "Need help!", and the ping shows under the pause button. A scoreboard with everyone's XP appears when a match ends.

Pick **All vs all**, **Teams** or **Capture the flag** before joining. The first player in a room decides, and later players join whatever that room is playing. In team matches the server splits players evenly into blue and red, there is no friendly fire, and the first team to 25 kills wins. In capture the flag, touch the red flag to carry it and bring it to your blue base while your own flag is at home; the first team to 3 captures wins. A dropped flag goes home after 15 seconds, or straight away when a teammate touches it.

Quiet rooms fill up with bots (to 4 fighters by default), and a bot steps out whenever a person joins. The first player in the room runs the bots on their device; if they leave, the next player takes over.

Online matches are played on a big terrain arena (hills, floating islands and jump pads). Everyone starts with the chakra plus the two guns picked on the **Loadout** screen (main menu), 3 grenades and 2 proximity mines per life (`X`, or the mine button) and a knife. Picking up a second Uzi, MP5 or Vector gives you dual guns: twice the fire rate and magazine, but no scope. Better guns arrive by parachute airdrop, and when a player dies the gun in their hands falls to the ground for anyone to pick up. The server checks every pickup and only lets players fire guns they really picked up.

## Notes

- Each player's own device decides whether they got hit, which keeps it smooth, but a modified client could cheat. Fine for friends, not for strangers.
- Pickups (health, ammo) are per player, not shared.
- You can also open `public/index.html` straight from a file for offline practice; for online play from a file, type the server address in the box that appears.
- Settings via environment variables: `PORT`, `KILL_LIMIT`, `TEAM_LIMIT`, `CTF_LIMIT`, `BOT_FILL`, `RESET_MS`, `TRUST_PROXY` (see HOSTING.md).

## Security

The online server protects matches and the page itself:

- **Strict page policy:** a Content-Security-Policy pinned to the hash of the game's own script, so injected scripts can't run, plus `nosniff`, no framing by other sites, no referrer, and camera/mic/location turned off. Only GET and HEAD requests are served, hidden files are never served, and path tricks like `../` are blocked.
- **Connection limits:** only pages from the same site can join. There are at most 8 connections per IP address, 400 in total and 100 rooms. Idle players are dropped after 60 seconds.
- **Message checks:** every message is size-limited, rate-limited and must be a known type. Names and room names are cleaned of special characters.
- **Anti-cheat:** the server rejects teleporting, shooting faster than the weapon allows, extra pellets, impossibly fast bullets, and bullets fired from far away. Grenades are limited to 3 per life and can't be thrown impossibly fast or from somewhere else, and knife swings are rate-limited and must come from where the player really is. A kill only counts if the killer really attacked recently (gun, grenade or knife) and was in range. Kills on your own team never count. Repeated violations get the player kicked. Honest lag heals over time and never adds up to a kick.

Settings you can change with environment variables: `ALLOWED_ORIGINS` (comma-separated list of extra sites allowed to connect), `MAX_CONN_PER_IP`, `MAX_CONN`, `MAX_ROOMS`, `TRUST_PROXY`, `ALLOW_APP`.

## Grenade types
Every life you get your frag grenades plus **1 gas grenade** and **1 proximity grenade**.
- **Frag**: bounces, then blows up (same as before).
- **Gas**: pops into a green poison cloud for 5 seconds. It hurts anyone inside, even behind cover.
- **Proximity**: sticks to the first wall or floor it hits, blinks red, and blows up when an enemy comes close.

Tap the grenade icon on the gun card (or press **H**) to switch type. The throw button shows the type you picked. When a type runs out, the throw button uses frags. Works online too; the server counts each type separately.

## Headshots
A single bullet that hits the top of a soldier (the head) does **1.5x damage**. A red **HEADSHOT** number pops up and a sharper hit sound plays. Shotgun pellets, flames and rockets get no bonus. A kill made with a headshot is marked **HEADSHOT** in the kill feed (online too), and you get a quick HEADSHOT! toast. In the story, only your shots can be headshots, so the levels don't get harder.

The gun pictures in the Loadout and Armory screens are now centred automatically, so long guns and guns with scopes or drums fit their box.

## Your match stats
When a quick battle, online match, team match or survival game ends, a row of cards shows **your** numbers for that match: kills, deaths, K/D, accuracy, headshots and best kill streak. Online, the numbers start again from zero each new round.

## New medals
- 🧠 **Headhunter**: get 50 headshot kills.
- ☣️ **Toxic**: get 5 gas grenade kills.
- 📡 **Trap setter**: get 5 proximity grenade kills.

There is also a new daily mission: "Get 5 headshot kills". Like the other medals, these count in story and offline modes.

## Kill cam
When you die, the camera moves to whoever killed you while you wait to respawn, so you can see where they are. The "Killed by" card and the respawn timer move lower so they don't cover the killer. In survival, the camera still follows a squad mate as before.

## Gun Game (new mode)
It's in **Modes**. Everyone fights for themselves: you and 5 bots. Everyone starts with the M4. Each kill swaps your gun for the next one on the list (11 guns, ending with the chakra pistol). Get a kill with the last gun to win. If someone knifes you, you go back one gun. There are no gun drops or airdrops in this mode.

## Gun Game online
When you create a room in the **Online** lobby, pick **Gun Game** as the match type. It plays the same way as offline: every kill gives you the next gun, a knife kill knocks the victim back one gun, and a kill with the last gun wins the round. The server keeps track of everyone's gun, so nobody can skip ahead. Your loadout isn't used, and there are no airdrops or gun drops. Anyone on an old version of the game is asked to reload the page before joining a Gun Game room. You can also tap **Quick join · Gun Game** in the lobby to jump into an open Gun Game room, or start a new one.

## Two new maps
- **Thunder Peak**: snowy storm peaks with lightning.
- **Lava Forge**: dark volcanic rock with lava pools. Don't fall in!

Pick them in the map menu for quick battles or online rooms. Capture the flag works on both. Anyone on an older version of the game is asked to reload before joining a room on one of the new maps.

## Smarter bots: grenade traps
In quick battles and the offline modes, a badly hurt bot that's being chased sometimes drops a proximity grenade behind itself as a trap. Look out for the blinking red light. Story enemies don't do this, so the levels aren't any harder.

## Weather sounds
On stormy maps (Thunder Peak and the storm story levels), thunder now rumbles a moment after each lightning flash. Lightning also flashes in the default hand-drawn art style now. On Lava Forge and other maps with lava, the lava bubbles when you're near it.

## Kill feed (Mini Militia style)
The kill feed is now small and sits in the top right, one line per kill: **killer [gun] victim**. Your own name shows as "You".
- **Green**: kills you made.
- **Red**: everything else, including when you get killed.

A ⊕ after a name means it was a headshot. Join, leave and chat messages still show in the middle.

## Soldier customization
Open **🧑‍✈️ Soldier** from the main menu (this used to be the Shop). A live preview at the top shows your soldier standing, aiming and flying.
- **Hair:** short crop, buzz cut, spiky, ponytail, curly, red mohawk, bald.
- **Face:** shades, calm, angry, big grin, battle scar, beard, flight goggles.
- **Uniform:** your suit colour, desert camo, forest camo, urban grey, snow camo, navy, commander red, black ops.
- **Backpack:** steel, green, copper, twin tanks, red rocket, gold.
- **Build:** standard, slim, heavy. This only changes the look; the hitbox is the same for everyone.
- **Skin tone:** chosen by name, or one of five tones.

Headgear, suit colour, jet trails and gun skins are still here too. Every item has a picture card. Tap **👁 Try** to see an item on your soldier before you spend coins on it, or tap **🎲 Random look** for a surprise outfit built from items you already own. Your look is saved with your progress and save code. Your friends see it in online matches, along with your face on the HUD.

## Animations and feel
- **Jump:** press **Space**, or tap the new **Jump** button on phones (next to the knife), for a quick hop off the ground. Keep holding Space and the jetpack takes over. You can move the Jump button in the HUD layout editor.
- **Landing:** after a fall, your soldier squashes down, dust flies and you hear a thud. Bigger falls give a bigger squash.
- **Reload:** the gun dips while you reload, and the empty magazine drops out.
- **Idle:** soldiers breathe when standing still.
- **Victory:** the winner raises their gun and hops (shown at the end of a match).
- **Sound fix:** a second helper with the same name as the sound maker had silently replaced it. Because of that, the background music and many effects (the kill ding, pickups, weapon swaps, win/lose jingles, menu clicks, hurt sounds) were not playing at all. They all play now.

## Match flow
- **Countdown:** quick battles, modes (not practice or training), story levels and every new online round start with **3, 2, 1, GO!** Nobody can move, shoot, throw or knife until GO.
- **Match timer:** in all-vs-all and Gun Game, a pill under your health shows the match time and the goal (first to N, plus the current best score). Team matches show the time inside the score pill.
- **Victory / Defeat:** when a match ends, the camera goes to the winner. They raise their gun and hop, with confetti if you won. Then a big **VICTORY** (gold), **DEFEAT** (red) or **GAME OVER** (survival) screen shows your match stats. Offline quick battles also get a **↻ Play again** button.

## Military Base and Industrial Factory maps
- **Military Base:** a desert outpost with concrete bunkers (you can stand on the roofs), two tall watchtowers, stacked shipping containers for cover, radio masts and hangars behind.
- **Industrial Factory:** grey ground with factory halls you can walk through under steel roof catwalks, tall chimneys with side ledges, blue containers with high catwalks above them, and cranes and container stacks in the background.

Both maps have fewer rock arches and floating islands than the others, so fights happen around the buildings. They work offline and online, including Capture the Flag. Anyone on an older version of the game is asked to reload before joining a room on one of these maps. There are now 9 maps in total.

## Profile, map picker, story difficulty
- **👤 Profile** (main menu): shows your soldier, your player name (you can edit it here), your level and an XP bar, your online rank and record, and 14 lifetime stats (kills, deaths, K/D, headshot, knife, explosive and sniper kills, bosses, story stars, levels, quick wins, best survival, medals, time played).
- **🗺 Map picker:** the Quick battle map is now chosen from picture cards of all 9 maps, or Random. In the online lobby, the 🗺 button opens the same picker.
- **Story difficulty:** on the Story card, choose **Easy** (weaker enemies, 75% coins), **Normal**, or **Hard** (tougher enemies, 130% coins).
- **Transitions:** menus slide in softly, and the game fades in from black when a match starts.
- **Fix:** headshot, gas and proximity kill counts are now kept when you reload the game. Before, they reset, so those medals could never be earned across sessions.

## Home screen and Battle menu
The main menu is now a game lobby screen instead of one long page:
- **Middle:** your own soldier, big, with your look, standing on a glowing pedestal. It breathes, aims, turns around and does a jetpack hop now and then. Your rank tag is underneath.
- **Top:** your face, name, level and XP bar (tap to open your Profile), the Jet Squad logo, your coins and the ⚙ Settings button.
- **Left:** Soldier, Loadout, Armory, Profile and Medals.
- **Right:** small cards for today's daily missions and your story progress.
- **Bottom right:** one big **BATTLE** button.

**Battle** shows three big cards in a row: **Story mode**, **Multiplayer** and **Weekly challenges**.
- **Story mode:** Continue, All levels, difficulty and your stars.
- **Multiplayer:** the online lobby (with your name), quick battle against bots with the map picker and difficulty, and all game modes.
- **Weekly challenges:** this week's challenge, today's daily missions and medals.

Back buttons go to the right place: levels back to Story, modes back to Multiplayer, and the hubs back to Battle. After an offline quick battle, a results screen shows Victory or Defeat with your stats, plus **Play again**, **Multiplayer menu** and **Home**.

## New home screen
The main menu is now a game lobby instead of one long page.
- **Middle:** your own soldier, big and animated, with your rank under it.
- **Top:** your face, name, level and XP on the left; coins and ⚙ settings on the right.
- **Left:** Soldier, Loadout, Armory, Profile and Medals.
- **Right:** today's missions and your story progress.
- **Bottom right:** one big **BATTLE** button. It opens three cards side by side:
  - **Story mode:** Continue, All levels and difficulty.
  - **Multiplayer:** online lobby, quick battle with the map picker, and all game modes.
  - **Weekly challenges:** this week's challenge, daily missions and medals.

Back buttons return to the screen you came from. Offline quick battles end on a results screen with **Play again**, **Multiplayer menu** and **Home**.

## Opening screen
The opening now plays over a night battlefield: searchlights, artillery flashes on the horizon, smoke drifting along the ground, and your squad shooting down a drone. Then the JET SQUAD logo slams in, and **your own soldier**, in your look, flies down and lands on the left. A real loading bar at the bottom prepares every gun picture, every sound and all 9 maps. **TAP TO START** appears when it's full and takes you to the home screen.

## Premium menu
All menu icons are now drawn line icons made for the game; there are no emoji. Menu tiles and cards have angled military corners, a light sweep when you hover over them, a small press-in when tapped, and a slowly pulsing BATTLE button. The home tiles are **Character, Weapons, Armory, Maps and Profile**. The Multiplayer screen adds two shortcuts: **⚡ Quick match**, which jumps straight into an online all-vs-all room, and **🔒 Private room**, which opens the lobby with Private ticked and a fresh room code. The Weapons screen links to the Armory.

## More soldier gear: gloves, boots, accessories, rarity
- **Gloves:** bare hands, tactical black, desert tan, red grip, and golden gauntlets (earned with the Headhunter medal).
- **Boots:** field boots, combat black, desert, red runners, and snow boots (earned with the Star pilot medal).
- **Accessories:** dog tags (earned with First blood), battle scarf (earned by reaching story level 6), shoulder pads, radio pack, and ammo bandolier (earned with Army of one).

Every item card has a rarity colour: **Common** (grey), **Rare** (blue), **Epic** (purple) or **Legendary** (gold). Earned items say how to get them, and pop up as "NEW ITEM UNLOCKED" when you earn them. Use the **◀ ▶** buttons to turn the preview. When you equip something, your soldier does a happy hop and the card glows. Everything you wear shows in matches, and your friends see it online.

## Graphics quality and effects
**Settings → Graphics quality** gives three choices, and the game still switches to Low on its own if a phone struggles:
- **Low:** fewest effects, smoothest on older phones.
- **Medium:** the default.
- **High:** extra smoke, glows and debris.

What's new:
- **Soldiers** have soft shading: a darker back side and a light front on the body, and a shaded head with a highlight.
- **Shooting** leaves a puff of smoke at the muzzle. On High, the muzzle also glows.
- **Bullet hits** kick up dust. On High, rock chips fly too.
- **Explosions** throw debris, leave a rising smoke column, and burn a scorch mark onto the ground. There's no mark in mid-air, and it fades after a few seconds.
- **Jetpack:** on High, it trails smoke. When fuel runs low, it sputters with black smoke and sparks.

Gameplay doesn't change at any setting. Damage, physics and online play are the same on Low, Medium and High.

## Maps upgrade (12 maps)

- **New maps:** Snow Military Base (frozen base with bunkers and watchtowers), Abandoned City (ruined buildings with broken floors and burnt-out cars), Underground Bunker (concrete rooms, sandbags and catwalks under a ceiling).
- **Reworked maps:** Desert is now **Desert Warzone** (wrecked cars, ruins, a watchtower) and Summit is now **Mountain Base** (radio antenna, watchtower, hangar). The ground shapes are unchanged, so players who know them can still find their way.
- **Atmosphere:** each theme has its own colour grade and haze, with drifting fog patches on the High graphics setting.
- All 12 maps work offline and online, including Capture the Flag. Players on an older version only get maps their game knows and are asked to reload for the new ones.

## HUD polish

- **Full scoreboard:** hold **Tab** on a computer, or tap the small score list on a phone (tap the board to close). It shows rank, kills, deaths and K/D for everyone, the gun each player is on in Gun Game, team sections with the team score in team modes, the map, and the player count and ping when online.
- **Multiplayer status:** a small panel under the pause button shows signal bars with your ping (green, yellow or red) and how many people are in the room.
- **Icons:** the timer, Capture the Flag flags and coin rewards use drawn icons instead of emoji, so they look the same on every phone.
- **Transitions:** the HUD slides in when a match starts, the scoreboard fades in and out, and your kill count pops when you score.

## Music and sound update

- **A theme for each place:** the main menu has a military theme (strings, low brass, timpani, snare taps). The multiplayer screens have a softer electronic pulse. Online matches and quick battles have a driving battle track. Story levels keep their own raga music, plus the boss theme.
- **Victory and defeat:** winning plays a brass fanfare, then a bright victory theme; losing plays falling brass, then a slow theme. Pausing keeps the battle music going.
- **Jetpack ignition:** a click, a whoomp and a rising hiss when the jetpack lights (not on an empty tank).
- **Lobby sounds:** a search blip for Quick match, a chime when the match is found, and sounds when players join or leave.
- **Menus:** a soft tick when the mouse moves over a button, a click when you press it, and a swoosh between screens.
- Everything is still made live in the browser (no audio files), so it works offline.

## Final polish

- Soldiers cast a soft shadow on the ground while flying, bob as they run, flinch away from hits, and bring a new gun up from a low-ready position when they swap or pick one up. Grabbing a gun throws a small ring of sparks.
- On computers, the soldier on the home screen is now drawn at full screen resolution and stands on the glow under him.

## Android app (APK)

- Every push that changes the game (`public/`) or the app folder (`android-app/`) makes GitHub build a new **JetSquad.apk** and publish it under **Releases**: https://github.com/sushantgoathai/jet-squad/releases/latest
- You can also start a build by hand: GitHub, then **Actions**, then **Android APK**, then **Run workflow**.
- The app is the same game, locked to landscape, with online play already pointed at the Jet Squad server.
- Every build is signed with the same key (`android-app/jetsquad-debug.keystore`, a debug key), so a new APK installs over the old one and keeps your progress. This key is fine for sharing the APK directly, but not for the Play Store: that needs a private release key.

## Crates, gun unlocks and the Store

- **Gun unlocks:** new players start with 3 guns (chakra, AK47, Uzi). Every other gun comes out of a crate. A locked gun can't go in your loadout and can't be picked up in a match (Gun Game and story missions that hand you a gun still work). Players from before this update keep every gun they upgraded or had in their loadout, and get a free Elite Crate.
- **Upgrades:** upgrading a gun in the Armory needs that gun's ⚙ parts (from crates) plus some coins. A gun you already own that comes out of a crate turns into its parts.
- **Crates (earned only, never sold for real money):** Supply, Elite and Legendary. Earn them by winning matches (up to 3 a day), clearing story levels for the first time (bosses give Elite), levelling up (every 5th level gives Elite), finishing all 3 daily missions (Elite), earning medals, and a free Supply Crate every day. Supply and Elite crates can also be bought with coins earned in game. Each crate shows its drop chances, and after 5 crates without a new gun the next one always has one. Legendary crates always hold a new gun.
- **Store:** Crates, Gold (premium currency for special outfits) and Jet Squad Plus (no ads, Beta lab, PLUS badge). **Payments are not live yet:** Gold packs and Plus show "coming soon" and nothing can be charged. There are no ads yet either; the game calls `adBreak()` after a match, which does nothing until an ad network is connected.
- To take real payments later, connect a payment provider (Razorpay for the web, or Google Play Billing if the app goes on the Play Store) and verify purchases on the server before turning Plus on.
- **Crate flow:** a crate you earn in a match shows on the result screen with **Open now**. A new gun from a crate has an **Equip** button that puts it straight into your loadout. Gun parts for the same gun in one crate are added together. Picking the gun that's already in your other loadout slot swaps the two.

## Screen layout (16 Dec)

- Every menu screen now fills the screen like an app: a fixed header, a body that scrolls inside itself, and the Back bar always at the bottom. Nothing runs off the page any more.
- **Loadout:** your Primary and Secondary on the left with damage, fire rate, range and magazine bars; tap a slot, then pick from a 4-column gun grid (locked guns greyed out).
- **Soldier:** your soldier on the left, the item tabs in one row and the items in a grid on the right.
- **Armory:** body armor and grenade pouch on the left, every gun as a card in a 3-5 column grid on the right.
- **Store, Profile, Multiplayer, Weekly, Lobby:** two-column layouts; the Story screen also shows your progress and the next 4 levels.
- On computers the cards are bigger.
- **Realistic soldier (new default):** grown-up proportions, combat shirt, plate carrier with magazine pouches, belt, cargo trousers with knee pads, tactical boots, elbow pads and gloves; enemy and ally bots wear ballistic helmets with chin straps; faces have a real eye, brow, nose and jaw, and every look item (hair, faces, headgear, gloves, boots, accessories, outfits) still shows. Guns are drawn a little smaller to match. Hit boxes, headshots and where bullets come from are exactly the same. The old big-head look is still there: Settings, then Soldier style, then Cartoon.
- **Crouch (new):** hold **S** (or Down / C) on a keyboard, or tap the new crouch button on a phone (next to Jump; you can move it in Settings, Move touch buttons). Crouching makes your shots 45% steadier and your target smaller (shots over your head miss) but you walk at half speed. You stand up when you jet. Other players see you crouch online. Bots crouch for long shots.
- **Easier jumps:** a jump pressed just after you run off a ledge, or just before you land, still works.
- **Smarter bots:** they reload when they can't see you and back off to break line of sight while reloading in the open.

## Security (16 Dec review)

Already in place: strict Content-Security-Policy pinned to the page's script hash, security headers (nosniff, frame options, referrer, COOP/CORP, permissions policy, HSTS behind HTTPS), path-traversal-safe static files, WebSocket origin check, 4 KB message cap, per-message-type rate limits, anti-cheat strikes (speed, fire rate, bullet speed/origin, weapon ownership, grenade counts, melee range), name and room-code sanitising, per-IP connection and room-creation limits, hashed device tokens for profiles with a profile cap, read-only rate-limited `/rooms` and `/leaderboard`, preset-only chat (no free text), heartbeat for dead connections.

Added today:
- One bad message can no longer crash the server: every message is handled inside a guard, and the process logs unexpected errors instead of exiting.
- At most 60 join attempts a minute from one address (`JOINS_PER_MIN`), which stops reconnect floods and makes guessing private room codes impractical.
- Private room codes are now 7 characters from the browser's secure random generator (were 5, from `Math.random`).
- The crouch flag is only relayed for players standing on the ground.
- `npm audit`: 0 known vulnerabilities (ws 8.23.2).
- **Server:** the game's files are cached in memory for 30 seconds (bounded to 200 files), shorter keep-alive and a header count cap, so floods of page loads cost less.
- **APK build:** the workflow now caches Gradle downloads and retries twice when Maven Central answers "429 Too Many Requests".

Known limits: unlocked guns, coins and crates are kept on the device, so a modified game could use locked guns online (the server checks that a gun is in your loadout, not that you unlocked it). The Android app allows plain `ws://` so LAN servers keep working.

## Realistic soldiers and effects (16 Dec)

- **Soldier animation (realistic style):** a soldier who is killed falls to the ground away from the shooter, lies there for a moment and fades (cartoon style keeps the old puff). Arms kick back with every shot. When reloading, the support hand drops to the magazine well and swaps the magazine.
- **Soldier variety:** bots now wear different gear: helmets (some with goggles pushed up), patrol caps, balaclavas, boonie hats, and vests in olive, tan, black and green, so a fight doesn't look like clones.
- The small portraits (HUD, home screen, profile chip) now show the realistic soldier too.
- **Realistic hit reaction:** in realistic style a hit soldier keeps their colours (no white cartoon flash), flinches away from the shot (harder on a headshot) and throws a dark red mist.
- **Blast throws:** in realistic style a soldier killed by a grenade, rocket, mine or fuel drum is thrown up and away from the blast and slides to a stop, instead of dropping on the spot.
- **Guards at ease:** unaware story guards hold their rifles low, pointed at the ground; when they notice you they raise them.
- **Light and fuel cues:** every shot briefly lights the ground and walls around the muzzle (off in Low graphics), and a realistic soldier's jet flame sputters and shrinks when the tank is nearly empty.
- **Bullet marks:** shots that hit rock, walls or ground leave small holes that fade after about 10 seconds (up to 90 at once; off in Low graphics).
- **Near-miss whiz:** an enemy bullet that flies within a body-length of you makes a sharp whiz from its side, so you know you're under fire.
- **Heartbeat:** under 30 HP you hear your heartbeat, faster the lower you go (on top of the red edge glow). Get to cover and let health come back.
- **Scope glint:** in quick battles and other offline modes, a bot aiming a sniper rifle at you shows a flickering lens glint, so a long shot never comes from nowhere (story snipers keep their red laser).

## Gameplay (16 Dec)

- **Gameplay round 2:** holding the trigger on an automatic gun slowly widens your spread (short bursts stay accurate, it recovers in about half a second; crouching helps); picking up health, grenades or ammo shows what you got ("+40 HP", "+1 GRENADE", "AMMO FULL"); an enemy grenade landing near you gets a pulsing red warning ring, or a red arrow at the screen edge when it's off screen (hidden proximity mines stay hidden); bots no longer stand stacked on the same spot.
- **Footsteps:** soldiers walking near you make soft footsteps; crouch-walking is silent, so you can sneak up on someone.
- **Sharper bots on Hard:** Normal and Hard bots (and later story levels) aim a little ahead of a moving target, so strafing in a straight line is no longer a free dodge; Easy bots still aim straight at you.
- **Suppression:** a shot that snaps past a bot (within ~50px) makes it duck, slow down and aim worse for up to 2 seconds. Keep firing at a bot behind cover to pin it down.
- **Spawn protection** now ends the moment you start shooting (outside the story), so freshly spawned players can't fire back while untouchable.
- **Low ammo:** the weapon card flashes LOW AMMO when your magazine is nearly empty, and RELOAD when it is empty.
- **Quick battle options:** on the Multiplayer screen, choose how many bots (2, 3, 4, 6 or 7) and the kill target (10, 15 or 25). Your choice is remembered.
- **Look-ahead camera:** the view now leans a little toward where you aim (6% of the screen), and much further when scoped as before, so you see more of what you're shooting at.
- **Explosive fuel drums:** offline arenas get three red drums on open ground (story and mode maps turn every third breakable crate into one). Shoot a drum and it bursts with grenade-strength damage (radius 110) credited to the shooter; a damaged drum starts to smoke and burn first; blasts set off nearby drums. Never in online matches, so everyone's map stays the same.
- **Bots use drums too:** on Normal and Hard (not in story), a bot whose target stands within ~85px of a fuel drum may shoot the drum instead. Don't camp next to one.
- **Training** has a 9th step that teaches crouching.
- Online: players also see the host's bots crouch (and fall when killed).

## Stealth in the story (16 Dec)

- **Stealth in story levels:** zone guards stand watch and look left and right every few seconds. They wake (a red "!" pops up) when they see you in front of them (600px standing, 300px crouched), hear your gunfire within 750px, hear you walk or jet right next to them, or get hit. Knife them from behind while they look away for a silent backstab. A woken guard still wakes the others close by.
- **Backstab:** knife a soldier from behind while they face away and it's an instant takedown ("BACKSTAB"). Pairs with silent crouch-walking. New daily mission "Knife an enemy from behind" and medal "Shadow" (10 backstabs). Offline and story only; bosses and armoured allies can't be backstabbed.
- **Guards turn to look:** a story guard who hears gunfire too far away to be sure (750–1000px) turns to face it but stays unaware. No fuel drum is ever left within 320px of where you start.
- **Hidden / Spotted:** under the story banner a small pill shows whether the guards of your current zone have noticed you (green "HIDDEN" or red "SPOTTED"). Guards now start on watch facing away from where you enter their zone, so every zone can be ghosted.
- **Ghost bonus:** clear a whole story zone without any guard noticing you and you get "GHOST" plus 20 coins + 5 per guard. New medal "Ghost" for 5 ghosted zones.
- **Stealth hint:** the first time you get near a guard who hasn't seen you, a one-time tip explains crouch + knife from behind (shown once per device, never over another message).

## Screens (16 Dec, continued)

- **Home menu** is now a 2 × 3 grid of square tiles (Character, Weapons, Armory, Maps, Store, Profile) instead of one long line; 3 × 2 on narrow screens.
- **Lobby room cards:** open rooms show as cards with the map picture, mode, players and a full-width Join button.
- **Rewards row on result screens:** after every match, round or story level you see 4 tiles: coins earned, XP earned with a level bar, kills this match, and new medals.
- **Pause screen:** one card with stats in two rows of four and an even row of buttons.
- **Settings in sections:** Look & display, Touch controls and Sound are now separate titled cards, each with its own grid (two columns side by side on wide screens, stacked on phones), then the save code.
- **Store layout:** the Gold tab has a row of four fair-play tiles under the packs (Gold buys looks only, guns come from earned crates, crates are earned, coins every match). The Plus tab shows the Plus card next to a Free vs Plus table (ads are marked "none yet; planned").
- **Story results:** the mission report now has 8 stat tiles in two rows of four (adds Headshots and Silent takedowns), and on landscape phones the stars become a slim row so the whole report fits without scrolling.
- **Profile:** 16 stat tiles in a clean 4×4 grid (adds Backstabs and Ghost zones); on landscape phones labels stay on one line.
- **Medals in groups:** the Medals screen is split into Combat, Stealth, Story and Collection & play, each with its own earned count; on landscape phones each medal is a compact two-line card so three rows fit.
- **Kill feed icons:** offline knife kills show a knife and explosion kills (grenades, rockets, mines, fuel drums) show a blast instead of the gun you happened to hold.
- **What's new card:** returning players see a one-time card on the home screen with six tiles about today's update (stealth, fuel drums, gunfights, realistic soldiers, cleaner screens, new goals). Brand-new players skip it.

## Medals and daily missions (16 Dec)

- **New medals:** Silent hunter (25 kills while crouching), Quartermaster (open 10 crates), Arms dealer (open 50 crates). **New daily missions:** "Get 3 kills while crouching" and "Open a crate".
- **Drum kills count:** kills from a fuel drum you set off count as drum kills. New medal "Drum roll" (10 drum kills) and daily missions "Get 2 kills with fuel drums" and "Clear a story zone without being seen".
- **Controls on the pause card:** on a computer the pause card shows a 2 × 6 grid of keys (move, jet, crouch, aim, reload, switch, knife, grenade, mine, pick up, scope, scores). Phones don't show it; they use the on-screen buttons.
- **Step dust and training tip:** running soldiers kick up a little dust with each step on natural ground (off in Low graphics), and the Training knife step now says that a stab from behind is a silent takedown.

## Cloud save on claude.ai (16 Dec evening)

- On the claude.ai page the browser storage can be wiped, so progress was being lost there. The page now also keeps your progress (coins, XP, crates, guns, upgrades, story levels, loadout, settings, name) in a private record on your own Claude account. Only you can read it.
- When the page opens it compares the backup with what the device has: the one with more XP wins and you see "PROGRESS RESTORED". After that, every save is copied to the backup a few seconds later (and when you leave the page). Settings → Save code shows "☁ Your progress is backed up to your Claude account" with the last save time.
- If the backup can't be read, nothing is overwritten. The app and normal browsers don't use this (they keep progress on the device as before).

## 18 Dec: jetpack and more

- **Rocket boots retuned (Mini Militia feel):** lift kicks in fast (a fall is caught in about a quarter second) and the tank refills after a short pause, quickly on the ground (75/s) and steadily in the air (30/s, was 12), so you can hover by feathering. Fuel time (~5.3 s) and climb speed stay close to the Mini Militia reference video measured earlier: climb is 280 px/s (video ~240, earlier build 240). Falling is a little floatier (max 560 px/s). On touch, pushing the left stick further up gives more lift.
- **New map: Festival Night.** The same layout as Mountain Base, after dark: a starry sky with a moon, strings of glowing lanterns, night-tinted ground, and fireworks that rise from behind the hills and burst in colour with soft distant pops. Playable offline and online (server map list updated; its flags use the Mountain Base spots).
- **Title screen:** your realistic soldier now waits on the ledge on the title screen (it was still the cartoon one).
- **Sign-in card:** on first launch, after "Tap to start", a card asks for your call sign and how to play: **Play as Guest** (progress saved on this device) or **Google / Facebook** (switch on once the Firebase project is set up; until then the buttons explain that and guests can link later). Profile has an Account row with "Link account". Automated test browsers skip the card.
- **Store redesign:** tabs are now a rail down the left (Crates · Gold · Plus ★); the Crates tab is laid out in rows: a free-daily-crate banner (the crate bobs when it's ready), the three crate cards, four "how to earn" tiles (win a battle, clear a level, level up, missions & medals) and a gun-collection progress bar.
- **More realistic soldier:** thinner, softer outlines instead of thick black ones; a 20% smaller head (closer to real proportions); camouflage patches on trousers and sleeves that differ per soldier.
- **Power Boost pickup (offline):** a red disc with a lightning bolt appears at some pickup spots in offline arenas. Grab it for 1.6× damage for 10 seconds: you glow red and a ⚡ countdown floats over your head. It comes back after 35 seconds, and bots can take it too. Not in online matches.
- **New mode: VIP escort** (Game modes). Blue vs red, each team guards a VIP with a gold star and 160 HP. A VIP kill is worth 5 points, any other kill 1, first team to 30. Bots go for the enemy VIP first.
- **New mode: Pass the Bomb** (Game modes). Six soldiers, guns down (no shooting, grenades, mines or knife). One soldier carries a bomb with a fuse (15 s, shorter each round, ticking faster in the last 3 s): touch someone to pass it. When it blows, the carrier and anyone right next to them is out, and a new bomb goes to a random survivor. Last one standing wins. Bots chase when they carry it and run when they don't.
- **Armory redesign:** a left tab rail (🔫 Guns · 🛡️ Gear · ⚙ Parts). Guns opens with a summary row (guns owned, upgrade levels, an "arsenal power" bar) over the gun cards; Gear holds body armor and the grenade pouch; Parts shows every gun's parts as tiles with a bar toward its next upgrade. A "Get parts from crates" button links to the Store.
- **Home screen:** the Today card now shows a progress bar for each of your 3 daily missions; a new Crates card says how many crates are ready (or that the free daily crate is waiting) and glows when there's something to open; three quick-launch chips (⚡ Quick battle · 🌐 Online · 💣 Pass the Bomb) sit above BATTLE.
- **Riot Shield pickup (offline):** a blue shield pickup in offline arenas. You hold a see-through shield in front of you that stops bullets coming at your front (not from behind, and not explosions) until it has absorbed 150 damage or 20 seconds pass. Bots can grab it too.
- **20 arenas (7 new):** Coastal Cliffs (sea and palms), Sky Fortress (floating islands), Harbor Docks (containers and cranes), Ember Mines (glowing crystals in red rock), Obsidian Temple (purple stone and shrines), Void Rift (dark energy) and Jungle Outpost (base in the trees). All work offline and online (server map list and Capture the Flag spots added).
- **Shadows and gun edges:** every soldier casts a soft shadow on the ground that shrinks and fades as they fly higher (off in Low graphics; the ground is looked up on the terrain grid ~10× a second to stay cheap). In realistic style, guns get a thin, soft edge instead of the bold cartoon outline.

## Season track (18 Dec)

- **Season 1 · Festival of Lights:** a free 30-tier track. Every bit of XP you earn (matches, story levels, daily missions) also fills the season bar, 300 XP per tier. Each tier has a reward: coins on odd tiers, a Supply crate on even ones, an Elite crate every 5th tier and a Legendary crate at tier 30. Claim one at a time or "Claim all". A "🎟 Tier N" chip on the home screen opens it and shows a red dot when rewards are waiting.
- There is no paid tier: like everything else, crates here are earned by playing and never sold for real money. Progress is saved (and backed up to your Claude account on claude.ai).
- **Camo that matches the outfit:** the camouflage patches now use each uniform's own camo colours (desert, forest, snow…). Two new uniforms in the Soldier shop: **Digital camo** (pixel blocks, 220 coins) and **Tiger stripe** (240 coins).
- **Season on result screens:** the XP tile after a match also shows your season tier and says when a season reward is ready.
- **Sign in with your Claude account (claude.ai page):** when you play from the claude.ai link, the sign-in card offers "✦ Continue as <your first name>". Your progress is then backed up to your Claude account (private to you) and comes back on any device where you open the link signed in. The page only keeps your account's ID, never your name; your call sign is what you type. Already chose Guest? Profile → Account → Link account.
- **NEW badges** on the eight new maps in the map picker.
- **Gloved hands:** realistic soldiers now grip their guns with proper gloved hands (palm, thumb on top, finger lines) instead of round blobs.
- **Battle screen in two rows:** under Story / Multiplayer / Weekly there's now a "Quick start" row of six modes (Quick battle, Pass the Bomb, VIP escort, Survival, Capture the flag, Gun Game), each one tap from the Battle screen. On phones the big cards are shorter so both rows fit.
- **Season card on the Weekly screen:** a third row under This week / Daily missions shows your season tier, a progress bar and how many rewards are waiting, with "Open season ▶".
- **Loading tips:** the title screen shows a rotating gameplay tip (crouch, backstab, fuel drums, hovering, Power Boost, Riot Shield, Season, ghosting) above "Made in India".

### 18 Dec (morning)
- Settings: "Other players' quick chat" toggle hides other players' chat bubbles (and their feed line); yours still shows.
- Online results: a live "Next round in N" ring, pinned top-right so it's visible on short phone screens. The server now sends the wait time (`next`) with `over`.
- Game modes: new cards with a coloured icon per mode, tags (Solo, 4 v 4, Party…), NEW / DONE badges, and room for the full description. Survival shows your best.
- Settings: split into tabs (Display, Controls, Sound, Account) on a left rail like the Store. Account shows who you're signed in as, a "Sign-in options" button and the save code.
- Claude link: online rooms can't run inside a claude.ai link (the page can't open game connections there). The lobby now says so plainly and shows jet-squad-india.onrender.com with a Copy link button. Quick match shows the same hint instead of trying to connect. Nothing changes on the website or in the app.
- **Daily challenge**: one quick battle a day against 4 bots, first to 10, with a twist and a map picked from the date. Twists: Glass cannon, Low gravity, Sniper duel, Rocket party, Vampire (a kill heals the killer to full), Shotgun brawl (SPAS-12s). A win pays 150 coins plus 25 per streak day (max +150). Wins on back-to-back days build a streak, and every 7th day gives an elite crate. Replays are free but pay once a day. Lives at the top of the "Challenges" hub (renamed from Weekly challenges), plus a "Daily" chip on the home screen. Saved in `PROG.dch`.
- Title screen: the rotating tip no longer overlaps "Made in India" (which moved to the bottom-right corner).
- Claude link: the Multiplayer screen shows the website card in place of the online buttons, and the home "⚡ Quick" chip starts an offline quick battle.
- Quick battle **Twist** row: Off, Glass cannon, Low gravity, Sniper duel, Rocket party, Vampire or Close quarters, for any offline quick battle (the daily challenge keeps its own twist).
- Fixed: the quick battle Bots / First-to choices were forgotten on reload (they weren't in the saved settings list). They're saved now, along with the twist.
- Festival Night: lighter sky on Low graphics (half the stars, square sparks).
- Offline results: while today's Daily challenge is still open, a "Today's daily challenge" card (twist, map, reward) appears under the stats. Hidden after the daily itself.
- Game modes: each card shows your wins in that mode (🏆 N wins), saved in `PROG.mw`.
- Two more twists for the Daily challenge and Quick battle: Sidearms (everyone has a Deagle) and Headshot rush (headshots do 3x).
- Home: the season chip reads "Season 1" before your first tier, then "Tier N/30".
- Polish: gun names display capitalised (Chakra, Trishul, Brahmastra) in the Armory, Loadout, crates and toasts; the Armory's active tab is highlighted; Season "Claim all" looks disabled when there's nothing to claim.
- Fixed: on the Profile screen the name, account, level and buttons were hidden behind the stats grid (the left column wrapped). They now sit under the soldier. The results XP tile says "Season 1" instead of "Season tier 0".
- Fixed: in the Character shop the "You" label, the ◀ ▶ turn buttons and "Random look" were hidden the same way as the Profile details. New occltest checks every menu for covered or sideways-pushed content.
- Gun name "brahamstra" is shown as "Brahmastra" everywhere (internal id unchanged so saves still work). Pick-up and airdrop messages use the display names too. New hudlay test: touch buttons don't overlap at 5 phone/tablet sizes.
- "What's new" card updated for 18 Dec (Daily challenge, twists, 8 new maps, Season 1, sign-in & cloud save, new screens) with a "Play the daily challenge" button. Shown once to returning players. It's now also remembered in progress (cloud), so it doesn't reappear on the Claude link where device storage is lost. Spelling sweep of all visible text: no typos found.
- Claude link: the sign-in choice (guest / Claude) is now part of the cloud backup (`ac`), so the sign-in card doesn't come back on every visit when the link forgets device storage.
- Settings → Controls: **Left-handed** toggle mirrors the touch layout (move stick on the right, aim/fire on the left, buttons flipped). The mini scoreboard and minimap move to the right so they don't sit under the buttons. Saved with your settings.
- Twists renamed to avoid clashing with medal names: Close quarters → Shotgun brawl, Headhunter → Headshot rush.
- Quick battle opponents get names from a pool of 20 each match (colours unchanged), so matches don't always show the same five. Fixed the spelling "ekalivya" → "eklavya".
- In-match timer chip shows the active twist (e.g. "First to 10 · 💥 Glass cannon") in the Daily challenge and twisted quick battles, and widens to fit it.
