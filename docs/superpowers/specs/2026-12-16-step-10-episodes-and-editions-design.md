# Roadmap step 10: the episodes and editions example, damaged saves in their own words, and the save before the newest

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. The slice is built the kit's way: the
Gauntlet loop first, the slice end last. The build is three units, one pull request each, in three repos, then five
slice-end units (table under "Units"). Staged because the units wait on each other. Spec and plan: this plan session,
Fable 5.2, medium. Plan audit: Opus 5.5, medium, a fresh thread. Slice lead: Fable 5.2, medium. Builders, fixes and
critics: Opus 5.5, medium. The one review of each lane 2 unit: Fable 5.2, medium. The owner's 2026-12-01 17:21 UTC
rule covers the merges. Step 10 is planned while step 9 wraps up (owner, 2026-12-16 02:05 UTC: "start 10 while we
wrap up 9"); its build starts once step 9's retrospective pull request (row 9-r) is open, or nothing was learned, and
the slice lead reads that retrospective's audit and carries any lesson that bites.

Sources: `docs/superpowers/queue.md` rows 10, 10-t and EP-d; the old template's part 27 (owner, 2026-12-02 14:54
UTC: "Yes, at step 10"); the owner's words of 2026-12-09 16:08 UTC (the core examples go live together after steps
10a to 10c), 2026-12-08 13:10 UTC (a mockup before any new UI) and 2026-12-02 22:32 UTC ("Bring in a save" is a
game's choice); `2026-12-02-back-on-track-design.md` (step 10's patterns: Plugin, Specification, Chain of
Responsibility, Type Object); `owner-rules.md`; `REVIEW.md`; the Lessons in `history.md`; the skills `staged-path`,
`gauntlet`, `build`, `review`, `visual-check`, `release`; step 9's spec as the model, kept shorter. Read at `main`
1e54b02, 2026-12-16T02:20Z. Graphify's index is at 6df527b, a commit this checkout does not hold, so its answer for
`createSaves` is used for the tests it links and every caller below was also found by a search of the files, named.

**Goal:** a player whose newest save is damaged is told so in plain words and offered the save from before it, and a
visitor to the examples can play one small game through three episodes as two editions.

**What is already there (not rebuilt):** episodes and editions (`episodes/episodes.ts`: out, coming soon, locked;
`isOpen`, `nextAfter`, `editionOf`), the next-episode screen (`next-episode/next-episode.ts`) with its three sets of
words, `session.nextEpisode` with `Game.carry`, a save's `version`, `episode` and `carried` with the version steps
(`saves/version.ts`), files read by episode (step 9), and the four save slots with their cards, questions and bin
(step 5). `startGame` takes an `edition`. The test game has two episodes and two editions.

What is missing: there is no example of any of it. A slot whose save cannot be read says "From a newer version of
the game" whatever the reason (`SaveCard.svelte` reads one flag, `unread`), so a damaged save lies (EP-d). And a
damaged save is simply lost: nothing older is kept (10-t).

**Architecture:** the saves stay a Repository behind the small key-value port. Each slot gains a second key that
holds the save before its newest (Memento: the older text is kept whole and never opened until asked for). Why a
slot cannot be read is a pure rule on its text (`stateOf`), so the card, the question and Continue all read one
answer (DRY). The shell's own question moves out of the navigator into a small part of its own, which the navigator
and the saves events both use. The example is data: its episodes and editions are one content file (Type Object),
and the edition picker is the example's own page code, outside the game.

**Tech stack:** as today. No package gains a dependency.

## Product decisions

- **D1, the look of what is new on screen: answered 2026-12-16 02:31 UTC. The owner typed "Approved" under the
  card "Build step 10's example and damaged-save screens as drawn in the mockup?" (asked 02:19 UTC): build it as
  drawn.** The
  mockup, https://claude.ai/artifact/SRraQVtwDXDZWBHakpi9q6 (source `/mnt/project-files/step-10-mockup/index.html`),
  draws two boards at four sizes (small phone 360 by 640, the same phone sideways at 640 by 360 with the example's
  212 px game box, tablet 810 by 1080, computer 1280 by 720): 1 the example "One more episode" with its edition
  buttons and "Break my newest save" outside the game; 2 the saves list with a damaged save ("This save is damaged."
  and "An earlier save is kept."), the question "Autosave is damaged" with "Load the earlier save" and "Not now", and
  a damaged save with nothing earlier. Every owner decision of this step is answered; the build waits on none.
- Settled by the owner, not reopened: each slot keeps the save before its newest, offered when the newest is damaged
  (part 27, 2026-12-02 14:54 UTC); the core examples go live together after steps 10a to 10c (2026-12-09 16:08 UTC),
  so step 10's Site row is in preview builds only and **the go-live in row 10's old words is not part of this
  step**; examples are built on Koota and the store, with the top bar and "Click to try".

## Outcome

A player collects stars, the game saves itself at each one, and one day the newest Autosave is half-written. On
"Your saves" its card reads "This save is damaged. An earlier save is kept." They press it and are asked "Autosave is
damaged. Load the save from before it? Saved Today 11:52 PM". "Load the earlier save" puts that save back in the slot
and plays it; "Not now" changes nothing. Continue on the menu asks the same question. A damaged save with nothing
earlier says only "This save is damaged.", cannot be played, and can be deleted or saved over. A save from a newer
version still says "From a newer version of the game". On the examples site, "One more episode" plays Morning, then
Night with the stars carried over, then says Winter is coming soon; as the Standard edition it says Night is not in
your edition.

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Unit S10-1, Framework. Core (`packages/core/src/features/saves/`):

1. **Why a slot cannot be read.** `createSaves(...).stateOf(slot)` gives `'empty'`, `'reads'`, `'newer'` or
   `'damaged'` for the slot's newest save: empty when nothing is stored; newer when the game's version or the save
   file's format is higher than this build knows; damaged for anything else that fails `parse` (text that is not
   JSON, JSON that is not a save, another game's save, a format with no step up); reads otherwise. An unknown slot is
   `'empty'`. A version step that throws makes the save damaged and never throws out of `stateOf`, `list`,
   `playable`, `read` or `aboutOf`. `saves.test.ts`: one table case per row above, each with the text that makes it.
2. **The save before the newest.** Every write into a slot (`write`, `importInto`) first moves the slot's present
   text to the slot's second key, `automata:<game>:save:<slot>:before`, only when that text reads (criterion 1), then
   writes the new save. A damaged or newer text is never moved, so the earlier save stays the last one that read. If
   the device refuses the move, the earlier save is left as it was and the new save is still written; if it refuses
   the new save, today's retry without the picture runs and the result is today's. A write reads the slot once and
   sets at most three keys (a counting store in the test, never a clock). `remove(slot)` empties both keys.
   `exportSlot`, `read`, `aboutOf` and `list` read only the newest, as today. `earlier.test.ts`: two writes then the
   first is in the second key byte for byte; a write over a damaged newest keeps the earlier; a refusing store on
   each of the three sets; remove empties both; a property case (fixed seed, 200 runs of random writes, damage and
   removes over the four slots) holds "the earlier save, when there is one, always reads".
3. **Offering it.** `earlierOf(slot)` gives the earlier save's `savedAt`, `tick` and `played` when the slot's newest
   is damaged and its earlier save reads, else undefined. `playable()` is `list()` plus, for each such slot, a row
   with the earlier save's `savedAt`, `tick` and `played`, `earlier: true` and no picture, in slot order.
   `restoreEarlier(slot)` writes the earlier text over the newest and empties the second key; it fails with one plain
   problem, changing nothing, when there is nothing earlier, when the newest is not damaged, or when the device
   refuses. After it, `read(slot)` gives the earlier save's state with the same `hashState` as when it was written,
   and `aboutOf` its episode and carry. Cases for each in `earlier.test.ts`.
4. **Nothing else moves.** A state's JSON, its hash, a save file's fields and a `Play` are byte for byte what they
   were; every existing core test passes unchanged except those named in the pull request with why.

Unit S10-1, Framework. Shell:

5. **A damaged save's own words (EP-d).** On "Your saves" and "Save your game" a damaged slot's card reads "This save
   is damaged." and a newer one still reads "From a newer version of the game"; both show the dashed box and keep
   their bin. A damaged slot with an earlier save adds the line "An earlier save is kept.", sorts by the earlier
   save's time and can be pressed; one with nothing earlier is dimmed on "Your saves" and cannot be pressed. On "Save
   your game" a damaged slot can be saved over, after the save-over question, and a newer one still cannot. A row's
   flags say it: `unread` stays and now means only "from a newer version" (never played, never written over);
   `damaged` is new and true for a damaged slot, with or without an earlier save; `earlier` is new and true when the
   row's time is the earlier save's. One rule, `plays(row)` in `saves-screen.ts` (not empty, not `unread`, and not
   damaged with nothing earlier), decides order, the main card and what can be pressed: `savesInOrder` sorts the rows
   that play as today (a damaged row with an earlier save among them, by that save's time) and puts the rest that hold
   something after them; `List.svelte`'s main card is the first row only if it plays; `mainSaveSlot` may point at a
   damaged slot (one with nothing earlier has no time, so it is the first to be written over once no slot is empty);
   `importSlot` leaves out damaged rows as it leaves out `unread` ones, so a brought-in save still goes only into an
   empty slot or over the oldest save that reads. `saves-screen.test.ts` gains a case for each of the four functions
   with a damaged row of each kind beside a newer one.
   `save-cards.spec.ts` gains "6: a damaged save says so, apart from a newer one", on the device matrix, seeding the
   four slots as board 2 draws them and reading each card's words, its pressed or dimmed state and its bin.
6. **The question.** Pressing a damaged card that has an earlier save, or Continue when that slot is the newest
   playable one, asks in the shell's dialog: title "{save} is damaged", body "Load the save from before it? Saved
   {when}" (`savedWhen`, the same words the card uses), main button "Load the earlier save", second button "Not now",
   Back and Escape as "Not now". Yes puts the earlier save back (`restoreEarlier`), the saves list and Continue
   follow at once, and the game plays from it with the state hash it was saved with; if play since the last save
   would be lost, today's "Load {save}?" question comes first and the damaged one after it. "Not now" changes
   nothing in storage and gives the focus back to the card or to Continue. Nothing is read from the network and no
   loading screen shows before the question. New journey `earlier-save.spec.ts` on the device matrix, by touch, keys
   and a pad: from the list, yes; from the list, not now; from Continue, yes; a damaged save with nothing earlier
   shows today's sentence and no question; with the menu's likely pick made ready (step 9), a damaged newest is never
   handed over; deleting a damaged card that has an earlier save asks today's delete question, then the card reads
   "Empty", a reload offers nothing, and Continue is gone when it was the only save; from "Save your game", saving
   over a damaged slot asks today's save-over question, then the card reads as a save with its picture, and the slot's
   earlier save is still the last one that read (read from storage). With the cases above the journey makes, reads,
   changes and deletes an earlier save (`REVIEW.md`).
7. **It fits.** The card and the question are whole on the small phone upright and in a real example's 212 px box
   (640 by 360), at Normal and Bigger text 2, with the dyslexia-friendly letters, in English and Spanish: every part
   inside each box that clips it (the card's fade too), no word cut or broken mid-word, both answers reachable, no
   two controls overlapping. Measured by the journey that shoots it, and the pictures go on the screens page.
8. **The quality bar.** The six new shell words are in all six languages and follow a language change at once (the
   cut fonts are made again if a new letter needs it, and the letters test holds them). The asking helper moved out
   of the navigator (see "The shell's parts") changes no journey: every existing journey passes with no step changed
   except those named, with why. Lint, typecheck, unit tests and line budgets pass. `features.md` has a row for each
   new journey. A game with no damaged save does none of this work: with every slot reading, no question is asked
   and `restoreEarlier` is never called (a spy).

Unit S10-2, Examples:

9. `examples/core/one-more-episode` is board 1, a small game on the framework's own stack. The square and the stars
   are Koota entities with `position2D`; the stars collected are in the store and on the HUD as "Stars n", with the
   episode's name beside them. Three episodes in `content/episodes.json`: Morning (out), Night (locked) and Winter
   (coming soon); two editions, Standard (opens nothing more) and Deluxe (opens Night). Each episode has its own level
   file (a `level` kind with its schema in `content/kinds/level.json`: a sky colour, a ground colour, how many stars
   finish it), marked with its `episode` so it is read only when played. Three stars finish an episode; each star is
   a `checkpoint()`; `carry` hands the stars on. Beside the game on a wide screen and sideways, and under it upright,
   is the example's own pane (its own page code, not a shell part): "Your edition" with two buttons that work as one
   choice, Standard and Deluxe; one line of words under them; and "Break my newest save". Picking the other edition
   remembers it for this visitor and starts the page again as that edition, saves kept. "Break my newest save" starts
   the page again and, before the game starts, cuts the newest save's text in half. The newest is then the Autosave
   made as the page left, and the earlier save is the one before it, the last star's checkpoint, so there is always
   one to offer and the harness reads that star's count after "Load the earlier save"; with nothing saved it says "Nothing is saved yet. Collect a star first." and does nothing. Top
   bar, "Click to try", controls strip, six languages for its own words. Its README says what it shows, how an
   episodes file is written, how a build names its edition, what `carry` and a version step are for, where a save and
   its earlier one are kept, and its patterns, in the form of step 9's. Harness cases, each a row in the Examples
   feature map, on the three sizes: play is seen 0.5 s and 3.5 s apart and the square moved; as Deluxe, three stars
   lead to "Play next episode", Night starts with "Stars 3" under a different sky, and a reload with Continue keeps
   it; as Standard the screen says "This episode isn't in your edition of the game." with nothing to play, and after
   picking Deluxe and Continue the third star leads on to Night; after Night the screen says "Coming soon. Check back
   later!"; after two stars "Break my newest save" then Continue asks the question, "Load the earlier save" plays
   on, and "Not now" leaves the menu as it was; with nothing saved the break button says so; the pane and the game's
   box never meet, in the 212 px box too; with keys alone the two edition buttons and the break button are each
   reached and Escape hands the keys back to the game. The pull request has its playable preview link.

Unit S10-3, Site:

10. The examples list has a row for it after step 9's, shown as that row is (in preview builds only until the core
    batch goes live after steps 10a to 10c), with a test that the row is there and its frame loads.

The slice end (units SE-1 to SE-5):

11. As step 9's criterion 18: the walk's audit has one line per step of every journey the slice added or changed,
    each PASS with its evidence at a named commit, with a touch-only, a keyboard-only and a pad-only walk of the
    example's pane and of the damaged-save question from the list and from Continue; the design round's reviewer
    looked at every screenshot of the changed screens at the three sizes and in the 212 px box, and its Important
    findings are fixed and looked at again; the owner got one screens page link and the steps for their own walk, and
    their approval of each changed picture is a line under "Approved screens" in `history.md`; the retrospective's
    audit names every loop and each lesson's home, or says nothing was learned.

## Edge cases (`build`'s quality bar; each is settled by a test or a run, never by reading the code)

- **The person leaves mid-request.** A save is two writes now, and the page can close between them: the earlier key
  then equals the newest, and the next write moves the same text again; `earlier.test.ts` stops a store after the
  first set and reads both keys. A page that closes while the question shows has changed nothing in storage (the
  journey reloads on the question and reads the same card). Leaving the page in play autosaves, so in the example the
  break happens after that save, at the next start (criterion 9's harness case reads the earlier save's stars).
- **A slow or failed network.** Saves never touch the network. The question is asked before the slot's episode files
  are read, so a slow or failed read cannot leave a put-back save half loaded: the journey delays the episode's file
  by 2 s after "Load the earlier save" and sees the loading screen then play; with the file aborted it sees today's
  missing-file words and the save still in its slot.
- **The smallest phone.** Criterion 7, upright and in the 212 px box, measured.
- **Safari's engine.** `earlier-save.spec.ts` and `save-cards.spec.ts` run on the `tablet` profile (an iPad on
  WebKit) in CI's browser job, named in the pull request. Private browsing there refuses storage: the core case with
  a refusing store is that path, and the journey with storage refused shows today's "can't keep saves" words.

## Boundaries

- Not built: an episode picker on the menu, buying a locked episode, a save made in a locked episode read in an
  edition that does not open it (rows EP-n and EP-b: in the example, a visitor who saves in Night and then picks
  Standard can still Continue that save, as any game can today; the README says so and the walk does not count it);
  more than one earlier save a slot; a card or a list of earlier
  saves; offering the earlier save for a newer-version save, or for a save that reads but names a thing the game no
  longer has (today's sentence stays); mending a damaged save; a copy of the earlier save to the device; the go-live
  of the core batch.
- Not changed: a save file's fields and format number; the Autosave's moments; the save-over and delete questions;
  "Bring in a save" (a brought-in save goes in an empty slot or over the oldest save that reads, as today; the
  example lists no file buttons); the next-episode screen and its words; the
  starter and the test game's content, except one damaged-save fixture for the journeys.
- Budget: S10-1 about 5 hours of builder time, S10-2 about 4, S10-3 about 1, the slice end about 4 across its
  threads. Overrun is twice that. Gauntlet critique rounds: at most 2 a piece (owner, 2026-12-09 14:03 UTC), then a
  queue row for what is left.

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| S10-1 | Framework, lane 2 (`packages/core/`, `packages/shell/`) | this spec merged; step 9's retrospective pull request open | the files under "Files, S10-1"; one builder thread | criteria 1 to 8 | 1 to 8 |
| S10-2 | Examples, lane 2 | S10-1 merged and its `preview` packages on npm | `examples/core/one-more-episode/`, its harness cases and feature-map rows, the `@automataframework/*` versions | the example | 9 |
| S10-3 | Site, lane 2 (`src/`) | S10-2 merged and on the Examples preview Worker | the row in `src/examples/list.ts` and its test | the row | 10 |
| SE-1 | walk, a fresh thread (Opus 5.5, medium), never a builder | S10-1 to S10-3 merged and green | `audits/<date>-step-10-episodes-and-editions-e2e-walk.md` | every step PASS | 11 |
| SE-2 | design round, a fresh reviewer (Fable 5.2, medium); fixes by the unit's builder | S10-1 to S10-3 merged; beside SE-1 | its findings; the fixes in one pull request per repo touched | every screenshot checked, fixes looked at again | 11 |
| SE-3 | screens page (the coordinator) | SE-1 and SE-2 done | one link, grouped by flow, each screen at each size with its name and commit, old beside new | the owner has the link | 11 |
| SE-4 | the owner's walk | SE-3, and every step of SE-1 passing | steps for the owner's iPad and Mac on the preview links: play Morning into Night as Deluxe, see Standard refuse Night, break a save and take the earlier one | the owner's word, and the "Approved screens" line | 11 |
| SE-5 | retrospective, a fresh thread (Opus 5.5, medium) | SE-1 and SE-2 each have their audit | `audits/<date>-step-10-episodes-and-editions-retrospective.md`; at most one rule-change pull request (lane 3, the owner's yes) | lessons homed, memory tidied, rules pruned | 11 |

S10-1 is small and its files touch each other, so it is one builder on one branch, not parts (KISS). S10-2 and S10-3
are small and their approach is plain: each builder writes its own short plan in its pull request body from criteria
9 and 10, following step 9's example and Site row, with its repo's `this-repo` and `verify` skills. A changed picture
in S10-1 goes on the screens page before that pull request merges (`visual-check`); the mockup's approval is not a
picture's approval. S10-2 starts with the Examples pin on the `preview` packages S10-1 published, and the walk and
the design round read that pin against npm's `preview` tag before they judge (`history.md`, Lessons). Step 10a's
spec is written beside this one and builds after it; the two share no file but `queue.md` and `owner-rules.md`,
where each adds its own lines.

## The Gauntlet (`gauntlet`; the coordinator fills the two blanks and starts the lead; the slice's first step)

- `[GOAL]`: "A damaged save says so in its own words and offers the save from before it, from the saves list and
  from Continue; each slot keeps that earlier save; and the example `one-more-episode` plays three episodes as two
  editions, as `docs/superpowers/specs/2026-12-16-step-10-episodes-and-editions-design.md` says."
- `[OPTIONAL REFERENCES]`: the spec's criteria and the mockup, https://claude.ai/artifact/SRraQVtwDXDZWBHakpi9q6; no
  other game (the plan's checks and the mockup are the bar, the owner's answer for steps 5 to 9).
- The line that travels with the lead: "Each piece gets at most 2 critique rounds; what a critic still finds then
  becomes a `queue.md` row and does not hold the step. Report the bar reached, the evidence and what is left."
- The lead only reads. Pieces it may cut: the saves in core; the card and the question; the example. A critic of the
  card or the question drives a real example built against the branch, in its 212 px box, at Normal and Bigger text
  2, with the dyslexia-friendly letters, in English and Spanish, the question asked from the list and from Continue,
  and measures every part of each shot with the script that took it, the short-lived parts too (the saved sign, the
  strip's hints). On `small-phone` and `tablet` a press is a finger, not a click (`history.md`, Lessons).
- A critic is not the review. Each lane 2 pull request still gets its one fresh reviewer after the Gauntlet's last
  round, and a fix nobody judged never passes.

## The shell's parts (`packages/shell/tests/parts.ts`; counted at `main` 1e54b02)

| Part | Now | Change | After, about |
|---|---|---|---|
| `navigate` | 449 of 450 | the asking helper moves out (less about 26); the damaged-save offer in `load` (plus about 10); `saves` taken as an option | 433 |
| `ask-first` (new, budget 100) | none | new feature folder `ask-first/`, below `navigate` in the layer list: `askFirst` and `answerAsked` as they are today, with which button is the main one as an option | 40 |
| `saves` | 346 of 350 | `picture.ts` moves out (less 58); the card's lines and its shut rule (plus 4); `plays` and its three uses in `saves-screen.ts` (plus 4) | 296 |
| `save-picture` (new, budget 100) | none | new feature folder `save-picture/`, where `saves-screen` sits in the layer list (it imports nothing of the shell): `picture.ts` as it is, with its test; `play/session.ts` imports it from there | 58 |
| `screens` | 587 of 600 | `List.svelte`'s main card asks `plays` | 587 |
| `play` | 350 of 350 | `hasSave` and `newestSave` read `playable()`; `saveInto` reads `stateOf` (one line less) | 349 |
| `host` | 422 of 450 | `damaged` and `earlier` on a save row | 425 |
| `facade` | 241 of 250 | the rows built from `playable()` and `stateOf` | 245 |
| `start` | 696 of 700 | `saves` handed to the navigator | 697 |

Core's `rest` is 2855 of 3000 and takes about 60. The builder counts first (task S10-1.1). A part with less room
than this table needs is split into smaller parts with their own budgets, named in the pull request, with no card
(owner, 2026-12-09 14:23 UTC: "if it goes over budget split it, do not ask me"). `saves` would end at 354 of 350,
so its split is planned here, not left to the count.

## Reaches (Graphify at 6df527b for `createSaves`; the rest by a search of the files, named)

- Core `saves/saves.ts` `createSaves`: called by shell `start/start.ts` (line 197) and the tests `saves`, `version`,
  `remove`, `played-and-picture` (core `tests/features/saves/`), `checkpoint`, `slow-motion`, `systems`, `take-press`
  (`game/`), `main-fixture`, `store` (`store/`), `world` and shell `play/session.test.ts` (Graphify). Its return
  gains `stateOf`, `earlierOf`, `playable` and `restoreEarlier`; `write`, `importInto` and `remove` now touch the
  second key. Its readers by search: shell `play/session.ts` (`list`, `write`, `read`, `aboutOf`, `remove`,
  `exportSlot`), `make-host/make-host.ts` (`list`, `read`, `exportSlot`) and `saves-screen/files.ts` (`list`,
  `exportSlot`, `importInto`); tools read no saves.
- Shell `play/session.ts` `hasSave`, `newestSave`, `saveInto`, `reads`, `holds`, `load`, `prepare`: read by
  `navigate/navigate.ts`, `make-host/make-host.ts`, `start/start.ts`, `preload/` and `shows/shows.ts` (`has-save`).
- Shell `host/host.ts` `SaveRow`: read by `saves-screen/saves-screen.ts`, `SaveCard.svelte` and `screens/List.svelte`.
- Shell `saves-screen/saves-screen.ts` `savesInOrder` and `mainSaveSlot`: called by `screens/List.svelte` and
  `saves-screen.test.ts` (Graphify); `importSlot`: called by `saves-screen/files.ts` and the same test (search). All
  three, and `List.svelte`'s main card, move onto `plays`. `saves-screen/picture.ts` `takePicture`: imported by
  `play/session.ts` (search); it moves to `save-picture/` with `tests/parts.ts` and the layer list.
- Shell `navigate/navigate.ts` `askFirst`, `answerAsked`: used only inside the navigator (load, save over, delete,
  leave); they move to `ask-first/` unchanged, with `tests/parts.ts` and `tests/architecture.test.ts`.
- Journeys reached: `saves`, `save-cards`, `episodes`, `old-save`, `preload`, `back`, `shell`, and the new
  `earlier-save`. Screens reached: "Your saves", "Save your game", the shell's dialog, the main menu (Continue shows
  for a damaged save with an earlier one).
- `playwright.config.ts`: `earlier-save` joins the `small-phone`, `tablet` and `computer` lists; its readers are
  `scripts/select-browser-tests.ts` and its test.
- Outside this repo: every example reads the new packages (S10-2 moves the pin and runs every example's cases).

## Global constraints

- Step 9's "Global constraints" hold here as written (owner rules on names, folders, mockups, captions, previews,
  touch first, plain words, tapped keys, checks that name what turned them red, the 212 px box).
- KISS, DRY, YAGNI, SOLID and separation of concerns. Here: **DRY**: one `parse` says why a save does not read, and
  the card, the question, Continue and the save-over rule all ask it; one asking helper for every shell question;
  `savedWhen` for the card and the question. **KISS**: the earlier save is the old text under a second key; putting
  it back is one copy; the example starts the page again instead of reaching into a running game. **YAGNI**: one
  earlier save, no history, no picker, no mending. **Separation of concerns and SOLID**: what a save is and why it
  does not read is core's, pure and in Node; how it is offered is the shell's; the edition picker is the example's
  page, not the shell's.
- Patterns, named in each pull request and in the example's README; one that does not fit is dropped with a line
  saying why: **Architecture:** ports and adapters (the key-value port), layered (the shell's parts), data-driven
  (episodes and editions in a file). **Design:** Repository (the slots), Memento (a save, and the one before it),
  Specification (`isOpen`: what an edition opens), Chain of Responsibility (the version steps), Observer (the list
  hears `savesChanged`). **Game:** Type Object (an episode and an edition are data). Plugin, named for step 10 in the
  back-on-track spec, is dropped: an episode here is listed content read when played, not code added at run time.
- Pure logic lives in `.ts` files with unit tests; Svelte files draw. One job per file.
- A change does not edit its own check: a changed or deleted test step is named, with why, in the pull request.

## Files, S10-1 (line counts are estimates of what is added)

| File | Change | Lines |
|---|---|---|
| `packages/core/src/features/saves/saves.ts` | `parse` says newer or damaged and catches a step that throws; `stateOf`; `keep` moves the old text first; `remove` empties both keys | 25 |
| `packages/core/src/features/saves/earlier.ts` (new) | the second key, `earlierOf`, `playable`'s extra rows and `restoreEarlier`, given `parse` and the store | 35 |
| `packages/core/README.md` | where a save and its earlier one are kept, and the four new members | words |
| `packages/core/tests/features/saves/saves.test.ts`, `earlier.test.ts` (new) | criteria 1 to 3 | tests |
| `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` | the parts `ask-first` and `save-picture` and their places in the layer list | 8 |
| `packages/shell/src/features/ask-first/ask-first.ts` (new) | `askFirst`, `answerAsked`, moved; the main button as an option | 40 |
| `packages/shell/src/features/navigate/navigate.ts` | uses `ask-first`; `load` asks before a damaged slot and puts the earlier save back; `saves` in its options | less 16 |
| `packages/shell/src/features/play/session.ts` | `hasSave`, `newestSave` on `playable()`; `saveInto` on `stateOf` | less 1 |
| `packages/shell/src/features/host/host.ts`, `make-host/make-host.ts` | `damaged` and `earlier` on a row; rows from `playable()` | 7 |
| `packages/shell/src/features/saves-screen/SaveCard.svelte` | the damaged words and the earlier line; shut on "Your saves" when the row does not play, on "Save your game" only when `unread` | 4 |
| `packages/shell/src/features/saves-screen/saves-screen.ts`, `tests/features/saves-screen/saves-screen.test.ts` | `plays`; `savesInOrder`, `mainSaveSlot` and `importSlot` on it, as criterion 5 says | 4, tests |
| `packages/shell/src/features/screens/List.svelte` | the main card asks `plays` | 0 |
| `packages/shell/src/features/save-picture/picture.ts` (moved from `saves-screen/`), its test, `play/session.ts`'s import | the part `save-picture`, no behavior change | moved |
| `packages/shell/src/features/start/start.ts` | `saves` handed to the navigator | 1 |
| `packages/shell/messages/*.json` (six), `compiled/` | the six words | data |
| `packages/shell/tests/journeys/earlier-save.spec.ts` (new), `save-cards.spec.ts`, `tests/fixtures/saves/` | criteria 5 to 7 | tests |
| `playwright.config.ts`, `docs/superpowers/features.md` | the new journey's lists and rows | 6 |

## Words (the builder keeps the message files' own spelling; the four languages beyond English and Spanish are a machine's words, as step 7's are)

| Use | Name | English | Spanish |
|---|---|---|---|
| A damaged card's line | `saveDamaged` | This save is damaged. | Esta partida está dañada. |
| Its second line | `earlierSaveKept` | An earlier save is kept. | Se guarda una partida anterior. |
| The question's title | `askEarlier` | {save} is damaged | {save} tiene daños |
| The question's body | `askEarlierBody` | Load the save from before it? Saved {when} | ¿Cargar la anterior? {when} |
| Its main button | `loadEarlier` | Load the earlier save | Cargarla |
| Its second button | `notNow` | Not now | Ahora no |

The Spanish question was shortened in the build (S10-1): the words first written here did not fit the 212 px
box at Bigger text 2 with the dyslexia-friendly letters, and "Guardado automático" is masculine. `saveTooNew` and
every other shell word stay. The example's own words, in its six languages: its name "One more
episode", "Stars", the three episode names, the two edition names, its goal line, "Your edition", "Deluxe also opens
the second episode, Night.", "Break my newest save", "Nothing is saved yet. Collect a star first."

## Review focus

- A save file, a state and its hash are byte for byte what they were; the second key is the only new thing stored.
- The earlier save always reads: nothing damaged or newer is ever moved into it.
- No path puts the earlier save back without the player's yes; "Not now" writes nothing.
- A newer-version save is never offered, never written over by hand, and keeps its words.
- Continue, the list and the menu's ready pick agree on which save is newest when one is damaged.
- The question and the card are whole in the 212 px box at every look in criterion 7.
- The asking helper's move changed no question's words, order, main button or focus.
- The `tablet` (WebKit) runs of the two journeys are named in the pull request.

## Plan, S10-1 (test first; each task ends with its checks run through `check.mjs` and a commit with `Checked:`)

- [ ] **S10-1.1 The count.** `git config user.name` and `user.email` set to McThayDT before the first commit
  (`history.md`, Lessons). `bun scripts/check-line-budgets.ts`, compared with "The shell's parts"; any part short
  of room is split now, named in the pull request. Graphify's index commit read; if it is behind the branch's base,
  each changed export's callers are found by search and the body says so.
- [ ] **S10-1.2 The outer journey, failing.** `earlier-save.spec.ts` with its feature-map rows and its fixture (a
  half-written Autosave over a good earlier one), with criterion 6's delete and save-over cases, and case 6 in
  `save-cards.spec.ts`. Confirm each fails because the
  part is not there. Presses on touch profiles are fingers; keys are tapped, never held.
- [ ] **S10-1.3 Core.** `earlier.test.ts` and the new table in `saves.test.ts` first, failing. Then `parse`'s reason
  and its catch, `stateOf`, the move in `keep`, `earlier.ts`, `remove`, the exports' docs and the README. Every core
  test passes; `node-only.test.ts` too.
- [ ] **S10-1.4 The asking helper and the picture move.** With no behavior change: the parts and the layer list
  first (the architecture test goes red, then green), `ask-first/ask-first.ts`, the navigator using it,
  `save-picture/picture.ts` with its test and the session's import. Every journey that asks
  a question (`saves`, `save-cards`, `back`, `shell`, `episodes`) passes with no step changed.
- [ ] **S10-1.5 The card and the question.** Unit tests first for the row a damaged slot gets
  (`make-host`), `plays` and the three list functions (`saves-screen.test.ts`) and the session's new cases (`hasSave` and `newestSave` with a damaged newest; `saveInto` over a
  damaged and a newer slot; `prepare` never handing over a damaged newest). Then `SaveRow`, the rows, the card's
  lines, the six words in six languages with the compiled words and the fonts' cut, the offer in `load`, `saves`
  handed to the navigator. Small phone first, then the 212 px box. Both journeys pass.
- [ ] **S10-1.6 Finish.** Every shell journey passes on the device matrix; `verify` drives the test game: break the
  Autosave by hand, Continue, take the earlier save, play on; then "Not now"; then a damaged save with nothing
  earlier. Shots of the card and the question at the three sizes and in the 212 px box at criterion 7's looks, each
  measured, old beside new, for the screens page. One Autosave at a checkpoint timed on the `tablet` profile, before
  and after this change (the median of 50, with the test game's picture), named in the body; it is a number to read,
  not a test. Lint, typecheck, unit tests, budgets. The pull request body
  rewritten after the last fix (Lane, Acceptance criteria, Reaches with every reader, patterns and principles,
  changed test steps, the `tablet` WebKit runs named); the review; after auto-merge is on, the timeline read for
  `added_to_merge_queue` within 10 minutes.

## Calls made in writing (each is the planner's, and the owner may overrule any)

- The earlier save is one deep. The owner's words are "the save before its newest"; a history would need a screen.
- The earlier save keeps its picture, since it is a plain copy of the text; the card of a damaged slot still shows
  the dashed box, so a picture never stands for a save that cannot be played as shown.
- The question shows only when the earlier save was made, not its details: it is one line the navigator can say
  without knowing a screen file's `details`.
- "Load the earlier save" is the main button. Every other shell question makes the safe answer the main one; here
  the damaged save cannot be played either way, so loading the earlier one loses nothing a player still has.
- `unread` keeps its name and narrows to "from a newer version"; a damaged row gets `damaged`, never both. One rule,
  `plays`, replaces the three places that asked `unread` what can be played.
- A damaged slot can be saved over by hand; a newer-version one still cannot, since an update makes it good again.
- Another game's save found in a slot reads as damaged, not newer: it can only get there by hand.
- Continue counts a damaged save that has an earlier one, so a player whose only save broke still sees Continue.
- The example's two pane buttons start the page again. That keeps the example out of the running shell, and the
  autosave made as the page leaves is what guarantees there is an earlier save to offer.
- The example reaches the save's key by its written name (core's README). A way to damage a save is not something
  the framework should offer a game.
- Row 10's "then the core batch goes live" is not built here: the owner moved it after steps 10a to 10c.

## Self-review

- Every queue row is covered: 10 (criteria 9 and 10), EP-d (5), 10-t (1 to 3, 6), and the slice end (11).
- D1 is answered (build it as drawn): the mockup and its boards are named in criteria 5, 6 and 9.
- Every criterion names a check a program can run; 5 to 7 and 9 also give the reviewer pictures; 11 names files.
- The edge cases each have a test, named under "Edge cases".
- The lessons whose trigger this work matches are carried: the one open choice asked as soon as it was drawn, with
  one spec pull request and one audit round; the 640 by 360 page with a 212 px box and its whole list of looks; a
  critic of a shell screen drives a real example and measures each shot; fingers on touch profiles; keys tapped; a
  new check names what turned it red; the example's pin read against npm's `preview` tag; McThayDT on both sides of
  every commit; the body rewritten after the last fix; the merge queue read within 10 minutes; split, never ask for
  a budget.
- Open: nothing of the owner's. Plan audit 1 (77df028, FAIL, 2 Important) is answered here: I1 in criterion 5, the parts, Reaches and
  Files; I2 in criterion 6; its four nits in criterion 9, queue row 10-d, Boundaries and S10-1.6. Two risks, named
  where they bite: five shell parts are within four lines of their budget, so S10-1.1 counts first and S10-1.4 makes
  room before anything is added; and Continue for a damaged newest save crosses the
  menu's ready pick from step 9, which has its own case in criterion 6.
