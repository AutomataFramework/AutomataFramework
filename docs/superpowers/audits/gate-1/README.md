# Gate 1: one runtime, after phase 1

**Verdict: `PASS`** at `4736cd988c2ad4516f4f656e2d3f5bf8d824b17f`, with one platform exception: three WebKit tests cannot pass on Windows.

[Spec A §10.2](../../specs/2026-12-22-framework-architectural-refactor-design.md#102-the-units) defines this gate. It covers `A-06`–`A-13a`, which merged in #512–#527, and the fixes after them. Its other prerequisites, `A-01a` (#498) and [`A-01b`](../a-01b/README.md) (#502), have also merged.

| # | Criterion | Result |
| --- | --- | --- |
| 1 | Tests and CI | `PASS`, with the Windows WebKit exception below |
| 2 | Corpus equal to `A-01`, except the two starters | `PASS` |
| 3 | No ambient state, and times within 10% of `A-01` | `PASS`. The times were measured on `4cdd3567`. |
| 4 | Independent review against Spec A §1.5 | `PASS`, 9 of 9 |

## 1. Tests and CI

[Run 51550391215](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51550391215) on `main` passed all 16 jobs at the gate commit. The [preview](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51550391315) and [npm publish](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51553062395) runs passed too. CI chose the 204 of 217 non-3D browser pairs that the last merge reaches. The other 13, in `2d` and `core`, passed in the [full run](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51533764548) at `4cdd3567`. That run's only failure was a replay video test, which #543 fixed.

CI skips the 3D browser packages, so `pnpm test:browser:3d` ran on Windows at the gate commit. No failed test was run again.

| Packages | Workers | Passed | Failed | Time |
| --- | ---: | ---: | ---: | ---: |
| `3d`, `sample-3d`, `worlds`, `physics`, `characters-3d` | 2 | 137 | 3 | 7m 51s |
| `examples-3d`, small phone, in two shards | 1 | 127 | 0 | 75m 25s |
| `examples-3d`, tablet | 1 | 43 | 0 | 44m 34s |
| `examples-3d`, computer | 1 | 43 | 0 | 47m 36s |
| **Total, 353 tests** | | **350** | **3** | **175m 26s** |

**Windows WebKit exception.** Playwright's WebKit 27.2 for Windows lacks the browser features that these tests need:

| Test, on WebKit | Missing feature |
| --- | --- |
| `3d/tests/journeys/hint.spec.ts:89` | `AudioContext` |
| `3d/tests/features/sound.spec.ts:14` | `OfflineAudioContext` |
| `sample-3d/tests/journeys/walk.spec.ts:10` | `OffscreenCanvas` |

All three last passed on Linux in [run 51461855623](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51461855623) at `84ed4ca5`. Their specs and the `3d` and `sample-3d` sources have not changed since, but `core` and `shell` have. **They have not run on Linux at the gate commit.**

## 2. Corpus against `A-01` (`56712b5f`)

Both commits were measured on the same Windows computer.

- **Equal:** 247 of 247 bake digests, 294 of 294 stamps and 173 of 173 shaders. The plain-data scan has 0 findings.
- **Changed by `A-13a`:** the states of `starter` and `starter-3d`, and the frame of `starter-3d`. All other states and frames are equal.
- **Recorded again:** the public API and journey lists. Both match the code.
- **Windows and Linux:** one picture, `shell`, differs from the committed Linux frame. `A-01` gives the same Windows picture.

## 3. Ambient state and times

[`tests/no-ambient-state.test.ts`](../../../../tests/no-ambient-state.test.ts) allows 0 ambient reads and scans both starters. It passed with 66 other guard tests. Lint, Knip, type checks, build and line budgets passed.

Paired times ran on `4cdd3567`. After it, `main` changed only the queue, Spec A and four `packages/shell` files for replay videos. The rule was set first: compare medians of five alternating rounds, then run nine more for any game over 10%. Of the 15 games that are not starters, 13 passed at once. `capsule` and `looks` needed the extra rounds:

| Game | Tick, 5 rounds | Frame, 5 rounds | Tick, 9 more | Frame, 9 more |
| --- | ---: | ---: | ---: | ---: |
| `capsule` | +25.8% | +13.2% | −23.4% | −10.6% |
| `looks` | +16.7% | +12.7% | −25.0% | +0.4% |

Other programs shared the computer, and `capsule` ticks varied about twofold on one build. Read these times as no sign of a slowdown over 10%, not as a speed-up. They come from a software renderer. **Real-device performance not measured.**

## 4. Independent review

A reviewer who wrote none of the units answered all nine questions of §1.5 with yes at `4cdd3567`: cold read, names, flow, patterns, DRY, KISS and YAGNI, separation, comments and samples. The first review, at `0b43e87a`, found three blocking problems, which #542 fixed: shared state in the 3D starter, Nano Stores in `core`, and the old part APIs. The two later merges, #541 (documents) and #543 (replay videos), each passed an independent review.
