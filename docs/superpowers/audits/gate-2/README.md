# Gate 2: one renderer, after phase 3

**Verdict: `PASS`** at `a0fb9409a6051319abafd1744b7e8ad9ba71ca90`, with the timing exception and missing Linux comparison in section 4.

[Spec A §10.2](../../specs/2026-12-22-framework-architectural-refactor-design.md#102-the-units) defines this gate. It closes phases 2 and 3. The same renderer now draws 2D and 3D.

| # | Criterion | Result |
| --- | --- | --- |
| 1 | Tests and CI, including all six 3D packages | `PASS`, 446 of 446 local tests |
| 2 | Frame hashes match the newest records | `PASS` after the A-24d refresh, with the Windows shell comparison below |
| 3 | Every picture recorded again under rule P3 has a review | `PASS`. Owner sign-off remains due on the provisional pictures. |
| 4 | State hashes and bake digests against A-01 | `PASS`, with the two Gate 1 starter exceptions |
| 5 | Tick and frame times within 10% of A-01 | `PASS` on Mac; Windows-proxy exception and missing bare-Linux run listed for `[!]` Gate A |
| 6 | 600 frames in each look | `PASS` on desktop Chromium. Phone sign-off is due at `[!]` Gate A. |
| 7 | Independent visual review and Spec A §1.5 checklist | `PASS`, both looks and 9 of 9 answers |

## 1. Tests and CI

[Run 51859223249](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51859223249) passed on `main` at the gate commit. The [preview](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51859223177) and [npm publish](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51860825724) runs passed too.

CI skips the 3D packages. The full local `pnpm test:browser:3d` run and the additional `pnpm test:browser:3d:webkit` run passed 303 / 303 tests on Mac and 143 / 143 on Windows.

| System | Packages or profile | Passed | Failed | Skipped | Retries | Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Mac | `3d`, `sample-3d`, `worlds`, `physics`, `characters-3d` | 199 / 199 | 0 | 0 | 0 | 9m 01s |
| Mac | `examples-3d`, tablet | 43 / 43 | 0 | 0 | 0 | 22m 11s |
| Mac | `examples-3d`, computer | 43 / 43 | 0 | 0 | 0 | 23m 07s |
| Mac | Apple WebKit 27.2 | 18 / 18 | 0 | 0 | 0 | 3m 08s |
| Windows | `examples-3d`, small phone | 143 / 143 | 0 | 0 | 0 | 1h 48m 16s |
| **Total** | | **446 / 446** | **0** | **0** | **0** | |

## 2. Corpus against `A-01` (`56712b5f`)

- **Bakes.** All 247 digests match A-01. The 3D starter's base figure moved to `base-figures/models/` with the same digest. All 294 stamp values across 103 files match the gate record. Content changes since A-01 changed stamps separately from the baked bytes.
- **States.** All 17 traces match the gate record, 221 of 221 hashes. Only `starter` and `starter-3d` differ from A-01, as [Gate 1](../gate-1/README.md) recorded for A-13a. The plain-data scan found 0 issues.
- **Inventories.** The gate records match 67 of 67 public API entries, 1,499 of 1,499 journeys and 397 of 397 compiled programs in [shaders-a-24d.snap](../../../../tests/characterization/shaders-a-24d.snap).
- **3D.** All 47 owner targets, depth targets and node traces match the prior A-24d record. In [frames-a-24d.snap](../../../../tests/characterization/frames-a-24d.snap), 11 frames changed presented pixels, colour and passes. Another 18 changed only pass metadata. The remaining 18 match in every field. The 18 metadata-only changes cover `looks`, `modern`, `seams`, `troupe`, all Vintage tiers on both backends, Modern Low and Medium on WebGPU and all Modern tiers on WebGL2.
- **2D.** The starter matches the committed Linux picture. The Windows `shell` canvas matches Windows A-01 (`ca526b03`, SHA-256 prefix). Both Linux records remain unchanged in [frames.snap](../../../../tests/characterization/frames.snap).

Each SHA-256 below covers the complete [snapshot](../../../../tests/characterization/) as stored in Git at `a0fb9409`, including its final LF. The last row gives the refreshed record separately.

| Collection | SHA-256 |
| --- | --- |
| `digests.snap` | `3193ca7d8858d59be3a6b966af41197036a112be175569e7ba5616f8a9e76faa` |
| `stamps.snap` | `32e44da81e52c85b3c5ddbfebe02acbf90a725c88f799d5ffeb5609f1f6355b9` |
| `states.snap` | `828794826b5c58156dab424d1f8399fb5d2ab9bcaac74db48093296ac670e2de` |
| `plain-data.snap` | `ec5b5ec08096c26ddbca0de0cea4500d0004ad7a4e589d23c32e416c8aee5d31` |
| `api.snap` | `e014236ed0e116a3f1d21b279873edc1680b0a090354dcf05ea6dc5129baa137` |
| `journeys.snap` | `397925924b12e305467521d8d6aa326c896085d0d480d8597a15caeabc6dad92` |
| `shaders-a-24d.snap` | `0d8550aaed3b622d76bda8c7b70eb98910d212cf9af23c59ba7f114f66324a2c` |
| `frames.snap` | `eb63a478b10c0c4089c3a3a58d364bf19612114a734d4be57ec2c9955babc1e7` |
| `frames-a-24d.snap` | `fdab79ea942196954cc76e04d503c713dff13ca8baf582165640ac844f0b96c6` |
| `frames-a-24d.snap` (refreshed) | `41c42973f4e9f38e2241afd38325914cd7b77ebd2f0401c6ded1fe164190d224` |

## 3. Rule P3 reviews

- **A-22.** The 2D renderer swap changed 0 pixels.
- **[A-24d](../a-24d.md).** An independent visual reviewer passed the pictures at `1909e336` and confirmed the verdict at `7cc4d8e9`. The owner approved them without adjustments on 2026-12-25 (#575 and #580).
- **[A-24d repair](../a-24d-frames/pr-583-repair.md).** The owner requested #583 under rule P3, part 4. It repaired Modern occlusion and Vintage shadow edges; widening Harbour's `shadowRadius` from `7` to `14` softens its shadow edges and widens an existing inside wall-joint light leak (tracked in [#592](https://github.com/AutomataFramework/AutomataFramework/issues/592)). An independent visual reviewer passed all 71 pairs. The 11 revised corpus pictures remain provisional for owner sign-off at `[!]` Gate A. The shadow pass metadata update in #579 changed no pixels.
- **[A-25 CRT and LCD](../a-25-frames/README.md).** Independent visual review passed at `c59d9ff8`. The stills remain provisional for owner sign-off at `[!]` Gate A.

## 4. Timings against A-01 (Spec A §10.3 #3)

[PR #585](https://github.com/AutomataFramework/AutomataFramework/pull/585) measured each build on the same machine as A-01. Both runs used Chromium 159.0.8154.6, WebGPU SwiftShader, Medium, 640 × 360 and seed 20261222. After warm-up, each visit took five samples of 120 ticks and three draws. Frame time includes the GPU queue wait. The tables give medians of round medians in milliseconds and changes from A-01 using unrounded values. Positive values mean more time.

**Mac, Apple M1, `27748852`.** All six games met both 10% limits. Modern and Sectors ran for nine rounds each, the others for five.

| Game | A-01 frame | Frame | Change | A-01 tick | Tick | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `modern` | 102.133 | 98.433 | −3.6% | 0.065000 | 0.065833 | +1.3% |
| `sectors` | 312.667 | 312.267 | −0.1% | 0.007500 | 0.007500 | 0.0% |
| `figure` | 7.433 | 6.467 | −13.0% | 0.007500 | 0.007500 | 0.0% |
| `looks` | 479.433 | 481.067 | +0.3% | 0.001667 | 0.001667 | 0.0% |
| `world` | 64.633 | 61.333 | −5.1% | 0.060000 | 0.057500 | −4.2% |
| `troupe` | 52.167 | 48.300 | −7.4% | 0.028333 | 0.027500 | −2.9% |

**Windows, Ryzen 7 5825U, `d0bf8972`.** All six frame times met the limit. World and Troupe ran for five rounds each, the others for nine. This build predates the merge into `27748852`.

| Game | A-01 frame | Frame | Change | A-01 tick | Tick | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `modern` | 318.567 | 338.167 | +6.2% | 0.141667 | 0.150833 | +6.5% |
| `sectors` | 861.667 | 842.167 | −2.3% | 0.020000 | 0.022500 | +12.5% |
| `figure` | 12.333 | 10.967 | −11.1% | 0.019167 | 0.016667 | −13.0% |
| `looks` | 1269.233 | 1307.967 | +3.1% | 0.004167 | 0.004167 | 0.0% |
| `world` | 316.800 | 277.600 | −12.4% | 0.115000 | 0.124167 | +8.0% |
| `troupe` | 271.000 | 234.133 | −13.6% | 0.055000 | 0.054167 | −1.5% |

**Coverage and exception.** The Windows Sectors tick rose by 2.5 µs (+12.5%). Its range of 0.019167–0.024167 ms overlaps A-01's 0.017500–0.021667 ms. The pre-change Windows baseline also measured 0.022500 ms. On Mac the tick stayed at 0.007500 ms (0.0%). The Windows result remains above the limit. §10.2 calls for Linux and Mac. No separate paired run on bare Linux was made, so these measurements cannot establish the Linux result. Both the missing bare-Linux paired run and the Windows `sectors` tick exception remain open for owner acceptance at `[!]` Gate A.

## 5. Sustained play for 600 frames

**Real-device performance not measured.** Desktop Chromium stands in under [§3.11](../../specs/2026-12-22-framework-architectural-refactor-design.md#311-the-two-renderer-spikes-pixi3d-a-01b-then-three). The owner signs off the phone run at `[!]` Gate A.

Desktop Chromium ran each look on WebGPU at Medium, 640 × 360. Live object counts and GPU bytes stayed flat at frames 0, 200, 400 and 600.

| Look | Frames | Live objects | GPU bytes | Errors |
| --- | ---: | ---: | ---: | ---: |
| Vintage | 600 | 471 | 52,797,052 | 0 |
| Modern | 600 | 176 | 55,643,188 | 0 |

Apple WebKit 27.2 also held GPU bytes and listener counts steady on repeat visits across 14 phone, tablet and desktop profiles in both orientations.

## 6. Independent review

An independent reviewer answered all nine §1.5 questions **YES** for phases 2 and 3 at `7cc4d8e9`. The review covered cold read, names, flow, patterns, DRY, KISS and YAGNI, separation, comments and samples. Each subsequent change in #581, #582, #583, #584 and #585 had an independent code review. An independent visual reviewer compared Vintage and Modern with A-01 at full size and passed both looks.
