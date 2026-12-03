- Task: plan audit, round 1, of roadmap step 4 (spec `2026-12-03-step-4-accessibility-and-settings-design.md`).
- Last commit: examined 23f5f42 (branch `claude/project-thread-j0fjaj`, PR #133), over `main` d40c27d; 2026-12-03T02:24Z.
- Next step: the planner fixes I1 to I7; this auditor rechecks only the fix diff.
- Open decisions: D1 (the owner's card on the shell's parts) is the planner's; nothing new here needs the owner.

# Plan audit: roadmap step 4, accessibility and settings, round 1

23f5f42 FAIL: 7 important

Auditor: Opus 5.5, medium, fresh thread. Read: the spec at 23f5f42; `owner-rules.md`, `REVIEW.md` and `queue.md`
rows 4, 4-t1, 4-t2, SPL-k and SPL-m at `main` d40c27d; the code at d40c27d; Graphify (index at d40c27d).

> Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to
> the spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete
> implementations or incomplete integrations. Do your best work.

## Verified (holds as written)

- Every queue row's ask maps to a criterion: 4 (25, 26), 4-t1 parts 5, 6, 9, 11, 12, 14 (1 to 16), 4-t2 parts 21,
  22, 23 (17, 19 to 22), SPL-k (18), SPL-m (23). Owner card answers listed under "Product decisions" match the
  queue rows' text.
- Line counts: `bun scripts/check-line-budgets.ts` at d40c27d gives `input` 417/500, `screens` 2092/2150, `base`
  696, `look` 483, `page` 483, `access` 358, `flow` 635, `start` 769, core 2410, as the spec says. Per feature:
  the nine `pieces` folders sum to 1140, `touch-controls` 200, `screens` 752. The step 4 estimates add up
  (`input` about 567, `controls` about 560 with the 32 moved rows).
- Layer order: only `screens/List.svelte`, `screens/Shell.svelte`, `start/host.ts` and `start/start.ts` import
  `touch-controls/` (grep at d40c27d), all above the new `controls` part, so moving it after `controls-banner` keeps
  every import going down. The moved `controls` branch of `List.svelte` imports only `theme`, `host` and
  `controls-banner/hints.ts`, all below `controls-screen`. `ControlRow` readers (Graphify): `hints.ts`,
  `hints.test.ts`, `List.svelte`.
- Every file in "Files, S4-1" and "Files, S4-2" exists at d40c27d, except the ones marked new.
- `takePress` and replays: `recordPlay` keeps each tick's `Inputs` whole, so `early` on `PlayerInput` is recorded and
  a replay does not read the machine's settings; `newState` calls `reset()` first. Ticks are 60 a second
  (`tick.ts`), so 0.2 s is 12 ticks.
- `@fontsource/opendyslexic` 5.3.0 exists on npm with licence OFL-1.1 (`npm view`, 2026-12-03). The test game
  already brings its fonts this way (`@fontsource-variable/*` in `tests/fixtures/test-game/src/main.ts`). The
  starter lists no presets, so the starter is not reached by Help seeing's new part.
- Splash: `skip` comes from three senders (`Screen.svelte` click, `Shell.svelte` key and pad); holding it in the
  navigator is the one place that covers all three. The focus-on-a-lost-part rule criterion 7 needs is already in
  `navigate.ts` (lines 111 to 118).
- Patterns of all three kinds are named; models per role match Settings and the owner's 2026-12-02 18:02 UTC line;
  the commit is authored by McThayDT with a `Checked:` line.

## Important

**I1.** UNIT: "Files, S4-1" and "Reaches". TAG: Important. REQUIREMENT: criterion 3 ("Put the controls back" goes to
the layout in use), the planner's first "call made in writing", `REVIEW.md` Order 2. REASON: the two places that
read "how the controls came" are not in the plan. EVIDENCE: `access/access.ts:124` `putControlsBack: () =>
settings.set('bindings', settings.defaultBindings())`, and `remap/capture.ts:33` passes `defaults:
settings.defaultBindings()` to `bindKey`, whose stick give-back loop puts each stick place back on that key. Under
"Arrow keys", Move's places would go home to the controls file's keys, not the layout's. Neither `access.ts` nor
`settings.defaultBindings()` is in the Files tables; Reaches names only core's `defaultBindings`. EXPECTED: one
source for "the layout in use" that `putControlsBack`, `bindKey`'s `defaults` and `resetAction` all read, and a
criterion 2 or 3 unit case under a non-first layout. FIX: in the spec only: name that source (for example
`settings.defaultBindings()` returning the layout in use's bindings), add `access/access.ts` (part `access`, 358 of
450) and `remap/capture.ts`'s `defaults` to "Files, S4-1" and to Reaches, and add the case to S4-1.4.

**I2.** UNIT: criterion 7. TAG: Important. REQUIREMENT: "a check is a test that fails by itself" (CLAUDE.md); the
criterion must be true in a real browser. REASON: browsers do not show a pad to a page until a button on it is
pressed (the Gamepad API's user-gesture gate), so "plugging a pad in changes the screen within 1 second" cannot
happen as written; only a stubbed `getGamepads` could pass it. EVIDENCE: `device.ts` reads `pads()` (that is,
`navigator.getGamepads()`), which lists no new pad before its first press. EXPECTED: `has-pad` true within 1 second
of the page first seeing the pad (its first press), false within 1 second of it going. FIX: reword criterion 7's
pad sentence and the S4-1.6 unit cases that way, and name the stub the journey uses.

**I3.** UNIT: criteria 19 to 21. TAG: Important. REQUIREMENT: queue row 4-t2 "on screens and the HUD"; criterion 19.
REASON: the theme's `player` colours are drawn nowhere today, so the palettes' own shell values change nothing on
the HUD and only the focus ring on screens. EVIDENCE: `cssVars` (`theme/css.ts`) has no player variable; no
`--player` in `packages/shell/src` (grep); `hud/Mark.svelte` and `Hud.svelte` use no colour token. EXPECTED: the
plan names which HUD and screen parts take the palette (for example each player's mark filled with that player's
colour, and the bar fill), with a journey shot of the HUD under two palettes. FIX: in the spec: add those parts to
criterion 19 and to "Files, S4-2" (`theme/css.ts`, `hud/Mark.svelte` or `Hud.svelte`, part `pieces`, and update its
estimate).

**I4.** UNIT: criterion 20 and task S4-2.5. TAG: Important. REQUIREMENT: `REVIEW.md` "Measure, do not eyeball";
criterion 20 "at each contrast level". REASON: the contrast levels' colours live only in CSS, so a unit test cannot
read them unless the plan says how; a test that only checks level 0 would pass while level 1 fails. EVIDENCE:
`screens/styles/levels.css` lines 10 to 27 set `--muted`, `--line`, `--focus`, `--primary` and the rest per level on
`.layer`, overriding the root's theme variables. EXPECTED: the test measures exactly the colours each level shows.
FIX: in the spec: say the test reads the two contrast blocks from `levels.css` (or that they move to a TypeScript
table both the CSS and the test read), and add that file to "Files, S4-2".

**I5.** UNIT: criterion 6 and task S4-1.4. TAG: Important. REQUIREMENT: criterion 6; the standing rule that the
keyboard and pad focus is never lost. REASON: while a button action waits, the screens' pad reader turns the left
stick past 0.5 into d-pad moves, so the push that binds also moves the focus off the waiting row (and a 0.5 to 0.6
push moves it without binding). EVIDENCE: `remap/pad.ts` `poll`: `if (y < -0.5) now.add('b12')` and the like for
axes 0 and 1. EXPECTED: while an action waits, stick pushes go only to the capture; the focus stays on the row. FIX:
in the spec: add that sentence to criterion 6, a unit case to S4-1.4, and a step to `remap-extras.spec.ts` that
checks the focused row after the push.

**I6.** UNIT: criterion 2. TAG: Important. REQUIREMENT: criterion 2's generated-runs test. REASON: "every action has
at least one key" is false from the start for a valid controls file: the schema allows a stick with `keys: []` and
a button with no keys (a touch-only or pad-only action). EVIDENCE: `core/src/features/input/controls.ts`
`superRefine` allows `keys.length === 0`; `keys: z.array(...)` has no `min(1)`. EXPECTED: the rule holds for every
action that has a key in the layout in use. FIX: reword criterion 2 to that, and give the test game copy used by
the 500 runs one action with no keys.

**I7.** UNIT: criterion 22 and the "Calls made in writing" font line. TAG: Important. REQUIREMENT: the drunk-grandma
test (nothing that needs explaining). REASON: the shell ships no font and the default `fonts.readable` names
OpenDyslexic, so in a game that lists the switch, or Help seeing, but does not bring the font, the switch and
Help seeing's new line ("and letters that are easier to read") do nothing a player can see. EVIDENCE: `softLook`
in `theme/default.ts` holds font names only; only the test game imports font packages. EXPECTED: a player never
sees a switch that does nothing. FIX: pick one and write it in the spec: the switch and Help seeing's words show
only when `document.fonts` has the readable font (a unit case and a journey step without the font), or `automata
check` names a game that lists the switch without one (a tools test).

## Nits

- **N1.** `takePress`'s counts live in the context, not the state: say that `reset()` clears them and that a load
  clears them, so a press made before a load never counts after it.
- **N2.** `settings.ts` `isBindings` does not check unknown keys, so a stored `early` is trusted unread; add it to
  the check (whole ticks, 0 to 30).
- **N3.** `when` is one value per item and some items already use it (`has-save`, `can-buzz`, `sharp-screen`): say
  that the device values join each enum and that an item takes one.
- **N4.** Back: write the history model in one line (one entry per screen above the first, the shell's own Back calls
  `history.back()` and skips its own `popstate`), so "one press is one step" has a rule the unit test follows.
- **N5.** SPL-k asks for the "main button"; criterion 18 says "first part". Today `focusScreen` takes the first
  button, so they agree; say so.
- **N6.** `docs/superpowers/live/claude-project-thread-j0fjaj.md` must be deleted before the merge.
