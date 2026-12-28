# SwiftShader contention with two browser workers

On 2026-12-22, [main run 51096058096](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51096058096)
ran two browser workers on each four-vCPU Ubuntu runner. Five tests in Looks, Physics and Troupe spent
60.003–60.009 seconds setting up a browser context before their test bodies ran. Five Pose walks hit 150 seconds.
The Vintage lights and shadows courtyard took 60.416 seconds. The 2–3× slowdown seen in shader-heavy journeys
includes time waiting for CPU. The reports do not isolate shader compilation time.

Run those five files and Vintage surfaces with one worker after the other files on their shard. Both Vintage
courtyards also hit 180 seconds with one worker. Lights and shadows reached render 11 of 12. Recheck the
context stalls, walk times and courtyard durations on the next complete main run.

The cache from bcb4c2d1 covered 199 pairs. The other 134 each weighed 122,756 ms. On shard 5 alone,
camera controls and orbit rendering took about 930 and 986 seconds respectively. The job reached its 40-minute
limit before it could write a report.

The baseline uses 296 pairs from the reports and 25 from completed groups in the shard 5 log, rounded to the
precision of the log. For the six unfinished computer pairs it uses the longest reported time on another profile.
Menus and Online use the previous cache for all three profiles. Replace the two Vintage pairs cut short at
60 seconds with estimates of 232 seconds for lights and shadows and 230 for surfaces. These allow roughly
195 seconds per courtyard plus 35–37 seconds for the other tests. Recorded times replace estimates pair by pair.

## Follow-up on 65cf8ee4

[Run 51172477310](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51172477310)
reported 24 failures. Shard 4 ran out of time before writing its report. Its log records seven more failures
in Modern switch, Figure, Pose reach, Sectors and World. Orbit rendering hit 240 seconds on both backends.
Three walks reached 480 seconds. Looks also hit the context limit in the single-worker phase, so isolation
alone cannot guarantee a pass. Set the context budget before Playwright creates the page.

Run Camera and its controls, Capsule replay, Figure, Looks presets, Modern gallery and switch, Orbit and its
rendering checks, Pose reach, Props, Sectors and World alone as well. This moves every profile of each file.
Keep the same assertions. In particular, WebGPU blends earlier frames into the night view. Measure the static
chest and floor after their luminance stops changing, independently of the brightness limits.

### Timing inputs

The run supplied 268 complete passing pairs in reports and 16 more in shard 4's log.
After the art cleanup test moved out of the browser suite, drop its 549 ms small-phone entry.
The baseline now covers 332 pairs, including 283 measured pairs.
Use their durations unchanged, summing each group at the precision printed in the log. Exclude failures,
partial groups and groups with no positive duration. The remaining 49 weights are provisional.

- Keep the earlier weights for 20 pairs outside the 3D examples.
- Use the completed single-worker Pose time of 407,042 ms for both missing Pose profiles.
- Keep the earlier Looks weights for phone and tablet. On computer, Looks already ran alone for 670,612 ms
  with three timeouts. Budget 305,093 ms per exploration and 4,307 ms per material check, using the other
  backend when setup timed out. Add the two links and HUD (78,418, 132,192 and 30,596 ms) for 860,006 ms.
  The WebGL2 exploration reached its limit, so this remains an estimate.
- For the other 24 missing 3D examples, divide the earlier weights by the median observed speedup and round
  to milliseconds. Five tests with matching project, file and title passed with two workers in 51096058096
  and one in 51172477310. Their ratios were 1.24 and 1.41 for computer Pose, 2.50 and 3.41 for small-phone
  Troupe and 3.70 for tablet Troupe. The median is 99,287 / 39,710. This small sample may not predict
  other scenes.

Replay with `reportPairs(list)`, `pack` and `estimate` in Playwright order, with ten pieces and two workers
before the serial phase. Merge the cache over the baseline for packing and always score at 1× baseline.
Before the art test was removed, the slowest piece took 32.339 minutes with an empty cache, 33.698 with
the 199 entries from the job log, and 32.339 with the 284 completed pairs. Replaying the 332 remaining
pairs still gives 32.339 minutes with the baseline. These estimates exclude runner setup and artifact upload.
Using the ratio of total times across those five tests (2.28) puts the stale case at 34.839 minutes.
Keeping all prior weights for missing pairs would instead give 41.907, 43.545 and 41.907 minutes.
Check the next full run against the projections and replace the estimates with single-worker measurements.

## Follow-up on 469a9e31

[Run 51379194486](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51379194486) ran
`looks/tests/lighting.spec.ts` beside another worker on shard 1. Its Looks test on WebGPU reached the 420-second
limit. Run the file alone as well, with the same assertions and limits. Check its time on the next full main run.

## Follow-up on c13f8cea

[Run 51403203873](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51403203873) failed both
courtyard explorations in Looks on the computer. WebGL2 reached its 720-second limit. WebGPU stopped at 180 seconds,
the limit that applies before the test body raises it. That points to the browser context, which also timed out here
in run 51172477310. The job was cancelled before it could write the errors. Both tests failed in all five main runs
checked from 51264417576 on that reached them.

The page submits frames faster than SwiftShader draws them. Taps, pixel reads and the next test's context wait for
that queue. On Windows with four logical cores, the linked splat scene still had 16–19 seconds of work queued when
its checks ended. `paceFrames` now holds each animation frame until the GPU has finished the one before,
which left 3–6 seconds. With the browser flags that Linux uses, the WebGPU exploration failed after 9.8 minutes
without pacing and passed in 4.6 minutes with it. The WebGL2 exploration went from 6.7 to 5.8 minutes,
and from 11.1 to 7.6 on two logical cores.

Neither CI timeout occurred on Windows. Check both tests on the next full main run.

## Follow-up on 0185724a

[Run 51437847613](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51437847613) stopped three
small-phone tests that ran alone on their runner. Its jobs were cancelled before they could write the errors.

| Test | CI | Cause |
| --- | --- | --- |
| Looks presets on WebGL2 | 480-second limit | Frames queue behind the GPU |
| Vintage orbit on WebGPU | 360-second limit | The sampler waits for three draws per angle |
| Modern controls on WebGL2 | about 60 seconds | Probably work left by the Looks test before it |

The first two had little room. In earlier main runs the orbit passed in 3.2–5.3 minutes. Presets passed in up to 7.5
and reached its limit once before, in run 51351138884. Modern controls also stopped at about 60 seconds in run
51368598007.

The next run, [51461855623](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51461855623) on
84ed4ca5, passed all three without these changes, in 7.6 minutes, 5.4 minutes and 31 seconds. The failures depend on
how fast the runner is. That run also paced the Looks explorations for the first time. On the computer they passed in
1.6 minutes on WebGL2 and 2.8 on WebGPU, after both had failed in run 51403203873.

**Presets.** `paceFrames` moves to `camera/pace.ts`, and presets, controls and orbit rendering now use it. A Vintage
frame can take about four seconds, and the HUD can change a frame or two after a tap. Two Textures checks still used
the default five-second wait, and the first ran out of time with pacing on. Another HUD change took 8.1 seconds. Both
checks now wait up to 30 seconds, like the Sky, Style and Body checks.

**Orbit.** Pacing alone is not enough: the test still ran past 360 seconds. Each angle waited for three draws. A slow
draw steps six ticks, so each angle waited for 18 or more where a fast machine waits for about three. The test now
waits for more than six ticks and for the fades to settle. The camera holds a fade for six ticks after its wall
clears, so a fade that is about to change still counts as unsettled. The player, canopy and gallery shares match the
three-draw samples to within 0.007 at all 27 angles, and exactly at 22 of them.

**Modern controls.** CI stopped too early for a drag check to be the cause, because each one waits a full minute
after the game has started. The context or the page load probably waited for frames the Looks test had queued. That
stall did not occur on Windows. The test also had a separate fault: Modern stops the player 0.68 from the centre,
which a held stick reaches in 20 ticks. The second drag pulled the same way, so after a slow first drag it could not
move the player. It now pulls left and must move the player left. With the first drag held to the limit, the old test
failed and the new one passed.

### Measurements

These ran on Windows with the browser flags that Linux uses. Each run had a hard CPU limit of 25% of 16 logical
cores. Core affinity does not work for this: Chromium's GPU process resets it, and SwiftShader stops when a job
object enforces it. Each row is one run per side unless it says otherwise. Other work shared the machine.

| Small phone | Before | After |
| --- | --- | --- |
| Looks presets on WebGL2, one run before and two after | 434 s | 273 s, 325 s |
| Looks presets on WebGPU, side by side | stopped at 480 s | 409 s |
| Vintage orbit on WebGPU, side by side, limit raised for the old test | 561 s | 349 s |
| Looks controls on WebGL2, three runs each | 99–131 s | 70–92 s |
| GPU work queued when Looks controls ends, two runs each | 2.1–2.8 s | 1.2–1.5 s |

With its real limit, the old orbit test stopped at 360 seconds here too. No test limit changed. Check all three tests
on the next full main run.

## Follow-up on Gate 1

The tablet profile of `modern/tests/modern.spec.ts` reached its 360-second limit on WebGPU, in the first pixel read
after Splat. The other profiles took about 1.5 minutes. The tablet draws the most pixels, and one Medium frame takes
SwiftShader about four seconds there. The page kept submitting frames, so each read waited for the frames ahead of it.
The gallery test now uses `paceFrames`. Its assertions and limits are the same.

These ran on Windows on 16 logical cores. The limit itself was not reached there.

| Tablet on WebGPU | Before | After |
| --- | --- | --- |
| Most submissions queued at once | 11 | 7 |
| Submissions queued when a read starts after Splat | 6 | 2 |
| Read after Splat | 14.0 s | 5.0 s |
| Whole gallery test | 4.3 min | 3.0 min |

Check the tablet time at the next gate.

## Follow-up on 5309d826

The built Figure capture in `tools/tests/features/commands/packs.spec.ts` reached its 600-second limit on main.
It renders all eight views twice and shared the runner with another worker. Run it alone like the other SwiftShader
captures. Inspection now skips pipeline warmup and Figure starts directly in its inspection look.
