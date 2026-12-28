# Independent review

Read the base branch’s guidance and the requested outcome. Compare the current diff with that outcome
independently of the implementation summary.

## Evidence

- Use named uniform-slot accessors in TSL shaders instead of raw numeric row indices.
- Do not hardcode customizable things. Check that callers can supply palettes, themes, tuning tables and
  asset presets as data or files. Reject personal defaults in public packages.
- Under any `src/` in `packages/`, keep relative imports inside their package and use public entries for
  other packages. Never import another package’s `src/`.
- Name the reviewed commit and the commands that passed on it. State what you could not verify and why.
- Trace callers and failure paths. Reproduce the change on the protected playable preview for that commit.
  Local testing is authorized. Explain what could break and confirm a regression would fail a test.
- Check the [feature map](docs/superpowers/features.md), line budgets and every reader of a changed template,
  including the tools tests and `scripts/check-line-budgets.ts`. Every package stays MIT. Check copied code against its notice and source record.
- Check public text and logs for sensitive data. Verify commit identity and privacy after edits.
  Check permissions, Cloudflare Access for previews and release boundaries.
- Verify the fast PR gate rejects failed, cancelled or missing checks. Each push to main runs every unit test and
  the browser specs its packages reach. For 3D rendering, check that the pull request reports `pnpm test:browser:3d`,
  which CI skips. Only passing commits may publish npm previews.
- Check browser message adapters (such as `BroadcastChannel`) for idempotent `close`/`send` guards so duplicate cleanup or post-close sends cannot throw.

## Blocking checklist for Spec A

The author answers each row in the pull request with a link to the evidence. The reviewer answers it again without reading the author's answers. One "no" blocks the merge.

| # | Question | Evidence |
| --- | --- | --- |
| 1 | **Cold read.** Can a person who has not seen the change read its main file once and say what it does in two sentences? | The reviewer writes the two sentences |
| 2 | **Names.** Does each public name say what the thing is, in full words, with `2D` or `3D` where both forms can exist? | The changed lines in the public API list |
| 3 | **Flow.** Is every function shallow, and does it do one thing? | The lint result, plus the longest new function |
| 4 | **Patterns.** Is each pattern named, and does it solve a problem that exists in this unit? | One line per pattern |
| 5 | **DRY.** Did the author search for an existing helper? Does the duplicate test pass with fewer allowed rows, or the same? | The search, and the test |
| 6 | **KISS and YAGNI.** Does every new option, type parameter, hook and port have a caller or a test here? | The caller's name |
| 7 | **SOLID and separation.** Does simulation code stay free of render and host imports? Does each adapter pass the shared suite? | The module graph test and the port suite |
| 8 | **Comments.** Does each comment give a reason that the code cannot show? | The reviewer's reading |
| 9 | **Samples.** Does each sample read like a description of the game? | The reviewer reads it aloud |

## Decisions

- Block incorrect behavior, security or privacy failures, data loss, broken accessibility and missing coverage
  for material risks. Include the consequence and reproduction steps in the evidence for each blocker.
- Record optional polish and unrelated cleanup as follow-ups. Use this format for each finding.

`file:line | blocking or follow-up | evidence | expected behavior | fix`

## Experience

- Apply the “drunk grandma” test. Can a first-time player see one main action, find the controls and tell
  what happens next from the plain words on screen?
- Play the opening minute cold. Assess onboarding, control feel and feedback. Mute audio and verify that
  cues still work, the visual hierarchy is clear and HUD text remains readable.
- Play changed journeys on a small phone, tablet and computer, including WebKit. Compare each changed screen
  on the protected preview with its approved mockup. Always show real-device screenshots inline for each
  supported orientation. Record screen sizes and label emulation evidence separately.
- Treat differences of 8 px or less in position or size as nits. A change of one line in text wrapping
  is also a nit if words stay whole. Missing, added or reshaped elements and differences over 8 px require correction or owner approval.
  Measure contrast, clipping and overlap. Accept golden diffs only for approved visual changes.
- Test shell screens and both answers to each question in a real example’s 212 px game box at 640 × 360.
  Check English (`en`) and Spanish (`es`) with Normal and Bigger text 2 and dyslexia letters.
  Inspect every clipping boundary and make sure words stay whole.
  Verify that no container `font-size` cap stops Bigger text 2 from enlarging copy and that Tailwind’s
  `@source` lists cover new feature folders that use utilities.
- Check framed and overflowing surfaces for fractional pixel seams. Round calculated container heights down
  to whole pixels. Wait for web fonts before measuring text and round available widths down. Put wall-clock
  browser budget specs in `alone` in `scripts/select-browser-tests.ts` with a `docs/superpowers/flaky/` record
  so a second CI worker cannot skew timings.
- Check touch first, then gamepad, keyboard with visible focus, mouse and trackpad. For input or menu changes,
  complete separate keyboard-only and gamepad-only walks. Release keys and buttons before waits unless testing repeat.
- Target 60 fps and keep at least 30 fps. Measure on real target hardware.
- Try leaving mid-request and using slow or failed connections. Create, read, edit and delete user content.
  Check saves, reload and deterministic replay through code and JSON. Keep the runtime independent of editors.

### Visual craft

A review that checks only clipping, contrast and overlap has not done a visual audit.
Use the finding format above with the inspection picture as evidence for each finding.

- **Composition.** Identify the subject and check that it draws the eye first.
- **Leading lines.** Follow edges, paths and light to see whether they guide the player towards the next action.
- **Value hierarchy.** Squint to check for distinct dark, middle and light bands and the strongest contrast on the subject.
- **Colour scripting.** Identify each area's palette and the purpose of each colour change between areas.
- **Silhouette readability.** Check that figures and usable objects read as shapes against their backgrounds.
- **Lighting atmosphere.** Read the time of day and mood from the light. Check the direction of the shadows.
- **Material separation.** Tell brick, wood, metal, cloth and skin apart at gameplay distance.
- **Camera feel.** Keep the player in frame. Test for snapping and unwanted zooms when passing thin props.
- **Interactivity.** Find what the player can use and check that each object visibly responds.
- **Pixel clarity and temporal stability.** Inspect edges at native size with the camera still and moving slowly.
  Check for shimmer and crawling pixels. Compare what you see with the flicker measurement.
- **Detail density, signage and storytelling.** Look for signs, marks, wear and small objects that tell who uses
  the place. Flag walls with only a bare material and corners left empty by accident.

### 3D interactive and craft gates

Play each affected route live. Static scripted pictures alone cannot clear these gates.
Frame-zero stills are insufficient for every 3D rendering PR and Opus Rule P3 visual review.
Block on any failure, including visible craft defects that predate the change.

- **Built preview.** Before marking a 3D rendering PR ready, run `node scripts/preview.ts build <empty-output-directory>`.
  Serve it locally and play in WebKit. Inspect motion frames during camera drags, route walks, look switches and tier toggles.
- Give concurrent Playwright runs separate `--output` directories. Each run clears its directory at startup, including any games another run built there.
- **Mac gate.** Before merging any 3D rendering PR, require a passing `pnpm test:browser:3d:webkit` report from
  Apple WebKit on a Mac. Verify camera motion, the walkthrough and flat GPU bytes and listener counts across
  phone, tablet and desktop in portrait and landscape.
- **Temporal stability.** Show a multi-station walkthrough and a 360° camera strip for each look (`plain`, `vintage`,
  `modern`) at `low`, `medium`, `high` and `ultra`. Walk and pan across shadow frustum edges. Pair moving and settled
  frames at the same pose. Check current and previous target bindings, velocity use, frame-zero gates,
  shadow frustum coverage and edge fade.
- **Motion.** For every rendering or camera change, turn slowly through 360° at 12–24 angles and sweep
  from near to far. Keep the player visible throughout. Measure and bound per-pixel temporal variance
  on foliage and characters. Reject screen-filling artifacts and automatic swaps to distant billboards.
- **Splats.** Compare WebGL2, WebGPU and the CPU reference at normal and close range. Keep the
  Gaussian extent at 1.18 for both static and skinned splats in Plain. Cap the projected
  radius before expansion at `0.35 / extent` in normalised device coordinates.
- **Bakes.** Compare output bytes for the same inputs and seed under Node 24 and Bun. Keep garment
  seam samples inside the atlas gutter (±2 px for `margin = 4`). Check that taps cannot wrap across rows.
- **Looks.** Check `plain`, `vintage` and `modern` on every affected route. Require built environments in
  Plain. Unit-test the shared stock files for real texture and normal maps on every textured Vintage built
  material. Compare matching Day floor and wall samples across Modern and Vintage (ΔL* ≤ 15).
  Require readable Night and Rain floors (mean linear value ≥ 0.12) and visible lantern light pools.
- **Grounding.** Check Low, Medium and High. Require ≥ 15% contact darkening within 5 cm of the base
  of every figure and freestanding prop relative to the surrounding surface.
- **Touch.** Default to a floating stick that snaps to a press anywhere in the bottom-left quarter and
  stays anchored until release. No right-side action may capture that press. On the brightest floor,
  even when faded, require ≥ 4.5:1 label-to-backing and ≥ 3:1 backing-to-scene contrast.
  Reject single-letter fallbacks for truncated labels.
- **Characters.** Clothe gameplay showcase figures, model shoes and reject A-pose idles. Reserve bare
  mannequins for the body showcase. Before sign-off, match Chromium renders side by side with camera-aligned
  hair turnarounds, garment flats and action key poses. Drive locomotion phase by distance travelled.
  Check bent poses during reach, wave, run and jump from behind and at ¾ angles. Look for skin and
  inner layers breaking through coats. Check that culling leaves bare forearms and outer straps visible.
- **Shell.** Match device labels, Recenter, Move and Style wording, reset key, HUD chip formatting and
  top-bar presence across routes. Move, pause, return to the main menu and start again. Verify that
  player position, camera and controls return to their initial state.

### Milestone pause

At the end of R1, R2, R3, R4 and each phase of R5, the last unit posts direct preview links and inspection pictures.
No unit of the next milestone may merge until the owner has reviewed them and said to continue.
Keep independent work moving.

Use the first link in the pull request body or preview comment. The “View deployment” button always opens `/`.
If a pull request comes from a fork, record in the review that it gets no preview.

### Example route first

Stand up a milestone's target playable example route first, or alongside its first visible unit (owner rule,
2026-12-20). The first preview link of every visual pull request then opens a live build of what that pull
request changed. Check that it does. A route marker that sends the link to an unrelated route, such as `/figure/`,
because the right example does not exist yet does not meet this rule.

### Target mockup frames

The owner must approve three target mockup frames showing day, dusk and night at 640 × 360 with whole-number
enlargements for `/looks/` before R2-4 starts and for Lantern Yard before R5-7 starts. Obtain approval before
the first commit of each unit. Create the frames during design and post them on the pull request for approval.
Do not commit them. In every later visual audit and gate report, show each inspection picture beside its approved
target and record where the result falls short.

## Re-check

Have an independent reviewer reproduce each blocker on the original revision and repeat the same steps on the fix.
Check for regressions and identify the reviewed commit before clearing it.
