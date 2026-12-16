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
- **Open, D1:** the mockup, https://claude.ai/artifact/1Y9GpU7FKPkHhNFwWnnBDx (pictures, measurements and the script
  that made them: `/mnt/project-files/step-10a-build/notice-modal-mockup/`). One card is with the owner, recommended
  "Build it as drawn". The build waits for that answer and follows the approved pictures exactly; a different answer
  changes this spec first.

## Outcome

On a device with no graphics card the game can use, the player sees one card before the main menu, once: "This game
may run slowly on this device", with one big OK. It never shows in play, over Pause or over any button. After OK the
main menu is whole, and the card never comes back on that device.

## The design

**The card is the shell's own question card** (`parts/Dialog.svelte`), the one the flashing-lights warning uses: a
title and one main button, no second line. Nothing new is drawn (DRY). The mockup's pictures are that real card on
the live test game with the new words written in, so the build cannot drift from it.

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
   languages: the card is inside the game's box, its title and its button are whole and in view without scrolling,
   no word is cut or broken over two lines (Japanese and Chinese excepted, as journey 18 does), and the button is at
   least 44 px tall. (A new journey, "S10a-1d: the card is whole"; it has no filter.)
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
11. **Pictures, every board.** The mockup has 72 boards: six sizes (640 by 360, 360 by 640, the framed 212 px box,
    the Site's 310 by 174 box, the tablet, the computer) by six looks (English and Spanish, each at Normal, at Bigger
    text 2, and at Bigger text 2 with the letters) by two steps (the card, and the menu after OK). The build shoots
    the same 72 and the reviewer reads each beside its mockup board: any difference blocks the merge (owner,
    2026-12-16 18:22 UTC). A program judges the numbers: the 36 `shots/*.json` of the mockup are copied into
    `packages/shell/tests/fixtures/notice-modal/`, and a journey holds, for each of the 36, the card's box and the
    button's box within 4 px of the file's, the button's words equal, nothing hidden (`listHides` and `cardHides`
    0), and after OK the screen `menu` with the focus the file's `after.focus` names (on the computer the ring on
    the menu's first button, "New game" or "Juego nuevo").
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

- No new look: no change to `Dialog.svelte`'s layout or to `theme/`. If a criterion cannot be met without one, stop
  and report.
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
| `packages/shell/src/features/startup/startup.ts` | new step `tellSlowDevice`, `Marks` gains `gpuNoted`, about +14 | host, 427 of 450 |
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
`packages/shell/tests/fixtures/notice-modal/*.json` (the mockup's 36 measurements, criterion 11).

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
6. `verify` drives the journey by hand on the small phone and the 212 px box; criterion 11's journey and its 72
   pictures, each beside its mockup board; budgets, lint, typecheck, unit tests; the draft pull request with its preview link.

Patterns: State with Pushdown Automata (the modal stack); Chain of Responsibility (the start-up steps); Observer (the
pop-ups' place). KISS, DRY, YAGNI, SOLID and separation of concerns: the card is reused, the stack is its own small
file with one job, and only levels with a user exist.

## Calls made in writing (the planner's; the owner may overrule any)

- One line, no reason (D1 asks the owner).
- The card comes before the menu rather than over a menu that shows behind it: the shell never draws a screen under a
  question, and in the short boxes there is no room for both.
- Levels are named, not numbered, and only two exist.
- The old pop-up's setting `gpuNoted` and the page file's `gpuWarning` keep their names: saved settings and games'
  page files keep working.
