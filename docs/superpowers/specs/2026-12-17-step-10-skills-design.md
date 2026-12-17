# Step 10-skills · Agent skills in the starter

> **Delivery status, 2026-12-17.** This change covers the Framework starter, skills, checks and tests (S10s-1).
> S10s-2, including `.github/workflows/fresh-agent.yml`, awaits explicit owner approval for workflow changes.
> S10s-3 belongs in Examples after the preview ships. Each live paid run (S10s-4) needs separate owner approval.
> The workflow and paid steps below describe the proposal only.

Written 2026-12-17 on `main` d4ebb336. Roadmap row `10-skills`; built before the core batch goes live (row CG).

A game made with `npm create automata` comes with a short agent guide and four skills. An agent that has never seen
the framework reads them and can find its way round the game, knows that every feature works in code and in
hand-written JSON alike, knows what each `automata` tool is for, and knows which public example shows each feature.
`automata check` passes on the game as made. The fresh-agent workflow stops making a one-page stand-in game and asks
for one small change to the starter instead, and still runs only when a person starts it.

## Product decisions (owner, confirmed)

- The starter ships one plain-word agent guide and a few focused skills that cover: the layout (`config/`,
  `content/`, `screens/`, `src/`); the code-first rule with JSON parity; every `automata` tool and when to use it;
  an index from features to the single-focus public examples, with no local paths and no private names.
- `fresh-agent.yml` changes only behind manual `workflow_dispatch`. Every paid run needs the owner's yes.
- Zero-cost deterministic tests prove: the generated game holds the guide and skills; every path and command they
  name exists; no placeholder or private name leaks; `automata check` is clean as made.
- Line budgets hold (`bun scripts/check-line-budgets.ts`).

## Calls made in writing (the planner's; the owner may overrule any)

1. **The tools own the skills.** `packages/tools/src/features/check/skills.ts` already reads `packages/tools/skills/`
   and holds a game's `.agents/skills/` and `.claude/skills/` to it byte for byte, with `--fix` to put them back.
   That folder does not exist yet; this step fills it. The template carries a copy in both places, written by a
   script and marked generated (the pattern of `packages/shell/compiled/`). `create-automata` gains no dependency on
   the tools, which would pull a browser driver into `npm create`.
2. **A game with no skills folder is not asked for any.** The Examples harness runs `automata check` in every
   example (`harness/run.ts`). Without this rule every example fails the day the tools ship skills. A game that has
   either folder must match in both.
3. **Eight tools, not six.** The registry also has `smooth` and `link`. The tools skill covers all eight and a test
   reads the registry, so a ninth command fails until the skill names it.
4. **The starter ships `.mcp.json`**, so an agent can reach the tools with no setup. Every tool is also a command,
   and the skill gives both forms, for agents with no MCP connection.
5. **The starter gets an `npm run` script for every command.** Today it has `check` and `link` only, while the
   tools' own words already say `npm run record` and `Try: npm run play -- --help`.
6. **The fresh agent starts from the published `preview` packages** (`npm create automata@preview`), the real thing
   a newcomer gets, and not from a build of the checkout. The report says which version it was.
7. **One prompt, one expected change.** The `prompt` input, `fresh-agent/slice0.txt` and `gameMade` go.
8. **Examples proves the index.** Framework cannot see the Examples repo without the network, so a small test in
   Examples checks that each named example exists.

## Structure

What a game as made gains (`my-game/`):

```text
AGENTS.md                     the guide; the person's own to change; not held by check
CLAUDE.md                     two lines that send an agent to AGENTS.md
.mcp.json                     how an agent starts the automata tools
.agents/skills/<skill>/SKILL.md
.claude/skills/<skill>/SKILL.md      the same four, byte for byte
package.json                  six more scripts
README.md                     two lines saying what AGENTS.md is
```

The four skills: `where-things-go`, `code-or-json`, `use-the-tools`, `find-an-example`.

### Files, unit S10s-1 (Framework; counts are estimates)

| File | Change |
| --- | --- |
| `packages/tools/skills/<skill>/SKILL.md` (4) | New. The only hand-written copy |
| `packages/tools/package.json` | `"files": ["dist", "skills"]` |
| `packages/tools/src/features/check/skills.ts` | Export `places`; the no-folder rule (+3 lines) |
| `packages/tools/README.md` | One paragraph: where skills live, `--fix`, the sync script |
| `packages/create-automata/template/AGENTS.md`, `CLAUDE.md`, `.mcp.json` | New |
| `packages/create-automata/template/package.json` | Scripts `play`, `shot`, `record`, `replay`, `content`, `smooth` |
| `packages/create-automata/template/README.md` | Two lines on `AGENTS.md` |
| `packages/create-automata/template/.agents/skills/**`, `.claude/skills/**` | New, generated |
| `scripts/sync-starter-skills.ts` | New, about 20 lines |
| `.gitattributes`, `tests/generated-files.test.ts` | The two generated folders |
| `packages/tools/tests/features/check/starter-skills.test.ts` | New |
| `packages/create-automata/tests/create.test.ts` | One test added |
| `packages/tools/tests/journeys/newcomer.spec.ts` | Three additions inside the existing journey |
| `docs/superpowers/features.md`, `docs/superpowers/roadmap-details.md` | Rows |

`create-automata/src` does not change: `create()` copies the whole template, dot-folders included, and
`npm pack` and `pnpm pack` both keep `template/.agents/`, `template/.claude/` and `template/.mcp.json` (checked).

### Files, unit S10s-2 (Framework)

| File | Change |
| --- | --- |
| `fresh-agent/starter-change.txt` | New prompt |
| `fresh-agent/slice0.txt` | Deleted |
| `.github/workflows/fresh-agent.yml` | Makes the starter, checks it, runs the agent, checks again |
| `scripts/fresh-agent-report.ts` | `changeMade` replaces `gameMade`; three new report fields |
| `tests/scripts/fresh-agent-report.test.ts` | Follows the script |
| `tests/fresh-agent.test.ts` | New: pins the workflow's triggers, ceilings and prompt |

### Line budgets (counted files are `.ts .svelte .js .json .html .yml`; Markdown is not counted)

| Row | Now | After |
| --- | --- | --- |
| `tools` | 1822 of 3000 | about 1825 |
| `create-automata/src` | 132 of 300 | 132 |
| `create-automata/template` | 337 of 700 | about 351 (`.mcp.json`, six scripts) |

The skills and guide are Markdown, so they carry their own caps below, held by a test.

## Interfaces

### A skill file

```markdown
---
name: where-things-go
description: Use when adding, moving or looking for a file in this game. Says which folder each thing goes in.
---
```

- `name` is the folder's name. `description` starts with `Use when`, is 40 to 200 characters and has no `: ` in
  it, so the front matter is plain YAML with exactly those two keys.
- At most 80 lines, each at most 120 characters. Plain words for a person who does not code.
- No `__ID__`, `__TITLE__` or `__VERSION__`: `create()` fills those in every file, and a filled skill would no
  longer match the tools' copy.
- Paths are written from the game's folder. Commands are written as `npm run <name>`.

### What each skill must say

**`where-things-go`** — `public/automata.json` lists every file by `id`, `kind` and `path`, and a file it does not
list is not loaded. `public/config/` is how the game is set up (controls, page, theme). `public/screens/` is what
the player sees and moves between (screen, flow, hud). `public/content/` is what the game is made of, and
`public/content/kinds/` holds the shape of each kind the game makes itself. `src/game.ts`, `src/things.ts` and
`src/rules.ts` are the game's code; `src/main.ts` starts it and rarely changes. `messages/` holds the game's words,
one file a language. `plays/`, `shots/` and `dist/` are made by the tools. It ends with a short table, "I want to
… → change this file". `npm run check` names a file in the wrong folder.

**`code-or-json`** — Every feature can be made in code alone. Where a feature keeps data, the same data can be a
hand-written JSON file under `public/`, listed in `public/automata.json`, and the game plays the same either way. A
game never needs an editor. Pick JSON for what a person will want to change without touching code (levels, screens,
words), and code for how things behave. Game data is JSON only. One worked pair from the starter:
`public/content/level.json` read with `content()`, beside the same spots written in `src/things.ts`. How to prove
it: `npm run play` with the same inputs gives the same `hash` both ways; `npm run record` before the move and
`npm run replay` after.

**`use-the-tools`** — One row for each command in the registry, with its command, its MCP tool, what it does, when
to use it and what it needs first:

| Command | MCP tool | When |
| --- | --- | --- |
| `npm run check` | `check_game` | After every change. `-- --fix` puts the skills back |
| `npm run play` | `play_game` | To see what the rules do with no screen: inputs in, where it ended out |
| `npm run record` | `record_play` | Before changing how the game behaves, to keep a play |
| `npm run replay` | `replay_plays` | After a change. A play that ends differently is named |
| `npm run content` | `list_content` | Before writing a content file: each file, its kind, its shape |
| `npm run shot` | `take_screenshot` | To look at the game. Needs `npm run build` first |
| `npm run smooth` | `check_smoothness` | To measure frames. Needs a build. "Not measured" is not a pass |
| `npm run link` | `make_link` | Only when the person asks. Everything in the folder becomes public |

It also gives the inputs form (`[[30, { "down": ["right"] }], [10, {}]]`, 60 ticks a second), the order of a normal
change (content, edit, check, play, replay, then build and shot), and that the tools start from `.mcp.json` after
`npm install`.

**`find-an-example`** — One sentence on where the examples live, with the only link in any skill:
`https://github.com/AutomataFramework/AutomataFrameworkExamples`, where `core/say-hello` is the folder
`examples/core/say-hello`. Each example is a small game that shows one thing, with a readme and a `main.ts`. Then
one table, `| To see how to … | Example |`, whose second cell is one code span. The rows at build time are the
examples on Examples `main` then; today they are:

| To see how to … | Example |
| --- | --- |
| open a game that plays, pauses and resumes | `core/open-a-window` |
| set up the page around the game: splash, menu, loading, win | `core/page-around-the-game` |
| move with touch, a gamepad, keys, a mouse or a trackpad, and remap | `core/move-with-anything` |
| offer settings and accessibility choices | `core/settings-for-everyone` |
| save at checkpoints and into slots, and load | `core/save-and-come-back` |
| play music and sounds, with volume | `core/music-and-sounds` |
| add languages and the game's own words | `core/say-hello` |
| record a round, replay it and change game speed | `core/record-and-replay` |
| keep content in JSON files that change the game live | `core/change-it-live` |
| ship episodes and editions | `core/one-more-episode` |
| fill any screen, with a world bigger than the screen | `core/wide-world` |

A later step adds its row in the pull request that adds its feature.

### The guide and its neighbours

`template/AGENTS.md`, at most 60 lines, each at most 120 characters, titled `# __TITLE__`. In this order: what the
game is, in one sentence; who the agent is helping (a person who may not code: say what changed in plain words, ask
before `npm run link`, before deleting a file and before adding a package); what to do every time (`npm install`
once, `npm run check` after each change, done when it says "All good. The game is ready to play."); the layout in
five lines; the code-or-JSON rule in two sentences; each skill by its path under `.agents/skills/` with one line on
when to open it; that the skills folders are the framework's and `npm run check -- --fix` puts them back, while
`AGENTS.md` is the person's own. Naming each skill by path means an agent whose client loads no skills still finds
them.

`template/CLAUDE.md`, exactly:

```markdown
Read AGENTS.md in this folder and follow it.

@AGENTS.md
```

`template/.mcp.json`. `npx` and not an `npm run` script, because npm prints its own lines on standard output and
would break the connection; `--no-install` so it never fetches something else:

```json
{
  "mcpServers": {
    "automata": { "command": "npx", "args": ["--no-install", "automata", "mcp"] }
  }
}
```

`template/package.json` scripts: `"<name>": "automata <name>"` for every command in the registry.

### `skillProblems` (`packages/tools/src/features/check/skills.ts`)

```ts
export const places = ['.agents/skills', '.claude/skills']
// After the existing `if (!existsSync(source)) return []`:
if (!fix && places.every((place) => !existsSync(join(cwd, place)))) return []
```

With `--fix`, a game with neither folder gets both. Nothing else about the check changes, its sentences included.

### `scripts/sync-starter-skills.ts`

`node scripts/sync-starter-skills.ts` empties `packages/create-automata/template/<place>/` for each of `places`
(imported from the tools), copies `packages/tools/skills/` into it and prints each place written. Run it after
changing a skill. `.gitattributes` marks both folders `linguist-generated=true`.

### Fresh agent

`fresh-agent/starter-change.txt`, exactly:

```text
This folder holds a small game.

Make one change: while the game plays, show how many yellow squares the player has reached, at the top of the
screen, with the word "Reached" beside the number.

When the game's own check says it is all good, stop.
```

`fresh-agent.yml`:

- `on:` stays `workflow_dispatch` alone. Inputs: `runs`, `claude-model`, `opencode-model` as today; `prompt` goes;
  new `starter` ("The create-automata version or tag the game is made from", default `preview`), refused unless it
  is letters, digits, dots and dashes.
- `plan` checks `fresh-agent/starter-change.txt` for private names.
- Each agent job, in this order. Steps 1 to 3 and 5 hold no secret.
  1. Make the game: in `$RUNNER_TEMP`, `npm create --yes automata@"$STARTER" game`, then `npm install --no-audit
     --no-fund` in `game`.
  2. `npx --no-install automata check` in `game`. A failure stops the job before any money is spent.
  3. `git init`, add and commit the game as made; keep that commit's id outside the game.
  4. The agent runs as today, in `game`, with the new prompt. The first agent job adds `--mcp-config .mcp.json`
     and keeps `--strict-mcp-config`, so the starter's own server is the only one. Its `--max-budget-usd 2` and the
     other job's credit-ceiling step stay.
  5. Run `npx --no-install automata check` again and note whether it passed. Write `git diff` against the as-made
     commit to `keep/change.patch`. Write `keep/report.json`.
  6. "No key in what is kept" and the upload stay. `index.html` is no longer kept.
- `summary`: the column reads "Made the change", and one line names the starter version.

`scripts/fresh-agent-report.ts`:

```ts
export interface Report {
  agent: 'claude' | 'opencode'
  model: string
  starter: string   // the game's @automataframework/tools version
  checked: boolean  // automata check passed after the agent stopped
  changed: boolean  // changeMade(...)
  made: boolean     // checked && changed
  seconds: number
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number }
  usd: number
}
/** True when hud.json has an item with shows "game.reached" and where "top" whose label is a word that reads "Reached". */
export function changeMade(hud: string | null, words: string | null): boolean
```

Usage gains one last argument, `true` or `false`, for `checked`. `hud` is `public/screens/hud.json` and `words` is
`messages/en.json`, both read from the game folder. A changed skill fails the check, so an agent cannot pass by
editing the skills.

## Acceptance criteria (each is a test; file and title given)

`starter-skills.test.ts` is `packages/tools/tests/features/check/starter-skills.test.ts`.

1. A made game holds `AGENTS.md` with the game's title, `CLAUDE.md`, `.mcp.json` and all four skills in both places.
   `packages/create-automata/tests/create.test.ts`, "it makes the agent guide, the skills in both places agents
   look, and the tools' address".
2. The template's two skills folders hold exactly the tools' files, byte for byte, with nothing extra; the failure
   says to run the sync script. `starter-skills.test.ts`, "the starter's skills are the tools' own, in both places".
3. `check` says "All good. The game is ready to play." on a game as made, on the command line and as `check_game`,
   and `skillProblems` on the output of `create()` is empty. `starter-skills.test.ts`, "check: a game as made has
   every skill and is all good".
4. A game with neither skills folder gets no skill problem, and `--fix` gives it both. `starter-skills.test.ts`,
   "check: a game with no skills folder is not asked for any, and --fix gives it them". The two existing skill tests
   in `check.test.ts` pass unchanged.
5. Each skill's front matter and size meet "A skill file"; the guide meets its caps and names every folder in
   `packages/tools/skills/` by path. `starter-skills.test.ts`, "every skill says when to use it and stays short".
6. For every entry of `commands`: the tools skill holds `npm run <name>` and its tool name, and the made
   `package.json` has the script `automata <name>`. `starter-skills.test.ts`, "every command and MCP tool is in
   the tools skill and the game's scripts".
7. In the guide and the skills, every code span outside a fenced block is real, judged by its shape:
   - it holds a `/` or ends in `.json`, `.ts`, `.md`, `.html` or `.png`: it exists in the made game, or is an
     example name from the index, or starts with `plays/`, `shots/` or `dist/`, or holds a `<…>` part;
   - it starts with `npm run `: the script exists, and any `--flag` is a field of that command's input;
   - it is snake_case: it is a tool name in the registry;
   - it ends in `()`: it is exported by `@automataframework/core` or `@automataframework/2d`.

   `starter-skills.test.ts`, "everything a skill or the guide names is really there".
8. Every fenced `json` block in a skill parses. `starter-skills.test.ts`, "every JSON block in a skill is plain JSON".
9. The index names each example once, as `<group>/<name>` in small letters, digits and dashes.
   `starter-skills.test.ts`, "the example index names each example once, by its public name".
10. Nothing unfinished, local or credited leaks. No file of a made game holds `__[A-Z][A-Z_]*__`. The guide, the
    skills, `CLAUDE.md` and `.mcp.json` hold no `TODO`, `TBD` or `FIXME`; no `/Users/`, `/home/`, `file:`,
    `localhost` or `../`; no link but the Examples link above; no session link; no vendor, model or tool credit.
    `starter-skills.test.ts`, "nothing private, unfinished or local is in what a game is made with". The secret
    private-name list stays with the fail-closed `private-names` check, which already reads every tracked file.
11. From packed packages, outside the repo (`newcomer.spec.ts`, inside "a newcomer makes a game with one line, plays
    it, and puts it on a link"): the game's `.agents/skills/` equals
    `node_modules/@automataframework/tools/skills/`; the MCP server is started with the command and arguments read
    from the game's `.mcp.json`; `npm run check` passes as made; one skill changed by hand makes it fail naming that
    file, and `npm run check -- --fix` puts it back.
12. `fresh-agent.yml` runs only by hand: `on` has the one key `workflow_dispatch`; no other workflow names it; the
    `$2` budget flag and the credit-ceiling step are there; `runs` stops at 5; steps that make or check the game
    hold no secret. `tests/fresh-agent.test.ts`, "the fresh-agent check runs only when a person starts it, under
    its ceilings".
13. The prompt is there, at most 12 lines, and teaches nothing: no `automata`, `npm`, `config/`, `screens/`,
    `content/`, `hud`, `.json`, `SKILL`, `AGENTS` or `MCP`. `tests/fresh-agent.test.ts`, "the prompt gives the task
    and nothing about the framework".
14. `changeMade` is true for the HUD line with its word, and false for a wrong `shows`, a wrong `where`, a missing
    word, and a file that is not JSON; `made` is `checked && changed`. `tests/scripts/fresh-agent-report.test.ts`,
    "the change is made only when the HUD shows what was reached and its word is there".
15. Every example the index names is a folder with a readme under `examples/`, and every such folder is in the
    index. Examples, `tests/examples/starter-index.test.ts`, "the starter's example index and the examples agree".
16. Budgets pass, and the feature map has a row for criteria 1, 3, 4, 6 and 7.

## Edge cases

- A newer tools version brings newer skills. `check` then names each one and `npm run check -- --fix` brings them
  in. The sentence says "changed by hand"; that is the base's wording and is not changed here.
- A person's own skills in other folders, and extra files beside a framework skill, are left alone.
- Before `npm install` the tools cannot start; the guide says to install first.
- If the agent deletes `.git`, `change.patch` is empty and the report is still written.

## Boundaries

- No change to the MCP server, the registry, any command's behaviour or words, or `create-automata/src`.
- No new dependency. No Site or Editors change. Examples carry no skills.
- The skills are English. No config for any one agent product beyond `.mcp.json` and the two skills folders.
- No paid run is part of building or merging. Nothing in CI starts `fresh-agent.yml`.

## Units

| Unit | Repo | What | Waits on |
| --- | --- | --- | --- |
| S10s-1 | Framework | Skills, guide, template, sync script, tests, feature map | this spec merged |
| S10s-2 | Framework | Fresh-agent prompt, workflow, report, tests | S10s-1 (same pull request, after it) |
| S10s-3 | Examples | `starter-index.test.ts`; pins moved to the preview that holds the skills | S10s-1 on npm `preview` |
| S10s-4 | none | The paid check, started by hand | S10s-2 on npm `preview`; the owner's yes for each run |

S10s-1 and S10s-2 are one Framework pull request, built test first in this order:

1. Write `starter-skills.test.ts`, the `create.test.ts` test and the two generated folders in
   `generated-files.test.ts`. They fail.
2. `skills.ts`: export `places`, add the no-folder rule. Criterion 4 passes.
3. Write the four skills. Add `skills` to the tools' `files`.
4. Template: `AGENTS.md`, `CLAUDE.md`, `.mcp.json`, the six scripts, the readme lines. Write and run the sync
   script. Mark the folders in `.gitattributes`. Criteria 1 to 3 and 5 to 10 pass.
5. Add the three journey steps. Criterion 11 passes.
6. Write `tests/fresh-agent.test.ts` and the report tests. They fail.
7. Report script, prompt, workflow; delete `slice0.txt`. Criteria 12 to 14 pass.
8. Feature-map rows, the tools readme, the roadmap row.

S10s-4: once that commit's `preview` packages are on npm, ask the owner for one yes naming the count, then start
it. A first run of 1 on each agent, then 5 on each for the bar the workflow already states: 4 of 5 on each agent.
The first agent is capped at $2 a run; the second runs only while its key has at most $10 left. Five runs on each
is at most $20 of the $25 monthly cap, so the owner is told what else ran that month. A failed bar becomes a fix to
the skills' words in Framework and a new yes, never a second run on the same yes. The row is done when the bar is
met and the result is written in its roadmap row.

## Verification commands

Framework, from the repository root, Node 24, pnpm 10 and Bun:

```sh
pnpm install --frozen-lockfile
node scripts/sync-starter-skills.ts
git diff --exit-code -- packages/create-automata/template
bun test --isolate packages/tools/tests/features/check/starter-skills.test.ts \
  packages/tools/tests/features/check/check.test.ts packages/create-automata/tests \
  tests/generated-files.test.ts tests/fresh-agent.test.ts tests/scripts/fresh-agent-report.test.ts \
  tests/feature-map.test.ts tests/no-content.test.ts
pnpm lint
pnpm knip
pnpm typecheck
pnpm test
pnpm build
bun scripts/check-line-budgets.ts
(cd packages/tools && npm pack --dry-run --json | grep -c '"path": "skills/')
(cd packages/create-automata && npm pack --dry-run --json | grep -cE '"path": "template/\.(agents|claude)/skills/')
pnpm test:browser packages/tools/tests/journeys/newcomer.spec.ts
actionlint .github/workflows/fresh-agent.yml
git diff --check
```

The two `grep -c` lines print `4` and `8`. Everything above costs nothing.

Examples, after its pins move to the preview that holds the skills:

```sh
pnpm install --frozen-lockfile
bun test tests/examples/starter-index.test.ts
```

Paid, only with the owner's yes for that run:

```sh
gh workflow run fresh-agent.yml -R AutomataFramework/AutomataFramework -f runs=1
```
