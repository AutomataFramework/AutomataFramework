# Roadmap step 10a: game helpers, their UI pieces, and the framework's own code moved onto them

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. The slice is built the kit's way: the
Gauntlet loop first, the slice end last. The build is three units, one pull request each, in three repos, then five
slice-end units (table under "Units"). Staged because the units wait on each other and on step 10c, which the owner moved ahead of this build (card, 2026-12-16 02:57 UTC: "Yes, build 10c first").
Spec and plan: this plan session, Fable 5.2, medium. Plan audit: Opus 5.5, medium, a fresh thread. Slice lead: Fable
5.2, medium. Builders, fixes and critics: Opus 5.5, medium. The one review of each lane 2 unit: Fable 5.2, medium. The
owner's 2026-12-01 17:21 UTC rule covers the merges. The build starts while step 9 wraps up (owner, 2026-12-09 14:03
UTC, and 2026-12-16 02:05 UTC: "start 10 while we wrap up 9"), when a writer place is free.

Sources: `docs/superpowers/queue.md` rows 10a, 10a-g, 10a-u and 10a-r; the owner's words of 2026-12-09 05:16 UTC
("utility classes", "Game helpers including UI"), 05:17 UTC ("We'll refactor to use the utilities; I like the DRY
principle and KISS"), 05:41 UTC (the pushdown automaton), 05:47 UTC ("There's hierarchy and concurrency too") and
05:50 to 05:52 UTC (KISS, DRY, YAGNI, SOLID, separation of concerns); 2026-12-02 04:55 UTC (full words) and 13:06 UTC
(name the dimension); 2026-12-08 13:10 UTC (a mockup before new UI); Game Programming Patterns, "State"
(https://gameprogrammingpatterns.com/state.html), "Update Method", "Event Queue", "Object Pool" and "Data Locality";
`owner-rules.md`; `REVIEW.md`; the skills `staged-path`, `gauntlet`, `build`, `review`, `visual-check`, `release`;
step 9's spec as the model. Read at `main` 1e54b02, 2026-12-16T02:13Z. Graphify's index is at the same commit
(1e54b02), so its answers are used as they are; where a hand-written sum is not a symbol (a clamp written out, a
`Math.hypot`), a search of the files is named under "Reaches".

Mockup: https://claude.ai/artifact/7ytoGS2FdjPYxkGLvirs3T (source `/mnt/project-files/step-10a-mockup/index.html`),
posted to the owner 2026-12-16 02:12 UTC with card D1.

## Product decisions

| # | Decision | State |
|---|---|---|
| D1 | The new UI pieces as drawn in the mockup: a marker on a thing you can use, everything you can do nearby as buttons by the thumb (tap one; with keys or a pad, Use does the lit one and Next lights the next), the ring that fills while you hold, the HUD's count of pictures (hearts), time and number words, and the example "Little helpers". Card: "Yes, build all as drawn" (recommended) / "Only hint, list and ring now" / "No new UI in this step" / "Change something" | **answered**: the owner chose "Yes, build this" on the card "Build things-you-can-use as drawn now, with hold Next on the ring?", 2026-12-16 03:22 UTC, on the drawing with the phone views filled edge to edge, a full set of game buttons, Use and Next, and hold Next. First asked 2026-12-16 02:12 UTC; the owner typed 02:16 UTC, on two hints drawn side by side: "we need a more scalable approach to this"; redrawn as one list and asked again 02:20 UTC; the owner typed 02:21 UTC, on touch's own button that opened the list: "Touch should be like gamepad and keyboard, you just select the option"; redrawn with the same list for touch and asked again 02:23 UTC; the owner typed 02:23 UTC: "Can we also add a state where there's two interact objects right by each other, so you can switch which object you want to interact with?"; a board with two things and a Switch button was added and asked again 02:27 UTC; the owner chose "Yes, all of it" 02:30 UTC; the owner typed 02:43 UTC: "audit the screens, some look like shit" (the list covered the thing and the player on a sideways phone) and 02:45 UTC: "Remember, touch is first class control here, do what works the best for touch screen mobile, then adapt the rest; get creative"; redrawn touch first (buttons by the thumb, tap the other thing to switch) and asked again 02:49 UTC; the owner typed 02:51 UTC: "Well let's discuss first, are we doing this the one elegant and intuitive way possible?"; told no (a key for each action, More and Switch were three ways to choose) and offered one way, which the owner chose on a card 02:52 UTC: "Yes, Use and Next"; the owner typed 02:56 UTC, on the small phone view: "we want to have it where it fills the entire screen, should we bump that up to happen before now?" and chose "Yes, build 10c first" 02:57 UTC; 02:58 UTC: "design this around multiple action buttons"; 03:15 UTC: "how will we handle tab to switch selection vs tab to switch interact target", answered on a card 03:18 UTC: "Tap Next, hold Next" |
| D2 | The quality bar | not asked: "the plan's checks and the mockup", the owner's answer for steps 5 to 9 |
| D3 | New line-budget parts (core `helpers`, shell `hints` and `hud`) | not asked: the owner's rule of 2026-12-09 14:23 UTC ("Everywhere, if it goes over budget split it, do not ask me") |

## Outcome

A game, and the framework itself, stop writing the same small sums by hand. Core gains a short set of well-named,
deterministic helpers (numbers, 2D vectors, ease curves, tick timers, more seeded dice, how long a button is held, and
one stack-of-states machine). The shell gains three small pieces a player sees (the hint, the ring, the count of
pictures) and one place for time and number words. Then core, the shell, 2d, the starter, the test game and the
examples use them wherever they repeat the work today, with no change a player can see. One new example, "Little
helpers", uses every helper once.

Only helpers with a user today are built (YAGNI; row 10a's own words). Each kept helper names its users under
"Reaches"; each dropped candidate is named under "Boundaries" with the row that would add it.

## The helpers (what each part may read from the others; names are fixed here)

Core, all exported from `@automataframework/core`, all Node-safe, none reading a clock or `Math.random`:

- **Numbers** (`maths/numbers.ts`): `clamp(value, least = 0, most = 1)`, `lerp(from, to, share)`,
  `inverseLerp(from, to, value)` (0 when `from` equals `to`; not clamped).
- **Ease curves** (`maths/eases.ts`): `eases`, a record of `linear`, `inQuad`, `outQuad`, `inOutQuad`, `inCubic`,
  `outCubic`, `inOutCubic` and `outBack` (anime.js's names, so screens and games say the same words; core does not
  import anime.js); `type EaseName`; `ease(name, share)` clamps `share` to 0..1 first; `tween(from, to, share, name =
  'linear')` is `lerp(from, to, ease(name, share))`. Polynomials only: no `sin`, `cos`, `pow` or `exp`, whose last
  digit may differ between browser engines and would split a replay.
- **2D vectors** (`maths/vector-2d.ts`): `type Vector2D = { x: number; y: number }` (the fields of `position2D`);
  `add2D`, `subtract2D`, `scale2D`, `lerp2D`, `normalize2D` (a zero vector stays zero), `clampLength2D(vector, most)`,
  `moveToward2D(from, to, step)` (never past `to`), each returning a vector and each taking a last, optional `into` to
  write in place (Data Locality: no new object a tick where the caller gives one); `length2D`, `distance2D`. Lengths
  use `Math.sqrt(x * x + y * y)`, never `Math.hypot` (same reason as the eases).
- **Timers** (`timers/timers.ts`; Update Method: counted in ticks, never the wall clock): `ticksPerSecond` (60),
  `ticksFromSeconds(seconds)` (rounded), `secondsFromTicks(ticks)`; a timer is one number, the tick it ends at, kept by
  the game wherever it keeps anything (the state, a trait), so saves and replays hold it with no new machinery:
  `timerAfter(state, ticks)` gives that number, `timerDone(state, timer)`, `timerLeft(state, timer)` (ticks, never under
  0), `timerShare(state, timer, length)` (0 at the start up to 1 at the end, for a bar or a tween). A cooldown is the
  same timer: ready when `timerDone`, started again with `timerAfter`. These read only `state.tick`.
- **Dice** (`game/random.ts`, on the one `random`, never a second generator): `randomInteger(state, least, most)`
  (both ends included), `randomPick(state, list)` (`undefined` for an empty list), `chance(state, share)`. Each draws
  `random` exactly once.
- **Held** (`game/game.ts`): `heldTicks(action, player = 0)`: the ticks the action has been down, 0 when it is up
  (core already counts them for `takePress`).
- **State machine** (`state-machine/state-machine.ts`; State, "Pushdown Automata"): `stateMachine(states)` takes a
  record of states by name, each `{ parent?, enter?, update?, leave?, handle? }`, and gives `push`, `pop`, `popTo`,
  `replace`, `update`, `handle`, `top` and `isIn`, each taking the stack first. **The stack is a plain list of state
  names the caller owns** and the machine changes in place: a game keeps it in its state or a trait (so saves, hashes
  and replays hold it), the shell keeps it in a closure.
  - `push(stack, name, subject)` enters `name` on top; the state under it is paused (it stops updating, nothing is
    called on it). `pop(stack, subject)` leaves the top and the one under it carries on; popping the last state is
    refused (`false`): a thing is always in some state. `replace(stack, name, subject)` leaves the top and enters
    `name`. `popTo(stack, name, subject)` pops until `name` is on top, `false` if it is not in the stack.
  - `update(stack, subject)` runs the top state's `update`, after its parents' (outermost first). Only the top and
    its parents run.
  - Hierarchy: `handle(stack, event, subject)` offers the event to the top state, then its parent, and so on up,
    and stops at the first `handle` that returns true. `isIn(stack, name)` is true when the top is `name` or has it
    as a parent at any depth. `enter` and `leave` run for the named state only, never its parents.
  - Concurrency is two machines side by side, each with its own stack on the same thing (how it moves, what it
    holds). It needs no call of its own; the tests and the example show it.
  - A state name that is not in the record, and a parent chain that loops, throw one plain sentence that names the
    state and lists the ones there are (a mistake in a game's code, found the first time it runs).
- **Hints** (`hints/hints.ts`; Event Queue, as `popup` is). Touch first (owner, 2026-12-16 02:45 UTC: "touch is
  first class control here, do what works the best for touch screen mobile, then adapt the rest"), and one way for
  every device (owner, 02:51 UTC: "are we doing this the one elegant and intuitive way possible?"; card 02:52 UTC:
  "Yes, Use and Next"). A thing you can use gets a marker, everything the player can do nearby is a button by the
  right thumb, and a whole game needs two controls for it, which it names `use` and `next` in its controls file.
  `hint({ label, at, thing?, hold?, lit? })` asks the shell for one such button this tick: `label` is a message name
  (the button's word), `at` a `Vector2D` in the game's own size (where the thing's marker goes), `thing` a message
  name read aloud for the thing (such as `chest`), `hold` a share from 0 to 1 that draws the ring, `lit` true on the
  one that `use` would do now. A game calls it on every tick, once for each thing it can do nearby, in its own
  order: the nearest thing first, each thing's actions together. `takeHints(own)` hands over this tick's list and
  forgets it; at most 32 are kept. It writes only to the context, so the state, hashes and replays do not change.
  **The game keeps the lit one** in its own state, a number (so saves and replays agree): 0 when what is in reach
  changes (`nearestIndex2D(from, places)` in `maths/vector-2d.ts` finds the nearest; -1 for none, on a tie the
  first), one further on each press of `next`, round again; `use` does the lit one (`heldTicks('use')` for a hold).
  **Tap Next, hold Next** (owner, 03:15 UTC: "how will we handle tab to switch selection vs tab to switch interact
  target"; card 03:18 UTC, "Tap Next, hold Next"). A press of `next` lights the next one at once; kept down for
  `nextHoldTicks` (24, 0.4 s) it jumps to the first action of the thing after the one that was lit when the press
  began, so a press that had already rolled on to that thing does not jump twice. One pure helper in `hints/`
  does both for every game: `nextLit(lit, counts, wasPressed('next'), heldTicks('next'))`, `counts` being how many
  actions each thing in reach has, in order. The tick the press goes down (`wasPressed` true; `heldTicks` is 0
  then, criterion 6) it gives the next one; the one tick `heldTicks` equals `nextHoldTicks` it gives the jump; on
  every other tick, down or up, it gives `lit` back (plan audit 1, R2-I1 a). That is all a game reads: it never knows which button was tapped or what the bar shows.
  **Several actions, several things** (owner, 02:16 UTC, on hints drawn side by side over one thing: "we need a
  more scalable approach to this"; 02:23 UTC: "two interact objects right by each other, so you can switch"). Hints
  are one thing when their `at` is the same. Nothing is drawn over a thing but its one marker: filled for the thing
  the lit hint belongs to, a hollow ring for any other. The bar shows the buttons of the lit hint's thing. `next`
  walks every hint in the order asked, so it rolls from one thing's last action to the next thing's first, and held
  it jumps to the next thing: there is no separate control to switch things and none to page.
  **A tap is the same two controls** (so touch needs nothing a game must know about, and a replay holds it). A tap
  or click on a button presses `next` until that button is the lit one, then presses `use`, held while the finger
  is down. A tap on a thing's ring presses `next` until that thing's first hint is lit, and not `use`. A tap on
  "..." (below) presses `next` until the first hint not showing is lit. Each of those presses is `next` down for
  one tick and up for the next, so each is a press of its own to `wasPressed` and none is ever down long enough to
  be a hold: a tap never jumps, however long the finger stays (R2-I1 b). The shell does not count ahead. After
  each press it reads the newest list the game handed over: if the tapped hint (the same `label`, `at` and
  `thing`) is lit, it stops pressing; if it is no longer in the list (the player walked, the things changed), the
  tap ends there and nothing more is sent; after as many presses as the list is long, the same. It sends `use`
  only on a tick whose newest list shows the tapped hint lit, so `use` never lands on an action the player did not
  tap (R2-I1 c). The presses go through the same input a key goes through, and the bar takes no other tap until
  they are done. It drops and adds nothing else: a play's inputs, state and hash do not depend on
  the box the bar was drawn in (plan audit 1, I1).
  **No second touch button.** A control may say `"touch": false` in the controls file (`input/controls.ts`): it gets
  no standing on-screen touch button (`touch-controls/layout.ts` `touchActions` skips it). A game gives it to `use`
  and `next`: on touch the bar is their button.

The shell (not exported to games except through files and the core calls above):

- **`action-hints/`**, a new feature above `controls-banner` (whose pad pictures and key words it reuses): draws
  what `takeHints` gave, criteria 9 to 11.
- **HUD** (`formats/formats.ts`, `hud/`): an item may say `"type": "count"` with `"icon"` (`heart`, `star` or
  `circle`) and `"of"` (a number, or a path into the state); a `text` item may say `"as": "time"` (the value is ticks)
  or `"as": "number"`. Criteria 12 and 13.
- **`words/numbers.ts`**: the one place for `Intl` time, date and number words in the player's language; the saves
  screen's formatters and `played.ts` move onto it.
- **`parts/clock.ts`**: the one `Clock` (`wait(ms, fire)` gives back a way to call it off), used by pop-ups and timed
  screens in place of their two shapes.

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Core, part S10a-1a:

1. **Numbers.** Unit tests: `clamp` at, under and over both ends and with its defaults; `lerp` at 0, 1 and between;
   `inverseLerp` undoes `lerp` for 1,000 seeded triples (core's own `random`, seed fixed), and gives 0 when the ends
   are equal.
2. **Eases.** For every name: `ease(name, 0)` is exactly 0 and `ease(name, 1)` exactly 1; a share under 0 or over 1
   is clamped; `tween` equals `lerp` of the eased share. A unit test reads `packages/core/src/features/maths/` and
   fails on `Math.sin`, `Math.cos`, `Math.tan`, `Math.pow`, `Math.exp`, `Math.log`, `Math.hypot` or `**`.
3. **Vectors.** Each call against written cases; with `into` the same object comes back changed and no input other
   than `into` changes; `normalize2D` of zero is zero; `moveToward2D` lands exactly on `to` when the step is long
   enough and never passes it, for 1,000 seeded pairs; `distance2D(a, b)` equals `length2D(subtract2D(a, b))`.
4. **Timers.** `timerAfter` then stepping the state: `timerDone` turns true on exactly that tick; `timerLeft` counts
   down to 0 and stays; `timerShare` is 0 at the start, 1 at the end, never outside; a length of 0 is done at once
   with a share of 1; `ticksFromSeconds(1)` is `ticksPerSecond`. A game that keeps a timer in its state, saves and
   loads half way, ends on the same tick as one that did not.
5. **Dice.** `randomInteger` stays inside both ends over 6,000 seeded draws and reaches each end; `randomPick` gives
   every member and `undefined` for an empty list; `chance(state, 0)` never, `chance(state, 1)` always. After each
   call the state's seed is what one `random` call would have left (one draw, so adding a helper call to a game moves
   its dice the same way a `random` call would).
6. **Held.** `heldTicks` is 0 while up, 0 on the tick the press goes down, counts 1 a tick while down, and is 0 on
   the tick after it is let go; per player.
7. **The same numbers in every engine.** One 600-tick script that calls every helper in this list each tick and
   folds the results into the state gives one `hashState`, written once in the test: in Bun (a unit test) and in
   Chromium and WebKit (a journey on `computer` and on `phone-webkit` that runs the same script in the test game's
   page and reads the hash through the test API).
8. **State machine.** Unit tests, each on a plain list: push, pop, replace and `popTo` call `enter` and `leave` in
   the written order and leave the written stack; a paused state is not updated; popping the last state is refused
   and changes nothing; `update` runs parents first; `handle` stops at the first state that takes the event and
   reaches a grandparent; `isIn` through two parents; an unknown name and a looped parent each throw a sentence that
   names the state; two machines on one subject keep two stacks. And one Node play of a small game that keeps a
   stack in its state: saved at a tick where two states are stacked, loaded, and played on, it ends with the same
   `hashState` as a play that never saved, and its replay matches.

Core's hint and the shell, part S10a-1b:

9. **A hint is asked and shown.** `hint` and `takeHints` unit tests (one list per tick in the order asked, at most
   32, forgotten when taken; with none marked `lit` the first is; a play's hash is the same with and without its
   `hint` calls). A journey in the test game at the three sizes: standing by the thing, its marker (a filled circle,
   over the thing, kept inside the picture) and its button are in view within one frame of the tick that asked;
   pressing `use` does it; walking away removes both on the next frame; neither is drawn in a replay.
10. **The buttons sit by the thumb and fit the box** (owner, 2026-12-16 02:43 UTC, on the list drawn before: "some
    look like shit"; 02:45 UTC: touch first; board 1 of the mockup). "The box" in criteria 10 to 11 is the safe
    box step 10c gives the shell (the real screen, or the frame a page gives the game, less the notch's safe
    area), never the game's design box, so on a phone the buttons sit at the real screen edges. On touch each button is at least 48 px tall
    and 88 px wide and carries the action's word and no picture; a tap does it. In a box wider than it is tall the
    buttons are one row along the bottom edge, 8 px apart, the row's right end at the bottom right corner, slid
    left until it is 8 px clear of every touch control where the player has them (their kept places, or the first
    places). In a box taller than it is wide they are one column, right-aligned, ending 12 px above the highest touch
    control on the right half. Both are measured beside a full set of game buttons (owner, 2026-12-16 02:58 UTC:
    "design this around multiple action buttons"): the most the shell allows, at their first places. With keys or a pad the same row sits
    12 px in from the bottom right corner of the box, each button 40 px tall; the lit one carries the `use`
    control's key from the Controls screen (after a remap, the new key) or its pad picture from `pad-pictures.ts`
    (its words where there is no picture), and the others are plain and dimmer, their words still 4.5 to 1 against
    their ground. Nothing but the marker is drawn over the thing. Measured from the pixels at the three sizes and in
    a real 212 px box (640 by 360), at Normal and Bigger text 2, with the dyslexia-friendly letters, in English and
    Spanish: every button is whole inside the box, none overlaps a HUD chip, the pause button, a touch control, a
    marker or another button, and no word is cut. A screen reader hears the thing's name and its actions once when
    they show, and the lit one when it changes, in the language on.
10a. **Any number of actions: Use and Next** (boards "Three actions" and "Seven actions" of the mockup). With keys
    or a pad, `use` does the lit button's action and `next` lights the next one, round again; where there is more
    than one hint in reach, a small "Next" with the `next` control's key or pad picture sits at the row's end (at
    least 32 px tall; a click on it is a press). The bar shows as many of the thing's buttons as fit its row or
    column in the box it is in; when there are more, it shows the group the lit one is in, and on touch its last
    button is "..." (read aloud as "More"), which shows the next group. The least it shows is one action and "...".
    Where even that cannot sit clear of the touch controls (a player has spread them along the whole edge), the bar
    keeps its corner and the touch buttons under it are hidden and take no touch while it shows, back on the frame
    it goes. A unit test of `place.ts` covers: no controls; the first places of a stick with one, two and four
    buttons in the short, sideways and upright boxes; controls spread along the whole bottom. A unit test of the
    tap's presses covers: the lit one (`use` only), the third of seven, one on the next group, "...", a finger
    held (`use` stays down until it lifts), the seventh of seven with the finger kept down for 60 ticks (six
    presses, each with an up tick between, and never a jump), a list that changes mid-tap (the tapped hint gone:
    no `use`; the tapped hint moved: `use` only once it is lit), and a list that never lights it (it stops after
    the list's length). `use` and `next` have no standing touch button (`"touch": false`; a unit
    test of `touchActions` and of the controls file's reading). The test game's thing offers 1, 3 and 7 actions by
    its test switch. A journey at the three sizes does every one of the 7 actions by keys, by pad and by touch; a
    round recorded by touch in the 212 px box replays in the computer's box to the same hash. Measured as criterion
    10 measures, with 3 and with 7 actions; with 20 actions the bar is no bigger than with 7.
10b. **Two things right by each other** (board "Two things right by each other" of the mockup). With two things in
    reach the nearest is first: its marker is filled, the buttons are its actions, and the other thing has a hollow
    ring. With keys or a pad, `next` past the first thing's last action lights the second thing's first: the
    markers swap and the buttons are the second thing's within one frame of that tick. Holding `next` for
    `nextHoldTicks` does the same from any action; with keys or a pad each hollow ring carries a small "Hold" with
    the `next` control's key or pad picture (a click on it is the jump), and a ring fills on it while `next` is
    down. `nextLit` unit tests: the down tick, a held tick before and after
    `nextHoldTicks`, the up tick and an untouched tick (only the down tick and the one hold tick change `lit`), a
    tap, a tap on a thing's last action, a hold from a first, a middle and a last
    action, a hold with one thing in reach (no jump), three things round again. On touch the ring is at
    least 44 px across and a tap on it does the same. With one thing in reach there is no ring. The test game puts
    a second and a third thing by the first by its test switch. `nearestIndex2D` unit tests (none, one, a tie, the
    nearer of two). A journey at the three sizes by keys, by pad and by touch: both things in reach, the nearer is
    first; the second is reached (by `next`, by its ring); an action is done to the second thing and not the first;
    with three things, a tap on the third's ring reaches the third; walking out of reach of one drops its ring on
    the next frame; a save and a load with the second thing lit keep it lit; a replay of the round matches.
    Measured as criterion 10: every ring is whole inside the picture and overlaps no button. A screen reader hears
    the newly lit thing's name once when the thing changes.
11. **The ring.** A hint with `hold` draws a ring on its button (around the `use` key or pad picture; on touch
    around a hand picture at the button's start), filled by that share, and the word "Hold" before the label; at 0
    it is empty and at 1 full (measured from the ring's drawn length at 0, 0.5 and 1). With Less motion on it still
    fills (it is progress, not decoration) and nothing else moves. Letting go early: the test game's hold-to-open
    empties on the next frame and the thing stays shut.
12. **A count of pictures on the HUD.** A `count` item shows its value as that many filled pictures and, with `of`,
    the rest as outlines (shape, not only colour); more than 5 in all shows one picture and the number; it is read
    aloud as its label and "2 of 3". `automata check` names a wrong `icon` or `of` in plain words with the file and
    line. Pictures at the three sizes and in the 212 px box, measured as in criterion 10.
13. **Time and number words.** A `text` item with `"as": "time"` shows ticks as `1:05` (and `1:02:03` from an hour);
    `"as": "number"` shows `12,500` in English and `12.500` in Spanish, and changes with the language at once. An
    item without `as` shows exactly what it shows today. The saves screen's dates and played time come from
    `words/numbers.ts` and read exactly as before (their unit tests and pictures unchanged). One formatter is made
    per language and kind, not one per frame.

The refactor, part S10a-1c (no change a player can see):

14. **Clamps.** Every hand-written clamp in the list under "Reaches" is a call to `clamp`. A root test reads every
    `packages/*/src` file and the starter's template and fails on a `Math.min` holding a `Math.max` (or the other way
    round) outside `maths/numbers.ts`, less a short written list of lines that are not clamps, each with its reason
    (`theme/corner.ts`'s three-way least, `live-card/MistakeCard.svelte`'s lift, `graphics/graphics.ts`).
15. **One step rate.** `input/loop.ts`, `input/controls.ts` and the shell's `saves-screen/played.ts` read
    `ticksPerSecond`; no other 60-a-second number is written in `packages/*/src`: the root test of criterion 14
    (`tests/clamps.test.ts`) also fails on `1000 / 60` and on a step rate written as `= 60` outside
    `timers/timers.ts`.
16. **Vectors.** Core's `input/read.ts`, the shell's `touch-controls/` (`layout.ts`, `floating.ts`, `nearest.ts`),
    `device/device.ts` and `debug-frame/place.ts`, 2d's `shapes/shapes.ts`, the starter's `rules.ts` and the test
    game's `game.ts` use the vector helpers for their lengths, distances and "move toward, no further than".
17. **The screen flow on the stack helper.** `flow/flow.ts` keeps its stack with the machine's `push`, `pop` and
    `popTo` and keeps every member it has today (`place`, `send`, `to`, `play`, `depth`, `handles`). An
    old-versus-new test (`build`, Verification): today's `createFlow`, copied whole into the test folder as the
    reference, and the new one are driven by the same 2,000 seeded event runs over the test game's flow, the
    starter's and two written to reach a question, a splash and a loop; every `send` result, `place()` and `depth()`
    is equal. The list of intended differences is empty.
18. **One clock.** Pop-ups (`parts/parts.ts`) and timed screens (`flow/timed.ts`) take the one `Clock` from
    `parts/clock.ts`; their unit tests pass with one fake clock.
19. **Nothing a player sees changes.** No file under `tests/golden/` and no existing journey or picture changes in
    S10a-1's diff (new ones are added and named); every existing journey passes at the three sizes; the replay
    goldens' hashes are the same. The pull request body names every existing test it touches and why (a renamed
    import only).
20. **The rules hold.** Lint, typecheck, `bun test`, the build, `tests/dimension-names.test.ts` (every new name with
    a 2D form ends in `2D`), `node-only.test.ts` (the helpers run in plain Node), both architecture tests with the
    new features in their lists, and `scripts/check-line-budgets.ts` with the parts under "Line budgets".
21. **Read by a newcomer.** `packages/core/README.md` has one short section per helper group with a four-line use,
    and names its pattern; the starter's `rules.ts` uses at least `clamp` and `moveToward2D`, so a new game starts
    from the helpers. The `newcomer` journey and `fresh-agent` report pass.
22. **The feature map.** `docs/superpowers/features.md` has a row for the hint, the ring, the count and the time and
    number words, each naming its journey; `tests/feature-map.test.ts` passes.

Examples and Site:

23. **The example "Little helpers"** (`examples/core/little-helpers/`, unit S10a-2), as board 4 of the mockup, with
    the top bar and "Click to try": a square whose movement is one state machine (Standing and Walking under a parent
    that shares Dash; Opening and Hurt pushed on top and popped back) beside a second, concurrent one (holding
    nothing, holding the star); a chest opened by holding the use button (the hint and the ring), from which a star
    pops with `outBack`; a sign right by the chest, read by choosing it by its ring (criterion 10b); a dash on a 2-second cooldown shown as a HUD bar; three hearts, one lost at the spike; a
    countdown shown as `1:05`; stars placed with `randomInteger`. Its harness cases cover: every state reached and
    left by keys, by pad and by touch; a save while Opening is on top, loaded, carries on Opening; a replay of a
    recorded round matches. Its README names each helper where it is used and its pattern. The other core examples
    use `clamp`, the vector helpers, `randomInteger` and `secondsFromTicks` where they write those by hand today
    ("Reaches"), with their harness cases and pictures unchanged.
24. **The Site** (unit S10a-3) lists the example with the others (`src/examples/list.ts` and its test); it goes live
    with the core batch after steps 10a to 10c (owner, 2026-12-09 16:08 UTC).
25. **The slice ends the kit's way**: walk, one design round, the screens page, the owner's walk, the retrospective.

## Edge cases (`build`'s quality bar; each is settled by a test or a run, never by reading the code)

- **The person leaves mid-request.** Nothing here loads or saves. The nearest thing is a hold in progress: a journey
  holds the use key half way, hides the page and shows it again; the ring is empty and the thing is shut (the shell
  lets go of every input when the page hides; if it does not, that is a finding for this slice, not a new row).
- **A slow or failed network.** Nothing new is fetched: the hint's key caps, the pad pictures, the ring and the HUD
  pictures are drawn in the page, with no new picture or font file. The build test gains a line that fails when the
  shell's built files hold a picture or font file that `main` does not; the journeys that go offline pass unchanged.
- **The smallest phone.** Criteria 10 and 12 measure at 360 by 640 and sideways in the 212 px box.
- **WebKit.** Criterion 7's journey on `phone-webkit`; the hint, ring and count journeys run on `tablet` (WebKit) in
  CI, and the audit names that job.

## Boundaries

- Not built, each with where it would come from: an object pool (row 10a-g's own "only if the spec finds a user":
  Koota reuses entity numbers and 2d pools its sprites; none found); `shuffle` and `randomWeightedPick` (no user; the
  first game or example that needs one adds it on `random`); `remap`, `moveToward` for one number and `wrapAngle` (no
  user; step 13's movement rows); `vector3D` and `lerp3D` (no 3D code before step 15; the names here end in `2D` so
  the twins fit, and step 15's spec adds them); a spring (row 13a-t); the shell's class sets offered to a game's own
  screen parts (no game draws its own screen part yet); sin-based or elastic eases (they would need a table to stay
  exact across engines); pause and resume calls on a paused state, and `enter` and `leave` for parents (no user).
- Not in this spec: row 10a-events (triggers, conditions and actions by name) has its own spec, started once this one
  merges; rows 6-p and 6-x (the slow-device notice as a stack of priority modals) stay their own rows, now free to
  start once S10a-1 merges, with their own mockup; row 7-fr (the late focus helper) stays its own row, since it fixes
  a race a player can meet and this slice's refactor changes nothing a player sees; finding the things in reach and
  keeping the chosen one for a game (step 14's row 14-t2 builds that on the hint; here the test game and the example
  each do it in a few lines of their own).
- Not changed: a state's JSON, its hash, saves and `Play` files; the flow file and how it reads; the pop-ups' limit
  and time; anime.js as the shell's screen mover; the test game's countdown through the store (it tests the store).
- Budget: S10a-1 about 9 hours of builder time across its three parts, S10a-2 about 5, S10a-3 about 1, the slice end
  about 5 across its threads. Overrun is twice that. Gauntlet critique rounds: at most 2 a piece (owner, 2026-12-09
  14:03 UTC), then a queue row for what is left.

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| S10a-1 | Framework, lane 2 (`packages/core/`, `packages/shell/`, `packages/2d/`, the starter template) | this spec merged; step 10c's Framework unit merged (owner card, 2026-12-16 02:57 UTC); a writer place | the files under "Files, S10a-1", shared among three builder threads under "Building S10a-1 in parallel" | criteria 1 to 22 | 1 to 22 |
| S10a-2 | Examples, lane 2 (root `package.json`) | S10a-1 merged and its `preview` packages on npm | `examples/core/little-helpers/`, its harness cases and feature-map rows, the other examples' moved lines, the `@automataframework/*` versions | the example | 23 |
| S10a-3 | Site, lane 2 (`src/`) | S10a-2 merged and on the Examples preview Worker | the row in `src/examples/list.ts` and its test | the row | 24 |
| SE-1 | walk, a fresh thread (Opus 5.5, medium), never a builder | S10a-1 to S10a-3 merged and green | `audits/<date>-step-10a-game-helpers-e2e-walk.md` | every step PASS | 25 |
| SE-2 | design round, a fresh reviewer (Fable 5.2, medium); fixes by the unit's builder | S10a-1 to S10a-3 merged; runs beside SE-1 | its findings; the fixes in one pull request per repo touched | every screenshot checked, fixes looked at again | 25 |
| SE-3 | screens page (the coordinator) | SE-1 and SE-2 done | one link, each new screen at each size with its name and commit | the owner has the link | 25 |
| SE-4 | the owner's walk | SE-3, and every step of SE-1 passing | steps for the owner's iPad, Mac and gamepad on the preview links: open "Little helpers", open the chest by key, by pad and by finger, dash, lose a heart | the owner's word, and the "Approved screens" line | 25 |
| SE-5 | retrospective, a fresh thread (Opus 5.5, medium) | SE-1 and SE-2 each have their audit | `audits/<date>-step-10a-game-helpers-retrospective.md`; at most one rule-change pull request (lane 3, the owner's yes) | lessons homed, memory tidied, rules pruned | 25 |

S10a-2 and S10a-3 are small and their approach is plain: each builder writes its own short plan in its pull request
body from criteria 23 and 24, following step 9's example and Site row. S10a-2 starts with the Examples pin on the
`preview` packages S10a-1 published; the walk and the design round read that pin against npm's `preview` tag first.

## Building S10a-1 in parallel (owner, 2026-12-08 19:48 UTC and card 19:58 UTC: one shared branch)

Three parts that own different files; one branch, one pull request, one review. The rules are steps 5 to 9's: every
part pushes to the one slice branch (the first thread's, named in every later brief with the owner's answer "All push
to one shared branch"); a part commits only files it owns and names its part first in each subject ("S10a-1b: ...");
before each push it fetches the slice branch and merges it in with a merge commit, never a rebase or a force-push; a
merge that is not clean means a part wrote a file it does not own, and it stops and tells the coordinator; each part
keeps its live-state lines in `docs/superpowers/live/<slice branch>-<part>.md` and deletes it when it reports.

| Part | Starts | Owns (and nothing else) | Tasks | Its own check before it reports |
|---|---|---|---|---|
| S10a-1a, core's helpers | at once | new `packages/core/src/features/maths/`, `timers/`, `state-machine/`, `hints/` and their tests; `game/random.ts`; `game/game.ts` (`heldTicks` only); `input/controls.ts` (the `touch` field only, in its first commit); `packages/core/src/index.ts`; `packages/core/tests/architecture.test.ts`; `scripts/check-line-budgets.ts` (core's parts); `packages/core/README.md`; the test game's helper script and its line in the test API (criterion 7) with the journey `helpers-agree.spec.ts` | T1 to T4 | core's unit tests, typecheck, the budgets, `node-only`, `dimension-names`, its journey |
| S10a-1b, the shell's pieces | when S10a-1a's first commit (`hints/`, `heldTicks`, the index) is on the slice branch | new `packages/shell/src/features/action-hints/` and its tests; `hud/`; `formats/formats.ts` (the HUD item); new `words/numbers.ts`; `saves-screen/played.ts` and `saves-screen/saves-screen.ts` (their formatters only); `packages/shell/tests/parts.ts` and `tests/architecture.test.ts`; the `touchActions` line of `touch-controls/layout.ts`; the wiring lines in `make-host/make-host.ts`, `navigate/navigate.ts` (the HUD's values) and `root/Shell.svelte`; the six message files' new words ("Hold", "Next", "More", "{thing}: {actions}", "{count} of {most}"); the test game's things to use (up to three, behind its test switch), its `use` and `next` controls, its hud file and words; the journeys `action-hints.spec.ts` and `hud-count.spec.ts`; `features.md` rows | T5 to T7 | the architecture test, the budgets, typecheck, the shell's unit tests, its two journeys in the 212 px box |
| S10a-1c, the refactor (owns the pull request) | when S10a-1a has reported; its shell files that S10a-1b also lists wait for S10a-1b's report | every file under "Reaches, moved onto the helpers" not owned above: the clamps, the step rate, the vectors, `flow/flow.ts` with its old-versus-new test, new `parts/clock.ts` with `parts/parts.ts` and `flow/timed.ts`, 2d's `shapes.ts`, the starter's `rules.ts`, the test game's `game.ts`, the root clamp test | T8 to T12 | everything in T12, on the slice branch with all three parts in |

- This spec fixes what the parts read from each other ("The helpers"), so S10a-1b can start from its words.
- After S10a-1b has reported, `make-host/make-host.ts`, `navigate/navigate.ts`, `saves-screen/` and `hud/` are
  S10a-1c's for their clamps and step rate; `parts.ts` (the budget table) and `formats/formats.ts` stay S10a-1b's.
- A part that finds it must change a file another part owns stops and tells the coordinator; it does not edit it.
- S10a-1c opens the draft pull request from the slice branch when it starts, rewrites its body after the last fix
  (every part's readers under `## Reaches`, every touched check named), marks it ready, answers the review and queues
  the merge. Fixes after the review go to the part that owns the file. When a part reports, the coordinator sends
  the lead the report with its commit and starts that part's critic in the same turn (`history.md`, Lessons).

## The Gauntlet (`gauntlet`; the coordinator fills the two blanks and starts the lead; the slice's first step)

- `[GOAL]`: "Small, well-named, deterministic game helpers in core (numbers, 2D vectors, ease curves, tick timers,
  seeded dice, held ticks, one pushdown state machine with parents), the hint, the hold ring and the HUD count in the
  shell, the framework's own code moved onto them with nothing a player sees changed, and the example
  `little-helpers`, as `docs/superpowers/specs/2026-12-16-step-10a-game-helpers-design.md` says."
- `[OPTIONAL REFERENCES]`: the spec's criteria and the mockup, https://claude.ai/artifact/7ytoGS2FdjPYxkGLvirs3T; no
  other game (D2).
- The line that travels with the lead: "Each piece gets at most 2 critique rounds; what a critic still finds then
  becomes a `queue.md` row and does not hold the step (the owner's rule of 2026-12-09 14:03 UTC, (1)). Report the bar
  reached, the evidence and what is left."
- The lead only reads and writes each builder's and critic's brief; the coordinator starts them (Opus 5.5, medium) as
  threads, at most 5 at once and 3 writing, the lead among the 3. The critic of the hint, ring and count drives a
  real example built against the branch in the 212 px box at Normal and Bigger text 2, with the dyslexia-friendly
  letters, in English and Spanish. The refactor's critic judges by criterion 19: the diff of goldens and journeys.
- A critic is not the review. Each lane 2 pull request still gets its one fresh reviewer after the last round.

## Line budgets (counted at 1e54b02 with `bun scripts/check-line-budgets.ts`; each part counts again first)

| Part | Now | Change | After (estimate) |
|---|---|---|---|
| core `rest` | 2855 of 3000 | the dice (+25) and `heldTicks` (+6); the refactor takes a few lines out | about 2880 |
| core `helpers` (new: `maths`, `timers`, `state-machine`, `hints`) | none | numbers 25, eases 35, vectors 80, timers 35, state machine 110, hints 30 | about 315 of 450 |
| shell `hints` (new: `action-hints`) | none | the hint, the ring, where it sits | about 170 of 250 |
| shell `hud` (new, split out of `host`: `hud`) | in `host`, 422 of 450 | the count and `as` (+45) | `hud` about 150 of 200; `host` about 320 of 450 |
| shell `base` (`words/numbers.ts`) | 505 of 600 | +40 | about 545 |
| shell `saves` | 346 of 350 | its formatters move out | lower |
| shell `pieces` (`parts/clock.ts`) | 322 of 450 | +12 | about 334 |
| shell `flow` | 239 of 300 | the stack moves to core's helper | about the same |
| shell `start`, `facade`, `navigate`, `root` | 696 of 700, 241 of 250, 449 of 450, 343 of 350 | wiring only, at most 3 lines each; a part that would pass its budget is split by its builder (D3), never raised | within budget |

The new core features go first in core's layer list (`maths`, `timers`, `state-machine`: they import nothing) and
`hints` after `popups`. `action-hints` goes after `strip` in the shell's list.

## Reaches (Graphify at 1e54b02; where it holds no edge, a search of the files, named)

- `createFlow` (`flow/flow.ts`): called by `begin()` in `start/start.ts` and by `tests/features/flow/flow.test.ts`
  (Graphify, callers). Its members keep their names and meanings, so neither caller changes.
- `random` (`game/random.ts`), `setInputs` and the press ages (`game/game.ts`), `popup` and `takePopups` as the model
  for `hint` (taken in `sound/sound.ts` and `round/round.ts`): read, not changed.
- The HUD: `hudSchema` (`formats/formats.ts`), `Hud.svelte`, `chip.ts`, and the values read in
  `make-host/make-host.ts` (line 125) and `navigate/navigate.ts` (line 82) through `readPath`.
- Moved onto the helpers (search `Math.min` holding `Math.max` and the reverse, `Math.hypot`, `1000 / 60`, `= 60`,
  `Intl.`, `setTimeout` in `packages/*/src`, the template and the test game, at 1e54b02):
  - clamps: core `haptics/buzz.ts`, `game/game.ts` (slow motion), `audio/director.ts` (three), `audio/audio.ts`,
    `audio/voices.ts`, `input/loop.ts`, `input/read.ts`, `plays/round.ts`; shell `hud/Hud.svelte`, `debug/debug.ts`,
    `loading/loading.ts`, `controls-screen/Layouts.svelte`, `touch-controls/floating.ts`, `touch-controls/layout.ts`
    (its own `clamp` and one more), `replay/ReplayBar.svelte`, `replay/viewer.ts` (two), `parts/Progress.svelte`,
    `speed/speed.ts`, `screens/Slider.svelte`, `debug-frame/place.ts` (two); 2d `renderer/renderer.ts`; the starter's
    `rules.ts` (two); the test game's `game.ts` (two);
  - step rate: `input/loop.ts` (`stepMs`), `input/controls.ts` (`ticksPerSecond`), `saves-screen/played.ts`
    (`perSecond`);
  - lengths and distances: core `input/read.ts`; shell `touch-controls/floating.ts`, `nearest.ts`, `layout.ts`,
    `device/device.ts`, `debug-frame/place.ts`; 2d `shapes/shapes.ts`; the starter's `rules.ts` (two); the test game's
    `game.ts` (two);
  - formatters: `saves-screen/saves-screen.ts` (two `Intl.DateTimeFormat`), `saves-screen/played.ts`;
    `words/words.ts`'s `Intl.DisplayNames` stays (language names, another job);
  - clocks: `parts/parts.ts` (`Timer`), `flow/timed.ts` (`Clock`).
- Examples (S10a-2, search at Examples `main`): `save-and-come-back`, `change-it-live`, `record-and-replay`,
  `say-hello`, `music-and-sounds`, `move-with-anything`, `settings-for-everyone` (clamps, lengths, random places);
  `open-a-window` and `page-around-the-game` (`Math.floor(state.tick / 60)`).
- Tests that read these files: both `architecture.test.ts`, `tests/dimension-names.test.ts`,
  `packages/core/tests/node-only.test.ts`, `tests/feature-map.test.ts`, `packages/shell/tests/build.test.ts`,
  `tests/sized-runs.test.ts` (no new package edge: the shell already reaches core). The starter is read by
  `scripts/check-line-budgets.ts` and `packages/tools/tests/lib/tools.ts` (`templateGame`) (`REVIEW.md`, Lessons).
- Journeys reached: every shell journey (the refactor touches the flow, the HUD and touch controls), so S10a-1 runs
  the whole browser set, as the sized run will pick by itself.

## Global constraints

- Owner rules: full words in names (`randomInteger`, `ticksFromSeconds`, `inverseLerp` as the one borrowed word games
  already use); a `2D` ending for anything with a 3D twin to come; examples use Koota and the store, with the top bar
  and "Click to try"; a mockup before new UI (D1); no caption unless truly needed (the hint is one word and a button);
  every pull request carries its playable preview link; touch first: the hint is built and shot on the small phone
  first; plain words a drunk grandma could use; a browser test taps a key and never holds one across frames on a
  screen, **except** the hold-to-open journey, which holds by design, in play (not on a screen) and says so
  (`REVIEW.md`); a new or changed check names the change that turned it red; a shell piece is measured in the 212 px
  box too.
- **DRY**: one `clamp`, one step rate, one clock, one stack, one place for number words, one `random` under every
  dice helper; a tween is a timer, an ease and a `lerp`, not a new thing. **KISS**: a timer is a number; a stack is a
  list of names; concurrency is two stacks. **YAGNI**: "Boundaries" lists what was left out and why. **SOLID and
  separation of concerns**: the helpers are pure and know nothing of drawing; a game asks for a hint and the shell
  decides how it looks for the device; the state machine does not own its stack, so who saves it is the caller's
  choice.
- Patterns, named in each pull request and in the example's README (gameprogrammingpatterns.com): **State** with
  **Pushdown Automata**, hierarchical and concurrent machines; **Update Method** (tick timers); **Event Queue**
  (`hint`, as `popup`); **Data Locality** (`into`); **Object Pool** considered and dropped (no user). Design:
  **Strategy** (an ease picked by name; the hint's drawing picked by device), **Facade** (one `words/numbers.ts` over
  `Intl`). Architecture: **layered** (the new features at the bottom of core; `action-hints` under the screens).
- Pure logic lives in `.ts` files with unit tests; Svelte files draw. One job per file.
- A change does not edit its own check: a changed or deleted test step is named, with why, in the pull request.

## Files, S10a-1 (line counts are estimates of what is added)

| File | Part | Change | Lines |
|---|---|---|---|
| `packages/core/src/features/maths/numbers.ts`, `eases.ts`, `vector-2d.ts` | a | new | 140 |
| `packages/core/src/features/timers/timers.ts` | a | new | 35 |
| `packages/core/src/features/state-machine/state-machine.ts` | a | new | 110 |
| `packages/core/src/features/hints/hints.ts` | a | new | 30 |
| `packages/core/src/features/game/random.ts`, `game.ts` | a | the dice; `heldTicks` | 31 |
| `packages/core/src/index.ts`, `README.md`, `tests/architecture.test.ts`, `scripts/check-line-budgets.ts` | a | exports, readme, layers, parts | 80 |
| `packages/core/tests/features/{maths,timers,state-machine,hints,game}/` | a | new tests | 450 |
| `packages/shell/tests/journeys/helpers-agree.spec.ts`, the test game's script | a | new | 70 |
| `packages/shell/src/features/action-hints/` (`hints.ts`, `place.ts`, `ActionHints.svelte`) | b | new | 170 |
| `packages/shell/src/features/hud/` (`Hud.svelte`, `chip.ts`, new `count.ts`), `formats/formats.ts` | b | the count, `as` | 60 |
| `packages/shell/src/features/words/numbers.ts`, `saves-screen/` | b | new; formatters moved | 40 |
| message files (six languages), the test game's files | b | new words; a thing to use, a hud count | 60 |
| `packages/shell/tests/` (units, `action-hints.spec.ts`, `hud-count.spec.ts`, `parts.ts`, the layers) | b | new | 380 |
| the files under "Reaches, moved onto the helpers" | c | moved, no behaviour change | about net -40 |
| `packages/shell/src/features/parts/clock.ts`; `flow/flow.ts` | c | new; the stack on the helper | 12; same |
| `packages/shell/tests/features/flow/old-flow.ts`, `flow-same.test.ts`; `tests/clamps.test.ts` | c | new | 260 |
| `docs/superpowers/features.md` | b | rows | 8 |

## Review focus

- The state machine's stack is the caller's plain list: nothing about a machine is kept anywhere a save would miss.
- No helper reads a clock, `Math.random` or a trig call; every dice helper draws once.
- Criterion 19: the diff has no changed golden, picture or existing journey step that the body does not name.
- The old-versus-new flow test drives the copy of today's `createFlow`, not a rewritten one (compare the copy with
  `main` byte for byte, less its imports).
- The hint in the 212 px box in Spanish at Bigger text 2: whole, no overlap, no cut word; on touch, 48 px.
- `## Reaches` names every reader of the starter template.

## Plan, S10a-1 (test first; each task ends with its checks run through `check.mjs` and a commit with `Checked:`)

Part a:

- [ ] **T1, the hint's port, held ticks and the controls file's `"touch": false` first** (so part b can start): failing tests for `hint`, `takeHints` and
  `heldTicks` (criteria 6 and 9's unit half); then the code, the exports, `hints` in the layer list, core's new
  `helpers` part in `scripts/check-line-budgets.ts`. Push.
- [ ] **T2, numbers, eases, vectors, timers, dice**: for each group, its failing tests (criteria 1 to 5), then the
  least code, then the export. The source guard of criterion 2 is written before `eases.ts`.
- [ ] **T3, the state machine**: failing unit tests in criterion 8's order, the least code for each; then the Node
  play with a save half way and a replay.
- [ ] **T4, the same numbers everywhere**: the 600-tick script in the test game behind its test switch; the unit test
  writes the hash; the journey reads it on `computer` and `phone-webkit`. Then the readme sections (criterion 21's
  core half). Report to the coordinator with the commit.

Part b (after T1):

- [ ] **T5, the journey first**: `action-hints.spec.ts` failing on the small phone (the thing in the test game asks
  for a hint; nothing draws it). Then `action-hints/`: `hints.ts` (which picture for which device, from the Controls
  rows), `place.ts` (game place to box place, kept inside, clear of chips; where the bar sits; unit tests
  with written boxes), the Svelte part, the wiring; `"touch": false` in core's controls file reading (part a's
  first commit, T1) read in `touchActions` (that one line; `layout.ts` is part c's after part b's report). Then the
  bar, Use and Next, a tap as presses and the rings on other things (criteria 10a and 10b), the ring (criterion 11) and the read-aloud words.
- [ ] **T6, the HUD**: failing unit tests for the schema, `count.ts` and `numbers.ts` (criteria 12 and 13); the code;
  the saves screen's formatters moved with their tests unchanged; `hud-count.spec.ts`.
- [ ] **T7, measure**: criteria 10 and 12 in the 212 px box and at the three sizes, the two text sizes, the letters,
  both languages; the pictures to the coordinator for the screens page; `features.md` rows. Report.

Part c (after part a's report; shell files part b lists after its report):

- [ ] **T8, pin today's behaviour**: copy today's `flow.ts` to `tests/features/flow/old-flow.ts`; write
  `flow-same.test.ts` against the unchanged `flow.ts` (it passes at once on purpose); break `flow.ts` on purpose
  (drop the stack cut in `go`), see it fail, put it back (`build`, "Old code and today's behavior").
- [ ] **T9, the flow on the stack helper**; T8's test and every flow journey pass.
- [ ] **T10, the root clamp test**, failing on every site in "Reaches" (clamps and the three 60-a-second numbers of
  criterion 15); then each clamp moved, package by package,
  the unit tests of each file run after its move.
- [ ] **T11, the step rate, the vectors, the one clock**, each with its files' own tests run after the move; the
  starter's `rules.ts` and the test game last, then `automata check` on both.
- [ ] **T12, everything**: lint, typecheck, `bun test`, the build, the budgets, every journey at the three sizes
  (criterion 19), `verify` driven by hand through the test game's hint, hold and HUD and one walk of the menu, pause
  and back; the body with `## Reaches`; draft pull request, critics, the one review, fixes, merge.

## Calls made in writing (each is the planner's, and the owner may overrule any)

- 3D vectors wait for step 15: nothing 3D can use them before then, and the 2D names leave room.
- The marker, the buttons and the ring are drawn once, for 2D and 3D alike (the owner asked 2026-12-16 02:28 UTC
  whether a 3D version is needed): they sit on the screen, and `at` is a place on the screen in the game's own size.
  A 3D game needs only its thing's place in the world turned into that place, which step 15 adds with its camera.
- A cooldown has no call of its own: it is a timer read with `timerDone`. One idea, one name.
- Concurrent state machines are two stacks side by side, shown in the tests and the example, with no extra code.
- Hierarchy passes events and `update` up to parents; `enter` and `leave` stay with the named state.
- Eases are polynomials only, and lengths use a square root, so a replay on an iPad matches one on a computer. This
  also serves step 10b's online play, where every player's game must agree.
- The hint is not drawn in a replay: nobody can press it there.
- The bar never gates a press (plan audit 1, I1): hiding a press from the game would make a play depend on the
  box it was recorded in.
- Touch first (owner, 2026-12-16 02:45 UTC): the first drawings put a pill over the thing and then a list in the
  corner, both drawn for a keyboard and then stretched for a finger; the list covered the thing and the player in
  the 212 px box. Now the thing only ever has a marker and every action is a button where the right thumb already
  is: one row is 48 px tall, so it fits the 212 px box beside the touch buttons (plan audit 1, I2), and held upright
  it sits under the picture. Keys and pads get the same row with their pictures. No name is drawn for the thing (the
  owner's rule on captions): the filled marker says which thing, and a screen reader hears the name.
- One way to choose (owner, 2026-12-16 02:51 UTC: "are we doing this the one elegant and intuitive way
  possible?"; card 02:52 UTC, "Yes, Use and Next"). The drawing before had a key for each action, a "More" key and a
  `switch` control. Now a game names two controls whatever it offers, and `next` walks actions and things alike.
- Tap Next, hold Next (owner card, 2026-12-16 03:18 UTC): the hold is only a shortcut, since plain Next reaches
  everything, so nobody has to learn it. It is the same control, so a game still names two.
- The touch set this is measured beside is step 10c's: up to six buttons in an arc from the safe box's bottom
  right corner (owner approved 10c's drawing 2026-12-16 03:16 UTC). The bar finds them by their measured boxes.
- A tap is `next` presses and then `use`, never a new kind of input: the game reads the same two controls from
  every device, and a play recorded by touch replays anywhere. So every other thing in reach can have a ring.
- Step 10c is built first (owner card, 2026-12-16 02:57 UTC), so the buttons are placed once, in its safe box at
  the real screen edges. This spec asks one thing of 10c: one safe box that every shell part places itself in.
- Moving the test game and the starter from `Math.hypot` to the vector helpers may move a position's last bit, so a
  `Play` recorded before S10a-1 may end on another hash after it (plan audit 1, N3). No committed golden holds such
  a hash (only `plays.test.ts`, on a constant); S10a-1's pull request body says so.
- The refactor is in the same pull request as the helpers (one slice, one pull request), as a third part that starts
  when the helpers are in, in place of row 10a-r's "10a-g and 10a-u merged".
- The test game keeps its store countdown: it is there to test the store.

## Self-review

- Every queue candidate of rows 10a-g and 10a-u is either a criterion or a line under "Boundaries" with its reason.
- Every criterion names its test or its measure; criteria 9 to 11 are as the mockup the owner approved draws
  them (D1, 2026-12-16 03:22 UTC).
- The four edge cases each have a run or a one-line reason.
- Names: full words; every name with a 3D twin to come ends in `2D`.
- Open: nothing. The build waits on step 10c.
