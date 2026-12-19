# Roadmap step 14-api: what the step 14 examples had to work around (row 14-api)

**Status, 2026-12-19, revision 6.** Drafted. The owner approved the four features on 2026-12-19, after the
five step 14 examples (AutomataFrameworkExamples #123) each needed a workaround. The owner answered the design
questions by card at 2026-12-19 19:14 UTC and added a fifth feature: the ways a game may be held, and full
screen it requires. Those answers opened four more questions, which the owner answered by card at 19:50 UTC.
All sixteen decisions in [Product decisions](#product-decisions) are the owner's, and none is assumed. Nothing
is built. Every unit that changes what a player sees waits for a mockup and the owner's approval.

Revision 6 corrects how a replay gets its sign, fade and darkening back after a video: they are read from the
parts that hold them when the video starts. Revision 5 closed the one seam a fourth review left: the button that
measures the action row's height is a part of its own, on the page whether or not a thing is in reach. Revision
4 answered a third independent review: the replay's buttons keep their room while a video is made, the film's
clock starts clean, the Home Screen tip and tags are narrowed, and the action buttons' row is as tall as two
lines of words. Revision 3 followed the owner's cards and a second independent review. A saved file now shows
the whole screen, with a switch for the game alone. A picture never steps the replay. The uncovered rectangle
is searched inside the picture as shown, and the top row of the HUD counts as one band. On touch the action
buttons show two and "…". Section 6 is new.

Sources: `docs/superpowers/roadmap-details.md` rows 14, 14-goal, 14-talk and 14-access; `docs/queue.md` item 4;
`docs/owner-rules.md` lines of 2026-12-02 02:58 UTC (patterns of three kinds), 2026-12-02 15:17 UTC (part 49:
things a player can use), 2026-12-08 13:10 UTC (a mockup before new UI), 2026-12-08 13:12 UTC (no caption unless
it is needed), 2026-12-09 05:04 UTC (six languages), 2026-12-09 14:23 UTC (over budget: split, never raise),
2026-12-09 16:22 UTC (saved videos), 2026-12-16 02:35 UTC (every HUD piece shows only when it matters),
2026-12-16 02:45 UTC (touch first), 2026-12-17 00:05 UTC (the strip stays in full screen), and 2026-12-19
19:14 UTC and 19:50 UTC (this spec's cards); `AGENTS.md`; `REVIEW.md`. Code read at `main` 875b8031:
`packages/2d/src/features/{renderer,stage,text}/`, `packages/core/src/features/{input,content,haptics}/`,
`packages/shell/src/features/{hud,hud-bar,hud-count,formats,fit,safe-box,touch-places,touch-arcs,touch-aside,
touch-controls,hint-place,action-hints,film,round,replay,watch,navigate,play,play-overlays,feel,signpost,access,
notices,start,make-host,banner-hints,controls-banner,controls-screen,remap,top-bar,page,press-to-start,root,
words,api}/`, `packages/shell/messages/`, `packages/shell/tests/parts.ts`,
`packages/tools/src/features/check/words.ts`, `packages/create-automata/template/` and
`scripts/check-line-budgets.ts`. Examples read at #123: `examples/core/find-the-way/layout.ts`,
`examples/core/shared/caption.ts`, `examples/core/shared/caption.css` and the five examples' `messages/`.

**Goal:** a game asks where the screen is uncovered and draws there. A HUD chip shows the game's own words in
the player's language. A stick that only goes left and right says so everywhere. A saved picture or video shows
the screen as the replay showed it, or the game alone. A game says which way it is held and whether it needs
the whole screen. The five examples then delete every workaround.

**Architecture, in one paragraph.** Nothing here enters the state. All five features are the shell's: where its
own parts sit, which language its chips speak, how it names a stick, what it copies into a file and how the
device is held. Two players on different screens, in different languages, replay one recording to one hash. The
uncovered rectangle reaches a game the way `view2D()` does, through the stage, for `draw` alone. The HUD
translates a message name it reads from the state, so the state holds a name and never a sentence. The stick's
axis is applied where the inputs are read, before they are recorded. The film shows each tick the way the loop
shows a frame, on a clock that counts ticks, then paints the page's own parts onto the frame it copies. How the
device is held stops and starts the loop from outside, as the pause menu does.

**Tech stack:** no new dependency.

## Product decisions

**Owner** means the owner's card: decisions 1 to 12 at 2026-12-19 19:14 UTC, and 13 to 16 at 19:50 UTC.

1. **The uncovered part of the screen is one rectangle, in the game's own pixels, named `uncoveredView2D()`.
   Owner.** It sits beside `view2D()` in `@automataframework/2d` and gives the biggest rectangle nothing of the
   shell's stands on. The name is not `clearView2D`: `clear2D()` already means "paint the background".
2. **A game reads it each frame in `draw`. There is no event. Owner.** This is how `view2D()` and every draw
   call already work.
3. **A HUD text value is a message name with `"as": "words"`. Owner.** Gaps in the message are filled from
   paths into the state. A text chip may also show one of the shell's own pictures, and the set gains a flag.
   There are no plural forms.
4. **No words anchored to a thing in the world in this step. Owner.** The baker's line becomes a chip in a HUD
   slot. A line over a speaker's head is step 14b's.
5. **A stick names one axis in the controls file: `"axis": "horizontal"` or `"vertical"`. Owner.** An axis
   stick lists two keys.
6. **A saved picture or video shows the whole screen as seen. Owner. Changed from revision 2**, which kept only
   what a player reads. The file is the game's box as the replay shows it: the picture, its edges, the HUD,
   signs, captions, the level fade, the flash, the red edge, the shake and whatever else stands there.
7. **A saved file uses the language, text size, contrast and palette chosen when it is saved. Owner.**
8. **Each save has a switch with two choices: Whole screen, or Game only. Owner. Changed from revision 2**,
   which had no switch. Game only is the bare canvas, as every file is today.
9. **A pixel-art game's saved file is its canvas grown by a whole number, the longer side at most 1920.
   Owner.** `grown` is the canvas's CSS width over `canvas.width`, rounded, at least 1, lowered until the longer
   side fits. It is fixed once when a save starts. A picture grows by the same number as a video. This changes
   the 2026-12-09 16:22 UTC rule ("at the canvas's pixel size") for pixel-art games only.
10. **The top row of the HUD counts as one band the full width of the screen. Owner.** A chip that comes or
    goes on the first row never moves the rectangle. A second row moves it once.
11. **On touch the action buttons show at most two actions and "…". Owner.** This changes part 49 as step 10a
    built it ("as many as fit"). It supersedes that for touch. Keys and gamepads keep their row and Next.
12. **A game names the ways it may be held and whether it needs full screen. Owner. New.** `orientations` is
    `landscape`, `portrait` or `both` (both when left out). `fullscreen` is `required` or `optional` (optional
    when left out). Held the wrong way on a touch device, the browser's own lock is used where it is allowed,
    and otherwise play stops under a "Turn your device" screen until it is turned. Required full screen is asked
    for with "Tap to play in full screen", and leaving it stops play under "Back to full screen". Where full
    screen is not possible (Safari on iPhone), play goes on with a one-time "Add to Home Screen" tip. The ways
    to hold apply on touch devices only. Full screen applies on every device.
13. **A file holds what the replay shows, so no on-screen control and no menu. Owner.** Every file is made
    from a replay. A replay draws no on-screen controls and no action buttons, and a recording holds no menu,
    since no tick passes in one. Controls and menus are in a file the day the replay shows them. The other
    choice was a replay that learns to draw the on-screen controls, lit by the recorded presses.
14. **The replay's own parts are never in a file. Owner.** They are the cross, the two save buttons, the new
    switch, the replay bar, and the saving bar with Stop. A video cannot show the replay bar: while it is made
    the screen shows the saving bar in its place. A picture would show the button that took it. So the file's
    frame is the game's box above the bar's row. The other choices were to keep them in pictures only, or in
    both with the saving bar floating over the replay bar.
15. **What belongs to the moment and not to the round is in a picture and never in a video. Owner.** These are
    a notice, a pop-up, a question over the replay, the save disc, the frame counter and the debug window. A
    picture is the screen at one moment, so it shows them as they are. How long a notice is up counts in
    seconds of the player's day, not in ticks, so in a video the same replay saved twice would give two
    different files. The other choice was to keep them in for as long as they are up.
16. **The "Turn your device" screen has a small "My device can't turn" button. Owner.** A phone or tablet fixed
    to a wheelchair mount cannot be turned, and today's softer card has "Play upright anyway". After the press
    the game plays as it fits. The other choice was no way round, as the 19:14 UTC card's "resuming when
    turned" read alone.

Folded in, since it is the same words: the top bar shows the game's name in the player's language. Left out,
with a row proposed: words drawn on the canvas (row 14-canvas-words, see [Boundaries](#boundaries)).

## Patterns

| Pattern | Kind | Where |
|---|---|---|
| Ports and adapters | architecture | the stage is the one door between the shell's boxes and a game's pixels: `fit` for the view, `uncovered` for the uncovered rectangle; the page's one door to full screen |
| Observer | design | the shell hears its own boxes change (`ResizeObserver`, the touch stores, the safe box), the device turn and full screen end |
| Dirty Flag | game | the rectangle is worked out again only when a measured box changed; a filmed tick waits for the page only when the page changed |
| Type Object | game | a text chip's `as`, `gaps`, `choices` and `icon`; a stick's `axis`; a game's `orientations` and `fullscreen` |
| Update Method | game | `shown-frame`: the one thing that happens for each shown tick, called by the loop and by the film |
| Strategy | design | the shell's clock: the display's time in play, the tick's time while a file is made |
| Visitor | design | the film's painter walks the page's parts and paints each box, shape, picture and line of words |
| State | design | how the device stands: fine, to be turned, full screen to be asked, full screen left |
| Layered | architecture | `uncovered-view` under `fit`, `hud-words` under `hud`, `film-layer` and `shown-frame` under `film`, `turn` and `full-gate` over `page`; core's `input` owns the axis |
| Data-driven content kinds | architecture | every addition is a field of a file a game already has, and `automata check` reads each |

## Design

Names are fixed here. How each new thing looks is fixed by the mockups below.

### 1. The uncovered part of the screen

```ts
/**
 * The biggest part of `view2D()` that nothing of the shell's stands on: no HUD chip, no Pause button and no
 * on-screen control. In the game's own pixels, whole numbers, always inside `view2D()`. For drawing only: a
 * game's update never reads it, so a replay plays the same on every screen.
 *
 * A temporary bar may overlap the rectangle. It shows for two seconds after its last change
 * and stays visible while its value is at or below 25%. The bar appearing alone does not move
 * the rectangle. Standing chips and slots still count when they resize while the bar is visible.
 */
export const uncoveredView2D = (): View
```

It is exported from `@automataframework/2d`. `View` is the type `view2D()` already gives. Without a shell (the
bare loop of `features/run/`), and before the first layout, it equals `view2D()`. It throws in Node as every
draw call does, which keeps it out of `update`: each example's Node replay test would fail. Its page in the
API docs says the same about temporary bars, and says that until unit G-1b merges the action buttons on
touch are not kept clear of either.

**Where it is looked for.** Inside the safe box and inside the canvas as the page shows it, whichever is
smaller each way. A pixel-art game with bars beside it is searched inside its picture. A replay is searched
above its bar. This is the search area below. The canvas as shown is read from the stage's last fit
(`stage.view().canvas`), never from the bar's height on the page now, so the saving bar that stands in for the
replay bar while a video is made cannot move it.

**What counts as covering.** Each line says whether a thing counts, and at which box.

| Thing | Counts | At |
|---|---|---|
| The top row of the HUD: Pause (in a replay the cross, the two save buttons and the switch) and every standing chip in a top slot | yes | one band, the search area's full width, from its top to the lowest of their bottom edges |
| A standing chip in any other slot: `icon`, `count`, a bar that is not temporary, `text`, a `words` chip with a value | yes | its box as drawn |
| A `words` chip with an empty value | no | it has no box |
| A temporary bar | never | see below |
| An on-screen control that shows | yes | its resting place and drawn size: the size level, a place or size from the touch editor, and the smaller layout `shown` falls back to |
| A floating stick, or a control a signpost pushed up | yes | its home |
| An on-screen control that does not show (keys or a gamepad in use, a laptop with a touch screen) | no | |
| The action buttons, on touch, when the controls file has a `use` action | always | their row, see section 2, whether or not a thing is in reach |
| The action buttons with keys or a gamepad | never | a 40 px row in the corner that shows only in reach |
| A menu, a question, a notice, a signpost, the save disc, the replay bar (it sits under the picture) | never | |

**The band.** While nothing in a top slot stands lower than Pause, the band ends at Pause's bottom edge. A chip
that comes, goes, fills or empties on that row does not move it. When a chip stands lower, on a second row or
as a taller chip, the band ends at that chip's bottom edge, and the rectangle moves once.

**A temporary bar never counts.** After a change it stays for 2 s, or indefinitely while at or below 25%.
Showing the bar can push a neighbouring chip down. Skip the measurement only when the slots that grew to
hold new temporary bars were the only things that resized. Measure when the HUD mounts, when it resizes
and when a bar disappears. A standing chip or another slot resizing in the same pass also counts. Once the
bar is visible, keep measuring every slot and chip resize, even if the bar stays red for the whole round.

A menu keeps the last HUD measurement while the game draws behind it. Entering play or replay without a
HUD clears that measurement immediately, before the next draw. Switching between play states replaces
the HUD and measures the new one even when no menu opens between them.

**The rule.** `uncoveredBox` is a pure function in the new shell part `uncovered-view`. It takes the search
area and the boxes that count, in the safe box's pixels, each edge rounded outward to a whole pixel.

1. Each box is grown by 8 px (`gridPx`) on every side.
2. The answer is the rectangle of the largest area inside the search area that overlaps none of them. For each
   pair of a top and a bottom edge (the search area's and every grown box's), it tries every free run between
   the boxes that cross that strip, not only the widest, since the tie order may pick a narrower one. With
   twenty boxes that is a few thousand steps.
3. Ties are settled in a fixed order, so the same boxes always give the same answer: the larger area; then the
   one whose middle is nearer the search area's middle, compared as whole numbers (twice each middle, squared
   distance); then the higher; then the one further left; then the wider.
4. Only rectangles at least 44 px wide and 44 px tall are ranked. If none fit, or no box counts, the answer
   is the search area.
5. The stage turns the answer into the game's pixels with its own scale and origin, rounds each edge inward to
   a whole pixel and clips it to the view.

On a 640 by 212 box this gives the room between the stick and the buttons. On a 360 by 640 box it gives the
room under the band and above the controls and the action buttons' row. No case is written out.

**When it is worked out.** Only when a measured box changed: the game's box, the safe box, the canvas as shown,
the touch controls' `drawn` and `shown` stores, the HUD's standing chips, and the action row's measuring button
(section 2). The HUD is measured in the pass `spaceSlots` already makes on its `ResizeObserver`, which gains a
call out when it has placed the slots. The measuring button has a `ResizeObserver` of its own, which hears a
change of language, letters or text size. No `MutationObserver` is added. The measured boxes are compared with
the last ones, and equal boxes do no work.

**How it reaches a game.** `openStage2D` gains `uncovered(box?: Rectangle)`, a box in the game box's pixels as
`fit`'s `keep` is. The stage keeps it, converts it again after every `fit`, and tells the renderer, which holds
it beside `view`. `fitStage` in the shell's `fit` part already holds the box, the safe box, the stage and the
touch controls' stores, and calls `uncovered-view`. The test API's `view()` gains `uncovered`, in the game's
pixels, for the journeys.

### 2. The action buttons on touch: two and "…"

Decision 11. Today the bar shows as many actions as fit, and each button is as wide as its words, so the room
it takes changes with the thing in reach and with the language. The uncovered rectangle cannot keep clear of a
bar whose size is not known until a thing is near.

- **At most two actions show, and "…".** The two are the pair the lit action is in: the first and second, the
  third and fourth, and so on, in the thing's own order. "…" lights the first action of the next pair and goes
  round to the first, as today. It shows only when the thing has more actions than the bar shows.
- **A touch button is 88 to 120 px wide.** Longer words wrap onto two lines, and past that end in "…". Its
  full words stay its name for a screen reader. It gains no padding above or below: today's button has none
  and is at least 48 px tall. In a box under 900 px wide at the first text size the letters are 17 px and a
  line is 22 px, so two lines are 44 px and fit in 48. The shell's letters step up to 21 px in a box 900 px
  wide or more and to 22 px at 1200 px, with lines 1.3 times as tall, so there two lines are 55 to 57 px even
  at the first text size, and more at Bigger text. The button is then as tall as its two lines. No number is
  the rule: the height read from the measuring button is.
- **The measuring button.** The height of a two-line button is read from the page, not worked out. A part of
  its own, `.act-measure`, is on the page whenever the on-screen controls show and the controls file has a
  `use` action. It stands outside the block that draws the bar, which is on the page only while a thing is in
  reach, so it is there with nothing in reach too. It carries the `act` class inside a wrapper with the bar's
  own classes, `action-hints` and `hint-touch`, so it gets the 18 px at each side and the 88 px least width a
  touch action button gets, and is 120 px wide. It holds two sample words forced onto two lines in the
  player's letters and text size. It is off the screen, `visibility: hidden`, `aria-hidden` and
  `tabindex="-1"`, so nobody sees, hears or reaches it, and nothing is over the game. The comment above the bar
  in `ActionHints.svelte`, which says nothing at all is on the page while no thing is in reach, is brought up
  to date. Its height is read by a query, as `fit` already reads `.replay-bar`: by the watching code of
  `uncovered-view`, which hands `uncoveredBox` the row as boxes, and by the bar itself. `uncoveredBox` stays
  pure and reads nothing from the page.
- **The row is found once and does not move.** `barPlace` is asked for the fullest bar, two buttons of 120 px
  and "…" of 88 px, each as tall as the measuring button. The row is slid left of the right-hand controls when
  the box is sideways, and is a column above them when it is upright. Where that has no room it is asked for
  one button and "…", and the bar then shows one action at a time. Where even that has no room it keeps its
  corner over the controls, as today. The buttons that show stand in that row from the thumb's end and on its
  bottom edge, so a button never changes place as the thing in reach changes, and a button with two lines never
  leaves the row.
- **That row is what counts for the uncovered rectangle,** as two or three boxes, whether or not a thing is in
  reach. Where the bar keeps the corner over the controls it adds nothing: the controls already count.
- **Keys and gamepads are unchanged:** the row 12 px in from the corner, every action that fits, and Next.

`barPlace` gains the cap and the fixed row. A new function beside it, `barRoom`, answers the row for the
uncovered rectangle from the same ask.

### 3. A HUD chip in the player's language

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

A message with plural forms is not part of this step (decision 3). `automata check` reads a message that is
not plain text as missing (`packages/tools/src/features/check/words.ts`), and no message in the shell or the
examples has forms today. A game writes "Loaves to bring: {count}", which reads rightly for every number.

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

### 4. A stick with one axis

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
  another action's button takes one of them (a swap), and through Reset. That does not change here.
- **Touch legend.** The stick's face on the strip is a two-headed arrow along the axis in place of the ring.
- **On-screen stick.** Its place, size and ring are unchanged, so every drawn layout and the touch editor stay
  as they are. Its knob moves along the axis only. The push is how far the thumb is along the axis, whatever its
  height, so a thumb that drifts up still walks. The ring shows two arrowheads on the axis. A floating stick
  does the same.
- **Gamepad.** The stick's picture is unchanged.

### 5. What a saved picture or video shows

**The switch (decision 8).** Each save is Whole screen or Game only. The recommended place is a two-part switch
beside the two save buttons in the replay, set to Whole screen at first and kept on the device as a shell
setting, never in a recording or a save. Mockup 5 draws that and the other way (asked after the camera is
pressed) for the owner to pick. Its words are in the table in section 7.

**Game only** is today's file: the stage's canvas alone, with no step of what follows but decision 9's growth.

**Whole screen (decision 6)** is the game's box as the replay shows it.

- **The frame** is the room the replay fits the picture into: the game's box above the bar's row (decision
  14). It holds the picture, the edges beside a picture that does not fill the box, and every part of the shell
  that stands there. A chip that stands over an edge and not over the picture is in the file.
- **In, on the round's own time:** the HUD's chips, counts and bars, a temporary bar, a signpost, a sound
  caption, the level fade, the flash and the red edge, the darkening at a death, and the shake.
- **In a picture, never in a video (decision 15):** a notice, a pop-up, a question over the replay, the save
  disc (which shows while the game itself is saved, and never in a replay), the frame counter and the debug
  window.
- **Never (decision 14):** the cross, the save buttons, the switch, the "Picture saved" and "Video saved"
  sign, the replay bar, the saving bar and Stop.
- **Not on the screen in a replay, so not in a file (decision 13):** the on-screen controls, the action
  buttons and markers, and every menu.

A part that is never in a file carries `data-film="out"`. A part of the moment carries `data-film="still"`.
Every other part of the shell in the frame is painted. A later part is in a file without doing anything.

**The replay's buttons keep their room while a video is made.** Today the cross leaves the page while a video
is made and the save buttons give way to the saving bar. The HUD's places hang on the cross: without it the
top-right slot moves right by the three buttons' width, the middle slot moves up a row in a box under 600 px
wide, `spaceSlots` loses the cross as a thing to keep clear of, and the band and the uncovered rectangle
change. A video's chips would then stand where the replay never showed them. So while `filming` the cross, the
two save buttons and the switch stay on the page with `visibility: hidden`: they keep their boxes, take no
press and no focus, and are not read out. Only the replay bar gives way to the saving bar, as approved. The
other way was to freeze the HUD's places and the rectangle when a save starts. Hiding is simpler: every rule
and measurement that reads those boxes goes on working, and nothing has to be thawed when the save ends. The
frame is fixed from the fit as it stands when the save starts, so the saving bar's own height moves nothing.

**Two names that must not be mixed.** `host.saving` is the game's own save and its disc. The film's store is
`host.film.saving`, which the shell reads as `filming`. This spec says `filming` for the second, everywhere.

**Why the film cannot just step and paint.** Read at 875b8031:

- `film.ts` calls `port.drain(false)`, which throws the tick's feedback away, so a signpost, a fade and a
  shake never hear their lines.
- The HUD's values are set by the navigator's `refreshHud`, which the loop's `drawn` hook calls. The film calls
  `stage.draw` itself and never runs that hook, so the HUD holds an old tick.
- `drawnTick`, which ends a sign when its ticks are over, is set only in `start`'s `drawn` hook.
- `spaceSlots` and `shape` place and draw chips from a `ResizeObserver`, which runs after the page is laid out,
  so a chip that changed size is in its old place until the next frame.
- Above 25%, a temporary bar hides after 2 s with a Svelte fade. A caption goes after 4 s on a
  `setTimeout`. The shake and the flash run on `performance.now()`. How many frames each is in would depend on
  how fast the encoder runs.

**The shown frame and its clock.** A new part, `shown-frame`, owns what happens for each tick that is shown,
and the clock the round's parts read.

```ts
export function createShownFrame(parts: {
  own: Context
  tick(): number
  refreshHud(): void
  emit(lines: Feedback[]): void
  captions(cues: Cue[]): void
}): {
  /** The tick the page shows now. It moves out of `start`. */
  drawnTick: ReadableAtom<number>
  /** The round's clock in ms: the display's in play, and 1000 / 60 for each tick while a file is made. */
  clock: { now(): number; wait(ms: number, fire: () => void): () => void }
  /** The loop's frame: sets `drawnTick`. The loop refreshes the HUD and takes the sounds as it does today. */
  drawn(): void
  /** A part that holds lines with a tick and a length (a sign, a fade, a death) says how to read them now. */
  holds(read: () => Feedback[]): void
  /** When a video starts: keeps what those parts hold. When it ends: hands all of it back, and forgets. Not called for a picture. */
  keep(): void
  restore(): void
  /**
   * A filmed tick, after `port.drain(true)` put the tick's lines back. Takes them, with the sounds, cues, buzzes
   * and pop-ups put back beside them, so that none sounds. Hands the lines to the parts that draw them and the
   * cues to the captions, as words alone. Sets `drawnTick`, fires the clock's waits that are due and refreshes
   * the HUD.
   */
  film(): void
}
```

`round` and `replay` are not changed: `drain(true)` already puts the lines back and gives the sounds, which the
film keeps for its mix as it does now. Rumble and a shop's or a crafting screen's opening are already left out
by `drain`.

**While `filming`, the round's parts run on ticks.** Each reads `clock` in place of the page's timers.

| Part | Today | While `filming` |
|---|---|---|
| The HUD's values | the loop's `drawn` hook | `film()` refreshes them |
| A temporary bar (`hud-bar`) | fades after a change above 25%, stays while red | shows on a change, hides 120 ticks after the last, stays while red; no transition at all, so it leaves the page in the same task |
| A caption (`access`) | a cue is taken on a display frame, shown 4 s | handed by `film()`, shown 240 ticks, as words alone |
| The shake and the flash (`feel`) | `performance.now()`, a display frame loop | `clock.now()`, worked out when `drawnTick` changes |
| A sign, the level fade, the death | ticks | unchanged |

A temporary bar is made anew when `filming` starts and when it ends, hidden and with no value before it. So
the seek to the first tick is not read as a change, and the replay gets its bars back as they were shown.

**After a save the replay is as it was.** The film puts the viewer back with `go-to`, as today. A sign, a
level fade and a death's darkening each carry their own tick and length, and each is held by the part that
draws it: the sign and the fade by `play-overlays`, the darkening by `feel`. `shown-frame` cannot know them
from what it hears: in play it only sets `drawnTick`, and while a video is made it hears the whole round, so
the last sign it heard is the round's last and not the one that was showing. So each of the two parts gives
`shown-frame` a way to read the lines it holds now. When a video starts, before the seek to the first tick,
`shown-frame` reads them and keeps them. After the `go-to` it hands all of them to the page again, through the
same `emit` the `drain(true)` path uses. Each part's own `drawnTick` check then drops a line that has ended, so
the rule for when a sign, a fade or a death ends stays in the part that draws it, and each part shows what it
showed. The order is fixed: keep, then reset `feel` and clear the captions, then seek; at the end `go-to`, then
reset `feel` and clear the captions, then restore. A picture never seeks, so it neither keeps nor restores. A
shake, a flash and a caption that were half-way are not brought back: they are reset, as below. If the save
was started with a key or a gamepad, the focus goes back to the film camera button when it ends, since that
button was hidden and lost it.

**The clock starts clean.** `feel` keeps the moment of its last shake and flash as numbers of the display's
clock, and a caption waits on the page's 4 s timer. Read against a clock that has just gone back to 0, a shake
from a moment ago would be enormous and a flash brighter than full. So when a video starts and again when it
ends, `feel` is reset (no shake, no flash, no death) and every caption is cleared with its timer. The film's
clock reads 0 at the first tick. A save started in the middle of a live shake, flash and caption gives the
same frames as one started at rest.

The root carries the class `filming`, which turns off every CSS transition and animation in the frame.

**One frame, one tick, for a video.**

1. `port.step()`, then `port.drain(true)`, then `shown.film()`.
2. Svelte's `flushSync()`, so every part holds this tick's values.
3. If the page changed, wait until it has laid the change out: one animation frame and the task after it,
   since the `ResizeObserver`s run after the frame's own callbacks. "Changed" is read from a `MutationObserver`
   over the frame's parts with `takeRecords()`, so a part that came or went counts as well as a changed value.
   A change inside a part marked `out` or `still` does not count. A tick where nothing changed keeps today's
   short wait.
4. In one task, as WebKit needs: draw the stage, copy it, and paint the layer.

**While the page is hidden, saving waits.** A hidden page is given no animation frame and no
`ResizeObserver`. The film makes no frame until the page is seen again, and the saving bar stands still. No
tick is skipped or made twice.

**A picture never steps.** `savePicture` does not seek, step or drain. It calls `flushSync()`, draws the stage,
copies it and paints the layer, in one task, at the viewer's tick. The parts of the moment are painted as they
are. The replay is where it was, playing or paused.

**While `filming` the shell says nothing.** `access.say` returns at once, no tone plays, and the HUD and the
play overlays are `aria-hidden`, so no `role="status"` line in them is read out 60 times a second. The saving
bar and its Stop button are outside both and are read as today. The fonts are loaded before the first frame
(`document.fonts.ready`).

**The painter.** The new part `film-layer` has one function, `paintLayer(pen, frame, density, video)`. `frame`
is the frame's box on the page. `density` is how many pixels of the file one CSS pixel is:
`grown × canvas.width / (the canvas's CSS width)`, the same both ways, where `grown` is decision 9's number and
1 for a game that is not pixel art. A part's place in the file is its place on the page less the frame's, times
`density`. The painter walks the shell's parts in the frame in the order the page stacks them, and for each
part that shows it paints:

- its box in its own background colour, with its corner shape (the path `shape` already draws), its border and
  its outline;
- each inline picture's shapes (`path`, `rect`, `circle`, `line`) with their fill and stroke;
- each line of its words, in its own font, colour and size, where the page wrapped it;
- at its own opacity and its own `translate`, clipped where the page clips it.

It also knows the few other things the parts in the frame are drawn with today: a striped fill
(`repeating-linear-gradient`, the amber temporary bar), a hard inner outline (an inset `box-shadow` with no
blur, the bar at More contrast) and a hard offset edge (a `box-shadow` with no blur, the bar's fill). Words
that are on the page only for a screen reader (`sr-only`) are not painted.

A part whose look is more than that gives the painter its own painting with `use:filmed`. In this step that is
the flash, the red edge and the darkening, which the page draws with an inset glow and a gradient. The canvas
is copied where the page shows it, so the shake moves it in the file as on the screen. The edges beside the
picture are painted in the game's background colour: the page's blurred copy of the picture is not.

Not painted: a drop shadow, a blur, a focus ring and the pointer. `video` leaves out the parts marked `still`.
Layout has one owner, the page. A part is in the file where it was on the screen, at the same size against the
picture, in the same language.

Two other ways were weighed and not taken. The browser's own picture of the page (an SVG image holding the
page) needs every font written into every frame's image and is decoded on a later task for each frame. In the
past WebKit also made a canvas unreadable once such an image was drawn on it (the review names WebKit bugs
156176, 119492 and 180301). Whether today's Safari still does was not checked for this spec: G-4a tries it once
and reports, and the other two reasons stand either way. The screen-capture permission records in the player's
own time, asks the player each time, and takes whatever else is on the screen.

**Sizes.**

- Game only, not pixel art: the canvas's pixel size, as today.
- Whole screen, not pixel art: the frame at the canvas's own density, so where the canvas fills the frame the
  file is the size it is today. If the encoder refuses that size, the density is halved until it takes it.
  Where the frame is bigger than the canvas, or the density is halved, the file is not "at the canvas's pixel
  size". That too departs from the 2026-12-09 16:22 UTC rule, as a consequence of decision 6 and not only of
  decision 9.
- Pixel art, both choices (decision 9): `grown` is the canvas's CSS width over `canvas.width`, rounded, at
  least 1, and lowered by one at a time until the longer side of the file is 1920 or less. It is worked out
  once when a save starts. A picture uses the number a video would. The copy is drawn with smoothing off. A
  video's width and height are then made even, as `even()` does today.
- The frame's size is fixed when a save starts. If the game's box changes size while a video is made, the save
  stops as Stop does, and nothing is saved.

The video's frame rate and sound are unchanged. A save's small picture on the saves list is unchanged.

### 6. The ways a game is held, and full screen it requires

Decision 12. Both are set in `automata.json`, beside `size` and `grows`, since they are what the game is and
not how one page shows it.

```json
{ "size": [640, 360], "grows": "wider", "orientations": "landscape", "fullscreen": "required" }
```

- `orientations`: `"landscape"`, `"portrait"` or `"both"`. Left out, it is `both`.
- `fullscreen`: `"required"` or `"optional"`. Left out, it is `optional`.

Both are in core's `manifestSchema`, so a wrong value is refused when the game loads and `automata check` names
it with its file, line and fix. A game that sets neither plays exactly as today.

**Which way is the device held.** A pure rule, `turnOf`, in the new shell part `turn`. It answers "turn it" when
all of these hold, and "fine" otherwise:

- the game names `landscape` or `portrait`;
- the device is a touch device (its main pointer is coarse, the test `needsTurning` already uses);
- the game has the screen: its page is not in a frame, or it is in full screen;
- the screen is held the other way (`screen.orientation.type` where the browser has it, else the window's
  shape);
- the browser's lock is not holding it;
- the player has not pressed "My device can't turn" on this visit.

**The lock.** Whenever the game goes into full screen on a touch device, by the gate below, the top bar's
button or the shell's own, it asks `screen.orientation.lock` for the game's way. In practice this is Android
alone: Chrome there grants it in full screen, and a game installed from its manifest is held its way. The page
then turns itself and no screen is shown. Leaving full screen unlocks. Safari on an iPhone or iPad refuses the
lock, and is expected to pay no heed to the manifest's `orientation` either, so there the turn screen is the
whole answer, from the Home Screen too. Wherever the lock is refused the rule above decides.

**The "Turn your device" screen.** A full card over everything of the game: play, a menu, the touch editor and
a replay alike. It shows a phone turning to the game's way, and under Less motion a still phone in that way
with an arrow. Its words are "Turn your device sideways" or "Turn your device upright".

- **Play stops under it** with a pause holder, as the debug window stops it, and no pause menu is put under
  it. When the device is turned the card goes, and play goes on through the resume count where the flow has
  one. A replay that was playing pauses and plays again. A menu is where it was.
- **It is read aloud once** when it shows, as an `alertdialog` named by its words, and the focus goes back
  where it was when it goes.
- It is drawn inside the safe box. When the device turns, the safe box and the picture are fitted again by
  the watchers that already do so.
- **A game that names its way never shows today's softer card** ("Turn your screen sideways", with "Play
  upright anyway"). A game that does not name one keeps that card, and `turnSideways` in its page file, as
  they are.
- **It has one small button, "My device can't turn"** (decision 16). Its press closes the card for the visit,
  as "Play upright anyway" does on the softer card, and the lock is not asked for again. The game then plays
  as it fits the screen as held, and play goes on as it does when the device is turned. The button takes the
  focus when the card shows, and touch, Enter and a gamepad press it.

**Required full screen.** In the new shell part `full-gate`.

- **The gate.** Before the first screen, the game's first frame waits, dimmed, under one button: "Tap to play
  in full screen", or "Click to play in full screen" with a mouse. The press is the press the browser needs. It
  goes into full screen through the page's one door (`createFullscreen` on `fullscreenPart(root, strip)`), so a
  controls strip placed outside the game stays in view, by the 2026-12-17 00:05 UTC rule. Enter and Space
  press it.
- **With "Click to try" on, there is one press, not two:** the card reads the gate's words and its press does
  both.
- **A press the browser does not count** (a gamepad's button), or a page that may not go full screen, is not a
  wall: the request is refused, play goes on, and the gate is not shown again that visit.
- **Leaving full screen** by Escape, the system's gesture or the top bar's button stops play with the same
  pause holder and shows "This game plays in full screen" with one button, "Back to full screen". Its press
  goes back in, and play goes on through the resume count. Over a menu, the menu is where it was.
- **Where full screen is not possible** (`fullscreenEnabled` is false: Safari on iPhone, or a frame without
  leave), there is no gate and play goes on. An iPad can put a part of a page in full screen, so it gets the
  gate.
- **The Home Screen tip is for an iPhone alone, and only for a game that requires full screen.** A game that
  only names a way to be held shows no tip. It shows in Safari on an iPhone, on a page that is not in a frame
  and was not opened from the Home Screen, once on the device, and only while this device holds no save for
  this game. Its words are in section 7, with OK. It comes last of the cards before the first screen. The
  reason for "no save": a game opened from the Home Screen keeps its saves apart from Safari's, so a player
  with a save would seem to lose it. The words say the game starts fresh there.
- **From the Home Screen** a game is full screen, and on Android held its way, only if its page says so: two
  tags in `index.html` and a `manifest.webmanifest` with `"display": "fullscreen"` and the game's
  `orientation`. Only a game that sets `orientations` or `fullscreen` has them. The starter sets neither and is
  not changed, so a game that asks for nothing opens from the Home Screen as it does today. `automata check`
  names a game that sets either field and whose page has neither, with the file and the lines to add. It also
  names a game that sets neither field and still has them, left behind when the fields were dropped, with the
  lines to take out, and one whose manifest names another way than `automata.json` does.
- **The top bar's Full screen button** is unchanged and reads "Leave full screen" while in it. Pressing it
  leaves, and the card above shows.

**The order before the first screen**, one at a time and each only when needed, so none can show in play:
"Click to try" or the gate (one press); the safe start's card (`setup.safe.step`, which is first today); the
turn screen; the language; the flashing-lights warning; "may run slowly"; the Home Screen tip.

**Where it meets the rest.**

- **In a frame**, as on the Site: the gate shows inside the frame and its press takes the frame into full
  screen, which the frame's page must allow. The ways to hold apply only once it is there, since a frame's
  shape is the page's choice and not the device's.
- **Online** a round cannot stop for one player. Under either card it goes on, and that player sends no
  presses and is marked away, as under their own pause menu. The gate and the first turn screen come before a
  room is joined.
- **In a replay** the viewer pauses under either card. While a video is made, turning the device changes the
  box, so the save stops (section 5) and the card then shows. Neither card is ever in a file.
- **The touch editor** and every menu sit under the turn screen, so a control is never placed for the wrong
  shape.
- **While a game is being made** (`automata dev`), the gate is not shown and the console says once that it
  would be. The ways to hold still apply on a touch device.
- **The test API** gains `device()`: whether the turn screen shows, and whether the gate or the back card
  does.

### 7. New words

In `en`, `es`, `ja`, `ko`, `pt` and `zh`. The English is fixed here. OK is the shell's own word.

| Key | English |
|---|---|
| `stickKeysHorizontal` | Left {left}, right {right} |
| `stickKeysVertical` | Up {up}, down {down} |
| `arrowsHorizontal` | Left and right arrows |
| `arrowsVertical` | Up and down arrows |
| `saveWhat` | What to save |
| `saveWholeScreen` | Whole screen |
| `saveGameOnly` | Game only |
| `turnToLandscape` | Turn your device sideways |
| `turnToPortrait` | Turn your device upright |
| `turnCannot` | My device can't turn |
| `fullscreenTap` | Tap to play in full screen |
| `fullscreenClick` | Click to play in full screen |
| `fullscreenLeft` | This game plays in full screen |
| `fullscreenBack` | Back to full screen |
| `addToHome` | To play in full screen, tap Share, then Add to Home Screen. The game starts fresh there. |

### Deterministic replay rules

1. None of the five features writes to the state, reads a clock in a step or reads a setting in a step.
2. `uncoveredView2D()` is read in `draw` only. The stick's axis is applied to the inputs before they are
   recorded.
3. The state holds a message's name. The words are found when the chip is drawn.
4. A video's frame shows the tick its picture shows, never the tick before. How many frames a part is in never
   depends on how fast the file is made, and the same replay saved twice with the same settings gives the same
   frames.
5. A picture changes nothing: not the tick, not the viewer's place.
6. A card about how the device is held stops the loop from outside. It adds no tick and no input.

## Line budgets

Counted at `main` 875b8031 with `bun scripts/check-line-budgets.ts`. A part that would pass its budget is
split, never raised. Each unit counts again before it starts, above all for the parts that are nearly full:
`start` (699 of 700), `touch` (459 of 460), `navigate` (447 of 450), `film`, `hud` (187 of 200) and `strip`
(97 of 100). A new shell part is added to the layer list in
`packages/shell/tests/architecture.test.ts` and to `packages/shell/tests/parts.ts` in the same pull request,
and a new folder with a Svelte file that uses utilities is added to the `@source` lines of
`packages/shell/src/features/screens/styles/shell.css` (`hud-words`, `save-choice`, `turn`, `full-gate`).

| Part | Now | This step adds | Plan |
|---|---|---|---|
| `2d` | 1064 of 1200 | `uncoveredView2D`, the stage's `uncovered` (about 25) | stays |
| `core/input` | 674 of 750 | `axis` and its schema rules, `stickDirections`, the zero before the pick (about 40) | stays |
| `core/content` | 779 of 800 | `orientations` and `fullscreen` in `manifestSchema` (about 8) | stays, about 787 |
| `tools` | 2376 of 3000 | the `choices`, `gaps` and `icon` checks, the Home Screen tags check (about 60) | stays |
| `create-automata/template` | 348 of 700 | nothing: the starter sets neither field | not touched |
| `shell/formats` | 371 of 450 | `as`, `gaps`, `choices`, `icon` (about 15) | stays |
| `shell/fit` | 68 of 100 | the call into `uncovered-view` (about 12) | stays |
| `shell/uncovered-view` (new) | none | `uncoveredBox`, what counts, the band, the watching | budget 150, about 120, right under `fit` and above `hint-place` |
| `shell/hint-place` | 181 of 200 | the cap, the fixed row, `barRoom` (about 15) | stays, about 196. Counted first. If it would pass, `barRoom` lives in `uncovered-view` |
| `shell/hints` | 238 of 250 | the button's width and wrap (about 6), the measuring button (about 5) | about 249. Counted first. If it would pass, the measuring button is a part of its own, `hint-probe` (budget 30), which `hints` mounts |
| `shell/hud` | 187 of 200 | the `words` chip's mount, the `role`, the call out from `spaceSlots` (about 10) | stays. Its logic is `hud-words` |
| `shell/hud-words` (new) | none | the message, its gaps, the two-line wrap, the icon's label, the reading aloud | budget 80, about 60, right under `hud` |
| `shell/hud-count` | 52 of 100 | the flag's path (2) | stays |
| `shell/hud-bar` | 97 of 120 | the clock, no transition while `filming`, made anew (about 16) | stays, about 113 |
| `shell/access` | 410 of 450 | `say` and the tones say nothing while `filming`; captions handed in, timed by the clock and cleared (about 20) | stays |
| `shell/feel` | 116 of 150 | the clock, the reset, the frame on `drawnTick`, says what it holds, its three `filmed` paintings (about 30) | stays, about 146. Counted first. If it would pass, the three paintings move to `film-layer` |
| `shell/notices` | 108 of 180 | the `still` mark (2) | stays |
| `shell/play-overlays` | 65 of 80 | `aria-hidden` while `filming`; `drawnTick` comes from `shown-frame`; says what it holds (about 5) | stays |
| `shell/banner-hints` | 143 of 160 | the axis words (about 6) | stays |
| `shell/banner` | 497 of 520 | the legend's arrow (about 4) | stays |
| `shell/touch` | 459 of 460 | the knob's axis and the arrowheads | split first: `floating.ts` becomes a part of its own, as the step 14 spec planned |
| `shell/controls` | 304 of 400 | the row's words (about 8) | stays |
| `shell/facade` | 240 of 250 | the rows read `stickDirections` and pick the words (about 6) | stays if they fit. Else the stick's words move to a new part `stick-words` (40) that `facade` calls |
| `shell/input` | 564 of 600 | `remap` reads `stickDirections` (about 6) | stays |
| `shell/settings` | 318 of 400 | the switch's choice, the tip seen (about 6) | stays |
| `shell/shown-frame` (new) | none | `createShownFrame`, the clock | budget 100, about 80 with `holds`, `keep` and `restore`, right under `film`. It is handed `refreshHud`, `emit` and `captions` as functions, so it reads no part above it |
| `shell/film` | 275 of 300 (the review counted 277) | the order of a frame, the picture that does not step, the choice, the hidden buttons (about 20) | stays, about 297. Counted first. If it would pass, the save buttons move to `save-choice` |
| `shell/film-layer` (new) | none | the painter, `use:filmed`, the sizes (`grown`, the density, the cap) | budget 220, about 180, right under `film` |
| `shell/save-choice` (new) | none | the switch beside the save buttons | budget 60, about 35, beside `film` |
| `shell/round` | 141 of 150 | nothing | not touched: `drain(true)` already puts the lines back |
| `shell/replay` | 249 of 250 | nothing | not touched: `ReplayPort` keeps its shape |
| `shell/navigate` | 447 of 450 | `refreshHud` on what it returns (1) | stays at 448. Counted first. If it would pass, `refreshHud` and `hudValues` move to `hud`'s `read-path.ts`, which `navigate` calls |
| `shell/turn` (new) | none | `turnOf`, the watch, the lock, the turn screen | budget 150, about 110, over `page` and under `start` |
| `shell/full-gate` (new) | none | the gate, the back card, the Home Screen tip | budget 150, about 120, over `page` and under `start` |
| `shell/first-steps` (new) | none | the cards before the first screen, in their order, moved out of `start` with the two new ones | budget 80, about 50, under `start` |
| `shell/page` | 516 of 550 | the title follows the language (about 4); the bar's opening from `start` (about 18); the softer card stands down for a named way (2) | stays, about 540 |
| `shell/strip` | 97 of 100 | the two cards count as a question (1) | stays at 98 |
| `shell/root` | 312 of 350 | mounts the two cards and the switch (about 8) | stays |
| `shell/host` | 274 of 450 | `device`, `film.choice` (about 10) | stays |
| `shell/start` | 699 of 700 | makes `shown-frame`, `turn` and `full-gate` (about 10); loses the `drawnTick` atom and its set (2) | split first, twice: the block that opens the top bar (about 18 lines) moves into `top-bar`, and the cards before the first screen (about 30 lines) move into `first-steps`. `start` ends near 660 |

## Mockups before any new UI

The design lane (Opus, per `AGENTS.md`) draws each surface at real device sizes and the owner approves it
before its unit starts: 360 by 640, 640 by 360 with the game's box at 640 by 212, the short frames 640 by 212
and 640 by 183, 810 by 1080, 1080 by 810 and 1280 by 720. Each is drawn in English and Spanish, and where
words may not fit in the longest of the six languages, at Bigger text 2, with the dyslexia letters and with
More contrast.

1. **A `words` chip:** one line, two lines, beside Pause, and three chips in one slot. With the flag it is
   drawn twice, with its label and without, for the owner to pick.
2. **The on-screen stick with one axis,** at each size level, with the keys strip, the touch legend and the
   Controls row for it.
3. **A day in town and Find the way** with the shell's chips in place of their own: the goal, the map, and the
   baker's line in a slot. Both pages change from the pages approved for step 14. The upright phone is drawn
   with the uncovered rectangle outlined, the band and the action buttons' column, in reach and out of reach,
   so the owner sees what each costs.
4. **A saved frame:** Whole screen beside Game only (a video's frame, with the chips where the replay shows
   them and the buttons' room empty), for a phone held upright with edges above and below the
   picture, a phone held sideways and a computer, each beside the replay it came from. One frame holds a
   caption and the red edge. One is a pixel-art game's, grown. A list beside them says what is left out
   (decisions 13 to 15).
5. **The switch** beside the save buttons in the replay, at 640 by 183 as well, in English and Spanish, and the
   other way (asked after the camera is pressed) for the owner to pick. It shows which choice is on at first
   and that it is kept.
6. **The action buttons on touch:** two and "…" for a thing with five actions, a button whose words wrap, and
   one and "…" in the short box, sideways and upright.
7. **The "Turn your device" screen:** to sideways and to upright, the turning phone as a strip of frames and
   the still one for Less motion, each with its "My device can't turn" button (decision 16).
8. **Full screen:** the gate for touch and for a mouse, the gate standing in for "Click to try", the gate in a
   540 px frame as on the Site, the "Back to full screen" card over play and over a menu, and the Home Screen
   tip on an iPhone with its line about starting fresh.

Units G-1a, G-3a, G-4a and G-5a draw nothing new and wait for no mockup.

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

No example sets `orientations` or `fullscreen` in this step: each plays both ways today, and the Site shows
each in a frame. The test game gains a second manifest that sets both, for the journeys.

**A day in town's saves.** Its state gains the goal's message name, so a save made by an earlier preview does
not fit. The example raises its `version` and adds a step with `addVersionStep` that works the name out from
the old save's goal, and a test loads a save made at the pin before. If #123 has not merged when G-E starts,
the change goes into #123 and no step is needed, since no player has a save.

Each example's recorded play is recorded again where its state changed, with the reason in the pull request.
Each readme names the feature it now shows. The `find-an-example` skill's index gains the five features.

## Units

| Unit | Repo | Waits on | Output | Criteria |
|---|---|---|---|---|
| G-1a | Framework: 2d, shell | this spec | `uncoveredView2D`, the stage's `uncovered`, `uncovered-view` with the band, the test API's `uncovered` | G1 to G8 |
| G-M | mockup, design lane | this spec | the eight surfaces above, and the owner's approval of each | the owner's word |
| G-B | Framework: shell | G-M (mockup 6) | two and "…" on touch, the button's width, the fixed row | G9 to G13 |
| G-1b | Framework: shell | G-1a, G-B | the action buttons' row counts | G14 |
| G-2 | Framework: shell, tools | G-M (mockup 1) | the `words` chip, `gaps`, `choices`, `icon`, the flag, the chips' role, the top bar's name | G15 to G21 |
| G-3a | Framework: core | this spec | `axis` in the schema, `stickDirections`, the zero before the pick | G22 to G24 |
| G-3b | Framework: shell | G-3a, G-M (mockup 2) | kept bindings, the words, the legend, the on-screen stick | G25 to G29 |
| G-4a | Framework: shell, a spike that is not merged | this spec | `shown-frame` and `paintLayer` on a branch, compared with the browser's own screenshot in Chromium and WebKit; one try of the SVG image in today's Safari; its findings go into G-4's pull request | G30 |
| G-4 | Framework: shell | G-4a, G-M (mockups 4 and 5) | `shown-frame`, the clock, `film-layer`, `save-choice`, the marks, the hidden buttons, the order of a frame, the sizes | G31 to G46 |
| G-5a | Framework: core, tools | this spec | `orientations` and `fullscreen` in the manifest, the checks | G47, G48 |
| G-5b | Framework: shell | G-5a, G-M (mockup 7) | `turn`: the rule, the lock, the screen and its button | G49 to G53 |
| G-5c | Framework: shell | G-5a, G-M (mockup 8) | `full-gate`, `first-steps`: the gate, the back card, the tip, the order | G54 to G60 |
| G-E | Examples | G-1a to G-4 published as preview packages | the migration above | G61 to G63 |
| G-S | Site | G-E merged | the five preview rows at the new pin; each frame may go full screen | G64 |

G-1a, G-M, G-3a, G-4a and G-5a can start together. G-4 does not wait on G-2: the chips that exist today prove
the film. G-5b and G-5c do not wait on each other. Each unit ends with the feature map, the READMEs of the
packages it changed, and the roadmap and queue rows brought up to date. If G-4a shows a browser cannot paint a
part faithfully, the part is named in G-4's pull request with what the file shows in its place, and the owner
sees it in mockup 4 before G-4 starts.

## Acceptance criteria

Each is a named test, a measured number or a picture a reviewer reads.

**The uncovered rectangle (G-1a)**

- G1. `uncoveredBox` unit tests, in the safe box's pixels: the answer overlaps no counted box and lies 8 px or
  more from each, with a stick and an arc at each of the three size levels in each box shape. On a 640 by 212
  box it is the room between the stick and the buttons. On a 360 by 640 box it is the room under the band and
  above the controls. With no box that counts it is the search area.
- G2. The answer lies inside the canvas as shown: for a pixel-art game with bars beside its picture, and in a
  replay, where it ends above the bar. When nothing of 44 px either way fits, the answer is the search area.
- G3. The same boxes in any order give the same answer. A test for each step of the tie order holds two
  rectangles equal up to that step and names the one answered.
- G4. A control moved in the touch editor to the middle of the bottom edge changes the answer, and it still
  overlaps nothing.
- G5. A browser journey on the test game reads `view().uncovered` and every `.pad` and standing `.chip` box at
  the three sizes, upright and sideways: none overlaps. After Help with buttons goes from 0 to 2 the rectangle
  is smaller and still overlaps none. With `?touch` off on a computer the rectangle reaches the search area's
  bottom. A gamepad button pressed on a phone hides the controls and the rectangle grows on the next frame.
  The journey's game has no temporary bar, since one is never kept clear of.
- G6. A chip that comes and goes on the first row of the HUD does not change the rectangle, and neither does a
  `words` chip that fills there. A chip that starts a second row changes it once, and so does a change to
  Spanish at Bigger text 2 that wraps a chip lower than Pause. A temporary bar that shows and hides does not
  change it, also when it pushes a neighbour onto a second row, and the boxes are measured once after it hides.
- G7. In a replay the band covers the cross and the two save buttons. Without a shell
  `uncoveredView2D()` equals `view2D()`. A replay recorded at 640 by 360 with touch controls plays at 1280 by
  720 with none to the same hash.
- G8. `uncoveredBox` answers twenty boxes in under 1 ms, the middle of 1000 runs. Over 600 frames of play in
  which no measured box changes, it is called no times.

**The action buttons on touch (G-B, G-1b)**

- G9. On touch at 1280 by 720, a thing with five actions shows the first two and "…". "…" shows the third and
  fourth with the third lit, then the fifth alone, then the first two. A thing with two actions shows no "…".
- G10. No button changes place as the thing in reach changes from one action to two to five.
- G11. In the longest of the six languages at Bigger text 2 a button is 88 to 120 px wide and at most two
  lines. A button is 48 px tall where two lines fit in that, as in a 640 by 360 box at the first text size. It
  is taller in a box 900 px wide or more, as on a tablet held sideways, and at Bigger text. In every box and at
  every text size the row is as tall as the measuring button, read from the page, and no button's box leaves
  the row: the test compares with that height and with no fixed number but the least, 48 px. The measuring
  button has the side padding and least width of a touch action button. The measuring button is on the page
  with nothing in reach, is not in the accessibility tree, takes no focus and is not seen. A screen reader's
  name for a button is its full words.
- G12. At 640 by 183, where two and "…" do not fit, one and "…" show. Each matches the approved mockup.
- G13. With keys and with a gamepad the row shows the same pictures as before.
- G14. On touch, in a game with a `use` action, the rectangle is the same with a thing in reach and with none,
  sideways and upright, and no action button overlaps it for a thing with one, two and five actions, also with
  a two-line button at Bigger text 2. In a game
  with no `use` action no room is kept. With keys, no room is kept.

**Words on the HUD (G-2)**

- G15. A `words` item whose value is `baker` shows "Goal: Help the baker" in `en` and its Spanish in `es`. A
  change of language shows the other with the same state hash before and after.
- G16. `gaps` fills `{count}` from the state, and 12500 reads `12,500` in `en` and `12.500` in `es`.
- G17. An empty value draws no chip, and the HUD's other chips take its room.
- G18. `automata check` names a `choices` word missing in one language, a `gaps` or `choices` on an item that
  is not `words`, and an `icon` that is not in the set, each with its file, line and fix.
- G19. In the browser's accessibility tree every `text` chip is a group named by its label and its value, a
  `words` chip by its label and its translated words, and one with an icon still by its label. The icon is not
  in the tree. The words are said once more when they change.
- G20. At 640 by 212 and 640 by 183, in the longest of the six languages at Bigger text 2 with the dyslexia
  letters, the chip is at most two lines, its words are whole, it does not overlap Pause or another chip, and
  it matches the approved mockup. Its colours pass the contrast rule the theme tests use, at each contrast level
  and in each palette.
- G21. The top bar's title is the game's own Spanish `gameName` in Spanish and changes with the language while
  a game runs. A game with no `gameName` message shows the name in `automata.json`.

**A stick with one axis: core (G-3a)**

- G22. With `"axis": "horizontal"`, a push up and to the right from keys, a gamepad's stick, the d-pad, a
  scroll and touch each records a push with 0 up or down. With the gamepad's stick held straight up and the
  right key held, the push recorded is the key's, to the right. A vertical stick's two keys record up and down.
  A stick with no axis records what it did before.
- G23. A recorded play with an axis stick replays to the same hash, and its recorded inputs hold no push off
  the axis.
- G24. `controlsSchema` refuses four keys on an axis stick in `keys`, in a player's `keys` and in a layout's
  `keys`, an `axis` on a button, and an unknown `axis`. `automata check` reports each with its file, line and
  fix.

**A stick with one axis: shell (G-3b)**

- G25. Kept bindings with four keys for a stick that now has an axis load as the axis's two.
- G26. The Controls row and the keys strip read "Left A, right D", and "Left and right arrows" on the arrow
  keys, in the six languages. Neither names up or down.
- G27. On touch the knob stays on the axis while a finger circles the stick, and the push at the stick's edge
  is 1. The legend shows the arrow. Both match the approved mockup.
- G28. Keyboard-only and gamepad-only walks of the Controls screen: a button rebound to the axis stick's left
  key swaps with it, and the stick's row and the keys strip show the new key. Reset puts both back. The
  stick's row takes no press of its own, as today.
- G29. The test game, the starter and every example with a stick that goes both ways show the same pictures as
  before.

**Saved pictures and videos (G-4a, G-4)**

- G30. The spike, which is not merged, saves a Whole screen picture of G45's scene and compares it with the
  browser's own screenshot of the frame, in Chromium and in WebKit. It reports the share of pixels that differ,
  which G45 takes as its bound, lists what the painter cannot draw, and says whether today's Safari still
  makes a canvas unreadable after an SVG image of the page is drawn on it.
- G31. A picture saved twice while the replay is paused leaves the state's tick, the viewer's place and the
  state hash as they were. Its HUD shows the viewer's tick. Saved while the replay plays, the replay plays on.
- G32. A Whole screen picture of the test game holds its HUD chips where the replay showed them, and a chip
  that stands over an edge beside the picture. It holds nothing of the cross, the save buttons, the switch or
  the replay bar.
- G33. A Game only picture has the pixels of the bare canvas, and a Game only video's frames do. Neither holds
  a chip.
- G34. A Whole screen video of a replay whose HUD counts time shows a different time in two frames taken 3 s
  apart, and each frame's time is the time of the tick that frame shows.
- G35. A chip that grows wider at one tick is in its new place in that tick's frame, not the frame after.
- G36. A signpost's words are in the frames of the ticks it showed for, and in no other. A temporary bar is in
  the frames from its change to 120 ticks after, and no frame holds it half faded. The first frame holds no bar
  that the seek to the first tick alone would have shown. A caption is in the 240 frames from its cue's tick.
  All are in the same frames when the same replay is saved with the encoder slowed to a quarter.
- G37. The same replay saved twice with the same settings gives the same pixels in three frames taken from
  each, one of them during a shake. A save started within 0.3 s of a live shake, flash and caption gives those
  same frames, and none of the three is in its first frame.
- G38. Saved in Spanish at Bigger text 2 the chips are in Spanish at that size. Saved again in English they are
  in English. The state hash at the end is the same.
- G39. While a video is made a screen reader's live regions say nothing from the HUD, a sign or a caption,
  `access.say` is not called through, and no sound, tone or rumble plays. The saving bar and Stop are read as
  today. When it ends the replay's temporary bars are as they were shown, and so is its moment. In a round
  with two signs, a save started while the first shows, with a death's darkening, and run to its end leaves
  the first sign and the darkening showing for the ticks they have left, not the second sign. The same holds
  when the save is stopped half-way. The restored sign may be read once more by a screen reader when its
  `aria-hidden` lifts; that is expected. A
  save started with Enter on the film camera ends with the focus on that button.
- G40. A notice that is up is in a picture. Put up while a video is made, it is in none of its frames.
- G41. Sizes. A game that is not pixel art: Game only is the canvas's size, as today, and Whole screen is the
  frame at the canvas's density. A 320 by 180 pixel-art game with `"grows": "none"` is put in a box the test
  pins so that the replay shows it at 4 times, which the test reads from `view().scale` first (a 1280 by 720
  box shows it at 3, since the bar takes a row). Game only then saves a 1280 by 720 picture and a 1280 by 720
  video with sharp pixels, and in Whole screen its chips are the size they are on the screen against the
  picture. In a box pinned to show it at 12 times, both are 1920 by 1080. A video's width and height are even.
  The game's box made smaller while a video is made stops the save, and nothing is saved.
- G42. The switch is Whole screen at first and is kept after the page is loaded again. It is reached and
  changed by touch, keys and a gamepad, and named for a screen reader. It matches the approved mockup in
  English and Spanish at 640 by 183.
- G43. With the page hidden for 5 s while a video is made, no frame is made in that time, and the file holds
  every tick once.
- G44. A video keeps its frame count and its sound. The time a 30 s video takes to save as Whole screen and as
  Game only is measured on the owner's devices and reported.
- G45. A test that is merged with G-4 saves a Whole screen picture of one scene and compares it with the
  browser's own screenshot of the frame, in Chromium and in WebKit: a text chip, a count, a bar, the amber
  temporary bar at More contrast, a signpost, a caption and the red edge. Every part is within 2 px in place
  and size, the share of pixels that differ is under the bound G30 reported, and no `sr-only` word is in the
  picture. It runs with the browser journeys, so a later change to a part in the frame is caught.
- G46. In a box under 600 px wide with a chip in the top-middle slot, a video's frame and a picture of the
  same tick have the same chip boxes, and `view().uncovered` is the same before, during and after the save.
  In a replay the band covers the cross, the two save buttons and the switch, also while a video is made. The
  "Picture saved" sign is in no file. The search area does not change when the saving bar takes the replay
  bar's place. This changes a test on purpose: `save-replay.spec.ts` asserts today that `.film-buttons` and
  the cross are gone from the page while a video is made. It now asserts that they are hidden: not seen, with
  no focus and not in the accessibility tree. The comment above the cross in `Hud.svelte` ("Put away while a
  video of the replay is made") is brought up to date.

**The ways a game is held, and full screen (G-5a, G-5b, G-5c)**

- G47. `manifestSchema` refuses an unknown `orientations` and an unknown `fullscreen`, and `automata check`
  names each with its file, line and fix. With both left out every game in the three repositories loads and
  plays as before.
- G48. `automata check` names a game that requires full screen or names a way, and whose page has no Home
  Screen tags, with the file and the lines to add. It names a game that sets neither and still has them, and
  one whose manifest names another way. The starter, which sets neither, has no such tags, passes, and opens
  from the Home Screen as before.
- G49. `turnOf` unit tests: a landscape game on a touch device held upright answers "turn it". It answers
  "fine" with a mouse, in a frame that is not full screen, while the lock holds, held the right way, for a
  game that names `both`, and after "My device can't turn" was pressed.
- G50. On an emulated phone held upright, a landscape game shows the turn screen before its first screen, and
  again when turned back in play. The state's tick does not move over 60 frames under it. When the device is
  turned the screen goes and play goes on, through the resume count where the flow has one. The softer card
  never shows for this game, and shows as before for a game that names no way.
- G51. With a lock that is granted, going into full screen asks for the game's way, no turn screen shows, and
  leaving unlocks. With a lock that is refused the turn screen shows.
- G52. The phone turns in the picture, and under Less motion nothing on the screen is animated. In the six
  languages at Bigger text 2 at 360 by 640 and 640 by 360 nothing leaves the safe box. It matches the approved
  mockup.
- G53. The turn screen is an `alertdialog` named by its words and is read once. No part under it takes the
  focus, a press or a key. When it goes, the focus is where it was. "My device can't turn" has the focus when
  the screen shows, and a tap, Enter and a gamepad's press each close the screen. Play then goes on with the
  game fitted to the screen as held, the screen does not come back on that visit, and the lock is not asked
  for.
- G54. A game that requires full screen shows the gate before anything else. A tap goes into full screen
  through the page's door, and a controls strip placed outside the game is still in view. Enter presses it.
  With "Click to try" on, one press does both.
- G55. Leaving full screen by Escape and by the top bar's button stops the state's tick and shows "Back to full
  screen". Its press goes back in and play goes on. Over a menu, the menu is where it was. Both match the
  approved mockup.
- G56. Where full screen is not possible there is no gate and play starts. In Safari on an iPhone, for a game
  that requires full screen and has no save on the device, the tip shows once. It does not show on the second
  visit, with a save on the device, from the Home Screen, in a frame, for a game that only names a way, or on
  an iPad, which gets the gate.
- G57. A request the browser refuses, as after a gamepad's press, lets play go on, and the gate does not show
  again that visit.
- G58. In an online round of two, one player's turn screen or back card does not stop the other's ticks. That
  player's presses are empty and they are marked away, and they play again when the card goes.
- G59. A replay that was playing pauses under either card and plays again after. A video being made when the
  device is turned stops, nothing is saved, and the card shows. No pixel of either card is in a file.
- G60. The cards before the first screen come one at a time in the order of section 6, and none shows in play.
  A game that sets neither field shows the same first screens as before. Under `automata dev` the gate does not
  show and the console says so once.

**The examples and the Site (G-E, G-S)**

- G61. `caption.ts`, `caption.css`, the copied 104 and 24 in `layout.ts` and every `stickKeys` message are
  gone. A search of the Examples finds no `.hud` or `.slot` selector and no `safe-bottom` read.
- G62. Each example's Node test replays to the same hash and loads a mid-play save. A day in town loads a save
  made at the pin before. Each harness case passes by touch, keys and gamepad at the three sizes, with Help with
  buttons at 0 and at 2, in `en` and `es`.
- G63. A Whole screen video saved from A day in town on the second day holds the baker's line that remembers.
  Each example's real screenshots at every size are shown to the owner inline and match the mockups.
- G64. Each Site preview row loads its example and passes the Site's own checks, and its frame may go full
  screen.

## Feature map rows

Added to `docs/superpowers/features.md` under **Game pieces**, each with its test file and test name when its
unit merges: read the uncovered part of the screen; keep clear of bigger and moved controls; keep one band for
the HUD's top row; show two actions and "…" on touch; keep room for the action buttons on touch; show a HUD
word in the player's language; fill a HUD word's gaps; check a HUD word in every language; name the game in the
player's language on the top bar; limit a stick to one axis; name only the keys an axis stick uses; save the
whole screen or the game alone; show each tick's own HUD, signs, captions and effects in a saved video; save a
picture without moving the replay; grow a pixel-art game's saved file; stay silent while a file is made; name
the ways a game is held; ask to turn the device; lock the way where the browser allows; require full screen;
go back to full screen; tip the Home Screen where full screen is not possible.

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
each new folder and Bigger text 2 in the 212 px box, as `REVIEW.md` asks. Some things no emulation proves, and
they are tried in the owner's walk on real devices: a screen reader, a thumb on the axis stick, the time a
video takes to save, the lock on an Android phone, full screen from a gamepad, and on an iPhone the Home Screen
and the turn screen, in Safari and from the Home Screen, since no lock holds there. Examples and Site run their
own roots' checks. A check that could not run is reported as not run.

## Boundaries

- **Words drawn on the canvas.** `drawText2D` uses the system's font, not the shell's Noto Sans, and a game's
  `draw` has no way to ask for a word in the player's language: the examples read the page's `lang` and import
  their own JSON. Row 14-canvas-words in the roadmap, proposed and not yet approved.
- **Words over a thing in the world.** Step 14b (decision 4).
- **On-screen controls and menus in a replay,** and so in a file. Decision 13 (b), a row of its own if the
  owner asks.
- **Plural forms in a HUD message.** They need `automata check` to read a message with forms, which it calls
  missing today. A row of its own when a game needs one.
- **Rebinding a stick's keys from its own row.** New UI, with a mockup, when it is asked for.
- **A drop shadow and a blur in a saved file.** The painter draws neither. The edges beside the picture are the
  background colour.
- **An uncovered rectangle for 3D.** Row 15 gives its own, in the units a 3D camera needs.
- **A way to hold for each level or screen.** One game, one answer.
- **Locking the way outside full screen.** No browser allows it.
- **A recording that keeps its settings.** Decision 7.
- **The goal chip, markers and arrow of row 14-goal.** Step 14a. Its `goal` item replaces A day in town's
  `words` chip only if the owner asks.

## Calls made in writing (the owner may overrule any)

1. **The frame of a Whole screen file is the game's box above the replay bar's row,** not the picture alone, so
   a chip that stands over an edge is in the file. Mockup 4 shows it.
2. **The switch stands beside the save buttons, starts at Whole screen and is kept on the device.** Mockup 5
   draws the other way too.
3. **Pixel art is grown under both choices of the switch,** so a Game only file is not a quarter the size of
   the Whole screen one.
4. **A save stops when the game's box changes size,** and nothing is saved.
5. **Saving waits while the page is hidden.**
6. **While a file is made a temporary bar and a caption run on ticks:** 120 and 240. In play they keep their
   clocks.
7. **The film paints from the page,** not from a second layout of its own.
8. **`orientations` and `fullscreen` are in `automata.json`,** beside `grows`, and not in the page file, which
   holds what one page may switch off.
9. **A game that names its way never shows the softer card.** `turnSideways` in the page file then does
   nothing for it. **"My device can't turn" holds for the visit,** as "Play upright anyway" does.
10. **The ways to hold apply only when the game has the screen:** not in a frame until the frame is in full
    screen.
11. **Play stops under either card with a pause holder,** not with the pause menu, so it goes on when the card
    goes.
12. **A refused full screen never blocks play,** so a gamepad alone can still start a game.
13. **With "Click to try" on, the gate stands in for it.** One press.
14. **Under `automata dev` the gate does not show.**
15. **A touch action button is at most 120 px wide,** and its words wrap. Mockup 6 may change the number, and
    the row that counts follows it.
16. **Where two actions and "…" do not fit, one and "…" show,** as the least bar does today.
17. **The band ends at Pause's bottom edge** while no chip stands lower.
18. **`choices` is optional.** Without it a misspelt message name shows as its name, as every word does.
19. **With an icon the label is spoken and not drawn,** unless the owner picks the other drawing in mockup 1.
20. **The axis is applied in core's reader, to each source before the pick.**
21. **The on-screen stick keeps its ring and its place.** Only its knob and two arrowheads change.
22. **The top bar's name is folded in.**
23. **The replay's buttons are hidden, not removed, while a video is made.**
24. **The action buttons' row is as tall as a two-line button** at the text size on, and is measured from a
    hidden button that is always on the page. A button gains no padding above or below.

Two calls were made by the coordinator under the owner's instruction of 2026-12-19 to go with the recommended
answers. They are not owner cards.

25. **The Home Screen tip shows only while the device holds no save for the game,** and its words say the game
    starts fresh there.
26. **The Home Screen tags and `manifest.webmanifest` are only in a game that sets `orientations` or
    `fullscreen`.** The starter has neither, and `automata check` names ones left behind.
27. **The Home Screen tip is only for a game that requires full screen.**
28. **The lock is written as Android's alone,** and an iPhone is covered by the turn screen.
29. **After a video the replay's sign, fade and darkening are handed to the page again,** read from the parts
    that hold them when the video starts; after any save the focus goes back to the film camera button.
30. **The uncovered rectangle's search area comes from the stage's last fit,** not from the bar on the page.

## Risks

- **The painter and the page drift.** It now paints every part in the frame, so a new style it does not know
  would be on the screen and not in the file. G45's comparison with the browser's own screenshot is a merged
  test, so it runs for the reference scene on every later change to a part in the frame.
- **WebKit.** The film already works around two WebKit faults, and the whole screen asks more of the painter
  than the HUD alone did. G-4a proves the painter and the order of a frame there before G-4 starts, and is not
  merged.
- **Saving takes longer.** A tick where the page changed waits a whole frame of the screen. A HUD that counts
  time changes once a second. A shake changes every tick for half a second. G44 measures it.
- **A bigger file.** A Whole screen file of a phone held upright is the whole tall box. A pixel-art game shown
  at 4 times saves sixteen times the pixels. The bit rate follows the size.
- **The clock.** A part that shows the round and still reads the page's own timer would give two different
  videos. G37 saves twice and compares, and each new timed part in the frame is added to it.
- **Full screen needs a press the browser counts.** Browsers differ, above all for gamepads and frames. A
  refused request never blocks play, and the owner's walk tries each device.
- **The lock.** It is granted on Android alone, and only in full screen or installed. Everywhere else, and on
  every iPhone and iPad, the turn screen is the whole feature. A player whose device cannot turn has the
  button, and presses it once a visit.
- **Safari on iPhone** has no full screen for a page and reports how it is held in its own way. The rule falls
  back to the window's shape, and the tip is all a game can offer there.
- **A game on the Home Screen keeps its own saves.** WebKit gives it storage apart from Safari's. So a player
  who adds the game there starts with none, and one who goes back to Safari finds the old ones. The tip shows
  only to a player with no save and says so. Carrying saves across is not part of this step.
- **Tight parts.** `touch` (459 of 460), `start` (699 of 700), `navigate` (447 of 450), `replay`, `banner`,
  `strip`, `hint-place` and `hud` have almost no room. Each unit counts first and splits as planned before it
  adds a line.
- **Two approved behaviours change:** the action buttons on touch (part 49) and what a saved file holds. Both
  are the owner's cards, and each is drawn as a mockup first.
- **Changed example pages.** The baker's line moves from over the baker to a HUD slot. The owner sees it as a
  mockup first.
- **Kept bindings.** A player who rebound a four-way stick in an example that now has an axis keeps only that
  axis's two keys.
- **Chips gain a role.** A screen reader that read nothing for a text chip now reads a group.
- **Words in five languages are drafts** until a native read. The fit tests catch a word that leaves its row.
