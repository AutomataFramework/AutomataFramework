# Sibling-repo hooks: implementation audit 2 (recheck of the fixes)

Current task: recheck of the fix diff for audit 1's five Important findings.
Last commit: none by the reviewer (this file sits in the project files; the reviewer may push only to its own branch).
Next step: none for the reviewer. The builder marks ready and queues the merges once CI is green on each head.
Open decisions: none.

Verdict: **PASS.** Written 2026-12-01T19:44Z (`date -u`). Reviewer: Fable 5.2, medium, the same as audit 1.

## What was examined

- Only the fix diff: Examples #37 `5c304ef..e7c4dd0` (`rules.mjs` +21 −10, `rules.test.ts` +12 −2), read in full.
- Matched by sha256, all five files equal in all four heads: Framework #44 `d0e2eeb`, Examples #37 `e7c4dd0`,
  Editors #17 `b9ad686`, Site #143 `97f8b27`. `rules.mjs` `5ad6057c35127dcf`, `launch.mjs` `b7984ee0094f6262`,
  `rules.test.ts` `db909996b67b8eed`, `permissions.test.ts` `58be9e010760b8c4`, `settings.json` `92dcfdca30985b7e`.
  Each fix commit touches only `rules.mjs` and `rules.test.ts`. Framework also carries `874ead3`, which adds audit 1
  alone, byte-identical to the reviewer's file.
- Ran at `e7c4dd0`: `bun test ./.claude/hooks/` 70 pass, 0 fail, 390 expects (374 before); `rules.mjs --check` exit 0;
  29 probe commands through the real hook in the tests' throwaway repo pair. The probe file was deleted after.
- Commits authored and committed by McThayDT with a `Checked:` line; each body ends "Requested by **McThayDT**".

## The five findings

1. **Fixed.** `-C` moves the folder only for `env`. `sudo -C 3 git push -f origin main`, `sudo -C 3 gh pr merge 7
   --squash` and `sudo -C 3 gh pr merge 7 --merge -R o/sib` (no sibling PASS) exit 2. Both are in the AC9 test.
2. **Fixed.** `command -v git`, `command -v gh >/dev/null && echo ok` and `time -v git status` exit 0; an unknown option
   is refused only for `env`, `sudo`, `exec`, `nice`, `timeout` (`env --bogus git push …` and `nice -5 git push -f …`
   still exit 2). What follows `command` or `time` is still judged: `command -p git push -f origin x`, `command -x git
   push -f origin x`, `time -p gh pr merge 7 --merge -R o/sib` and `nohup -x gh pr merge 7 --merge -R o/sib` exit 2.
3. **Fixed.** With no PASS on the sibling, `gh pr -R o/sib merge 7 --merge`, `--repo o/sib`, `--repo=o/sib`,
   `-Ro/sib`, `gh pr -R o/sib ready 7` and `gh pr -R o/missing merge 7 --merge` exit 2; `gh pr -R o/r merge 7 --squash`
   (own repo) exits 2. Controls with the right PASS exit 0. Both spellings are in the AC2 test.
4. **Fixed.** A sibling whose hook is `process.exit(2)` now refuses: "the rule hooks of `<dir>` refused this call."
   In the AC6 test.
5. **Fixed.** Each of the four bodies lists the five hashes above, equal to the pushed files (measured).

Nit 1 (a number-less `gh pr merge` from a hookless folder) is now refused, with a test. Nit 2 uses `Object.hasOwn`.

## New, not blocking

**Nit 3. `rules.mjs` `withoutRepo`.** It drops any word that follows `-R`, even when that `-R` is another option's
value, so `gh pr merge --merge -t -R 5` (a subject of "-R") hides the number and the gate reads the current branch's
pull request. Read from the code, not run; it needs a deliberately odd command. Fix when next touched: strip `-R` only
where it stands before the subcommand.

**Nit 4.** An unknown option of `time` or `command` that takes a value (`time -f FMT git push -f`, GNU `time`) leaves
its value as the first word, so the command after it is not judged. The same on `main`; the shell's own `time` takes
only `-p`.

Pre-existing 1 to 5 of audit 1 stand as written. Plan unit 7 stays held until the cloud setup script runs the real
launcher.

## CI when read (19:44Z)

Framework `d0e2eeb`: green, `browser` still running. Examples `e7c4dd0`: green. Site `97f8b27`: green, `quick
journeys` still running. Editors `b9ad686`: two runs on the head, one green and one with `gate` failed after `checks
(test)` was cancelled. The builder reads that run before queueing the merge; no job is rerun to get green.
