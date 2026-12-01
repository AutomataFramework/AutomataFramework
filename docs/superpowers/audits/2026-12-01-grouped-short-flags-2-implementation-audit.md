Task: the recheck of the fixes to implementation audit 1 (Framework #56, Examples #42, Editors #20, Site #146).
Last commit: none of mine on the builders' branches; this file is the only thing this recheck writes.
Next step: none for this reviewer. The builder marks ready and merges once CI is green.
Open decisions: none.

# Grouped short flags: implementation audit 2 (the fix only)

**2f09c48 PASS.** Reviewer: Fable 5.2, medium (the same reviewer as audit 1). Written 2026-12-01 21:58 UTC.

Read: `git diff 7265092 2f09c48 -- .claude` in Framework (the only other change is audit 1's own file, commit
dc47c42, alone). The other three were verified by hash.

| Repo | Pull request | Head | `rules.mjs` sha256 | `rules.test.ts` sha256 |
|---|---|---|---|---|
| Framework | #56 | 2f09c48 | `f03ed75a3d95e3ced17ade0465058603741475a582c534d5eeccea4500478581` | `90f79b70d594ed8e562632bf937f2eceba1198a4f945943ca9b8115da90bf523` |
| Examples | #42 | 2aafefd | same | same |
| Editors | #20 | ec6d0bd | same | same |
| Site | #146 | fe81ad7 | same | same |

## What ran

- `bun test ./.claude/hooks/` at 2f09c48: 76 pass, 0 fail (501 expects). The test file only gains cases.
- The real hook, fed 100 commands at 7265092 and at 2f09c48 (pull request 56 as the target), plus two sibling probes.
- Real git 2.43.0 in a throwaway clone for the new `pull` table.
- CI on 2f09c48 when this was written: every check run finished with success except `browser`, still running.
- New commits are by McThayDT with a `Checked:` line and no attribution line; the body of #56 ends with the owner
  line and names the added criteria (AC7, AC8).

## Each finding

1. **Fixed.** `merge` has `optional: 'S'`; `pull` has `letters: 'sXo'`, `optional: 'Srj'`. The hook now refuses
   (`mergeMethod`) `git merge -Sm --squa main`, `git merge -Ss --squa main`, `git pull -Ss --squ origin main` and
   `git pull -os --squ origin main`; all four passed at 7265092. Also refused: `git pull -rs --squ`, `-js --squ`,
   `git merge -Xours --squa`, `-ms --squa`. Still let through, rightly: `git merge -m --squa main`, `-qm --squa`
   (a message) and `git pull -o --squ origin side` (real git took `--squ` as the server option and made a merge
   commit with two parents). Real git refuses `-j --squ` ("expects a numerical value") and `-rs` ("invalid value
   for '--rebase'"), so reading both as attached-only refuses nothing git would run.
2. **Fixed.** `expandLong` returns the option words apart from value words, and the `-n` and `--no-verify` tests read
   only those. `git commit -m "Subject" -m "- did one thing…"` and `-m "- one…"` pass clean (both got a
   `bypassFlags` note at 7265092); `-qanm`, `--no-veri` and `-ma --no-veri` still get the note. A `-n` after a bare
   `--` now passes, which is right: git reads it as a path.
3. **Fixed.** A flag as the first word after `gh`, with any plain word after it, is refused (`prFlow`):
   `gh -XPUT api …/pulls/56/merge -f merge_method=squash`, `gh -X PUT api …`, `gh -s pr merge 56`,
   `gh -sd pr merge 56`, `gh --squash=true pr merge 56`, `gh -R <repo> pr merge 56 --squash`. All passed at 7265092.
   `gh --version` and `gh --help` pass.
4. **Fixed.** For `gh pr merge` and `ready`, every value flag and its word are dropped before the checks read the
   words, except `-R`/`--repo`. Refused now: `gh pr merge 56 --squash -t --disable-auto`, `-b --disable-auto`,
   `-t--disable-auto`, `--merge --subject --disable-auto` (it meets the gate). A title of `--repo=<this repo>` no
   longer moves the judging: with `-R AutomataFramework/AutomataFrameworkExamples` before it the call is handed to
   that repo ("No copy of … sits next to this repo" from the scratch checkout), and with no `-R` it is judged here.

## Nothing new found

The 28 normal commands of audit 1 pass clean at 2f09c48, the coordinator's list gives the same answers as at
7265092, and the plain forbidden spellings are still refused. Two of my 100 expectations were wrong, not the hook:
`gh pr merge 56 --merge -R o/sib -t --repo=…` passes because `o` is another owner, whose repos these hooks do not
gate (as before this change), and the `-n` after `--` above.

## Verdict

**2f09c48 PASS** (Examples 2aafefd, Editors ec6d0bd, Site fe81ad7: the same two files, byte for byte).
