# Plan audit 1: roadmap step 5, saves

- Current task: plan audit of Framework draft #158, `docs/superpowers/specs/2026-12-08-step-5-saves-design.md`.
- Last commit examined: 3e9579c (the PR head), against `main` b85c71c. Audit written 2026-12-08T18:24Z.
- Next step: the planner fixes I1 to I4; this auditor rechecks only the fix diff.
- Open decisions: D1 to D4 are the owner's and stay open (allowed); I4 may add one more card.

Auditor: Opus 5.5, medium, a fresh thread. Read: `CLAUDE.md`, `REVIEW.md` and the `review` skill from `main`; the
spec, the queue diff and the live-state file at 3e9579c; the code the spec names at b85c71c; Graphify at b837c1f
(`createSaves`: 7 core tests + `start.ts` `begin()`; `createSession`: `begin()` only, both as the spec's Reaches
says); the D2 mockup artifact (five boards: rows phone/computer, tiles phone/computer, the sign in play).

**Verdict: 3e9579c FAIL: 4 important.**

## Verified (no finding)

- Line budgets at b85c71c (`bun scripts/check-line-budgets.ts`): pieces 1194/1200, flow 728/750, start 850/850,
  screens 815/850, look 546/550, core 2551/3500, as the spec says. Shell total 7650; D4's splits give 8150.
- Layer move is sound: `saves-screen` imports only core and itself; its readers are `host/host.ts` (type `SaveRow`
  only), `screens/List.svelte` and `start/start.ts` (`files.ts`). `start/host.ts` imports nothing from `debug`,
  `flow`, `play` or `navigate`; its only importer is `start/start.ts`. So `make-host` after `debug` holds.
- `session.save()` is called from `navigate.ts:196` on pause and from `nextEpisode()`; a hidden page goes through
  `navigator.hidden` -> `send('pause')`, so the hidden-page save takes the same path. `stage.draw` -> `present()`
  renders synchronously (`2d/renderer.ts:128`), so draw-then-copy in one step is possible as the first edge case asks.
- Core: `fileSchema` is `looseObject`, so unknown keys pass through today; the spec's explicit check in `parse` and
  `write` is needed and planned. The step is fixed at 60 a second (`core/input/loop.ts:4`), so "60 ticks are a
  second" holds. `put()` already returns `cannotKeep()` on a throw.
- Owner rules: full words in names (`keptPicture`, `takePicture`, `createSavingSign`, `played`); 2D/3D only on
  `position2D` (exists in core); example on Koota + the store, `config/`/`screens/`/`content/`, top bar, "Click to
  try"; no "Bring in a save" or copy button in the example, README says how a game turns them on; patterns named
  (design, architecture, game) with the rule to drop one that does not fit; models named per role per Settings.
- Queue rows 5, 5-t, 5-w..5-r match the spec's units. SZ-build marked done.

## Findings

### I1. Important: the new journey does not reach the device matrix, and its CI pins are not named

- UNIT: spec "Files, S5-1", plan S5-1.2, "Reaches", "Edge cases: Safari's engine".
- REQUIREMENT: criterion 12 ("a journey on the device matrix"); `REVIEW.md` Order 2 (Reaches lists every reader).
- REASON: the plan adds `saves.spec.ts` to `phone-webkit` only. `playwright.config.ts` gives the `tablet` (iPad,
  WebKit) and `computer` profiles fixed `testMatch` lists, so a new shell journey runs on neither unless listed.
  `tests/scripts/select-browser-tests.test.ts:41` pins `phone-webkit` to `look|moves` and every other shell journey
  to tablet + computer, so the plan's change breaks or bypasses that pin. Neither file is in Files or Reaches. Also
  `tools/tests/journeys/newcomer.spec.ts` plays, saves and loads on all three profiles (config comment, C10) and
  goes through `session.save()`; it is not in "Journeys reached".
- EVIDENCE: `playwright.config.ts:24-46`; `tests/scripts/select-browser-tests.test.ts:28-44`.
- EXPECTED: `saves.spec.ts` runs on small-phone, tablet and computer; WebKit coverage named as the tablet profile
  (and phone-webkit only if the pin test is updated with it); Reaches lists both files and the newcomer journey.
- FIX: spec text only: a Files row for `playwright.config.ts` (tablet + computer lists, and phone-webkit if kept)
  and `tests/scripts/select-browser-tests.test.ts` (the pin, changed in the same commit, named in the PR); add
  `newcomer` to "Journeys reached"; in criterion 2 and the WebKit edge case, name the tablet profile.

### I2. Important: the picture is only proven on WebGL, but the 2D renderer prefers WebGPU

- UNIT: criterion 2, edge case "Safari's engine".
- REQUIREMENT: criterion 2 (a real picture on every engine; "Review focus" line 1); owner rule: a skipped device
  check is marked "assumed to pass, not tested".
- REASON: `packages/2d/src/features/renderer/renderer.ts:45` asks PixiJS for `preference: 'webgpu'`. CI's headless
  Chromium and Playwright's WebKit most likely fall back to WebGL, while the owner's Mac and iPad Safari can take
  WebGPU. Reading a WebGPU canvas back differs from WebGL; the fallback (no picture when it reads clear) would hide
  a failure as a dashed box, so criterion 2 can pass in CI while the owner's devices never show a picture.
- EVIDENCE: `renderer.ts:16-17,45-47` (`rendererName2D()` reports which ran).
- EXPECTED: each picture run records `rendererName2D()`; WebGPU is either run (e.g. a Chromium run with WebGPU on)
  or named "WebGPU: assumed to pass, not tested", and the owner's walk (SE-4) has a step that checks a save card's
  picture on the Mac and the iPad.
- FIX: spec text: criterion 2 and the WebKit edge case, plus one line in the SE-4 row.

### I3. Important: new pause-screen UI has no mockup

- UNIT: D2, criteria 8 and 9.
- REQUIREMENT: owner rule MOCKUP FIRST (2026-12-08 13:10 UTC): a mockup of any new UI before it is built.
- REASON: S5-1 adds two things to the pause screen: the saving sign over it (criterion 8 measures it there, and the
  spec says that is where it is seen in step 5) and the "This device can't keep saves" notice (criterion 9). The
  mockup's only sign board shows it in play over a HUD; no board shows the pause screen or the notice.
- EVIDENCE: mockup `project/canvas.json` boards: Main, RowsComputer, TilesPhone, TilesComputer, SavingSign ("The
  saving sign, in play").
- EXPECTED: boards for the pause screen with the sign and with the notice, small phone and computer, shown to the
  owner before that part of S5-1 is built.
- FIX: add the boards to the mockup; name them in D2 (or a line under it) and make S5-1.7/S5-1.8 wait on them.

### I4. Important: deleting a save is left out with no owner decision, against the CRUD standing rule

- UNIT: "Boundaries" ("Not built: ... renaming or deleting a save").
- REQUIREMENT: `REVIEW.md` standing rule: "Every journey creates, reads, updates and deletes what a person can make
  in it, and the journey tests cover all four."
- REASON: this slice is the saves journey; a person makes saves and writes over them, but cannot delete one, and
  the spec drops delete on the planner's call. Leaving out what a standing rule asks is the owner's choice.
- EVIDENCE: spec "Boundaries", first bullet; no owner line cited for it.
- EXPECTED: either a delete in S5-1 (with its mockup, its words and a journey), or an owner card that keeps it out
  of step 5 with its answer recorded.
- FIX: add D5 to "Product decisions" with a recommendation, and make the boundary line cite its answer.

### Nits

- N1. Criterion 9 says "the session tries once more without the picture"; the Files row puts the retry in core's
  `saves.ts` and S5-1.3 tests it in core. Say one owner (core, as the tests have it).
- N2. Core's existing `cannotKeep` words end "then save again." (`saves.ts:42-48`); the new pause notice ends "then
  pause again." Pick one sentence for both.
- N3. Criterion 2's "holds the player's colour": palettes change the players' colours (`theme/palettes.ts:9-13`).
  Say under Normal, or "the colour the player was drawn in".
- N4. `architecture.test.ts:40`'s test name spells the layer order; it changes with the list.
- N5. Criterion 14 names `content/` but not what goes in it (step 4's example has none). Name it (e.g. where the
  stars are), or drop `content/`.

## Edge cases (as planned; checked against the code, not run: this is a plan audit)

- Leaving mid-save: planned as one synchronous step; possible, since `present()` renders synchronously. PASS (plan).
- Slow or failed network: offline journey with a request count. PASS (plan).
- Smallest phone: criterion 7 measures, sideways, biggest text, Spanish. PASS (plan).
- WebKit: planned on `phone-webkit` only; see I1 (tablet is WebKit) and I2 (WebGPU). FAIL until fixed.
