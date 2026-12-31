# Spec A characterization lock

Run `node scripts/characterize.ts` from the repository root after the frozen install, package build
and `pnpm exec playwright install --only-shell chromium`. It creates a private preview build,
compares the JSON snapshots here and exits on the first difference. A path such as
`states.starter.1` identifies the game and tick. Use `--three` for three consecutive checks
of one unchanged build. Each check opens a fresh browser.

The reference is `148aaf22ebbb67a90d77f8326173ceb93b4fab35`, Node 24.19.0 and Playwright 1.65.1
in Ubuntu 24.04 on x86-64 under WSL. The renderer uses [the shared launch options](../lib/chromium-3d.ts)
and the bundled headless Chromium. Both backends use SwiftShader. Keep Linux as the reference.
On native Windows, keep the checkout's LF endings. The figure verifier compares each row of
the published checksum table through its final character. A trailing carriage return prevents a match.
Run characterization separately from the shell build-lock test. That test creates the lock directory itself
and fails with `EEXIST` if a preview build already holds it.
For a different driver, record the base on that machine in a disposable checkout and compare
the change against that copy. Reserve `--record` for creating a baseline and inspect every changed file.

## What the checks cover

- The private build stops after the shell has loaded content and opened the stage. The driver uses
  the game's own context, one player and seed 20261222. It moves at (0.6, 0.8) for eight ticks,
  presses jump on the third and releases the stick for four ticks. `states.snap` contains the
  framework hash at start and after each tick. S21 walks the live game data before hashing.
  All 17 games had zero findings on this trace. An empty list in `plain-data.snap` records a clean scan.
- `frames.snap` covers each game's default look at Medium in a 640 × 360 viewport. It also covers
  the courtyard and material gallery across both backends and the four requested levels.
  Modern promotes High to Ultra after 120 injected 8 ms samples on WebGPU. WebGL2 keeps Modern
  at Low. Vintage requests Ultra directly on both backends so its full-resolution occlusion
  is tested separately from High. Plain and Automata use quality 3 for both High and Ultra.
- Each frame records the presented canvas. 3D adds the colour, owner and depth targets.
  The trace ends before readback. WebGPU records render and compute calls with their labels or
  attachment roles. WebGL2 records each sequence of draws with the same shader pair as one line,
  with the pair's SHA-256 followed by vertex counts in call order. Instanced draws count all instances.
  `shaders.snap` stores the composed texts in [compiler order](../../scripts/shaders/compile.ts).
  After them comes one line for each program of the [TSL modules](../../scripts/shaders/modules.ts) on WebGPU, then on
  WebGL2: its pipeline key, with the SHA-256 of the vertex and fragment text that the pinned `three` writes.
  Each WebGPU compute entry has one SHA-256 for its compute shader. Light clusters have one entry per
  light limit. Histogram counting and exposure resolution run in separate dispatches so all bins are complete.
- `digests.snap` covers the preview's built files, models, prepared textures and sounds, including
  every copy shipped with a game. The preview uses coarse environment bakes. Only [§1.3 stamps](../../docs/superpowers/specs/2026-12-22-framework-architectural-refactor-design.md#13-preservation-boundary)
  are masked. Their values are checked separately in `stamps.snap`. The first 32 bytes of a light
  file are its provenance. The next bytes contain the header, probe positions and lighting data.
- `api.snap` lists exported names per package entry, including types, re-exports and wildcard UI
  modules. `journeys.snap` records each Playwright title with its file and enclosing suites once
  across profiles. Listing journeys does not run them.

## Unified 3D baseline (U1a)

Run `node scripts/characterize-unify.ts` after the same install and build, with Playwright's
full Chromium installed. The recorder selects the software launch options for both backends.
Use `--three` to compare three fresh browsers on one private build. Only `--record` writes
[frames-unify.snap](frames-unify.snap) and [graphs-unify.snap](graphs-unify.snap).
Combine both flags to check three captures before writing either file.
The provisional reference uses the Windows x64 checkout of `e6d0face`. It leaves the earlier
Linux locks and approved pictures intact.

The Linux reference supersedes that provisional capture. We recorded 278 frames in
`frames-unify.snap` and 278 graphs in `graphs-unify.snap` on Ubuntu 24.04 x86-64 under WSL2
with SwiftShader on both backends. The 640 × 360 viewport includes pixel grids (0d) and
scattering skies (1a). The low pixel grid renders at 427 × 240.

Keys start with backend, game, preset and requested tier. The courtyard is `looks`, the material
gallery is `modern` and the hall is `sectors`. The 640 × 360 runs use the same tick sequence,
Ultra promotion and WebGL2 lowering as the original driver. Only the private build registers
Vintage and Modern alongside the sample game's Plain look. It exposes Modern controls for
Ultra and copies each node's declared reads and writes into its execution trace. The graph
records follow trace order, excluding diagnostic rows without a node declaration.

Extra views cover M4B vertex lighting (0c), solar time (1b), fog (1c) and clouds (1e).
These exercise the courtyard and gallery at the wide size. The gallery's solar clock advances
one hour per five seconds. The fog views raise and turn the camera or hold it for ten draws.
The original small fixtures retain their own locks.

Run `node scripts/shaders/rekey-check.ts <before> <after>` with files or directories to
check a key rename. It compares the multiset of ordered shader hashes separately on each
backend and reports removed and added keys. The original raw shader texts are hashed as
individual entries.

## Checking the lock

In a disposable copy of the 2D starter, changing the speed in `move` from 3 to 4 pixels per tick
changed `states.starter.1` from `584dfd7790ff2478` to `819105b3fb92aebe`. Restoring 3 matched again.
In a copy of the courtyard's `light.bin`, adding 0.125 to the first lighting coefficient changed
the digest prefix from `aec6b5bb` to `e606c4f9`. Changing only byte 31 kept `aec6b5bb` and moved
the separate stamp. The [boundary tests](../scripts/characterization.test.ts) exercise both
ends of that stamp, GLB binary data, splat points and the manifest fields.

## Times

Run `node scripts/characterize.ts --times times.json` on each revision in turn on the same idle
machine. Compare each game's tick and frame separately. Spec A §10.1 sets a 10% limit.
The isolated [browser journey](../../packages/shell/tests/journeys/characterization.spec.ts)
attaches the measurements to the report on main. A single CI sample never gates a change.

After one warm-up, each of five runs resets the game, steps 120 ticks and draws three frames.
The frame interval includes the wait for graphics completion. `times.snap` holds the middle
per-tick and per-frame milliseconds separately. Timing is excluded from equality comparisons.
These are desktop software-renderer measurements. Real-device performance not measured.

## A-25d body names

No body type spelling is covered by a bake digest or recorded state hash. The list of files retained for that reason is empty. The three JSON fixtures now use `static` in `3d/tests/fixtures/aim-range/scene.json`, `physics/tests/fixtures/wall-and-trigger/scene.json` and `worlds/tests/fixtures/play-room/room.json` under `packages`. The environment compiler also writes `static`.

The old names remain in the scene and prefab file upgrade, its compatibility tests, the camera check for unparsed scenes and the older-content fixture. The [snapshot test](../../packages/physics/tests/features/bodies/position.test.ts) compares both spellings after stepping the same world.
