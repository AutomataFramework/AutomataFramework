- Current task: plan audit of step 5's retrospective rule changes, Framework #174 (Editors #27 audited in Editors).
- Last commit: none of mine before this file; audited head 0061b43.
- Next step: the builder fixes F1 to F3; this auditor rechecks only the fix diff.
- Open decisions: none.

**0061b43 FAIL: 3 important**

# Plan audit 1: step 5 retrospective rule changes (Framework #174)

Auditor: Opus 5.5, medium, fresh session (thread "Audit step 5 retro rule changes"), 2026-12-09 02:24 UTC.
Head examined: `0061b4360132e55b1f92ea106787744bf445b277` on `claude/project-thread-c6w47r`. Lane 3.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## Basis

- Owner: card 2026-12-09 02:06 UTC (verify pause line, "Yes, in the retro's rules change"); 02:06 and 02:08 UTC ("we've
  been working on this for too long", "one-thing-at-a-time refers to the slice"); card 02:22 UTC "Yes to both" (#174
  and #27), option 0 chosen in thread "Wrap up step 5 Saves"; card 02:22 UTC pass-line permission, option 0 chosen.
- Rules read: `CLAUDE.md`, `review`, `staged-path`, `visual-check`, `gauntlet`, `verify`, `REVIEW.md`,
  `owner-rules.md`, `history.md`, `.claude/kit/differences.json`, all at the head above.

## What was checked, with evidence

| Item | Result | Evidence |
| --- | --- | --- |
| `verify` pause line (Resume, Save ›, Load ›, Settings ›, Main menu) | matches the product | `packages/shell/tests/fixtures/test-game/public/screens/pause.json` lists resume, save (opens), load (opens), settings (opens), main-menu in that order; the test game is the one `verify` drives |
| `staged-path` Slice end text matches the owner's 02:06-02:08 words | yes | `owner-rules.md` last lines; `differences.json` O6 |
| Kit match and row limits | pass | `bun test ./.claude/hooks/kit-match.test.ts ./.claude/hooks/rules-length.test.ts` at 0061b43: 40 pass, 0 fail; full `bun test ./.claude/hooks` at eb2f19a: 117 pass |
| `REVIEW.md` three lessons | in the Lessons form, each with its trigger | REVIEW.md lines 44-49; 60 of 60 rows |
| Spec lines 149 and 626 (saving sign) | match the owner's #162 approval | `history.md` "Approved screens" (22:56 UTC, top right over a screen) |
| Spec criterion 14 (a Save by hand lists both cards; a new game takes no slot) | matches D6 | spec D6 answer, 19:00 UTC |
| `history.md` Lessons and the pass-line standing permission | in form; scope matches the 02:22 card | thread "Wrap up step 5 Saves", card option 0 |
| Queue rows 5-n to 5-j, 5-e, 4-m E2 | present, each with lane and wait | `queue.md` |
| CI at 0061b43 | still running at 02:24 UTC | check-runs: 1 success, 2 in progress |

## Findings

### F1 (Important): `staged-path` now gives two orders for the slice end

- UNIT: `.claude/skills/staged-path/SKILL.md`, lines 30 and 31.
- REQUIREMENT: consistency within the rules (this audit's prompt); the owner's 02:06-02:08 UTC words.
- REASON: line 30 now begins the retrospective once the walk and design round have audits (so before the screens page
  and the owner's walk) and lets the next slice be planned meanwhile; line 31 still says the retrospective is "the last
  stage of every slice" and "the next slice starts once that pull request is open". A session reading line 31 waits
  for the retro before planning step 6, which is what the owner asked to stop.
- EVIDENCE: line 31 at 0061b43, unchanged by the diff.
- EXPECTED: one order in the file.
- FIX: in line 31 only, "The last stage of every slice" becomes the stage that starts as Slice end says, and "The next
  slice starts once" becomes "The next slice's build starts once". Keep `staged-path` at 90 rows or fewer (it is at 90
  of 90); `.claude/kit/differences.json` O6 lists line 31's change too. Files: those two.

### F2 (Important): the owner's slice-end rule reaches one repo of four

- UNIT: `staged-path` Slice end in Examples, Site and Editors.
- REQUIREMENT: the owner's 02:06-02:08 UTC words are about the project's slices, not one repo; `gauntlet` line 13 sends
  every repo's sessions to their own `staged-path` for the order.
- REASON: Examples, Site and Editors `staged-path` line 30 still read "closes in this order: ... and last the
  retrospective", and nothing in #174 or the queue carries the change to them.
- EVIDENCE: `grep "Slice end" .claude/skills/staged-path/SKILL.md` in each sibling checkout at its `main`; Examples
  #74 touches only `queue.md`; Editors #27 only `CLAUDE.md` and `owner-rules.md`.
- EXPECTED: the same rule in all four repos, or a tracked row to get there.
- FIX: a queue row in #174's `queue.md` (lane 3, the owner's yes): carry O6 (lines 30 and 31 as fixed under F1, plus
  its `differences.json` entry) to Examples, Site and Editors. Files: `docs/superpowers/queue.md`.

### F3 (Important): the kit issue has no way upstream

- UNIT: `.claude/kit/differences.json` O6; retrospective L2.
- REQUIREMENT: owner 2026-12-08 16:20 UTC, "if it has issues, merge those upstream": a kit problem is fixed in
  `mcthaydt/claude-md-kit`.
- REASON: O6 and retrospective L2 both call the slice-end order a kit issue that "goes upstream", but no queue row,
  kit pull request or website note owns that step, so it is lost once #174 merges.
- EVIDENCE: `grep -i "upstream\|claude-md-kit" docs/superpowers/queue.md` at 0061b43: no row for O6.
- EXPECTED: a row naming the kit change (Slice end side by side, retrospective begun on the walk and design round
  audits, next slice planned meanwhile) and the kit site sync.
- FIX: one queue row in `docs/superpowers/queue.md`. Files: that one.

### N1 (Nit): the pull request body is behind its head

- The body's "Not in this pull request" says the pass-line permission stays the owner's to give; 0061b43 adds it to
  `history.md` and `owner-rules.md`. "Checks run" names no commit. Fix: update both lines in the body.

## Not findings

- The CI stress-run lesson (three full browser runs on a CI change) is not a retry: it says so, and it finds flakes
  before `main` goes red. No clash with "Retries: none".
- `review` line 29 ("the first step of every slice's end") still holds: the walk starts first, beside the design round.
