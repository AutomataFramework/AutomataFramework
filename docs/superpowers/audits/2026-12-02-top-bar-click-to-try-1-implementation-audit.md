# Implementation audit 1 of #100: the shell's top bar and "Click to try"

- Current task: review of pull request #100 at `c20c54d` (lane 2), round 1.
- Last commit: none of the reviewer's before this file; the head examined is `c20c54d`.
- Next step: the builder fixes the 4 Important findings; this reviewer rechecks only the fix diff.
- Open decisions: none.

**Verdict: `c20c54d` FAIL: 4 important.** Written 2026-12-02 13:29 UTC. Reviewer: Fable 5.2, medium.

`REVIEW.md` and `docs/superpowers/features.md` were read from `main` (`fed973a`). The first head named, `6f10ee7`,
differs from `c20c54d` by one line (`topBarHeight` no longer exported); everything below ran on `c20c54d`.

## What ran

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (388 files formatted, no warnings) |
| `pnpm typecheck` | pass (284 files, svelte-check 18 files, 0 errors) |
| `pnpm test` | pass (544 tests, 89 files; line budgets and feature map included) |
| `top-bar.spec.ts`, computer and small-phone (Chromium) | 10 pass, 2 skipped on the phone as written |
| CI on `c20c54d` | all 20 check runs successful, the 6 browser pieces (tablet WebKit included) and `preview` among them |
| Tablet in WebKit, here | not run: the container has no WebKit. My tablet shots are Chromium at the iPad size |
| Exploratory walk, real browser, 3 sizes | see below; shots and logs in the project folder `audits/top-bar-screens-c20c54d/` |

## Criteria

| # | Criterion | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Bar above the game with name, Mute, See the code, Full screen | PASS | Bar 0 to 52 px, game box from 52 px at all 3 sizes; controls 44 px high, no two overlap (`log.json`, `rects`) |
| 2 | First frame dimmed, no tick, start-up questions wait for the press | **FAIL on an upright phone** | Finding 1 |
| 3 | Enter on the focused cover starts it | PASS | Journey 2; Space too. The press does not reach the game: Jump stayed 0 over the first 21 ticks |
| 4 | Mute is the game's own setting, both ways | PASS | Journey 3; master gain 0, also when pressed before the cover |
| 5 | Full screen from the bar and back | PASS, but see finding 2 | Journey 4; `HTML` goes full screen, button reads "Leave full screen" |
| 6 | Off by default | PASS | Live preview at 3 sizes: no bar, no cover, `waiting` false |
| 7 | A source that is not https is named with its file | PASS | Journey 6 |
| 8 | Lint, types, tests, layers, budget | PASS | Above. Budget 5000 to 5300 has the owner's yes (card, 13:21 UTC) |

## Looks apart

| Where | First look | Second look | Result |
| --- | --- | --- | --- |
| Local build with the bar, small phone | Time 6, tick 37 | Time 3, tick 220 | counts down |
| Local build with the bar, tablet size | Time 6, tick 38 | Time 3, tick 224 | counts down |
| Local build with the bar, computer | Time 6, tick 37 | Time 3, tick 221 | counts down |
| Waiting under the cover, all 3 sizes | tick 0 at 0.5 s | tick 0 at 3.5 s | stays still, as asked |
| Live preview `pr-100-...`, small phone | Time 5, tick 77 | Time 2, tick 262 | counts down |
| Live preview, tablet size | Time 5, tick 80 | Time 2, tick 265 | counts down |
| Live preview, computer | Time 5, tick 76 | Time 2, tick 260 | counts down |

The live preview plays the test game, which asks for neither part, so it proves only criterion 6. The bar and the cover
were looked at on a local build of `c20c54d` with a `page` file that turns both on.

## Reaches

Graphify (index `44dce83`): `begin` is called only by `startGame`; `createApi` only by `startGame`; `formats.ts` is
read by the tests the body lists. `openTopBar` and `waitForPress` are new and called only from `start.ts`. No caller
of a changed exported symbol is missing from `## Reaches`. PASS.

## Findings

### 1. On an upright phone, "Turn your screen sideways" shows together with "Tap to try"

- UNIT: `packages/shell/src/features/start/start.ts`, `packages/shell/src/features/screens/Shell.svelte`
- TAG: Important
- REQUIREMENT: criterion 2 ("the start-up questions do not start until a press"); `REVIEW.md`, one main action per screen.
- REASON: the sideways card is drawn by the shell from its own store as soon as the shell mounts, not by `runSteps`, so
  it does not wait for the press.
- EVIDENCE: `small-phone-1-waiting-0.5s.png` and `small-phone-2-waiting-3.5s.png` (360 by 640): the card "Turn your
  screen sideways" with "Play upright anyway" fills the lower half under the dim cover, below "Tap to try". Its button
  cannot be pressed there, because the cover is on top.
- EXPECTED: before the press a phone shows the dimmed first frame and "Tap to try" only; the sideways card comes after.
- FIX: hold the sideways card while waiting for the press. Only `start.ts`, `Shell.svelte` or `page/sideways.ts`, and an
  assertion in `top-bar.spec.ts` on the small phone.

### 2. A game key presses the bar button that was last clicked

- UNIT: `packages/shell/src/features/top-bar/top-bar.ts`
- TAG: Important
- REQUIREMENT: criteria 4 and 5 (Mute and Full screen change only when asked); `REVIEW.md`, keyboard and mouse play.
- REASON: a mouse click leaves the focus on the bar's button, so the next Space or Enter, which the game uses, presses
  that button again.
- EVIDENCE (`log.json`, `keys`; `log2.json`, `follow-ups`): after one click on Mute, Space (Jump) made the player jump
  and turned Mute off; the next Space turned it on again. After one click on Full screen, Space left full screen and
  Enter went back in.
- EXPECTED: after a click on the bar, the game's keys play the game and the bar's buttons stay as they were. Tab still
  reaches the bar and Enter or Space press the button that Tab focused.
- FIX: a pointer press on a bar control does not keep the focus (keyboard focus is unchanged). Only `top-bar.ts` and a
  journey in `top-bar.spec.ts` (click Mute, press Space, Mute still on).

### 3. A pad alone cannot press "Click to try"

- UNIT: `packages/shell/src/features/press-to-start/press-to-start.ts`, `start.ts`
- TAG: Important
- REQUIREMENT: `REVIEW.md` game defaults (touch first, then gamepad, then keyboard and mouse); the page journeys already
  hold pop-ups to "a pad alone reaches a pop-up and presses Get it now".
- REASON: the cover hears only click and keys.
- EVIDENCE (`log.json`, `pad`; `pad-1-after-A-and-Start.png`): with the stand-in pad, A, Start, d-pad down and A again
  left `waiting` true and the cover in place. Control (`log2.json`, `pad-control`): the same pad's A takes the game
  with no cover from the splash to the menu.
- EXPECTED: any pad button starts the game from the cover, as a click does.
- FIX: while waiting, read the pads and take any button press as the press. Only `press-to-start.ts`, `start.ts` and a
  pad journey in `top-bar.spec.ts`.

### 4. The new journeys have no rows in the feature map

- UNIT: `docs/superpowers/features.md`
- TAG: Important
- REQUIREMENT: the feature map ("A new journey gets a row in the pull request that adds it"); `REVIEW.md` order, step 3.
- REASON: the diff adds 6 journeys in `top-bar.spec.ts` and does not touch `features.md`.
- EVIDENCE: `git diff --stat origin/main...c20c54d` lists 17 files, none of them `docs/superpowers/features.md`.
- EXPECTED: one row per journey under "The page around the game", each naming its test.
- FIX: add the rows (and those for the fixes above). Only `docs/superpowers/features.md`.

## Nits

- A pad cannot reach the bar at all. Mute and Full screen have their own screens; "See the code" is only in the bar.
- The bar and the cover use fixed colours and sizes, not the theme's tokens, so a theme file, Bigger text and More
  contrast do not change them. White on `#14141c` is well past 4.5 to 1.
- The bar's name is an `h1`; on the small phone and tablet the page held 2 `h1`s while the sideways card showed.
- Full screen on the Settings screen takes the game's box without the bar; the bar's takes the page with the bar. Both
  switches agree on the state. One route would be simpler to explain.
- "The press never reaches the game" has no test. I checked it by hand with Space (see criterion 3).
- The cover's focus ring shows at once on a touch screen, where no key was used.

## For the Examples pull request that turns this on

- Its journeys and the tools that wait for the first tick (`shot`, `smooth`) must press the cover while
  `window.__automata.waiting` is true, or they wait forever.
- The site frames each example from another address: Full screen shows only when the frame has `allow="fullscreen"`.

## Rule hooks

`git checkout` inside a separate worktree in the scratchpad was refused ("The rule hooks of ... were not run for this
call"). Reported here; I removed that worktree and reviewed in the repo's own checkout instead.
