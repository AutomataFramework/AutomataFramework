# Step 10a unit S10a-1d: the "may run slowly" notice as a modal the player closes

Written 2026-12-16T18:48Z on `main` 1be9107 by the plan session (Fable 5.2, medium), from the lead's brief
`/mnt/project-files/step-10a-build/brief-notice-modal.md`. Short path inside step 10a's slice: one builder, one pull
request, lane 2 (`packages/shell/`). It closes queue rows 6-p, 6-n and the shell's part of 6-x.

## Product decisions

- Owner, 2026-12-09 17:07 and 17:10 UTC (step 6's screens page): no narrow column; the notice is a modal on top of the
  menu that the player closes; "stack priority modals are my preference for things like that", on 10a-g's pushdown
  state machine; mockup first.
- Owner, 2026-12-16 18:19 UTC, on the pop-up over play and beside Pause: "I thought we got rid of this and redesigned it
  to be better like a banner or modal?" Card about 18:21 UTC: "Modal, built with step 10a".
- Owner, 2026-12-16 19:47 UTC, on the pop-up again: "turn this into a fullscreen popup that needs to be closed before
  proceeding, it shows once at the start along with splash stuff". At 19:51 UTC the owner answered the first mockup's
  card (a small card over a dimmed game) with "Change something else". The mockup was redrawn full screen.
- **Answered, D1.** Owner, 2026-12-16 19:59 UTC, on the redrawn mockup's card: "Flashing-lights warning too": "Same
  as redrawn, and the flashing-lights warning at the start becomes a full-screen page in the same look, so both
  match." The mockup is https://claude.ai/artifact/1Y9GpU7FKPkHhNFwWnnBDx; its pictures and measurements are in
  `/mnt/project-files/step-10a-build/notice-modal-mockup/`: `full/` (the notice) and `flash/` (the flashing-lights
  warning), made by `shoot.cjs` with `FULL=1` (and `KEEP=1` for the warning's own words); the first drawing's
  `shots/` are kept there only as history. The build follows these pictures exactly.

## Outcome

On a device with no graphics card the game can use, the player sees one full-screen page at the start, once, before
the game's splash and the main menu: "This game may run slowly on this device", with one big OK. Nothing goes on until
it is closed. It never shows in play, over Pause or over any button. After OK the main menu is whole, and the page
never comes back on that device. The flashing-lights warning, which shows just before it, is a full-screen page in
the same look, with its own words and its own button. (Below, "the card" is the notice's full-screen page: it is the
shell's question card, drawn full.)

## The design

**The card is the shell's own question card** (`parts/Dialog.svelte`), the one the flashing-lights warning uses, with
a title and one main button and no second line, **drawn full screen** in the splash screens' look. A `Dialog` gains
one optional field, `full`. A full dialog fills the game's box edge to edge in the card's own colour: no dimmed game
around it, no card outline, corners or shadow. Its words (the title, the count and the second line, when it has
them) and its buttons sit in the middle, one under the other, each at most 26em wide, with a gap of
`clamp(8px, 8cqh, 1.6em)` between them; the title's size, the button's look and height, the short-box title size and
the focus ring are the card's own. **The button is always whole.** When the words do not all fit above it (the
warning's second line in the short boxes at the bigger sizes), the words scroll in their own area, with the list's
fade on its last 2.2em while more is hidden, and 10 px of room round them as the list has; the button never moves
under a fade. For that, `Dialog.svelte` puts the header and the second line in one wrapper: in a full dialog it is
the scrolling area; in any other dialog it is `display: contents`, so nothing there moves.

Two dialogs are full: this notice and the flashing-lights warning (`askFlashing` in `startup.ts` gains
`full: true`; its words, its button and when it shows do not change). The other questions (pick your language, the
ones a game or the shell asks later) stay cards. The mockup's pictures are the real card on the live test game with
exactly those rules written over it (`shoot.cjs`, the `FULL` block), so the build can be held to them.

**Words** (new message names `mayRunSlowly` and `ok`; `noGraphicsCard` is deleted from all six files):

| Language | `mayRunSlowly` | `ok` |
|---|---|---|
| en | This game may run slowly on this device | OK |
| es | El juego puede ir lento en este aparato | Vale |
| pt | O jogo pode ficar lento neste aparelho | Ok |
| ja | この端末ではゲームの動きが遅くなることがあります | OK |
| zh | 游戏在这台设备上可能会比较慢 | 好的 |
| ko | 이 기기에서는 게임이 느릴 수 있어요 | 확인 |

The reason ("no graphics card the game can use") is dropped: a player cannot change it, "graphics card" is jargon, and
with it the button falls under the fade in the 212 px box (Spanish, Bigger text 2, dyslexia letters) and in the Site's
310 by 174 box (Bigger text 2), measured on the live preview. With the one line the button is whole in all 36 looks
measured (six sizes, English and Spanish, Normal, Bigger text 2, Bigger text 2 with the letters).

**When.** A start-up step (`startup.ts`, Chain of Responsibility), last in the chain: turn sideways, pick your
language, flashing lights, then this. The steps finish before the first screen shows and before a game that starts in
play starts, so it cannot show in play. It is needed when the page file does not turn it off (`gpuWarning`), the
device has not been told (`gpuNoted`), and `softwareDrawing(rendererName())` is true.

**Closing it.** Touch: tap OK. Keys: Enter or Space on OK, which has the focus as the card opens; Escape gives the
same answer. Pad: A presses OK, B gives the same answer. All of this is the dialog's own behaviour today. The menu
then opens as it does after the flashing-lights warning: with keys or a pad its first button has the focus ring; with
touch nothing has a ring.

**Remembered** when it is closed, not when it is shown: `gpuNoted` is set after the answer. A device that already saw
the old pop-up keeps its mark and is not told again.

**The stack (State, with Pushdown Automata).** The owner asked for a stack of priority modals. Today `parts.ts` keeps
its questions in a plain line (`waiting`, first come first shown). That line becomes a stack on core's `stateMachine`
(on `main` once #242 merges; the shell's flow already keeps its way-back stack on it):

- New file `parts/modals.ts`: `createModals()`. The states are the priority levels, lowest first: `none`, `notice`,
  `question`. Only levels with a user today exist (YAGNI): the notice is the one `notice`; every question the shell
  asks now (`parts.ask` with no level) is a `question`. A higher level is one more name in that list, when it has a
  user.
- Each level keeps its own line of modals, first come first shown. The stack (a `string[]` of level names, bottom
  `none`) holds the levels that are open. The modal shown is the first in the line of the level on top.
- `ask(dialog, level = 'question')`: the modal joins its level's line. If its level is higher than the top, the level
  is pushed: the modal under it is paused, still there, and shows again when the one on top is closed. If it is the
  same or lower, it waits.
- An answer takes the shown modal out of its line. When that line is empty its level is popped, and if a waiting
  level is now higher than the top it is pushed.
- `parts.ts` keeps `dialog`, `ask`, `answer` and `escape` with the same meaning and hands them to `createModals`; the
  shell's root, the navigator, the languages and the start-up steps do not change how they call them.

So the notice is a modal pushed on the stack and popped by OK, and a question asked while it shows goes on top of it
and the notice comes back after (rows 7-e (e) and 7-dp P5: a notice never takes room from a question). "Turn your
screen" stays where it is in `Shell.svelte` (shown when no modal is); moving it onto the stack is not this unit.

**The old pop-up path.** `start.ts` stops calling `parts.say('noGraphicsCard')`; `page/gpu.ts` keeps its two pure
functions, now read by the start-up step. Pop-ups themselves stay: a game's `popup`, "Get it now", the
can't-keep-saves notice. Row 6-n in `parts/Popups.svelte`: the once-a-frame measure goes. The pop-ups are placed
again when one comes or goes, when the box changes size and when the controls or the screen change (a
`ResizeObserver` and a `MutationObserver`, Observer), and nothing is measured while no pop-up shows.

## Acceptance criteria (the stop condition; each is a test, or a picture the reviewer reads beside the mockup)

1. **Shown once, before the menu.** With a software renderer and a fresh device, the card is up before the first
   screen: `[role=dialog]` holds `mayRunSlowly`'s words and one button with `ok`'s words; no `.popup` holds them, ever.
   After OK the menu shows. After a reload it is not shown. (Journey; replaces `page.spec.ts` "N9".)
2. **Never in play.** In a game whose `start` is `play`, play has not started while the card is up (`screen()` is not
   `play`, no tick has run) and starts after OK. In the test game, through menu, play, pause, win and back, no part of
   the page holds the words. (Journey.)
3. **Remembered on closing.** A reload while the card is up shows it again; `gpuNoted` is false until the answer and
   true after it. (Unit test on the step, and the journey of 1.)
4. **Turned off by the game.** A page file with `gpuWarning: false` never shows it. (`page.spec.ts` "criterion 10"
   pair, moved from the pop-up to the card.)
5. **Whole everywhere.** At 640 by 360, 360 by 640, the framed 212 px box, 600 by 212, 620 by 212, the Site's 310 by
   174 box, the tablet and the computer; at Normal, Bigger text 1 and 2, and with the dyslexia letters; in all six
   languages: the card fills the game's box and nothing of the game shows around it, its title and its button are
   whole and in view without scrolling, no word is cut or broken over two lines (Japanese and Chinese excepted, as
   journey 18 does), and the button is at least 44 px tall. (A new journey, "S10a-1d: the card is whole"; it has no filter.) The same journey holds the
   flashing-lights warning in the same boxes, sizes, letters and languages: it fills the game's box, its button is
   whole, in view and at least 44 px tall, and its words are either whole or scroll in their own area with the fade
   showing; a swipe or the wheel there brings the last word into view.
6. **The menu is whole after it.** In the same boxes, text sizes, letters and languages, after OK: the menu, Settings
   and pause show every button and Back with nothing over them, with journey 18's whole check and **no filter**, in
   the same new journey. This is how the brief's "journey 20 (E2, I1) drops its filter" is met for the notice: what
   that journey checked of the notice is checked here, for the card, with no `knownGap`. Its pop-up checks are
   criterion 10's.
7. **Keys, pad and touch.** Enter, Space, Escape, pad A and pad B each close it; a tap on OK closes it. As it opens
   OK has the focus; after it, by keys or pad, the menu's first button has it. It is read aloud once: the card has
   `role=dialog`, `aria-modal` and its title as its name. (Journey on the computer and the small phone.)
8. **The stack.** `modals.test.ts`: a `notice` alone shows and closes; a `question` asked while a `notice` shows goes
   on top, the stack reads `none, notice, question`, and closing it shows the same notice again, then none; a `notice`
   asked while a `question` shows waits and shows after; two of one level show in the order asked; an answer the
   shown modal does not have changes nothing; `escape` gives the shown modal's safe answer. `parts.test.ts`'s dialog
   cases pass unchanged.
9. **Row 6-n.** With no pop-up showing, the pop-ups measure nothing: a test that fails on `main`'s frame loop shows
   it (the builder picks the probe, for one a count of the layout reads `Popups.svelte` makes over 30 idle frames:
   none), and `Popups.svelte` holds no `requestAnimationFrame` loop. When play opens with a pop-up up, the pop-up is
   in its place in play at the first read after the controls are in the page: journey 18's successor needs no
   `frames(page, 2)`, and the flaky record `2026-12-09-small-screens-notice-over-controls.md` gets its `Closed:` line.
10. **Pop-up journeys keep their checks.** Every journey that used the notice as "a pop-up" (`small-screens` 18,
    "20 (E2)" framed, "20 (E2, I1)" and line 882, `touch-forgiving` "15" three times, `fill-the-screen` line 166 and
    #243's four "10c-d I1" cases, where a pop-up in play waits, held, while it would meet a control or a HUD chip,
    `controls-banner`) shows a stand-in pop-up through the page's own `popup` event with a shell message, from one
    fixture helper, and keeps every assertion it has: none is deleted, skipped or loosened. "20 (E2, I1)" keeps its
    `knownGap` exactly as it is, now for the stand-in pop-up: that gap (a pop-up over Settings' Back in the 212 px
    box at Bigger text 2) is a pop-up's, not the notice's, and is the queue row offered under Boundaries. The only
    lines that go from these journeys are the two-frame waits of criterion 9, and #243's cases then show the
    observers catch a control moving under a pop-up.
11. **Pictures, every board.** The mockup has 108 boards: six sizes (640 by 360, 360 by 640, the framed 212 px box,
    the Site's 310 by 174 box, the tablet, the computer) by six looks (English and Spanish, each at Normal, at Bigger
    text 2, and at Bigger text 2 with the letters) by three steps (the flashing-lights warning, the notice, and the
    menu after OK). The build shoots the same 108 and the reviewer reads each beside its mockup board: any
    difference blocks the merge (owner, 2026-12-16 18:22 UTC). A program judges the numbers: the mockup's 36
    `full/*.json` and 36 `flash/*.json` are copied into `packages/shell/tests/fixtures/notice-modal/full/` and
    `.../flash/`, and a journey holds, for each of the 72, the card's box equal to the game's box (`card` equals
    `shell` in the file: it fills it), no pixel of the game or a dimmed layer showing around it, the title's box and
    the button's box within 4 px of the file's, the title's and the button's words equal, the buttons whole
    (`listHides` and `cardHides` 0), the words area hiding what the file's `wordsHide` says within 4 px (6 or less for
    every notice, so no fade; more than 6 only in the warning's eight short-box files, and there the fade shows), and for the warning the second
    line's box within 4 px of the file's `body`. After OK on the notice the screen is `menu` with the focus the
    file's `after.focus` names (on the computer the ring on the menu's first button, "New game" or "Juego nuevo").
12. **Budgets and names.** `bun scripts/check-line-budgets.ts` passes with no budget raised; `pnpm lint`,
    `pnpm typecheck` and `pnpm test` pass; names are full words.

## Edge cases (`build`'s quality bar; each is settled by a test or a run)

- **The person leaves mid-way.** Closing or reloading the page with the card up: criterion 3. Back on a phone with the
  card up gives the safe answer, as for any dialog (journey: the browser's Back closes it and the menu shows).
- **Slow or failed network.** The card needs nothing from the network. A language's words arriving late: the title is
  a message name, so it is written again when they arrive (unit test with a late words file, as the flashing warning
  has).
- **The smallest phone.** Criterion 5 at 360 by 640, 640 by 360 and the Site's 310 by 174 box.
- **WebKit.** The journeys of criteria 1, 5 and 7 run on the WebKit profiles too. WebKit hides the renderer's name, so
  on a real iPad the card is never needed; the test's stand-in renderer makes it show there.

## Boundaries

- One new look and no other: the `full` dialog, in `Dialog.svelte` (its classes kept beside the `short` ones there:
  the `look` part is at 550 of 550) and the modal's wrapper in `Shell.svelte` (no dimmed layer, no room kept for
  pop-ups, under a full dialog). A dialog without `full` is drawn exactly as today: no other question's picture
  moves (a journey holds the language question's card box and button boxes equal before and after the wrapper). The
  flashing-lights warning's look does move, by the owner's D1 answer; the journeys that meet it (`menus-help`,
  `controls-banner`) keep every assertion. If a criterion cannot be met within this, stop and report.
- Not here: the six-button touch layout (step 10c's card); "Turn your screen" on the stack; the pop-ups' side column
  and the pop-up gap below; the Site's frame size (its own held row); any level above `question`.
- Said once, not fixed: with the notice gone, a five-second pop-up over Settings in the 212 px box at Bigger text 2
  can still cover Back. Journey "20 (E2, I1)" keeps its `knownGap` filter for that, on the stand-in pop-up
  (criterion 10); the card's own journey has none (criteria 5 and 6). A queue row for the pop-up gap is offered to
  the lead.
- The build starts from `main` after #242 merges, in its own pull request, inside step 10a's slice (its walk and
  design round cover it). #242 and its branch are not touched.

## Files and their owner (one builder owns all; counts are estimates)

| File | Change | Part, lines now of budget |
|---|---|---|
| `packages/shell/src/features/parts/modals.ts` | new, about 45 | pieces, 381 of 450 |
| `packages/shell/src/features/parts/parts.ts` | the `waiting` line out, `createModals` in, about -8 | pieces |
| `packages/shell/src/features/parts/Popups.svelte` | frame loop to observers, about +4 | pieces |
| `packages/shell/src/features/parts/Dialog.svelte` | the `full` look and the words wrapper, about +14 | pieces |
| `packages/shell/src/features/root/Shell.svelte` | the wrapper under a full dialog, about +2 | root, 343 of 350 |
| `packages/shell/src/features/startup/startup.ts` | new step `tellSlowDevice`, `Marks` gains `gpuNoted`, `askFlashing` asks `full`, about +15 | host, 427 of 450 |
| `packages/shell/src/features/start/start.ts` | four lines out, one step in, about -3 | start, 699 of 700 |
| `packages/shell/messages/*.json` and the compiled messages | two names in, one out | count first |
| `packages/shell/tests/features/parts/modals.test.ts` | new | tests |
| `packages/shell/tests/features/startup/startup.test.ts`, `words/words.test.ts` | cases added or moved | tests |
| `packages/shell/tests/lib/fixture.ts` | `noGraphicsCard` kept for the card; one stand-in pop-up helper | tests |
| `packages/shell/tests/journeys/{small-screens,page,touch-forgiving,fill-the-screen,controls-banner}.spec.ts` | as the criteria say | tests |
| `docs/superpowers/flaky/2026-12-09-small-screens-notice-over-controls.md` | `Closed:` line | notes |

Count with `bun scripts/check-line-budgets.ts` before the first line (the counts above are `main` 1be9107, before
#242; after it `start` is 700 of 700, so `start.ts`'s change must not add a line, and `pieces` also holds #242's
`clock.ts`). A part that would pass its budget is split, never raised. Also new:
`packages/shell/tests/fixtures/notice-modal/{full,flash}/*.json` (the mockup's 72 measurements, criterion 11).

## Reaches (Graphify at de83a0f, behind `main`; the rest by search at 1be9107)

- `parts.ts` is read by `start.ts`, `host.ts`, `make-host.ts`, `navigate.ts`, `languages.ts`, `startup.ts`,
  `Dialog.svelte`, `Popups.svelte`, `Shell.svelte`; tested by `parts.test.ts`. Its callers' calls do not change.
- `startup.ts` is read by `start.ts` only; tested by `startup.test.ts`.
- `noGraphicsCard`, `gpuNoted`, `gpuWarning`: `start.ts`, `formats.ts`, `settings.ts`, the six message files, the five
  journey files above, `fixture.ts`, and the unit tests `settings`, `access/presets`, `parts`, `words`.
- `controls-banner/hints.ts`: with a dialog up the strip shows the dialog's hints (`dialog: true`); the card is a
  dialog, so no change, checked by criterion 7's journey in the framed box.
- Examples: `harness/cases/core/one-more-episode.ts` sets `gpuNoted`; nothing to change, it rides the next pin bump.
  Site: nothing.
- Journeys and screens: start-up, main menu, Settings, pause, play (pop-ups only).

## The plan, test first (each task ends with its checks through `check.mjs` and a commit with `Checked:`)

1. `modals.test.ts` (criterion 8), failing; then `modals.ts`, and `parts.ts` onto it. `parts.test.ts` unchanged, green.
2. `startup.test.ts`: `tellSlowDevice` is needed only with a software renderer, the warning on and no mark; it asks at
   level `notice` and sets the mark after the answer (criteria 3, 4). Then the step, and `start.ts` uses it.
3. Words: the two names in six files, `noGraphicsCard` out; `words.test.ts`.
4. Journeys for criteria 1, 2, 5, 6, 7, failing first on `main`'s pop-up; the fixture's stand-in pop-up and
   criterion 10's moves, each journey still green.
5. Row 6-n: criterion 9's journey failing; `Popups.svelte` onto observers; the `frames(page, 2)` waits out; the flaky
   record closed.
6. `verify` drives the journey by hand on the small phone and the 212 px box; criterion 11's journey and its 108
   pictures, each beside its mockup board; budgets, lint, typecheck, unit tests; the draft pull request with its preview link.

Patterns: State with Pushdown Automata (the modal stack); Chain of Responsibility (the start-up steps); Observer (the
pop-ups' place). KISS, DRY, YAGNI, SOLID and separation of concerns: the card is reused, the stack is its own small
file with one job, and only levels with a user exist.

## Calls made in writing (the planner's; the owner may overrule any)

- One line, no reason (the owner saw it on both mockups and did not change it).
- The flashing-lights warning keeps its second line, so in the two shortest boxes at the bigger sizes its words
  scroll above a button that stays whole (today, as a card, its button is the part that falls under the fade there).
  In the Site's 310 by 174 box at Bigger text 2 with the letters, in Spanish, only the title shows before a swipe.
  The words area scrolls by touch and by the wheel only: the boxes where it scrolls are phone-sized, and the words
  are read aloud whole either way. Arrow keys for it wait for a user (YAGNI).
- "Pick your language" stays a card: it is a list of answers, not a page to read and close.
- Levels are named, not numbered, and only two exist.
- The old pop-up's setting `gpuNoted` and the page file's `gpuWarning` keep their names: saved settings and games'
  page files keep working.
