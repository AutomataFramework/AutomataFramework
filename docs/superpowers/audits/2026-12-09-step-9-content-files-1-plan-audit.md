e20bfc8 FAIL: 4 important

- Current task: plan audit 1 of step 9 Content files (`specs/2026-12-09-step-9-content-files-design.md`, queue rows 9,
  9-t, 9-p, 12-p, 9-w to 9-r, five owner-rules lines) at e20bfc8.
- Last commit: the plan commit read is e20bfc8 (branch `claude/project-thread-fkbtve`, no pull request yet: the
  3-PR limit), audited 2026-12-09T20:20Z.
- Next step: the planner fixes I1 to I4; this auditor rechecks only the change.
- Open decisions: none. D1 (mockup) and D2 (JSON only) are the owner's answers.

# Plan audit 1: step 9, Content files

Auditor: Opus 5.5, medium, fresh thread, `review` skill. Read: the spec, the queue and owner-rules diffs against
`main` 03d8861 (the spec's base), `CLAUDE.md`, the `staged-path` and `review` skills, step 8's plan audit 1 as the
model, and the code at e20bfc8: core `content/` (`load.ts`, `kinds.ts`, `manifest.ts`, `problems.ts`), shell
`play/session.ts`, `start/page.ts`, `formats/formats.ts`, `words/plugin.ts`, `src/vite.ts`, `vite.config.ts`,
`tests/build.test.ts`, `tests/parts.ts`, the test game's `automata.json` and `src/game.ts`, the tools'
`commands/check.ts` and `commands/content.ts`. Graphify at 03d8861 (= `main`): callers of `defineShellKinds` are
only shell `loadFiles`, `page.test.ts` and `toml.test.ts`. Line budgets run here: `bun scripts/check-line-budgets.ts`
at e20bfc8. zod 4.6.6 fetched with `npm pack`: it ships `v4/classic/from-json-schema.ts`, so `z.fromJSONSchema` is
there as the spec says.

## What holds (checked, not assumed)

- **Owner decisions.** D1 (18:52 UTC card) and D2 (20:16 UTC card, "Yes, JSON only") are recorded in the spec, the
  queue and `owner-rules.md`; criterion 3 removes every TOML reader `git grep -i toml` finds (core `toml.ts`,
  `load.ts`, `load.test.ts`, `locate.test.ts`, `node-only.test.ts`, shell `toml.test.ts`, `build.test.ts`,
  `vite.config.ts`, `select-browser-tests.test.ts` lines 130, 133, 265, `features.md` line 152, `this-repo` line 20).
  JSON plus schema checked by `automata check` (03:42 UTC), the example's drop-down and live text (16:09 UTC) and the
  batch going live after 10a to 10c (16:08 UTC) each have their criterion.
- **Counts.** The budget script at e20bfc8 gives core 2957 of 3500, tools 1612 of 3000, `pieces` 767 of 768, `play`
  321, `navigate` 418, `facade` 208, `start` 700 of 700, `base` 774: the spec's "Lines at 03d8861" column matches
  each. `loading` is in `pieces` today (`parts.ts` line 29) and imports only `parts` and `theme`, so its move out is
  real room. `start` at 700 of 700 is named as the tight one with the split rule (owner 14:23 UTC).
- **Core facts.** `loadGame` reads `automata.json`, then each file, checks the envelope, then `kindSchema(kind)`;
  `fromZod` writes "is not right: <zod message>": the words criterion 2 replaces. The framework's kinds are a
  module-wide map (`kinds.ts`), so keeping a game's kinds in its context is a real change, and `apart.test.ts` is the
  right check. `content(id)` throws for an unloaded id today, as criterion 5's new sentence builds on.
- **Principles and patterns.** DRY (one `checkFile`, one words table, one loader, one `startPlay`), KISS, YAGNI (the
  Boundaries list), separation of concerns (pure core, port in the shell, adapters outside) are named where they
  bite; Data Locality is dropped with its reason, as the patterns rule asks. Full words in names; no 2D/3D name needed.
- **Units and lanes.** S9-1 lane 2 (`packages/core/`, `packages/shell/`, lockfile), S9-2 and S9-3 lane 2; models per
  role match Settings and the owner's 19:15 UTC card (Opus for Fable roles while Fable is out). Slice end SE-1 to SE-5
  matches rows 9-w to 9-r. Row 9-p (c) moved to 12-p with its test.
- **Lessons carried:** parts by files on one shared branch; the 212 px box; keys tapped; a changed check named;
  the template's readers run; critics started by the coordinator; the example pin read against npm `preview`.

## Findings

### I1. `automata check` and `automata content` never learn the framework's own kinds

- UNIT: criteria 1 ("a kind the framework already has (`screen`, ...)" is a mistake) and 6 (a listed kind that is
  "neither the framework's nor in `"kinds"`" is a mistake; `automata content` "no longer runs the game's code" and
  "keeps its form: each file with its ... shape"); part S9-1a.
- TAG: Important.
- REQUIREMENT: criterion 6 as written must pass on the starter and the test game (S9-1a's own check), and on every
  example (S9-2).
- REASON: the tools depend only on core (`packages/tools/package.json` line 34). Of the framework's kinds only
  `controls` is defined in core (`input/controls.ts` line 169); `screen`, `hud`, `flow`, `theme`, `credits`, `page`
  and `episodes` are defined by the shell's `defineShellKinds` (`formats.ts` lines 264 to 270), whose only callers
  are shell `loadFiles` and two shell tests (Graphify). `automata check`'s `gate` calls `loadGame` with none of them
  defined, and `automata content` gets their shapes today only because it runs the game's code, which imports the
  shell (`content.ts` comment and `loadCode`).
- EVIDENCE: at e20bfc8, criterion 6 would name every screen, HUD, flow, theme, credits, page and episodes file of
  every game as "`"screen"` files have no shape written down yet"; criterion 1's "the framework already has `screen`"
  cannot be told in core when the tools call it; and `automata content` without the game's code loses every shell
  kind's shape (the envelope's only), so its answer does not keep its form.
- EXPECTED: one named way for the tools to know the framework's kinds and their shapes without the game's code.
- FIX (spec only): pick and name the way, its owner and its check. Two bounded options: (a) the shell gains a
  Node-safe entry (e.g. `@automataframework/shell/kinds`, `formats.ts`'s schemas and `defineShellKinds`, built as its
  own file) that the tools load from the game's own install with `createRequire`, as `check/words.ts` line 32 already
  finds the shell; or (b) core keeps a plain list of the framework's kind names for criteria 1 and 6, and `content`
  says "a framework file" for a shell kind's shape. Add a tools case: `automata check` on the test game names no
  screen, HUD, flow or page file; `automata content` on it gives a screen file's shape. Put the files in a part's row.

### I2. The card "is not in a game's build", but the plan mounts it from `start.ts`

- UNIT: criteria 8 ("The script the plugin adds and the card of criterion 9 are not in a game's build: a test builds
  the test game and finds neither the plugin's event name nor the card's words in its output") and 9; Files rows
  `live/MistakeCard.svelte` and `start/start.ts`, `make-host/make-host.ts` ("the card mounted"); S9-1b.
- TAG: Important.
- REQUIREMENT: criterion 8's build test, a check that fails by itself.
- REASON: the shell ships as two prebuilt files, `dist/index.js` and `dist/vite.js` (`vite.config.ts`
  `lib.entry`). Anything `start.ts` or `make-host.ts` imports is in `index.js`, so in every game's build, and a game's
  Vite cannot shake it out of a prebuilt file. A dynamic import does not help: the shell's chunks (the `?debug`
  library, `build.test.ts`) are files of every game's output too, and the test reads the whole output. The card's
  words would also come with it from the shell's compiled messages. The spec never says how the plugin's script, which
  runs outside the game's code, reaches the `changeContent` that `startGame` returns.
- EVIDENCE: `vite.config.ts` line 49 (`entry: { index: 'src/index.ts', vite: 'src/vite.ts' }`); Files table rows for
  `start.ts`/`make-host.ts` ("the card mounted"); criterion 8's sentence above.
- EXPECTED: the card and its listener reach the page only through the plugin in `serve`, and the port is found by a
  named handle.
- FIX (spec only): name the mechanism, e.g. a third shell entry `dist/live.js` (`@automataframework/shell/live`:
  `client.ts` and `MistakeCard.svelte`, with the three words it needs) imported only by the script the plugin adds
  in `serve`; `startGame` leaves its port where that script finds it (a global named once, as `words.ts`
  `__automataWords` is today, or a bus event); say which part owns `vite.config.ts`'s new entry and the package's
  `exports`, place `live` in `parts.ts` and the layer list accordingly, and keep the build test on a built test game.

### I3. With `later: true` the test game's state is made before its episode file is read

- UNIT: criteria 5, 11, 13 and 14 (14: "the guessed pick's episode files ... are read one at a time, after the pick
  of criterion 13 is made"); S9-1c.
- TAG: Important.
- REQUIREMENT: criterion 5: `content(id)` of a file whose episode is not read yet throws; criterion 11: the test game
  lists `content/level.json` as episode `one`.
- REASON: making a state reads the level. `createSession` makes one at once, `let current = begin(1)`
  (`play/session.ts` line 128), and `begin` runs `newState`, whose `init` in the test game reads
  `content('level')` (`game.ts` line 188), as does its start system `spawn` (line 69). With `later: true` and
  `level.json` in episode one, the session throws as it is made, before the menu; and criterion 13's New game pick,
  made before criterion 14 reads its episode, throws the same way. `nextEpisode()` is synchronous today (line 228),
  so "first read the episode" changes its shape too.
- EVIDENCE: the three lines above; criterion 14's order.
- EXPECTED: no state is made before the files its episode needs are read.
- FIX (spec only): criterion 14 reads the guessed episode's files first, then makes the pick; say what
  `createSession` does with its first state under `later` (none until a pick, or the first episode read before the
  session is made, and then which journey step of criterion 14 changes); say `nextEpisode` and `load` become async
  behind the read. Add a unit case: a game whose `init` reads its episode's file starts from the menu, New game and
  Continue under `later: true`.

### I4. The shell's TOML test and its fixtures have no owner

- UNIT: criterion 3 ("`toml.ts`, its tests and fixtures ... go"); "Building S9-1 in parallel" ownership.
- TAG: Important.
- REQUIREMENT: "S9-1 is cut into three parts that own different files"; every file the work changes has an owner.
- REASON: S9-1a owns core's `content/` and its tests; the shell's `tests/features/formats/toml.test.ts` and
  `tests/fixtures/toml/` (which load `.toml` through core's `loadGame`) are in no part's row, so once S9-1a removes
  TOML they go red in S9-1b's or S9-1c's runs with nobody allowed to delete them.
- EVIDENCE: `git grep -i toml` at e20bfc8: `packages/shell/tests/features/formats/toml.test.ts` lines 9 to 39,
  reading `fixtures/toml/flow.toml` and `toml/dark.toml`; neither path is in the three rows.
- EXPECTED: one part deletes them in the same commit that drops TOML.
- FIX: add both paths to S9-1a's row (and the Files table), so its own check covers them. Files: the spec.

### Nits (fix when the spec is next touched)

- N1. A kind's schema and the first three lines: with `"additionalProperties": false` (which the "`"sped"` is not
  something a level file has" sentence needs), a schema must list `format`, `id` and `kind`, or `checkFile` must check
  the shape without them. Say which, in criterion 1 and the core README, since S9-2 and the starter write kind files.
- N2. "Made with the seed the press will use": `newSeed` is `Date.now()` at the press (`session.ts` line 32). Say the
  seed is drawn when the pick is made and the press keeps it.
- N3. The tools' commands are at `packages/tools/src/features/commands/`, not `commands/` beside `features/check/`.
- N4. Criterion 3 calls the `this-repo` stack-line edit lane 1; edited with code it takes that code's lane (CLAUDE.md,
  "A repo's own skills"). S9-1 is lane 2 either way.
- N5. Criterion 2 and Reaches list the shell's `page.test.ts` and `page.spec.ts` as reading the old words; a search
  for "is not right" and "is missing" in `packages/shell/tests` finds none. Recheck so the pull request names only
  checks that change.
- N6. A second `webServer` in `playwright.config.ts` starts with every run of every piece; consider gating it to
  `live-content` (its own config or project), and put the CI time change in the pull request body.
- N7. The plan session ran at high effort; Settings name medium for plans. The owner's 19:15 UTC card (Opus for
  Fable) has no `owner-rules.md` line yet (the coordinator's).

## Edge cases

- Leaving mid-request: half-written file, hidden page, reload mid-typing, the other button during the guess: each
  has a named test. PASS (plan), but the guess case depends on I3's order.
- Slow or failed network: delayed and aborted episode reads, a failed menu read read again, the example offline with
  0 new requests. PASS (plan).
- Smallest phone: criteria 9, 10 and 16 measured on the small phone both ways and in the 212 px box. PASS (plan).
- WebKit: `preload`, `loading-tip`, `episode-files` on `tablet`; `live-content` on `computer` only, marked "assumed
  to pass, not tested" until SE-4's Safari walk. PASS (plan).

## CI

The plan commit e20bfc8 changes three docs only; this audit judges the plan, not a build. Its CI is the planner's to
report once its pull request can open.

## Verdict

e20bfc8 FAIL: 4 important (I1 to I4). Each is a change to the spec only. On a recheck this auditor reads only the fix
diff and gives its verdict in words.
