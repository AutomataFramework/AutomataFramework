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
| K-P | scheduled tasks | pulse A and B prompts (`update_trigger`) | nothing |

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
9. K-P: both pulse prompts (read back with `get_trigger`) check, on every run, the last run of pulse A, pulse B and
    the recap: a pulse whose last run is not SUCCEEDED or older than 70 minutes, or a recap with no SUCCEEDED run in
    the last 25 hours after 00:52 UTC, is reported to the coordinator with its evidence; a list it cannot read is
    reported as "could not read", never as fine. The "kit v8" words are gone.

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

## Plan

(Added by the plan thread, Fable 5.2 medium.)
