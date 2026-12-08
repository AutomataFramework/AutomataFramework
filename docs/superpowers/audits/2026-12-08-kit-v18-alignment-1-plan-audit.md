Current task: plan audit of the kit v18 alignment plan, Framework #149; recheck of the fix 6ff1363 done.
Last commit: this file (the audit), on branch claude/project-thread-jlp4q5.
Next step: none; 6ff1363 PASS (see the recheck at the end).
Open decisions: none (owner answered D1 and D2 at 15:35 UTC).

# Plan audit 1: every repo fully on kit v18

Auditor: Opus 5.5, medium (read back with `get_session`), fresh thread "Audit kit v18 alignment plan", 2026-12-08
15:36 UTC. Judged: the `## Plan` section of `docs/superpowers/specs/2026-12-08-kit-v18-alignment-design.md` on
Framework #149 at **241fa80** (the brief named c81aa85; the head moved to a752dc7, fda7336, 2f5ddbd and 241fa80 while the audit
ran, and each move was read). Kit: `mcthaydt/claude-md-kit` tag `v18`, cloned, commit 558b682 checked. Repos: `main` at
Framework a341482 (no rules file changed since the plan's 45437ff), Examples e4acc98, Editors d65912d, Site 70e07be.

**Verdict: 241fa80 FAIL: 2 important.** Both are in F1's expected red list and both make the builder stop at F1 on
a false "new gap". The rest of the plan holds; every number below was re-measured, not read from the plan.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## Important

**I1.** UNIT: kit-match test, case 1 and case 3; `.claude/hooks/rules.json` in all four repos. TAG: Important.
REQUIREMENT: plan F1 ("case 1 fails naming exactly G1 ... G15; case 3 fails naming the 8 checks on observe. A problem
outside that list is a new gap: stop") and criterion 1. REASON: case 1 runs a line diff on "each kit-owned file", and
`rules.json` is in the pinned list, but `rules.json` can never pass a line diff. EVIDENCE: `diff kit/apps/.claude/hooks/
rules.json .claude/hooks/rules.json` (Framework) differs on almost every line: the kit writes one line per check
(`"identity": { "mode": "enforce" },`), the repo three, because `pnpm lint` runs `bun fmt --check .` (package.json
line 10), which expands JSON, so the kit's layout cannot be restored without failing lint. On top: the kit's
`"reviewers": ["[OWNER GITHUB LOGIN]"]` is a square blank, but the plan's blank list puts `rules.json` under "none"
(code files); `flakyCap.featurePaths` is a project fill; `planAudit`/`previewLink` are P1; and the 8 modes must change
from the kit's `observe` to `enforce`, which case 3 demands and case 1 would then call a difference. Examples and Site
have the same expanded layout (read on `main`). EXPECTED: `rules.json` is judged by case 3 only, as parsed JSON.
FIX: in the plan only (this spec file): (a) case 1 skips `rules.json`; (b) case 3 parses both files and fails when a
kit key is missing, or a kit value other than `mode` differs, except the fills named in `differences.json`
(`prFlow.reviewers`, `flakyCap.featurePaths`); every `mode` is `enforce` but the `watching` entries; keys the kit
lacks (`planAudit`, `previewLink`) must be named in `differences.json` (P1); (c) F1's expected list says `rules.json`
shows up only in case 3.

**I2.** UNIT: F1, `differences.json`, the O4 entry (added at fda7336). TAG: Important. REQUIREMENT: plan F1 stop
condition; kit-match case 2 ("every `adds` and `drops` line of `differences.json` was used by case 1 (a stale entry
fails)"). REASON: F1 writes O4 (the Pulse line "every hour") into `differences.json`, but the line is changed only in
F2.1, so at F1 the entry is unused and case 2 fails, which is outside F1's expected list. EVIDENCE: plan F1 ("O4 (its
Pulse line, changed in F2)") and F2.1; every repo's Pulse line equals the kit's today (`diff` shows only lines 1, 3,
9-10, 25-26, 46, 49, 65-66, 83 in `CLAUDE.md`, none of them the Pulse line). The same applies to K-E/K-D/K-S X1, which
copies O4 before X2 changes the line. EXPECTED: F1 is red only for the named gaps. FIX: in this spec file, either
add O4's entry in F2.1 (and X2) together with the line, or name "case 2: O4 unused" in F1's and X1's expected red list.

## Nits

- **N1.** F3.3 lets the four routes through "for `POST` and `PUT` only", but `rules.mjs` 567-588 leaves `method` null
  when no `-X` is given and the call has fields (an implied POST, e.g. `gh api .../requested_reviewers -f
  reviewers[]=mcthaydt`). Treat "no `-X` with fields" as POST and add that case to the test; a dynamic method stays
  refused.
- **N2.** `owner-rules.md`: K-F (F5) and sized CI runs #150 (head bfb63d2) both append at its end. Whichever merges
  second merges `main` first; a plain conflict, no review needed.
- **N3.** X2 takes `planAudit` straight to enforce in Examples, Editors and Site, but the evidence table measured it on
  Framework pull requests only. Low risk (its only refusal is a spec with no PASS, which is right), but say so, or
  count the spec and plan pull requests of the three repos.
- **N4.** K-D: G1 ("Every pull request carries a playable preview link") and G6 go into Editors as kit text while its
  check is off (D1). K-D's body names both as waiting on D1, so a reader does not take them as met.
- **N5.** Pulse check 5 will report the 150+ `limit_wake` one-shots every hour until the owner deletes them (P2). Say in
  the prompt to report that count once a day (first run after 12:00 UTC), so the hourly pulse stays silent otherwise.
- **N6.** The spec's own Units table (line 103) and criterion 9 still say "pulse A and B"; O4 explains the reading,
  but one word in each ("the pulse", "the pulse and the recap") keeps the spec from contradicting its plan.

## Checked and holding (each re-measured at the commits above)

- **Models.** The plan says it was written on Fable 5.2, medium ("Plan the kit v18 alignment"); the auditor could not
  read that thread's session model from here, so this rests on the plan's line and the coordinator's brief. Builders
  Opus 5.5 medium and reviewers Fable 5.2 medium match Settings and the owner's 12-02 18:02 UTC rule.
- **Gap table.** Diffing every kit-owned file in all four repos against `kit/apps` at v18: G1-G3 in every `CLAUDE.md`;
  G4 only in Framework (`release` hooks line; the three others equal the kit); G5, G6 in all four `release`; G7 only in
  Editors and Site (Examples and Framework carry O2); G8, G9 in all four; G10 blank `verify` in Framework, Editors,
  Site (Examples filled, 32 lines differ); G11 (2 lines) and G12 (6 lines) in all four; G15 `permissions.test.ts`
  differs by 65 lines in each. No other kit line differs beyond blank fills and the named project lines (O1-O3,
  `build` names line in Framework and Examples, the `REVIEW.md` template-readers lesson in Framework).
- **G15.** The kit's `permissions.test.ts` in a scratch copy of Framework's and Editors' `.claude/`: 7 pass, 0 fail,
  122 `expect()` calls, as the plan says.
- **Rows.** `CLAUDE.md` with G1-G3 and O4 applied: 160 in all four (each changed line keeps its 2 rows; the Pulse line
  is 101 characters). `visual-check` line 14 with G9: 359 characters, 3 rows, as today's 295; 80 stays 80 with O3.
  `release` in Examples, Editors, Site with G5, G6 and a 10-row hooks line: 200 each. The kit's hooks line is 1173
  characters (10 rows); the plan's Framework form, 1187, is under 1200, so 10 rows holds.
- **Hook code facts.** `GATED_REST` at 548, the `bypassFlags` refusal at 666, the REST `PATCH` body edit at 639-663
  running `bodyChecks` but not `previewLinkEdit` (so the "half done" row is right); `newestVerdict` shared by `prFlow`
  and `planAudit` (393-407); `notesPaths` covers `audits/*.md` and `live/*.md`, so F3.1's KIT-fix test is well formed.
- **Preview markers.** `scripts/preview.ts` exports `bodyMarker = '<!-- automata-preview-link -->'` in Framework,
  Examples and Site; Editors has no `scripts/preview.ts`, which F3.2 and K-D cover.
- **F4 and K-S sources exist:** `packages/shell/tests/lib/test-game.ts`, `scripts/publish-preview.ts`; Site
  `playwright.config.ts` 37-50 start D1 migrations, the mailer on 8791 and `wrangler pages dev dist` on 8788.
- **Sized CI runs collision.** #150 (bfb63d2) changes no workflow file (10 files: scripts, tests, `queue.md`,
  `owner-rules.md`). Framework `ci.yml` 296-310 runs `rules.mjs --check` and `bun test ./.claude/hooks/` on every run and
  the gate's `APPLIES` has `"rules": true`; Examples (218-219), Editors (59-60) and Site (202-203) run the same two
  commands, so the kit-match test is in CI in all four without touching a workflow (criterion 1). The sized-runs spec
  keeps the gate never skipped. The plan's upstream note to keep `rules` on every run is the right guard; the reviewer
  of sized runs 2 and 3 should check `"rules": true` stays in `APPLIES`.
- **`.kit` pins.** The `.kit` suffix keeps the pinned copies out of `bun fmt`, oxlint, the test runner and the skill
  loader (it looks for `SKILL.md`, and nested `.claude/` folders are scanned), and out of the rules-length test (fixed
  paths). `rules.mjs --check` reads fixed paths, so the pins add no blank hits.
- **Units and limits.** K-F alone, then three writers side by side (the limit); K-F opens after #149 merges (3 PRs
  open). No unit touches `.github/workflows/`, a `this-repo` skill, `queue.md` or `progress.md`, matching the spec's
  Not in scope. P2 now only checks, after the owner deletes the one-shots: no irreversible step is left to a session.
- **Open decisions.** Both answered by the owner at 15:35 UTC as recommended: D2 "Let the four through, then block", D1 "Off until its first screen" (one
  `rules.json` line and one test in K-D). No unit waits on the owner.

## Recheck of the fix: 6ff1363 PASS

Same auditor, 2026-12-08 15:38 UTC. Read only `git diff 1a94c08 6ff1363` (the spec file and one live-state line).

- **I1 fixed.** Case 1 skips `rules.json`; case 3 parses both as JSON with `fills` and `extraKeys`, and a stale
  entry of either fails. Checked by a script walking the kit's `rules.json` against each repo's on `main`: the only
  non-mode differences are `prFlow.reviewers` and `flakyCap.featurePaths` in all four, and the only keys the kit
  lacks are `planAudit` and `previewLink`, in Framework only. So F1's case 3 names just the 8 observe checks, and
  X1's `rules.json` entry with `fills` only is used in full in Examples, Editors and Site.
- **I2 fixed.** O4's entry moves to F2 step 1 and X2, with its line; F1 and X1 say why it is not written yet.
- **Nits.** N1 (implied POST on the four routes, with a test; a dynamic method stays refused), N2 (F5), N3 (X2),
  N4 (K-D body), N5 (once a day, first run after 12:00 UTC; P2 matches), N6 (Units row, criterion 9) are all in.
- Nothing else in the plan changed.
