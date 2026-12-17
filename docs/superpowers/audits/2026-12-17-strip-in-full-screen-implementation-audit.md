176c205 PASS

- Current task: the lane 2 review of pull request #251 (queue row 10c-strip-full: a placed controls strip stays in
  the top bar's full screen). Done.
- Last commit: this file only, on Framework branch `claude/project-thread-xqtgbv`.
- Next step: the builder cherry-picks this file (McThayDT committer), marks ready and queues the merge; then the
  Examples pin bump for One more episode.
- Open decisions: none.

# Pull request #251: the controls strip stays in full screen, implementation review

Written 2026-12-17 00:37 UTC. Reviewer: Opus 5.5, medium (standing in for the reviewer role). Lane 2
(`packages/shell/`).

Read from `main` 54f4c32: `REVIEW.md`, `docs/superpowers/features.md`. Judged against the pull request's body (owner
cards 2026-12-17 00:05 UTC, "Yes, like the other examples", and its acceptance criteria) at head 176c205, one commit:
author and committer McThayDT, a `Checked:` line, no attribution lines.

## The diff (5 files, 45 lines added, 4 removed)

- `page/fullscreen.ts`: new `fullscreenPart(root, strip?)`. With no strip it is `root`; with one it climbs parents
  until a part holds the strip; the body stands for the whole page (`documentElement`), as `start.ts` did before.
- `start/start.ts`: the top bar's Full screen takes `fullscreenPart(root, options.strip)`; the `strip` comment says
  the bar's Full screen takes it too (#248's nit). The game's own Full screen (Settings, `createFullscreen(box)`) is
  not touched.
- `controls-banner.spec.ts`: one new case, "10c-strip-full". No existing test, golden or `verify` step is changed.
- `owner-rules.md` (one dated line for the two 00:05 UTC cards) and `queue.md` (row 10c-strip-full).

One small pure function, one call site, no new option, nothing built ahead of its user. KISS, DRY, YAGNI hold; the
page still decides where the strip goes and the shell only picks the part to take full screen.

## A game without `strip` is unchanged

With `strip` undefined, `fullscreenPart` returns `root`, or `documentElement` when `root` is the body: the same
element as the old expression `root === document.body ? document.documentElement : root`. The second half of the
new case checks `?inside` goes full screen on `body > div` (the root). `top-bar.spec.ts` "Full screen in the bar
takes the bar and the game full screen, and back" passes here and in CI.

## Acceptance criteria

1. With `?inside&strip` the bar's Full screen holds the box, the pane and the strip, and the strip is visible: PASS.
   The case passes at the head on the computer, here and in CI. With the old line put back in `start.ts` (shell
   rebuilt) it fails here: "Expected [true, true, true], Received [true, false, false]", the red the body names.
   Put back, passes. The check can fail by itself.
2. A game without `strip` goes full screen on its own part, as before: PASS (above).
3. Lint, typecheck, unit tests, budgets: PASS. Here at the head: `pnpm lint` clean (669 files formatted),
   `pnpm typecheck` no errors, `pnpm test` 1434 pass, 0 fail. Budgets green in CI.
4. The Examples pin bump: after the merge by its own words. Not judged.

## Reaches

Graphify (Framework graph at de83a0f, older than the head; the checkout was read too): `createFullscreen` has one
caller, `begin()` in `start/start.ts`, as the body says; `fullscreenPart` is new and called only there; no unit test
links to `fullscreen.ts`. `StartOptions.strip` changes only its comment. The listed journeys ran here:
`controls-banner.spec.ts`, `top-bar.spec.ts` and `page.spec.ts` on the computer and the small phone, 89 passed, 33
skipped (skips are the existing touch/computer-only cases). Feature map: the bar's Full screen line (354) keeps its
test and passes.

## Driven by hand at the head (throwaway spec, deleted, not committed)

- Smallest phone, 320 by 568 (small-phone profile, Chromium): the bar shows Full screen; pressed, the full-screen
  part is `HTML` and holds the strip.
- In the real example (Examples `one-more-episode/pane.ts` on main) the root, the pane and the strip are children of
  `.episode-page`, so that grid is what goes full screen: the pane comes along with the strip. That is the only way
  the strip stays when it sits under the pane upright, and it matches the criterion; the pin bump shoots it.

## Edge cases

- Leaving mid-request: no request; the part is chosen once when the bar opens. Leave full screen is driven in the
  new case. PASS.
- Slow or failed network: nothing new is fetched. Cannot happen here. PASS.
- The smallest phone: 320 by 568 driven by hand (above). PASS.
- WebKit: none in this container. Safari on iPad and iPhone has no full screen for a page part, so the bar shows no
  Full screen there (`top-bar.spec.ts` line 31) and the change cannot run in WebKit. CI's tablet profile (iPad,
  WebKit) ran `controls-banner` with this case skipped. PASS (not reachable in WebKit).

Not done: real devices; Escape from full screen (headless Chromium does not leave full screen on a page's Escape
key); the example itself (no pin bump yet).

## CI at 176c205

All ended, all green: plan, rules, private-names (2), commit-authors (2), lint, typecheck, test, build, budgets,
preview, browser 1 to 10 of 10, browser-all, gate. "10c-strip-full" passed on the computer (browser log), skipped on
the small phone and the tablet as written.

## Findings

No Important finding.

- UNIT: `docs/superpowers/features.md`. TAG: Nit. REQUIREMENT: the feature map lists each journey with its test.
  REASON: "10c-strip-full" (and #248's "10c-strip") have no line. EVIDENCE: no match for "10c-strip" in the file at
  the head. EXPECTED: a line per case naming `controls-banner.spec.ts`. FIX: add both when the map is next touched.
- UNIT: the pull request's body. TAG: Nit. REASON: it says the strip stays in full screen but not that, in One more
  episode, the pane comes along too (the nearest part holding root and strip is the whole page grid). EVIDENCE:
  `openPage` in Examples `one-more-episode/pane.ts`. EXPECTED: one line saying so, so the owner is not surprised at
  the pin bump. FIX: the body or the pin bump's body; the pin bump shoots full screen on the example.
- UNIT: test game `?inside&strip`. TAG: Nit. REASON: the fixture's parts are fixed sizes (400 + 20 px margin, 60 px
  pane, 96 px strip), so at 320 by 568 the strip's bottom is at 604 px, past the screen, in full screen and out of
  it. Fixture only; the case checks containment and visibility, not that the strip is whole on screen. FIX: none
  asked; the pin bump measures the strip whole on the real example.
