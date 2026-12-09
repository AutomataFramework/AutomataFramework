# Roadmap step 5: saves, with its example

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. It is the first slice run fully the
kit's way (owner, 2026-12-08 15:17 UTC: "we start the right way on step 5"): built with the Gauntlet loop, closed
by the slice end. The build is three units, one pull request each, in three repos, then five slice-end units (table
under "Units"). Staged because the units wait on each other and every owner decision is answered (D1 to D7). Spec and
plan: this plan session (Fable 5.2, medium). Plan audit: Opus 5.5, medium, a fresh thread. Slice lead: Fable 5.2,
medium. Builders, fixes and critics: Opus 5.5, medium. The one review of each lane 2 unit: Fable 5.2, medium. The
owner's 2026-12-01 17:21 UTC rule covers the merges.

Sources: `docs/superpowers/queue.md` rows 5 and 5-t; the owner's card answers of 2026-12-02 on the old template's
parts 29 (14:59 UTC, "Yes, at step 5") and 30 (15:04 UTC, "Yes, at step 5"), where nothing is copied from the
template, only what it did; `2026-12-02-back-on-track-design.md` (what a step is, and step 5's patterns);
`owner-rules.md`; `REVIEW.md`; the skills `staged-path`, `gauntlet`, `build`, `review`, `visual-check`, `release`.
Read at `main` b85c71c, 2026-12-08T18:16Z. Graphify's index is at b837c1f; of the files this plan names, only
`play/session.ts` changed between the two (`git diff --stat b837c1f b85c71c`: three lines, the finger-end events
of #147, with the same imports and callers), and it was read by hand at b85c71c.

**Goal:** a player sees at a glance which save is which, and that the game has saved. Each save card shows a small
picture of the game as they left it, how long they have played and when it was saved; a small sign shows while the
game saves. One example shows saving, coming back after a reload, and several saves side by side.

**What is already there (not rebuilt):** four slots (Autosave, Save 1 to 3) behind `createSaves` in core, written
when play pauses and when the page is hidden (this step changes when: D7), never after a win or lose; the saves list a screen file asks for with
`"from": "saves"`; Continue; versions and their steps; a save from a newer version kept and never written over; a
copy to the device and "Bring in a save", which only a game that lists them has.

**Architecture:** the save file is the Memento and stays plain JSON; it gains two optional facts, `played` and
`picture`. Core checks both at its boundary, on the way in and on the way out, so nothing else has to. The slots
stay a Repository behind the `KeyValue` port (ports and adapters; `browserStore` is the browser's adapter). The
shell's play session counts play time and asks for a picture just before it writes; the sign is an Observer of the
bus's `saved` event with an injected clock. The save cards are one Svelte file that draws what the Host facade
hands it.

**Tech stack:** Svelte 5, Nano Stores, Paraglide words (English and Spanish), anime.js for every move, Zod 4. No
new dependency.

## Product decisions

Each is asked as a card, one at a time, with the recommendation below; the plan is written on the recommendations.
The spec may merge with them open; each build unit waits for the decisions its row names.

- **D1, a Save button: answered by the owner, 2026-12-08 18:55 UTC, card "Save into a slot you pick", and in
  their words the same minute: "We should be able to load and save from pause menu".** So the pause screen has
  Save and Load. Save opens "Save your game", the three slots Save 1 to 3 as cards (never the Autosave): an empty
  slot is saved into at once and the sign shows; a slot that holds a save asks "Save over Save 2?" first. Load
  opens "Your saves". Criterion 13 says it all. The big games do the same (The Last of Us Part II, Zelda: Tears
  of the Kingdom, Elden Ring's kin with manual saves: Save and Load on pause, a list of slots, a question before a
  save is written over). The new screens are in the mockup (boards "Pause with Save and Load", "Save: pick a
  slot", "The save-over question"), and D2's OK covers them.
- **D6, what the game writes by itself once the player picks slots: answered by the owner, 2026-12-08 19:00
  UTC, card "Autosave only", as recommended.** Today a
  playthrough owns one of Save 1 to 3 and every pause writes that slot and the Autosave. With slots the player
  picks, that would write over a save the player made on purpose the next time they pause. Answered, and
  planned here: the game writes only the Autosave by itself (when is D7);
  Save 1 to 3 change only when the player saves into them or deletes them. It is what the big games do, and a
  save a player made stays what they made. What it changes: a new game no longer takes a slot, and an empty slot
  on "Your saves" is a plain card, no longer a way to start a new game (criteria 10 and 13).
- **D7, when the game autosaves: said by the owner, 2026-12-08 19:02 UTC: "We should autosave not because we
  paused but because it's a triggered event like checkpoint or completion".** So pausing no longer saves. The
  game autosaves when the game itself says so: core gains one plain call, `checkpoint()`, that a game's `update`
  or a system makes when the player has reached something worth keeping (a star collected, a door passed), and
  the session autosaves at the end of that step; and at a completion, which is the start of the next episode, as
  today. The sign then shows in play (board "The saving sign, in play"). This brings the call itself forward
  from step 14 (part 28); step 14 keeps the checkpoint things a level holds (part 47), coming back at a
  checkpoint (42, 46) and its sound. What follows from it is in criterion 13b: leaving a game with play that is
  not saved asks first. One thing the owner's sentence left open went to them as a card, whether the game
  also autosaves when the player leaves or hides the page in play, and they answered it 2026-12-08 19:10 UTC:
  "Yes, save as they leave". It is a safety net, because a phone closes a page without asking and a browser
  cannot show a "you will lose your game" question then.
- **D2, the look of a save card: answered by the owner, 2026-12-08 19:01 UTC, typed: "Rows, keep auto save slot
  pinned to top".** The mockup (owner 2026-12-08 13:10 UTC "do a mockup of new ui before building"),
  https://claude.ai/artifact/F3pRdw7c2EVKCUSDu8Hubv, showed two: A, rows with the picture on the left, and B, tiles
  with the picture on top, each on the small phone and the computer, and the saving sign. The owner picked A,
  and the Autosave card is always the first on "Your saves", whatever is newest; Save 1 to 3 follow, the newest
  first as today (criterion 5). It is how the big games lay saves out (Zelda: Tears of the Kingdom, The Last of Us Part II, Elden Ring:
  one column, picture left, facts right), one column is reached by a thumb and by up and down on a pad, and words
  have room at the biggest text size. The same mockup had the other
  new things this step puts on a screen, each on the small phone and the computer, when the owner answered, and
  this spec said their OK of D2 covers them: the pause screen with the saving sign (boards "Pause, saving"), the pause screen when the save
  could not be kept (boards "Pause, the save could not be kept"; after D7 the sign shows on the pause screen
  only after a Save by hand, and the notice when a save by hand or the last autosave failed), and D5's bin and question (boards "Rows with
  delete", "The delete question"), and D1's boards ("Pause with Save and Load", "Save: pick a slot", "The
  save-over question"). Two boards were added after the answer: "The load question" and "The leave question" (D7), the same dialog
  as the delete and the save-over questions with their own words (plan audit 2's recheck nit); the owner has
  the mockup link with them, and sees them,
  with every changed screen, on the screens page before S5-1 merges (`visual-check`), and may change any of them
  there.
- **D3, the Gauntlet bar: answered by the owner, 2026-12-08 19:47 UTC, card "Just meet the plan's checks", and
  typed the same minute: "It's clear enough from the mockup".** So there is no comparison with other games'
  save screens (the planner had proposed a blind side-by-side with Zelda: Tears of the Kingdom and The Last of
  Us Part II). The bar is this spec's own criteria and the mockup as the owner saw it (version
  1796756667-f8ad): the screens pass when the criteria's checks pass and they match the mockup's boards, in at
  most 3 rounds of build and judge.
- **D4, room in the shell: answered by the owner, 2026-12-08 19:41 UTC, card "Split the three parts", as
  recommended (their rule of 2026-12-02 15:39 UTC: a part near its budget is split, not raised; a part over its
  budget is a card naming the part).** Counted at b85c71c with `bun scripts/check-line-budgets.ts`: `pieces`
  1194 of 1200, `flow` 728 of 750, `start` 850 of 850, `screens` 815 of 850. Step 5 adds about 190 lines to the
  shell (table under "The shell's parts"). Answered, and planned here, three splits and no raise of a part
  that stays whole: a new part `saves` (the `saves-screen` feature moved up out of `pieces`, budget 350); `flow`
  split into `flow` (300) and `play` (650); `start` split into `facade` (the host builder, one file moved, 250)
  and `start` (700). The budgets in all go from 7650 to 8300
  (8150 before D1 was answered: Save and Load on pause add about 50 lines to `saves` and 40 to `play`, and D7's
  checkpoints about 35 more to `play`).
- **D5, deleting a save: answered by the owner, 2026-12-08 19:41 UTC, card "Yes, add delete now", as
  recommended (`REVIEW.md`'s standing rule: every journey creates, reads, updates and deletes what a person can
  make in it).** A person makes saves and writes over them but cannot delete one today. Answered,
  and planned here: delete joins step 5. Each kept save has a bin button beside it; pressing it asks "Delete Save
  2? You can't get it back." with "Keep it" as the main button and "Delete" beside it (criterion 13a). The big
  games all let a player delete a save, behind a question.
- Settled by the owner, not reopened: a picture and the play time on each save card (part 29, which said "from
  just before pausing"; D7 moves the moment to when the save is made); a small saving sign kept up at least 0.35 s (part 30); "Bring in a save" is a button a game lists in
  its own files, and the starter and the examples do not list it (2026-12-02 22:32 and 22:33 UTC); one example per
  feature area (2026-12-02 02:49 UTC); no caption unless it is truly needed (2026-12-08 13:12 UTC); autosave at
  checkpoints is step 14 (part 28); the save before the newest and damaged saves' own words are step 10.

## Outcome

On "Your saves" each save is a row: a small picture of the game as it was saved, the save's name,
what it holds (the game's own details, such as its stars), how long it has been played, and when it was saved. An
empty slot has a plain dashed box. When the game saves, a small turning ring shows in a corner for at least a
third of a second, with no words. If the device cannot keep the save, the pause screen says so and says what to
do. On pause the player can Save into a slot they pick, and Load any save. The game saves by itself at checkpoints, never just because it paused. The example is a square that collects stars, and each star is a checkpoint: collect one, reload the page, press Continue, and the card shows where
the square was; pick it and the square is there.

## Layout sketch (`visual-check`; D2 as answered; the mockup above is the picture)

```
Small phone, upright (360 by 640)         Computer (1280 by 720)
+--------------------------------+        +--------------------------------------------+
|          Your saves            |        |                Your saves                  |
| +----------------------------+ |        | +----------------------------------------+ |
| | [pic ] Autosave            | |        | | [ picture ]  Autosave                  | |
| | [16:9] Stars 6 · 14 min    | |        | | [  16:9   ]  Stars 6 · 14 min played   | |
| |        Today 14:21         | |        | |              Today 14:21               | |
| +----------------------------+ |        | +----------------------------------------+ |
| | [pic ] Save 2 ...          | |        | | [ picture ]  Save 2 ...                | |
| +----------------------------+ |        | +----------------------------------------+ |
| | [pic ] Save 1 ...          | |        | | [ picture ]  Save 1 ...                | |
| +----------------------------+ |        | +----------------------------------------+ |
| | [- - ] Save 3   Empty      | |        | | [ - - - - ]  Save 3      Empty         | |
| +----------------------------+ |        | +----------------------------------------+ |
|            < Back              |        |                 < Back                     |
+--------------------------------+        +--------------------------------------------+
Main action: the Autosave, pinned on top (first row, the dark one); with no Autosave, the newest save. Way back: Back, Escape, B, the browser's Back.
The saving sign: a 36 px ring with no words, bottom right of the page area in play and top right over a menu screen (owner, #162 at 0f09b76, 2026-12-08 22:56 UTC).
```

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Unit S5-1, Framework:

1. **Play time is kept.** Every save a session writes carries `played`: the whole ticks the game has stepped in
   that run, counted by the session (one per step that ran). A new game starts at 0; a retry and the next episode
   keep counting; a load takes the save's own count. `played` is not part of the game's state: the state's hash,
   every replay and every golden stay as they are (the existing `things.spec.ts` hash journey and core's fixture
   tests pass untouched). A save written before this (no `played`) reads as its `tick`.
2. **A picture is kept.** When the session saves, it draws the game's current frame and keeps a picture of it in
   the save: a JPEG data URL, 160 by 90, the game's picture fitted to cover and centred. The journey reads the
   saved picture back: it decodes to 160 by 90, is not one flat colour, and holds the colour the player was drawn
   in (read from the page under the Normal palette). A run with no picture fails the journey: the fallback below
   is for players, never a pass for the test. It passes on the three profiles of the device matrix: `small-phone`
   and `computer` (Chromium) and `tablet` (WebKit, Safari's engine). Each run writes down which renderer drew the
   game (`rendererName2D()`), because `packages/2d` asks PixiJS for WebGPU first and a WebGPU canvas reads back
   differently from a WebGL one. The pull request lists the renderer of each run. If none of CI's runs was on
   WebGPU, the builder tries one Chromium run with WebGPU switched on; if CI's image gives no WebGPU adapter, the
   pull request says "WebGPU: assumed to pass, not tested" (owner, 2026-12-01 19:31 UTC) and the owner's walk
   (SE-4) checks a card's picture on the Mac and the iPad, where WebGPU may run. When the canvas cannot be read
   (it throws, or reads back fully clear), the save is written without a picture, the page logs one warning that
   names the renderer, and nothing else changes.
3. **Core checks the picture at its boundary.** A save's `picture` is kept only when it is a string that starts
   `data:image/jpeg;base64,` or `data:image/webp;base64,`, is at most 24,000 characters and holds only base64
   letters after the comma; anything else is dropped, on write and on read alike, and the save still reads. A file
   brought in whose `picture` is an address (`https://…`) shows the plain box, and the page asks that address for
   nothing (the journey counts requests). `played` must be a whole number, 0 or more; anything else reads as the
   save's `tick`.
4. **`list()` hands both on.** Each row of `createSaves(...).list()` gains `played` and, when there is one,
   `picture`; `aboutOf` gains `played`. `write` takes them in `about`. Core's README says so, with the save file's
   shape. A game or tool that passes neither writes the file it always wrote.
5. **Save cards.** In a `"from": "saves"` list each kept save is one button: the picture (or the plain dashed box
   when the save has none), its name ("Autosave", "Save 2"), then one small line with the game's details and the
   play time, then when it was saved. The Autosave's card is always first (D2), with the main look; after it
   come Save 1 to 3, the newest first, then the empty slots, as today; a unit case of `savesInOrder` has a Save
   newer than the Autosave and still lists the Autosave first. An empty slot's "Empty" and a newer
   version's "From a newer version of the game" are as today; empty and unread rows have the dashed box. The
   picture is decoration: it has an empty `alt`, and the button's name for a screen reader is its words.
6. **Play time in plain words.** Under a minute: "Under 1 min played". Up to an hour: "12 min played". From an
   hour: "1 h 5 min played". Rounded down; 60 ticks are a second. English and Spanish (table under "Words"); a
   pure function with unit cases at 0, 59 s, 60 s, 59 min 59 s, 1 h and 100 h.
7. **Measured, not eyeballed.** At the three sizes, in English and Spanish, at each text size and with the
   dyslexia-friendly letters on: no word of a card is cut off, no two parts overlap, every card is at least 44 px
   tall, the picture keeps 16 by 9, the page never scrolls sideways, and Back can be reached (the list scrolls
   inside the panel when four cards do not fit).
8. **The saving sign.** When a save is written the sign shows at once and stays at least 350 ms; a second save
   inside that time keeps it up 350 ms from the second, with no flicker. A unit test with an injected clock reads
   it at 0, 349 and 350 ms and across two saves; a journey with Playwright's clock sees it at 0 and 300 ms and
   gone by 600 ms after the save, once for a checkpoint in play and once for a Save by hand. It is a ring with no words on the page; a screen reader hears "Saving" once
   (`role="status"`). Its turn is an anime.js move; with Less motion it holds still. Measured at the three sizes
   on the pause screen after a Save by hand, and in play (criterion 13b): it overlaps no button.
9. **A save that cannot be kept says so.** If the write fails, core's `write` tries once more without the
   picture (core owns the retry; the session only reads how it went). If that fails too, no sign shows, the pause
   screen's notice says "This device can't keep saves right now. Free some space or leave private browsing, then
   try again." (English and Spanish), Resume still plays, and the saves already kept are as they were. Core's own
   sentence for the same problem (`cannotKeep` in `saves.ts`, which ends "then save again.") changes to the same
   words, so there is one sentence; the core test that reads it is named in the pull request. A unit test with a
   store that refuses big values, and one that refuses all; a journey with a stand-in storage that throws.
10. **Today's saving still holds, but for what D6 and D7 change.** The Autosave is written at a checkpoint, at
    the next episode and (D7's card, answered yes) when the page is hidden in play, never on pause and never after a
    win or lose; a save reads back the same after a reload and through a file; a version step still reaches a
    save. The journeys that say so today (`access.spec.ts`, `things.spec.ts`, `old-save.spec.ts`,
    `episodes.spec.ts`, `files.spec.ts`) pass; the steps that change are those that
    pause to make a save (they reach a checkpoint or Save by hand instead), read Save 1 to 3 after a pause, or
    start a new game from an empty slot (D6, D7), and each is named, with why, in the pull request. A save made before this unit (the fixture
    `test-game-version-1.json`) shows the dashed box and a play time.
11. **Fast enough.** A checkpoint's autosave, picture included, holds the game up no longer than two frames: the
    step that saves takes under 34 ms at the median of 20 checkpoints, and 100 ms at the worst, on the computer
    profile in CI (emulation evidence, not a phone's budget). The
    test game's four slots, all full with pictures, take under 150,000 characters of storage, measured.
12. **The quality bar.** Keyboard alone reaches and loads every card, and the focus ring shows only for keyboard
    focus; a pad does the same; every new word is in English and Spanish and follows a language change at once;
    each of 1 to 11 that a person can see has a journey on the device matrix with a row in
    `docs/superpowers/features.md`. Lint, typecheck, the unit tests and the line budgets pass. The four edge cases
    under "Edge cases" each have their test.
13. **Save and Load from the pause screen (D1 and D6 as answered).** A screen file lists them, never
    the shell: a button that goes to a screen holding `{"type": "list", "from": "saves", "does": "save"}` is
    Save, and a button that goes to the `"from": "saves"` list of today is Load. The test game's pause file and the
    starter's get both, after Resume, which stays the main button. The starter has no saves screen today (its
    screens are flow, hud, menu, pause and win), so it gains two screen files, `save.json` (the save list) and
    `saves.json` ("Your saves", with no file buttons), and its flow the edges from pause to each and back. Their
    labels (`save`, `load`, `saveYourGame`, `saves`) are the shell's own words, in English and Spanish, as
    `resume` and `mainMenu` are today, so the starter's own files hold no new word.
    - **Save.** "Save your game" lists Save 1, Save 2 and Save 3 as cards (criterion 5's card), in slot order,
      never the Autosave. The first empty slot has the main look, else the oldest save. Pressing an empty slot
      saves the game as it was when it paused (state, picture, play time) into it at once: the sign shows, the
      card fills in, the screen stays. Pressing a slot that holds a save asks "Save over Save 2?" with "What is in
      it now will be gone.", "Keep it" (the main button, with the focus) and "Save over it"; "Keep it", Escape,
      B and the browser's Back change nothing. A save from a newer version of the game is never written over:
      its card cannot be pressed and says "From a newer version of the game". If the write fails, criterion 9's
      notice shows and the old save in that slot is as it was. Core's `write` is the one way in; the navigator
      hears `save-slot-<slot>`.
    - **Load.** From pause, "Your saves" lists every save, the Autosave first, as from the menu. Picking one plays
      it; when play is not saved, criterion 13b's question comes first. An empty slot's card cannot be pressed.
    - **Back** from either screen is the pause screen again, and Resume plays on from where the game paused,
      unless a save was loaded.
    - D6: the game by itself writes the Autosave only; Save 1 to 3 hold what the player put there, byte for
      byte, after any number of checkpoints and pauses (a journey reaches five checkpoints, pauses five times
      and compares). A new game takes no slot.
    - By touch, by keys alone and by pad; measured as criterion 7 says on both new screens and the pause screen
      with four buttons, the sideways small phone included (the pause panel scrolls inside itself if it must).
13b. **The game autosaves at checkpoints, not on pause (D7).** Core exports `checkpoint()`: a game calls it
    inside a step; it sets a mark in the running game's context, never in the state, so the state's hash, every
    replay and every golden stay as they are (a core test steps a game that calls it and compares the hash with
    one that does not). At the end of a step that called it, the session writes the Autosave (state, picture,
    play time) and the sign shows over play, covering no HUD part and no on-screen button at the three sizes
    (measured). Many calls in one step are one save; a call on a step that wins or loses saves nothing. Pausing
    writes nothing (a journey pauses and reads storage: unchanged). The next episode saves at its start, as
    today. Hiding the page in play writes the Autosave too (D7's card, answered yes). If an autosave
    fails, play goes on and the notice of criterion 9 shows the next time the pause screen opens. The test game
    calls `checkpoint()` when its score goes up and the starter where its own score does, so Continue still
    appears after play; core's README says in three lines when to call it.
    **Leaving play that is not saved asks first.** The session knows whether a step has run since the last save
    (by hand or by itself). When one has, Load's pick and the pause screen's Main menu ask "Load Save 1?" or
    "Leave the game?" with "What you did since your last save will be lost.", "Keep playing" (the main button,
    with the focus) and "Load" or "Leave"; "Keep playing", Escape, B and the browser's Back change nothing.
    When nothing ran since the last save, nothing is asked. A unit test of the session's mark (new game, a
    step, a checkpoint, a save by hand, a load) and a journey by touch, by keys alone and by pad.
13a. **Deleting a save (D5 as answered).** In a `"from": "saves"` list
    each kept save, and each save from a newer version, has a bin button beside its card (48 px or more each way,
    read aloud as "Delete Save 2"); an empty slot has none. Pressing it asks "Delete Save 2?" with "You can't get
    it back.", "Keep it" (the main button, with the focus) and "Delete". "Keep it", Escape, B and the browser's
    Back change nothing. "Delete" empties that slot only: its card reads "Empty", the Autosave is its own card
    and stays unless it is the one deleted, the focus lands on the card's place, and when no save is left the
    menu's Continue is gone. Core gains `remove(slot)` on `createSaves`, which refuses an unknown slot and never
    throws on a store that fails. The saves journey now makes a save, reads it, writes over it and deletes it,
    by touch, by keys alone and by pad.

Unit S5-2, Examples:

14. `examples/core/save-and-come-back` is a small game on the framework's own stack: the square and the stars are
    Koota entities with `position2D`, the star count is in the store. Its files sit in `config/` and `screens/` as
    the layout rule says; it has no `content/` folder, because it has no content file (stars appear from the
    game's seed), as step 4's example has none. They give it: the top bar and "Click to try"; a menu with Continue (only with a
    save) and New game; play with a HUD that counts stars; pause with Resume, Save, Load and Main menu; "Save your game"; "Your saves" with the
    star count as each card's detail. It lists no copy-to-device and no "Bring in a save" button (owner,
    2026-12-02 22:33 UTC). Its README says what it shows, how it was made, when the game saves, how a game would
    turn the file buttons on, and its patterns, in the form of step 4's. Harness cases, each a row in the Examples
    feature map, on the three sizes: play is seen 0.5 s and 3.5 s apart and the square or the count changed; collecting a star
    shows the sign and writes the Autosave, and pausing writes nothing; after a reload Continue opens the saves, the card has a picture that is not blank, the star
    count and a play time, and picking it puts the square where it was with the same state hash; a Save by hand
    newer than the Autosave lists both cards, the Autosave first (D6: a new game takes no slot); from pause, Save into Save 2, play on, Load Save 2 and the square is back where it was saved; a save is deleted and its
    slot reads "Empty". The controls strip cases cover it. The pull request
    has its playable preview link.

Unit S5-3, Site:

15. The examples list has a row for it under "Menus and screens", after step 4's, shown as that row is (in
    preview builds only until the core batch goes live), with a test that the row is there and its frame loads.

The slice end (units SE-1 to SE-5):

16. The walk's audit file has one line per step of every journey the slice added or changed, each PASS with its
    evidence, at a named commit, with a keyboard-only and a pad-only walk of the saves screen. The design round's
    reviewer looked at every screenshot of the changed screens at the three sizes, and its Important findings are
    fixed and looked at again. The owner got one screens page link and the steps for their own walk, and their
    approval of each changed picture is a line under "Approved screens" in `history.md`. The retrospective's audit
    names every loop the slice ran and each lesson's home (a test, a `REVIEW.md` line, or the one rule-change pull
    request), or says nothing was learned.

## Edge cases (`build`'s quality bar; each is settled by a test or a run, never by reading the code)

- **The person leaves mid-save** (closes, hides or goes back while the game saves). The picture is taken and the
  file written in one synchronous step with no wait in it, so a save is whole or absent. Test: a journey reaches a
  checkpoint, hides the page on that same frame and reloads at once, 20 times with a fixed seed for when;
  Continue always lists a save that reads, never "damaged". Twenty more hide the page
  in play away from any checkpoint (the hidden-page save, D7's card answered yes) and read the same. A unit test: a store whose `set` throws half way leaves the old save readable.
- **A slow or failed network.** Saves use no network. Test: the journey of criterion 2 reaches a checkpoint, goes
  offline, pauses, opens "Your saves" and loads the Autosave; the request count while offline is 0, and the pictures
  show (they are data, not addresses).
- **The smallest phone.** Criterion 7's measures run on the small phone upright and sideways, at the biggest text
  size, in Spanish. Row 4-m (the sideways small phone's short game box) is known and not this unit's: the saves
  list scrolls inside its panel there, and the measure checks Back is still reached.
- **Safari's engine.** Reading a canvas back is where engines differ: the whole of `saves.spec.ts` and `save-cards.spec.ts`, the picture
  (criterion 2) and the sign (8) included, runs on the `tablet` profile (an iPad on WebKit) in CI's browser job,
  named in the pull request with the renderer each run drew with. WebGPU is the second place engines differ: it
  is run, or written "assumed to pass, not tested" and looked at by the owner in SE-4 (criterion 2). Safari's
  private browsing, where storage may refuse, is criterion 9.

## Boundaries

- Not built: a Save button on the HUD or a quick-save key (saving by hand is from pause); renaming a save (a save has no
  name of its own to change: its name is its slot);
  checkpoint things in a level, their sound and coming back at one (step 14; the `checkpoint()` call itself is
  D7, here); the save before the newest and damaged saves' own words (step 10); cloud
  saves; a picture for a game drawn outside the shell's stage (`packages/2d`'s own `run` keeps no saves); a
  setting to turn the sign or the pictures off; a picture bigger than 160 by 90.
- Not changed: the save file's `format` (still 1: both new keys are optional, and an older framework reading a
  newer file ignores them); slot names and count; when the game saves by itself (what it
  writes then is D6); `importSlot`, `exportName`. The starter's files do change (criterion 13): see "Reaches".
- The shell's shared test game keeps its screens' files. Its saves list gains pictures and play times by itself;
  any journey step that changes for it is named, with why, in the pull request.
- Budget: S5-1 about 10 hours of builder time (6 before D1 and D7), S5-2 about 2, S5-3 under 1, the slice end about 4 across its
  threads. Overrun is twice that. Gauntlet rounds: 3 (Settings), then stop and report.

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| S5-1 | Framework, lane 2 (`packages/core/`, `packages/shell/`) | this spec merged; no owner decision | the files under "Files, S5-1", shared out among four builder threads under "Building S5-1 in parallel" | criteria 1 to 13b | 1 to 13b |
| S5-2 | Examples, lane 2 (root `package.json`) | S5-1 merged and its `preview` packages on npm | `examples/core/save-and-come-back/`, its harness cases and feature-map rows, the `@automataframework/*` versions | the example | 14 |
| S5-3 | Site, lane 2 (`src/`) | S5-2 merged and on the Examples preview Worker | the row in `src/examples/list.ts` and its test | the row | 15 |
| SE-1 | walk, a fresh thread (Opus 5.5, medium), never a builder | S5-1 to S5-3 merged and green | `audits/<date>-step-5-saves-e2e-walk.md` | every step PASS | 16 |
| SE-2 | design round, a fresh reviewer (Fable 5.2, medium); fixes by the unit's builder | S5-1 to S5-3 merged; runs beside SE-1 | its findings; the fixes in one pull request per repo touched | every screenshot checked, fixes looked at again | 16 |
| SE-3 | screens page (the coordinator) | SE-1 and SE-2 done | one link, grouped by flow, each screen at each size with its name and commit, old beside new | the owner has the link | 16 |
| SE-4 | the owner's walk | SE-3, and every step of SE-1 passing | steps written for the owner (iPad and Mac, on the preview links), one of them: pause, open "Your saves" and see that the card's picture shows the game, on the Mac and on the iPad (criterion 2's WebGPU check) | the owner's word, and the "Approved screens" line | 16 |
| SE-5 | retrospective, a fresh thread (Opus 5.5, medium) | SE-4 | `audits/<date>-step-5-saves-retrospective.md`; at most one rule-change pull request (lane 3, the owner's yes) | lessons homed, memory tidied, rules pruned | 16 |

S5-1 is one pull request, S5-2 one, S5-3 one: all builder work of a repo ships together. S5-1 is built by
several threads at once ("Building S5-1 in parallel" below) and still ships as that one pull request. S5-2 and S5-3 are small
and their approach is plain: each builder writes its own short plan in its pull request body from criteria 14 and
15, following step 4's example (`settings-for-everyone`, Examples #68) and its Site row (Site #165), with its
repo's `this-repo` and `verify` skills. A changed picture in S5-1 goes on the screens page for the owner before
that pull request merges (`visual-check`); SE-3 is the whole slice's page. Step 6 starts when SE-5's pull request
is open, or nothing was learned.

## Building S5-1 in parallel (owner, 2026-12-08 19:48 UTC: "You can have multiple threads going for the same step btw")

S5-1 is cut into four parts that own different files, so no two threads write the same file. Each part is a
builder thread (Opus 5.5, medium). The slice still ships as one branch and one pull request with one review.

**One shared branch (owner card, 2026-12-08 19:58 UTC: "All push to one shared branch").** Every part pushes
to the one slice branch; no part has a branch of its own, so no branch is left without a pull request and none
needs deleting. This is the owner's exception, for S5-1, to "one writer per branch at a time" in `staged-path`:
the writers are kept apart by the files they own, not by the branch.

- The slice branch is the branch of the first thread the coordinator starts (S5-1a's). The coordinator names it
  in every later brief, with the owner's answer, which is each thread's permission to push there.
- At most 2 parts write at once, inside the limit of 3.
- A part commits only files it owns, and names its part first in each commit's subject ("S5-1b: ...").
- Before each push a part fetches the slice branch and merges it in with a merge commit. It never rebases and
  never force-pushes. Since no two parts own the same file, that merge is clean; one that is not means a part
  wrote a file it does not own: it stops and tells the coordinator.
- Live state: one file cannot have two writers, so each part keeps its four lines in its own file,
  `docs/superpowers/live/<slice branch>-<part>.md` (for example `...-s5-1b.md`), and deletes it in the commit
  where it reports. S5-1d, the last to finish, also checks that none is left before the review.
- S5-1d opens the draft pull request from the slice branch when it starts, and is the one thread that marks it
  ready, answers the review and queues the merge. Fixes after the review go to the part that owns the file.

| Part | Starts | Owns (and nothing else) | Tasks | Its own check before it reports |
|---|---|---|---|---|
| S5-1a, the ground | at once | `packages/shell/tests/parts.ts`, `tests/architecture.test.ts`; the move of `start/host.ts` to `make-host/make-host.ts` and of the `SaveRow` type to `host/host.ts` with its two new optional fields, and the lines those two moves change elsewhere, in the same commit: the import in `start/start.ts` (line 63), the type's old home in `saves-screen/saves-screen.ts` and the import in `saves-screen/files.ts` (line 2); all of `host/host.ts`, with every new member of the `Host` type that S5-1c draws from and S5-1d fills (the `saving` store, the pause notice for a save that could not be kept, whether play is saved, and the save, load and delete calls), each with a do-nothing stand-in in `make-host.ts` so the shell typechecks and runs as before; every word of the Words table in `packages/shell/messages/en.json` and `es.json`; `playwright.config.ts` (the journeys `saves` and `save-cards` on `tablet` and `computer`) | S5-1.1 | the architecture test, the line budgets, typecheck, every shell unit test as before |
| S5-1b, core | at once, beside S5-1a | everything under `packages/core/`: `saves/picture.ts`, `saves/saves.ts`, `game/game.ts`, `context/context.ts`, `index.ts`, the README, core's tests | S5-1.3, and the core halves of S5-1.9 (`remove`) and S5-1.9b (`checkpoint()`) | core's unit tests, typecheck, the budgets |
| S5-1c, what is drawn | when S5-1a has reported its checks green on the slice branch | `saves-screen/played.ts`, `sign.ts`, `SavingSign.svelte`, `SaveCard.svelte`, `saves-screen.ts` (the order, Autosave first), `screens/List.svelte`, `Shell.svelte`, `formats/formats.ts` (the list's `"does": "save"`), and the journey `save-cards.spec.ts` (criteria 5, 6, 7, 8's look) with its feature-map rows | S5-1.6, S5-1.7, the drawn halves of S5-1.9 (the bin) and S5-1.9a (the save list) | its unit tests; `save-cards.spec.ts` on stand-in rows; the measures of criterion 7 |
| S5-1d, what happens (owns the pull request) | when S5-1a and S5-1b have reported their checks green on the slice branch | `play/session.ts`, `navigate/navigate.ts`, `saves-screen/picture.ts`, `make-host/make-host.ts` after its move, `start/start.ts`, the test game's and the starter's files, the journey `saves.spec.ts` and every changed step of an existing journey, with its feature-map rows | S5-1.2, S5-1.4, S5-1.5, S5-1.8, the rest of S5-1.9, S5-1.9a and S5-1.9b, S5-1.10 | everything in S5-1.10, on the slice branch with all four parts in |

- After S5-1a has reported, `start/start.ts` and `make-host/make-host.ts` are S5-1d's and
  `saves-screen/saves-screen.ts` is S5-1c's; `host/host.ts` and `saves-screen/files.ts` stay S5-1a's, and no later
  part edits them: a `Host` member found missing goes to the coordinator, who has S5-1a's thread add it.
- S5-1c sends events (`save-slot-<slot>`, `delete-slot-<slot>`) and draws rows it is handed; S5-1d hears the
  events and makes the rows. The names of those events, the `SaveRow` fields and the words are fixed by this spec
  and by S5-1a, so neither waits on the other's code.
- `docs/superpowers/features.md` is the one file two parts add rows to (S5-1c and S5-1d): each adds its own rows
  at the end of its own journey's block, and S5-1d adds its last rows after S5-1c has reported, on top of S5-1c's rows.
- A part that finds it must change a file another part owns stops and tells the coordinator; it does not edit it.
- The coordinator starts S5-1a and S5-1b together, then S5-1c and S5-1d together. The one reviewer (Fable 5.2,
  medium) reads the whole pull request once, after S5-1d reports.

## The Gauntlet (`gauntlet`; the coordinator fills the two blanks and starts the lead)

- `[GOAL]`: "Save cards with a picture and the play time, a saving sign, Save and Load from pause, and the example `save-and-come-back`,
  as `docs/superpowers/specs/2026-12-08-step-5-saves-design.md` says: its criteria and its mockup are the bar
  (owner, D3)."
- `[OPTIONAL REFERENCES]`: the mockup, https://claude.ai/artifact/F3pRdw7c2EVKCUSDu8Hubv; no other game (D3).
- The line that travels with the lead: "Stop after 3 rounds and report the bar reached, the evidence and what is
  left."
- The lead (Fable 5.2, medium) only reads. It splits each unit into the smallest pieces that can be judged alone
  and writes each builder's and critic's brief; the coordinator starts them (Opus 5.5, medium) as threads, at most
  5 at once and 3 writing. This spec fixes what each unit owns and the criteria, and for S5-1 the four parts built side by
  side (below); how a part is cut finer is the lead's call, inside that part's files only.
- A critic is not the review. Each lane 2 pull request still gets its one fresh reviewer (Fable 5.2, medium) after
  the Gauntlet's last round, and a fix nobody judged never passes.

## The shell's parts (D4 as answered; `packages/shell/tests/parts.ts`, counted at b85c71c)

| Part | Features, in layer order | Lines today | After step 5, about | Budget |
|---|---|---|---|---|
| `pieces` | parts, loading, error, host, hud, frame-counter, startup, controls-banner | 1194 (80 of them `saves-screen`) | 1125 | 1200 |
| `saves` (new) | saves-screen | 80 | 325 (with D5's bin and D1's save list) | 350 |
| `screens` | screens | 815 | 805 | 850 |
| `flow` | flow, next-episode | 728 with `play` | 240 | 300 |
| `play` (new) | play, navigate | | 605 (with D5's question, D1's save into a slot and D7's checkpoints) | 650 |
| `facade` (new) | make-host (`start/host.ts` moved, unchanged) | 175, in `start` today | 185 | 250 |
| `start` | start | 850 | 680 | 700 |

The layer list in `tests/architecture.test.ts` changes in two places, and so does the name of its first test,
which spells the list out (line 40). `saves-screen` moves from after `loading` to
after `controls-screen`: it imports only core and its own files (Graphify: its readers are `files.ts`, its test,
`screens/List.svelte` and `host/host.ts`), and the one upward reader, `host/host.ts`, stops reading it because the
`SaveRow` type moves into `host/host.ts`, beside `ControlRow`. `make-host` is added after `debug`, before `start`:
`start/host.ts` imports nothing from `debug`, `flow`, `play` or `navigate` (searched at b85c71c), and its one
importer is `start/start.ts`. The split of `flow` moves no file. Other parts keep their budgets and gain no line:
`look` is at 546 of 550, so the card's and the box's classes are written in `SaveCard.svelte` itself, not in
`theme/classes.ts`. Core goes from 2551 to about 2610 of 3500. A part that would still pass its budget is a new
card naming the part, never a quiet move of lines.

## Reaches (Graphify at b837c1f; `play/session.ts` read by hand at b85c71c, the rest unchanged since)

- Core `saves/saves.ts`: `createSaves` is called by the shell's `start/start.ts` `begin()` and typed in
  `play/session.ts`, `saves-screen/files.ts` and `start/host.ts`; its tests are core's `saves.test.ts`,
  `version.test.ts`, `systems.test.ts`, `take-press.test.ts`, `store.test.ts`, `main-fixture.test.ts` and
  `world.test.ts`. `list()`'s readers: `start/host.ts` (the rows), `play/session.ts` (`hasSave`, `newGame`,
  `newestSave`) and `saves-screen/files.ts` (`copyNewest`). `KeyValue` is also read by `settings/settings.ts` and
  `saves/store.ts`. `slots` and `core/src/index.ts` are not changed.
- Shell `play/session.ts` `createSession`: its one caller is `begin()`; `Session` is typed in
  `navigate/navigate.ts`. `save()` is called from `navigate.ts` (on pause; D7 takes that call out) and from `nextEpisode()`.
- Shell `saves-screen/saves-screen.ts`: `SaveRow` is read by `files.ts` and `host/host.ts`; `savedWhen` and
  `savesInOrder` by `screens/List.svelte`; all four functions by `saves-screen.test.ts`.
- Shell `bus/bus.ts`: the `saved` event is sent only by `session.ts` and heard by nothing today; a game hears it
  through `startGame`'s events (`start/api.ts`), which stays as it is.
- `tests/parts.ts` is read by `tests/architecture.test.ts` and `scripts/check-line-budgets.ts` (`REVIEW.md`: a
  changed table lists every reader).
- `scripts/select-browser-tests.ts` sizes the browser run from the import graph: a moved feature folder is a code
  change like any other, and core changes run every package's journeys.
- `playwright.config.ts`: the `tablet` and `computer` profiles run fixed lists of shell journeys, so
  `saves.spec.ts` and `save-cards.spec.ts` (the cards' and the sign's look, S5-1c's) are added to both lists (`small-phone` runs every spec already); `phone-webkit` stays as it is.
  Its readers: `scripts/select-browser-tests.ts` (through Playwright's own listing) and
  `tests/scripts/select-browser-tests.test.ts`, whose stand-in table (lines 39 to 45) already puts every shell
  journey on `small-phone`, `tablet` and `computer`, so it needs no change and must pass as it is.
- Journeys reached: `access`, `things`, `old-save`, `episodes`, `files`, `shell`, `menus`, `look`, `letters`,
  `palettes`, `presets`, and the tools' `newcomer` journey, which plays, saves and loads a starter game on all
  three profiles through the same `session.save()`. Screens reached: Your saves, pause, the menu (Continue).
- The starter template's pause screen and flow files gain Save and Load (D1), so `REVIEW.md`'s lesson on its
  readers applies: the builder lists every reader of the starter's files in the pull request and runs them:
  `scripts/check-line-budgets.ts` (`create-automata/template`, 258 of 700 at e3ffb9a),
  `packages/tools/tests/lib/tools.ts` (`templateGame`, which copies the template for the tools' tests), the tools'
  `newcomer` journey, `automata check` and the layout test.

## Global constraints

- Owner rules: full words in names; a `2D` or `3D` ending only for a thing with both forms (`position2D` in the
  example; nothing new in core or the shell has two forms); config in `config/`, content in `content/`, `screens/`
  only for screens; examples use Koota and the store, with the top bar and "Click to try"; a mockup before any new
  screen is built (D2); no caption unless truly needed; a palette recolours only what means something, and a saved
  picture is the game's own picture, never recoloured; every pull request carries its playable preview link;
  mobile first: each new part is built and shot on the small phone first; plain words a drunk grandma could use.
- No new dependency in any package.
- Patterns, named in each pull request and in the example's README; one that does not fit is dropped with a line
  saying why, never forced in:
  - **Design:** **Memento** (the save file: the game's state taken out and put back without the screens knowing
    its inside); **Repository** (the slots: `list`, `read`, `write` over a store); **versioned migration** (a
    save's `version` and the game's steps, already there; the two new facts need no step because they are
    optional); **Observer** (the sign hears `saved`; the list hears `savesChanged`); **Facade** (`Host`);
    **dependency injection** (the clock the sign waits on, `now` in `createSaves`).
  - **Architecture:** **ports and adapters** (`KeyValue` is the port, `browserStore` the adapter; the picture
    comes through the stage, so core never meets a canvas); **layered** (the shell's parts; core knows nothing
    of screens); **validation at the boundary** (core checks `picture` and `played` once, in and out).
  - **Game** (gameprogrammingpatterns.com): **Update Method** and **Game Loop** (play time is counted once per
    step that ran, so it never drifts from the game); **Dirty Flag** in its small form (the list draws again only
    when `savesChanged` moves).
- Pure logic lives in `.ts` files with unit tests; Svelte files draw. One job per file.
- A change does not edit its own check: a changed or deleted journey step is named, with why, in the pull request.

## Files, S5-1 (line counts are estimates of what is added)

| File | Change | Lines |
|---|---|---|
| `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` | the parts and the layer order above (D4), and the first test's name | 15 |
| `playwright.config.ts` | `saves` and `save-cards` join the `tablet` and the `computer` lists of shell journeys (S5-1a) | 2 |
| `packages/core/src/features/saves/picture.ts` (new) | `keptPicture(value)`: the picture when it passes criterion 3, else undefined | 15 |
| `packages/core/src/features/saves/saves.ts` | `played` and `picture` in the file schema, in `write`'s `about`, in `list()` and `aboutOf`; both checked in `parse` and `write`; the write tried again without the picture; `cannotKeep`'s last words; `remove(slot)` (D5) | 45 |
| `packages/core/README.md` | the save file's shape with the two facts | words |
| `packages/shell/src/features/make-host/make-host.ts` | `start/host.ts` moved, unchanged; then rows with `played` and `picture`, and the `saving` store | 10 |
| `packages/shell/src/features/host/host.ts` | the `SaveRow` type moved here with `played` and `picture`; `saving` | 8 |
| `packages/shell/src/features/saves-screen/saves-screen.ts`, `files.ts` | `SaveRow` read from `host`; no other change | 0 |
| `packages/shell/src/features/saves-screen/played.ts` (new) | ticks to hours and minutes, and which of the three sentences | 20 |
| `packages/shell/src/features/saves-screen/picture.ts` (new) | `takePicture(canvas, draw)`: draw, copy to 160 by 90, read as JPEG, undefined when it cannot | 35 |
| `packages/shell/src/features/saves-screen/sign.ts` (new) | `createSavingSign(events, clock)`: a store that is true for 350 ms from the newest `saved` | 25 |
| `packages/shell/src/features/saves-screen/SavingSign.svelte` (new) | the ring, its anime.js turn, still with Less motion, "Saving" for a screen reader | 35 |
| `packages/shell/src/features/saves-screen/SaveCard.svelte` (new) | one card; the saves branch of `List.svelte` (17 lines) moves here and gains the picture, the dashed box, the play time and their classes (`ui.save` from `theme/classes.ts` is still used, unchanged) | 65 |
| `packages/shell/src/features/screens/List.svelte`, `Shell.svelte` | the saves branch becomes `<SaveCard>`; the sign is mounted once over the screens | -10 |
| `packages/shell/src/features/play/session.ts` | counts `played`; `save()` takes the picture, hands both to `write`, gives back how it went | 22 |
| `packages/core/src/features/game/game.ts`, `context/context.ts`, `index.ts`, the README (D7) | `checkpoint()` sets a mark in the context; `takeCheckpoint()` reads and clears it for the session | 12 |
| `packages/shell/src/features/play/session.ts`, `navigate/navigate.ts` (D7) | the session autosaves after a step that called `checkpoint()` and keeps "played since the last save"; the pause no longer saves; Load's pick and Main menu ask first when play is not saved | 35 |
| the test game's and the starter's game code (D7) | one `checkpoint()` call where the score goes up | 2 each |
| `packages/shell/src/features/navigate/navigate.ts` | when the pause screen opens, an autosave that failed sets the notice; D5: a `delete-slot-<slot>` event asks, and its yes removes the slot and tells the list | 20 |
| `packages/shell/src/features/saves-screen/SaveCard.svelte` (again, D5) | the bin button beside a kept card; the question is the shell's own dialog (`parts/Dialog.svelte`, already there), so a game's flow file needs nothing new | 20 |
| `packages/shell/src/features/saves-screen/SaveCard.svelte`, `screens/List.svelte`, the screen schema (D1) | a saves list with `"does": "save"`: Save 1 to 3 in slot order, each card sending `save-slot-<slot>`; a card that cannot be pressed (a newer version; with D6, an empty slot on the load list) | 40 |
| `packages/shell/src/features/play/session.ts`, `navigate/navigate.ts` (D1, D6) | `saveInto(slot)` writes the paused game with its picture (drawn then) and play time; `save-slot-<slot>` saves at once or asks first (`parts/Dialog.svelte`); D6: `save()` writes the Autosave only, `slot` and `setSlot` go, a new game takes no slot | 40 |
| the test game's screen and flow files (D1) | pause lists Save and Load; a new screen file `save.json`; the flow's two edges from pause and their way back | data |
| `packages/create-automata/template/public/screens/pause.json`, `save.json` (new), `saves.json` (new), `flow.json` (D1) | pause lists Save and Load; the save list; "Your saves" with no file buttons; the flow's two edges from pause and their way back. Labels are the shell's message keys, so no message file of the starter changes | about 40 of the template's 700 (258 today) |
| `packages/shell/src/features/start/start.ts` | imports `make-host`; makes the sign; hands `cannotSave` words to the navigator | 5 |
| `packages/shell/messages/en.json`, `es.json` | the words below | data |

## Words (the builder keeps the message files' own spelling and adds any small word in the same plain style)

| Use | English | Spanish |
|---|---|---|
| Play time under a minute | Under 1 min played | Menos de 1 min de juego |
| Play time under an hour | {minutes} min played | {minutes} min de juego |
| Play time from an hour | {hours} h {minutes} min played | {hours} h {minutes} min de juego |
| The sign, for a screen reader only | Saving | Guardando |
| A save that cannot be kept (the shell's notice and core's `cannotKeep`, one sentence) | This device can't keep saves right now. Free some space or leave private browsing, then try again. | Este dispositivo no puede guardar partidas ahora. Libera espacio o sal de la navegación privada y vuelve a intentarlo. |
| The bin, read aloud (D5) | Delete {save} | Borrar {save} |
| The question (D5) | Delete {save}? You can't get it back. | ¿Borrar {save}? No se puede recuperar. |
| Its buttons (D5) | Keep it, Delete | Conservarla, Borrar |
| Pause buttons (D1) | Save, Load | Guardar, Cargar |
| The save screen's title (D1) | Save your game | Guarda tu partida |
| The save-over question (D1) | Save over {save}? What is in it now will be gone. | ¿Guardar encima de {save}? Lo que tiene ahora se perderá. |
| Its buttons (D1) | Keep it, Save over it | Conservarla, Guardar encima |
| Load when play is not saved (D7) | Load {save}? What you did since your last save will be lost. | ¿Cargar {save}? Se perderá lo que hiciste desde la última vez que guardaste. |
| Main menu when play is not saved (D7) | Leave the game? What you did since your last save will be lost. | ¿Salir de la partida? Se perderá lo que hiciste desde la última vez que guardaste. |
| Their buttons (D7) | Keep playing, Load, Leave | Seguir jugando, Cargar, Salir |

The example's own words (English, as step 4's example has): its name "Save and come back", its goal line "Collect
stars. Pause, reload the page, and carry on.", "Stars".

## Review focus

- The picture is real on every engine: not blank, not from a frame before the one saved on (criterion 2).
- Nothing a file brings in is ever asked for over the network or drawn unchecked (criterion 3).
- `played` never reaches the state, a hash or a replay (criterion 1).
- One save is one synchronous step: no `await` between the picture and the write (the first edge case).
- The sign never flickers and never covers a button (criterion 8); its move is anime.js, not CSS.
- The parts table and the layer list agree; `start/host.ts` moved with no change of its own in the same commit.
- Every changed or removed journey step is named in the pull request; every changed picture is on the screens page.

## Plan, S5-1 (test first; each task ends with its checks run through `check.mjs` and a commit with `Checked:`)

- [ ] **S5-1.1 Parts.** Change `parts.ts` and the layer list as D4 was answered; move `start/host.ts` to
  `make-host/make-host.ts` and the `SaveRow` type to `host/host.ts`, changing nothing else. Check:
  `bun test packages/shell/tests/architecture.test.ts` and `bun scripts/check-line-budgets.ts` pass, and every
  shell unit test passes as before.
- [ ] **S5-1.2 The outer journeys, failing.** The look of the cards and the sign (criteria 5, 6, 7 and 8's
  measures) is S5-1c's journey `save-cards.spec.ts`; the rest is S5-1d's. New `packages/shell/tests/journeys/saves.spec.ts` with its
  feature-map rows: the card's picture, play time and details (criteria 2, 5, 6); the measures (7); the sign (8);
  the save that cannot be kept (9); the brought-in address (3); leaving mid-save and offline (edge cases); the
  checkpoint's time (11); Save and Load from pause (13); checkpoints and the leave question (13b); make, read, write over and delete (13a). S5-1a has added both journeys to the `tablet` and the `computer` lists
  in `playwright.config.ts`, so the journey runs on the whole device matrix, the tablet being WebKit; each picture
  case writes `rendererName2D()` into its test's notes. Confirm each fails because the part is not there.
- [ ] **S5-1.3 Core.** Unit tests first in `packages/core/tests/features/saves/`: `keptPicture` (a good JPEG, a
  WebP, an address, 24,001 characters, a stray character, not a string); a write with both facts reads them back
  from `list()` and `aboutOf`; a bad `played` reads as `tick`; a save without either is written byte for byte as
  today; a store that refuses big values keeps the save without its picture; a store that throws leaves the old
  save readable; a file brought in with an address loses it. Then `picture.ts` and `saves.ts`. Add the README
  lines.
- [ ] **S5-1.4 Play time.** Unit tests for `played.ts` (criterion 6's six cases). In `session.ts`, count steps;
  a test with a stand-in game: new game 0, three steps then save gives 3, retry keeps, load takes the save's.
- [ ] **S5-1.5 The picture.** `picture.ts` with unit cases on a stand-in canvas (it throws; it is fully clear; the
  fit of a 4 by 3 picture), then `session.save()` takes it after one `stage.draw`. The journey's picture check
  passes on the three profiles, Chromium and WebKit.
- [ ] **S5-1.6 The cards.** Move the saves branch of `List.svelte` to `SaveCard.svelte` unchanged (the existing
  journeys pass before anything is added), then add the picture, the dashed box, the play time and the Autosave-first order as D2 was
  answered. Small phone first; then the measures of criterion 7.
- [ ] **S5-1.7 The sign.** Unit tests first for `sign.ts` with an injected clock (0, 349, 350 ms; two saves; a
  failed save sends no `saved`). Then `SavingSign.svelte`, mounted in `Shell.svelte`; the overlap measure.
- [ ] **S5-1.8 A save that cannot be kept.** `save()` gives back how it went; the navigator's notice; the words.
- [ ] **S5-1.9 Delete (D5 as answered).** Core unit tests first:
  `remove` empties one slot, leaves the others, refuses an unknown slot, and gives a plain problem on a store that
  throws. Then the bin, the question and the event; the focus after a delete; the menu's Continue going when the
  last save goes.
- [ ] **S5-1.9a Save and Load from pause (D1 and D6, both answered).** Unit tests first: `saveInto`
  writes one slot and leaves the others and the Autosave; a newer version's slot is refused; a failed write
  leaves the old save. `save()` writes the Autosave only, and a new game takes no slot.
  Then the save list, the question, the two pause buttons in the test game and the starter, and the journey of
  criterion 13 by touch, keys and pad. Existing journey steps that change are listed with why.
- [ ] **S5-1.9b Checkpoints (D7, with its card answered yes).** Core unit tests first:
  `checkpoint()` leaves the hash alone, `takeCheckpoint()` reads once. Then the session: a step that called it
  saves once, a winning step saves nothing, a pause saves nothing, the not-saved mark. Then the question on Load
  and Main menu, the test game's and the starter's calls, and every journey step that paused to make a save,
  changed and listed with why.
- [ ] **S5-1.10 Finish.** The WebGPU run of criterion 2, or its "assumed to pass, not tested" line. All of
  `saves.spec.ts` and `save-cards.spec.ts` pass on the device matrix; the journeys under "Reaches" pass;
  `verify` drives new game, a checkpoint, reload, Continue, then pause, Save, play on and a Load on the small phone first; shots of "Your saves" and
  the pause screen with the sign at the three sizes for the screens page, and play 0.5 s and 3.5 s apart; lint,
  typecheck, unit tests, budgets; the pull request body (Lane, Acceptance criteria, Reaches, patterns, changed
  journey steps, the `tablet` WebKit run and each renderer named); the review.

## Calls made in writing (each is the planner's, and the owner may overrule any)

- The picture lives inside the save file, not in a second storage key: a save and its picture can then never
  disagree, and a copy to the device carries it. The cost is about 8,000 to 20,000 characters a save.
- Play time is counted by the session, not read from the game's `tick`, which starts again with each episode and
  each retry. It counts only steps that ran, so time on a menu or on pause is not play.
- The sign has no words; it sits bottom right of the page area in play and top right over a menu screen (owner, #162). After D7 it shows in
  play at a checkpoint, so criterion 13b measures it against the HUD and the on-screen buttons at each size.
- The example lists no file buttons and has no Settings screen: it shows saves and as little else as possible.
  Its README says in two lines how a game lists "Save a copy to this device" and "Bring in a save".
- The roadmap's row says "load from a file" for step 5. The owner's later word (22:33 UTC) keeps that out of
  examples, so it is shown by the shell's own journeys (`files.spec.ts`, `access.spec.ts`) and the README, not by
  the example.
- The owner's sentence on Save and Load from pause was general, so the starter's pause screen gets both
  buttons, as the test game's and the example's do; a game takes them out by deleting two lines of its pause file.
- Load and Main menu ask only when a step has run since the last save, so a player who has just saved or just
  reached a checkpoint is asked nothing.
- A save's picture is never recoloured by a palette and never filtered: it is what the player saw.

## Self-review

- Every queue row is covered: 5 (criteria 14, 15), 5-t (2, 5, 6, 8), and the slice end (16).
- Every criterion names a check a program can run; 5, 7 and 8 also give the reviewer pictures; 16 names files.
- No unit owns a file another owns alone; the three repos do not share a file.
- The four edge cases each have a test, named under "Edge cases".
- Open: none (D1 answered 2026-12-08 18:55 UTC, D6 19:00 UTC, D2 19:01 UTC, D7's rule said 19:02 UTC and
  its card answered 19:10 UTC, D4 and D5 19:41 UTC, D3 19:47 UTC). Nothing waits on the owner.
- Plan audit round 1 (`audits/2026-12-08-step-5-saves-1-plan-audit.md`, FAIL at 3e9579c): I1 is answered in
  criterion 2, the Safari edge case, Reaches, the Files table and task S5-1.2 (the journey runs on `tablet` and
  `computer` too; the pin test's stand-in already expects that, so it is a reader, not a changed file); I2 in
  criterion 2, the edge case, SE-4's row and task S5-1.10; I3 in D2 and the mockup's new pause boards; I4 in D5,
  criterion 13a and Boundaries. N1 and N2 are in criterion 9 and the Words table, N3 in criterion 2, N4 under
  "The shell's parts", N5 in criterion 14.
