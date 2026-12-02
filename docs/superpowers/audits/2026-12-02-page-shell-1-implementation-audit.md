# Implementation audit: Stage 1b part B, the page around the game (#68), cycle 1

- Current task: review of #68 at cc8447c, lane 2, cycle 1.
- Last commit examined: cc8447c (base 160e329; `main` at 350fd90). Time: 2026-12-02T01:32:03Z.
- Next step: the builder fixes the Important findings and messages this reviewer, who rechecks only the fix diff.
- Open decisions: finding 3 holds a choice that is the owner's (what Graphics should do where it cannot change the picture).

**cc8447c FAIL: 6 important**

## What ran, at cc8447c, in a cloud container (Node 22.23.5, not the Node 24 `engines` asks for)

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (319 files) |
| `pnpm typecheck` | pass (226 files, 17 Svelte files, 0 errors) |
| `bun test --isolate` | 378 pass, 0 fail, 67 files |
| `pnpm build` | pass; `dist/index.js` 232.98 kB (56.93 kB gzip), `build-*.js` 237.32 kB, `loader-*.js` 1,432.67 kB |
| Shell journeys, `small-phone` and `computer` | 87 pass, 6 skipped by profile, 0 fail (6.2 min, one worker) |
| Shell journeys, `tablet` and `phone-webkit` (WebKit) | not run: no WebKit here, and CI has no run on cc8447c (finding 1) |
| Driven by hand in Chromium, phone, tablet and computer sizes | see findings; screenshots in the project files, `audits/pr68-screens/` |

Graphify (index at 350fd90): callers of `openStage` (2d `run.start`, shell `begin`), `loadFiles`, `createNavigator`,
`makeHost`, `createApi`, `createAudio`, `createSettings` and `defineShellKinds` all match `## Reaches`. No caller is left out.

## The points the coordinator asked about

- **Players do not download the debug library without `?debug`: confirmed.** Network log of the test game built from
  source and of the same game built against the shell's own `dist/index.js` with no aliases (what a real game's bundler
  meets). Without `?debug`: 8 script files, no `build-*` or `loader-*`, and no `modulepreload` for them. With `?debug`:
  the same 8 plus `build-*.js` (87 kB minified) and `loader-*.js` (1,303 kB). The build against `dist/` succeeds with
  no stand-in for the misspelt loader, so a game's bundler never meets it.
- **Language visibly changes the game: yes.** Picking Español on the first screen turns the question, the warning, the
  splash, the menu and Settings Spanish, `<html lang>` is `es`, and a reload does not ask again.
- **The mixer changes what it should: yes, by its numbers** (a container has no ears). Menu music 0.18, play 0.6, pause
  0.18; each slider moves only its own bus; Mute sets master to 0 and back. One real fault: finding 4.
- **Graphics does not visibly change the game: finding 3.**

## Findings

### 1. The branch does not merge into `main`, so CI has not run on this head

- UNIT: `packages/shell/vite.config.ts`, `docs/superpowers/queue.md`.
- TAG: Important.
- REQUIREMENT: criterion 13 (the checks pass); `release` (green CI before merge).
- REASON: `main` moved (the anime.js swap) and two files conflict; GitHub reports the pull request as not mergeable.
- EVIDENCE: `gh api repos/.../pulls/68` gives `mergeable: false, mergeable_state: dirty`; `git merge-tree origin/main
  cc8447c` names both files; `commits/cc8447c/check-runs` is empty, so WebKit (tablet, phone) has never run on this head.
- EXPECTED: `main` merged in, the two conflicts resolved, CI green on the new head including the WebKit profiles.
- FIX: merge `main` (no rebase), resolve only those two files. This is not a clean merge, so the recheck reads it.

### 2. A pad cannot press or close a pop-up, so "A new version is ready" can never be answered with a pad

- UNIT: `packages/shell/src/features/screens/Shell.svelte` (`focusable()`), `parts/Popups.svelte`.
- TAG: Important.
- REQUIREMENT: criterion 12 (every new part works by a pad); criterion 7 (a pop-up with a button stays until pressed);
  REVIEW.md (touch first, then gamepad).
- REASON: the d-pad and the arrow keys only move among `.view` parts; the pop-up's buttons are outside it. Tab reaches
  them, a pad has no Tab.
- EVIDENCE: computer size, stand-in pad, new-version pop-up showing on the menu: 14 d-pad presses (down, then right)
  left the focus on "New game" and "Settings" only. With keys, the arrows never reach it either; one Tab does.
- EXPECTED: a pad (and the arrow keys) can reach "Get it now" and the close button, with focus shown.
- FIX: include `.popups button` in what `moveFocus` walks (or give the pop-up's button the focus when it opens off
  play), plus a journey that presses "Get it now" by pad alone. Files: `Shell.svelte`, `Popups.svelte`, `page.spec.ts`.

### 3. The Graphics setting changes nothing a person can see

- UNIT: `packages/shell/src/features/graphics/graphics.ts`, the test game's `content/settings.json`.
- TAG: Important (the drunk-grandma rule: nothing that needs explaining; the owner's note that settings looked broken).
  The criteria as written are met, so the fix holds an owner's choice.
- REASON: the levels only cap the pixel ratio, and the renderer already keeps the picture at 3 times the game's size
  at most. On an ordinary screen every level draws the same pixels.
- EVIDENCE: pressed the setting's own + button on Settings, then measured the canvas in play.
  Computer (ratio 1, 1280x720): Auto, Low, Medium and High all 1280x720, the same screenshot byte for byte.
  Mac-like (ratio 2, 1280x720): Low 1280x720; Medium and High both 1920x1080, identical.
  Tablet sideways (ratio 2): 1120, 1600, 1920 wide. Phone sideways (ratio 2.75): 800, 1280, 1920 wide.
  Where the size does change, the only difference in the picture is how smooth a circle's edge is
  (`graphics-mac-1-Low.png` beside `graphics-mac-3-High.png`).
- EXPECTED: a row on Settings does something the player can see on that device, or is not shown there.
- FIX (bounded, one of, the owner picks): (a) hide the Graphics row where no level changes the picture (a new
  `when`, as `can-fullscreen` does) and take it off the test game until Beautify (1g) gives the levels effects; or
  (b) keep it as it is and accept it as groundwork. Files: `formats.ts`, `Screen.svelte`, the test game's settings file.
- Also for the owner: Auto now starts phones and tablets at Medium, so an iPad draws at 1.5 pixels per point where it
  drew at 2 before this change (`look.spec.ts` was changed to allow it).

### 4. Music started with `loop` never stops, and each new game starts another copy on top

- UNIT: `packages/shell/src/features/sound/sound.ts`, `packages/core/src/features/audio/audio.ts`, the test game.
- TAG: Important.
- REQUIREMENT: criterion 8 (the mixer plays what the game asks for).
- REASON: `play()` makes a new voice every time; nothing ever calls `audio.stop` (`grep` finds no caller in any
  package's `src`), and core gives a game no way to stop a sound. The test game asks for its music at tick 0 of every game.
- EVIDENCE: three new games in one visit: `__automata.played()` read 1, 2, 3 with no effect played, so three loops
  of the music run at once, three times as loud.
- EXPECTED: one copy of a looping sound at a time; a new game does not stack music.
- FIX: in `audio.play`, a sound asked for with `loop` that is already looping is left playing (or replaces the old
  voice), with a unit test; a journey reads the count after two new games. Files: `audio.ts`, its test, `page.spec.ts`.

### 5. The first screens stack: the question underneath shows around the dialog on top

- UNIT: `packages/shell/src/features/screens/Shell.svelte`, `styles/page.css`, `start/start.ts`.
- TAG: Important (drunk-grandma: one main action per screen; REVIEW.md: no two controls overlap).
- REASON: the turn-sideways prompt and the flashing-lights warning are drawn over the "Pick your language" screen,
  which stays drawn; the no-graphics-card note shows at the same moment.
- EVIDENCE: `phone-2-first.png` (three messages at once: the note, "Turn your phone sideways", and "Pick your
  language" showing above the dialog); `tablet-2-first.png` and `keys-2-dialog.png` (the language card's heading and its
  Go on button stick out above and below the dialog).
- EXPECTED: one question at a time; nothing of the screen underneath shows around a dialog.
- FIX: do not draw `.view` while a modal shows (or put the sideways prompt first in the start-up chain), and hold the
  no-graphics-card note until `started`. Files: `Shell.svelte`, `start.ts`, `page.css`; one measured journey.

### 6. The debug library is shipped inside the shell package without its licence

- UNIT: `packages/shell/package.json` (`files`), `packages/shell/dist/build-*.js`, `loader-*.js`.
- TAG: Important (REVIEW.md: licences; the package is published to npm after each merge).
- REASON: `@mori2003/jsimgui` and the Dear ImGui inside it are MIT, which asks that the notice go with every copy. The
  chunks carry no notice and the package ships no third-party notice file. `art` already does this for `unfake`.
- EVIDENCE: a search of `dist/build-Bg_0fOVC.js` for "MIT", "Copyright" or "license" finds only code comments;
  `packages/shell/` has no LICENSE or notice file besides the repo's own.
- EXPECTED: the library's LICENSE text (and Dear ImGui's) ships in the shell package.
- FIX: add a notices file to `packages/shell/` and to `files`, and a line in `build.test.ts` that it is there.

### Nits

- N1. "Turn your phone sideways" also shows on a tablet (`tablet-2-first.png`); the owner's device is an iPad.
  "Turn your screen sideways" fits both. `messages/en.json`, `es.json`.
- N2. "Phone buzz" shows on a computer and on an iPad, where nothing can buzz (iOS has no vibration). It could take a
  `when` like Full screen does.
- N3. The pull request body ends with the proxy's "Generated by Claude Code" footer, not "Requested by **McThayDT**"
  (`this-repo`, Gotchas). Apply the body again with `--body-file` and read back the last line.
- N4. Criterion 11's journey only looks for `imgui|loader` in the requests and never checks that those names are
  asked for with `?debug`, so a renamed chunk would pass it silently. Assert the positive case too.
- N5. Criterion 12 has no journey of its own for the new parts (the dialog by keys and pad, Escape as the safe
  answer). By hand it holds: arrows and Tab stay inside the dialog, Escape answers it, focus is shown.
- N6. The body's size for `dist/index.js` (232.77 kB) is from before the last commit; at cc8447c it is 232.98 kB.
- N7. `audio.ts`: the doc comment for `gain` now sits above `played`.
- N8. `this-repo` still lists imgui-js for `?debug`; the owner chose jsimgui. A rules change, so it needs its own yes.
- N9. The no-graphics-card note shows again on every visit; once per device would do.

### Patterns

Event Queue (`buzz`, `popup`, beside `playSound`), Observer (the graphics level, the version check, sideways), Type
Object (the level table) and State (the flow) are used as the plan says and fit. The start-up "chain" is a plain
ordered list of steps, which is the simpler and better choice here. No finding.

### Tests changed, read first

The four changed journeys (`access`, `files`, `settings`, `look`) change for the reasons the body gives; none hides a
break. `look.spec.ts` now accepts a less sharp picture on phones and tablets, which is criterion 9's Auto level (see
finding 3 for the owner).
