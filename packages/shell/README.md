# @automataframework/shell

The game shell: the splash, the menus, pause, the end screens and the HUD around a game, drawn from its content
files. Formats may change.

Online recovery keeps held controls quiet until the player releases them. Older recovery frames without a mask resume with the original inputs.

## Skin a screen

The [Beacon Bay theme](../../examples/beacon-bay/theme.json) sets a brass frame for panels and a blue face for ordinary buttons.
Its [menu](../../examples/beacon-bay/menu.json) sets `"skin": "sunrise"` on Set sail and groups the picture inside a
`panel` item with its own `items`. A screen can also set `skin` on its outer card.

Each entry in `theme.skins` is a `NineSlice`. List its `picture` and any `states` as image assets.
Measure `edges` in source pixels from the top, right, bottom and left. Set `scale` to a positive integer
or omit it to fit the largest whole multiple of the picture. Corners keep that scale. The middle and
edges stretch by default. Choose `repeat` to centre and tile them or `round` to fit complete tiles.
A button can switch pictures on `hover`, `pressed`, `disabled` and `focus`. Keep every picture the same size.

Leave at least one source pixel between opposite edges. A main button takes its explicit `skin`, then
the theme's `primary` skin if present, otherwise the drawn primary colour. Raised contrast and colour-blind
palettes switch to drawn shapes. A missing hover or press picture keeps the usual motion for that state.

The Players shortcut on Pause uses the button skin. Lobby actions, room-code keys, join slots and player
control tiles keep their own layouts, status colours and inset focus rings. They do not use screen button skins.

Run `automata check` to catch unknown skin names, invalid edges and mismatched pictures. In development, `screens.check`
checks text against the skin underneath it. Include `pick-language` and `flashing-warning` in the screen list to check both startup prompts. Labels remain selectable by assistive technology.

## Drawing an extension

List the extension name in `automata.json` and pass its descriptor and matching UI together.
For example, the [test game](tests/fixtures/test-game/src/extension.ts) registers a compass, a
Routes tab, an atlas screen and two overlay buttons.

```ts
import { startGame } from '@automataframework/shell'
startGame(game, { extensions: [atlas], ui: [atlasUi] })
```

A `ShellExtension` maps HUD and Select types to `hudItems` and `tabs`. A HUD piece receives the
parsed item, its value and its show rule. The default position is top left. A tab receives its
file entry and the open screen. Register game screens by their opening name in `screens`.
Each overlay receives its ID and show rule during play and replay.

Set the play screen’s `select` field to a Select file ID. Bind the `select` action in the
controls file, for example to `KeyI` and `button:8`. The grid beside Pause opens the same
menu. Brackets and the shoulder buttons change tabs. Local play stops while Select is
open. Online play continues with idle input from the menu owner.

Render one direct child per row inside a tab. The shell supplies the scrolling list,
44 px rows, position dots and focus movement. Call `game.card()` to add a Back step.
The [Routes panel](tests/fixtures/test-game/src/Panel.svelte) shows the pattern.

Use core’s `notice` for a counted pickup. Matching notices add up and stay for five
seconds after the last pickup. Short screens show one at a time. A long pickup
ends in an ellipsis on narrow screens. The live region keeps the complete message.
Publish a player marker each tick so the shell can keep the [pickup and sign](#show-a-pickup-and-a-sign)
clear of the player.

Use `shellKindsWith([atlas])` from `@automataframework/shell/kinds` to validate the same files
without a page. Omit both options for a game with no extensions.

## Turning a touch device

Set `"orientations": "landscape"` or `"orientations": "portrait"` in `public/automata.json` to ask
players to turn a touch device. A framed game waits until full screen. On entering full screen the
shell tries to lock the orientation. If the browser refuses, the same turn screen works without a lock.
“My device can't turn” fits the game as held and ends the requests for this visit.

The turn screen pauses local play and replay, cancels a video export and returns focus on dismissal.
Online, the match continues and the player is away until the card closes. Tests can read
`window.__automata.device().turn`. Explicit `"both"` skips all turn prompts. Leave the field out to
keep the optional `turnSideways` suggestion for wide games.

## Feedback events

Listen with `events.on('feedback', items => …)` for a frame's requests from core. Each item carries
a `type` of `shake`, `flash`, `hit`, `rumble`, `fade`, `sign`, `death` or `screen`. The shell drops requests while hidden
and on replay seeks. Normal replay forwards visual requests and drops rumble. A rollback correction
only forwards fresh requests.

A full shake moves the canvas up to eight game pixels at the default strength. The HUD and controls
stay still. The edge flash fades over 0.3 seconds and can start at most three times a second. Death
tints the picture for the game ticks in its event. Put the `shakeStrength` slider (0–200%) and
`hitFlash` switch in Accessibility → Playing. Less motion halves both effects at Less and turns them
off at None. The switch also controls the death tint.

Phone vibration uses the separate `buzz(simulation, ms)` queue. The phone plays the longest request in each
visible frame. Controller rumble uses the active gamepad's dual rumble motor. Both follow Buzz and
the page's vibration permission. To show strength only when the active controller has a motor,
place these rows together in Settings.

```json
[
  { "type": "switch", "id": "buzz", "label": "buzz", "padLabel": "rumble", "setting": "buzz", "when": "can-buzz" },
  { "type": "slider", "id": "rumble-strength", "label": "rumbleStrength", "setting": "rumbleStrength", "when": "has-pad" }
]
```

A `flash` can carry `from2D`, the direction toward the attacker. A `hit` carries the target's
`position2D` and can mark a defeat. The page file accepts `loadingArt` with a default `picture`,
a `levels` table of picture ids and an optional `level` state path. The lookup tries the saved
level first, then the episode, then the default. Use dedicated image assets for loading art.
The stage skips those assets so a missing picture never holds up play. Loading words and a ready
picture appear after 300 ms.

Hit flash also controls the directional arc and hit marks. The arc stays solid for at least 0.6 seconds
even at None. A defeat draws a burst. Add a switch with `setting` and `label` set to `soundMarks`
under Accessibility to show marked sounds around the player. It starts off and Help hearing enables it.
The shell reads each new name and side aloud when narration is on. A diamond with a toothed wing
and an exclamation mark means danger. A plus count groups nearby sounds.

## Finding room to draw

Call `uncoveredView2D(renderer)` from `@automataframework/2d` in `onPrepare`. The shell looks
inside the safe box where it meets the displayed canvas. The top band reaches the lowest bottom edge
of Pause and the top chips. In a replay it includes the cross and save buttons. Other standing chips
and visible controls count at their own boxes. A floating stick counts at home.

The test API exposes the same game pixels as `view().uncovered`. Its `searches` count changes only
when a measured box changes. Opening a menu keeps the last HUD measurement. Switching directly
between play states replaces the HUD. Entering play or replay without a HUD clears its measurement
before the next draw.

A temporary bar can overlap for two seconds after its last change or as long as its value stays at or
below 25%. The shell skips measurement only when newly visible bars shift their slots and nothing
else resizes. It measures again when the HUD mounts, when the HUD, a slot or a standing chip changes
size, and when a bar disappears.

On touch, a game with a `use` action reserves the same row whether or not a thing is in reach.
The first action sits nearest the thumb. Tap **…** for the next pair, or the next single action
on short screens. If the row cannot fit, it covers the corner controls and reserves no extra space.
Keys and gamepads keep their own row with **Next**.

## Goals and the minimap

Top-left values, counts and bars share one row in file order. The goal sits below it, or beside it in a game box
up to 240 pixels tall. Top-right chips sit below the system buttons. Other slots keep their positions.

With the goals and maps extensions and their UI entries enabled, try this HUD in a game with a score.

```json
[
  { "type": "text", "where": "top-left", "label": "score", "shows": "game.score", "icon": "star" },
  { "type": "goal", "where": "top", "goals": "quest" },
  { "type": "minimap", "where": "top-left", "map": "town" }
]
```

The goal and minimap have fixed places regardless of `where`. A game box at least 700 pixels wide and 421 pixels
tall shows a 168 by 108 minimap beside the system buttons. Smaller boxes put **Map** inside the button group.

The first open required goal appears for four seconds after a goal change, resume or peek.
The minimap appears during movement and for three seconds after movement, discovery, a goal change or a peek.
Use `"show": { "when": ["always"] }` to keep either visible. Add a Select tab with
`{ "type": "map", "id": "map", "map": "town" }` so pressing the minimap opens it.
Emit player and goal markers each tick in world coordinates. The shell projects goal flags onto the play area
and points toward goals beyond its edges.

## Temporary HUD bars

A bar reads a share from 0 to 1, or divides its value by `of`, a number or another state path.
For a health bar, give the game a `health` message and add this item to its HUD.

```json
{
  "type": "bar",
  "label": "health",
  "where": "top-left",
  "shows": "game.life.health.now",
  "of": "game.life.health.most",
  "temporary": true
}
```

The first change reveals the bar. It stays for two seconds after the last change, or as long as
health is at or below 25%, even after a pause. A new round starts with the bar hidden. The heart
becomes a warning triangle at 50% and a filled triangle at 25%. The shell announces the percentage
on appearance and on entering danger.

A theme can set `good`, `warn` and `bad` under `colours` for the Normal palette. Each other palette
uses its own defaults unless the theme sets its signals under `palettes`. Most contrast always uses
bright signals on black. The flash and death tint use `bad`.

## Level changes, signs and resuming play

A level change fades the picture to black under the HUD. Less motion shortens the visible ramps.
None cuts straight to the new level. The fade and a sign both follow game ticks, so they stop on pause.
Use `signpost(simulation, 'bridge', state.tick)` in an update and put `bridge` in the game's messages. The shell
announces the sign and shows it for 180 ticks. The line below the words shrinks as those ticks pass.
The caption sits above the controls on narrow screens and between the stick and buttons on wider screens.
Tap anywhere on the strip or press Enter while it has focus to dismiss it.

Set `"resumeCount": true` on a flow state with `play` or a HUD to count down after Resume or Back from pause.
The game waits three seconds, or 1.2 seconds at Less motion. Pause interrupts the count. None,
replays and online matches take no extra time. The count adds no ticks to a recording.

## Lose and credits

A text row can fill a translated gap from the game's state. For a game with a life counter, put this
above the Retry button on Lose.

```json
{ "type": "text", "words": "deaths", "shows": { "count": "game.life.deaths" } }
```

Use `{ "type": "list", "from": "credits", "scrolls": true }` on a credits screen and give its flow
state a destination such as `"on": { "done": "menu", "back": "menu" }`. The list moves at 40 pixels
per second times the text scale. Hold Use, Enter, the main gamepad button or a finger to go four
times as fast. Back stays available. Less and None keep the list still until the player leaves.

## Retry after a loss

Retry loads the Autosave written in this playthrough. Until the first Autosave, it uses the slot
the player loaded. Starting a new game clears that choice, so an older run's Autosave stays out
of the new game. If there is no readable retry point, Retry starts over. Online matches have no saves.

The shell checks `Game.canAutosave` both before writing Autosave and when reading a retry point.
By default it accepts any state without an outcome. To reject zero health and level changes,
import `canAutosave` from `@automataframework/extensions/levels` and add it to your game.
The example below uses `keepDeaths` from `@automataframework/extensions/life`.

Use the optional `Game.retry` hook to carry progress from the lost run. The shell starts a new
round after the hook and writes the updated Autosave. The lost state has its own store and world
during the hook. Copy the values you need before the hook returns.

```ts
import type { Game } from '@automataframework/core'
import { keepDeaths, type Life } from '@automataframework/extensions/life'

const retry: Game<{ life: Life }>['retry'] = (restored, lost) => {
  keepDeaths(restored.game.life, lost.game.life)
  return restored
}
```

## Local multiplayer

Set `players` in the flow to `{ "least": 2, "most": 4 }` for two to four players. Point New game at a
state with `"screen": "join"` and `"on": { "start": "play", "back": "menu" }`. The shell draws the places.
Leave out `players` for a one-player game.

Press the first button key of a key set, press A on a gamepad or tap a place to join. Press again to
get ready. Hold to leave. One place takes touch and the first key set shares the mouse. Open Players
from pause to change seats. Continue offers saved places first. In Controls, keys stay with their
key set and gamepad buttons stay with their player number. The Move row shows the assigned stick.
With `"controlsBanner": true`, the strip shows the active player and device. On a narrow phone, use the
arrows to read the remaining hints. Set `"controlsBanner": "paged"` to use those arrows for whole
keyboard and gamepad hints in single-player games too.

Without local seats, the touch slide shows one row in a 34 px strip. Swipe sideways to see the
gamepad or keyboard controls. These slides and all local multiplayer slides use 96 px below
720 px wide and 64 px from there. Set `"topBar": {}` alongside `"controlsBanner": true` in the page
file to show the game name and actions below the screen’s top inset.

For example, with a stick labelled Move and a button labelled Jump, the touch strip pairs the
stick symbol with Move and the button face with Jump.

For a horizontal stick, set `"axis": "horizontal", "keys": ["KeyA", "KeyD"]` on the Move action.
Controls and the keyboard strip show “Left A, right D”. A vertical stick takes up then down.
The touch legend shows the two directions. Dragging past the ring along that axis gives full
movement even when your thumb drifts sideways. Swapping a button onto a stick key updates
both labels. Reset either action to restore the pair.
It uses the game's translated labels and leaves out buttons with `"touch": false`. If a label still
won't fit its ring at the smaller size, the ring shows the first letter and the strip keeps the full name.

## Online rooms

With at least two places, the shell turns the menu's New game button into Single player and Multiplayer.
Single player starts with the first place alone. Multiplayer opens the local join screen directly unless
the manifest lists a file of kind `online`. To write your own buttons, use the events `single-player` and
`multiplayer`. The conditions `can-multiplayer` and `has-online` follow the flow and the manifest.

For a server game, install the shell's optional peer `@colyseus/sdk` and list `config/online.json` in
`public/automata.json`. For local testing, the file can read as follows.

```json
{ "format": 1, "id": "online", "kind": "online", "server": "http://127.0.0.1:2567" }
```

Use the address of a running room server. For a demo in two tabs, install `@automataframework/rooms`
and replace the server field with `"sameBrowser": true`. Start `hostSameBrowser` once on the same origin.
Rebuild after changing transports. The Vite plugin includes only the selected adapter.

Choose Make a room and share the four characters. On the other device, choose Join a room and type
or paste the code. Each browser controls one place. The countdown starts when enough people have
joined and everyone is ready. The Game menu keeps the match running while you change settings.
Leave room releases your place immediately. If your connection drops, the room holds it for a minute.
If the games disagree, the console and the `?debug` panel show the tick and both hashes while the
browsers get back in sync.

## Menus in a short game box

Try the test game in a 360 by 260 px box. The menu keeps its buttons at least 44 px tall. Open Settings and
scroll down to Accessibility. When a short list overflows, a thin bar at its right edge shows how much of the
list is in view. It stays visible on touch screens and leaves the full row width for labels and controls.

## Languages

The shell has its own words (the menus, the questions, the controls) in six languages: English (`en`), Spanish
(`es`), Portuguese (`pt`), Japanese (`ja`), Chinese in simplified letters (`zh`) and Korean (`ko`), in
`messages/<language>.json`. A game that lists one of them in `public/automata.json` gets the menus in it with nothing
to write; a game's own word of the same name wins. A language the shell does not have shows the shell's English.

The Portuguese, Japanese, Chinese and Korean words were written by a machine and have not yet been checked by a
native speaker. A wrong word is a small fix to its file.

English and Spanish come with every game. The other four are each fetched the first time a player picks that
language, or when the game starts in it.

For a language written from right to left, add `"direction": { "ar": "rtl" }` to `public/automata.json`. While that
language is on, the page has `dir="rtl"`. The shell's screens are not yet laid out for it.

## Letters: Noto Sans

Every screen is drawn in one font family, Noto Sans, kept in `fonts/` under the SIL Open Font License 1.1
(`fonts/OFL.txt`). The Latin letters come with every game; Japanese, Chinese and Korean are each cut to that
language's everyday letters, in two weights (400 and 700), and fetched only when that language is picked. A letter
outside a cut shows in the device's own letters.

| File | Letters | Bytes |
|---|---|---|
| `noto-sans-latin.woff2` | Latin, loaded at start-up | 35,820 |
| `noto-sans-latin-ext.woff2` | more Latin letters, fetched only when one shows | 167,960 |
| `noto-sans-ja-400.woff2`, `-700` | JIS X 0208 level 1 (2,965 kanji), kana and signs | 561,148 + 572,672 = 1,133,820 |
| `noto-sans-zh-400.woff2`, `-700` | GB 2312 level 1 (3,755 letters) and signs | 638,136 + 653,916 = 1,292,052 |
| `noto-sans-ko-400.woff2`, `-700` | KS X 1001 (2,350 Hangul) and signs | 192,156 + 196,328 = 388,484 |

`fonts/letters-<language>.txt` lists the letters each cut holds, and `fonts/fonts.json` each file's family, weight,
bytes and SHA-256. They are made by `scripts/make-fonts.mjs`, run by hand with Node 24, which fetches its tool and its
sources by exact version into a folder outside the repo (`subset-font` 2.10.0, `@fontsource-variable/noto-sans`
5.3.1, `@expo-google-fonts/noto-sans-jp`, `-sc` and `-kr` 0.4.4) and adds every letter of the shell's own packs to
each cut. Run it again after a change to `messages/ja.json`, `zh.json` or `ko.json`: `tests/fonts.test.ts` fails when a
pack uses a letter its cut lacks, or when a file differs from `fonts.json`.

## Drop-downs: folding a long screen

A screen file can fold its rows under headings that open and close: a row `{ "type": "section", "id", "label",
"items": [...] }`, with an optional `"padLabel"` (the heading's word once a pad is in use) and an optional `"when"`
(`has-buttons` shows it only with keys or a pad). Its `items` are any rows but another drop-down. One is open at a
time, all are closed on a first visit, and the one last opened is open again on coming back. A drop-down none of
whose rows show is not shown.

Fold a screen that has more than about eight rows, or that grows with the game (one row for each action, for
example). Accessibility and Controls fold; Settings, Sound, Language, Colours, the saves and the menus do not.

## Saving a replay

Choose **Whole screen** to include the HUD, signs, captions and effects above the replay bar.
**Game only** saves the canvas alone. The shell remembers the choice on this device.
Tap either half, use Tab and Enter, or press Start on a gamepad to switch. The camera saves
the current moment as a PNG. The film camera saves the round as an MP4 where encoding is
available. On a gamepad use Y for a picture and X for a video.

Both files leave out replay controls and save confirmations. Only pictures include momentary
overlays such as pop-ups. Video advances one tick per frame with the recorded sound mix.
Hiding the page suspends export. Stop, Escape, B or resizing the game cancels it.

## Required full screen

Set `"fullscreen": "required"` in `public/automata.json` and add the [Home Screen files](../tools/README.md#home-screen).
One tap, click, Enter or Space starts the game in full screen, including when the page sets `pressToStart`.
For an embedded game, give the frame `allow="fullscreen"`. A refused or unavailable request lets play continue.
During development the shell skips the gate and writes a console note.

Leaving full screen pauses local play or a running replay until the player returns. It cancels a video in progress.
An online round continues with the player marked away. On iPhone Safari the shell offers a one-time Home Screen
tip before the first game if no save exists. The installed game starts fresh because it has its own storage.

## Translated HUD text

Keep the message name in game state. For example, set `game.goal` to `bringBread` and
write `"bringBread": "Bring {count} loaves"` in the English messages.

```json
{
  "type": "text",
  "label": "goal",
  "where": "top-left",
  "shows": "game.goal",
  "as": "words",
  "gaps": { "count": "game.loaves" },
  "choices": ["bringBread", "goHome"],
  "icon": "flag"
}
```

The chip formats numbers in the player's language and inserts other values as text.
An empty goal leaves room for other chips. An unknown name appears as written.
An optional `choices` list lets the checker verify translations and warns once per unexpected name during play.

Any text chip can use `heart`, `star`, `circle` or `flag` in place of its visible label.
Screen readers still hear the label and value. With `"icon": "flag"`, start with a verb, as in *Buy bread*.
Keep instructions short enough for two lines at Bigger text 2. Top-left instructions sit below the stats,
or beside them in a game box up to 240 pixels tall. The top bar follows the same language
choice and uses the name in `automata.json` when the game has no `gameName` message.

## Presentation flags

Settings shows a switch for each flag in the game's modules. Supply translated
keys for the label and optional help. The player's choice persists across
reloads and stays out of saved game state. Try `?extension-score` in the test
game. A HUD text item with `"shows": "game.score:run.points"` follows the
extension's store when it sends a notice.

## Dynamic HUD

A score can appear for three seconds after it changes or the player picks something up.
List `"hudNames": ["pickup"]` in the page file and call `hudEvent(simulation, 'pickup')` from the game.

```json
{
  "type": "text",
  "label": "score",
  "shows": "game.score",
  "where": "top-left",
  "show": { "on": ["change", "pickup"], "for": 3 }
}
```

A `when` list keeps the item visible while any condition holds. The last matching tick or
event restarts the window. Set `for` to 0.5–30 seconds of game time. Standing bars default
to three seconds after a change, hit or heal, and stay visible during combat or at 25% or
less. Counters stay visible by default. Use `"show": { "when": ["always"] }` to keep a
bar visible. Temporary bars keep their own timing and cannot take `show`.

Bind a button named `peek` to reveal timed items. Resuming from Pause or Select reveals
them too. Invisible items keep their layout and accessible values. To offer the device's
HUD mode choice, add this row to a Settings screen.

```json
{ "type": "steps", "id": "hud-mode", "label": "hudMode", "setting": "hudMode", "levels": ["hudModeDynamic", "hudModeAlways"] }
```

A replay picture captures the HUD as it appears. A video starts with timed items hidden
until their next event. Conditions already held, such as combat, show from the first frame.
Saving a video preserves the replay’s HUD timers. Always on keeps standing items visible
in saved files. Game only leaves the HUD out.

## New Game+

For games with `Game.plus`, a win in the final episode or a game without episodes writes a finished
Autosave. Continue returns to that win. The session allows `new-game-plus` when the newest readable
save is finished. It starts at the first open episode and saves the new cycle before the first tick.

A flow state with `"screen": "new-game-plus"` needs a `"new-game-plus"` event in its `on` map
pointing to play. The screen format also accepts `"when": "can-plus"` on a button.

## Quick items

The [items example](tests/lib/pack.ts) runs at `/items/` in the playable preview.
Press I for Inventory and Equipment. Hold Q or the left shoulder button, aim with the mouse
or stick and release to use an item. On touch, tap Quick items and drag to a slice.
Release in the middle to cancel. The button shows the first matching item during play.
Its count fades after three seconds unless the HUD is set to Always on.
The button and wheel stay hidden during replay. Add `?touch` to keep touch controls visible on a computer.

Local play slows to a quarter speed while choosing. Set `wheel.play` to `hold` to pause
or set `wheel.speed` to a percentage for slow play. Online play keeps running.

## Dialogue and subtitles

Keep open dialogue in `state.game.talks.open`, indexed by player. For another location set
`"talks": "game.story.talks"` in the page file. Each entry carries the speaker and line message names,
plus optional choices with `words` and `open`. The shell sends `talk.next` or `talk.choose` with a
zero-based `index` to the game. Implement `Game.holds` for players whose controls should stop.
Pause and Resume preserve the current line.

For speech outside a conversation, emit `line` feedback with `speaker`, `words`, `at` and `ticks`.
An empty speaker omits the prefix. Spoken subtitles default on. Cue captions follow `captions`
and last 240 drawn ticks. Both use `subtitleSize` and `subtitleBackground` (0, 1 or 2, default 1).
Use a list row with `"from": "subtitles"` to preview them. The `narrateGame` switch controls
game speech and initially follows the saved menu narration preference.

### Journal and tips

Register [the Journal and tip UI entries](../extensions/README.md#let-players-look-back) with the game.
Set the page's `ruleMemory` and `talks` paths if your state keeps them outside `game.rules` and
`game.talks`. Use Left and Right to focus an inner tab and confirm to read it. The shoulder
buttons or `[` and `]` change Select tabs. Back closes a found item's card first.

An overlay with `persistent: true` stays mounted across menus. Use its `visible` prop to draw
only during unobstructed play. This lets the tip prompt keep its queue while the player reads.

The [market example](tests/lib/market.ts) runs at `/market/` in the playable preview.
Press I to unlock Strong arm and check Stats for the achievement. Press E to buy ore
from the smith and F to make an axe at the forge. Close each screen with Escape or ×.
The touch buttons open the same screens.

### Difficulty, Controls and New Game+

Try the [single-star example](tests/lib/difficulty.ts) at `/levels/` in the playable preview.
Choose Settings → Accessibility before starting or while paused. Catch the star and choose Credits.
After the credits, New Game+ starts the next cycle. Pause and choose Load to see the cycle on the Autosave.

Add [difficultyUi](../extensions/README.md#difficulty-in-settings) and a list with `"from": "difficulty"`.
A local game records the remembered level at the start. Loading keeps the save's level.
In online play the levels remain readable and the match uses the default.

Give a button action `"canTap": true` to show its Tap instead of hold switch in Controls.
In couch play, open a player's heading to change their switches or swap their colour with the next colour in the palette.
A separate list with `"from": "tap"` switches every eligible action for every player.

For a game with `Game.plus`, send both credits events (`done` and `back`) to a state like this one.

```json
{ "screen": "new-game-plus", "on": { "new-game-plus": "play", "main-menu": "menu" } }
```

On the menu, route `new-game-plus` to play and add the following button. It appears when the newest save is finished.

```json
{ "type": "button", "id": "plus", "label": "newGamePlus", "does": "new-game-plus", "when": "can-plus" }
```

## Loading between ticks

Pass `prepareLoad` to `startGame` for games that call `requestLoad`. It takes the destination id and
returns a promise for an object with `activate()` and `release()`. Prepare privately and change what
the player sees in `activate()`. A corrected prediction can release a download without activating it.
No input enters the recording while the host waits.

Online games use [room protocol 3](../rooms/README.md#wait-for-a-load). If a connected server
ignores a room request for five seconds, the shell explains that one game needs an update.
After a reload, enter the same code in the same tab to reclaim a place while the relay still holds it.
The shell keeps the private token in session storage when available and clears it on leaving the room.

### Preview two clients

In development, open a local match from `@automataframework/shell/live`. Supply the game that the two
clients will run. Omitting it opens an empty match for testing the connection.

```ts
import { previewRoom } from '@automataframework/shell/live'

const room = await previewRoom({ players: 2, delayTicks: 6, lossShare: 0.15, seed: 21, game })
try {
  for (const inputs of frames) room.step(inputs)
  room.flush()
  const ends = room.clients.map((client) => client.play()?.end)
} finally {
  room.close()
}
```

The local relay uses the same room protocol as two tabs. Each input packet waits up to `delayTicks`.
A lost packet retries on the next tick, keeping delivery ordered. `flush()` waits for queued inputs and
corrections in simulated time. Use `room.dropped` to count the lost attempts.

## Show a pickup and a sign

When the player collects the star at the bridge, show the pickup above the playfield and
give directions below it. Add `starCaught` and `bridge` to the game's messages.

```ts
import { notice, signpost, type Simulation } from '@automataframework/core'

export function collectBridgeStar(simulation: Simulation) {
  notice(simulation, 'starCaught', { icon: 'star' })
  signpost(simulation, 'bridge', simulation.state.tick, 180)
}
```
