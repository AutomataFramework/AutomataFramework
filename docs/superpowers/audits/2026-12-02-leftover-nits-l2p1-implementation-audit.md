# Implementation audit 1 of #126, "Bring in a save" on the menu (L2-p1): 67b79ed FAIL: 2 important

- Current task: the one review of draft #126 (lane 2) at 67b79ed, against its five acceptance criteria.
- Last commit: 67b79ed (the pull request's head). This file is the only thing this session commits.
- Next step: the builder fixes I1 and I2 and messages this reviewer, which rechecks only the fix.
- Open decisions: none.

**67b79ed FAIL: 2 important** (2 nits, 1 note). Reviewer: Fable 5.2, medium, a fresh session that built none of this.
2026-12-02T22:34Z.

## What was read

`REVIEW.md` and the feature map from `main` (edaa4c3); the body of #126; the whole diff `edaa4c3...67b79ed` (6 files,
+70 -7); the shell code the new button uses (`navigate.ts`, `saves-screen/files.ts`, `screens/Screen.svelte`,
`formats.ts`). The review began at 7c6cea0 and the head moved to 67b79ed: `git diff 7c6cea0 67b79ed` shows
`docs/superpowers/history.md` and `docs/superpowers/owner-rules.md` only, so every result below, taken at 7c6cea0,
holds at 67b79ed. Graphify is at 44dce83; the change adds no exported symbol, so readers came from text search.

## What ran

- At 7c6cea0 here (Node 22.23.5, the container's Chromium), one worker: `access`, `files`, `cues` and `menus`
  journeys on the small-phone and computer profiles: 40 passed, 3 skipped (the three keys-only tests, on the phone).
- The new journey fails by itself: with `menu.json` put back as on `main`, it fails at `access.spec.ts:332`, waiting
  for the file picker.
- CI at 7c6cea0, read after it ended: `lint`, `typecheck`, `test`, `build`, `budgets`, `rules`, `plan`, `preview`,
  browser 1 to 6 of 6 (tablet on WebKit included), `browser-all` and `gate` passed. At 67b79ed CI had just started
  (22:34Z); the builder reads it before a merge.
- Not run here: `pnpm lint`, `pnpm typecheck`, `pnpm test` (CI at 7c6cea0 stands for them) and the tablet profile
  (no WebKit in this container).
- The preview, walked like a person: see below.

## The preview walk

`https://pr-126-automata-framework-preview.ruken-beta.workers.dev`, on a small phone (360 by 640, touch), a tablet
(810 by 1080, touch; Chromium stood in for the iPad, so WebKit is assumed to pass, not tested) and a computer (1280
by 720, keys alone). Pictures and the measured logs: project files, `audits/bring-in-a-save-screens-7c6cea0/`.

| Step | Phone | Tablet | Computer |
| --- | --- | --- | --- |
| Menu with no save, 0.5 s and 3.5 s in: New game, Settings, Bring in a save, in that order, both times | PASS | PASS | PASS |
| Play, 0.5 s and 3.5 s in: Time reads 6 then 3, the tick 33 then about 216 | PASS | PASS | PASS |
| After a pause and Main menu: Continue, New game, Settings; no Bring in a save | PASS | PASS | PASS |
| A copy is saved from the saves screen (`test-game-save-auto-2026-12-02.json`) | PASS | PASS | PASS |
| Storage cleared and reloaded: the button is back | PASS | PASS | PASS |
| The picker closed with nothing picked: nothing changes, no notice | PASS | PASS | PASS |
| A broken file: "That file isn't a save this game can use. Your saves are as they were." The button stays | PASS | PASS | PASS |
| The good file: "Your save is here now.", the button goes, Continue is the main button | PASS | PASS | PASS |
| Continue, Save 1: play starts, and the loaded hash is the saved one | PASS | PASS | PASS |
| By keys, the focus is still shown after the save is in | n/a | n/a | **FAIL (I2)** |

Measured on the menu with no save: three buttons, 323 by 60 (phone), 388 by 60 (tablet), 502 by 77 (computer), 9 px
apart, none overlapping, all inside the picture, one main button (New game), the list does not scroll, the page does
not scroll. In Spanish at the biggest text on the phone: "Juego nuevo", "Ajustes", "Traer una partida", each 311 by
77, on one line of words, not cut, all inside the picture. No page error on any walk.

## Criteria

| | Verdict | Evidence |
| --- | --- | --- |
| 1 the button shows with no save, last, under Settings; New game stays main | met | the walk, at three sizes; `menu.json` |
| 2 it opens the picker; a good file says "Your save is here now." | met | the new journey; the walk |
| 3 with a save the button is gone, Continue shows and plays the same game | met | the new journey (`loaded` equals the saved hash); the walk |
| 4 key order stays New game, then Settings | met | `cues.spec.ts` passed on the computer; the walk's key steps |
| 5 lint, typecheck, unit tests and the shell journeys pass | met at 7c6cea0 | CI, every job green |

## Reaches

The change adds no exported symbol. The body names the journeys and `scripts/preview.ts`. The feature map: every
journey the change touches still has its test; the new journey has no row (I1). Readers left out: N1.

The changed test (`files.spec.ts`, the reversed menu list) is named in the body with its reason, and the reason holds:
the menu has one more button, and the test still proves the order comes from the file.

The changed picture has the owner's approval: `history.md`, "Approved screens", #126 at 7c6cea0. The menu files are
the same at 67b79ed.

## Findings

- **I1.** UNIT: `docs/superpowers/features.md`. TAG: Important. REQUIREMENT: the feature map, "A new journey gets a
  row in the pull request that adds it"; `REVIEW.md` order 3. REASON: the pull request adds one browser journey and no
  row. EVIDENCE: `git diff --stat edaa4c3...67b79ed` does not list `features.md`; the map at 67b79ed has no line
  naming "on a device with no save yet". EXPECTED: one row under "Playing through the shell", naming
  `packages/shell/tests/journeys/access.spec.ts` and the test's name letter for letter. FIX: that one row; only
  `docs/superpowers/features.md`. `tests/feature-map.test.ts` checks it.

- **I2.** UNIT: the menu after a save is brought in by keys (`packages/shell/src/features/screens/Screen.svelte`,
  `navigate/navigate.ts`). TAG: Important. REQUIREMENT: `REVIEW.md`, "Everything works with the keyboard alone, and
  focus is always visible." REASON: the button that has the focus is taken away the moment the save is in, and
  nothing takes the focus in its place. The person sees "Your save is here now." and no ring anywhere; Enter does
  nothing. Before this change no button with the focus could vanish: on the saves screen the same button stays.
  EVIDENCE: on the preview at 1280 by 720, keys alone: Enter (splash), ArrowDown twice (focus on "Bring in a
  save"), Enter, pick the file. After: `document.activeElement` is `body`, `:focus-visible` matches nothing, Enter
  leaves the screen on `menu`. One ArrowDown then lands on Continue. The same steps on the saves screen leave the
  focus on "Bring in a save". Picture: `computer-keys-after-bring-in.png`. The new journey misses it because it
  presses the button with a mouse click on every profile. Not measured: the same with a pad (the pad's A does open
  the picker from the menu). EXPECTED: after the save is in by keys or pad, the focus is on the menu's first
  button, Continue, with its ring, so Enter plays on. FIX: when a shown part that has the focus goes away, the
  screen gives the focus to its first part, as `focusScreen` does for a new screen, only for keys or a pad, never
  for a finger; and the new journey, on the computer, brings the file in by keys and reads the focused button.
  Files: `packages/shell/src/features/navigate/navigate.ts`, `packages/shell/src/features/screens/Screen.svelte`,
  where `changed()` is wired for the save files, and `packages/shell/tests/journeys/access.spec.ts`. The shell's
  line budget holds.

- **N1.** UNIT: the body, `## Reaches`. TAG: Nit. REASON: three readers of the test game's folder are not named:
  `packages/shell/tests/features/words/words.test.ts` (reads every word the screens name),
  `tests/no-content.test.ts` and tools `packages/tools/tests/lib/built-game.ts` (builds this game). All ran green in
  CI. FIX: name them in the body.

- **N2.** UNIT: `packages/shell/tests/journeys/access.spec.ts`, the new journey. TAG: Nit. REASON: it presses "Bring
  in a save" and Continue with `click()` on the phone and tablet too, where a person taps; the file's other journeys
  use `choose`. FIX: `choose` (a tap, or keys), which the I2 fix needs on the computer anyway.

- **Note.** The owner's line of 22:32 UTC is kept as written: the button is one a game lists in its own menu file.
  Text search finds `import-save` in the test game's `menu.json` and `saves.json` only; the starter does not list
  it.
