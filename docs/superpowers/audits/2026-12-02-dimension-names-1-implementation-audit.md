Current task: review of pull request #99 ("Name every 2D thing as 2D"), round 1.
Last commit: 1895d21 (the head the verdict names), 2026-12-02 13:30 UTC.
Next step: none for the reviewer unless the builder asks for a recheck; the builder carries this file and queues the merge.
Open decisions: none.

# 2D names implementation audit, round 1

Pull request #99, head `1895d21`, against `main` at `fed973a`. Reviewer: a fresh session, Fable 5.2, medium. Lane 2
agreed (`packages/core/`, `packages/shell/`, the public names of `@automataframework/2d` and core).

Read from `main`: `REVIEW.md`, the feature map, `owner-rules.md`. Read from the pull request: the body, the acceptance
criteria, `## Reaches` and the whole diff `origin/main...1895d21` (37 files, one commit).

**Verdict: `1895d21 PASS`.** No Important finding. Six nits and two notes for the coordinator below.

## The owner's rule (2026-12-02 13:06 UTC)

| Asked | At 1895d21 | Result |
| --- | --- | --- |
| The rule is written down | `docs/superpowers/owner-rules.md` line 55, in the owner's words, with the convention and the test that guards it | PASS |
| The rule is in `CLAUDE.md` or a skill | Not there, and said so in the body. The full-words rule it extends is not there either (no skill names it); both live in `owner-rules.md`, which every session loads, plus a check. A `CLAUDE.md` or skill edit is lane 3 and needs the owner's yes, so leaving it out of a lane 2 pull request is right | PASS, note 2 |
| A check that fails by itself | `tests/dimension-names.test.ts`. Copied onto `main` at `fed973a` and run: it fails with the 14 names the body says (13 in `2d`, `position` in core). At `1895d21` it passes | PASS |
| Every name with a 2D and a 3D form says 2D | All 13 values `@automataframework/2d` gives now end in `2D`; core's `position` is `position2D`; the saved trait names and the draw set's name (`draw things 2D`) changed with them | PASS |
| Names with no dimension are left alone | `screenSize`, `frameStats`, `FrameStats` stay, each with its reason in the test. Core's other names (`stick`, `isDown`, `drawFrame`, `set`, `trait`, saves, plays, sounds) and the shell's (`startGame`, the schemas) are untouched; none of them names a thing with two forms | PASS |
| Full words | The new names are full words plus the suffix; the new code has no one-letter name (`named`, `record`, `saved`, `now`) | PASS |

## The acceptance criteria

| | Checked how | Result |
| --- | --- | --- |
| 1. Every name that could be either ends in `2D` | The test above, failing on `main` and passing here | PASS |
| 2. The check refuses bare names and lets the others through | Same file, second test, passes; read line by line | PASS |
| 3. Old saves load; a game's own old-named trait keeps its name | `world.test.ts`, the two new tests, pass. Live too: see the walk | PASS |
| 4. Nothing a player sees changed | `pnpm test` here: 548 pass, 0 fail. `pnpm lint` and `pnpm typecheck` clean. CI at `1895d21`: `test`, `lint`, `typecheck`, `build`, `budgets`, all six browser pieces, `browser-all`, `preview`, `commit-authors`, `private-names`, `rules` and `gate` ended in success. The walk below | PASS |

The changed tests were read first. Every change is the rename and nothing else: no expectation is loosened, the twin
test still compares pixel for pixel, and `fixture.ts` reads the same three numbers from `position2D`.

## Is the rename complete

A search of the tree at `1895d21` for each old name (`drawSprite`, `drawRect`, `drawCircle`, `drawLine`, `drawText`,
`drawEntities`, `drawSet`, `openStage`, `rendererName`, `clear(`, `'draw things'`, and `position`, `shape`, `sprite`,
`label` as a trait) outside the audits, specs and archive finds:

- `packages/2d/spike/main.ts`: its own local `drawSprite`, the old drawing spike, not the package's. Left alone, rightly.
- `packages/shell/src/features/page/gpu.ts`: the shell's own inner `rendererName` (the graphics card's name, not
  exported). A different thing; left alone, rightly.
- `packages/shell/src/features/theme/shape.ts`: the corner shape of a screen part, HTML, not exported. Left alone, rightly.
- `packages/shell/tests/features/debug/debug.test.ts:52`: the made-up line `'draw/draw things'`. See N4.

The starter (`create-automata/template`: `game.ts`, `rules.ts`, `things.ts`, `README.md`), the shell test game, the
tools' names for draw calls (`smooth.ts`) and every doc comment in the changed files use the new names. The other entry
points (`core/browser`, `shell/vite`, `tools`, `art`, `create-automata`) give no name with two forms.

## The live walk

`https://pr-99-automata-framework-preview.ruken-beta.workers.dev/` (the preview comment says "Built from `1895d21`"),
driven in Chromium by real clicks and keys at the small phone (360 by 640), the tablet (820 by 1180) and the computer
(1280 by 720). Play looked at twice, 3 s apart, every number read at both.

| | small phone | tablet | computer |
| --- | --- | --- | --- |
| Test game: language, "OK, let's play", New game | plays | plays | plays |
| Test game at 0.5 s and 3.5 s, right arrow held | tick 103 then 285; Time 5 then 2; square x 130 then 624 | tick 103 then 285; Time 5 then 2; x 133 then 624 | tick 103 then 285; Time 5 then 2; x 130 then 624 |
| Names in the running state | `position2D`, `shape2D`, `star`, `player` | the same | the same |
| Starter at 0.5 s and 3.5 s, right arrow held | tick 102 then 286; x 110 then 304; reached 0 then 1 | tick 103 then 285; x 113 then 304; reached 0 then 1 | tick 103 then 285; x 113 then 304; reached 0 then 1 |
| Page errors | none | none | none |

On the computer, `?debug` reads `things player 1, position2D 4, shape2D 3, star 3` and `draw things 2D` under
`time draw`.

**An old save, live (starter, computer).** Paused at tick 289 with one square reached; the autosave in the browser's
storage rewritten by hand to the old names (`"position"`, `"shape"`); page reloaded; Continue. The game came back with
`reached` 1, the white square at x 304, y 20 where it was, and the running state keyed by `position2D` and `shape2D`.
The same check on the test game was not run: after the reload its opening splash was up and my script did not get
past it. The starter and the unit tests cover the same code (`restore`).

The tablet here is Chromium at the iPad's size; CI's tablet profile is WebKit and its pieces are green. The iPad walk
stays "assumed to pass, not tested". Shots: project files, `audits/2d-names-screens/`.

## Reaches

Graphify (Framework index at `44dce83`, older than these names, as the body says): `openStage` is called by 2d's
`start` (`run.ts`) and the shell's `begin` (`start.ts`); `rendererName` by 2d's `run` and the shell's `createApi`;
`restore` by saves' `rebuild` only. `drawEntities`, `drawSet` and the traits are newer than the index, so a search of
the tree stands in: the shell test game, the starter, 2d's own tests and fixture. All are in the body. Nothing in this
repo is left out.

Other repos, searched on their `main`: Editors and Site use none of the names. Examples: see N1.

## Findings

### N1 (Nit): the Examples callers in `## Reaches` are short by two

- UNIT: the pull request body, `## Reaches`, "Other repos".
- REQUIREMENT: `REVIEW.md` Order 2 (every caller listed). Not Important here: nothing breaks, because Examples pins
  `0.0.1-preview.83` (and its spike pins `preview.16`), and the kind of caller is named.
- REASON: the body says "Examples' two core examples". Examples `main` (`b30b0a0`) has three: `open-a-window`,
  `page-around-the-game` and `move-with-anything`, each importing `clear`, `drawSet`, `shape` and `position`; two
  readmes there name `shape`, `drawSet` and `position`. `spikes/ruken-test-game` also imports `clear` and `drawRect`.
- EXPECTED: three examples, their readmes and the spike named.
- FIX: the body only, when it is next edited.

### N2 (Nit): a game that asked for `position` by name gets no type error

- UNIT: the body, "Migration notes", step 1.
- REASON: step 1 says "a type error names each one left". `main`'s own test showed a second way to get core's trait:
  `trait('position', { x: 0, y: 0 })` gave back core's `position`. After this change that call makes the game's own
  new trait named `position`, with no error, and the 2d draw system (which reads `position2D`) draws none of those things.
- EVIDENCE: `world.test.ts` on `main`, "core's position trait is the one a game gets by asking for it by name";
  `traits.ts` `trait()`. Examples do not do this (they import `position`), so nobody is hit today.
- EXPECTED: one more line in the notes: "If your game makes `trait('position', …)`, `trait('shape', …)`,
  `trait('sprite', …)` or `trait('label', …)` to get the framework's, import `position2D`, `shape2D`, `sprite2D` or
  `label2D` instead".
- FIX: the body only.

### N3 (Nit): the check reads export names, not the names saves keep

- UNIT: `tests/dimension-names.test.ts`.
- REASON: it reads each package's `src/index.ts` exports. `export const shape3D = trait('shape', …)` or a set named
  `'draw things'` would pass, though the saved name and the `?debug` line are what a person reads. It also skips the
  second entry points (`core/src/browser.ts`, `shell/src/vite.ts`), which today give no name with two forms.
- EXPECTED: the name given to `trait(…)` equals the export's name, and every entry point in a package's `exports` is read.
- FIX: that test file only, when the 3D batch (step 15) adds its first names.

### N4 (Nit): one made-up debug line still says `draw things`

- UNIT: `packages/shell/tests/features/debug/debug.test.ts:52`.
- REASON: the sample line `['draw/draw things', 0.9]` is the old set name. The test only formats what it is given, so
  it passes either way.
- FIX: that line, when the file is next touched.

### N5 (Nit): the own-trait test does not have the new name present

- UNIT: `packages/core/tests/features/world/world.test.ts`, "a game's own trait that still has an old name keeps it…".
- REASON: it makes the game's own `label` with no `label2D` made (2d is not loaded in core's tests), so the branch
  "both names exist, the game's own wins" is read from the code (`!named.has(name)`), not run.
- FIX: that test only: make a `label2D` beside the game's `label` first.

### N6 (Nit): no live-state file was kept

- UNIT: `docs/superpowers/live/`.
- REASON: `CLAUDE.md` asks a writing session for a four-line live-state file, committed at milestones and deleted
  before the review. The one commit has none. Nothing to fix now; said once.

## Notes for the coordinator

1. **The Examples rename has no queue row.** The body says Examples is "renamed in a follow-up there after this
   publishes"; `queue.md` at `1895d21` has no row for it. Until it lands, the three core examples keep bare names on
   preview 83, against the owner's rule. One row: bump Examples to the preview this merge publishes, rename the three
   examples and two readmes, and decide the spike (pinned to preview 16).
2. **The rule in the rules files.** If the owner wants the 2D and 3D naming rule (and the full-words rule) in the
   `build` skill, that is the owner's rule-change pull request, lane 3, with their yes.

## Housekeeping

- The commit is authored and committed by McThayDT, with a `Checked:` line and no credit line.
- The body starts with the attribution lines and its last line is "Requested by **McThayDT**"; `commit-authors` is green
  at `1895d21`.
- `tests/golden/`, `REVIEW.md`, `CLAUDE.md` and the skills are untouched.
- The reviewer changed nothing but this file.
