# Should math/ik replace fabrikIK?

**No.** Keep the framework's own `fabrikIK` in M4A.1s and in the tick hash, as D7 requires.
The unconstrained solver meets the [section 6.1](../../specs/2026-12-27-m4a1-m4a4-characters-clips-cloth-seams-photo-compass-design.md#61-two-spikes-first-unit-r) criteria for later consideration.
Its adapter saved eight lines in the comparison below. That saving alone does not justify a new direct dependency
on `math` in `3d`. A later switch needs owner approval.

## What the engines returned

Each run solved 10,000 chains with `fabrik3.solve` from `math/ik` 0.2.0. Two runs per engine on the same
arm64 Mac gave these SHA-256 hashes. All 10,000 chains moved, every base stayed fixed and every coordinate
was finite. The largest change in bone length was below `9e-16` metres.

| Engine | Unconstrained joint positions |
| --- | --- |
| Node 24.22.3 (V8) | `75ee1f4ee99e5e86d563915a214a482664301d8e0789a43e032ee0125121d3c8` |
| Bun 1.4.4 (JavaScriptCore) | `75ee1f4ee99e5e86d563915a214a482664301d8e0789a43e032ee0125121d3c8` |
| Apple WebKit 27.2 (2388) | `75ee1f4ee99e5e86d563915a214a482664301d8e0789a43e032ee0125121d3c8` |

## What eight iterations missed

Of 1,691 targets beyond the chain's length, 154 finished more than 1 mm farther from the tip than necessary.
For these targets, place each joint on the ray from the base to the target at its cumulative bone length.
That reduced the count to zero. The full corpus with this correction gave
`8e62e7feea8b41fad53db9b998c684f526b8a4723d783fba498e66b30b4ab690` on all three engines.

For six-joint chains, the library and the direct solver each missed 13 of 904 reachable targets by more than 1 mm.
We counted a target as reachable when its distance from the base lay between
`max(0, 2 × longest bone − total length)` and the total length.
M4A.1s should test near full extension as well as a comfortable reach.
Eight iterations alone give no millimetre guarantee.

## Cost and determinism

- The installed `math@0.2.0` manifest and licence say MIT. It has no runtime or peer dependencies.
  The package is 3,373,913 bytes unpacked. A standalone browser bundle exporting `createChain3`, `addBone`,
  `solve` and `isReachable` measured 11,496 bytes minified and 3,983 bytes gzipped.
  Both reports use ES2022 modules, esbuild 0.28.2, no licence comments and gzip level 9.
  These sizes exclude the game and any savings from shared modules.
- The adapter took 14 nonblank lines to turn flat rows into bones, set the limits, solve and flatten the ends.
  Handling unreachable targets brought it to **28 lines**. A direct forward and backward solver with the
  same inputs and correction took **36 lines**. Both counts include imports and exclude test data,
  hashing and the shared conversion to local rotations. The spec estimates about 70 lines for the full solver.
- The free joints bypass `rotateTowards`. The passes use `Math.sqrt` for lengths and can use `Math.abs`
  to test progress. The quaternion helper `getBoneRotation` never runs on this path.
  Rotor limits can call `Math.acos`, `Math.sin` and `Math.cos`. Hinges can call `Math.atan2`.
  Matching positions here give no guarantee for those paths.

## Reproduce the position hash

1. Start at `c234cd0195a4a828925a6a43c58cc851b073e279`. Install `math@0.2.0` separately.
   Seed an unsigned 32-bit state with `0x4a1f`. Before each draw, replace it with
   `(1664525 × state + 1013904223) mod 2^32`. Divide by `2^32` to get `u`.
2. For index `i` from 0 through 9,999, use `2 + (i mod 11)` joints. Draw independent world coordinates
   in XYZ order, root first, each `2u − 1` metres. Draw the target's three coordinates next, each
   `3 × (2u − 1)`. Keep one continuous stream.
3. Start a fresh `createChain3()` for each chain. Call `addBone` on consecutive pairs in order.
   Keep the fixed base and default joints. Set `maxIterations` to 8, `solveDistanceThreshold` to 0.0001
   and `minIterationChange` to 0. Call `solve` even outside reach for the table above.
4. Append the base and each solved bone end in XYZ order. Hash the concatenated 209,985 little-endian
   binary64 values once, without counts, padding or rounding.
