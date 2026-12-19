# Independent review

Read the base branch’s guidance and the requested outcome. Compare the current diff with that outcome
independently of the implementation summary.

## Evidence

- Name the reviewed commit and the commands that passed on it. State what you could not verify and why.
- Trace callers and failure paths. Reproduce the change on the protected playable preview for that commit.
  Local testing is authorized. Explain what could break and confirm a regression would fail a test.
- Check the [feature map](docs/superpowers/features.md), line budgets and every reader of a changed template,
  including the tools tests and `scripts/check-line-budgets.ts`. Art stays GPL-3.0-or-later and other packages stay MIT.
- Check public text and logs for sensitive data. Verify commit identity and privacy after edits.
  Check permissions, Cloudflare Access for previews and release boundaries.
- Verify the fast PR gate rejects failed, cancelled or missing checks. Each push to main runs the full browser
  and game suites once. Only passing commits may publish npm previews.
- Check browser message adapters (such as `BroadcastChannel`) for idempotent `close`/`send` guards so duplicate cleanup or post-close sends cannot throw.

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

## Re-check

Have an independent reviewer reproduce each blocker on the original revision and repeat the same steps on the fix.
Check for regressions and identify the reviewed commit before clearing it.
