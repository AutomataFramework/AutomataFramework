# Every repo fully on kit v18

Lane 3 (`CLAUDE.md`, the skills, `REVIEW.md`, `.claude/` in all four repos; scheduled task prompts). Spec written by
the thread "Bring every repo fully to kit v18" (Opus 5.5, medium) from `main` at Framework 45437ff, Examples e4acc98,
Editors d65912d, Site 70e07be, against claude-md-kit tag `v18` (558b682, Base 18, Apps 12). The plan is added by a
fresh plan thread on Fable 5.2, medium; the plan audit is a fresh Opus 5.5 medium thread; the builder is a fresh
Opus 5.5 medium thread; the one review per pull request is a fresh Fable 5.2 medium thread.

The owner's word: "YES" (2026-12-08 15:15 UTC, project chat) to the coordinator's four fixes: (1) replace the rule
files in all four repos with the full v18 text plus the owner rules, checked line by line against the kit; (2) switch
every hook from watching to blocking; (3) a pulse check that the pulse and the recap actually ran; (4) the step 4
slice-end rows in the queue. At 15:17 UTC the owner dropped (4): "Skip the slice end, we start the right way on step
5". That yes covers these rules changes. It removes no check:
each pull request still needs this plan's audit, its one review and green CI.

Evidence: the kit rule audit https://claude.ai/artifact/TuzkdR28NU9aEiwuo7Gi2z (2026-12-08 14:45 to 15:20 UTC).

## What is wrong, measured

`diff` of each kit-owned file against `kit/apps/` at `v18`, on `main` (2026-12-08 15:17 UTC). `<` is the kit, `>` the
repo. Blank fills (`[PROJECT]`, `[COMMIT AUTHOR]`, owner logins, paths) are not gaps and are not listed.

| File | Framework | Examples | Editors | Site |
| --- | --- | --- | --- | --- |
| `CLAUDE.md` | G1 G2 G3 (O1) | G1 G2 G3 (O1) | G1 G2 G3 (O1) | G1 G2 G3 (O1) |
| `release` skill | G4 G5 G6 | G5 G6 (+ G4 check) | G5 G6 (+ G4 check) | G5 G6 (+ G4 check) |
| `review` skill | (O2) | G7 | G7 | G7 |
| `staged-path` skill | G8 | G8 | G8 | G8 |
| `visual-check` skill | G9 (O3) | G9 | G9 | G9 |
| `verify` skill | G10 | filled | G10 | G10 |
| `.claude/hooks/rules.mjs` | G11 (P1) | G11, P1 missing | G11, P1 missing | G11, P1 missing |
| `.claude/hooks/rules.test.ts` | G12 | G12 | G12 | G12 |
| `.claude/hooks/rules.json` | G13, P1 | G13 | G13 | G13 |
| `docs/superpowers/owner-rules.md` | full | G14 | G14 | G14 |

Gaps (kit text the repo lacks):

- **G1** loop step 5: "Every pull request carries a playable preview link, never deferred (`release`)." (v13)
- **G2** loop step 6: "A whole vertical slice is one substantial pull request, not a chain of small ones." (v12)
- **G3** CLI first: "Each GitHub call is one command, `gh api <endpoint>` first." (v12)
- **G4** release, The hooks: "and it refuses a merge whose changed pictures have no recorded approval" (dropped in
  568c961, Framework; the plan checks the other three).
- **G5** release: auto-merge "or `gh api …/pulls/<number>/ccr/auto_merge` where GraphQL is refused".
- **G6** release: "Each pull request gets its own preview link, atop its text and as a deployment (Default stack);
  private stays private." (repo has the older wording)
- **G7** review, walk: "It looks twice (`visual-check`)." (Framework folds the owner's Looks apart line in instead, O2)
- **G8** staged-path, Slices: "All builder work ships as one pull request."
- **G9** visual-check: "Play is also shot twice, 3 s apart: what should move must move."
- **G10** `verify` is the blank template (7 `<...>` blanks). Fill it for Framework (the shell test game) and Site;
  Editors says, in words, that there is no screen yet and how a session will know when there is.
- **G11** `rules.mjs --check` does not look at `.claude/settings.json` and repeats a blank once per hit (kit v18 reads
  settings and dedupes).
- **G12** `rules.test.ts` lacks the kit's `--check` settings test.
- **G13** every hook check left on `observe`: `checked`, `liveState`, `flakyCap`, `pictures`, `testsPass` in all four;
  `bypassFlags` in Framework; `planAudit`, `previewLink` in Framework.
- **G14** `owner-rules.md` in Examples, Editors and Site lacks lines Framework has (12-03 KIT-a/KIT-p and branch sweep;
  12-08 no Sonnet, mockup first, reset icon, no needless captions, colour palettes; and older ones). The plan lists them.

Project rules that stay where the kit differs (owner rules win; each is named in its pull request):

- **O1** Work sessions: "all on the current slice" (owner 2026-12-02 02:47 UTC, one thing at a time) over the kit's
  "several slices at once across the repos" (from the owner's 12-01 23:38 UTC line it replaced).
- **O2** Framework and Examples `review`: the walk line carries "Play is looked at twice, a few seconds apart, every
  number read at both (`visual-check`, Looks apart)" (owner 2026-12-02 02:25 UTC); G7 is met by it there.
- **O3** `visual-check` "Looks apart" section in Framework and Examples (same owner rule).
- `build` full-words and dimension-names lines; `REVIEW.md` project rules lines and the template-readers line;
  the gauntlet bar "not set yet" (the bar is a separate owner card, the coordinator's).

Project hook checks the kit lacks: **P1** `planAudit` (KIT-a) and `previewLink` (KIT-p), owner yes 2026-12-03 01:08
UTC for every pull request. Framework has them; Examples, Editors and Site do not.

Outside the repos: the pulse and recap scheduled tasks never check that they ran. 179 pulse runs failed from
2026-12-03 05:13 UTC and were bulk-resolved 12-06 22:06 UTC with no report; the recap's last run was
2026-12-06 00:52 UTC (`list_triggers`, read 2026-12-08 15:16 UTC). Both pulse prompts still say "kit v8".

## Outcome

Every kit-owned file in the four repos is the kit v18 apps text, with only blank fills and the named project lines
differing, and a test in each repo fails when that stops being true. Every hook check blocks. The pulse reports a
pulse or recap that did not run. Step 4 gets no slice end (owner 15:17 UTC); slices close the kit's way from step 5.

## Not in scope

- Framework `ci.yml` and the `this-repo` skill's Sized runs lines: the thread "Plan sized CI runs" owns them. This work
  does not touch any `.github/workflows/` file or any `this-repo` skill.
- Picture comparison in CI (goldens, `toHaveScreenshot`) and the Gauntlet bar: separate items for the coordinator.
- Any `queue.md` change: no slice-end rows for step 4 (owner 15:17 UTC).
- Fixing the kit upstream (O1 conflict, `claude-md-kit`): a note to the coordinator, not built here.
- The conflict between CLAUDE.md's Graphify line ("CI does not use it to pick tests") and the sized-runs spec: both
  are kit text here; it is raised to the coordinator, not changed.

## Units

One pull request per repo (four implementation pull requests, each lane 3, each with one review), plus the
scheduled task change. The plan adds the steps, files and checks for each.

| Unit | Repo | Owns | Waits on |
| --- | --- | --- | --- |
| K-F | Framework | `CLAUDE.md`, `REVIEW.md`, `.claude/skills/{build,gauntlet,owner-updates,release,review,staged-path,verify,visual-check}`, `.claude/hooks/*`, `.claude/settings.json`, the kit-match test | this spec's plan audit |
| K-E | Examples | same files, plus `owner-rules.md` (G14) | K-F merged (reuses its test and hook code) |
| K-D | Editors | same as K-E | K-F merged |
| K-S | Site | same as K-E | K-F merged |
| K-P | scheduled tasks | the pulse and the recap prompts (`update_trigger`) | nothing |

K-E, K-D and K-S run side by side once K-F merges.

## Acceptance criteria

1. **Kit match test.** Each repo has a test, run by its normal `test` command in CI, that compares every kit-owned
   file with the kit v18 apps text and fails on any line that is neither a known blank fill nor listed in one
   checked-in list of project differences (each entry: file, the line, the owner rule or reason). Shown to fail by
   itself: removing G1's sentence from `CLAUDE.md` makes it fail, naming the file and the line. The kit text the test
   reads is pinned to `v18` in the repo (no network in the test).
2. G1 to G12 are gone in all four repos: the test in 1 passes, and `node .claude/hooks/rules.mjs --check` prints
   "No blank left." in each.
3. Every check in every `rules.json` is `enforce`, except any check the plan shows would block all work in a repo
   today (for example `previewLink` in Editors, which has no preview job); each such check is named in its pull
   request with the reason, and goes to the owner as one card. `bun test .claude/hooks` passes in all four.
4. Examples, Editors and Site have P1 (`planAudit`, `previewLink`) with the tests Framework has for them.
5. Each repo's `owner-rules.md` holds every owner line Framework's holds that applies to that repo (G14), plus the
   lines for this work (owner 2026-12-08 15:15 UTC yes; no Sonnet; mockup first; no needless captions; recolour only
   what matters; reset icon).
6. The rules-length test passes in all four (limits in Settings are not raised).
7. Each pull request's body lists every line where its files still differ from the kit, with the reason, and every
   gap it closed (G-numbers).
8. Framework `verify` and Site `verify` are filled: a fresh session following them starts the app and screenshots its
   main screen (the builder does it and attaches the shot). Editors `verify` has no `<...>` blank.
9. K-P: the pulse and the recap prompts (read back with `get_trigger`) check each other on every run (one pulse an
    hour since the owner's choice of 15:33 UTC, O4 in the plan): the pulse reports a recap with no SUCCEEDED run in
    the last 25 hours, the recap reports a pulse whose last run is not SUCCEEDED or older than 70 minutes, each to
    the coordinator with its evidence; a list it cannot read is reported as "could not read", never as fine. The
    "kit v8" words are gone.

## Edge cases

- **The person leaves mid-request:** a hook that blocks mid-turn leaves the session able to stop: the Stop hook still
  lets go on `stop_hook_active` (kit text, unchanged); `rules.test.ts` covers it.
- **Slow or failed network:** the kit-match test reads only files in the repo (criterion 1), so it never fails or
  hangs for the network. A hook that cannot read GitHub refuses with words that say so (`hookError` enforce,
  `previewLinkEdit` "could not read"); tests cover both.
- **The smallest phone, Safari's engine:** no screen changes in K-F, K-E, K-D or K-S; the screens they reach are none.
  The `verify` fill is checked on the computer profile only, which the builder says.
- **A check switched to enforce blocks good work** (the risk the kit's one-day watch guards against): the plan reads
  each check's observe output over the last week where it can, and criterion 3 keeps any check that would block all
  work out, as an owner card.

## Open decisions

- Any check criterion 3 keeps out of enforce (expected: `previewLink` in Editors) is one owner card.
- The plan found two (cards in "Decisions for the owner" in the plan): **D1** `previewLink` stays off in Editors
  until it has a screen; **D2** `bypassFlags` blocks only once four plain pull request steps are let through. Both
  were answered 2026-12-08 15:35 UTC as recommended, so no unit waits on the owner.

## Plan

Written by the thread "Plan the kit v18 alignment" (Fable 5.2, medium), 2026-12-08 15:29 UTC, from Framework 45437ff,
Examples e4acc98, Editors d65912d, Site 70e07be and the kit at `v18` (558b682). Every number below was measured in
that session; none is typed from the spec.

**Goal:** every kit-owned file equals the kit v18 text but for blank fills and a checked-in list of project lines, a
test holds it there, and every hook check blocks.

**How:** pin the kit's text in each repo, write the comparing test first so its red list is the to-do list, close
the gaps until it is green, then switch the checks. Framework first; the other three copy its test, pinned kit and
hook files and do only what is their own.

**Tools:** Bun 1.4.4 for the hook tests (`bun test ./.claude/hooks/`, the `rules` CI job, which runs on every run,
docs-only ones too: `ci.yml` 296-310 in Framework). Node 24. No new dependency.

### What the plan measured, beyond the spec

- **G15 (new).** `.claude/hooks/permissions.test.ts` in all four repos is the project's pre-kit file (literal owner
  names, `bun:test`, `import.meta.dir`), not the kit's (owners read from `settings.json`, `vitest` import,
  `import.meta.dirname`, one more case). The kit's file passes as it is against each repo's `settings.json`: 7 pass,
  0 fail, 122 expects, in all four (run in a scratch copy). So it is swapped for the kit's text, no project line.
- **G4** is Framework only: the hooks line of `release` in Examples, Editors and Site equals the kit's.
- **G7** is Editors and Site only: Examples `review` already carries O2, as Framework does. **G9** is all four.
- **Rows.** The kit itself sits exactly on four limits (CLAUDE.md 160 of 160, `release` 200 of 200, `review` 80 of
  80, `staged-path` 90 of 90). Closing G1 to G9 was simulated in each repo: every file stays within its limit
  except Framework `release`, where the kit's hooks line plus today's three P1 additions is 202 rows (201 with the
  short Stop sentence). The one form that fits 200 is in F2 step 3.
- **Would a check block good work today?** The observe log cannot be read (`.git/rules-observe.jsonl` is emptied at
  every PostToolUse and lives in one container), so each check was measured from its source instead:

| Check | What it would refuse | Measured on `main`, 2026-12-08 | Verdict |
| --- | --- | --- | --- |
| `checked` | a commit with no `Checked:` line, or no `-m`/`-F` | non-merge commits since 12-01 without the line: Framework 1 of 256 (none since 12-06), Examples 0 of 119, Editors 0 of 49, Site 0 of 65 | enforce |
| `liveState` | a live file missing one of its four lines; ready or merge with the live file still at the head | live files on `main`: 0 in all four | enforce |
| `flakyCap` | a feature commit while open flakes pass 5 | open flakes: Framework 0, Examples 1, Editors 0, Site 0 | enforce |
| `pictures` | a merge that changes `tests/golden/**` with no line under "Approved screens" | files under `tests/golden/`: 0 in all four | enforce |
| `testsPass` | ending a turn while the last `check.mjs` run failed | the Stop hook lets go on `stop_hook_active`, so a session can always stop on the second try | enforce |
| `planAudit` | ready or merge of a spec or plan with no trusted PASS on its head | Framework #131 to #149: 4 change a spec or plan; #138 and #146 had the PASS; #133 (12-03) had none, a true refusal; #149 has none yet, as it should | enforce |
| `previewLink` | ready or merge with no link line | link line present: Framework 19 of 19 (#131 to #149), Examples 12 of 12 (#58 to #69), Site 12 of 12 (#154 to #165), Editors 0 of 8 (no preview job) | enforce in three; Editors D1 |
| `bypassFlags` | `--no-verify`, `--admin`, and any `gh api` write to `pulls/`, `merges` or `git/refs` the hook has no route for | see D2 | enforce after D2 |

- **O4 (new; the owner chose "One pulse an hour" at 2026-12-08 15:33 UTC on the card "Cut pulse cost while pulses
  wrongly run on Opus?", thread "Find what is draining usage").** Pulse B
  (:43) is off and pulse A (:13) stays. The Settings line of `CLAUDE.md` becomes "Pulse: every hour, run by a Haiku
  5.5 checker. A pulse that finds nothing wrong says nothing." in all four repos, a project line over the kit's
  "every 30 minutes" (shorter, so the file stays at 160 rows). No other rule file names the interval. "Silent for
  two pulses" in No stalls is kit text and stays: it now means two hours. The builder writes the owner's line in
  `owner-rules.md` from the coordinator's prompt, with its time. Criterion 9 is read with it: one pulse, which
  checks the recap, and the recap, which checks the pulse (K-P).
- **KIT-fix** (queue row, "planAudit falsely refuses when only audit or live-state files changed after the head its
  PASS names, seen on #133") could not be reproduced from GitHub: #133's only comment is the preview job's; no
  verdict comment was ever posted, so the refusal was true. `covers()` already lets notes-only commits through for
  `prFlow` and `planAudit` alike (they share `newestVerdict`). F3 pins that with a test; if the test is red, the row
  is real and is fixed there.
- **Queue row "REST body edit meets only `bypassFlags`"** is half done: `rules.mjs` 639-663 (owner card 12-04) runs
  `bodyChecks` on a REST `PATCH`, but not `previewLinkEdit`. With `previewLink` on enforce a dropped line is still
  caught at ready and at merge. Not fixed here; reported to the coordinator, who keeps the row.
- **Graphify** (Framework, index at b837c1f): `rules.mjs` has no caller in code. Its readers are by path:
  `rules.test.ts`, the four hook entries in `.claude/settings.json`, `launch.mjs`, and the `rules` CI job.

### Decisions for the owner (the coordinator sends each as one card, in plain words)

- **D1, answered 2026-12-08 15:35 UTC: "Off until its first screen"** (the owner, card in the thread "Plan the kit
  v18 alignment"). Editors only: `previewLink` stays `off` there, `no-screen.test.ts` is built, and the K-D builder
  writes this line in Editors' `owner-rules.md`. As asked: Editors has nothing to play yet, so nothing can write a
  play link on its pull requests. Recommended: its play-link check stays off until Editors gets its first screen,
  and a test turns red the day an `apps/` folder appears while the check is still off. Other option: build a
  placeholder preview page now.
- **D2, answered 2026-12-08 15:35 UTC: "Let the four through, then block"** (the owner, card in the thread "Plan
  the kit v18 alignment"). F3 step 3 is built, `bypassFlags` goes to `enforce` in all four, and the builders write
  this line in `owner-rules.md`. As asked: the check against going around the rules also refuses four harmless steps that cloud sessions
  can only do the long way: sending a pull request back to draft, marking a review note done, asking for the
  owner's review, and answering a review note. Recommended: let those four through, then block. Other options: keep
  this one check watching (every other check blocks); or block all, and the owner does those four by hand. Closing
  or retargeting a pull request stays refused in every option (owner card 2026-12-04 15:39 UTC: title and body only).

### Units

| Unit | Waits on | Owns | Output | Its check |
| --- | --- | --- | --- | --- |
| K-F | this spec merged (plan audit PASS) | Framework: `CLAUDE.md`, `.claude/skills/{release,staged-path,visual-check,verify}`, `.claude/hooks/{rules.mjs,rules.test.ts,rules.json,permissions.test.ts,kit-match.mjs,kit-match.test.ts}`, `.claude/kit/**`, `docs/superpowers/{owner-rules,history}.md` | one lane 3 pull request | `bun test ./.claude/hooks/`, `node .claude/hooks/rules.mjs --check`, `pnpm lint`, `pnpm typecheck` |
| K-E | K-F merged | Examples: the same paths, plus `.claude/skills/review` is untouched (O2) | one lane 3 pull request | the same two hook commands, `pnpm lint`, `bun check` |
| K-D | K-F merged | Editors: the same paths, plus `.claude/skills/review`, `.claude/hooks/no-screen.test.ts` | one lane 3 pull request | the same two hook commands, `pnpm lint`, `bun check` |
| K-S | K-F merged | Site: the same paths, plus `.claude/skills/review` | one lane 3 pull request | the same two hook commands, `pnpm lint`, `pnpm typecheck` |
| K-P | nothing | the pulse prompt, the recap prompt, the stale one-shot tasks | prompts read back with `get_trigger` | criterion 9 as read under O4, and tonight's recap seen in the project chat |

No unit touches `.github/workflows/`, any `this-repo` skill, `queue.md` or `progress.md`. K-E, K-D and K-S run side
by side (three writers, the limit). Framework has 3 pull requests open now (#147, #148, #149): K-F opens after #149
merges. Estimates: K-F 3 hours, K-E, K-D and K-S 90 minutes each, K-P 20 minutes; twice that is the overrun.

### The kit-match test (criterion 1), built in K-F and copied by the others

- **Pinned kit:** `.claude/kit/<path>.kit` holds each kit-owned file of `apps/` at `v18`, byte for byte, with `.kit`
  added to its name so no test runner, linter, formatter or skill loader picks it up (`.claude/kit/CLAUDE.md.kit`,
  `.claude/kit/.claude/hooks/rules.test.ts.kit`, and so on). `.claude/kit/source.json` is
  `{ "repo": "mcthaydt/claude-md-kit", "tag": "v18", "commit": "558b6826e62b1893c9358493c04b3118226fa722",
  "folder": "apps" }`. The files: `CLAUDE.md`, `REVIEW.md`, `.claude/after-compaction.md`,
  `.claude/kit-version.json`, `.claude/settings.json`, `.claude/hooks/{check.mjs,launch.mjs,permissions.test.ts,
  rules.json,rules.mjs,rules.test.ts}` and the eight kit skills. Not `paste/`, not `docs/` (the repo's own content).
- **Project lines:** `.claude/kit/differences.json`, a list of `{ "file", "reason", "adds": [lines the repo has and
  the kit lacks], "drops": [kit lines the repo lacks] }`, plus `"watching": [{ "check", "mode", "reason" }]` for any
  hook check not on enforce. `reason` names the owner rule (with its date) or the project check (P1, P2). The
  `rules.json` entry has no `adds` or `drops`; it has `"fills": [key paths]` and `"extraKeys": [key names]` (case 3).
- **`.claude/hooks/kit-match.mjs`** exports `problems(file, kitText, repoText, { blanks, adds, drops }): string[]`.
  It diffs by line (longest common subsequence; the files are under 1000 lines). In each run of differing lines it
  first removes the lines found in `adds` and `drops`. What is left must be a blank fill: every left-over kit line
  holds a blank, and the left-over kit lines, joined, with each blank turned into "any text", match the left-over
  repo lines, joined. Anything else is a problem, written `<file>:<repo line number>: <the line>`. Blanks by file:
  `square` (`[PROJECT]`-style, capitals) for `CLAUDE.md`, `REVIEW.md`, `settings.json`, `release`, `gauntlet`;
  `angle` (`<the product in one line>`-style) for `verify`; `none` for every code file and the other skills. For
  `verify` it also reports any kit blank still in the repo's file ("blank left"), since `--check` does not read it.
- **`.claude/hooks/kit-match.test.ts`** (imports from `vitest`, like `rules.test.ts`, so one file runs under Bun in
  all four). Cases, written before any gap is closed:
  1. each kit-owned file but `rules.json`: `problems(...)` is `[]`. `rules.json` is never line-diffed: `pnpm lint`
     (`bun fmt --check .`) spreads each check over three lines where the kit has one, so it is judged by case 3 only;
  2. every `adds` and `drops` line of `differences.json` was used by case 1 (a stale entry fails);
  3. `rules.json`, both files parsed as JSON: every key of the kit's file is there, at every depth; every kit value
     other than a `mode` is equal, except the fills named in `differences.json` under `"fills"` for this file
     (`prFlow.reviewers`, the kit's `[OWNER GITHUB LOGIN]` blank, and `flakyCap.featurePaths`), which must hold no
     square blank; every key the kit lacks is named there under `"extraKeys"` with its reason (`planAudit`,
     `previewLink`: P1) and any other is a problem; and every `mode` is `enforce` except the checks named in
     `watching`, whose `mode` must equal the one written there. A `fills` or `extraKeys` entry that matches nothing
     fails, as in case 2;
  4. `kit-version.json` equals the pinned one, and `source.json` names `v18`;
  5. the test fails by itself: with the G1 sentence cut from a copy of `CLAUDE.md`, `problems` returns one line
     that names `CLAUDE.md`, its line number and the line; a fill that also changes kit words on its line is a
     problem; an unlisted added line in a code file is a problem.
- A later kit update replaces `.claude/kit/` in the same pull request that updates the files, so the test is the
  line-by-line diff the owner asked for, kept.

### K-F, Framework (lane 3; builder Opus 5.5 medium; one reviewer Fable 5.2 medium)

Reads first: this spec, `owner-rules.md`, `REVIEW.md`, the `build`, `release` and `review` skills, and
`.claude/hooks/rules.mjs` 332-417 and 639-668. Branch from `main`; a live-state file from the first commit; the pull
request opens as a draft with its whole body (`## Lane` 3, `## Acceptance criteria`, `## Reaches`, the differences
list of criterion 7), never a placeholder. Every commit carries its `Checked:` line.

- [ ] **F1. The test, red.** Add `.claude/kit/**` (copied from a clone of the kit at `v18`; check the commit is
  558b682), `kit-match.mjs`, `kit-match.test.ts` and a `differences.json` holding only the project lines that stay:
  O1 (the Work sessions line of `CLAUDE.md`), O2 (two `review` lines), O3 (the "Looks apart" section of
  `visual-check`), the names line of `build`, the template-readers lesson of `REVIEW.md`, the P1 lines of
  `rules.mjs` and `rules.test.ts`, and the `rules.json` entry (`fills`: `prFlow.reviewers`,
  `flakyCap.featurePaths`; `extraKeys`: `planAudit`, `previewLink`). O4's entry is not written yet: its line still
  equals the kit's, so the entry would be stale; it comes in F2 step 1 with the line. Run
  `bun test ./.claude/hooks/kit-match.test.ts`. Expected: cases 2, 4 and 5 pass; case 1 fails naming exactly G1,
  G2, G3 (`CLAUDE.md`), G4, G5, G6 (`release`), G8, G9, G10 (7 blanks left), G11, G12, G15, and never `rules.json`;
  case 3 fails naming only the 8 checks on `observe`. A problem outside that list is a new gap: stop and report
  it. Commit.
- [ ] **F2. The text.** Take each missing sentence from `.claude/kit/`, never retyped:
  1. `CLAUDE.md`: G1 (step 5), G2 (step 6), G3 (CLI first), and O4: "every 30 minutes" becomes "every hour" on
     the Pulse line, and O4's entry goes into `differences.json` in the same commit (the kit's Pulse line under
     `drops`, the new one under `adds`). 160 rows after (simulated).
  2. `release`: G5 and G6 as the kit has them.
  3. `release`, the hooks line (G4): the kit's line, with `the last line` followed by `, the preview link line`,
     and `before a lane 2 or 3 merge,` followed by ` a plan audit's PASS before a spec or plan merges,`, and the
     Stop sentence kept as it is on `main` today ("The Stop hook lets go on the platform's loop guard
     (`stop_hook_active`), not a way past a blocking hook."). The sentence "A failed preview is fixed and reported;
     its link line is never written by hand." goes: the hook's own refusal says it. 1187 characters, 10 rows, 200
     in all. Its `differences.json` entry: reason "P1, owner 2026-12-03 01:08 UTC; the short Stop sentence keeps
     the file at 200 rows".
  4. `staged-path` G8, `visual-check` G9 (80 rows after, with O3 kept). `review` is not touched.
  5. `permissions.test.ts`: the kit's file (G15). `rules.mjs`: the kit's two `--check` lines (G11).
     `rules.test.ts`: the kit's six lines of the `--check` settings case (G12).
  Run the hook tests: case 1 now fails only on `verify`. Run `node .claude/hooks/rules.mjs --check`: "No blank
  left." Commit.
- [ ] **F3. The hooks.** Tests first, in `rules.test.ts`, each added to `differences.json`:
  1. planAudit pin (KIT-fix): a spec pull request with a trusted `<head> PASS`, then one commit that adds only
     `docs/superpowers/audits/x.md` and one that deletes only `docs/superpowers/live/feature.md`: `gh pr ready 5` and
     `gh pr merge 5 --merge` are not refused; a third commit touching `src/a.ts` is refused. Green at once means the
     row closes as "not reproduced, #133 had no verdict comment"; red means fix `covers()` here.
  2. previewLink marker case: where `scripts/preview.ts` exists the marker equals its `bodyMarker` (as today);
     where it does not, `rules.json` has `previewLink` named in `watching` (so the same file serves Editors).
  3. **D2's answer, "let the four through"** (P2): with `bypassFlags` on enforce, a `POST` (or `PUT`) to
     `repos/<this repo>/pulls/<n>/ccr/convert_to_draft`, `.../pulls/<n>/ccr/comments/<id>/resolve`,
     `.../pulls/<n>/requested_reviewers` and `.../pulls/<n>/comments/<id>/replies` is not refused; `DELETE` on any of
     them, `.../pulls/<n>/reviews`, `.../pulls/<n>/update-branch`, `.../merges` and `.../git/refs/heads/x` still
     are, and so is `PATCH .../pulls/<n> -f state=closed`. Then in `rules.mjs`, beside `GATED_REST`:
     `const PLAIN_PR_WRITES = /^repos\/[^/]+\/[^/]+\/pulls\/\d+\/(ccr\/convert_to_draft|ccr\/comments\/\d+\/resolve|requested_reviewers|comments\/\d+\/replies)$/`,
     read at line 666 before the `bypassFlags` refusal, for `POST` and `PUT` only. A call with fields and no `-X`
     is a `POST` to GitHub but leaves `method` null in `rules.mjs` 567-588: on these four routes it counts as
     `POST` (test: `gh api repos/<this repo>/pulls/5/requested_reviewers -f "reviewers[]=mcthaydt"` is not
     refused); a method the hook cannot read (a variable) stays refused, with its own test.
  4. `rules.json`: every `mode` to `enforce` (`bypassFlags` per D2). Case 3 of the kit-match test goes green.
  From this commit on the builder works under the blocking hooks: a refusal that looks wrong is reported, with the
  command, never worked around. Run all of `bun test ./.claude/hooks/`. Commit.
- [ ] **F4. `verify` (G10).** Fill the seven blanks for the shell test game: how it is built and served is in
  `packages/shell/tests/lib/test-game.ts` and `scripts/publish-preview.ts`. Follow the filled skill from a clean
  clone: time the start with `date` before and after, write the time and the commit in, open the main screen with
  the container's Chromium at 1280 by 720 and save the shot in the scratchpad (attached to the report, computer
  profile only, said so). Examples' `verify` is the model for length and tone. Kit-match case 1 goes green. Commit.
- [ ] **F5. Notes, for the coordinator (said in the commit).** `owner-rules.md`: the lines of 2026-12-08 15:15 UTC
  ("YES": full v18 text in all four, every hook blocks, the pulse checks the pulse and the recap ran), 15:16 UTC
  (no newer work until the kit issue is fixed) and 15:17 UTC (no slice end for step 4; slices the kit's way from
  step 5), and the 15:35 UTC answers to D1 (Editors only) and D2. The 14:44 and 15:14 UTC lines belong to the sized CI build
  (#150), which also appends to this file: whichever merges second merges `main` first and keeps both sets of lines.
  `history.md`, Setup: one line correcting "from the v15 content it carried" (the files were v8 text; checked
  line by line against v18 on this date, commit from `git rev-parse --short HEAD`).
- [ ] **F6. Finish.** Lint, typecheck, the hook tests; delete the live-state file in the last commit; the body's
  last line; mark ready only after the preview job has written its link line; wait for every CI job; the one
  review; fixes rechecked by the same reviewer; auto-merge with a merge commit. Report to the coordinator: the
  merge, and that queue rows KIT-fix and KIT-switch are closed by it (with F3's evidence) and KIT-ex and KIT-site
  are now K-E and K-S.

### K-E, K-D, K-S (lane 3 each; builders Opus 5.5 medium; one reviewer each, Fable 5.2 medium)

Each reads this spec, its repo's `owner-rules.md` and `REVIEW.md`, and Framework `main` at K-F's merge commit (named
in its prompt). Same order as K-F: the test red first, then green.

- [ ] **X1. Copy from Framework, byte for byte:** `.claude/kit/**` except `differences.json`,
  `.claude/hooks/{kit-match.mjs,kit-match.test.ts,rules.mjs,rules.test.ts,permissions.test.ts}`. Write this repo's
  `differences.json`: Framework's entries for `rules.mjs`, `rules.test.ts` and the `release` hooks line (P1, P2),
  O1, the `rules.json` entry with only `fills` (its `extraKeys` come in X2 with the two checks), and only the
  project lines this repo has (Examples: O2, O3, its `build` names line; Editors and Site: none more). Not O4 yet:
  its entry comes in X2 with the line. Run the kit-match test: it names this repo's gaps and no stale entry. A
  problem outside the spec's table is reported first.
- [ ] **X2. The text:** G1, G2, G3, O4 (with its `differences.json` entry), G5, G6, G8, G9 as in F2; the `release` hooks line in Framework's form (the
  repo gains P1); G7 in Editors and Site (`review`, 80 rows after). `rules.json`: add `planAudit` (the same two
  paths) and `previewLink` (the marker of this repo's `scripts/preview.ts`: `<!-- automata-preview-link -->` in
  Examples and Site); every `mode` to `enforce`. The three repos take these two checks straight to enforce on the
  owner's word of 15:15 UTC, with the table above as the evidence the one-day watch would have given.
  `previewLink` was measured in each repo; `planAudit` was measured on Framework's pull requests only, and is
  taken on that: its one refusal is a spec or plan with no PASS on its head, which is the rule.
- [ ] **X3. Own work.**
  - **K-E:** nothing more in the skills (`verify` is filled). 1 open flake stays under the cap.
  - **K-S:** fill `verify` (G10) for the site: the start is `playwright.config.ts` 37-50 (local D1 migrations, the
    mailer stand-in on 8791, `wrangler pages dev dist` on 8788) after `pnpm build`; never the live site. Timed,
    shot and attached as in F4.
  - **K-D:** `verify` in words, every blank filled: there is nothing to start yet; a session knows there is a
    screen when an `apps/` folder is on `main`, and the pull request that adds it fills this skill. `previewLink`:
    `{ "mode": "off", "marker": "" }`, named in `watching` with D1's answer. The pull request body says G1's
    preview sentence and G6 are kit text Editors does not meet yet, waiting on its first screen (D1). Add
    `.claude/hooks/no-screen.test.ts`: while no `apps/` folder exists it passes; once one exists it fails unless
    `previewLink` is `enforce` with a marker and `verify` no longer says there is nothing to start. Show it fail
    by itself with a temporary `apps/` folder in a scratch copy.
- [ ] **X4. `owner-rules.md` (G14),** written for the coordinator and said in the commit. A line counts as there
  when its meaning is there, whatever its stamp. From Framework's file (line numbers at 45437ff):
  - all three repos: 31 (allow rules), 38 (one pull request per slice), 43 (one thing at a time; 37 is replaced by
    it and is not copied), 46 (patterns beyond game patterns), 55 (keep moving), 56 (no idle pulse threads), 73
    (models per role), 79 (KIT-a, KIT-p), 82 (delete merged branches), 85 (reset icon), 86 (mockup first), 87 (no
    needless captions), 88 (recolour only what matters), and the three lines of F5;
  - Editors and Site also: 41 (looks apart), 53 (full words), 58 (name the dimension);
  - Examples also: 40 (three text sizes), 42, 44, 45 (an example per feature, the order, examples on the site), 57
    (example top bar); Editors also: 60 (config and content folders); Site also: 45, 59
    (waitlist under the examples).
  - Not copied (Framework's own product lines): 36, 39, 47, 48, 51, 54, 62 to 72, 74 to 78, 80, 81, 83.
- [ ] **X5. Finish** as F6. Examples and Site: the link line before ready. Editors has no preview job and no
  auto-merge (owner 2026-12-01 15:45 UTC): its merge follows its own `release` steps.

### K-P, the scheduled tasks (the coordinator; read 2026-12-08 15:28 UTC with `list_triggers`)

What was found. The recap ("Automata 7 PM recap", `trig_01TEoATxdgunZ38SUwbC31ds`) is enabled, its model field is
`claude-opus-5-5`, its schedule is 18:52 America/Chicago and its next run is 2026-12-09 00:52 UTC; its last run is
2026-12-06 00:52 UTC, SUCCEEDED, so the runs of 12-07 and 12-08 00:52 UTC never fired. Nothing in its own settings
explains that. The likely cause is the account's usage limit: over 24 system-made one-shot tasks named
`limit_wake 2026-12-08T11:0x` were created every 30 minutes on 12-06 (at :13 and :43, the pulses' minutes), each
saying its turn "was cut off by an API error" and set to wake at 11:00 UTC on 12-08, and both pulses have run since
(14:43 and 15:13 UTC, SUCCEEDED). `list_triggers` keeps only the last run, so the cause cannot be proved from here;
it is reported as likely, not as found. Also: "SUCCEEDED" on a task means it fired, not that its message arrived.

- [ ] **P1. The pulse prompt** (pulse A, `trig_0117tiU6RJ3go8FH5P731xJx`; pulse B, `trig_01CTLs3Mqw3L2uHrDKRZvrmw`,
  is off by the owner's choice, O4, and stays off or is deleted), with `update_trigger`, the model field left on
  `claude-haiku-5-5`. Changes to the stored text: the first lines say "the hourly pulse" and quote the new Settings
  line, with "kit v8, " and the sentence about two hourly tasks gone; and after check 4:

  ```
  5. The scheduled tasks. Get the time with `date -u`. Call `list_triggers` with `recurring: true` and read
  "Automata 7 PM recap" and your own task, "Automata pulse A (:13)". Something is wrong when: the recap's last run
  is not SUCCEEDED, or fired more than 25 hours ago; either task is not enabled, or its model field is blank. Your
  own last run is this run and proves nothing, so do not judge it: the recap checks you. Then call `list_triggers`
  with `recurring: false, enabled: true`: more than 5 one-shot tasks whose `run_once_at` is over 24 hours old is
  wrong; give the count, but only once a day, on your first run after 12:00 UTC, and stay silent about it on
  every other run. If you have no `list_triggers` tool, or a call fails, report "could not read the scheduled
  tasks", never that they are fine.
  ```

  **The recap prompt** (`trig_01TEoATxdgunZ38SUwbC31ds`, model field left on `claude-opus-5-5`) gains one source:
  "The pulse: `list_triggers` with `recurring: true`; if the last run of "Automata pulse A (:13)" is not SUCCEEDED
  or fired more than 70 minutes ago, or the list cannot be read, say so in the recap." Read both back with
  `get_trigger` and compare with the text here. A task cannot judge its own run from inside it, so with one pulse
  the two tasks check each other: a dead recap is reported within the hour, a dead pulse by the evening.
- [ ] **P2. The stale one-shots.** The thread "Find what is draining usage" counted over 150 of them, found that
  sessions cannot delete them, and asked the owner at 15:28 UTC to delete every task named "limit_wake 2026-12-08…"
  (its report: `/mnt/project-files/usage-drain/bug-report.md`). It also confirms the cause above: the weekly limit
  ran from 12-03 to 11:00 UTC on 12-08. So this step is only the check: `list_triggers` with `recurring: false,
  enabled: true` shows none of them; until then the pulse's check 5 reports their count once a day. That thread
  also found the pulses run on Opus though their model field says Haiku; that bug is its report's, not this plan's.
- [ ] **P3. Tonight.** At the first wake after 2026-12-09 00:52 UTC the coordinator looks for the recap in the
  project chat. There: K-P is done. Not there: the owner is told, with the task's `last_run`.

### Carried lessons (from `REVIEW.md`, `history.md` and project memory)

- A reviewer's PASS waits for every CI job at the judged commit and lists each (`REVIEW.md`, Edge cases and CI).
- The verdict the hooks read is the first line of a comment by a trusted login, `<sha> PASS`; the audit file alone
  does not count (#133).
- A pull request is opened with its whole body; a body edited from a file drops the preview job's link line until
  the job runs again, so mark ready only after the line is back.
- One command per Bash call; `gh api` with `-f` fields, never `--input`; no branch deletes.
- On a kit update, diff each file against the kit, never the version numbers (the 12-08 audit).

### Review focus (what no step's test covers by itself)

1. A kit sentence retyped with one word changed: caught only because fills are matched against the kit's own
   words; the reviewer checks case 5 covers a changed word, not only a cut sentence.
2. A project line added to `differences.json` with no owner rule behind it: the reviewer reads every `reason`.
3. The blocking hooks stop the builder's own finish (ready, merge): the reviewer checks the pull request went
   ready and merged through the hooks, with no check set back to observe on the way.
4. `rules.mjs` differing between repos: each repo's kit-match test pins it to the kit plus the same listed lines;
   the reviewer of K-E, K-D and K-S diffs the file against Framework's at the named commit.
5. The pulse reporting itself late: the prompt's "do not judge your own run" line; the coordinator watches the
   first two pulses after P1 for a false alarm.

### Notes for upstream (`mcthaydt/claude-md-kit`; raised to the coordinator, not built here)

- The kit's Work sessions line ("several slices at once across the repos") against the owner's one thing at a time.
- CLAUDE.md's "CI does not use it to pick tests" (Graphify) against `release`'s Sized runs.
- `bypassFlags` on enforce leaves hosts that refuse GraphQL no route for back-to-draft, resolving a review thread,
  requesting a review or replying to a review comment (D2, P2).
- `planAudit` and `previewLink` (P1) are project checks the kit lacks.
- The kit sits exactly on four of its own row limits, so a project cannot add one line to `release` without
  cutting kit words; and `--check` does not see the `<...>` blanks of `verify`.
- The Framework `rules` CI job must keep running on every run once sized runs land (it does today, `ci.yml` 296-310).
