- Current task: plan audit 1 of `docs/superpowers/specs/2026-12-02-full-integration-leftovers-design.md`
- Last commit examined: 5fa39af (branch `claude/project-thread-w6dcn0`, on `main` 83752e5)
- Next step: a Fable 5.2 plan session revises the plan; this auditor rechecks only what changed
- Open decisions: none for the owner

**5fa39af FAIL: 5 important**

# Full stack integration leftovers: plan audit 1

Auditor: Opus 5.5, medium (Settings: plan audit is Opus 5.5, medium). Started 2026-12-02 18:04 UTC. Docs only, no code
run. Graphify's index is at 44dce83, so every symbol below was read from the files at 5fa39af by text search.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## What was checked

| Check | Result |
|---|---|
| Six rows match `queue.md` (FI-1a-p, FI-2-w, Core-v, FI-3-s, FI-2-n, FI-3-c) | yes, each row's ask is covered |
| Order and waits (one at a time; L-2, L-3 after #115; code after the owner's go) | yes; #115 not yet on `main` (83752e5), and the plan waits for it |
| Lanes | L-2, L-3 lane 2 right; L-1's lane is right but its "Touches" is wrong (I2) |
| Named patterns per part | yes: Strategy, tagged union, Proxy, Chain of Responsibility, Memento |
| Full words, 2D/3D suffix | yes: `tooOld`, `kind`, `howToPlay`; the trait names `position2D`, `shape2D` are the 2D ones |
| config/, content/, screens/ layout | yes: `menu.json` stays in `public/screens/`; `messages/` sits at the game's root, where `check/words.ts` reads it |
| Koota / Nano Stores split | yes: FI-3-s moves `bodies` and `stars` out of the store into entities, the split the owner set |
| Playable preview links | named for all three drafts; L-2's verify step is thin (N5) |
| Model of the plan session | no (I1) |

## Important

### I1. The plan was written on Opus, not Fable

- UNIT: the plan's header ("Written in the thread ... (Opus 5.5, medium)").
- TAG: Important.
- REQUIREMENT: CLAUDE.md Settings, "Plan and advisor: Fable 5.2, medium"; the owner, 2026-12-02 18:02 UTC: "plans are
  fable, audit is opus".
- REASON: the plan session ran on the wrong model, against a standing rule the owner has just restated.
- EVIDENCE: line 3 of the plan names Opus 5.5, medium as its writer.
- EXPECTED: a plan written (or revised and signed) by a Fable 5.2, medium session.
- FIX: a fresh Fable 5.2, medium plan session takes this plan and this audit, makes revision 2 with the fixes below,
  and its header names Fable 5.2, medium. Only the plan file changes.

### I2. L-1 changes core, but says it touches only tools

- UNIT: P5, the PR table, `## Reaches`.
- TAG: Important.
- REQUIREMENT: CLAUDE.md loop step 3 (Reaches) and Risk (`packages/core/` is lane 2 and must be named).
- REASON: P5 changes the return type of `orderProblems`, a public export of `@automataframework/core`, yet the table
  says L-1 touches `packages/tools/` only.
- EVIDENCE: `packages/core/src/index.ts:5` exports `orderProblems`; `packages/core/src/features/game/systems.ts:67`
  returns `string[]`; `core/tests/features/game/systems.test.ts:91-117` asserts string arrays. Also, the plan calls
  the thrower `sortSets`; at 5fa39af it is `ordered` (systems.ts:142).
- EXPECTED: L-1's "Touches" names `packages/core/` (systems.ts, index.ts, its test) and the body says the export's
  shape changes for every caller; or the plan keeps `orderProblems` as it is and adds a second export for the kinds.
- FIX: plan text only: the table row, P5's "Change", and `## Reaches` (core `index.ts`; `sortSets` becomes `ordered`).

### I3. L1-1 asks for the second `set('move'` line, and nothing in P5 makes that happen

- UNIT: L1-1 and P5.
- TAG: Important.
- REQUIREMENT: the plan's own criterion L1-1.
- REASON: tools places a problem with `lineOfSet`, which returns the first line that has `set('move'`. Changing only
  the fix text leaves the line at the first set, so L1-1 fails as written.
- EVIDENCE: `packages/tools/src/features/check/systems.ts:15-19` (`lineOfSet`: `lines.findIndex(...)`, the first match).
- EXPECTED: P5 says how the same-name problem finds the second set (for example the line of the second `set('move'`
  occurrence), or L1-1 asks for the first.
- FIX: one line in P5's "Change" (and the same test file); no other file.

### I4. Shipping `es` in the starter breaks the newcomer journey and moves C8's "one line"

- UNIT: FI-2-n, L3-1, L3-2.
- TAG: Important.
- REQUIREMENT: "A change does not quietly edit its own check" (CLAUDE.md Verification); C8 and I4 of the full
  integration spec (a newcomer adds a language with one line and their own words file).
- REASON: the newcomer journey, at step 3, runs `mkdirSync(join(game, 'messages'))` and writes `messages/en.json` and
  `messages/es.json` holding only `reachedIt`. With the starter shipping `messages/`, `mkdirSync` throws (the folder
  exists); and if it did not, the files it writes drop `howToPlay`, so the next `npm run check` fails on a menu word
  nobody wrote. It also adds `es` to `automata.json` itself, which the starter would already list. Separately, a
  starter that lists two languages asks every new player to pick one before play: one more question for an
  English-only game.
- EVIDENCE: `packages/tools/tests/journeys/newcomer.spec.ts:172-183`;
  `packages/create-automata/template/public/automata.json` (`"languages": ["en"]`); the journey's
  `answerFirstQuestions` handles a `pick-language` screen (line 53).
- EXPECTED: the starter ships `messages/en.json` with `howToPlay` and keeps `"languages": ["en"]`; the journey's
  Spanish step adds `es` (its one line) and writes `es.json` with both `howToPlay` and `reachedIt`, and its `en.json`
  write merges `reachedIt` in instead of replacing the file. The plan names this journey change and why. L3-1 reads
  the Spanish line in that journey.
- FIX: plan text in FI-2-n and L-3's criteria; the build then touches `create-automata/template/messages/en.json`,
  `menu.json` and `newcomer.spec.ts` only.

### I5. FI-3-s does not say which records the old save's things become

- UNIT: FI-3-s and L2-4.
- TAG: Important.
- REQUIREMENT: the plan must be buildable without guessing (plan audit), and FI-3's look must hold after a load.
- REASON: "with the names its traits use today" leaves out the traits that make a star show. Today a star is spawned
  with `star`, `position2D` and `shape2D` and drawn by the 2D draw system from `shape2D`; a step that writes only
  `star` and `position2D` gives stars that can be caught but are never drawn, and L2-4 (still in play, every star
  to catch) would pass.
- EVIDENCE: `packages/shell/tests/fixtures/test-game/src/game.ts:40-47` (spawn) and the old shape at
  `9a45ec5^1` (`bodies: { x, y, jumping }[]`, `stars: [x, y][]`, star `[x, y]` is the middle, body `x, y` the top
  left, the same corners `position2D` uses today).
- EXPECTED: the plan writes the two records: a star is
  `{ star: true, position2D: { x, y }, shape2D: { kind: 'circle', radius: 9, color: '#ffd23f' } }`; body `n` is
  `{ player: { number: n, jumping }, position2D: { x, y } }`; stars first, then players, as `spawn` makes them. L2-4
  also checks that the stars draw (a look at the canvas, or each star entity has `shape2D`).
- FIX: plan text in FI-3-s and L2-4 only.

## Nits

- N1. `## Reaches` lists `shell/tests/features/page/version.test.ts` for the save version; that test is about
  `watchVersion` (a new deploy is ready), not saves. The reach is `shell/src/features/start/start.ts:140-161`.
- N2. Core-v: say that a save with no `entities` gives the `state` step `entities: []` (pre-#95 saves have none; the
  schema has it optional, `saves.ts:30`).
- N3. Core-v: `tooOld(words?)` does not say whether `words` is a word name the shell shows with `$t` or plain text,
  nor whether it replaces the sentence or the fix. Core has no word lookup. Name it (a word name, shown as the fix,
  and `automata check` cannot see it) so L2-2 can test it.
- N4. Core-v: the part name `state` reads like `State`, which holds all three. `world` (the step gets `{ game,
  entities }`) says what is new. Builder's call.
- N5. L-2's verify step: say how the old save reaches the preview (Import on the saves screen, which runs
  `importInto` and so runs the steps).
- N6. P6: `module.registerHooks` is still marked experimental in Node 24; say the CLI's `engines` (`node >=24`) is
  the floor that has it, and that a warning, if Node prints one, does not reach the player's MCP output.

## Verdict

5fa39af FAIL: 5 important (I1 to I5). The order, lanes, patterns, naming, layout, state split and preview plan are
sound. Revision 2 comes from a Fable 5.2, medium plan session; this auditor rechecks only the changed lines.
