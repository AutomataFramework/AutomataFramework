# Kit v18 alignment, K-F (Framework #153): implementation audit 1

- Task: the one review of #153 (K-F, lane 3), Fable 5.2, medium.
- Last commit: judged head a5e9e69 (merge of `main` c5db24f into 97c2207); review started on 97c2207.
- Next step: the builder posts the verdict line and cherry-picks this file; I confirm an audit-only head in words.
- Open decisions: none for the owner. One note for the coordinator (N5, `queue.md`).

**Verdict: `a5e9e69 PASS`** (0 Important, 7 Nit, 1 Pre-existing). 2026-12-08 16:12 UTC.

Read from `main` (c5db24f): `REVIEW.md`, the spec `docs/superpowers/specs/2026-12-08-kit-v18-alignment-design.md`
(criteria 1, 2, 3, 6, 7, 8; plan F1 to F6; Review focus 1 to 3), `docs/superpowers/owner-rules.md`. The feature map
is not reached: no journey or screen changes. Source of truth: `mcthaydt/claude-md-kit` cloned at tag `v18`,
`git rev-parse HEAD` = 558b6826e62b1893c9358493c04b3118226fa722.

## The head moved during the review

The review began on 97c2207. The builder then merged `main` (#150) as a5e9e69. Checked, not assumed:
`git diff --stat 97c2207 a5e9e69` is #150's 11 files (scripts, tests, its audit, one line of `owner-rules.md`, two of
`queue.md`); no kit-owned file, hook file or `.claude/kit/` file is among them, and `git diff --stat main...a5e9e69`
is the same 35 files as before. The one hand edit is `owner-rules.md` (both sets of lines kept, 14:44 before
15:15), a notes file. Every run below was made at a5e9e69, except the plain `diff` against the kit, which ran on a
checkout of 97c2207 over files that are identical at a5e9e69.

## Acceptance criteria

| # | Criterion | What ran | Result |
| --- | --- | --- | --- |
| 1 | Kit match test, pinned, no network, fails by itself | See "The kit-match test" below | PASS |
| 2 | G1 to G12 (and G15) gone | `bun test ./.claude/hooks/`: 117 pass, 0 fail, 709 expects; `node .claude/hooks/rules.mjs --check`: "No blank left."; plain `diff` of each file against the kit | PASS |
| 3 | Every check on `enforce` | `rules.json` read: 18 `mode` lines, all `enforce`; `watching` is `[]`; a live probe (below) | PASS |
| 6 | Rules length | `bun test ./.claude/hooks/rules-length.test.ts`: 10 pass; no limit changed in `CLAUDE.md` | PASS |
| 7 | Body lists every difference and gap | Body read from GitHub and compared with my own `diff` (below) | PASS |
| 8 | `verify` filled and followed | I followed it myself (below) | PASS |

Criteria 4, 5 and 9 belong to K-E, K-D, K-S and K-P.

## Every kit-owned file against kit v18

1. **The pin.** All 19 files under `.claude/kit/**.kit` are byte for byte the kit's `apps/` files at 558b682
   (a script compared each buffer). The kit files not pinned are `paste/*` (not in the repo) and
   `docs/superpowers/{owner-rules,queue}.md` (the repo's own content), as the plan says.
2. **The files, by plain `diff` (not by the new tool).** Identical to the kit: `after-compaction.md`,
   `kit-version.json`, `check.mjs`, `launch.mjs`, `permissions.test.ts`, `owner-updates`, `staged-path`. Every other
   difference is one of:
   - blank fills: `CLAUDE.md` lines 1, 3, 9, 10, 46, 65, 66; `REVIEW.md` 29; `settings.json` 7, 8, 12, 13; `release`
     19, 99; `gauntlet` 10; the 9 `verify` blanks; `rules.json` `prFlow.reviewers`, `flakyCap.featurePaths`;
   - the listed project lines: `CLAUDE.md` 78 (O4) and 83 (O1); `review` 33, 34 (O2); `visual-check` "Looks apart"
     (O3); `build` 23; `REVIEW.md` lesson; `release` 31 (P1 words, short Stop sentence); `rules.mjs` (P1, P2);
     `rules.test.ts` (P1, D1, D2, KIT-fix pin); `rules.json` extra keys `planAudit`, `previewLink`;
   - `rules.json` layout only (the formatter), every mode `enforce` where the kit has 5 on `observe`.
   Nothing else differs. G1, G2, G3, G4, G5, G6, G8, G9, G11, G12 are each present word for word.
3. **Every `reason` in `differences.json` has an owner rule behind it** (Review focus 2), read in `owner-rules.md` on
   `main`: O1 line 43 (02:47 UTC 12-02); O2 and O3 line 41 (02:25 UTC); full words line 53 and the dimension line 58;
   the template lesson line 77 (21:50 UTC); P1 line 79 (01:08 UTC 12-03); O4 and D2 are the 15:33 and 15:35 UTC
   lines this pull request adds, which match the coordinator's brief. The short Stop sentence in `release` has no
   owner rule: it is the plan's F2 step 3 (audited, 6ff1363 PASS) to stay at 200 rows, and it drops no meaning.

## The kit-match test (criterion 1, Review focus 1)

- No network: `kit-match.mjs` imports only `node:fs` and `node:path`; the test passes with every proxy variable
  pointed at a dead port (30 pass).
- Fails by itself, on the real files, in a scratch copy of the judged head (the test file itself, not only its
  helper): G1's sentence cut from `CLAUDE.md` gives 29 pass, 1 fail, naming
  `CLAUDE.md:25:   5. **Check before pushing:** ...`; `testsPass` set back to `observe` gives 1 fail,
  "testsPass is on observe, not enforce".
- 24 drift cases of my own through `checkRepo` (one change each, scratch copies). Caught, 17 of 17 expected: a kit
  word changed (`never a squash`), a word changed on a filled line, a model changed in Settings, the Pulse line set
  back to the kit's (stale listing), a `release` sentence cut, a `review` line deleted, G8 cut, a `verify` blank
  put back, a line added to `rules.mjs`, `PLAIN_PR_WRITES` widened to `merge`, an expectation deleted from
  `rules.test.ts`, one character in `launch.mjs`, a deny rule and a hook entry removed from `settings.json`,
  `bypassFlags` to `observe`, `prFlow.notesPaths` changed, `kit-version.json` changed. Not caught, 7: see N1 to N3.
- Case 5 covers a changed word, not only a cut sentence ("Rarely force-push", "shared cod", "Stacks:"). Focus 1 met.

## The hooks block (criterion 3, Review focus 3)

- `rules.json` changed once, in 1cbed98, to `enforce`; no later commit touches it, so no check was set back on the
  way. The four later commits (859238d, 41034f1, 97c2207, a5e9e69) each carry a `Checked:` line and the McThayDT
  author and committer; none has a co-author, session or "Generated" line (`commit-authors` green).
- Live, in this session at a5e9e69: `git commit --allow-empty -m "probe: no checked line"` was refused with
  `checked: Every commit carries a Checked: line ...` (and `identity`). On `main` that check only watches.
- D2 (`PLAIN_PR_WRITES`), read in `apiChecks` and run in the tests: only `POST` or `PUT` to the four routes, only
  for this repository (another repository's route is handed off before it), a missing `-X` counts as `POST` only
  when fields make it a write, an unreadable method stays refused; `DELETE`, `PATCH`, `reviews`, `update-branch`,
  `merges`, `git/refs`, a close, and a longer route are refused. It matches the owner's card and the plan's F3 step 3.
- The ready and merge steps happen after this verdict; the coordinator sees them go through the hooks.

## `verify`, followed (criterion 8)

At a5e9e69, Node 22.23.5: `pnpm install --frozen-lockfile` (6.6 s), `node scripts/preview.ts build <scratchpad>/site`
("Built the test game into ..."), `python3 -m http.server 8123`. Chromium at 1280 by 720, real clicks and keys:
"Pick your language" (English, Español, "Go on"); "Flashing lights" ("OK, let's play"); splash ("Tap or press any key
to skip"); the menu "Test Game" with "New game", "Settings ›", "Bring in a save" and the no-graphics-card note; "New
game": "Stars 0 Time 6" at 0.5 s and "Stars 0 Time 3" at 3.5 s with ArrowRight held (looked at twice, the number
changed); Escape: "Paused", "Resume", "Settings ›", "Main menu"; Settings: Language, Sound, Controls, Accessibility,
Full screen, "‹ Back". Every step is as the skill says. Server stopped, nothing written to the repo.

## Reaches

Graphify (index b837c1f): `.claude/hooks/rules.mjs` has no caller in code (its one neighbour is a weak `.log()`
edge) and no linked test but `rules.test.ts` by name. No exported symbol of `rules.mjs` changed (`checkSetup`,
`apiChecks` and `PLAIN_PR_WRITES` are not exported). By text search, `rules.mjs` is read by `rules.test.ts`,
`.claude/settings.json`, `launch.mjs`, `release` and `ci.yml` (`rules` job); `kit-match.mjs` only by its test. The
body's `## Reaches` lists these. Tests listed ran: 117 here and the `rules` job in CI.

## No collision with sized CI runs (#150, #152)

- #153 changes no `.github/workflows/` file and not `.claude/skills/this-repo/SKILL.md`. #152 changes exactly those
  two files (`gh api .../pulls/152/files`). No file is in both.
- The `release` skill's Sized runs section is kit text and is untouched here; the only `release` lines this pull request
  changes are the hooks line (G4), the preview link line (G6) and the auto-merge line (G5).
- `rules` in `ci.yml` at a5e9e69 has no `needs` and no `if`, and is in `gate`'s `needs` with `"rules": true`: it
  runs on every run, docs-only ones too. Whether it still does after #152 is for #152's reviewer.
- #150 is already merged in at a5e9e69; its tests pass there (`test` job green).

## Edge cases

- **Leaving mid-request:** the Stop hook lets go on `stop_hook_active` (`rules.test.ts` lines 694 and 797), run here
  in the 117 passing tests at a5e9e69. PASS.
- **Slow or failed network:** `bun test ./.claude/hooks/kit-match.test.ts` with `HTTP(S)_PROXY` set to
  `127.0.0.1:9`: 30 pass. A hook that cannot read GitHub refuses ("Could not read the pull request",
  `rules.test.ts` 598; `previewLinkEdit` case 3), in the 117. PASS.
- **The smallest phone:** no screen changes. CI jobs `browser 1 of 6` to `browser 6 of 6` and `browser-all` ran the
  `small-phone` profile at a5e9e69, all success. PASS.
- **WebKit:** this container has none. The same CI jobs ran the `tablet` and `phone-webkit` profiles (WebKit) at
  a5e9e69, all success. PASS.

## CI at a5e9e69 (every job, read 2026-12-08 16:12 UTC)

Run 48101680748 (`ci`): `plan` success; `rules` success; `lint` success; `typecheck` success; `test` success;
`build` success; `budgets` success; `browser 1 of 6` success; `browser 2 of 6` success; `browser 3 of 6` success;
`browser 4 of 6` success; `browser 5 of 6` success; `browser 6 of 6` success; `browser-all` success;
`commit-authors` success; `private-names` success; `gate` success. Run 48101680820: `commit-authors` success;
`private-names` success. Run 48101681056: `preview` success. 20 jobs, 20 success, none left running, none skipped.
The body has the job's link line (`... <!-- automata-preview-link -->`) and ends "Requested by **McThayDT**".

## Findings

None is Important.

1. UNIT: `.claude/hooks/kit-match.mjs` (`compare`). TAG: Nit. REQUIREMENT: criterion 1 ("fails on any line that is
   neither a known blank fill nor listed"). REASON: a listed line is allowed wherever it appears, any number of
   times, not only where it was listed. EVIDENCE: `""` is a listed add in `REVIEW.md` and `visual-check`, and
   `    }` and `  });` in `rules.test.ts`; an extra blank line under `## Tags` in `REVIEW.md`, and a second
   `config({ previewLink: { marker: '' } });` in another test, both stay green. EXPECTED: each listed line is used
   once. FIX: count uses per entry in `compare`; only `kit-match.mjs` and its test.
2. UNIT: `kit-match.mjs` (`rulesProblems`). TAG: Nit. REQUIREMENT: criterion 3 (a check on `enforce` blocks).
   REASON: the values of fills and extra keys are not held. EVIDENCE: `planAudit.paths` emptied (the check then
   refuses nothing while its mode reads `enforce`) and a second login added to `prFlow.reviewers` both stay green in
   kit-match; no other test reads the real `planAudit.paths`. (`previewLink.marker` is held by `rules.test.ts`.)
   EXPECTED: red. FIX: write the expected values beside `fills` and `extraKeys` in `differences.json` and compare;
   `kit-match.mjs`, its test, `differences.json`.
3. UNIT: `.claude/kit/`. TAG: Nit. REQUIREMENT: criterion 1 (pinned to `v18`). REASON: the pin is not held to the
   kit by the test: a kit word changed in both `CLAUDE.md` and `CLAUDE.md.kit` stays green, and `source.json`'s
   commit is not checked (it cannot be, with no network). EVIDENCE: my drift case "pinned kit and repo changed
   together". EXPECTED: every change under `.claude/kit/**.kit` is compared with the kit by its reviewer (done here,
   19 of 19). FIX: a line in `REVIEW.md` Lessons with that trigger, in the slice's rule-change pull request.
4. UNIT: `kit-match.mjs` (`checkRepo`). TAG: Nit. REQUIREMENT: `CLAUDE.md`, Keep to the request ("Build nothing ahead of its user"). REASON:
   `checkRepo` is exported and nothing calls it; the test repeats its loop. FIX: have the test call `checkRepo`,
   or delete it; those two files only.
5. UNIT: `docs/superpowers/queue.md`. TAG: Nit. REQUIREMENT: the plan, Units: "No unit touches ... `queue.md`";
   F6 says to report the two rows to the coordinator. REASON: 41034f1 marks KIT-fix and KIT-switch done itself.
   EVIDENCE: `git diff main a5e9e69 -- docs/superpowers/queue.md`. The two rows are accurate (the KIT-fix pin test
   is green, every check enforces), the body names the edit, and #150's own `queue.md` rows merged in cleanly, so
   taking it back out would cost a CI run and change nothing the coordinator would not write. EXPECTED: the
   coordinator knows and accepts the rows, or asks for them out. FIX: none in this pull request unless asked.
6. UNIT: `.claude/skills/verify/SKILL.md`. TAG: Nit. REASON: the Settings journey leaves out "Show frame count",
   which the screen shows. FIX: add the words when the file is next touched.
7. UNIT: the pull request body. TAG: Nit. REASON: `## Reaches` says `ci.yml` and `this-repo` are "owned by sized CI
   runs, #150"; the pull request that changes them is #152. FIX: one word, when the body is next edited.
8. UNIT: `rules.mjs` (REST `PATCH` of a body). TAG: Pre-existing. REASON: a REST body edit runs `bodyChecks` but
   not `previewLinkEdit`; a dropped link line is caught only at ready and merge. Already a queue row ("Hooks: a REST
   body edit ..."), left open by this pull request, as its body says.

## Notes

- One refusal met during the review, reported and not worked around: `git -C <scratch worktree of this repo>
  checkout ...` was refused with `hookError: The rule hooks of <that folder> were not run for this call`. I used
  this repository's own checkout instead. This is `main`'s behaviour, not this pull request's.
- The verdict the hooks read is the first line of a comment by a trusted login; this file alone does not count.
