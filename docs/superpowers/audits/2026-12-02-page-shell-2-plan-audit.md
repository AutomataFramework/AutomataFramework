- Task: plan audit recheck of Framework PR #68 (Stage 1b part B, the page around the game), cycle 2.
- Last commit examined: 798ba49 (PR head, body as of 00:50 UTC).
- Next step: none for this reviewer; the build goes on and the implementation review follows.
- Open decisions: none.

**798ba49 PASS**

Recheck of the changes only, 2026-12-02 00:50 UTC. Reviewer: Opus 5.5, medium (same as cycle 1).

## Cycle 1 findings

- I1 fixed: criterion 9 and the 2d line now say `scale * min(cap, devicePixelRatio)`; pixel art is named (no change,
  Graphics left off its settings screen); a journey checks the backing size at DPR 2.75.
- I2 fixed: `graphics: 0 | 1 | 2 | 3`, `fits: levelOf(v, 3)`, a stored 4 falls back to Auto.
- I3 fixed: `languagePicked` and `flashSeen` in `Settings`, each with `fits` and unit tests.
- I4 withdrawn, the reviewer's error. The builder's evidence holds: the shell journeys build the test game with Vite
  (`packages/shell/tests/lib/test-game.ts:10,29`, default code splitting) and `serve()` serves any file in the build
  folder (`test-game.ts:58-72`); `tests/lib/bundle.ts` is used only by 2d, core and tools tests. Checked the published
  `@mori2003/jsimgui@0.14.0` tarball: `build/loader.js` is 1,224,533 bytes and carries its WebAssembly inline
  (`findWasmBinary` decodes an embedded binary), so no separate `.wasm` request; licence MIT. Criterion 11 now names the
  owner's choice.
- I5 fixed: the 3D build's U2 files are listed as shared; `limitPixelRatio(cap)` goes onto the core stage interface
  whichever merges first.
- I6 fixed: both filters and the once rule, with unit tests.
- I7 fixed: `host.notice` stays for the screen it explains, pop-ups carry news not tied to a screen; `{ ask, yes }`
  stays a flow screen, the dialog is only for questions outside the flow.
- I8 fixed: core `popup(word)` / `takePopups()` Event Queue; `ShellEvents.popup` added, `bus/bus.ts` named.
- N1 to N7 addressed. The layer order is given in full and fits the reads it needs (`debug` after `navigate`, `parts`
  below `host`, cross-layer wiring in `start`). `defineShellKinds` exists (`formats/formats.ts:162`); the new
  `when: "can-fullscreen"` and `shows: "fullscreen"` sit beside the existing `when` and `shows` enums.

## Nits (new, never block)

- N8. `## Reaches` still names index 160e329; main is fba5a89 and Graphify at fba5a89 gives the same callers (docs only
  between). Say so when the body is next edited.
- N9. `gpu.ts` reads the renderer name through `WEBGL_debug_renderer_info`, which some browsers mask or leave out; when
  the name is unknown, treat it as a graphics card (no note), and test that case.
- N10. `navigate/navigate.ts` `fail(error)` is a third slice in that file (1e owns `navigate/`): keep the edit to the one
  method so the second to merge takes main in cleanly.

## Checked

Read only; no code ran. Read `packages/shell/tests/lib/test-game.ts`, `formats/formats.ts`, the `jsimgui` 0.14.0
tarball from npm, and the PR body at 798ba49.
