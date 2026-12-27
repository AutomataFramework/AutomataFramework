# Should SkeletonUtils.retarget replace fitPose?

**No.** Keep `fitPose` for the M4A.1t `retarget` modifier and the clip importer under D7.
The three engines agree, but the library still needs the framework's rest alignment.
Once both paths share that work, the adapter adds 35 lines and produces different pose bytes.

## What the engines returned

Two runs per engine on the same arm64 Mac gave these SHA-256 hashes for 1,000 poses.
Both methods used the same input sequence. All outputs were finite.

| Engine | three 0.188.0 with rest offsets |
| --- | --- |
| Node 24.22.3 (V8) | `0345a545448c4539b95a12761214dff94781413d3f1c5574d8fb1603198c0cca` |
| Bun 1.4.4 (JavaScriptCore) | `0345a545448c4539b95a12761214dff94781413d3f1c5574d8fb1603198c0cca` |
| Apple WebKit 27.2 (2388) | `0345a545448c4539b95a12761214dff94781413d3f1c5574d8fb1603198c0cca` |

| Engine | Direct fit from [section 5.1](../../specs/2026-12-27-m4a1-m4a4-characters-clips-cloth-seams-photo-compass-design.md#51-the-importer) |
| --- | --- |
| Node 24.22.3 (V8) | `568e92b57d16bfad8588c33b9ccbdc30eb74ce981de75c6daf36e45a747c1cb2` |
| Bun 1.4.4 (JavaScriptCore) | `568e92b57d16bfad8588c33b9ccbdc30eb74ce981de75c6daf36e45a747c1cb2` |
| Apple WebKit 27.2 (2388) | `568e92b57d16bfad8588c33b9ccbdc30eb74ce981de75c6daf36e45a747c1cb2` |

With names and hip scaling alone, `SkeletonUtils.retarget` missed the direct fit by more than 0.1° at
a mapped joint in 667 poses. The worst error was 19.599°. All three engines returned
`73cda62da4d4b7bf8ceb8f09a8441f80ecc8935b62542fa5b0d329d731ccd287` for this control.
With `localOffsets`, the worst error fell below 0.000535° and the largest hip component error was below
`2e-16` metres. We measured local angles as twice the inverse cosine of the clamped absolute dot product
of normalized quaternions. Agreement within an angle tolerance still permits different replay hashes.

## Cost and determinism

- The installed `three@0.188.0` manifest and licence say MIT. It has no runtime or peer dependencies.
  The package is 19,225,311 bytes unpacked. `3d` already depends on it. A standalone bundle of
  `retarget`, `Bone`, `Object3D`, `Skeleton`, `Quaternion`, `Matrix4` and `Vector3` measured 258,277 bytes
  minified and 57,750 bytes gzipped with the [same settings](fabrik.md#cost-and-determinism).
  A game that already bundles these classes can share them.
- The prototypes shared 62 nonblank lines for quaternion arithmetic, joint lookup and rest alignment.
  The library needed another 50 lines for the skeleton trees, offsets, pose transfer and flat output.
  The direct fit needed 15. That gives **112 adapter lines versus 77 direct lines**, including imports
  and excluding fixtures, diagnostics and hashing. The spec estimates about 160 lines for the full fit module.
- Matrix decomposition uses `Math.sqrt`. Changing a bone quaternion also updates its Euler angles through
  `Math.asin` and `Math.atan2`. Object creation calls `Math.random` for identifiers. A traced run reached
  all four calls. The probe reads only quaternions and hip positions. Neither identifiers nor Euler angles
  enter the hash. The direct fit needs only arithmetic and `Math.sqrt` after pose generation.

## Reproduce the pose hashes

At `c234cd0195a4a828925a6a43c58cc851b073e279`, `checkPoses` and `fitPose` are planned functions.
This probe used temporary implementations of [sections 4.1, 5.1 and 6.2](../../specs/2026-12-27-m4a1-m4a4-characters-clips-cloth-seams-photo-compass-design.md).
These limits define only the probe inputs. Repeat the comparison when M4A.1e supplies the final table.

1. Load `automata-boy` and `automata-girl` with `readGlb` and `readRig` using `boneNames('own')`.
   For [Harbour](../../../../packages/characters/tests/template.test.ts), use the second rig and change
   `head` to `crown` in both the nodes and the map. Its mesh edits leave the skeleton unchanged.
   All three rigs have 63 joints. Cycle through the six ordered pairs in the order above, source first,
   skipping self-pairs. Start with the first pair and reuse each pair of skeletons.
2. Start each `checkPoses` list with rest. Follow `humanJoints` order. For each enabled axis in XYZ order,
   append its low then high pose, each starting at rest. Postmultiply that joint's rest quaternion by the
   local turn using `core` sine and cosine of `degrees × π / 360`. Store XYZW in a `Float32Array`.
   For each unmapped joint in rig order, append one +30° pose per axis. Each list has 221 entries.

| Part on either side | X degrees | Y degrees | Z degrees |
| --- | --- | --- | --- |
| Hips | ±30 | ±45 | ±20 |
| Spine | ±30 | ±25 | ±20 |
| Chest | ±25 | ±30 | ±20 |
| Neck | ±35 | ±50 | ±25 |
| Head | ±20 | ±30 | ±15 |
| Shoulder | ±20 | ±20 | ±30 |
| Upper arm | ±90 | ±60 | ±90 |
| Lower arm | 0 to 140 | Off | Off |
| Hand | ±60 | Off | ±30 |
| Upper leg | ±90 | ±40 | ±40 |
| Lower leg | 0 to 120 | Off | Off |
| Foot | ±40 | Off | ±20 |
| Toes | ±45 | Off | Off |

3. Use the [same generator](fabrik.md#reproduce-the-position-hash) with seed `0x4a17`.
   Select entry `floor(221u)`, then add `(u − 0.5) / 2` metres independently to each rest hip coordinate
   in XYZ order. The 1,000 draws of a pose index covered 216 distinct indices.
4. Use the next mapped child along the spine to the head or along each limb. Derive directions from the
   translations of the bind matrices. For unit directions `s` and `t`, normalize `[s × t, 1 + s · t]`
   to get `A`. Use identity at tips. Normalize local rest rotations and each parent-first world product.
   Normalize each input local turn as well. Divide components by the square root of the sum of squares.
   Form the offset as `inverse(sourceRest) × (inverse(A) × targetRest)` in world space.
5. For the direct fit, normalize each source world turn times its offset. Remove the target parent's
   world rotation to get the local turn. Scale the hip displacement by target over source rest hip height.
   For the library, build two `Object3D` roots with bones in rig order, including local scales.
   Normalize bone quaternions on input. Update world matrices before binding each skeleton and after
   setting each source pose.
   Pass target-to-source names, the source hip name, the height ratio, negative source rest hips as
   `hipPosition` and offset matrices keyed by target name as `localOffsets`. Keep the other defaults.
6. Normalize mapped local rotations with nonnegative W. Keep unmapped locals at rest. Append each target's
   252 float32 rotation components in joint order, then the three hip displacement components at full precision.
   Widen each rotation component exactly to binary64. Hash all 255,000 values as one little-endian binary64
   stream per method. The source rotations and absolute hips in the same encoding give
   `e75d0018658e5779612234bfee5798547e602b79de8efd578c4d1b7635528103`.
