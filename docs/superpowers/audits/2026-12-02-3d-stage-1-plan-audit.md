**1cfd155 FAIL: 4 important**

- Task: plan audit of the Stage 1c spec (`docs/superpowers/specs/2026-12-02-3d-stage-design.md`), PR #66.
- Last commit examined: 1cfd155 (branch `claude/project-thread-strg0b`); `main` read at 160e329.
- Next step: the spec author fixes I1 to I4; this auditor rechecks only the changed lines.
- Open decisions: none for the owner.

Audited 2026-12-02 00:33 UTC by Opus 5.5, medium. Read `review`, `REVIEW.md` and `docs/superpowers/features.md` from
`main`; read the spec at 1cfd155; checked the code it reaches with Graphify (index at 160e329) and the files.
Klipp and Rapier probe results were taken as reported (a throwaway probe, not rerun here). The spec is a doc (lane 1);
the findings are about the build it authorizes.

What holds: Klipp and Rapier exist at the pinned versions; `openStage` has exactly the two callers the spec names
(`2d/src/features/run/run.ts` `start`, `shell/src/features/start/start.ts` `begin`); `state.physics` exists and is
null since 1a (`core/src/features/game/game.ts`); `withWorld` keeps the Koota world off the JSON as described;
physics in its own package keeps Rapier out of 2D games; "the camera's turn is state, the shot is not" is the right
split for Node replay; Command for cutscene `set`, Memento for physics, Strategy for the stage and Adapter for Klipp
fit. A new package npm has never seen is left out by `scripts/publish-preview.ts` (header of `publish.yml`), so the two
new packages publish nothing on merge.

## Findings

### I1. Criterion 7 cannot pass as written: `tick` and `update` differ between watching and skipping

- UNIT: Cutscenes section, criterion 7, U1. TAG: Important.
- REQUIREMENT: criterion 7 ("skipping at every tick ... gives the same `hashState` as watching it to the end").
- REASON: every `step` adds 1 to `state.tick`, and `tick` is in the hash; a cutscene watched for N ticks ends N ticks
  later than one skipped at tick k, so the hashes differ by construction. The spec also says only that inputs are
  ignored and physics does not step; it does not say `game.update` stops, so a game's own timers and enemies would
  advance while watching and not after a skip.
- EVIDENCE: `packages/core/src/features/game/tick.ts` `step`: `next.tick += 1` after `game.update`;
  `core/src/features/plays/hash.ts` `hashState` hashes `serialize(state)`, which keeps `tick`.
- EXPECTED: the spec says exactly what is equal: e.g. while a cutscene plays `step` does not call `game.update` and
  does not step physics, and skip advances `tick` (and the cutscene tick) to the cutscene's end, so the full
  `hashState` is equal; or criterion 7 compares a named projection. Either way `state.cutscene` is null in both.
- FIX: the Cutscenes section and criterion 7 only. One or two sentences.

### I2. Files the build must change are not owned by any unit, and one is owned by another slice

- UNIT: "The build as units" and Boundaries. TAG: Important.
- REQUIREMENT: the spec's own ownership table ("Only the files above") and the 1e boundary (`saves/`).
- REASON: three seams are not in any unit's Owns column:
  (a) `core/src/features/game/tick.ts` `step`: physics must step there (U3 says "inside `step`") and the cutscene
  gate must live there (U1); neither owns it.
  (b) loading a save: Graphify shows `restore` (world snapshot) has one caller, `core/src/features/saves/saves.ts`
  `rebuild`. "`restore` rebuilds the world from them" for physics needs that path, and `saves/` belongs to 1e.
  (c) `__automata.stats().camera` (criterion 1): `__automata` is built in `shell/src/features/start/api.ts`
  `createApi` and in 2d's `run`; neither file is owned for that line.
  Also, core cannot import the physics package, so `serialize` and `rebuild` need a registration point in core
  (a small hook physics registers, Service Locator style); the spec does not name it.
- EVIDENCE: Graphify callers of `restore`: `saves.ts` `rebuild` only; callers of `serialize`: 2d `run`, `hashState`,
  shell `createApi`, tools `play`, `world.test.ts`.
- EXPECTED: each of `tick.ts`, the `saves.ts` `rebuild` line, `api.ts` and 2d `run`'s stats line is owned by a named
  unit, the core hook is named, and the 1e overlap is handled like the 1b A one (single shared lines, the second to
  merge takes `main` in).
- FIX: the units table and Boundaries only.

### I3. The scene query (spring arm, cut-away) needs physics, but 3d does not depend on it

- UNIT: Packages, "The three modes". TAG: Important.
- REQUIREMENT: completeness of the integration the build is authorized for.
- REASON: the spring arm's shape cast and the orbit cut-away's ray run on Rapier ("with the scene query given by
  physics"), yet `@automataframework/3d` lists only core, `pixi.js` and Klipp. Either 3d imports physics (then every
  3D game ships Rapier, and the dependency must be listed) or 3d takes a query interface that physics fills (then the
  interface and what happens with no physics world are unstated). A builder would have to choose.
- EXPECTED: the spec names the seam: e.g. a `SceneQuery` (`castRay`, `castShape`) in 3d's camera Adapter, filled by
  physics, and with no physics world the spring arm stays at far and nothing is cut away.
- FIX: the Packages bullets and the modes paragraph.

### I4. Turning the camera by Mac trackpad and by mouse is not designed, and the mouse path is in 1b A's folder

- UNIT: "The three modes", Input paragraph; criterion 2. TAG: Important.
- REQUIREMENT: `REVIEW.md` standing rule "touch first, then gamepad, then keyboard and mouse, with the Mac trackpad
  first class".
- REASON: the spec turns the camera with "the mouse with a button held" and says nothing of the trackpad (a
  two-finger drag arrives as `wheel` events; click-and-drag on a trackpad is awkward). The controls schema has only
  `keys` and `pad` sources (`core/src/features/input/controls.ts`), and no file in `packages/*/src` handles `wheel`,
  so a mouse or trackpad source for a stick is new code in `input/`, which the spec gives to 1b A. The `skip` and
  `camera` actions are per-game `controls` entries today; the spec does not say whether a 3D game must declare them
  or core supplies them.
- EXPECTED: criterion 2 names a trackpad walk (two-finger drag turns the camera, pinch or two-finger zoom where the
  mode zooms); the spec says which unit adds the mouse and trackpad source and how it avoids 1b A's `input/` (as it
  does for the touch drag region); and it says where `skip` and `camera` come from.
- FIX: the Input paragraph, criterion 2 and the units table.

### N1. Nit: "Prototype" names a factory

One factory per mode built from level numbers is a Factory Method or Type Object (modes defined by data), not
Prototype (cloning a configured instance). Rename, or make the modes clones of a configured preset.

### N2. Nit: "Dirty Flag" is named in the Drawing heading but never described

Say what is cached and what marks it dirty (e.g. a mesh's transform rebuilt only when its draw arguments change), or
drop the name.

### N3. Nit: the two new packages need the owner's first publish

`publish-preview.ts` skips a package npm has never seen; the first version and its trusted publisher are the owner's
step outside the repo. Until then `create-automata` cannot make a 3D game from npm. Say so in Boundaries so the
build's report lists it as an owner step.

### N4. Nit: the stack list does not name Klipp

"which the stack names" holds for Rapier; `this-repo`'s Stack lists Rapier but not Klipp (nor its canary `math`). If
the roadmap doc is the source, cite it; the build adds Klipp to `this-repo`'s Stack line.

### N5. Nit: reduced motion

Klipp's impulse, noise and blends should honour the access settings' reduced motion (1b A) when that lands; a
one-line note in Boundaries is enough.

## Design patterns

Checked against gameprogrammingpatterns.com: Game Loop and Update Method (the existing `step`), Command (cutscene
`set`), State (cutscene running or not), Object Pool (meshes), Component (body handle as a Koota trait), Event Queue
(the bus for captions and objective), plus Strategy, Memento and Adapter from the wider catalogue, all fit. N1 and N2
are naming only. Service Locator fits the core hook asked for in I2.

## Verdict

1cfd155 FAIL: 4 important (I1 to I4). Five nits do not block.
