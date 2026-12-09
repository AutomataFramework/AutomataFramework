95ee89b FAIL: 3 important

- Current task: plan audit 1 of step 7 Languages (`specs/2026-12-09-step-7-languages-design.md`, queue rows 7, 7-t,
  CB-p, 4-n, 7-q, 7-w to 7-r, seven owner-rules lines) at 95ee89b.
- Last commit: the plan commit read is 95ee89b (branch `claude/project-thread-ux3ryp`), audited 2026-12-09T05:27Z.
- Next step: the planner fixes I1 to I3; this auditor rechecks only the change.
- Open decisions: none of the owner's; D1 to D8 are answered.

# Plan audit 1: step 7, Languages

Auditor: Opus 5.5, medium, fresh thread, `review` skill. Read: the spec, the queue and owner-rules diffs, `CLAUDE.md`,
`staged-path` (Slice end), `REVIEW.md` (Lessons), `history.md` (Lessons, Decisions still in force), the step 6 plan
audits 1 to 3, and the code at 95ee89b (= `main` 71ee36f for `src`). Graphify at 71ee36f (callers of `lookOf`). The
mockup was not opened: its boards are judged at the build, against D1.

## What holds (checked, not assumed)

- **Parts table sums.** `bun scripts/check-line-budgets.ts` at 95ee89b: `play` 646/650, `look` 550/550, `pieces`
  1175/1200, `start` 680/700, `base` 750/800, as the spec says. `tests/parts.ts` totals 8300; step 6's spec takes it
  to 8650 (its line 66) and the 04:35 UTC card adds 10 to `pieces`: 8660. Step 7 adds 200 + 150 (350 + 450 - 650) +
  90 (750 + 550 - 1210) = 440: 9100. Each "after step 7" row equals its "after step 6" row plus the Files table's
  lines (base 756+17, pieces 686+13, banner 495+18, languages 45+65, play 272+28, navigate 377+18+8-2, facade+start
  14). `play`+`navigate` 272+377 = 649 and `pieces`+`banner` 686+495 = 1181 match the splits.
- **Four-part ownership.** No file is owned by two parts at once; the hand-overs (S7-1a's stand-in lines in
  `make-host.ts`, `start.ts`, `navigate.ts`, the first `languages/` file) are ordered. `features.md` rows go to two
  sections far apart ("Playing through the shell" line 32, "The page around the game" line 206), which settles step
  6's I2 (collisions). Exception: I2 below.
- **Font sizes, measured** (criterion 6's ceilings; script in this thread, `subset-font` 2.10.0 on
  `@expo-google-fonts/noto-sans-*` 0.4.4, the three standard lists decoded by Node's `TextDecoder` from EUC rows,
  ASCII added, woff2):

  | Cut | 400 | 700 | Both | Ceiling |
  |---|---|---|---|---|
  | ja (JIS X 0208 rows 1-5, 16-47; 3,438 letters) | 561,184 | 572,420 | 1,133,604 | 1,500,000 |
  | zh (GB 2312 rows 1-9, 16-55; 4,701 letters) | 637,924 | 653,780 | 1,291,704 | 1,500,000 |
  | ko (KS X 1001 rows 1-9, 16-40; 3,196 letters) | 192,156 | 196,328 | 388,484 | 1,500,000 |
  | Latin, `@fontsource-variable/noto-sans` 5.3.1 | latin 35,820 | latin-ext 167,960 | 203,780 | 250,000 |

  All under their ceilings. Chinese passes the 1,200,000 "told to the owner as a fact" line (task S7-1.2). The four
  npm versions named under "Tech stack" exist with the licences the spec gives (`npm view`).
- Step 6 lessons carried: the two new journeys join `tablet` (WebKit) and `computer` (I1 of step 6); the 640 by 360
  page with the 212 px box (J2, `REVIEW.md`); SE-5 waits on SE-1 and SE-2's audits and step 8's build on SE-5's pull
  request (J1, `staged-path` Slice end); keys tapped not held; a new check names what turned it red; one spec pull
  request, one audit round (`history.md`); parts by files on one branch (`history.md`).
- Device language: `settings.ts` line 167 takes the part before `-`, so `pt-BR` gives `pt` and `zh-TW` gives `zh`.
  Core's manifest takes any `languages` string (`content/manifest.ts` line 11): no core change needed.

## Findings

### I1. Criterion 6's font lists have no plan: theme fonts, the top contrast level and the dyslexia letters lose Noto Sans

- UNIT: criterion 6, "The shell's parts" (`look` row, 0 lines), Files row `theme/default.ts`, `theme/css.ts`, "the
  style sheets" (S7-1c, 0 lines).
- TAG: Important.
- REQUIREMENT: criterion 6: "A game whose theme file names its own `fonts` keeps them: they draw every letter they
  hold, and Noto Sans draws the rest. The dyslexia-friendly letters still switch on, for the letters they hold";
  "every screen, the top bar, the controls strip and the HUD are drawn in it"; "the font of the language that is on
  is named before the other two"; D6 (one font for every screen).
- REASON: the code replaces a font list whole, so nothing puts Noto Sans or the language's font after a theme's or
  the plain or readable list, and the spec does not say where it goes. Its only home today, `look`, has no room.
- EVIDENCE: `theme/default.ts` line 65 `fonts: { ...softLook.fonts, ...set(theme?.fonts) }` replaces a theme's
  `title`/`main` string whole; a theme's list usually ends in a generic family (`sans-serif`, `monospace`), and CSS
  never falls back past a generic, so Noto Sans added after it is never used. `screens/styles/levels.css` lines
  7-14: the top contrast level (`settings.ts` line 281, `contrast === 2` adds `plain`) sets `--f-title` and
  `--f-main` to `--f-plain`, which is `system-ui, ...` (`default.ts` line 5), and the readable level sets all three
  to `'OpenDyslexic', system-ui, ...`: with either on, Japanese shows the device's letters, not Noto Sans JP.
  `css.ts` `hasFontFace` reads only the first family of the readable list, so a list that puts the language font
  first breaks the dyslexia switch. `look` is 550 of 550; the spec plans 0 lines there.
- EXPECTED: the spec names, for each of `title`, `main`, `plain`, `readable` and a theme's own `fonts`, the list the
  page ends up with, e.g. `<theme or default family>, 'Noto Sans', var(--f-language), <device's letters>` with any
  trailing generic family kept last; says whether the top contrast level's `plain` becomes Noto Sans (D6 reads yes);
  keeps the readable list's first family first for `hasFontFace`; names the file and part that builds the lists, with
  its lines in the parts table; and gives unit cases (a theme `"'Pixel', monospace"`, the readable list, the plain
  list) and a journey line (contrast top and letters on, in Japanese, the title's computed font names Noto Sans JP
  after the theme's).
- FIX: the spec only (criterion 6, the parts table, the Files table, task S7-1.5). If the lists must be built in
  `look`, that is a card now (as D3 and D8), not mid-build.

### I2. Nobody is given the one line that sends a pick through the keeper

- UNIT: "Building S7-1 in parallel", parts S7-1c and S7-1d; criterion 1 ("not asked on the start-up Pick your
  language screen").
- TAG: Important.
- REQUIREMENT: the spec's own rule: "no two threads write the same file", and every criterion's work owned by a part;
  criterion 1.
- REASON: the Language list sets the language straight on the settings; the keeper only runs if that line calls
  `host.changeLanguage` (or `make-host` sends `set('language')` through the keeper). `List.svelte` is S7-1d's (N3
  only); S7-1c, who builds the keeper, owns neither it nor a task to change it. How the start-up screen is told apart
  ("the keeper is told which screen it is on") is not said either.
- EVIDENCE: `screens/List.svelte` line 59 `onclick={() => host.set('language', code)}`, the one place a screen sets
  the language (spec, Reaches); S7-1d's row owns "`screens/List.svelte` and the Colours rows' styles (N3)"; S7-1c's
  tasks S7-1.4 name "`changeLanguage` in `make-host.ts`" and nothing in `List.svelte`.
- EXPECTED: one part owns the change, named in its row and task, and the spec says how the start-up screen skips the
  question (for example, `make-host`'s `changeLanguage` asks only when the flow is past start-up, so `List.svelte`
  changes one call and knows nothing else).
- FIX: the spec only ("Building S7-1 in parallel" table and task S7-1.4 or S7-1.6).

### I3. The owner's DRY + KISS rule is not carried

- UNIT: "Global constraints".
- TAG: Important.
- REQUIREMENT: owner, 2026-12-09 05:17 UTC (project memory): DRY and KISS are standing principles; tell every
  planner and builder. The spec is the builders' brief.
- REASON: neither word, nor a line meaning them, is in the spec; the owner-rules diff has no line for it either (that
  file's line is owed by its own thread, so only the spec is failed here).
- EVIDENCE: `grep -n -i -E "DRY|KISS" docs/superpowers/specs/2026-12-09-step-7-languages-design.md` finds nothing.
- EXPECTED: one bullet under "Global constraints" with where it bites in this step: one loader for packs and fonts
  (`fetch.ts`), one font-list builder (I1), the question reuses `Dialog`, the keeper's and the pointer's clocks are
  injected the same way, no second copy of the device-letters list (`top-bar.ts` line 31 and
  `ControlsBanner.svelte` line 274 each spell it today).
- FIX: the spec only.

### Nits (fixed when the spec is next touched; not blocking)

- N1. Vite inlines every asset in library mode ("If you specify `build.lib`, `build.assetsInlineLimit` will be
  ignored and assets will always be inlined", vite.dev build options), and the shell builds with `build.lib`
  (`packages/shell/vite.config.ts`). A font or pack reached by `new URL(..., import.meta.url)` or `?url` from shell
  `src` would land as base64 in `dist/index.js`, which every game loads: criterion 6's tools test would catch it, but
  the plan can name the way now. Suggested: reach them through the package's own name
  (`@automataframework/shell/fonts/...`), which the existing `external` rule `/^@automataframework\//` already keeps
  out of the shell's build, so the game's build emits each as its own file; add `fonts/` and `messages/` to the
  package's `exports`.
- N2. `latin-ext` (167,960 bytes) is five times `latin` (35,820) and no shipped language needs it (á, é, ñ, ç, ã, õ
  are in `latin`). Loading it at every start-up costs every player; registering it with its `unicode-range` and not
  loading it up front lets the browser fetch it only when such a letter shows.
- N3. `## Reaches` names `theme/default.ts` but not `lookOf`'s callers, which test the fonts: `begin()`,
  `default.test.ts`, `palettes.test.ts`, `player-colours.test.ts` (Graphify at 71ee36f).
- N4. `drawText2D` draws in `system-ui, sans-serif` (`packages/2d/src/features/text/text.ts` line 14): criterion 15
  lets the example draw its greeting there, which is the device's letters, not Noto Sans. Say so, or have the
  example use the HUD.
- N5. `start` is planned at 694 of 700 and S7-1a's stand-in lines in `start.ts` and `start/api.ts` are not split out
  of the 14: say how many of S7-1a's 9 lines land in `start`, so S7-1.1's count can catch an overrun before S7-1c.

## Edge cases (the four in `build`; each settled by a named test or run in the spec)

| Case | Where the spec settles it | Result |
|---|---|---|
| Leaving mid-request | criterion 3's reload journey; hidden page 2 s in; files still loading on leave | PASS |
| Slow or failed network | criterion 7's held route; aborted font and pack; offline three changes | PASS |
| The smallest phone | criteria 1, 8, 12, 13 on small phone upright and sideways; 640 by 360 with the 212 px box | PASS |
| WebKit | `languages.spec.ts` and `menus-help.spec.ts` on `tablet` in CI; pointer and blur in the owner's Mac Safari walk | PASS |

## Verdict

95ee89b FAIL: 3 important (I1 the font lists, I2 the keeper's call in `List.svelte`, I3 DRY + KISS). All three are
spec-only fixes.
