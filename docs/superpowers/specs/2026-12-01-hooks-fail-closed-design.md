# Rule hooks fail closed

Lane 3 (`.claude/`). Owner's word: decision card "Fix both after #27 merges" (2026-12-01); #27 merged as 2a1944d.
Plan written by the builder thread (Opus 5.5, medium), not a separate Fable plan session: the coordinator put plan
and build in one thread. The plan audit and the review are fresh threads.

## Outcome

Two holes found by the Graphify bot on PR #27 are closed in all four repos (Framework, Examples, Editors, Site), whose
`.claude/hooks/` files are byte-identical today (md5 of `rules.mjs` 86a2dd44…, `launch.mjs` 35010f5b…, `rules.test.ts`
7aa0d6cf… in each).

1. **P1, `launch.mjs` 57-63.** The launcher exits 0 when a repo's `rules.mjs` fails to start, crashes, is killed or
   exits with anything but 0 or 2, so the tool call goes ahead unchecked.
2. **P2, `rules.mjs` `bashChecks` 321-326.** `Q='mutation { mergePullRequest … }'; gh api graphql -f query="$Q"`
   passes: the parser keeps `$Q` as text, so the mutation name is never seen and `gateChecks` never runs. Found on the
   way, same hole: the GraphQL test reads only `args[0]`, so `gh api -f query='mutation { mergePullRequest … }' graphql`
   passes too, and a REST write whose endpoint is a variable (`gh api -X PUT "$URL"`) is never matched.

Pattern: fail-safe defaults (Saltzer and Schroeder): what the hook cannot run or cannot read is refused, never let
through.

## Acceptance criteria

Each is a test in `.claude/hooks/rules.test.ts`, written first and seen failing on today's code.

Launcher (P1):
- AC1. A repo whose `rules.mjs` exits 1 (or throws): the launcher exits 2, and stderr names the repo and says the
  hooks could not run and to report it. On `PreToolUse` it also says the call is refused; on events that cannot stop a
  call (`SessionStart`, `PostToolUse`) it does not claim that (audit 1, finding 4).
- AC2. A repo hook killed by a signal: the launcher exits 2.
- AC3. A repo hook that runs past the launcher's time limit is stopped and the launcher exits 2. The limit is
  25 000 ms (under the 30 s the user settings give the launcher), shared across the repos one call runs;
  `KIT_RULES_TIMEOUT_MS` sets it so the test runs in about a second.
- AC4. On `Stop` with `stop_hook_active: true`, a broken repo hook gives exit 0 and a `systemMessage` saying the hooks
  could not run, so a broken hook cannot trap the session in a stop loop. On `Stop` without it, exit 2.
- AC5. The launcher tests that pass today still pass unchanged (0 for a clean call, 2 for a refused one). A throw
  inside the launcher itself also ends in 2 (0 plus `systemMessage` on a held `Stop`), never 1 (audit 1, finding 5).

`gh api` (P2). A merge, auto-merge or mark-ready sent through `gh api` meets the same enforced checks as `gh pr`,
whatever `bypassFlags` is set to (audit 1, finding 1). AC6-AC10 hold in a repo whose `bypassFlags` is enforce (the
tests' `config()`); AC13 holds with this repo's real `rules.json` modes:
- AC6. `Q='mutation { mergePullRequest(…) … }'; gh api graphql -f query="$Q"` is refused.
- AC7. Refused: `-f query="$(cat q.graphql)"`, `` -f query="`cat q.graphql`" ``, `-F query=@q.graphql` where the
  file holds `mergePullRequest`, `-F query=@missing.graphql`, `--input -` with a heredoc that holds it,
  `gh api graphql $ARGS`, stdin from a pipe or a redirect (`cat q.json | gh api graphql --input -`,
  `gh api graphql --input - < q.json`, `printf '%s' "$Q" | gh api graphql -F query=@-`), and an `--input` body whose
  JSON spells the name with `\u` escapes. Let through: `-F query=@q.graphql` where the file holds only a read query,
  and `--input -` with a quoted heredoc whose JSON `query` is a read query (audit 1, findings 2 and 3).
- AC8. `gh api -f query='mutation { mergePullRequest … }' graphql` (flags before the endpoint) is refused.
- AC9. Let through: `gh api graphql -f query='query($o: String!) { repositoryOwner(login: $o) { id } }' -F o="$OWNER"`
  (a GraphQL variable in single quotes is text, and a shell variable in a field other than `query` cannot name an
  operation).
- AC10. `gh api -X PUT "$URL"` and `gh api "$URL" -f a=b` (a write to an endpoint the hook cannot read) are refused;
  `gh api "$URL"` (a read) is let through.
- AC11. The existing `mergeMethod` cases (REST merge, literal GraphQL merge refused; literal read query let through)
  still pass.
- AC13. With this repo's real modes (`bypassFlags` observe, `prFlow` and `mergeMethod` enforce): a GraphQL
  `mergePullRequest`, `enablePullRequestAutoMerge` or `markPullRequestReadyForReview`, literal or unreadable, is
  refused; `gh api -X PUT repos/o/r/pulls/5/merge -f merge_method=merge` and
  `gh api -X PUT repos/o/r/pulls/5/ccr/auto_merge -f merge_method=merge` are refused with no PASS on the head and let
  through with one; `-f merge_method=squash` (or none, or a variable) is refused; `gh api -X POST
  repos/o/r/pulls/5/ccr/ready_for_review` is refused with no PASS and let through with one;
  `U=repos/o/r/pulls/5/merge; gh api -X PUT "$U" -f merge_method=merge` is refused even with a PASS.

Everywhere:
- AC12. `rules.mjs`, `launch.mjs` and `rules.test.ts` stay byte-identical across the four repos; each repo's hook
  tests, lint and typecheck pass; `rules.json` modes are not touched (`bypassFlags` stays observe, the owner's choice).

## Boundaries

- Only `.claude/hooks/launch.mjs`, `.claude/hooks/rules.mjs` and `.claude/hooks/rules.test.ts`, in each repo.
- No change to `rules.json`, `settings.json`, `CLAUDE.md` or the skills.
- Not a full shell: `eval`, `sh -c`, `bash -c`, `xargs`, `gh` called by a full path, and a file written earlier in
  the same command (judged as it was before the command ran) are still not read. Listed below for the owner, not
  fixed here.
- The upstream kit (`mcthaydt/claude-md-kit`) is outside this session's GitHub access: the builder leaves a patch
  in the project files for the owner to propose there.

## Plan

| Unit | Waits on | Files | Output | Check |
|---|---|---|---|---|
| U1 Launcher fails closed | none | Framework `launch.mjs`, `rules.test.ts` (launcher block) | exit 2 on any repo hook that does not end with 0 or 2 | AC1-AC5 |
| U2 `gh api` read or refuse | U1 (same test file) | Framework `rules.mjs`, `rules.test.ts` (pull requests block) | the checks below | AC6-AC11 |
| U3 Copy to the other three | U1, U2 | Examples, Editors, Site: the same three files | byte-identical copies | AC12 |

One writer, one branch per repo (`claude/project-thread-ggwcyi`), one pull request per repo. Framework's carries the
work; the other three carry the copy and link to it. Editors is private with no auto-merge: the owner merges it by
hand with a merge commit.

### U1 `launch.mjs`

- Parse the input once (`data`), keeping today's fallback to `process.cwd()`.
- `spawnSync(…, { timeout: Math.max(1, deadline - Date.now()) })` with
  `deadline = Date.now() + Number(process.env.KIT_RULES_TIMEOUT_MS || 25000)`.
- Status 2: refuse, as now. Status 0: nothing. Anything else (`r.error`, a signal, `null`, 1, 3…): collect
  `<repo> (<error message | stopped by SIGNAL | exit N>)`.
- After the loop, if any failed: on `Stop` with `stop_hook_active`, print
  `{"systemMessage": "The rule hooks of … could not run …. Report it."}` and keep the code; else write
  `The rule hooks of … could not run (…).` plus, on `PreToolUse`, ` So this call is refused.`, then
  ` Report it; do not work around it.` to stderr and exit 2.
- The run after `--install-settings` sits in one `try/catch` that ends the same way, so the launcher never exits 1.

### U2 `rules.mjs`

- `parseShell` marks what the shell would expand: each simple command gets `dynamic`, one boolean per word, true
  when the word holds `$` or a backtick outside single quotes (the `$(cat <<'EOF' … EOF)` message form stays text,
  as now); and `heredocDynamic`, true when an unquoted heredoc body holds `$` or a backtick. `words` is unchanged,
  so every other caller is untouched.
- `bashChecks` keeps the `dynamic` flags in step with `w` as it strips `VAR=` and `env`-style prefixes, and hands
  `gh api` to a new `apiChecks(args, dynamic, cwd, heredoc, refuse)`, which replaces lines 321-326:
  - Walk the args once. Flags that take a value: `-X --method -f -F --field --raw-field -H --header --input -q --jq
    -t --template --cache -p --preview --hostname` (also `--flag=value` and `-fvalue`). The first other word is the
    endpoint.
  - Method: as today (`-X`, else POST when a field or `--input` is given, else GET). A dynamic method counts as a
    write.
  - GraphQL when the endpoint is `graphql` or ends in `/graphql`. Its query text is every `query=` field value
    (`@file` read from the file for `-F`/`--field` only, since `-f` sends `@…` as text; `@-` from the heredoc) and the
    `query` string of the `--input` body, parsed with `JSON.parse` (a file, or `-` for the heredoc), so `\u` escapes
    cannot hide a name. It cannot be read when a `query` field, a field key, `--input`, the endpoint or a stray word
    is dynamic; when `-`/`@-` is used and the same simple command has no heredoc, or a dynamic one (stdin from a pipe
    or a redirect); when a file cannot be read; or when an `--input` body is not JSON with a string `query`.
  - Which check refuses (audit 1, finding 1). `bypassFlags` is observe in all four repos (the owner's choice, so cloud
    sessions can reach GitHub over REST), so merges cannot rest on it:
    - GraphQL `mergePullRequest`, `enablePullRequestAutoMerge` or `markPullRequestReadyForReview` (they name a node
      id, so the review cannot be checked) and a query the hooks cannot read: refused under `prFlow` (enforce):
      "use gh pr merge --merge, or the REST route the hooks can check".
    - The other GraphQL branch and pull request mutations (`createPullRequest`, `updatePullRequest`, `createRef`,
      `updateRef`, `deleteRef`): `bypassFlags`, as today.
    - REST `PUT repos/<o>/<r>/pulls/<n>/merge` and `PUT …/pulls/<n>/ccr/auto_merge`: `merge_method` must be given as
      the literal `merge` (else `mergeMethod`), then `gateChecks(here, n, <o>/<r>, true, refuse)`, the same gate as
      `gh pr merge`. `POST …/pulls/<n>/ccr/ready_for_review`: `gateChecks(…, false, …)`. `{owner}/{repo}`
      placeholders use the origin remote. A dynamic method on these paths counts as the write.
    - Any other REST write to `pulls|merges|git/refs`: `bypassFlags`, as today. A write whose endpoint is dynamic
      (or missing) could be a merge the hooks cannot see, so it refuses under `prFlow`, like an unreadable GraphQL
      query ("write the endpoint out") (audit 2).
- Messages stay plain and say what to do.

### U3 Copy

`cp` the three files from Framework into each repo, `md5sum` all four, run each repo's hook tests (`bun test
./.claude/hooks/` where bun runs them; Site runs vitest), lint and typecheck as its `CLAUDE.md` says.

### Order

1. U1 tests, seen failing; U1 code; tests green. 2. U2 tests, seen failing; U2 code; tests green. 3. Whole hook test
file, lint, typecheck in Framework. 4. U3. 5. Draft pull requests, one review (Fable 5.2, medium), fixes, merge as
`release` says (Editors by the owner's hand).

## Found on the way, not fixed (for the owner)

- Mutations and endpoints the hooks never knew (audit 1, finding 8): GraphQL `createCommitOnBranch` (commits to `main`
  with any author), `mergeBranch`, `updatePullRequestBranch`, and REST `PUT repos/<o>/<r>/contents/<path>`. Its own
  queue item.

- `rules.mjs` exits 0 when it cannot parse its input ("checked nothing"), and a repo's own `settings.json` runs
  `rules.mjs` directly, where Claude Code treats a crash (exit 1) as a warning, not a refusal. Both fail open the way
  P1 did. A fix would touch `settings.json` (`… || exit 2`) and the input path: a separate lane 3 change.
- The parser does not look inside `eval`, `sh -c`, `bash -c`, `xargs`, or a `gh` called by its full path.
