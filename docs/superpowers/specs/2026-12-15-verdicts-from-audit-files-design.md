# Read review verdicts from audit files

Spec, 2026-12-15. Lane 3 (the rule hooks, the `review` and `release` skills, `REVIEW.md`'s readers). Kit first
(`mcthaydt/claude-md-kit`), then Framework, then Examples, Editors and Site.

## Why

Owner, 11:27-11:28 UTC 12-15: stop the safety-check cards. Today a lane 2 or 3 pull request goes ready or merges only
when a PR comment's first line is `<sha> PASS` from a login in `prFlow.reviewers`. Reviewers cannot post comments, so
the builder posts the reviewer's line. The session safety check reads a builder posting someone else's verdict as a
red flag and refuses it (12-08 to 12-15, #139, #177, #202, #204: each needed a one-tap owner card), even with the
standing permission of 12-09 02:22 UTC. The reviewer's verdict already sits in a file: every audit's first line is
`<sha> PASS` or `<sha> FAIL: …`, committed by the repo's identity and carried on the PR branch. If the hook reads that
line, nobody posts anything and the cards stop.

## Outcome

The merge gate (`gateChecks` in `.claude/hooks/rules.mjs`: `prFlow`, and Framework's `planAudit`) accepts a verdict
from an audit file the pull request adds or changes, as well as from a comment. The gate stays exactly as strict about
naming the final head as it is today. The skills tell reviewers to commit their verdict in their audit file and stop
telling builders to post PASS lines.

## Design

1. **Where a file verdict comes from.** A file the pull request changes (its `files` list) that matches the new
   `prFlow.verdictPaths` globs (kit default `docs/superpowers/audits/*.md`), read at the head with
   `git show <head>:<path>`. Its first line is matched by the same `VERDICT` regex as a comment. A file only on `main`
   never counts, so an old audit cannot pass a new pull request.
2. **Who it counts from.** The comment rule asks for a listed login that belongs to the repo. A file counts only when
   the pull request is not from a fork (`isCrossRepository` false; REST `head.repo.full_name` equals the base's) and
   the last commit that changed the file on the head is authored by the CLAUDE.md commit author (`rules.author`,
   already parsed for `identity`). Pushing to a branch of the repo already needs the same access as commenting as a
   member, so this is no looser than today.
3. **When it was given.** A file verdict's time is the committer time of the last commit that changed the file on the
   head (`git log -1 --format=%cI <head> -- <path>`). File and comment verdicts go into one list, and the rule is the
   one there is now: the newest verdict whose sha still `covers()` the head decides, PASS or FAIL.
4. **The head stays named.** Nothing in `covers()` changes. A verdict on `abc1234` counts for the head only when the
   head is `abc1234`, or every first-parent commit after it is notes-only (`notesPaths`, which already holds
   `docs/superpowers/audits/*.md`) or a clean merge of `main`. The reviewer's own audit commit on top of the commit it
   read is notes-only, so it is covered; a code fix after it is not.
5. **A recheck, with no comment.** The same reviewer reads only the fix diff, then in the same audit file replaces line 1
   with the new verdict (`def5678 PASS`) and adds a `## Recheck at def5678` section that keeps the old line and says
   what it read. It commits only that file. Line 1 is always the newest verdict; git keeps every older one.
6. **One place for the reviewer's commit.** The reviewer commits its audit file with the repo's identity and pushes that
   one commit to the pull request's branch while the builder is waiting on the review (one writer at a time, as
   `staged-path` says). No cherry-pick, no second branch. The plan may keep the cherry-pick if the push is refused; the
   file verdict works either way, because cherry-pick keeps the author.
7. **Comments still count.** A person (the owner) can still post a verdict comment; nothing tells a session to.
8. **No new check name, mode or dependency.** It is part of `prFlow` (and `planAudit`, which reads the same newest
   verdict). Refusal messages say where a verdict can come from: "a PASS naming <short> in an audit file this pull
   request changes, or a comment".

## Rollout

1. **Kit.** `hooks/rules.mjs` and its copies in `apps/` and `games/`, `hooks/rules.json` (`prFlow.verdictPaths`),
   `hooks/rules.test.ts`, `core/skill-review.md` (The verdict line, The same reviewer rechecks), `core/skill-release.md`
   (the lane 2/3 gate line), `core/skill-staged-path.md` (stage 4 writes), version bump (Base 21, Apps 15, Games 12),
   and the website kit pages (owner rule 16:35 UTC 12-08). The owner pushes the tag (one-liner, as for v19 and v20).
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
5. A newer file FAIL beats an older comment PASS, and a newer comment PASS beats an older file FAIL.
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

Written by the plan session (Fable 5.2, medium), then audited (Opus 5.5, medium).
