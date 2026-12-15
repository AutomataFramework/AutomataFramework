# Read review verdicts from audit files

Spec, 2026-12-15. Lane 3 (the rule hooks, the `review` and `release` skills, `REVIEW.md`'s readers). Kit first
(`mcthaydt/claude-md-kit`), then Framework, then Examples, Editors and Site.

## Why

Owner, 11:27-11:28 UTC 12-15: stop the safety-check cards. Today a lane 2 or 3 pull request goes ready or merges only
when a PR comment's first line is `<sha> PASS` from a login in `prFlow.reviewers`. Reviewers cannot post comments, so
the builder posts the reviewer's line. The session safety check reads a builder posting someone else's verdict as a
red flag and refuses it (12-08 to 12-15, #139, #177, #202, #204: each needed a one-tap owner card), even with the
standing permission of 12-09 02:22 UTC. The reviewer's verdict can sit in a file: an audit whose first line is
`<sha> PASS` or `<sha> FAIL: …` (some already are, see P1), committed by the repo's identity and carried on the PR
branch. If the hook reads that line, nobody posts anything and the cards stop.

## Outcome

The merge gate (`gateChecks` in `.claude/hooks/rules.mjs`: `prFlow`, and Framework's `planAudit`) accepts a verdict
from an audit file the pull request adds or changes, as well as from a comment. The gate stays exactly as strict about
naming the final head as it is today. The skills tell reviewers to commit their verdict in their audit file and stop
telling builders to post PASS lines.

## Design

1. **Where a file verdict comes from.** A file the pull request changes (its `files` list) that matches the new
   `prFlow.verdictPaths` globs (kit default `docs/superpowers/audits/*-plan-audit.md` and
   `docs/superpowers/audits/*-implementation-audit.md`: the files reviewers write, not the Gauntlet, walk, design round
   or retrospective files beside them), read at the head with
   `git show <head>:<path>`. Its first line is matched by the same `VERDICT` regex as a comment. A file only on `main`
   never counts, so an old audit cannot pass a new pull request.
2. **Who it counts from.** The comment rule asks for a listed login that belongs to the repo. A file counts only when
   the pull request is not from a fork (`isCrossRepository` false; REST `head.repo.full_name` equals the base's) and
   the last commit that changed the file on the head is authored by the CLAUDE.md commit author (`rules.author`,
   already parsed for `identity`), and that commit changes nothing but `verdictPaths` files, so a verdict never rides
   in with code. **What is left open, said plainly:** every session commits as that one author, so the hook cannot tell
   a reviewer's commit from a builder's. A builder that wrote its own PASS line would get through; before this change
   the session safety check stood in that path. The guards left are the brief, the reviewer's own file in the diff and
   the owner's FAIL comment, which no file can outvote (3).
3. **When it was given, and which source decides.** A file verdict's time is the committer time of the last commit
   that changed the file on the pull request's own commits. Whoever commits picks that time, and GitHub picks a
   comment's, so the two clocks are never compared. Each source gives its own newest verdict whose sha still
   `covers()` the head: one from the comments (as now) and one from the files. The gate passes only when neither of
   the two is a FAIL and at least one is a PASS. A FAIL the owner wants overruled with no code change is cleared by
   the reviewer rewriting line 1, or by a newer PASS comment for a comment FAIL.
4. **The head stays named.** Nothing in `covers()` changes. A verdict on `abc1234` counts for the head only when the
   head is `abc1234`, or every first-parent commit after it is notes-only (`notesPaths`, which already holds
   `docs/superpowers/audits/*.md`) or a clean merge of `main`. The reviewer's own audit commit on top of the commit it
   read is notes-only, so it is covered; a code fix after it is not.
5. **A recheck, with no comment.** The same reviewer reads only the fix diff, then in the same audit file replaces line 1
   with the new verdict (`def5678 PASS`) and adds a `## Recheck at def5678` section that keeps the old line and says
   what it read. It commits only that file. Line 1 is always the newest verdict; git keeps every older one.
6. **How the reviewer's commit reaches the pull request.** The reviewer commits its audit file alone, with the repo's
   identity, on its own session's branch, and tells the builder the sha. The builder cherry-picks it with the repo's
   identity as committer; the author is kept and the commit holds only the audit, so the file counts. A session
   pushes only to its own branch, so a reviewer never pushes to the builder's. A direct push is an option only if the
   owner grants it by name, recorded under "Standing permissions".
7. **Comments still count.** A person (the owner) can still post a verdict comment; nothing tells a session to.
8. **No new check name, mode or dependency.** It is part of `prFlow` (and `planAudit`, which reads the same newest
   verdict). Refusal messages say where a verdict can come from: "a PASS naming <short> in an audit file this pull
   request changes, or a comment".

## Rollout

1. **Kit.** `hooks/rules.mjs` and its copies in `apps/` and `games/`, `hooks/rules.json` (`prFlow.verdictPaths`),
   `hooks/rules.test.ts`, `core/skill-review.md` (The verdict line, The same reviewer rechecks), `core/skill-release.md`
   (the lane 2/3 gate line), `core/skill-staged-path.md` (stage 4 writes), version bump (Base 21; Apps and Games do
   not move, see P4), and the website kit pages (owner rule 16:35 UTC 12-08), where the kit's text is written (P3).
   The owner pushes the tag (one-liner, as for v19 and v20).
2. **Framework** first, then **Examples, Editors, Site**: the same text, diffed against the kit, keeping each repo's own
   additions (Framework's `previewLink` and `planAudit`). The port's own pull request runs its branch's hook, so it can
   merge on its own audit file.
3. **Notes.** Each repo's `owner-rules.md` gets the owner's line (11:28 UTC 12-15). Project memory's coordinator notes
   on PASS lines, cherry-picks and `pass-line-permission` are rewritten once Framework's port merges.

## Acceptance criteria

Each is a test in `hooks/rules.test.ts` (kit) and its copy in each repo, written to fail before the change.

1. A lane 2 pull request with no comments and an audit file it adds whose line 1 is `<head> PASS` goes ready and merges.
2. Line 1 `<A> PASS`, then a commit that changes `src/` (any non-notes file): refused, naming the head.
3. Line 1 `<A> PASS`, then a commit that changes only that audit file, or a clean merge of `main`: allowed.
4. FAIL at `A`, fix at `B`, audit line 1 rewritten to `<B> PASS` in an audit-only commit `C`: allowed at `C`.
5. A file FAIL refuses even with a newer comment PASS; a comment FAIL refuses even with a newer-dated file PASS; a
   file PASS dated in the future does not beat a comment FAIL. (Changed by plan audit 1, I2: stricter than before.)
6. An audit file already on `main` and not changed by the pull request: ignored.
7. A pull request from a fork: its audit files are ignored.
8. An audit file whose last change on the head is by another author: ignored.
9. A file outside `verdictPaths` with a verdict line: ignored. A verdict on line 2: ignored.
10. Framework's `planAudit` passes on a plan audit file at the head, with no comment.
11. The existing prFlow, planAudit and trusted-reviewer tests pass unchanged.
12. `review`, `release` and `staged-path` say the reviewer commits the verdict in its audit file, and no skill or
    coordinator note tells a builder to post a PASS line. Rules-length tests pass.
13. Each repo's first port merges with no verdict comment and no owner card for the PASS line.

## Edge cases

- **Leaving mid-request:** a reviewer that stops before committing leaves no file: the gate refuses, as with no comment.
- **Slow or failed network:** `readPr` failing still refuses; `git show` of a head that could not be fetched makes the
  file verdict unreadable, so it does not count (refused, never let through).
- **Smallest phone, WebKit:** no screen changes; the ports run the browser suites their CI already runs.

## Boundaries

- No change to `covers()`, `notesPaths`, the lanes, or who reviews. No new tool or dependency.
- Not fixed here: auto mode refusing the `auto_merge` call itself (seen 12-08). If it still happens, it is reported
  with the refusal text, not worked around.

## Plan

Written by the plan session (Fable 5.2, medium) at 24441ec, for the plan audit (Opus 5.5, medium). Read against
Framework's hooks at 24441ec, the kit at d17a8cf (v20) and the website at its `main` of 2026-12-15.

### What the plan found, and what it settles

- **P1. Line 1 is not a verdict today.** Of the 52 audit files dated 12-08 and 12-09, six start with a verdict; the
  rest start with a heading or the live-state lines. So the skill text is the change that makes this work, and old
  audits give no verdict (their pull requests are merged). The four live-state lines CLAUDE.md asks a reviewer to keep
  atop its audit file sit right under line 1. CLAUDE.md is not edited.
- **P2. Lane 2 reviews now write a file.** Today a lane 2 review is only a verdict line and lane 3 adds the audit file
  (`staged-path`, stage 4). With the verdict in the file, every lane 2 and 3 review writes its audit file.
- **P3. The kit's text is born on the website.** `content/kits/` in `mcthaydt/McThayDT-Website` holds the sources
  (`core/`, `hooks/`); `npm run kit:build` writes the three pages and `dist/kit/`, which is copied into
  `mcthaydt/claude-md-kit`. So unit K is one builder and two pull requests, not the kit first and the site after.
- **P4. Only Base moves: 21.** A version covers its own folders (`partDirs` in `scripts/build-kit.ts`): Base is
  `core/`, `base/` and `hooks/`. Nothing in `apps/` or `games/` changes, so Apps stays 14 and Games 11 (as kit #20 kept
  Games). The Rollout line above is corrected to match.
- **P5. The three skills have no spare row.** `review` is 80 of 80 rows in all four repos, `release` 200 of 200 and
  `staged-path` 90 of 90; the kit's own copies sit at its nine-tenths cap (`release` 211 of 211, `staged-path` 90 of
  90). Each new line below takes the rows of the line it replaces, and no other line is added.
- **P6. The repos pin kit v18.** All four `.claude/kit/source.json` name v18, and `kit-match` compares every kit file
  with that pin. The ports do not move the pin: v19 and v20 change CLAUDE.md's Settings and are their own piece of
  work (reported, not done here). Each port lists its changed lines in `.claude/kit/differences.json` with the reason
  "Verdicts from audit files, kit Base 21 (owner 2026-12-15 11:28 UTC); leaves this list at the next kit update", as
  P2's `PLAIN_PR_WRITES` (a v19 line) is carried today.
- **P7. `kit-match` cannot list a nested key.** `rulesProblems` takes extra keys at the top level only, so
  `prFlow.verdictPaths` would fail it. Each port lets `extraKeys` hold a dotted path (`prFlow.verdictPaths`), with a
  test: a listed dotted key passes, an unlisted one fails, a listed one that matches nothing fails.
- **P8. Two clocks, never compared (plan audit 1, I2).** A comment's time is GitHub's; a file's is the committer
  date, which the writer picks. So each source gives its own newest covering verdict and the gate asks for no FAIL
  and at least one PASS (Design 3). The comments keep today's sort untouched. The files sort among themselves on
  `Date.parse`, because `%cI` carries the committer's own offset (`…05:00:00-06:00`), with FAIL first on an equal time.
- **P9. Unknown is a fork.** `gh pr view` gains `isCrossRepository`; over REST it is true unless `head.repo.full_name`
  is there and equals `base.repo.full_name` (a deleted fork has no head repo). A file verdict counts only when the
  value is exactly `false`, so every existing test, whose stand-in answers carry neither field, reads no file.
- **P10. Only this pull request's commits.** The file's last commit is looked for in `<mainRef>..<head>`
  (`git log -1 --format=%H%n%an%n%ae%n%cI <mainRef>..<head> -- <path>`). A file whose last change is already on `main`
  finds nothing and does not count; this is criterion 6 held by git as well as by the `files` list. That commit must
  change `verdictPaths` files and nothing else (`git diff-tree --no-commit-id --name-only -r <commit>`); an empty or
  unreadable list, as a merge commit gives, counts for nothing (plan audit 1, I1).
- **P11. The author is name and email both,** as `identity` compares them, and no author in CLAUDE.md means no file
  verdict.
- **P12. `prFlow.reviewers` stays required** for lane 2 and 3 (its refusal and its tests are unchanged, criterion 11).
- **P13. `gh pr view` lists at most 100 files.** A pull request with more can miss its audit file there and is
  refused; the REST route (every cloud session) reads every page.

### The hook change (the kit's `hooks/rules.mjs`; each port adapts it to its own `gateChecks`)

1. `readPr`: add `isCrossRepository` to the `--json` list; the REST shape returns it as P9 says.
2. A new function beside `trusted`, the only new code path:

   ```js
   // Line 1 of each audit file the pull request changes, read at the head. It counts only on a branch of this repo,
   // when the file's last commit on the branch is by the CLAUDE.md author and changes nothing but audit files; its
   // time is that commit's.
   function fileVerdicts(ctx, p, head, mainRef) {
     const { cwd, cfg, rules } = ctx;
     const paths = cfg.prFlow?.verdictPaths;
     if (p.isCrossRepository !== false || !rules.author) return [];
     return (p.files ?? []).map((f) => f.path).filter((f) => matchesAny(f, paths)).flatMap((path) => {
       const [sha, name, email, at] = git(cwd, 'log', '-1', '--format=%H%n%an%n%ae%n%cI', `${mainRef}..${head}`, '--', path)?.split('\n') ?? [];
       const changed = sha ? lines(git(cwd, 'diff-tree', '--no-commit-id', '--name-only', '-r', sha)) : [];
       const text = git(cwd, 'show', `${head}:${path}`);
       const counts = name === rules.author.name && email === rules.author.email && at && text !== null
         && changed.length > 0 && changed.every((f) => matchesAny(f, paths));
       return counts ? [{ at, line: text.split('\n')[0] }] : [];
     });
   }
   ```

3. `gateChecks`: the comment source is today's expression, unchanged (trusted, `VERDICT` on the first line, newest
   first, the first whose sha `covers()` the head). The file source is `fileVerdicts`, each with
   `m = VERDICT.exec(line)`, sorted on `Date.parse(at)` newest first with FAIL first on a tie, the first that
   `covers()` the head. The verdict the gate reads is FAIL when either source's is a FAIL, else PASS when either is a
   PASS, else none. `covers()`, `VERDICT`, `trusted` and `notesPaths` are untouched. In Framework this is what
   `newestVerdict` returns, so `planAudit` reads it too.
4. The two refusals keep their words and add where a verdict comes from: "…needs a PASS naming <short> in an audit
   file this pull request changes, or a comment: have the same reviewer re-read <short>." No test reads those words
   today.
5. `hooks/rules.json`, under `prFlow`, after `notesPaths`: `"verdictPaths": ["docs/superpowers/audits/*-plan-audit.md",
   "docs/superpowers/audits/*-implementation-audit.md"]`.

### The words (each replaces one line, in the same rows)

- `review`, The verdict line (345 characters, 3 rows, as now): "- **The verdict line.** Line 1 of the reviewer's audit
  file is the commit it examined, then PASS or FAIL in capitals: `abc1234 PASS` or `abc1234 FAIL: 2 important`. Markup
  may wrap it (`**abc1234 PASS**`), but nothing else comes first. The reviewer commits that file alone; the builder
  cherry-picks it and the hooks read line 1. Nobody posts it."
- `review`, The same reviewer rechecks (328 characters, 3 rows, as now): "- **The same reviewer rechecks.** After the
  fixes, the builder messages the same reviewer, which reads only the fix diff, rewrites line 1 of its audit file and
  adds a `## Recheck at <sha>` section holding the old line. A clean merge of `main` keeps the PASS. After three
  failing rounds on one finding the coordinator reassesses."
- `release`, the gate line (317 characters, 3 rows, as now): "- A lane 2 or 3 pull request goes ready, merges or gets
  auto-merge only when the newest verdict in its audit files and the newest in its comments, on its head or on a
  commit that reaches the head only through notes-only commits and clean merges of `main`, hold a PASS and no FAIL.
  The rule hooks refuse anything else."
- `staged-path`, stage 4's last cell (the row stays 2 rows): "`docs/superpowers/audits/<date>-<topic>-<cycle>-implementation-audit.md`,
  its verdict on line 1".
- `release`, the long "The hooks refuse…" line (plan audit 1, N1): "a passing review naming the head, from a login in
  `prFlow.reviewers`," becomes "a passing verdict naming the head (`review`),". It is 24 characters shorter and the
  line keeps its rows: 10 in Framework (1187 to 1163 characters), 12 in the kit (1396 to 1372).
- CLAUDE.md's "A reviewer keeps the four lines atop its audit file" is read as "right under line 1" (P1); the wording
  is a note for the next CLAUDE.md change, not edited here (N2).

### Units

One unit is one input, one output, one lane. Every unit is lane 3 (the hooks and the skills), so each gets this plan's
audit, one fresh review (Fable 5.2, medium) and the owner's yes of 11:28 UTC 12-15. Builders are Opus 5.5, medium.

| Unit | Waits on | Owns | Output | Check |
|---|---|---|---|---|
| K | this spec merged | Website: `content/kits/hooks/rules.mjs`, `rules.json`, `rules.test.ts`, `content/kits/core/skill-review.md`, `skill-release.md`, `skill-staged-path.md`, `content/kits/versions.json`, the three built pages, `tests/unit/kit-content.test.ts`. Kit: everything `dist/kit/` writes | One website pull request and one kit pull request, same text | Kit: `bun test ./hooks/ ./tests/`. Website: `npm run test:unit`, `npm run check`. `diff -r dist/kit` against the kit checkout shows nothing |
| F | K merged | Framework: `.claude/hooks/rules.mjs`, `rules.json`, `rules.test.ts`, `kit-match.mjs`, `kit-match.test.ts`, `.claude/kit/differences.json`, the three skills, `docs/superpowers/owner-rules.md`, `history.md` | One Framework pull request | `bun test ./.claude/hooks/`, `pnpm lint`, `pnpm typecheck`; criterion 13 |
| E, D, S | F merged | The same files in Examples, Editors and Site | One pull request each, side by side | Each repo's hook tests and its lint and typecheck; criterion 13 |
| T | K merged | The kit tag and the One prompt pin | The owner pushes `v21`; then a pin pull request in each of website and kit | `kit-content.test.ts` reads "release v21 (tag `v21`)" |
| M | F merged | Project memory | The coordinator rewrites its PASS-line, cherry-pick and `pass-line-permission` notes | A fresh read finds no note telling a builder to post a PASS line |

K is 3 hours, F 2 hours, E, D and S 1 hour each. No spend, no new tool, no new dependency. Each verdict commit is a
new head, so CI runs once more per verdict and the builder waits for it before the merge (N4); the hours allow for it.
The unit K builder first confirms P3, P4 and the kit's own row counts in the two repos, which the plan audit could
not read (N5).

### Unit K, step by step

1. **Tests first, in `content/kits/hooks/rules.test.ts`,** each red before step 2. Two helpers: `audit(path, line1,
   { date, as })` commits a file with `GIT_COMMITTER_DATE` set (and another author when `as` is given), and the
   `view` and `rest` stand-ins take `files` and the fork fields. One test per criterion 1 to 9, named by its number:
   - 1: no comments; `docs/superpowers/audits/x-implementation-audit.md` (the name every test below uses) line 1
     names commit A with PASS, and the audit commit sits on A and is the head: ready and merge go through, over
     `gh pr view` and over REST.
   - 2 and 3: after it, a `src/` commit is refused and names the head; an audit-only commit and a clean merge of
     `main` are let through.
   - 4: FAIL at A, fix B, line 1 rewritten to `<B> PASS` in C: let through at C; and still refused at B, before C.
   - 5: a file FAIL with a newer comment PASS: refused. A comment FAIL with a newer-dated file PASS: refused. A file
     PASS dated a year ahead against a comment FAIL: refused. A file PASS with an older comment PASS, and with no
     comment: let through. Two audit files, an older FAIL at 12:00-06:00 and a newer PASS at 18:30Z on the same
     commit: let through; the same two with equal times: refused (P8).
   - 6: the audit file committed on `main` and not in `files`: refused. In `files` but last changed on `main`: refused.
   - 7: `isCrossRepository: true`, the field missing, and REST with no `head.repo`: each refused (P9).
   - 8: the file's last commit by Bob: refused; Ann's name with Bob's email: refused.
   - 9: `docs/notes/x.md` with a verdict on line 1: refused; a verdict on line 2: refused; a deleted audit file: refused.
   - I1: `docs/superpowers/audits/x-gauntlet.md` with a PASS on line 1: refused. One commit that changes `src/a.ts`
     and the audit file together, verdict naming its parent: refused, and refused again when the verdict names the
     commit itself. A merge commit as the file's last change: refused.
   - 11: the existing tests are not edited. The pull request body names each new test and the change that turns it
     red (lesson, `REVIEW.md`).
2. **The hook,** as "The hook change" above, in `content/kits/hooks/`.
3. **The words,** as "The words" above, in `content/kits/core/`. Update the lines `kit-content.test.ts` reads.
4. **Build:** `npm run kit:build`; raise Base to 21 with the hash it prints; build again until it warns of nothing.
5. **Copy** `dist/kit/.` into a kit checkout. Run both repos' checks. Open both pull requests as drafts, each naming
   the other. The website repo has no CI and the kit has none: the checks' output goes in each body.
6. **Review:** one reviewer reads both, and both merge on its PASS. Neither repo has rule hooks, so no verdict is
   posted there: the reviewer messages it to the builder, who writes it in both bodies.
7. The builder reports the kit's merge commit; the coordinator hands the owner the one tag command (unit T).

### Unit F, step by step

1. Graphify first: `gateChecks` is called by `bashChecks`, `apiChecks` and `mcpChecks` and calls `readPr`, `covers`,
   `trusted`; these go under `## Reaches` with `rules.test.ts` and `kit-match.test.ts`.
2. Tests first: the kit's new tests copied in, plus criterion 10 (a spec in `files`, a plan audit file whose line 1 is
   `<head> PASS`, no comment: ready and merge go through; with line 1 FAIL: `planAudit` refuses), plus P7's three
   `kit-match` cases.
3. The hook lines, fitted to `newestVerdict`; `rules.json`; `kit-match.mjs` (P7); the three skills' lines;
   `differences.json` (P6) with every new line under the one reason. The P1 entries for `rules.mjs` and
   `release` list today's `newestVerdict` lines and the long hooks line as adds: each line this port changes is
   edited in its P1 entry too, or `kit-match` reports "listed added line matches nothing" (N3).
   `bun test ./.claude/hooks/` is green, `rules-length` included.
4. Notes, written for the coordinator and said so in the commit: `owner-rules.md` gets "2026-12-15 11:28 UTC: the
   merge gate reads the reviewer's verdict from line 1 of its audit file; nobody posts PASS lines"; in `history.md`,
   "Posting a reviewer's pass line" under Standing permissions gets one closing line saying it is no longer needed
   after this merge.
5. **The first real use (criterion 13).** The reviewer writes
   `docs/superpowers/audits/2026-12-15-verdicts-from-audit-files-1-implementation-audit.md` with line 1 the verdict,
   commits it alone as McThayDT on its own branch and messages the sha. The builder runs
   `git -c user.name=McThayDT -c user.email=107786093+mcthaydt@users.noreply.github.com cherry-pick <sha>`, checks
   `git log -1 --format="%an | %cn"` and pushes. The author is kept and the commit is audit-only, so the file counts.
   The builder's checkout runs the branch's own hook, so ready and auto-merge read the file. No comment, no card, and
   no reviewer pushes to a branch that is not its own (Design 6).
6. If auto mode refuses the `auto_merge` call itself, the builder reports the refusal text and stops (Boundaries).

### Units E, D and S

The same as F, criterion 10 included: all four repos' hooks carry `planAudit` and `previewLink`, not Framework's
alone. Editors and Site are not in Graphify, so their `## Reaches` is read from the code. Each `kit-match.mjs` gets P7.
Editors' `previewLink` stays off (owner card D1, 12-08). They start together once F is merged, three writers at most.

### Until F merges

This spec's own pull request goes through today's gate: a PASS line posted as a comment, which may still need the
owner's one-tap card.

### Open decisions

None for the owner. One thing for the owner to see in words, with no card: the hook cannot tell a reviewer's commit
from a builder's (Design 2). Plan audit 1 held P6 and P7 and asked for I1 to I3, which this version carries: the
narrower `verdictPaths` and the audit-only commit, the two sources never compared, and the cherry-pick as the way in.

### Checklist (the implementer's tracking document)

- [ ] K: tests red, hook, words, build, Base 21, both pull requests, review, merged (0%)
- [ ] T: owner's tag `v21`, pin moved in website and kit
- [ ] F: tests red, hook, `kit-match`, words, differences, notes, review by file, merged
- [ ] E, D, S: each ported and merged by file
- [ ] M: project memory rewritten
