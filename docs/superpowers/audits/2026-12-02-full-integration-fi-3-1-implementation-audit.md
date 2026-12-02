Current task: review of pull request #95 (FI-3), round 1: the test game on entities and the store.
Last commit: 414d218 (the head the verdict names; the code was read and run at 0166825), 2026-12-02T11:00Z.
Next step: none for the reviewer; the builder queues the merge.
Open decisions: none.

# FI-3 implementation audit, round 1

Pull request #95, head `414d218`, against `main` at `cd2b727`. Reviewer: a fresh session, Fable 5.2, medium. Lane 2
agreed (`packages/shell/` test game and journeys, a shared test fixture).

Read from `main`: `REVIEW.md`, the feature map, the spec `specs/2026-12-02-full-integration-design.md` ("Then, in
order", step 2, and I1, I2, I8), the queue. Read from the pull request: the body, the acceptance criteria, `## Reaches`
and the whole diff `origin/main...0166825` (12 files). `0166825..414d218` only deletes the builder's live-state file
(`docs/superpowers/live/claude-project-thread-ghcjht.md`), so what ran at `0166825` stands for `414d218`.

**Verdict: `414d218 PASS`.** No Important finding. Two nits and one note below.

## Against the plan

| The plan says | At 0166825 | Result |
| --- | --- | --- |
| Stars and players as entities (step 2; I1 "things are Koota entities made with core's named `trait`") | `star` and `player` are named traits; each star has core's `position` and 2d's `shape`; each player has `player` and `position` | PASS |
| Score and timer in the store; written through the store (I1) | The store holds `carried`, `episode`, `score`, `seconds`, `ticksLeft`; `score` and `ticksLeft` go through `setKey`; `seconds` is written in place on purpose, which C4 needs and the body names | PASS |
| Entity state never in the store | The FI-3 journey reads the store's keys and the entities and fails on `main` (`bodies` and `stars` were store keys) | PASS |
| Systems, grouped (I8) | `start`: spawn. `update`: music, move, catch stars after move, clock after catch stars and only while `playing`. `late`: end. `draw`: `drawSet`, then draw players after it | PASS |
| The 2d draw system draws what it can (I2) | Stars by `drawSet`; players by hand, with the reason in the code and the body (a square or a circle, and a number over it) | PASS |
| Every preview link plays it | `scripts/preview.ts` builds this same game; the live link plays it (the walk below) | PASS |
| Full words in names (owner 04:55 UTC) | No one-letter name in the new game or the new fixture code; `x` and `y` are the fields of core's `position`. FI-1a-n's N9 (`(_, n)`) is gone with the old file | PASS |
| Patterns named | In the body and in the game's header comment: Entity-Component-System, Component, State, Facade, Observer, Update Method, Template Method | PASS |

## The acceptance criteria

| | Checked how | Result |
| --- | --- | --- |
| 1. Things are entities; the store keeps five keys | `things.spec.ts` "FI-3: …" passes here on small-phone and computer | PASS |
| 2. One test game | No `things-game`, `?things` or `thingsGame` left outside the audits and one queue line that says it was folded in; C2, the two key tests, the edge test, C4, and C6 with C16 pass on the test game itself | PASS |
| 3. The play screen did not change | Run again by the reviewer, below: 0 pixels differ in four pairs | PASS |
| 4. Every shell journey that plays it passes | Here: `things`, `page`, `access`, `inputs` and `episodes` on small-phone and computer, 74 pass, 12 skipped, 0 failed. CI at `414d218`: all six browser pieces, `browser-all`, `test`, `lint`, `typecheck`, `build`, `budgets` and `gate` ended in success | PASS |
| 5. The live link plays the rebuilt game | The walk below, three sizes | PASS |

The changed tests were read first. Each change follows from the fixture changing, and none loosens what it checks:
`players()` reads the same three numbers from the entities; the two-player chips keep their marks and words;
`page.spec.ts` criterion 11 still pins the first seven debug lines and allows only thing and time lines after them.

## The play screen, before and after

Both games built from source (`main` at `cd2b727`, the pull request at `0166825`), a finger held on the first star from
the menu, every frame stopped at tick 70, the whole page shot at one pixel a point.

| Shot | Pixels that differ | Player 1 at tick 70, before and after |
| --- | --- | --- |
| small phone, one player | 0 of 230,400 | x 249.4663269644549, y 155.03811950253888, both |
| small phone, two players | 0 of 230,400 | the same; player 2 at 40, 230, both |
| computer, one player | 0 of 921,600 | the same |
| computer, two players | 0 of 921,600 | the same; player 2 at 40, 230, both |

`ticksLeft` 290 and `seconds` 5 in all eight. The body's own shot is the canvas alone at the phone's own pixels
(555,390); these are the whole page, HUD included. The claim holds.

## The live walk

`https://pr-95-automata-framework-preview.ruken-beta.workers.dev/`, answering 200, driven in Chromium by real taps,
clicks, a held finger or mouse and keys, on the small phone (360 by 640), the tablet (810 by 1080, touch) and the
computer (1280 by 720). Play and pause each looked at twice, 3 s apart, every number read at both.

| | small phone | tablet | computer |
| --- | --- | --- | --- |
| Menu, then New game | plays | plays | plays |
| Play at 0.5 s and 3.5 s | tick 31 then 214; Time 6 then 3 | tick 32 then 215; Time 6 then 3 | tick 31 then 213; Time 6 then 3 |
| Standing still to the end | lose at tick 360, 3 stars left | the same | the same |
| Try again, hold on the first star | Stars 1; 2 stars in the world | the same | the same |
| Pause, twice 3 s apart | tick 92 both | tick 91 both | tick 84 both |
| Reload, Continue, the first save | loaded hash equals saved; Stars 1; 2 stars; the square where it was | the same | the same |
| The other two stars | win at Stars 3, no star left | the same | the same |
| Keys alone (computer) | | | right arrow walks 40 to 166; Space counts 42 ticks of Jump; Escape pauses |
| One main button on menu and win | yes | yes | yes |
| Sideways scroll, page errors | none | none | none |

The starter link beside it answers 200. The tablet here is Chromium at the iPad's size; CI's tablet profile is WebKit
and its browser pieces are green. The iPad walk stays "assumed to pass, not tested".

Shots and the log: project files, `audits/fi-3-screens/walk/` and `audits/fi-3-screens/before-after-tick-70/`.

## Reaches

Graphify (index at `44dce83`, older than this work) and a search of the tree agree with the body. `game` is imported
only by the fixture's `main.ts`; the built game is read by `tests/lib/fixture.ts`, `scripts/preview.ts` and named in
`tests/no-content.test.ts`. `thingsGame` had one importer, `main.ts`, which no longer asks for it. `players()` and `Body`
are new, used by `access.spec.ts` and `inputs.spec.ts`. No journey, script or content file still reads `game.bodies`
or `game.stars`. Nothing left out.

## Findings

### N1 (Nit): a save made in the old test game wins at once in the new one

- UNIT: `packages/shell/tests/fixtures/test-game/src/game.ts` (`end`).
- REQUIREMENT: `REVIEW.md`, "every journey … reads … what a person can make in it"; the body's "it plays exactly as
  before". No criterion names old saves, and the test game ships to no one, so this does not block.
- REASON: the shape of a save changed and the game's version did not. A save from `main` has `bodies` and `stars` in
  its store and no entities; continued in the new game, `end` finds no star in the world and calls `win`.
- EVIDENCE: a save made in `main`'s build at tick 31 (0 stars caught), put into the new build: Continue, Autosave,
  and the screen is "win" at tick 32 with `score` 0; the old `bodies` and `stars` stay in the store. Shots in project
  files, `audits/fi-3-screens/old-save/`. The pull request's own link starts with no saves, so it shows only on `main`'s
  link, for someone who saved there before this merges.
- EXPECTED: an old save is left out of the list, or plays on.
- FIX: none in this pull request. See the note below: the game cannot fix it with the version steps there are.

### N2 (Nit): two stars caught on one tick are cued in a new order

- UNIT: the same file (`catchStars`).
- REASON: the old loop went player by player, then star by star; the new one goes star by star, then player. With
  two players each catching a different star on the same tick, the two `point` sounds and `starCaught` cues are
  written in the other order. Who catches what, the score and the side of each cue are the same.
- EVIDENCE: read from the diff; no journey has two catches on one tick, and none was run.
- EXPECTED and FIX: nothing to change; said so that "plays exactly as before" is read with it.

## Note for the queue (Pre-existing, core)

A game's version steps (`saves/version.ts`, `moveForward`) move a save's `game` and `carry` forward and nothing else.
A game that moves a thing from its store into the world, which is what every example will now do, has no way to
turn an old save's `bodies` into entities, or to refuse the save in plain words. One row: a version step can reach the
saved entities, or a game can say "saves before version N cannot be played", with a core test that uses the old
test-game save above.

## Housekeeping

- Both commits of the work, and `414d218`, are authored and committed by McThayDT. The body starts with the
  attribution lines and ends with "Requested by **McThayDT**". The live-state file is deleted at `414d218`.
- At `0166825` the `gate` check failed once, because `commit-authors` had read the pull request's first, unfinished
  body. Nothing was run again to get green: `414d218` is a new push and every check on it ended in success.
- The queue rows read true: FI-2 merged as #94 (`cd2b727`), FI-3 building, the new rows FI-2-n, FI-2-r and FI-2-w
  match the FI-2 audits, and P1 sits with N11. The row for FI-3 becomes "merged" with the next pull request.
- `REVIEW.md` is untouched. The FI-2 round-3 audit is carried in unchanged.
