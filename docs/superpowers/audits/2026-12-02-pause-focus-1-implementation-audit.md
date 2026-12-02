- Current task: lane 2 review of Framework #82 (menus: focus ring never cut, Settings row centred; #68 nits N1, N2, N4, N9, N12).
- Last commit examined: 6650251 (and b0a3e7b before it).
- Next step: none; verdict posted on #82.
- Open decisions: none.

# Implementation audit 1 of #82, menu focus ring and alignment: 6650251 PASS

Reviewer: Fable 5.2, medium. Written 2026-12-02 04:22 UTC. REVIEW.md and the feature map read from `main` (a08ba4a).

## What the owner reported

Screenshot on #78's preview (computer, pause menu): the blue focus ring around "Settings" was cut off at its edges, and
"Settings" sat on the left with its ">" while "Resume" and "Main menu" were centred.

## How it was checked

- Played the live preview `pr-82-automata-framework-preview.ruken-beta.workers.dev` at b0a3e7b and again at 6650251, in
  Chromium, at 375x667, 1024x768, 1280x720, 1920x1080 and 2560x1440, once by keys (arrows, Enter, Esc) and once by a
  stand-in pad (d-pad, A, Start). On each: main menu, Pause, Settings from Pause (every row), the "Go to the main
  menu?" dialog. At each focus step, measured how many pixels of the ring fall outside any box above it that hides
  overflow, the same measure as `menus.spec.ts`.
- Hovered the focused Settings button too (a hovered button grows 1.5 %): ring still whole at every size (widest
  button 509 px hovered, 10 px room is enough).
- Play looked at twice, 0.5 s and 3.5 s into a new game, at every size and way: each pair differs.
- A touch phone (Pixel 7 profile): Settings shows "Phone buzz"; on every computer and pointer-only size it is gone.
- Locally at 6650251: `pnpm lint`, `pnpm typecheck`, `pnpm test` (451 pass), Playwright `menus`, `page`, `settings` on
  computer and small-phone (49 pass, 5 skipped by their profile rules). WebKit is not in this container; CI ran it.
- CI at 6650251: every check green (gate, lint, typecheck, test, build, budgets, browser 1-6, preview).

## Criteria

| # | Criterion | Result | Evidence |
|---|-----------|--------|----------|
| 1 | Every focus ring whole on every menu | PASS | 0 cuts on every focused part, 5 sizes x keys and pad, hovered too |
| 2 | Menu of actions: every label centred, ">" on the right half | PASS | offset 0 px for Resume, Settings, Main menu, New game, dialog buttons |
| 3 | List of settings: every row starts at the same x | PASS | Settings rows all at L19 (phone), L23 (tablet), L24 (computer) |
| 4 | N1 and N12 words, English and Spanish | PASS | `messages/*.json`, `words.test.ts` |
| 5 | N4: `?debug` asks for the library | PASS | `page.spec.ts` criterion 11 passes locally |
| 6 | N2: Phone buzz only where a device can buzz | PASS | gone on computer and tablet sizes, shows on Pixel 7; `buzz.test.ts`, page journey N2 |
| 7 | N9: no-graphics-card note once per device | PASS | page journey N9 passes locally (note not shown after a reload) |
| - | Lint, typecheck, unit, reached journeys, `look.spec.ts` | PASS | local runs above, CI green |

Side by side with the owner's screenshot: the Pause card at 1280x720 now shows the ring whole on all four sides and
"Settings" centred under "Resume", with ">" at the right end.

## Reaches

Graphify (index 44dce83): `Screen.svelte` is imported by `Shell.svelte` only, as the body says. `.chev` is drawn only in
`Button.svelte`, so its new absolute place touches nothing else. `deviceCanBuzz` is called only from `start.ts`;
`canBuzz` is read only in `Screen.svelte`. The `buzz` switch with `when` lives only in the test game's content;
Examples has no `buzz` switch. Nothing missing.

## Findings

No Important findings.

- Nit (`messages/en.json`): on an Android tablet, which can buzz, the switch still says "Phone buzz". N1 moved
  "phone" to "screen" for the same reason. Fix when the file is next touched: "Buzz" / "Vibrar", or keep as is.
- Nit (`settings.ts`): `gpuNoted` lives with the player's settings; if a later "reset settings" clears everything, the
  note shows once more. Harmless today: there is no reset.
