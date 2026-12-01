Task: the one lane 3 review of the grouped-short-flags hook fix (Framework #56, Examples #42, Editors #20, Site #146).
Last commit: none of mine on the builders' branches; this file is the only thing this review writes.
Next step: the builder fixes finding 1, then messages this reviewer, who rereads only the fix diff.
Open decisions: none for the owner. The coordinator decides whether findings 3 and 4 ride in this fix round.

# Grouped short flags: implementation audit 1

**7265092 FAIL: 1 important** (2 pre-existing, 1 nit). Reviewer: Fable 5.2, medium. Written 2026-12-01 21:38 UTC.

Spec: `docs/superpowers/specs/2026-12-01-grouped-short-flags-design.md` (plan audit 2 PASS at 068e696).
`REVIEW.md`, `owner-rules.md` and the feature map were read from `main` (2988bbe when the review began).

## What was examined

| Repo | Pull request | Head | `rules.mjs` sha256 | `rules.test.ts` sha256 |
|---|---|---|---|---|
| Framework | #56 | 7265092 (tests be96fed, fix 53a1dcd) | `6c1814d2…f0033a` | `8625c017…0ee9ed` |
| Examples | #42 | 781e291 | same | same |
| Editors | #20 | c066967 | same | same |
| Site | #146 | dd80c96 | same | same |

Hashes measured with `git show <head>:<file> | sha256sum` in each repo; the full values are
`6c1814d27b80bc2ce842a21f7c851d4ba5ebd18369aca4f64ffe7a3537f0033a` and
`8625c017819aad932b3014e2e84db1dc2160bdcf95dc4407ca04a17a580ee9ed`, as the pull request bodies say. Each diff
touches only those two files (149 insertions, 6 deletions). Framework's diff was read in full; the other three were
verified by hash.

## What ran

- `bun test ./.claude/hooks/` at 7265092: 75 pass, 0 fail (481 expects).
- CI on 7265092: every check run completed with success (read from the check-runs API).
- Every commit on the four heads is authored and committed by McThayDT, carries a `Checked:` line and no attribution
  line. The body of #56 has `## Lane`, `## Acceptance criteria`, `## Reaches` and ends with the owner line.
- Graphify (Framework index 1899fb5, Examples index ce98603): `apiChecks` and `commitChecks` each have one caller,
  `bashChecks`; `rules.mjs` has no importer but its test. `## Reaches` is complete. `rules.test.ts` only gains tests;
  no test was changed or deleted.
- The real hook (`node .claude/hooks/rules.mjs`, fed `PreToolUse` JSON, nothing run) at `main` 2988bbe and at
  7265092, 81 commands, with pull request 56 (open, no verdict) as the target. gh 2.89.0, git 2.43.0.

### The coordinator's list (R refused, O observe note, P passes)

| Command | main | 7265092 |
|---|---|---|
| `gh api -X GET …/pulls/56/merge -iXPUT -f merge_method=squash` | P | R mergeMethod, prFlow |
| `gh api …/pulls/56/merge -X GET -X PUT -f merge_method=squash` (last `-X` wins) | R | R |
| `gh api …/pulls/56/merge -XGET -iXPUT -f merge_method=squash` | P | R |
| `gh api …/pulls/56/merge -X PUT -f merge_method=squash -X GET` (gh sends a GET) | P | P |
| `gh api …/pulls/56/merge -X PUT -f merge_method=squash --jq -iXGET` (value word not split) | R | R |
| `gh api …/pulls/56 -X GET -q -iXPUT` (a jq query, a read) | P | P |
| `gh api -X GET …/pulls/56/ccr/ready_for_review -iXPOST` | P | R prFlow |
| `gh pr -dm merge 56` | P | R prFlow |
| `gh pr -s=true merge 56` | P | R prFlow |
| `gh pr merge 56 --squash --disable-auto=false` and `--merge --disable-auto=false` | P | R prFlow |
| `gh pr ready 56 --undo=false` | P | R prFlow |
| `git commit -qanm …` | P | O bypassFlags |
| `git commit --no-veri -m …` | P | O bypassFlags |
| `git commit --auth="Bob <bob@example.com>" -m …` | P | R identity |
| `git commit --amen` (HEAD's message is read) | O checked | P |
| `git push --mirr origin` | P | R forcePush |
| `git merge --squa main`, `git pull --squ origin main` | P | R mergeMethod |

`bypassFlags` is in observe mode by design, so the two `--no-verify` spellings show as observe notes. Also refused
at 7265092: `-iZXPUT`, `-i=true`, `-X=PUT`, `-if=merge_method=squash -iX=PUT`, the endpoint after `--`,
`gh pr merge 56 -ds=true`, `-mZ`, `-ms`, `-dR<sibling>`, `gh pr --squash merge 56`, `git push --force-w`,
`--forc`, `-o ci.skip --mirr`, `git merge -m "x" --sq main`.

### Normal commands

All 28 pass clean on both sides: reads (`gh api …/pulls/56`, `-iq .title`, `--jq`, `--paginate --slurp`,
`-X GET search/issues -f q=…`, a header, GraphQL `viewer`), a comment post, auto-merge off (`-X DELETE`),
`gh pr view`, `list`, `ready --undo`, `merge --disable-auto`, `gh pr -R … view`, `git status`, `log -n 5`, `fetch`,
`push -u origin <branch>`, `merge --no-edit FETCH_HEAD`, `merge --no-ff`, `pull origin <branch>`, and commits with
`-m`, `-am`, `-qam`, `--mess=`, a message that starts `--auth=x`, and `-F -` with a heredoc. The plain forbidden
spellings (`push HEAD:main`, `push --force`, `merge --squash`, `gh pr merge --squash`, an unreviewed merge or ready)
are still refused.

### The tables against the real tools

Every option under `takes` in `GIT_FLAGS` (40 of them) was run as `git <cmd> <opt> --zzz-probe`: git took the next
word as the value each time. gh does not fold `_` into `-` and takes no long prefix (`--delete_branch` and `--meth`
are unknown flags). The gh tables match `gh api --help`, `gh pr merge --help` and `gh pr ready --help`.

## Findings

### 1. `git merge` and `git pull`: a group that starts with `-S` (or `-o` for pull) hides `--squa`

UNIT: `.claude/hooks/rules.mjs`, `GIT_FLAGS.merge` and `GIT_FLAGS.pull`.
TAG: Important.
REQUIREMENT: the spec's design for `expandLong`: the next word is a value only after "a single-dash group that ends
in one of its value letters with no letter before it that takes a value (`-am`, not `-Sm`)"; and the Outcome: a
prefix of `--squash` "is judged as the whole option, as git takes it".
REASON: only `commit` lists letters whose value is the rest of the word (`optional: 'Su'`). For `merge` and `pull`
the hook reads `-Sm` as "-S, then -m taking the next word", so it copies `--squa` untouched as a message. git reads
`-Sm` as "sign with key m" and then takes `--squa` as `--squash`.
EVIDENCE: the real hook at 7265092 exits 0 on `git merge -Sm --squa main`, `git merge -Ss --squa main`,
`git pull -Ss --squ origin main` and `git pull -os --squ origin main`. Real git 2.43.0 in a throwaway repo, for each
of the four: exit 0, no new commit, the side branch's file staged (a squash). In `git pull`, `-o` (server option)
and `-j` (jobs) take the rest of the word, and `-r` and `-S` take an attached value.
EXPECTED: all four refused with `mergeMethod`, as `git merge --squa main` is.
FIX: give `merge` `optional: 'S'` and `pull` `optional: 'Srjo'` (letters after which the rest of the word is a
value, so the group does not take the next word), and add the four commands to the AC4c test's refused list. Files:
`rules.mjs` and `rules.test.ts` only, copied byte for byte to the other three repos.

### 2. `git commit`'s `-n` test also reads message words

UNIT: `.claude/hooks/rules.mjs`, `commitChecks`, the `-n` test.
TAG: Nit (the builder is in this file for finding 1, so it is fixed now).
REQUIREMENT: the spec, AC4b design: `-n` counts "in a single-dash word", meaning an option word.
REASON: `/^-[^-mFcCtSu]*n/` runs over every word, values included, so a message paragraph that starts with a bullet
is read as `--no-verify`.
EVIDENCE: the real hook at 7265092 writes a `bypassFlags` observe note for
`git commit -m "Subject" -m "- did one thing\n\nChecked: lint"` and for `git commit -m "- one\n\nChecked: lint"`;
`main` passes both clean. It only notes today; it would refuse these once `bypassFlags` is enforced.
EXPECTED: both pass clean.
FIX: skip the words `expandLong` already knows are values (the word after a `takes` word or after a group that ends
in a value letter) when looking for `-n`; add both commands to the AC4b test's let-through list. Same two files.

### 3. A flag written before `api` or `pr` passes every gh check

UNIT: `.claude/hooks/rules.mjs`, `bashChecks`, `w[1] === 'api'` and `w[1] === 'pr'`.
TAG: Pre-existing (the same on `main`; the spec only covers flags between `pr` and its subcommand).
REQUIREMENT: Identity ("never a squash") and the merge gate.
REASON: the hook looks for `api` or `pr` only as the first word after `gh`. cobra hands flags written before them
to the subcommand, as it does one level down.
EVIDENCE: the real hook exits 0 at `main` and at 7265092 on
`gh -XPUT api repos/AutomataFramework/AutomataFramework/pulls/56/merge -f merge_method=squash`, the same with
`-X PUT`, `gh -sd pr merge 56` and `gh --squash=true pr merge 56`. Real gh 2.89.0 against a host that does not exist:
`gh -X PUT api zen -f merge_method=squash` sent `PUT /api/v3/zen` with body `"merge_method": "squash"`;
`gh -sm pr merge 5` answered with `gh pr merge`'s own "only one of --merge, --rebase, or --squash", so merge read both
letters. This is as open as the bug this pull request fixes: an unreviewed squash merge.
EXPECTED: refused as unreadable, like `gh pr -dm merge 56`.
FIX: in `bashChecks`, when the first word after `gh` starts with `-`, refuse with `prFlow` (the hooks cannot read a
flag written before the gh command). One test with the four commands. Queue it at the top; it is small enough to
ride in this fix round if the coordinator widens the brief.

### 4. In `gh pr merge`, the word a value flag takes is still read as a flag

UNIT: `.claude/hooks/rules.mjs`, the `gh pr` branch of `bashChecks` (`has`, `shortFlag`, `values` over all words).
TAG: Pre-existing (the same on `main`; the spec's "never read as flags" criteria are for `gh api`).
REQUIREMENT: Identity ("never a squash") and the merge gate.
REASON: `expandShort` copies a value word untouched, but the `gh pr` checks that follow do not know which words are
values, so a title or body of `--disable-auto` turns the gate off, and a title of `--repo=<this repo>` moves the
judging here.
EVIDENCE: the real hook exits 0 at `main` and at 7265092 on `gh pr merge 56 --squash -t --disable-auto` and on
`gh pr merge 56 --merge --subject --disable-auto`, with no verdict on 56. Real gh: `gh pr merge 5 --squash -t --help`
prints no help and goes to the network, so the word after `-t` is the title. And
`gh pr merge 56 --merge -R o/sib -t --repo=AutomataFramework/AutomataFramework` is judged against this repo's 56
(refused only for want of a PASS here) while gh would merge `o/sib`'s 56.
EXPECTED: all three refused or judged as gh reads them.
FIX: have `expandShort` return which words are values, and drop them before `has`, `shortFlag`, `values` and
`withoutRepo` read the `gh pr merge` and `ready` words. A test with the three commands. Queue it at the top with
finding 3.

## Verdict

**7265092 FAIL: 1 important.** The fix does what the spec's criteria ask: every bypass on the coordinator's list is
refused, the four copies are byte-identical, and normal commands pass. Finding 1 is a hole in what this change adds
and has a two-line fix. Findings 3 and 4 were open before this change and stay open after it; they do not block, but
they are the same size of hole as the one being closed, so they should not wait long.
