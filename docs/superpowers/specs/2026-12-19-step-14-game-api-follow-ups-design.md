# Roadmap step 14-api: what the step 14 examples had to work around (row 14-api)

**Status, 2026-12-19.** Drafted. The owner approved the four features on 2026-12-19, after the five step 14
examples (AutomataFrameworkExamples #123) each needed a workaround. The eight design questions in
[Product decisions](#product-decisions) are answered here with the recommended answer. Each is marked
**Assumed** until the owner keeps or overrules it. Nothing is built. The units that change what a player sees
wait for a mockup and the owner's approval.

Sources: `docs/superpowers/roadmap-details.md` rows 14, 14-goal, 14-talk and 14-access; `docs/queue.md` item 4;
`docs/owner-rules.md` lines of 2026-12-02 02:58 UTC (patterns of three kinds), 2026-12-08 13:10 UTC (a mockup
before new UI), 2026-12-08 13:12 UTC (no caption unless it is needed), 2026-12-09 05:04 UTC (six languages),
2026-12-09 14:23 UTC (over budget: split, never raise), 2026-12-09 16:22 UTC (saved videos), 2026-12-16 02:35 UTC
(every HUD piece shows only when it matters) and 2026-12-16 02:45 UTC (touch first); `AGENTS.md`; `REVIEW.md`.
Code read at `main` 875b8031: `packages/2d/src/features/{renderer,stage,text}/`,
`packages/core/src/features/input/`, `packages/shell/src/features/{hud,hud-bar,hud-count,formats,fit,safe-box,
touch-places,touch-arcs,touch-aside,touch-controls,hint-place,film,make-host,banner-hints,controls-banner,
controls-screen,remap,top-bar,words,signpost,api}/`, `packages/shell/messages/` and
`scripts/check-line-budgets.ts`. Examples read at #123: `examples/core/find-the-way/layout.ts`,
`examples/core/shared/caption.ts`, `examples/core/shared/caption.css` and the five examples' `messages/`.

**Goal:** a game asks where the screen is clear and draws there. A HUD chip shows the game's own words in the
player's language. A stick that only goes left and right says so everywhere. A saved picture or video shows the
words the player read. The five examples then delete every workaround.

**Architecture, in one paragraph.** Nothing here enters the state. All four features are the shell's: where its
own parts sit, which language its chips speak, how it names a stick and what it copies into a file. Two players
on different screens, in different languages, replay one recording to one hash. The clear rectangle reaches a
game the way `view2D()` does, through the stage, for `draw` alone. The HUD translates a message name it reads
from the state, so the state holds a name and never a sentence. The stick's axis is applied where the inputs
are read, before they are recorded. The film paints the shell's readable parts from the page onto the frame it
already copies.

**Tech stack:** no new dependency.

## Product decisions

Each line is the recommended answer to a design question. **Assumed** means the owner has not yet answered.

1. **The clear part of the screen is one rectangle, in the game's own pixels. Assumed.** `clearView2D()` sits
   beside `view2D()` in `@automataframework/2d` and gives the biggest clear rectangle. The other choices were a
   list of every covered box, or four insets. A list makes every game write its own packing rule, which is the
   workaround this replaces. Insets cannot say "between the stick and the buttons", which Find the way needs on a
   short phone.
2. **A game reads it each frame in `draw`. There is no event. Assumed.** This is how `view2D()` and every draw
   call already work. The other choice was a store or a callback. The shell keeps the rectangle true as the box,
   the safe box, the input in use, the control sizes, a moved control, the HUD's chips and the language change.
3. **A HUD text value is a message name with `"as": "words"`. Assumed.** The other choices were translated text
   in the state, which changes a save with the language, or a new chip type for each use. Gaps in the message
   are filled from paths into the state. A text chip may also show one of the shell's own pictures before its
   word, and the set gains a flag.
4. **No words anchored to a thing in the world in this step. Assumed.** The baker's line becomes a chip in a HUD
   slot. A line over a speaker's head is step 14b's (`talk.say`, the `line` feedback and the subtitles of row
   14-access (d)), which has its own mockup. Building a second way here would leave two.
5. **A stick names one axis in the controls file: `"axis": "horizontal"` or `"vertical"`. Assumed.** The other
   choices were a flag on the game's code, or hiding words by overriding a message, as the examples do today.
   The axis changes the inputs read, the Controls screen, the keys strip, the touch legend and the on-screen
   stick. An axis stick lists two keys.
6. **A saved picture or video shows what the player reads, and never what the player presses. Assumed.** In:
   the game's picture, the HUD's chips, bars and counts, and a signpost's words. Never: the on-screen controls,
   the action buttons and markers, Pause or the cross, the replay bar, the save buttons, menus, questions,
   notices, sound captions, the frame counter and the debug window. Effects (the level fade, shake, the red
   edge, the death moment) are not added in this step. The other choices were the HUD's words alone, or the
   whole screen as seen.
7. **A saved file uses the language, text size, contrast and palette chosen when it is saved. Assumed.** A
   recording holds no settings, so there is nothing else to use. The other choice was to record them, which
   would put a player's settings in a file that is shared.
8. **No switch for a clean video. Assumed.** One rule for every game is simpler, and the owner can ask for a
   switch later. A game that wants no HUD in its videos lists no HUD.

Folded in, since it is the same words: the top bar shows the game's name in the player's language. Left out,
with a row to come: words drawn on the canvas (see [Boundaries](#boundaries)).

## Patterns

| Pattern | Kind | Where |
|---|---|---|
| Ports and adapters | architecture | the stage is the one door between the shell's boxes and a game's pixels: `fit` for the view, `clear` for the clear rectangle |
| Strategy | design | the two candidates for the clear rectangle ("above the controls", "between them"), the larger one winning |
| Observer | design | the shell hears its own boxes change (`ResizeObserver`, the touch stores, the safe box) and hands the stage a new rectangle |
| Type Object | game | a text chip's `as`, `gaps`, `choices` and `icon` in the `hud` file; a stick's `axis` in the `controls` file |
| Dirty Flag | game | the clear rectangle is worked out again only when a box it reads has changed, never each frame |
| Visitor | design | the film's painter walks the marked parts of the page and paints each box, shape and line of words |
| Layered | architecture | `clear-view` under `fit`, `hud-words` under `hud`, `film-layer` under `film`; core's `input` owns the axis |
| Data-driven content kinds | architecture | every addition is a field of a file a game already has, and `automata check` reads each |

## Design

Names are fixed here. How each new thing looks is fixed by the mockups below.

### 1. The clear part of the screen

```ts
/**
 * The biggest part of `view2D()` that nothing of the shell's stands on: no HUD chip, no Pause button and no
 * on-screen control. In the game's own pixels, whole numbers, always inside `view2D()`. For drawing only: a
 * game's update never reads it, so a replay plays the same on every screen.
 */
export const clearView2D = (): View
```

It is exported from `@automataframework/2d`. `View` is the type `view2D()` already gives. Without a shell (the
bare loop of `features/run/`), and before the first layout, it equals `view2D()`. It throws in Node as every
draw call does, which keeps it out of `update`: each example's Node replay test would fail.

**What stands on the screen.** Only parts that stay where they are, so the rectangle never jumps while a player
walks.

- Every HUD chip, Pause, and in a replay the cross, each as drawn.
- Every on-screen control that shows, at its resting place and its drawn size: the size level, a control the
  player moved or resized in the touch editor, and the smaller layout `shown` falls back to. A floating stick
  counts at its home. A control a signpost has pushed up counts at its home.
- The row the action buttons take at their resting place (`barPlace` in `hint-place`), whenever the controls
  file has a `use` action, whether or not a thing is in reach.

Nothing counts for a control that does not show: a laptop with a touch screen and no on-screen controls loses
no room. A menu, a question, a notice and a signpost never count: they come and go.

**The rule.** `clearBox` is a pure function in the new shell part `clear-view`. It works in the safe box's
pixels and keeps 8 px (`gridPx`) from every box.

1. The top is the lowest bottom edge of the boxes whose middle is in the top half, plus 8 px. The floor is the
   highest top edge of the HUD chips whose middle is in the bottom half, less 8 px, or the safe box's bottom.
2. Candidate **above**: the safe box's full width, from the top down to the highest control's top less 8 px, or
   to the floor when that is higher.
3. Candidate **between**: from the top to the floor, from the right edge of the controls placed from the left
   plus 8 px to the left edge of the controls placed from the right less 8 px.
4. A candidate under 1 game pixel either way is dropped. The larger area wins, and of equals **above** wins.
   With both dropped the answer is the safe box.
5. The stage turns the winner into the game's pixels with its own scale and origin, rounds each edge inward to
   a whole pixel and clips it to the view.

With no control showing the two candidates are equal, so the answer is everything under the HUD's top row.

**How it reaches a game.** `openStage2D` gains `clear(box?: Rectangle)`, a box in the game box's pixels as
`fit`'s `keep` is. The stage keeps it, converts it again after every `fit`, and tells the renderer, which holds
it beside `view`. `fitStage` in the shell's `fit` part already holds the box, the safe box, the stage and the
touch controls' `drawn` and `shown` stores. It calls `clear-view` on the same changes, and on a
`ResizeObserver` over the HUD's chips, as `spaceSlots` and `hint-place` already measure them. The test API's
`view()` gains `clear`, in the game's pixels, for the journeys.

### 2. A HUD chip in the player's language

In `formats.ts`. Every addition is optional, so every game's files stay valid.

```json
{ "type": "text", "label": "goal", "shows": "game.goal", "as": "words", "icon": "flag", "where": "top-left" }
```

```json
{
  "type": "text",
  "label": "errand",
  "shows": "game.errand",
  "as": "words",
  "gaps": { "count": "game.loaves" },
  "choices": ["bringLoaves", "goHome"],
  "where": "top"
}
```

- `as` gains `"words"` beside `"time"` and `"number"`. The value at `shows` is the name of a message. The chip
  shows that message in the language on, after its label: "Goal: Help the baker". A language change shows the
  new words on the next frame and changes no tick.
- `gaps`, only with `"as": "words"`: a record from a gap in the message to a path into the state, as a
  `screen` text row's `shows` is. A number goes in as a number, so a message's own plural forms work. Anything
  else goes in as text.
- `choices`, only with `"as": "words"`: every message name the value may be. `automata check` then looks each
  up in every language the game lists and names a missing one with its file, line and fix. While a game is
  being made, a value outside the list is named once in the console.
- `icon`, on any `text` item: one of the shell's pictures drawn before the label, never read aloud. The
  pictures of a `count` (`heart`, `star`, `circle`) gain `flag`.

**Behaviour**, in the new part `hud-words`.

- An empty value draws no chip, by the 2026-12-16 02:35 UTC rule. A value that names no message shows as it is,
  as every word does.
- The chip is the shell's own: its corner, its colours at each contrast level and palette, and the text size
  and letters the player chose. Its words wrap onto at most two lines with whole words, inside the room its
  slot has beside Pause, and `spaceSlots` places it as it places every chip.
- A screen reader hears the label and the translated words as the chip's name. When the words change it hears
  them once, from a `role="status"` line of its own as a signpost's words are, and never while a video is
  being saved.
- A `words` chip in a save's small line (`details`) is not part of this step.

**The top bar.** Its title shows `gameName` in the language on and follows a change of language, as its buttons
already do. A game with no `gameName` message keeps the name in `automata.json`, as today.

### 3. A stick with one axis

In core's `controls` kind:

```json
{
  "id": "move",
  "label": "move",
  "kind": "stick",
  "axis": "horizontal",
  "keys": ["KeyA", "KeyD"],
  "pad": ["stick:left", "dpad"]
}
```

- `axis` is `"horizontal"` or `"vertical"`, only on a stick. Left out, the stick goes both ways, as today.
- An axis stick lists two keys or none: left then right, or up then down. Four keys with an `axis` is a mistake
  `automata check` names with its fix. A player's kept bindings with four keys for a stick that now has an axis
  are read as that axis's two.
- One helper in core, `stickDirections(action)`, answers `['left', 'right', 'up', 'down']`,
  `['left', 'right']` or `['up', 'down']`. Every reader of a stick's keys asks it: the reader, the default
  bindings, the remap rules and the shell's rows.
- The reader sets the other half of the push to 0 for every source: touch, a gamepad's stick and d-pad, a
  scroll and keys. It is 0 before it is recorded, so a game never tests it and a replay needs no rule.

In the shell:

- **Controls screen and keys strip.** The row reads "Left A, right D" or "Up W, down S" (`stickKeysHorizontal`,
  `stickKeysVertical`). On the two arrow keys it reads "Left and right arrows" or "Up and down arrows"
  (`arrowsHorizontal`, `arrowsVertical`). A game's own `stickKeys` message still wins for a stick with no axis,
  so nothing breaks before an example moves.
- **Touch legend.** The stick's face on the strip is a two-headed arrow along the axis in place of the ring.
- **On-screen stick.** Its place, size and ring are unchanged, so every drawn layout and the touch editor stay
  as they are. Its knob moves along the axis only. The push is how far the thumb is along the axis, whatever its
  height, so a thumb that drifts up still walks. The ring shows two arrowheads on the axis. A floating stick
  does the same.
- **Gamepad.** The stick's picture is unchanged.

Four new shell message keys in `en`, `es`, `ja`, `ko`, `pt` and `zh`. The English is fixed here.

| Key | English |
|---|---|
| `stickKeysHorizontal` | Left {left}, right {right} |
| `stickKeysVertical` | Up {up}, down {down} |
| `arrowsHorizontal` | Left and right arrows |
| `arrowsVertical` | Up and down arrows |

### 4. What a saved picture or video shows

Decision 6 lists what is in and what never is. The rule a later part follows: **a part a player reads marks
itself with `data-film`; a part a player presses, or one that is about the shell, never does.** In this step the
HUD's chips, bars and counts and the signpost's card carry the mark. Step 14a's goal chip and step 14b's
subtitles add theirs in their own units.

The new part `film-layer` has one function, `paintLayer(pen, box, canvas)`. For each marked part, in the page's
order, it paints onto the film's plain canvas, at the place and size the part has over the game's canvas:

- its box in its own background colour, with its corner shape (the path `shape` already draws) and its outline;
- each inline picture's path, with its fill and stroke;
- each line of its words, in its own font, colour and size, where the page wrapped it;
- at its own opacity.

Nothing else is painted: no shadow, no filter and no image. Layout has one owner, the page. A chip is in the
file where it was on the screen, at the same size against the picture, in the same language.

**One frame, one tick.** `film.ts` steps the round, then calls Svelte's `flushSync()` so the HUD holds that
tick's values, then draws the stage, copies it and paints the layer, all in one task. While a video is being
saved the shell's root has the class `filming`, which turns every transition and animation off for marked
parts, so each is painted as it ends up. The fonts are loaded before the first frame (`document.fonts.ready`).
A picture is the same call, once.

A marked part outside the canvas's box is clipped to it. The video's size, frame rate and sound are unchanged.
A save's small picture on the saves list is unchanged.

### Deterministic replay rules

1. None of the four features writes to the state, reads a clock in a step or reads a setting in a step.
2. `clearView2D()` is read in `draw` only. The stick's axis is applied to the inputs before they are recorded.
3. The state holds a message's name. The words are found when the chip is drawn.
4. A saved frame's chips show the values of the tick its picture shows, never the tick before.

## Line budgets

Counted at `main` 875b8031 with `bun scripts/check-line-budgets.ts`. A part that would pass its budget is
split, never raised. Each unit counts again before it starts. A new shell part is added to the layer list in
`packages/shell/tests/architecture.test.ts` and to `packages/shell/tests/parts.ts` in the same pull request.

| Part | Now | This step adds | Plan |
|---|---|---|---|
| `2d` | 1064 of 1200 | `clearView2D`, the stage's `clear` (about 25) | stays |
| `core/input` | 674 of 750 | `axis`, `stickDirections`, the reader's zero (about 30) | stays |
| `tools` | 2376 of 3000 | `choices` and `axis` checks (about 40) | stays |
| `shell/formats` | 371 of 450 | `as`, `gaps`, `choices`, `icon` (about 15) | stays |
| `shell/fit` | 68 of 100 | the call into `clear-view` (about 12) | stays |
| `shell/clear-view` (new) | none | `clearBox` and its measuring | budget 100, about 70, right under `fit` |
| `shell/hud` | 187 of 200 | the `words` chip's mount (about 6) | stays. Its logic is `hud-words` |
| `shell/hud-words` (new) | none | the message, its gaps, the two-line wrap, the reading aloud | budget 80, about 55, right under `hud` |
| `shell/hud-count` | 52 of 100 | the flag's path (2) | stays |
| `shell/banner-hints` | 143 of 160 | the axis words (about 6) | stays |
| `shell/banner` | 497 of 520 | the legend's arrow (about 4) | stays |
| `shell/touch` | 459 of 460 | the knob's axis and the arrowheads | split first: `floating.ts` becomes a part of its own, as the step 14 spec planned |
| `shell/controls` | 304 of 400 | the row's words (about 8) | stays |
| `shell/facade` | 240 of 250 | the rows read `stickDirections` and pick the words (about 6) | stays if they fit. Else the stick's words move to a new part `stick-words` (40) that `facade` calls |
| `shell/input` | 564 of 600 | `remap` reads `stickDirections` (about 6) | stays |
| `shell/film` | 275 of 300 | `flushSync`, the class, the call (about 10) | stays |
| `shell/film-layer` (new) | none | the painter | budget 150, about 120, right under `film` |
| `shell/page` | 516 of 550 | the top bar's title follows the language (about 4) | stays |
| `shell/start` | 699 of 700 | nothing | not touched: `fit` and `top-bar` already hold what they need |

## Mockups before any new UI

The design lane (Opus, per `AGENTS.md`) draws each surface at real device sizes and the owner approves it
before its unit starts: 360 by 640, 640 by 360 with the game's box at 640 by 212, the short frames 640 by 212
and 640 by 183, 810 by 1080, 1080 by 810 and 1280 by 720. Each is drawn in English and in the longest of the six
languages, at Bigger text 2, with the dyslexia letters and with More contrast.

1. A `words` chip: one line, two lines, with the flag, beside Pause, and three chips in one slot.
2. The on-screen stick with one axis, at each size level, with the keys strip, the touch legend and the
   Controls row for it.
3. A day in town and Find the way with the shell's chips in place of their own: the goal, the map, and the
   baker's line in a slot. Both pages change from the pages approved for step 14.
4. A saved frame at a phone's and a computer's size, beside the replay it was saved from, showing what is in
   the file and what is not.

Units G-1 and the core half of G-3 draw nothing new and wait for no mockup.

## Migration of the examples

In the Examples repository, after the Framework units are published as preview packages. One pull request.

| Example | Deleted | In its place |
|---|---|---|
| Find the way | `layout.ts`'s copied stick size, inset and safe-area reading; `window.innerWidth` and `matchMedia` in `picture.ts` | the map is fitted into `clearView2D()` |
| Find the way | its `map` caption | a `text` item with `"as": "words"` and `choices` of `grid` and `graph` |
| A day in town | its `goal` and `speaker` captions; the short-screen sum of the hint's 48 px and 8 px | two `words` items, the goal with `"icon": "flag"`; the feet are placed from `clearView2D()` |
| A day in town | the goal's words worked out in `picture.ts` | the game keeps the goal's message name in its state, so `update` chooses it and a save holds it |
| all five | `examples/core/shared/caption.ts` and `caption.css` | nothing |
| the four that walk one way | the `stickKeys` message in every language | `"axis": "horizontal"` and two keys in `controls.json` |

Each example's recorded play is recorded again where its state changed, with the reason in the pull request.
Each readme names the feature it now shows. The `find-an-example` skill's index gains the four features.

## Units

| Unit | Repo | Waits on | Output | Criteria |
|---|---|---|---|---|
| G-1 | Framework: 2d, shell | this spec | `clearView2D`, the stage's `clear`, `clear-view`, the test API's `clear` | G1 to G6 |
| G-M | mockup, design lane | this spec | the four surfaces above, and the owner's approval | the owner's word |
| G-2 | Framework: shell, tools | G-M | the `words` chip, `gaps`, `choices`, `icon`, the flag, the top bar's name | G7 to G13 |
| G-3 | Framework: core, shell, tools | G-M for the shell half | `axis`, `stickDirections`, the words, the legend, the on-screen stick | G14 to G20 |
| G-4a | Framework: shell | this spec | a spike: `paintLayer` paints one chip and one signpost in Chromium and WebKit, measured against the page | G21 |
| G-4 | Framework: shell | G-4a, G-2, G-M | `film-layer`, the marks, the tick order in `film.ts` | G22 to G27 |
| G-E | Examples | G-1 to G-4 published as preview packages | the migration above | G28 to G30 |
| G-S | Site | G-E merged | the five preview rows at the new pin | G31 |

G-1, G-M, the core half of G-3 and G-4a can start together. Each unit ends with the feature map, the READMEs of
the packages it changed (`packages/2d`, `packages/core` and `packages/shell`), and the roadmap and queue rows
brought up to date. If G-4a shows a browser cannot paint a part faithfully, G-4 paints that part's box and
words only and says so in its pull request.

## Acceptance criteria

Each is a named test, a measured number or a picture a reviewer reads.

**The clear rectangle (G-1)**

- G1. `clearBox` unit tests, in the safe box's pixels: with no control the answer is everything under the top
  row; with a stick and an arc at each of the three size levels in each box shape, no control and no chip
  overlaps the answer and 8 px lie between; on a 640 by 212 box **between** wins and on a 360 by 640 box
  **above** wins.
- G2. A control moved in the touch editor to the middle of the bottom edge changes the answer, and it still
  overlaps nothing.
- G3. A browser journey on the test game reads `view().clear` and every `.pad` and `.chip` box at the three
  sizes, upright and sideways: none overlaps. After Help with buttons goes from 0 to 2 the rectangle is smaller
  and still overlaps none.
- G4. With `?touch` off on a computer the rectangle reaches the safe box's bottom. With it on it does not. A
  gamepad button pressed on a phone hides the controls and the rectangle grows on the next frame.
- G5. A change to Spanish at Bigger text 2 that wraps a chip onto a second line lowers the rectangle's top.
- G6. Without a shell `clearView2D()` equals `view2D()`. A replay recorded at 640 by 360 with touch controls
  plays at 1280 by 720 with none to the same hash.

**Words on the HUD (G-2)**

- G7. A `words` item whose value is `baker` shows "Goal: Help the baker" in `en` and its Spanish in `es`. A
  change of language shows the other with the same state hash before and after.
- G8. `gaps` fills `{count}` from the state. A message with plural forms reads rightly for 1 and for 3.
- G9. An empty value draws no chip, and the HUD's other chips take its room.
- G10. `automata check` names a `choices` word missing in one language, a `gaps` or `choices` on an item that
  is not `words`, and an `icon` that is not in the set, each with its file, line and fix.
- G11. The chip is read aloud as its label and its translated words, and once more when the words change. A
  screen reader hears nothing of the flag.
- G12. At 640 by 212 and 640 by 183, in the longest of the six languages at Bigger text 2 with the dyslexia
  letters, the chip is at most two lines, its words are whole, it does not overlap Pause or another chip, and
  it matches the approved mockup. Its colours pass the contrast rule the theme tests use, at each contrast level
  and in each palette.
- G13. The top bar's title is the Spanish `gameName` in Spanish and changes with the language while a game
  runs.

**A stick with one axis (G-3)**

- G14. With `"axis": "horizontal"`, a push up and to the right from keys, a gamepad's stick, the d-pad, a
  scroll and touch each records a push with 0 up or down. A stick with no axis records what it did before.
- G15. A recorded play with an axis stick replays to the same hash, and its recorded inputs hold no push off
  the axis.
- G16. `automata check` names four keys on an axis stick, an `axis` on a button, and an unknown `axis`, each
  with its fix. Kept bindings with four keys load as the axis's two.
- G17. The Controls row and the keys strip read "Left A, right D", and "Left and right arrows" on the arrow
  keys, in the six languages. Neither names up or down. A swap of the left key shows the new key in both.
- G18. On touch the knob stays on the axis while a finger circles the stick, and the push at the stick's edge
  is 1. The legend shows the arrow. Both match the approved mockup.
- G19. Keyboard-only and gamepad-only walks of the Controls screen rebind and reset the axis stick's two keys.
- G20. The test game, the starter and every example with a stick that goes both ways show the same pictures as
  before.

**Saved pictures and videos (G-4a, G-4)**

- G21. The spike's picture of one text chip, one count, one bar and a signpost, painted by `paintLayer`, lies
  within 8 px of the page's own screenshot in place and size in Chromium and in WebKit, and the words read the
  same.
- G22. A picture saved from a replay of the test game holds its HUD chips where the replay showed them. No
  pixel of it differs from the bare game's picture inside the boxes of the on-screen controls, the cross, the
  replay bar and the save buttons.
- G23. A video saved from a replay whose HUD counts time shows a different time in two frames taken 3 s apart,
  and each frame's time is the time of the tick that frame shows.
- G24. The same replay saved twice at the same moment gives two pictures with the same pixels.
- G25. Saved in Spanish at Bigger text 2 the chips are in Spanish at that size. Saved again in English they are
  in English. The state hash at the end is the same.
- G26. A signpost's words are in the frames of the ticks it showed for, and in no other.
- G27. A video keeps its size, its frame count and its sound. The time a 30 s video takes to save with four
  chips and without is measured on the owner's devices and reported.

**The examples and the Site (G-E, G-S)**

- G28. `caption.ts`, `caption.css`, the copied 104 and 24 in `layout.ts` and every `stickKeys` message are
  gone. A search of the Examples finds no `.hud` or `.slot` selector and no `safe-bottom` read.
- G29. Each example's Node test replays to the same hash and loads a mid-play save. Each harness case passes by
  touch, keys and gamepad at the three sizes, with Help with buttons at 0 and at 2, in `en` and `es`.
- G30. A video saved from A day in town on the second day holds the baker's line that remembers. Each
  example's real screenshots at every size are shown to the owner inline and match the mockups.
- G31. Each Site preview row loads its example and passes the Site's own checks.

## Feature map rows

Added to `docs/superpowers/features.md` under **Game pieces**, each with its test file and test name when its
unit merges: read the clear part of the screen; keep clear of bigger and moved controls; show a HUD word in the
player's language; fill a HUD word's gaps; check a HUD word in every language; name the game in the player's
language on the top bar; limit a stick to one axis; name only the keys an axis stick uses; show the HUD in a
saved picture; show each tick's HUD in a saved video; keep controls and menus out of a saved file.

## Verification

Framework, from the repository root (Node 24, pnpm 10, Bun), for every unit:

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm knip
pnpm typecheck
pnpm test
pnpm build
bun scripts/check-line-budgets.ts
git diff --check
```

A shell unit also runs its journeys with `pnpm test:browser`, including WebKit, then builds the test game and
the starter with `node scripts/preview.ts build <empty-output-directory>`, serves them and plays the change by
touch, keys and a gamepad. A saved video is opened and watched. A screen reader, a real phone's thumbs on the
axis stick and the time a video takes to save are tried in the owner's walk, since no emulation proves them.
Examples and Site run their own roots' checks. A check that could not run is reported as not run.

## Boundaries

- **Words drawn on the canvas.** `drawText2D` uses the system's font, not the shell's Noto Sans, and a game's
  `draw` has no way to ask for a word in the player's language: the examples read the page's `lang` and import
  their own JSON. Both need a font and a words port in `2d`, and both move every example's pictures. A row of
  its own, proposed as 14-canvas-words.
- **Words over a thing in the world.** Step 14b (decision 4).
- **Effects in a saved file.** The level fade, shake, the red edge and the death moment run on the page's own
  time. A later row may mark them once each is drawn from the tick.
- **A clear rectangle for 3D.** Row 15 gives its own, in the units a 3D camera needs.
- **A list of covered boxes, a store or an event for the clear rectangle.** Decisions 1 and 2.
- **A switch for a clean video, and a recording that keeps its settings.** Decisions 7 and 8.
- **The goal chip, markers and arrow of row 14-goal.** Step 14a. Its `goal` item replaces A day in town's
  `words` chip only if the owner asks.

## Calls made in writing (the owner may overrule any)

1. **The action buttons' row always counts** when the controls file has `use`, so the clear rectangle does not
   jump each time a thing comes into reach.
2. **Of two equal candidates "above" wins**, and 8 px is kept from every box, as the controls keep from each
   other.
3. **A floating stick and a control pushed up by a signpost count at their homes.**
4. **`choices` is optional.** Without it a misspelt message name shows as its name, as every word does.
5. **A `words` chip wraps onto two lines at most.** The mockup may settle on one line with a smaller slot.
6. **A number in a gap goes in as a number**, so the message decides how it is written.
7. **An axis stick lists two keys**, so the Controls screen never offers a key that does nothing and a hidden
   key never blocks another action.
8. **The axis is applied in core's reader**, not in the game and not in the shell, so every source and every
   recording agree.
9. **The on-screen stick keeps its ring and its place.** Only its knob and two arrowheads change.
10. **The film paints from the page**, not from a second layout of its own, so a chip cannot sit in one place
    on the screen and another in the file.
11. **The top bar's name is folded in.** It is four lines beside the words unit.

## Risks

- **The painter and the page drift.** A new chip style that the painter does not know would be in the page and
  not in the file. G21's comparison runs for every marked part, and a part marks itself only in a unit that
  adds its picture to that test.
- **WebKit.** The film already works around two WebKit faults. G-4a proves the painter there before G-4 starts.
- **A forced layout each frame.** Reading boxes after `flushSync()` costs time on a slow phone. G27 measures
  it, and the boxes are read again only when the HUD's values changed.
- **Tight parts.** `touch` (459 of 460), `start` (699 of 700), `banner` and `hud` have almost no room. Each
  unit counts first and splits as planned before it adds a line.
- **Changed example pages.** The baker's line moves from over the baker to a HUD slot. The owner sees it as a
  mockup first, and may ask for step 14b's line instead and leave the example as it is until then.
- **Kept bindings.** A player who rebound a four-way stick in an example that now has an axis keeps only that
  axis's two keys. The other two are dropped without a word.
- **Words in five languages are drafts** until a native read. The fit tests catch a word that leaves its row.
