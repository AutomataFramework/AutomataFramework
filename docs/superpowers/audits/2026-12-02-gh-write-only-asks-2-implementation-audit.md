# gh write-only ask rules: implementation audit 2 (recheck of the fix)

- Current task: recheck of finding 1 from audit 1 (Framework #64, Examples #45, Editors #21, Site #149).
- Last commit: this file only, on `claude/project-thread-w689nx` (Framework), written 2026-12-02 00:44 UTC.
- Next step: none for the reviewer; the builder merges.
- Open decisions: none.

Reviewer: Fable 5.2, medium, the same thread as audit 1. Only the fix diff was read.

## Verdict

| Pull request | Head | Verdict |
|---|---|---|
| Framework #64 | 67b36f2 | PASS |
| Examples #45 | c62527c | PASS |
| Editors #21 | a9b74d9 | PASS |
| Site #149 | 5a9715e | PASS |

Finding 1 is fixed. No new finding.

## What was checked

- **Fix diff, read in full on Framework (62e8fa0 to 67b36f2).** One ask added, `Bash(gh api * -ii*)`, right after
  `Bash(gh api * -iX*)`, in `.claude/settings.json` and in the list the test pins; the six commands of finding 1
  added to the "still ask" test; one comment line. Nothing else moved: 9 lines added, none removed.
- **Same files in all four.** Git blob ids are equal at the four heads: `settings.json` b232675,
  `permissions.test.ts` 933072e. Each fix is one commit by McThayDT with a `Checked:` line.
- **Unit test.** `bun test ./.claude/hooks/permissions.test.ts` on 67b36f2: 7 pass, 0 fail, 109 expects.
- **Real matcher, harness only** (`claude` 2.1.334, stub `gh`, the head's `permissions` block, 14 runs). Asked:
  the six commands of finding 1, plus `"-ii"XDELETE`, `-i""iXDELETE`, `-i -iXDELETE` and `-i -if name=x` on a
  ruleset. Ran with no prompt: `…/AutomataFrameworkSite/rulesets`, `…/AutomataFrameworkEditors/rulesets -i`, the
  auto-merge PUT and a plain comment.
- **Is ` -ii` enough?** Yes. `gh api --help` lists eight one-letter flags (`-F -H -i -q -X -p -f -t`); only `-i`
  takes no value, so a group in front of a method or field flag can only be `-i` repeated. A lone `-iX`, `-if` or
  `-iF` was already covered. Cobra's own `-h`, if `gh` accepts it in a group, prints help and sends nothing.
- **CI.** Every check run completed with success at the four heads (Framework 19, Examples 10, Editors 6, Site 8 and
  one skipped).

## Still open from audit 1

Nits 2 and 3 and Pre-existing 4, 5 and 6 are unchanged and do not block: text that holds a guarded path still asks;
a percent-encoded path letter, archive and rename, and workflow dispatch and webhooks never asked. They go to the
queue. The fresh-cloud-session read-back in the body is still to do after the merge.
