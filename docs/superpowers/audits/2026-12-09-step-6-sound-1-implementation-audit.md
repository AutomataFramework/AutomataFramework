# Step 6 Sound (S6-1), pull request #177: implementation audit 1

- Current task: the one review of pull request #177 at baaba9f, done; waiting for the two document fixes.
- Last commit: this audit file only (the reviewer changes nothing else).
- Next step: S6-1c puts the body right (I1) and links the screens page (I2); the coordinator lists I2 for the owner;
  the same reviewer rechecks in words, with no new file.
- Open decisions: none for the reviewer. To show the owner on waking: the changed pictures (I2), the `touch` budget
  (450 to 460), and the one changed line of the `verify` skill.

**baaba9f FAIL: 2 important**

Commit examined: baaba9f704152105f6bb1aaae6b8af64a63fec8f (branch `claude/project-thread-b85yrn`, draft, lane 2).
Written 2026-12-09 06:11 UTC by the one reviewer (Fable 5.2, medium), a fresh session that built none of it. Judged
against `docs/superpowers/specs/2026-12-09-step-6-sound-design.md` (criteria 1 to 22, "Building S6-1 in parallel",
"Review focus"), `CLAUDE.md`, the skills, `REVIEW.md` and `features.md` from `main` (69c248d), `owner-rules.md`
(full words in names; KISS, DRY, YAGNI, SOLID, separation of concerns), the Gauntlet file and the critics' reports.

Both findings are in documents, none in code. No file under `packages/` needs to change, so the fixes do not move
the code and the recheck is a reading of the body and one link.

## What was done

- Read: the spec; the whole diff `origin/main...baaba9f` of every source file (core, shell, 2d), the test game, the
  changed existing tests, the rules, parts, budgets and config files; the new journeys in part (holds, sleeps,
  skips); the Gauntlet file; critic B's round 3 report; the pull request's body and its six comments.
- `git diff --stat 619e38b baaba9f`: one file, the Gauntlet notes. The code at baaba9f is the code the critics
  judged at 619e38b.
- Graphify (index at 69c248d, `main`; changed files were read from the checkout): callers of `takeSounds`, `mix`,
  `placesFor`, `firstPlaces`, `createTouchState` and the Vite plugin `automata`.
- Ran at baaba9f in a container: `pnpm lint` clean (490 files); `pnpm typecheck` clean (372 files, svelte-check 0
  errors); `pnpm test` 933 pass, 0 fail; `pnpm knip` clean; `bun scripts/check-line-budgets.ts`, every part inside.
- Ran like a person: built the test game from baaba9f (`node scripts/preview.ts build`) and drove it in Chromium at
  360 by 640 with touch, 667 by 375 with touch, 640 by 212 with touch, 810 by 1080 with touch and 1280 by 720 with
  keys: the menu, Settings and Sound with the notice up, the notice closed by its button, the Background sound
  slider one step down by keys, New game, play at 0.5 s and 3.5 s, pause. Measured from the page.
- Not run here: the browser journeys (CI's results at this commit are below); WebKit (no WebKit in this container;
  CI's `tablet` ran it); Spanish (my script did not find the language button; the journeys measure both
  languages in CI); the 212 px box inside a real example's frame under its top bar (I used a 640 by 212 page; journey
  15 and the short-box cases run the framed case in CI). No real device, no ears.
- Pictures (35, five sizes, at baaba9f): https://claude.ai/artifact/8ZD8sqL7rjVeySjAhgzzr4

## CI at baaba9f (read from GitHub, 2026-12-09 06:11 UTC, every job ended)

Run 48240584769 (`ci`): rules, private-names, plan, commit-authors, budgets, lint, typecheck, test, build, browser 1
to 10 of 10, browser-all and gate: all success. Run 48240584737: preview success. Runs 48240584772 and 48240680297:
private-names and commit-authors success. No job is red, skipped or still running. The ten browser logs were read:
no failed test and no retry in any.

## Findings

### I1

- UNIT: the pull request body of #177.
- TAG: Important.
- REQUIREMENT: `REVIEW.md` order 2 and the `review` skill ("a caller left out is Important"); criterion 22 ("no
  existing journey step changes but those named, with why, in the pull request"); `REVIEW.md`'s lesson on a
  changed check; the `review` skill ("a changed or deleted test, golden or `verify` step is named in the body").
- REASON: the body was written when only S6-1c's part was in and was not brought up to the head: it still says
  parts "are still being built", leaves criteria 1 to 7 and 13 to 22 unticked, and leaves out what S6-1d, S6-1e and
  the last fixes changed.
- EVIDENCE: changed exported symbols whose readers are not under `## Reaches`:
  - `automata` in `packages/shell/src/vite.ts` now gives two plugins, not one: read by
    `packages/create-automata/template/vite.config.ts`, `packages/shell/tests/fixtures/test-game/vite.config.ts`,
    `packages/shell/tests/lib/test-game.ts` (`buildGame`), and tested by
    `packages/tools/tests/features/commands/debug-licence.test.ts`, `shell/tests/features/debug/licence.test.ts`
    and `shell/tests/build.test.ts`. The template reads a changed symbol, so `REVIEW.md`'s template lesson applies.
  - `Host` gains `touchStick` and `touchBoxHeight` (`host/host.ts`, S6-1a's file, changed again after 9720fe5 for
    C6): written by `TouchControls.svelte`, read by `touch-controls/state.ts`, `make-host.ts` and `start.ts`.
  - `firstPlaces` and `placesFor` take a box shape: `touch-controls/state.ts` (`createTouchState`, called by
    `begin()`), `layout.test.ts`.
  - `takeSounds` now hands over music and background asks too: `queue.test.ts`, `apart.test.ts`.
  - `screens/Screen.svelte`, `screens/Shell.svelte` (`alongRow`), `parts/Popups.svelte` with `parts/place.ts`,
    `hud/Hud.svelte`, `theme/classes.ts` (`popups`), `settings/settings.ts` and `formats/formats.ts`
    (`background`), core `input/controls.ts` (`touchStick`): none is named, nor the journeys that cover them
    (`small-screens.spec.ts`, `touch-forgiving.spec.ts`, 2d's `run.spec.ts`).
  Changed checks not under "Changed journey steps": `menus.spec.ts:348` (lets go of the stick 3 frames after the
  pause screen opens); `shell.spec.ts` (waits for a game step before its first pause); `saves.spec.ts` and
  `tests/lib/fixture.ts` `pause` (the button is found as "Pause", was "Paused"); `shell/tests/build.test.ts` (the
  library filter leaves out `vite.js`); core `audio.spec.ts` (blip twice became blip and chime); the `verify`
  skill's line (the notice is at the bottom middle). Also not said: the two budget raises (`pieces` 1210, `touch`
  460) and the two flaky records closed here.
- EXPECTED: the body describes the head: every criterion ticked with its check, each reader above under
  `## Reaches` with the run that covered it, each changed check named with why.
- FIX: the body only. Keep the first two lines, the preview link line and the last line "Requested by
  **McThayDT**". Wait for the preview job's link line to be back before the merge is queued.

### I2

- UNIT: the changed pictures of S6-1 and the list of approvals taken while the owner sleeps.
- TAG: Important.
- REQUIREMENT: `REVIEW.md` standing rule "a changed picture has the owner's approval (`visual-check`)"; the spec,
  under Units ("a changed picture in S6-1 goes on the screens page for the owner before that pull request merges")
  and Review focus ("every changed picture is on the screens page"); the owner's word of 04:55 UTC ("have it ready
  to show me").
- REASON: step 6 changes what people see (the notice at the bottom middle on every screen, the Sound screen's new
  row, menus two to a row, tighter cards on screens 256 to 736 px tall, new first places of the on-screen
  controls), and nothing in the pull request or the approvals list puts those pictures in front of the owner or
  records that their approval is taken under the overnight go.
- EVIDENCE: the body has no screens page link; "Approvals taken while the owner sleeps" in the Gauntlet file lists
  only the `touch` budget; `history.md` "Approved screens" has no line for #177. The hook does not catch it (it
  watches `tests/golden/**` only, which this diff does not touch).
- EXPECTED: one page of the changed pictures at the head, linked from the body, and a dated line in the approvals
  list saying the pictures merge under the 04:55 go and are shown to the owner on waking; after the owner looks,
  the usual line under "Approved screens".
- FIX: the page exists now: https://claude.ai/artifact/8ZD8sqL7rjVeySjAhgzzr4 (35 pictures at baaba9f). S6-1c
  links it in the body. The Gauntlet lead adds the dated line to the approvals list (an audits file, so it does
  not undo a PASS), and the coordinator adds it to its own list for the owner. No code file.

## Nits (noted; fixed when the file is next touched)

- N1, `parts/Popups.svelte`: `placed` measures every frame for as long as the shell lives (a style read, the
  stage's box, every control's box, three style writes), also when no pop-up shows. Measure only while one shows.
- N2, `parts/Popups.svelte` and `theme/classes.ts`: the class keeps the notice above the device's bottom safe
  area, but the inline `bottom` the script writes each frame replaces it with 0.7em. On an iPad with a home bar
  the notice sits lower than the class means. Add the inset in `placed`. For the owner's walk too.
- N3, DRY: "what plays now" is spelled three times: `AudioState` in core `audio.ts`, `SoundNow` in shell
  `sound/sound.ts` (from the return type) and `SoundNow` by hand in `start/api.ts`. One type, imported.
- N4, `touch-controls/TouchControls.svelte`: `pushed` runs on every pointer move on the window and queries the
  pads and reads the box before it checks that a finger is followed; check first. New code there names a box `r`
  four times (owner: full words in names); `bounds` reads better. The older lines beside it use `r` and `e` too.
- N5, DRY: the short box's 260 px is typed in `touch-controls/state.ts` and again in the comments of `host.ts`
  and `layout.ts`; one named constant beside `places`.
- N6, YAGNI: `sound/sound.ts` `frame()` clears and writes a performance measure every frame in a shipped game so
  that one test can time it. Small; keep it only if the browser's own tools are a real use.
- N7, `screens/Screen.svelte`: `pairs`, once on, goes back to one column only when the window is resized, not when
  the box grows for another reason (a notice closed, the top bar gone).
- N8, `owner-rules.md`: the 04:55 UTC line sits after the 05:18 line, out of time order.
- Already noted by the Gauntlet, still true: a second change of track asked mid-fade dips for a moment; the wake
  listeners of `createAudio` are never removed (one audio per page today); a lone last button on the win screen
  sits left; in a short box the controls move once after the first frame.

Pre-existing: none found.

## What holds (checked, not assumed)

- Criteria 1 to 7: the director and the voices are pure (no Web Audio, no `Date`, no `Math.random`; the clock and
  the random are handed in); a change mid-fade starts from the level as it is; music and background are separate
  directors and are never counted as voices. Their unit tests are in the 933.
- Sound is not in the game's state: `playMusic` and the rest only write a line in the context's own list.
- Criteria 8 to 12: in the driven game the music and the wind fade in together (level 0.55 to 0.66 at 0.5 s, 1 at
  3.5 s), keep their ids on pause, and the buses read 0.0475 (music 60, off play) and 0.0754 (background 70, off
  play); one step down by keys gives 0.0599 (65). These are the loudness curve's numbers.
- Criterion 9, measured: all five rows and Back whole at 360 by 640, 810 by 1080 and 1280 by 720; rows 59 to 97 px
  tall, 44 px or more in the short box; no label cut; sideways and in the short box the list scrolls and Back is
  in view.
- Criteria 13 to 17: a near miss is only for a finger, never in the editor, never on something else a person can
  press, and is marked handled so the session does not also take it as the picture finger; a kept layout is not
  moved (`placesFor`). Measured first places: 28 px or more from the edges and 39 px or more from the pause
  button at every size driven.
- Criteria 18 to 20: the notice sits at the bottom middle and overlaps no title, button, row or Back at the five
  sizes (a row my measure flagged was one scrolled out of the card, checked in the pictures); the pause button is
  read as "Pause"; sideways and in the short box the pause screen shows all five buttons, two to a row after Resume.
- Looks apart: Time reads 6 at 0.5 s and 3 at 3.5 s at every size, and the tick moved (about 35 to about 220).
- Budgets: `pieces` 1210 of 1210 and `touch` 457 of 460, both raises with their lines in `owner-rules.md` (the
  card of 04:35 UTC; the overnight go of 04:55 UTC, also in the Gauntlet's approvals list); `sound` 115 of 200,
  `screens` 850 of 850, `look` 550 of 550, `play` 650 of 650, core 2957 of 3500, 2d 802 of 1200.
- The parts table and the layer list agree; `sound` moved in the list and the architecture test passes.
- Every commit is authored by McThayDT; no live-state file is left; the body's last line and preview link line
  are in place; no new dependency; no private name (CI's `private-names` is green).
- The `verify` skill's one changed line follows the code it describes (lane 2, with this review). It is a rules
  file, so it is on the list to show the owner.
- The loudness curve changes the spec's "not changed: the three sliders" by the owner's own word (03:22 UTC),
  with its line in `owner-rules.md` and each changed gain read named in the body.

## Edge cases

- The person leaves mid-request: `sound.spec.ts:107` hides the page 0.5 s into a fade and reads one track at level
  1 after; `sound.spec.ts:498` holds a sound file back and the game starts. CI run 48240584769, passed on
  `small-phone`, `computer` and `tablet`. PASS.
- A slow or failed network: `sound.spec.ts:514` (a second track that fails keeps the first, is named once, nothing
  fetched offline) and core `audio.spec.ts:324`. Same run, passed on all three profiles (core's on `small-phone`
  and `tablet`). PASS.
- The smallest phone: driven here at 360 by 640, 667 by 375 and 640 by 212 (numbers above); in CI `sound.spec.ts`
  373 and 403, `touch-forgiving.spec.ts` 130 to 335 and `small-screens.spec.ts` 173 to 499 passed on `small-phone`,
  the 212 px box cases among them. PASS.
- WebKit: not run here (the container has none). CI's `tablet` profile (WebKit) in run 48240584769, browser
  pieces 1 to 10, passed every case of `sound.spec.ts`, core `audio.spec.ts` (the finger wake at 402 among them),
  `touch-forgiving.spec.ts` and `small-screens.spec.ts`. PASS. Real speakers, the silent switch and a real thumb
  are the owner's walk: assumed to pass, not tested.
