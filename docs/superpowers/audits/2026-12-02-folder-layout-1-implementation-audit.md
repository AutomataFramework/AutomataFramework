Current task: review of pull request #103 ("Keep a game's files in config/, screens/ and content/"), round 1.
Last commit: a83eeb0 (the head the verdict names), 2026-12-02 13:55 UTC.
Next step: none for the reviewer unless the builder asks for a recheck; the builder carries this file and queues the merge.
Open decisions: none.

# Folder layout implementation audit, round 1

Pull request #103, head `a83eeb0`, against `main` at `2d3980a`. Reviewer: a fresh session, Fable 5.2, medium. Lane 2
agreed (the starter every new game copies, `automata check`, the shell's test game).

The review started at `05b94bf`, which did not merge (`mergeable_state: dirty` after #99 landed). The builder merged
`main` in as `a83eeb0` while the review ran, so everything below was run again at `a83eeb0`, and the files that merge
had to settle (`owner-rules.md`, the starter's `README.md`, `start.test.ts`, `newcomer.spec.ts`) were read again. The
change against `main` is the same 41 files (195 lines added, 70 removed) as before the merge.

Read from `main`: `REVIEW.md`, the feature map, `owner-rules.md`. Read from the pull request: the body, the acceptance
criteria, `## Reaches` and the whole diff `origin/main...a83eeb0`.

**Verdict: `a83eeb0 PASS`.** No Important finding. Four nits and two notes below.

## The owner's rule (2026-12-02 13:31 UTC)

| Asked | At a83eeb0 | Result |
| --- | --- | --- |
| The rule is written down | `docs/superpowers/owner-rules.md`, last line, in the owner's words with the three folders | PASS |
| Config in `config/` | `controls.json` moved there in the starter and the test game; `folderFor` sends `controls`, `page`, `theme` there | PASS |
| `screens/` holds only screens | Starter: flow, hud, menu, pause, win. Test game: flow, hud and 13 screens. Nothing else is in either folder | PASS |
| Content in `content/` | Starter: `level.json`. Test game: `level.json`, `level-2.json`, `episodes.json`, `credits.json` | PASS |
| A check that fails by itself | `layout.test.ts`: "check names a controls file kept with the screens" and "the starter and the test game keep every file in its folder" | PASS |
| Matches Examples #57 | Same three folders and the same kinds in each | PASS |

## The acceptance criteria

| | Checked how | Result |
| --- | --- | --- |
| 1. `folderFor` | `layout.test.ts`, first test; read line by line | PASS |
| 2. A controls file under `screens/` fails `check` with file, line and folder; `content/levels/` passes | `layout.test.ts`, and my own probes below | PASS |
| 3. Starter and test game keep every file in its folder; a fresh starter says "All good" | `layout.test.ts`; `automata check` on a fresh copy of the starter: exit 0, "All good. The game is ready to play." | PASS |
| 4. The test game plays as before | Journeys run here at `a83eeb0` on computer and small phone: `access`, `files`, `no-hud`, `page`, `newcomer`: 63 pass, 5 skipped (the skips are the tests each size leaves out by design). The live walk below | PASS |
| 5. CI green and the preview plays | CI at `a83eeb0`: `test`, `lint`, `typecheck`, `build`, `budgets`, all six browser pieces, `browser-all`, `preview`, `commit-authors`, `private-names`, `rules`, `plan` and `gate` ended in success | PASS |

Run here at `a83eeb0`: `pnpm lint` clean, `pnpm typecheck` clean (284 files, 0 svelte problems), `pnpm test` 552 pass,
0 fail.

The changed tests were read first. Every change is the new folder name and nothing else. `words.test.ts` now reads
`screens/` and `content/` in place of one folder with `controls.json` skipped; it still walks every screen, the hud,
the flow, the episodes and the credits, so no word went unchecked. No expectation is loosened.

## Are the check's messages clear and do they name the fix

`automata check` run on copies of the starter with one thing wrong each:

| What was wrong | What it said | Result |
| --- | --- | --- |
| The old layout (everything in `content/`) | Six lines, one per file, each `public/automata.json, line N: "controls" is a controls file in content/, which holds only what the game is made of. Move it to public/config/controls.json and write "config/controls.json" as its path.` Exit 1 | PASS |
| Controls with the screens | `... in screens/, which holds only what the player sees. Move it to public/config/controls.json ...` | PASS |
| A level in `config/` | `... in config/, which holds only how the game is set up. Move it to public/content/level.json ...` | PASS |
| A level at the top of `public/` | `"level" is a level file at public/level.json. Move it to public/content/level.json ...` | PASS |
| A screen in a folder of the game's own (`menus/`) | `"menu" is a screen file at public/menus/menu.json. Move it to public/screens/menu.json ...` | PASS |
| A screen in `screens/menus/` | All good (subfolders inside the right folder are fine, as the body says) | PASS |
| `automata.json` written on one line | Line 1, the right message | PASS |
| A path written `./config/controls.json` | Refused: `... at public/./config/controls.json. Move it to public/config/controls.json and write "config/controls.json" as its path.` | Nit 2 |

Plain words, the file and line, what is wrong and the exact move: the drunk-grandma rule holds. The line numbers step with
the entries of the file as the probe wrote it (17, 22, 27 and so on, one entry every five lines).

## Are the renames complete

- All 22 moved files are pure renames (`similarity index 100%`): 6 in the starter, 16 in the test game.
- A search of the tree at `a83eeb0` for any old path (`content/controls`, `content/flow`, `content/hud`,
  `content/menu`, every screen name, `content/theme`, `content/page`) outside the audits finds nothing.
- What still says `public/content/` is right: the level (`things.ts`, `plays.test.ts`) and the starter's readme.
- No source file in any package names a folder: the loader reads whatever path `automata.json` lists, so nothing in
  `core`, `shell` or `2d` had to change. Confirmed by search.

## Reaches

Graphify's index for this repo is at `44dce83`, older than this branch, and `layout.ts` is new, so its answers were
checked with a search of the tree at `a83eeb0`.

- `layoutProblems` and `folderFor`: one caller, `check.run` in `commands/check.ts`, and `layout.test.ts`. Listed.
- `check.run`: reached through the registry (`automata check`, MCP tool `check_game`) and the starter's
  `npm run check`. Listed.
- `gate` (same file, unchanged): also called by `commands/link.ts`. It is not changed, so it need not be listed; see
  note 1.
- The tests named ran: here (above) and in CI.

## The live walk

Preview `https://pr-103-automata-framework-preview.ruken-beta.workers.dev`, built from `a83eeb0` (the `preview` run's
job names that commit). Driven with real clicks and keys in Chromium at 360 by 640 (small phone), 810 by 1080 (tablet)
and 1280 by 720 (computer). Shots and the log are in the project files, `audits/folder-layout-screens-a83eeb0/`.

| Step | Small phone | Tablet | Computer |
| --- | --- | --- | --- |
| First screen, questions answered, menu shows | PASS | PASS | PASS |
| New game, right arrow held: player x at 0.5 s | 136 | 139 | 142 |
| The same at 3.5 s (the wall is at 624) | 624 | 624 | 624 |
| Time left on the HUD at 0.5 s, then 3.5 s | 6, 3 | 6, 3 | 6, 3 |
| Escape pauses: Resume, Settings, Main menu | PASS | PASS | PASS |
| Settings, then Controls: Move "Arrows", Jump, tap instead of hold | PASS | PASS | PASS |
| Every file asked for answered 200 | 21 of 21 | 21 of 21 | 21 of 21 |
| Errors on the page or in the console | none | none | none |

The 21 files are `automata.json`, `config/controls.json`, 4 under `content/` and 15 under `screens/`. The starter on
the same preview (`/starter/`) lists the new paths and serves `config/controls.json`.

Not tested: the tablet here is Chromium at a tablet's size, not WebKit; CI's browser pieces ran the WebKit tablet
profile and passed. The owner's Mac, iPad and gamepad: assumed to pass, not tested.

## Nits

1. UNIT: `packages/tools/src/features/check/layout.ts`. TAG: Nit. REASON: the fix always names the top of the right
   folder, so a level kept at `levels/one.json` is told to move to `content/one.json`, not `content/levels/one.json`,
   though subfolders are allowed. EXPECTED: fine as it is for one file; two files with the same name in two folders
   would be told the same place. FIX: keep the rest of the path after the first folder when the file is in a folder
   of the game's own. Only `layout.ts` and `layout.test.ts`.
2. UNIT: `layout.ts`. TAG: Nit. REASON: a path written `./config/controls.json` is refused with "at
   public/./config/controls.json", which reads oddly; the fix it names is right. FIX: drop a leading `./` before
   judging, or leave it. Only `layout.ts` and `layout.test.ts`.
3. UNIT: `layout.ts`, `lineOf`. TAG: Nit. REASON: the line is the first line holding the path in quotes, found by
   text. The other checks get a line from core's own reader (`lineOf(['content', index, 'path'])` in
   `content/load.ts`). The text search is right for every case tried. FIX: none needed now.
4. UNIT: `packages/create-automata/template/README.md`. TAG: Nit. REASON: "the page around the game and its look" names
   two files a newcomer cannot guess the kind of (`page`, `theme`). FIX: name them when that line is next touched.

## Notes for the coordinator

1. `automata link` uses `gate`, not the whole of `check`, so a game with a file in the wrong folder can still go on a
   link. That was already true of the contrast, word and skill checks, so it is how `link` was built, not a miss here.
2. A hook refused `git checkout` inside a second working copy I had made in the scratchpad ("the rule hooks of that
   folder were not run for this call"). I did not work around it: the new head was checked out in the main checkout
   and every check was run there. The first runs, at `05b94bf` in that second copy (lint, typecheck, 548 tests), are
   not counted above.
