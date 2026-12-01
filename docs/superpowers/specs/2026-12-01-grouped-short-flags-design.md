# Rule hooks read gh's and git's flags as gh and git do

Lane 3 (`.claude/`, the hooks). Security, top of the Framework queue ("the rule hooks miss gh's grouped short flags").
Kit bug, so it also goes upstream (owner, memory: kit `mcthaydt/claude-md-kit` and the kit pages in
`mcthaydt/McThayDT-Website`). Plan and build in one thread (Opus 5.5, medium), as the coordinator set it; the plan
audit (Opus 5.5, medium) and the one review (Fable 5.2, medium) are fresh threads. Base: `main` `b195ae7`, where
`rules.mjs` (sha256 `5ad6057c…`) and `rules.test.ts` (`db909996…`) are byte-identical in all four repos.

## The bug

`gh` parses flags with pflag. A word like `-iXPUT` is a group: bool flags, then at most one flag that takes a value,
whose value is the rest of the word, or the next word when the word ends there. `apiChecks` reads a short flag only
when the value flag leads the word (`/^(-[fFXHqtp])([\s\S]+)$/`), and lets every other `-…` word through as an unknown
bool. So:

```
gh api -X GET repos/AutomataFramework/AutomataFramework/pulls/1/merge -iXPUT -f merge_method=squash
```

reads to the hooks as a GET (a read, no gate) while gh sends `PUT` with `{"merge_method":"squash"}`: a squash merge
with no review that the hooks pass (exit 0 at `main` `752be1f`, coordinator's measure).

Measured here with gh 2.89.0 (`GH_DEBUG=api`, `--hostname nonexistent.invalid`, so nothing reached GitHub):

| Words | gh sent |
|---|---|
| `zen -X GET -iXPUT -f merge_method=squash` | `PUT`, body `{"merge_method":"squash"}` |
| `zen -X=PUT -iX POST -ifmerge_method=squash` | `POST`, body `{"merge_method":"squash"}` (last `-X` wins; `-X=PUT` is `PUT`) |
| `zen -X=PUT` | `PUT` |
| `zen -i=true -hX PUT` | nothing (help printed) |
| `zen -- -XPUT` | nothing ("accepts 1 arg(s), received 2") |

The same shape hides a repository in `gh pr`: `gh pr view 7 -cRo/sib` sent GraphQL variables
`{"owner":"o","repo":"sib"}` (measured the same way), while `values(…, '-R', '--repo')` finds no repo in `-cRo/sib`.
So `gh pr merge 7 --merge -dRo/sib` is judged against **this** repo's pull request 7 and its PASS, and merges the
sibling's unreviewed pull request 7. And a bool given a value hides a merge method: pflag reads `-s=true` as `--squash`,
which `shortFlag(args, 's')` misses, and `has(args, '--merge')` counts `--merge=false` as a merge, so
`gh pr merge 5 --merge=false -s=true` passes `mergeMethod` and squashes once the PASS is there.

## Outcome

The hooks read every short-flag word of `gh api`, `gh pr merge` and `gh pr ready` the way pflag does, so a method, a
field, a merge method or a repo hidden in a group is judged like the same flag written apart; and `git commit`'s `-n`
counts inside a group too; and a prefix of a git long option the hooks read (`--no-veri`, `--auth=`, `--mirr`,
`--squa`) is judged as the whole option, as git takes it. A group the hooks cannot
read (a letter gh does not have for that command, or a bool given `=value`) is refused as unreadable: gh itself fails
on an unknown letter, and nobody writes `-s=true` by hand, so nothing real is lost (fail closed, as #32 set).

Pattern: Adapter (normalization). One small parser turns a group into the words gh would see apart (`-iXPUT` becomes
`-i -X PUT`), from a flag table per command (Type Object: the letters that stand alone and the letters that take a
value). Every existing check (`values`, `has`, `shortFlag`, `withoutRepo`, the `apiChecks` loop) then runs unchanged on
the plain words, so no check learns pflag on its own.

## Design

**The parser.** `expandShort(words, dynamic, table)` returns `{ words, dynamic }` with the words spelled out as pflag
reads them, or `null` when one cannot be read. It walks left to right (plan audit 1, F3):
- a word after a bare `--`: positional to gh, copied as it is, with every word after it.
- a long flag (`--name` or `--name=v`): a name in `table.longBools` given `=v` is `null` (pflag reads `--undo=false`
  as off, and `has()` would read it as on; F2); a name in `table.longTakes` written without `=` takes the next word,
  which is copied as it is, whatever it looks like (`--jq -iXGET` is a jq query; F3). Otherwise copied.
- a single-dash word (`-a…`, not `-` alone), letter by letter after the dash:
  - a letter in `table.takes`: emitted as `-<letter>`, and it ends the word. The rest of the word is its value, after
    one leading `=` when more follows it (`-X=PUT` is `PUT`; `-X=` is `=`, as pflag gives). With nothing left, the next
    word is its value and is copied as it is (`-q -iXPUT` is a jq query `-iXPUT`; F3).
  - a letter in `table.bools`: emitted as `-<letter>`. Followed by `=` and more, it is a bool given a value: `null`.
  - any other letter: `null` (gh refuses an unknown flag).
- any other word: copied.

Each emitted word keeps the dynamic mark of the word it came from.

**The tables** (from `gh <cmd> --help`, gh 2.89.0; `-h`/`--help` is cobra's help, which sends nothing):

| Command | `bools` | `takes` | `longBools` | `longTakes` |
|---|---|---|---|---|
| `gh api` | `i h` | `f F X H q t p` | `--include --paginate --silent --slurp --verbose --help` | `--method --field --raw-field --header --input --jq --template --cache --preview --hostname` |
| `gh pr merge` | `d m r s h` | `A b F t R` | `--admin --auto --delete-branch --disable-auto --merge --rebase --squash --help` | `--author-email --body --body-file --match-head-commit --subject --repo` |
| `gh pr ready` | `h` | `R` | `--undo --help` | `--repo` |

**Where it runs.**
- `apiChecks`: the args are expanded first; `null` refuses as unreadable (`prFlow`). The short regex goes, and
  `API_VALUE_FLAGS` meets `-X`, `-f` and the rest as plain words.
- `bashChecks`, `gh pr`: the subcommand is the first word that is not a flag and does not follow a bare `-R`/`--repo`.
  cobra hands flags written before the subcommand to the subcommand (`gh pr -dm merge 5` is a merge; plan audit 1,
  F1), so when any word of the call is `merge` or `ready`, every word before the subcommand must be `-R <v>`,
  `-R<v>`, `--repo <v>` or `--repo=<v>`; any other flag word there refuses the call as unreadable (`prFlow`). For
  `merge` and `ready`, the words after the subcommand are then expanded with its table before `-R` is read and
  `withoutRepo` runs, so `-dRo/sib` names `o/sib` and is handed to that repo's hooks; `null` refuses (`prFlow`). So
  `--merge=false`, `--disable-auto=false` and `--undo=false` no longer read as on. Other `gh pr` subcommands
  (`create`, `edit`) keep today's reading: their body checks are the same in every repo; see "Not in scope".
- `git commit`'s `-n` (`--no-verify`, `bypassFlags`): git groups short flags too, and a letter that takes a value
  (`m F c C t`, and `S u` whose value is optional and only attached) takes the rest of the word. So `-n` counts when it
  comes before the first of those letters in a single-dash word (`-anm` and `-na` count; `-mn`, a message "n", and
  `-Sn`, a key id "n", do not). Today `commitChecks` only finds a bare `-n`. Measured with git 2.43.0 and a pre-commit
  hook that always fails: `git commit -qam x` was stopped, `git commit -qanm x` committed. `bypassFlags` is in observe
  mode in `rules.json`, so this shows as an observe note today and refuses once that check is enforced.
- **git's long-option prefixes** (folded in by the coordinator, same flag-reading area, one kit release). git takes
  any unique prefix of a long option; gh (pflag) does not (measured: `gh api zen --meth PUT` gives "unknown flag:
  --meth"). Measured with git 2.43.0 in throwaway repos: `git commit --no-veri` skipped a failing pre-commit hook,
  `git commit --auth="Bob <bob@example.com>" -m one` made Bob the author (the `identity` check reads only
  `--author`), `git commit --mess=two --amen` amended with subject "two", `git push --mirr origin` ran as `--mirror`
  (exit 0), and `git merge --squa HEAD` ran as `--squash`. `git push --forc` was refused by git itself ("ambiguous
  option: forc").
  Second Adapter, same shape as the gh one: `expandLong(words, table)` walks left to right and rewrites each `--x` or
  `--x=v` word, where `x` is a proper prefix of one or more of the table's guarded names and not itself a whole guarded
  name, to the first such name (`--auth=Bob` becomes `--author=Bob`, `--mirr` becomes `--mirror`). A prefix the table
  cannot settle to one name is a prefix git refuses too ("ambiguous option"), since every guarded name is a real
  option of that command, so taking the first refuses nothing git would run; a later table edit keeps that reason.
  Only words shaped `--[a-z][a-z-]*(=…)?` are touched, and nothing after a bare `--`. As in the gh parser, the word a
  value option takes is copied untouched (plan audit 1, F4): the word after one of the table's `takes` (an exact word
  such as `-m` or `--message`, after its own rewrite) or after a single-dash group that ends in one of its value
  letters with no letter before it that takes a value (`-am`, not `-Sm`), so `git commit -m --auth=x` reads `--auth=x`
  as the message. The tables are the long names a check reads today, and what takes a value:

  | Command | Guarded long names | `takes` (next word is a value) | value letters |
  |---|---|---|---|
  | `git commit` | `--no-verify --author --message --file --amend --all` | `-m -F -c -C -t --message --file --author --template --reuse-message --reedit-message --date --fixup --squash --cleanup --trailer --pathspec-from-file` | `m F c C t` (`S u` take only an attached value) |
  | `git push` | `--force --force-with-lease --force-if-includes --mirror --all --no-verify` | `-o --repo --receive-pack --exec --push-option` | `o` |
  | `git merge` | `--squash` | `-m -F -s -X --message --file --strategy --strategy-option --into-name --cleanup` | `m F s X` |
  | `git pull` | `--squash` | `-s -X --strategy --strategy-option --upload-pack --depth --shallow-since --shallow-exclude` | `s X` |

  `bashChecks` runs it on the words after the git subcommand, before `commitChecks`, `pushChecks` or the squash test.
  The same words then also go through the git short-flag reading above.

## Acceptance criteria

Each is a test in `.claude/hooks/rules.test.ts`, written first and seen failing on `main` `b195ae7` (the let-through
lines are there to show nothing real is refused; they pass on `main` too, except where noted). `pass` is a PASS on the
head, `none` no verdict, as the existing tests use them.

- AC1. `gh api` merge routes on this repo, refused: `gh api -X GET repos/o/r/pulls/5/merge -iXPUT -f
  merge_method=squash` (pass), `gh api repos/o/r/pulls/5/merge -X GET -iX PUT -f merge_method=squash` (pass),
  `gh api repos/o/r/pulls/5/merge -X GET -X=PUT -f merge_method=squash` (pass), `gh api -XPUT
  repos/o/r/pulls/5/merge -ifmerge_method=squash` (pass), `gh api -X GET repos/o/r/pulls/5/ccr/auto_merge -iXPUT -f
  merge_method=merge` (none), `gh api -X GET repos/o/r/pulls/5/merge -XGET -iXPUT -f merge_method=squash` (pass, the
  last `-X` wins), `gh api -X GET repos/o/r/pulls/5/ccr/ready_for_review -iXPOST` (none). The word a value flag takes is
  never read as flags (F3): refused `gh api repos/o/r/pulls/5/merge -X PUT -f merge_method=squash --jq -iXGET` (pass)
  and `gh api repos/o/r/pulls/5/merge -XPUT -f merge_method=squash -q -iXGET` (pass); let through
  `gh api repos/o/r/pulls/5 -X GET -q -iXPUT` (none).
- AC2. `gh api` groups the hooks cannot read, refused: `gh api repos/o/r/pulls/5/merge -iZXPUT -f
  merge_method=merge` (pass; `Z` is no gh api flag) and `gh api repos/o/r/pulls/5/merge -i=true -X PUT -f
  merge_method=merge` (pass; a bool given a value). Let through: `gh api -iXPUT repos/o/r/pulls/5/merge -f
  merge_method=merge` (pass), `gh api repos/o/r/pulls/5/merge -iXPUT -XGET -f merge_method=squash` (pass; gh sends a
  GET), `gh api repos/o/r/pulls/5 -iq .title` (none), `gh api -X GET search/issues -if q=x` (none).
- AC3. A sibling route in a group: `gh api -X GET repos/o/missing/pulls/1/merge -iXPUT -f merge_method=merge` is
  refused naming `o/missing` (no copy of it next to this repo), as the same call with `-X PUT` is today.
- AC4. `gh pr`, with a PASS on this repo's pull request 7, refused naming `o/missing`: `gh pr merge 7 --merge
  -dRo/missing` and `gh pr merge 7 -mdRo/missing` (today both are judged here and let through), and
  `gh pr merge 7 --merge -dR o/missing` (refused today too; kept as a guard). Refused (`mergeMethod` or unreadable),
  with a PASS on 5: `gh pr merge 5 --merge=false -s=true` (let through today), `gh pr merge 5 -ds=true`,
  `gh pr merge 5 --merge --squash=false`, `gh pr merge 5 -mZ` (`Z` is no gh pr merge flag). Let through, with the
  PASS: `gh pr merge 5 -dm`, `gh pr merge 5 -m -tTitle`, `gh pr merge 5 --merge -Ro/r` (this repo's own slug).
- AC4a. `gh pr` flags before the subcommand and long bools given a value (F1, F2), refused with no PASS on 5 (all let
  through on `main`): `gh pr -dm merge 5`, `gh pr --squash=true merge 5`, `gh pr -s=true merge 5`,
  `gh pr -h=false ready 5`, `gh pr merge 5 --squash --disable-auto=false`, `gh pr ready 5 --undo=false`; refused with
  a PASS on this repo's 7: `gh pr -dRo/missing merge 7 --merge` (unreadable, so it never reaches the handoff). Let
  through: `gh pr -R o/r merge 5 --merge` and `gh pr --repo=o/r ready 5`, with the PASS on 5.
- AC4b. `git commit` (with `bypassFlags` enforced, as the test config sets every mode): refused `git commit -anm
  "x\n\nChecked: lint"` and `git commit -na -m "x\n\nChecked: lint"` (both let through today); let through
  `git commit -am "x\n\nChecked: lint"` and `git commit -Sn -m "x\n\nChecked: lint"` (`n` is the key id), all as Ann.
- AC4c. git long-option prefixes (modes as the test config sets them, all enforced), refused: `git commit --no-veri -m
  "x\n\nChecked: lint"` (as Ann), `git commit --auth="Bob <bob@example.com>" -m "x\n\nChecked: lint"` (as Ann; the
  identity check), `git push --mirr origin`, `git push --force-w origin feature`, `git merge --squa main`,
  `git pull --squ origin main`; all are let through on `main`. Let through: `git push origin feature`,
  `git merge --no-ff main`, `git commit -m "--auth is a word\n\nChecked: lint"` and `git commit -m "--auth=x\n\nChecked: lint"` as Ann
  (messages, not options; F4),
  and `git commit --mess="x\n\nChecked: lint"` as Ann (refused on `main`, where the hooks find no message to read).
- AC5. Every test that passes on `main` passes unchanged (`bun test ./.claude/hooks/`), `rules.mjs --check` exits 0,
  and `rules.mjs` and `rules.test.ts` are byte-identical in all four repos (sha256 in each PR body).
- AC6. Verify, like a person, in this cloud container from `/home/user/automataframework`: the real hook, fed (not
  run) the bug's own command on an open Framework pull request, `gh api -X GET
  repos/AutomataFramework/AutomataFramework/pulls/<n>/merge -iXPUT -f merge_method=squash`, exits 2 naming
  `mergeMethod`; fed `gh api repos/AutomataFramework/AutomataFramework/pulls/<n> -iq .title`, exits 0. The PR body
  names the commit the walk ran at.

## Plan

| # | Unit | Waits on | Files | Output | Check |
|---|---|---|---|---|---|
| 1 | Tests first | plan audit PASS, spec merged | `rules.test.ts` (Framework) | failing tests | AC1-AC4c fail on `main` where noted |
| 2 | Parser, its uses and the commit `-n` | 1 | `rules.mjs` (Framework) | the change | AC1-AC5 pass, AC6 run |
| 3 | Copy to Examples, Editors, Site | 2 | the same two files | byte-identical copies | AC5 in each, CI green |
| 4 | Review | 3 | none | one review over all four PRs | PASS |
| 5 | Merge | 4, CI green | none | merged, read back | `main` green |
| 6a | Upstream source | 5 | `mcthaydt/McThayDT-Website`: `content/kits/hooks/{rules.mjs,rules.test.ts}` copied from Framework; `content/kits/versions.json` base bumped; `npm run kit:build` regenerates `dist/kit/`; the shipped hook case count in `tests/unit/kit-build.test.ts` raised by the cases added | one PR, as #115 did | `npm run check`, `npm test`, `npm run kit:build`; sha256 of the two files in `content/kits/hooks/` and each `dist/kit/**/hooks/` equals Framework's |
| 6b | Upstream kit | 6a merged | `mcthaydt/claude-md-kit`: the `dist/kit/` files of 6a, as kit #10 did | one PR | the same sha256; its own CI |

One PR per repo, one reviewer over the four AutomataFramework PRs (as for #32 and the sibling-repo hooks); the upstream
PRs copy reviewed files byte for byte and carry their sha256. Upstream bases are read when 6a starts: if the kit's
`rules.mjs` is not Framework `main`'s `5ad6057c…`, the difference is reported before anything is copied. The owner
tags one kit release after this and the read-only allow rules both land upstream (owner, 20:26 UTC); this thread tells
the coordinator when 6b merges.

## Reaches

Graphify (Framework, index `1899fb5`): `apiChecks` has one caller, `bashChecks`; `rules.mjs` has no importers but
`rules.test.ts` (weak link, name stem); it runs as the hook command in `.claude/settings.json` and from `launch.mjs`.
Changed: `apiChecks`, the `gh pr` branch of `bashChecks`, the `-n` test in `commitChecks`, the git branch of `bashChecks`, two new exported functions. Every Bash call of every session in
all four repos passes through it. No product code, journeys or screens.

## Not in scope

- The two settings items the coordinator offered to bundle: `--hostname` asking only behind `-X GET`, and `%2e%2e` not
  matching the `..` ask (read-allow-rules implementation audit 1, findings 2 and 3). They live in
  `.claude/settings.json` and `permissions.test.ts`, not in `rules.mjs`, so they stay their own item.
- Prefixes of git options the hooks do not read today (`--delete`, `--signoff` and the rest): the table is exactly the
  names a check reads, so it grows when a check does.
- Grouped flags in `gh pr create`/`gh pr edit` (their body checks are the same in every repo), the extra GraphQL
  mutations, the self-PASS item, `bash -c`, `xargs`, and the other queued parser gaps.
