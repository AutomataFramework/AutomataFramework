# Roadmap step 14-api: what the step 14 examples had to work around (row 14-api)

**Status, 2026-12-19, revision 2.** Drafted. The owner approved the four features on 2026-12-19, after the
five step 14 examples (AutomataFrameworkExamples #123) each needed a workaround. The nine design questions in
[Product decisions](#product-decisions) are answered here with the recommended answer. Each is marked
**Assumed** until the owner keeps or overrules it. Decisions 1 and 2 name a public API, so the owner confirms
them before unit G-1 merges. Nothing is built. The units that change what a player sees wait for a mockup and
the owner's approval.

Revision 2 answers an independent review of revision 1. It fixes how a saved frame gets its tick's HUD and
signs, adds decision 9 for pixel-art games, replaces the rule for the uncovered rectangle with one that has no
special cases, drops plural forms, corrects the Controls screen criterion and renames `clearView2D` to
`uncoveredView2D`.

Sources: `docs/superpowers/roadmap-details.md` rows 14, 14-goal, 14-talk and 14-access; `docs/queue.md` item 4;
`docs/owner-rules.md` lines of 2026-12-02 02:58 UTC (patterns of three kinds), 2026-12-08 13:10 UTC (a mockup
before new UI), 2026-12-08 13:12 UTC (no caption unless it is needed), 2026-12-09 05:04 UTC (six languages),
2026-12-09 14:23 UTC (over budget: split, never raise), 2026-12-09 16:22 UTC (saved videos), 2026-12-16 02:35 UTC
(every HUD piece shows only when it matters) and 2026-12-16 02:45 UTC (touch first); `AGENTS.md`; `REVIEW.md`.
Code read at `main` 875b8031: `packages/2d/src/features/{renderer,stage,text}/`,
`packages/core/src/features/input/`, `packages/shell/src/features/{hud,hud-bar,hud-count,formats,fit,safe-box,
touch-places,touch-arcs,touch-aside,touch-controls,hint-place,film,round,replay,navigate,play,play-overlays,
signpost,access,start,make-host,banner-hints,controls-banner,controls-screen,remap,top-bar,words,api}/`,
`packages/shell/messages/`, `packages/shell/tests/parts.ts`, `packages/tools/src/features/check/words.ts` and
`scripts/check-line-budgets.ts`. Examples read at #123: `examples/core/find-the-way/layout.ts`,
`examples/core/shared/caption.ts`, `examples/core/shared/caption.css` and the five examples' `messages/`.

**Goal:** a game asks where the screen is uncovered and draws there. A HUD chip shows the game's own words in
the player's language. A stick that only goes left and right says so everywhere. A saved picture or video shows
the words the player read. The five examples then delete every workaround.

**Architecture, in one paragraph.** Nothing here enters the state. All four features are the shell's: where its
own parts sit, which language its chips speak, how it names a stick and what it copies into a file. Two players
on different screens, in different languages, replay one recording to one hash. The uncovered rectangle reaches
a game the way `view2D()` does, through the stage, for `draw` alone. The HUD translates a message name it reads
from the state, so the state holds a name and never a sentence. The stick's axis is applied where the inputs
are read, before they are recorded. The film shows each tick the way the loop shows a frame, then paints the
shell's readable parts from the page onto the frame it already copies.

**Tech stack:** no new dependency.

## Product decisions

Each line is the recommended answer to a design question. **Assumed** means the owner has not yet answered.

1. **The uncovered part of the screen is one rectangle, in the game's own pixels, named `uncoveredView2D()`.
   Assumed.** It sits beside `view2D()` in `@automataframework/2d` and gives the biggest rectangle nothing of
   the shell's stands on. The other shapes were a list of every covered box, or four insets. A list makes every
   game write its own packing rule, which is the workaround this replaces. Insets cannot say "between the stick
   and the buttons", which Find the way needs on a short phone. The name is not `clearView2D`: `clear2D()`
   already means "paint the background", and two meanings of one word in one package would mislead.
2. **A game reads it each frame in `draw`. There is no event. Assumed.** This is how `view2D()` and every draw
   call already work. The other choice was a store or a callback. The shell keeps the rectangle true as the box,
   the safe box, the input in use, the control sizes, a moved control, the HUD's chips and the language change.
3. **A HUD text value is a message name with `"as": "words"`. Assumed.** The other choices were translated text
   in the state, which changes a save with the language, or a new chip type for each use. Gaps in the message
   are filled from paths into the state. A text chip may also show one of the shell's own pictures, and the set
   gains a flag.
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
   switch later. The cost is stated plainly: a game cannot keep its HUD in play and leave it out of its videos.
   The only way to a video without the HUD is a game with no HUD at all.
9. **A pixel-art game's saved file is its canvas grown by a whole number. Assumed. New in revision 2.** A
   pixel-art game draws at its own size (320 by 180, say) and the page grows it by whole steps. A chip that is
   16 px on a screen showing the game at 4 times would be painted 4 px tall in a file of the canvas's own size,
   which nobody can read. The choices:
   - **(a) Grow the frame, recommended.** Every saved picture and video of a pixel-art game is the canvas grown
     by the whole number it is shown at, with sharp pixels, the longer side at most 1920. The chips are then the
     size they were on the screen. This changes the 2026-12-09 16:22 UTC rule ("at the canvas's pixel size") for
     pixel-art games: a 320 by 180 game shown at 4 times saves 1280 by 720. It is decided for the game, never
     frame by frame, so a file never changes size with what its HUD shows.
   - **(b) A least painted size.** The file keeps the canvas's size and chips are painted no smaller than a size
     that can be read. The chips then cover far more of the picture than they did on the screen, and their
     places are no longer the page's.
   - **(c) Leave the HUD out of a pixel-art game's files.** The owner's rule stands as written, and decision 6
     has an exception.

   A game that is not pixel art keeps its canvas's size, as today.

Folded in, since it is the same words: the top bar shows the game's name in the player's language. Left out,
with a row proposed: words drawn on the canvas (row 14-canvas-words, see [Boundaries](#boundaries)).

## Patterns

| Pattern | Kind | Where |
|---|---|---|
| Ports and adapters | architecture | the stage is the one door between the shell's boxes and a game's pixels: `fit` for the view, `uncovered` for the uncovered rectangle |
| Observer | design | the shell hears its own boxes change (`ResizeObserver`, the touch stores, the safe box) and hands the stage a new rectangle |
| Dirty Flag | game | the rectangle is worked out again only when a box it reads has changed; a filmed tick waits for the page only when a marked part changed |
| Type Object | game | a text chip's `as`, `gaps`, `choices` and `icon` in the `hud` file; a stick's `axis` in the `controls` file |
| Update Method | game | `shown-frame`: the one thing that happens for each shown tick, called by the loop and by the film |
| Visitor | design | the film's painter walks the marked parts of the page and paints each box, shape and line of words |
| Layered | architecture | `uncovered-view` under `fit`, `hud-words` under `hud`, `film-layer` and `shown-frame` under `film`; core's `input` owns the axis |
| Data-driven content kinds | architecture | every addition is a field of a file a game already has, and `automata check` reads each |

## Design

Names are fixed here. How each new thing looks is fixed by the mockups below.

### 1. The uncovered part of the screen

```ts
/**
 * The biggest part of `view2D()` that nothing of the shell's stands on: no HUD chip, no Pause button and no
 * on-screen control. In the game's own pixels, whole numbers, always inside `view2D()`. For drawing only: a
 * game's update never reads it, so a replay plays the same on every screen.
 */
export const uncoveredView2D = (): View
```

It is exported from `@automataframework/2d`. `View` is the type `view2D()` already gives. Without a shell (the
bare loop of `features/run/`), and before the first layout, it equals `view2D()`. It throws in Node as every
draw call does, which keeps it out of `update`: each example's Node replay test would fail.

**What counts as covering.** Each line says whether a thing counts, and at which box, so nothing is left to
the reader.

| Thing | Counts | At |
|---|---|---|
| A HUD chip that stands: `icon`, `count`, a bar that is not temporary, `text` | yes | its box as drawn |
| A `words` chip with a value | yes | its box as drawn |
| A `words` chip with an empty value | no | it has no box |
| A temporary bar | never | see below |
| Pause, and in a replay the cross and the two save buttons beside it | yes | each as drawn |
| An on-screen control that shows | yes | its resting place and drawn size: the size level, a place or size from the touch editor, and the smaller layout `shown` falls back to |
| A floating stick, or a control a signpost pushed up | yes | its home |
| An on-screen control that does not show (keys or a gamepad in use, a laptop with a touch screen) | no | |
| The action buttons, on touch, when the controls file has a `use` action | always | the reserve below, whether or not a thing is in reach |
| The action buttons with keys or a gamepad | never | a 40 px row in the corner that shows only in reach |
| A menu, a question, a notice, a signpost, the replay bar (it sits under the picture) | never | |

**A temporary bar never counts, and never moves the rectangle.** It comes for 2 s and goes. While one shows,
the rectangle is not worked out again for a change the HUD alone made (the bar came, went, or pushed a
neighbour). A change of the box, the safe box or the controls still works it out, from every box but the bar's.

**A `words` chip that fills or empties** counts from the frame it is drawn. Pause's bottom edge (68 px) is
below one row of chips, so a chip that joins a row does not move the rectangle. One that starts a second row
does, once. A game that wants no move keeps the item's value from being empty.

**The reserve for the action buttons, on touch.** It is what `barPlace` in `hint-place` answers for the least
the bar ever takes: `{ touch: true, widths: [touchWidth, touchWidth], lit: 0, more: touchWidth, next: 0 }` with
the box, the standing controls and the other boxes above. That is two 88 by 48 px boxes: a row slid left of the
right-hand controls when the box is sideways, and a column above them when it is upright. When `barPlace` finds
no room and answers the corner over the controls, the reserve adds nothing: the controls already count.

**The rule.** `uncoveredBox` is a pure function in the new shell part `uncovered-view`. It takes the safe box
and the boxes that count, in the safe box's pixels.

1. Each box is grown by 8 px (`gridPx`) on every side.
2. The answer is the rectangle of the largest area inside the safe box that overlaps none of them. Its edges
   lie on the safe box's edges or on a grown box's edge, so every candidate is tried: there are few boxes, and
   the answer is worked out only when one changes.
3. Of equal areas the one whose middle is nearer the safe box's middle wins, then the higher, then the one
   further left.
4. An answer under 44 px either way is not used. The safe box is, since no rectangle is then worth drawing in.
5. The stage turns the answer into the game's pixels with its own scale and origin, rounds each edge inward to
   a whole pixel and clips it to the view.

On a 640 by 212 box this gives the room between the stick and the buttons. On a 360 by 640 box it gives the
room above the controls and their reserve. With no control it gives everything under the HUD's top row, or
everything beside Pause when that is bigger. No case is written out.

**How it reaches a game.** `openStage2D` gains `uncovered(box?: Rectangle)`, a box in the game box's pixels as
`fit`'s `keep` is. The stage keeps it, converts it again after every `fit`, and tells the renderer, which holds
it beside `view`. `fitStage` in the shell's `fit` part already holds the box, the safe box, the stage and the
touch controls' `drawn` and `shown` stores. It calls `uncovered-view` on the same changes, and on a
`ResizeObserver` and a `MutationObserver` over the HUD's chips, as `spaceSlots` and `hint-place` already measure
them. The test API's `view()` gains `uncovered`, in the game's pixels, for the journeys.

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
- `gaps`, only with `"as": "words"`: a record from a gap in the message to a path into the state. A `screen`
  text row calls the same thing `shows`, but on a HUD item `shows` is already the one path to the item's value,
  so the record needs a name of its own. A number is written as `"as": "number"` writes it, in the language on
  (`12,500`). Anything else goes in as text.
- `choices`, only with `"as": "words"`: every message name the value may be. `automata check` then looks each
  up in every language the game lists and names a missing one with its file, line and fix. While a game is
  being made, a value outside the list is named once in the console.
- `icon`, on any `text` item: one of the shell's pictures. The pictures of a `count` (`heart`, `star`,
  `circle`) gain `flag`.

A message with plural forms is not part of this step. `automata check` reads a message that is not plain text
as missing (`packages/tools/src/features/check/words.ts`), and no message in the shell or the examples has
forms today. A game writes "Loaves to bring: {count}", which reads rightly for every number.

**Behaviour**, in the new part `hud-words`.

- An empty value draws no chip, by the 2026-12-16 02:35 UTC rule. A value that names no message shows as it is,
  as every word does.
- The chip is the shell's own: its corner, its colours at each contrast level and palette, and the text size
  and letters the player chose. Its words wrap onto at most two lines with whole words, inside the room its
  slot has beside Pause, and `spaceSlots` places it as it places every chip.
- **With an `icon` the label is spoken and not drawn.** The picture stands for it, by the 2026-12-08 13:12 UTC
  rule against a caption beside an icon. Mockup 1 draws it both ways and the owner picks.
- **A chip has a role.** Today a `text` chip is a `span` with an `aria-label` and no role, which a screen
  reader does not read as a name. Every `text` chip becomes `role="group"` with its label and its value, in
  words, as its name. An icon is hidden from a screen reader.
- When a `words` chip's words change, a screen reader hears them once, from a `role="status"` line of its own
  as a signpost's words are.
- A `words` chip in a save's small line (`details`) is not part of this step.

**The top bar.** Its title shows `gameName` in the language on and follows a change of language, as its buttons
already do. `start` already hands the bar `words.word`, which looks in the game's own words first, then the
shell's, and falls back to the name in `automata.json` (`plain`). So the title calls `word('gameName')`, and
the comment on `TopBarParts.word`, which says "a shell word", is corrected. A game with no `gameName` message
keeps the name in `automata.json`, as today.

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
- An axis stick lists two keys or none: left then right, or up then down. The rule sits in `controlsSchema`
  beside "a stick needs four keys" (`controls.ts`), and covers the action's `keys`, each player's own keys for
  it (`players[].keys`) and each layout's (`layouts[].keys`). An `axis` on a button and an unknown `axis` are
  refused there too. `automata check` reports each through the schema, with its file, line and fix.
- One helper in core, `stickDirections(action)`, answers `['left', 'right', 'up', 'down']`,
  `['left', 'right']` or `['up', 'down']`. Every reader of a stick's keys asks it: `keyVector`, which today
  reads keys 0 to 3 by place and must read a vertical stick's two as up and down; the default bindings; the
  remap rules; and the shell's rows.
- **The reader zeroes the other half of each source first, then picks.** Today `read.ts` picks the first
  source that is not zero, in the order touch, gamepad, mouse, keys. Zeroing after the pick would let a
  gamepad's stick that drifts up win the pick, be zeroed, and hide a held key. So touch, the gamepad's stick
  and d-pad, the scroll and the keys are each zeroed off the axis, and the first that is still not zero wins.
- The push is 0 off the axis before it is recorded, so a game never tests it and a replay needs no rule.
- A player's kept bindings with four keys for a stick that now has an axis are read as that axis's two, in the
  shell's settings.

In the shell:

- **Controls screen and keys strip.** The row reads "Left A, right D" or "Up W, down S" (`stickKeysHorizontal`,
  `stickKeysVertical`). On the two arrow keys it reads "Left and right arrows" or "Up and down arrows"
  (`arrowsHorizontal`, `arrowsVertical`). A game's own `stickKeys` message still wins for a stick with no axis,
  so nothing breaks before an example moves.
- **A stick's row stays words, not a button.** Today the row is a `span`: a stick's keys change only when
  another action's button takes one of them (a swap), and through Reset. That does not change here. Rebinding
  a stick's keys from its own row would be new UI with a mockup, and is not asked for.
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

**Why the film cannot just step and paint.** Read at 875b8031:

- `film.ts` calls `port.drain(false)`, which throws the tick's feedback away, so a signpost never hears its
  `sign` line.
- The HUD's values are set by the navigator's `refreshHud`, which the loop's `drawn` hook calls. The film calls
  `stage.draw` itself and never runs that hook, so the HUD holds an old tick.
- `drawnTick`, which ends a sign when its ticks are over, is set only in `start`'s `drawn` hook.
- `spaceSlots` and `shape` place and draw chips from a `ResizeObserver`, which runs after the page is laid out,
  so a chip that changed size is in its old place until the next frame.
- A temporary bar hides on a 2 s `setTimeout` and fades with a Svelte transition, so how many frames it is in
  would depend on how fast the encoder runs.

**The shown frame.** A new part, `shown-frame`, owns what happens for each tick that is shown, and both callers
use it.

```ts
export function createShownFrame(parts: {
  own: Context
  tick(): number
  refreshHud(): void
  emit(lines: Feedback[]): void
}): {
  /** The tick the page shows now. It moves out of `start`. */
  drawnTick: ReadableAtom<number>
  /** The loop's frame: sets `drawnTick`. The loop refreshes the HUD and takes the sounds as it does today. */
  drawn(): void
  /**
   * A filmed tick, after `port.drain(true)` put the tick's lines back. Takes them, with the sounds, cues, buzzes
   * and pop-ups put back beside them, so that none plays or shows. Hands on only the lines a marked part draws
   * (`sign` in this step), sets `drawnTick` and refreshes the HUD. True when a marked part's values changed.
   */
  film(): boolean
}
```

`round` and `replay` are not changed: `drain(true)` already puts the lines back and gives the sounds, which the
film keeps for its mix as it does now. Rumble and screens are already left out by `drain`.

**One frame, one tick.** For each tick of a video, and once for a picture:

1. `port.step()`, then `port.drain(true)`, then `shown.film()`.
2. Svelte's `flushSync()`, so the HUD and the sign hold this tick's values.
3. If `film()` answered true, wait until the page has laid them out: one animation frame and the task after
   it, since the `ResizeObserver`s run after the frame's own callbacks. A tick where nothing marked changed
   keeps today's short wait.
4. In one task, as WebKit needs: draw the stage, copy it, and paint the layer.

**While a file is being saved**, `host.film.saving` is set, and:

- A temporary bar is driven by ticks: it shows on a change, hides 120 ticks after the last one, and stays while
  red, read from `drawnTick`. Its fade is 0. In play it keeps its 2 s clock, as approved.
- The shell says nothing: `access.say` returns at once, and the HUD and the play overlays are
  `aria-hidden`, so no `role="status"` line in them (a bar's, a sign's, a `words` chip's) is read out 60 times
  a second. The saving bar and its Stop button are outside both and are read as today.
- The fonts are loaded before the first frame (`document.fonts.ready`).

**The painter.** The new part `film-layer` has one function, `paintLayer(pen, canvas, grown)`. `canvas` is the
stage's canvas and `grown` is decision 9's whole number, 1 for a game that is not pixel art. One CSS pixel of
the page is `grown × canvas.width / (the canvas's CSS width)` pixels of the file, the same both ways, and a
part's place in the file is its place on the page less the canvas's, times that. For each marked part, in the
page's order, it paints:

- its box in its own background colour, with its corner shape (the path `shape` already draws) and its outline;
- each inline picture's path, with its fill and stroke;
- each line of its words, in its own font, colour and size, where the page wrapped it;
- at its own opacity.

Nothing else is painted: no shadow, no filter and no image. Layout has one owner, the page. A chip is in the
file where it was on the screen, at the same size against the picture, in the same language. A marked part
outside the canvas's box is clipped to it.

**Pixel art (decision 9).** For a game whose look is pixel art, the film's plain canvas is the stage's canvas
times `grown`: the whole number of screen pixels the page shows for each of the game's, at least 1, lowered
until the longer side is 1920 or less. The copy is drawn with smoothing off. `check()` asks the encoder for that
size, and the bit rate follows it. Every other game keeps `grown` at 1 and its file's size as today.

The video's frame rate and sound are unchanged. A save's small picture on the saves list is unchanged.

### Deterministic replay rules

1. None of the four features writes to the state, reads a clock in a step or reads a setting in a step.
2. `uncoveredView2D()` is read in `draw` only. The stick's axis is applied to the inputs before they are
   recorded.
3. The state holds a message's name. The words are found when the chip is drawn.
4. A saved frame's chips and signs show the tick its picture shows, never the tick before, and how many frames
   a part is in never depends on how fast the file is made.

## Line budgets

Counted at `main` 875b8031 with `bun scripts/check-line-budgets.ts`. A part that would pass its budget is
split, never raised. Each unit counts again before it starts. A new shell part is added to the layer list in
`packages/shell/tests/architecture.test.ts` and to `packages/shell/tests/parts.ts` in the same pull request,
and a new folder with a Svelte file that uses utilities is added to the `@source` lines of
`packages/shell/src/features/screens/styles/shell.css` (`hud-words`, and any other that gains one).

| Part | Now | This step adds | Plan |
|---|---|---|---|
| `2d` | 1064 of 1200 | `uncoveredView2D`, the stage's `uncovered` (about 25) | stays |
| `core/input` | 674 of 750 | `axis` and its schema rules, `stickDirections`, the zero before the pick (about 40) | stays |
| `tools` | 2376 of 3000 | the `choices`, `gaps` and `icon` checks (about 35). The axis is the schema's | stays |
| `shell/formats` | 371 of 450 | `as`, `gaps`, `choices`, `icon` (about 15) | stays |
| `shell/fit` | 68 of 100 | the call into `uncovered-view` (about 12) | stays |
| `shell/uncovered-view` (new) | none | `uncoveredBox`, what counts, the reserve, the watching | budget 150, about 110, right under `fit` and above `hint-place` |
| `shell/hud` | 187 of 200 | the `words` chip's mount, the `role`, the marks (about 8) | stays. Its logic is `hud-words` |
| `shell/hud-words` (new) | none | the message, its gaps, the two-line wrap, the icon's label, the reading aloud | budget 80, about 60, right under `hud` |
| `shell/hud-count` | 52 of 100 | the flag's path (2) | stays |
| `shell/hud-bar` | 97 of 120 | ticks while a file is saved, no fade, no word (about 14) | stays |
| `shell/access` | 410 of 450 | `say` says nothing while a file is saved (about 3) | stays |
| `shell/play-overlays` | 65 of 80 | `aria-hidden` while a file is saved; `drawnTick` comes from `shown-frame` (about 2) | stays |
| `shell/banner-hints` | 143 of 160 | the axis words (about 6) | stays |
| `shell/banner` | 497 of 520 | the legend's arrow (about 4) | stays |
| `shell/touch` | 459 of 460 | the knob's axis and the arrowheads | split first: `floating.ts` becomes a part of its own, as the step 14 spec planned |
| `shell/controls` | 304 of 400 | the row's words (about 8) | stays |
| `shell/facade` | 240 of 250 | the rows read `stickDirections` and pick the words (about 6) | stays if they fit. Else the stick's words move to a new part `stick-words` (40) that `facade` calls |
| `shell/input` | 564 of 600 | `remap` reads `stickDirections` (about 6) | stays |
| `shell/shown-frame` (new) | none | `createShownFrame` | budget 60, about 40, right under `film`. It is handed `refreshHud` and `emit` as functions, so it reads no part above it |
| `shell/film` | 275 of 300 | the new order of a frame, the grown canvas (about 18) | stays |
| `shell/film-layer` (new) | none | the painter | budget 150, about 120, right under `film` |
| `shell/round` | 141 of 150 | nothing | not touched: `drain(true)` already puts the lines back |
| `shell/replay` | 249 of 250 | nothing | not touched: `ReplayPort` keeps its shape |
| `shell/navigate` | 447 of 450 | `refreshHud` on what it returns (1) | stays at 448. Counted first. If it would pass, `refreshHud` and `hudValues` move to `hud`'s `read-path.ts`, which `navigate` calls |
| `shell/page` | 516 of 550 | the title follows the language (about 4); the bar's opening from `start` (about 18) | stays, about 538 |
| `shell/start` | 699 of 700 | makes `shown-frame`, hands `film` its `frame` and the look's pixel art (about 5); loses the `drawnTick` atom and its set (2) | split first: the block that opens the top bar (about 18 lines) moves into `top-bar` as one call, so `start` ends near 684 |

## Mockups before any new UI

The design lane (Opus, per `AGENTS.md`) draws each surface at real device sizes and the owner approves it
before its unit starts: 360 by 640, 640 by 360 with the game's box at 640 by 212, the short frames 640 by 212
and 640 by 183, 810 by 1080, 1080 by 810 and 1280 by 720. Each is drawn in English and in the longest of the six
languages, at Bigger text 2, with the dyslexia letters and with More contrast.

1. A `words` chip: one line, two lines, beside Pause, and three chips in one slot. With the flag it is drawn
   twice, with its label and without, for the owner to pick.
2. The on-screen stick with one axis, at each size level, with the keys strip, the touch legend and the
   Controls row for it.
3. A day in town and Find the way with the shell's chips in place of their own: the goal, the map, and the
   baker's line in a slot. Both pages change from the pages approved for step 14. The upright phone is drawn
   with the uncovered rectangle outlined and the action buttons' column above the right-hand controls, in reach
   and out of reach, so the owner sees what the reserve costs.
4. A saved frame at a phone's and a computer's size, beside the replay it was saved from, showing what is in
   the file and what is not. A pixel-art game's saved frame is drawn each way of decision 9: grown, and at the
   canvas's own size.

Units G-1, G-3a and G-4a draw nothing new and wait for no mockup.

## Migration of the examples

In the Examples repository, after the Framework units are published as preview packages. One pull request.

| Example | Deleted | In its place |
|---|---|---|
| Find the way | `layout.ts`'s copied stick size, inset and safe-area reading; `window.innerWidth` and `matchMedia` in `picture.ts` | the map is fitted into `uncoveredView2D()` |
| Find the way | its `map` caption | a `text` item with `"as": "words"` and `choices` of `grid` and `graph` |
| A day in town | its `goal` and `speaker` captions; the short-screen sum of the hint's 48 px and 8 px | two `words` items, the goal with `"icon": "flag"`; the feet are placed from `uncoveredView2D()` |
| A day in town | the goal's words worked out in `picture.ts` | the game keeps the goal's message name in its state, so `update` chooses it and a save holds it |
| all five | `examples/core/shared/caption.ts` and `caption.css` | nothing |
| the four that walk one way | the `stickKeys` message in every language | `"axis": "horizontal"` and two keys in `controls.json` |

**A day in town's saves.** Its state gains the goal's message name, so a save made by an earlier preview does
not fit. The example raises its `version` and adds a step with `addVersionStep` that works the name out from
the old save's goal, and a test loads a save made at the pin before. If #123 has not merged when G-E starts,
the change goes into #123 and no step is needed, since no player has a save.

Each example's recorded play is recorded again where its state changed, with the reason in the pull request.
Each readme names the feature it now shows. The `find-an-example` skill's index gains the four features.

## Units

| Unit | Repo | Waits on | Output | Criteria |
|---|---|---|---|---|
| G-1 | Framework: 2d, shell | this spec to start; the owner's word on decisions 1 and 2 to merge | `uncoveredView2D`, the stage's `uncovered`, `uncovered-view`, the test API's `uncovered` | G1 to G8 |
| G-M | mockup, design lane | this spec | the four surfaces above, and the owner's approval | the owner's word |
| G-2 | Framework: shell, tools | G-M (mockup 1) | the `words` chip, `gaps`, `choices`, `icon`, the flag, the chips' role, the top bar's name | G9 to G15 |
| G-3a | Framework: core | this spec | `axis` in the schema, `stickDirections`, the zero before the pick | G16 to G18 |
| G-3b | Framework: shell | G-3a, G-M (mockup 2) | kept bindings, the words, the legend, the on-screen stick | G19 to G23 |
| G-4a | Framework: shell | this spec | a spike: `shown-frame` and `paintLayer` put one existing `text` chip, one count, one bar and a signpost in a saved picture in Chromium and WebKit | G24 |
| G-4 | Framework: shell | G-4a, G-M (mockup 4), the owner's word on decision 9 | `film-layer`, `shown-frame`, the marks, the order of a frame, the ticks for a temporary bar, the silence, the grown canvas | G25 to G33 |
| G-E | Examples | G-1 to G-4 published as preview packages | the migration above | G34 to G36 |
| G-S | Site | G-E merged | the five preview rows at the new pin | G37 |

G-1, G-M, G-3a and G-4a can start together. G-4 does not wait on G-2: the `text`, `count` and bar chips that
exist today prove the film, and a `words` chip is one more marked chip. Each unit ends with the feature map,
the READMEs of the packages it changed (`packages/2d`, `packages/core` and `packages/shell`), and the roadmap
and queue rows brought up to date. If G-4a shows a browser cannot paint a part faithfully, G-4 paints that
part's box and words only and says so in its pull request.

## Acceptance criteria

Each is a named test, a measured number or a picture a reviewer reads.

**The uncovered rectangle (G-1)**

- G1. `uncoveredBox` unit tests, in the safe box's pixels: the answer overlaps no counted box and lies 8 px or
  more from each, with a stick and an arc at each of the three size levels in each box shape. On a 640 by 212
  box it is the room between the stick and the buttons. On a 360 by 640 box it is the room above the controls.
  With no box that counts it is the safe box.
- G2. Of two rectangles of equal area the one nearer the middle is answered, on every run. An answer under
  44 px either way gives the safe box.
- G3. A control moved in the touch editor to the middle of the bottom edge changes the answer, and it still
  overlaps nothing.
- G4. A browser journey on the test game reads `view().uncovered` and every `.pad` and standing `.chip` box at
  the three sizes, upright and sideways: none overlaps. After Help with buttons goes from 0 to 2 the rectangle
  is smaller and still overlaps none.
- G5. With `?touch` off on a computer the rectangle reaches the safe box's bottom, also for a game with a `use`
  action and a thing in reach. With `?touch` on it does not reach it. A gamepad button pressed on a phone hides
  the controls and the rectangle grows on the next frame.
- G6. On touch, in a game with a `use` action, the rectangle is the same with a thing in reach and with none,
  sideways and upright, and no action button overlaps it. In a game with no `use` action no room is kept.
- G7. A temporary bar that shows and hides does not change the rectangle, also when it pushes a neighbour onto
  a second row. A `words` chip that fills on a row that already has a chip does not change it. A change to
  Spanish at Bigger text 2 that wraps a standing chip onto a second row does.
- G8. In a replay the cross and the two save buttons do not overlap the rectangle. Without a shell
  `uncoveredView2D()` equals `view2D()`. A replay recorded at 640 by 360 with touch controls plays at 1280 by
  720 with none to the same hash.

**Words on the HUD (G-2)**

- G9. A `words` item whose value is `baker` shows "Goal: Help the baker" in `en` and its Spanish in `es`. A
  change of language shows the other with the same state hash before and after.
- G10. `gaps` fills `{count}` from the state, and 12500 reads `12,500` in `en` and `12.500` in `es`.
- G11. An empty value draws no chip, and the HUD's other chips take its room.
- G12. `automata check` names a `choices` word missing in one language, a `gaps` or `choices` on an item that
  is not `words`, and an `icon` that is not in the set, each with its file, line and fix.
- G13. In the browser's accessibility tree every `text` chip is a group named by its label and its value, a
  `words` chip by its label and its translated words, and one with an icon still by its label. The icon is not
  in the tree. The words are said once more when they change.
- G14. At 640 by 212 and 640 by 183, in the longest of the six languages at Bigger text 2 with the dyslexia
  letters, the chip is at most two lines, its words are whole, it does not overlap Pause or another chip, and
  it matches the approved mockup. Its colours pass the contrast rule the theme tests use, at each contrast level
  and in each palette.
- G15. The top bar's title is the game's own Spanish `gameName` in Spanish and changes with the language while
  a game runs. A game with no `gameName` message shows the name in `automata.json`.

**A stick with one axis: core (G-3a)**

- G16. With `"axis": "horizontal"`, a push up and to the right from keys, a gamepad's stick, the d-pad, a
  scroll and touch each records a push with 0 up or down. With the gamepad's stick held straight up and the
  right key held, the push recorded is the key's, to the right. A vertical stick's two keys record up and down.
  A stick with no axis records what it did before.
- G17. A recorded play with an axis stick replays to the same hash, and its recorded inputs hold no push off
  the axis.
- G18. `controlsSchema` refuses four keys on an axis stick in `keys`, in a player's `keys` and in a layout's
  `keys`, an `axis` on a button, and an unknown `axis`. `automata check` reports each with its file, line and
  fix.

**A stick with one axis: shell (G-3b)**

- G19. Kept bindings with four keys for a stick that now has an axis load as the axis's two.
- G20. The Controls row and the keys strip read "Left A, right D", and "Left and right arrows" on the arrow
  keys, in the six languages. Neither names up or down.
- G21. On touch the knob stays on the axis while a finger circles the stick, and the push at the stick's edge
  is 1. The legend shows the arrow. Both match the approved mockup.
- G22. Keyboard-only and gamepad-only walks of the Controls screen: a button rebound to the axis stick's left
  key swaps with it, and the stick's row and the keys strip show the new key. Reset puts both back. The
  stick's row takes no press of its own, as today.
- G23. The test game, the starter and every example with a stick that goes both ways show the same pictures as
  before.

**Saved pictures and videos (G-4a, G-4)**

- G24. The spike's saved picture of one text chip, one count, one bar and a signpost lies within 8 px of the
  page's own screenshot in place and size in Chromium and in WebKit, and the words read the same.
- G25. A picture saved from a replay of the test game holds its HUD chips where the replay showed them. No
  pixel of it differs from the bare game's picture inside the boxes of the on-screen controls, the cross, the
  replay bar and the save buttons.
- G26. A video saved from a replay whose HUD counts time shows a different time in two frames taken 3 s apart,
  and each frame's time is the time of the tick that frame shows.
- G27. A chip that grows wider at one tick is in its new place in that tick's frame, not the frame after.
- G28. A signpost's words are in the frames of the ticks it showed for, and in no other. A temporary bar is in
  the frames from its change to 120 ticks after, and in the same frames when the same replay is saved with the
  encoder slowed to a quarter.
- G29. The same replay saved twice at the same moment gives two pictures with the same pixels.
- G30. Saved in Spanish at Bigger text 2 the chips are in Spanish at that size. Saved again in English they are
  in English. The state hash at the end is the same.
- G31. While a video is saved a screen reader's live regions say nothing from the HUD or a sign, `access.say`
  is not called through, no sound plays, no gamepad rumbles and no caption shows. The saving bar and Stop are
  read as today.
- G32. A game that is not pixel art saves a file of its canvas's size, as today. If the owner keeps decision
  9 (a), a 320 by 180 pixel-art game shown at 4 times saves 1280 by 720 with sharp pixels, its chips are the
  size they are on the screen against the picture, and one shown at 12 times saves 1920 by 1080.
- G33. A video keeps its frame count and its sound. The time a 30 s video takes to save with four chips and
  without is measured on the owner's devices and reported.

**The examples and the Site (G-E, G-S)**

- G34. `caption.ts`, `caption.css`, the copied 104 and 24 in `layout.ts` and every `stickKeys` message are
  gone. A search of the Examples finds no `.hud` or `.slot` selector and no `safe-bottom` read.
- G35. Each example's Node test replays to the same hash and loads a mid-play save. A day in town loads a save
  made at the pin before. Each harness case passes by touch, keys and gamepad at the three sizes, with Help with
  buttons at 0 and at 2, in `en` and `es`.
- G36. A video saved from A day in town on the second day holds the baker's line that remembers. Each
  example's real screenshots at every size are shown to the owner inline and match the mockups.
- G37. Each Site preview row loads its example and passes the Site's own checks.

## Feature map rows

Added to `docs/superpowers/features.md` under **Game pieces**, each with its test file and test name when its
unit merges: read the uncovered part of the screen; keep clear of bigger and moved controls; keep room for the
action buttons on touch; show a HUD word in the player's language; fill a HUD word's gaps; check a HUD word in
every language; name the game in the player's language on the top bar; limit a stick to one axis; name only the
keys an axis stick uses; show the HUD in a saved picture; show each tick's HUD and signs in a saved video; keep
controls and menus out of a saved file; stay silent while a file is saved.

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
touch, keys and a gamepad. A saved video is opened and watched. A reviewer also checks the `@source` lines for
each new folder and Bigger text 2 in the 212 px box, as `REVIEW.md` asks. A screen reader, a real phone's
thumbs on the axis stick and the time a video takes to save are tried in the owner's walk, since no emulation
proves them. Examples and Site run their own roots' checks. A check that could not run is reported as not run.

## Boundaries

- **Words drawn on the canvas.** `drawText2D` uses the system's font, not the shell's Noto Sans, and a game's
  `draw` has no way to ask for a word in the player's language: the examples read the page's `lang` and import
  their own JSON. Both need a font and a words port in `2d`, and both move every example's pictures. Row
  14-canvas-words in the roadmap, proposed and not yet approved.
- **Words over a thing in the world.** Step 14b (decision 4).
- **Plural forms in a HUD message.** They need `automata check` to read a message with forms, which it calls
  missing today. A row of its own when a game needs one.
- **Rebinding a stick's keys from its own row.** New UI, with a mockup, when it is asked for.
- **Effects in a saved file.** The level fade, shake, the red edge and the death moment run on the page's own
  time. A later row may mark them once each is drawn from the tick, through `shown-frame`.
- **An uncovered rectangle for 3D.** Row 15 gives its own, in the units a 3D camera needs.
- **A list of covered boxes, a store or an event for the rectangle.** Decisions 1 and 2.
- **A switch for a clean video, and a recording that keeps its settings.** Decisions 7 and 8.
- **The goal chip, markers and arrow of row 14-goal.** Step 14a. Its `goal` item replaces A day in town's
  `words` chip only if the owner asks.

## Calls made in writing (the owner may overrule any)

1. **On touch the action buttons' room always counts** when the controls file has `use`, as two 88 by 48 px
   boxes where `barPlace` puts them. With keys or a gamepad it never counts.
2. **The rectangle is the largest one, found by trying every candidate**, with 8 px kept from every box and a
   fixed order for ties. No case is written for a box shape.
3. **A temporary bar never counts and never moves the rectangle. A `words` chip counts while it has words.**
4. **A floating stick and a control pushed up by a signpost count at their homes.**
5. **`choices` is optional.** Without it a misspelt message name shows as its name, as every word does.
6. **A `words` chip wraps onto two lines at most.** The mockup may settle on one line with a smaller slot.
7. **A number in a gap is written in the player's language. No plural forms.** Changed in revision 2.
8. **With an icon the label is spoken and not drawn**, unless the owner picks the other drawing in mockup 1.
9. **An axis stick lists two keys**, so the Controls screen never names a key that does nothing and a hidden
   key never blocks another action.
10. **The axis is applied in core's reader, to each source before the pick**, so every source and every
    recording agree and a drifting stick never hides a held key.
11. **The on-screen stick keeps its ring and its place.** Only its knob and two arrowheads change.
12. **The film paints from the page**, not from a second layout of its own, so a chip cannot sit in one place
    on the screen and another in the file.
13. **The film shows a tick through the same part the loop does** (`shown-frame`), and `round` and `replay`
    keep their shapes.
14. **While a file is saved a temporary bar runs on ticks.** In play it keeps its clock.
15. **The top bar's name is folded in.** It is four lines beside the words unit.

## Risks

- **The painter and the page drift.** A new chip style that the painter does not know would be in the page and
  not in the file. G24's comparison runs for every marked part, and a part marks itself only in a unit that
  adds its picture to that test.
- **WebKit.** The film already works around two WebKit faults. G-4a proves the painter and the order of a
  frame there before G-4 starts.
- **Saving takes longer.** A tick where a marked part changed waits a whole frame of the screen. A HUD that
  counts time changes once a second, so about one tick in sixty waits. G33 measures it.
- **A bigger file for pixel art.** Decision 9 (a) saves sixteen times the pixels for a game shown at 4 times.
  The bit rate follows the size, and the 1920 cap holds the worst case.
- **Tight parts.** `touch` (459 of 460), `start` (699 of 700), `navigate` (447 of 450), `replay`, `banner` and
  `hud` have almost no room. Each unit counts first and splits as planned before it adds a line.
- **Changed example pages.** The baker's line moves from over the baker to a HUD slot. The owner sees it as a
  mockup first, and may ask for step 14b's line instead and leave the example as it is until then.
- **Kept bindings.** A player who rebound a four-way stick in an example that now has an axis keeps only that
  axis's two keys. The other two are dropped without a word.
- **Chips gain a role.** A screen reader that read nothing for a text chip now reads a group. It is the
  intent, and every HUD journey that reads the accessibility tree is checked.
- **Words in five languages are drafts** until a native read. The fit tests catch a word that leaves its row.
