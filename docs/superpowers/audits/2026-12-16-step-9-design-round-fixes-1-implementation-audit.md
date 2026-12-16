01bf71d PASS

# Step 9 design round fixes (I1, I2): implementation audit 1 (Framework #229)

- Current task: review of #229 at `01bf71d` (lane 2, one reviewer, Fable 5.2, medium).
- Last commit examined: `01bf71dc18dbb91db7e549ab569fd69a51835a3c` (written 2026-12-16 03:07 UTC).
- Next step: the builder cherry-picks this file; nothing blocks the merge.
- Open decisions: none.

Read from `main`: `REVIEW.md`, the feature map (rows 357 to 365 name `loading-tip.spec.ts` and `live-content.spec.ts`;
every row still has its test). Read from the pull request: its body (five criteria, `## Reaches`) and the diff
`origin/main...01bf71d` (four commits: `bc31304`, `17a26c1`, `824c16e` the design round audit, `01bf71d` a clean merge
of `main`; all authored and committed by McThayDT, each with a `Checked:` line, no attribution lines). The body ends
"Requested by **McThayDT**" and carries the play link.

## Verdict

0 Important, 3 Nits, 1 Pre-existing.

## Criteria

1. I1, Japanese loading word. PASS. `loading-tip.spec.ts` "a Japanese player" passes on computer and small phone
   here; with `main`'s `start.ts` put back it fails as the body says (`Expected "読み込み中"`, `Received "Loading"`).
2. I2, under a third of the picture at 360x640, English and Spanish, three sentences. PASS. The two new
   `live-content.spec.ts` cases pass; with `main`'s `MistakeCard.svelte` put back they fail at 0.633 (en) and 0.733
   (es), the body's 63% and 73%. My own measure, real finger taps, Normal text: en 0 / 0 / 19%, es 0 / 9 / 29%,
   ja 0 / 9 / 29% (a word for a number / no comma / the id sentence). No pad, HUD chip or pause under the card.
3. The earlier checks hold. PASS. All 15 `live-content.spec.ts` cases pass on computer; my measure at 640x360,
   640x212 and 810x1080 in Spanish gives the same places the design round logged (between the pads; tablet 0%).
4. `placeCard` unit tests. PASS. `place.test.ts` runs in `pnpm test` (1216 pass, 0 fail).
5. Line budgets. PASS. CI job `budgets` green; `check-line-budgets.test.ts` and `architecture.test.ts` pass.

## Reaches

Graphify (index at `0324279`, the `main` this branch merged): `MistakeCard.svelte` has one importer,
`live-card/client.ts`; `begin()` has one caller, `startGame()`, same file. `placeCard`, `Area` and `Place` are new and
used only by `MistakeCard.svelte` and `place.test.ts` (read from the diff; the index does not hold them yet). No
caller is left out. The tests listed all ran, here or in CI (below).

## What ran (cloud container, Chromium, built from `01bf71d`)

- `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm test`: 1216 pass, 0 fail.
- `playwright test loading-tip.spec.ts live-content.spec.ts` on computer and small-phone: 25 passed.
- The three new cases against `main`'s two source files: 3 failed, with the numbers above; files restored after.
- The card driven on Vite's dev server (the design round's `design-dev.mts`, which adds Japanese) by a script of
  mine: 18 runs, each three sentences, looked at 0.5 s and 3.5 s apart, a real finger tap on the Jump pad and on the
  card's cross. In every run: the card did not move between the two looks, the tick went on (57 to 241 in 3 s), both
  taps landed, the cross closed the card, play stayed on, no page error, no word cut.
- Pictures, the script and the log: `/mnt/project-files/audits-step-9-fix-review/` (every picture is this pull
  request's card; `log.jsonl` also holds six lines measured with `main`'s card, the ones whose `style` is never `top`).
- Not run: dyslexia letters (the test game brings no such font); WebKit (none here; CI ran it, below).

## Edge cases

- Leaving mid-request: PASS. Left the page while the Japanese pack (`ja-*.js`, held 1.5 s) was on its way: no page
  error from the game.
- Slow network: PASS. Japanese pack held 2.5 s: the word reads "Loading", then "読み込み中"; the tip is the same one
  before and after ("いつでも一時停止できます。" both times). Korean, Chinese and Portuguese read "불러오는 중", "加载中",
  "Carregando".
- Failed network: PASS. Japanese pack refused: no page error; the game goes on to its next screen (the upright
  phone's "Turn your screen sideways"), as on `main`.
- The smallest phone: PASS at the matrix's 360x640 (criterion 2). Smaller and bigger are in N1.
- WebKit: CI job "browser 6 of 10" ran `loading-tip.spec.ts` on the tablet profile (WebKit), green.
  `live-content.spec.ts` is the computer's alone by `playwright.config.ts`.

## CI at `01bf71d` (run 49705686012, all ended)

plan, rules, private-names (twice), commit-authors (twice), lint, budgets, build, typecheck, test, browser 1 to 10 of
10, browser-all, gate: success. preview (run 49705686138): success. None red, none skipped.

## Findings

### N1 (Nit): at Bigger text the card still hides most of the picture on an upright phone

- UNIT: `packages/shell/src/features/card-place/place.ts`, `MistakeCard.svelte`.
- REQUIREMENT: the design round's I2 intent (the game stays in view); no criterion, which is measured at Normal.
- REASON: the band above the picture is too short for a card with bigger words, so the card runs down over the game.
- EVIDENCE: 360x640, my measure. Bigger text 2: en 60 / 73 / 86%, es 74 / 86 / 86% (`main`: 86% for all).
  Bigger text 1, es: 20 / 32 / 55%. Also Normal text on a 320x568 phone, es: 24 / 35 / 57%.
- EXPECTED: under a third, as at Normal.
- FIX: a queue row, for the design round's last look to weigh: on an upright box keep the card's words at Normal
  size, as the 212 px box already does. Only `MistakeCard.svelte` and `live-content.spec.ts`.

### N2 (Nit): `placeCard` says it covers no HUD chip, but the band above ignores chips that sit on the picture

- UNIT: `packages/shell/src/features/card-place/place.ts` (the `hud.filter` before `above`).
- REQUIREMENT: its own comment; the overlap rule holds only inside the device matrix, and this is outside it.
- REASON: chips whose bottom is under the picture's top are left out, so `above` can start at 8 px, on top of them.
- EVIDENCE: a 400x300 touch box: card at `top: 8px`, over Stars, Time and Pause. `main` is over them too there
  (card at y 31), so nothing gets worse; the new branch only moves it.
- EXPECTED: the card never takes the band when a shown chip would be under it.
- FIX: count every shown chip above the card's lifted place, and add that case to `place.test.ts`. Only those two.

### N3 (Nit): the fix pictures named `-ja-` are English, and the body says Japanese was not shot

- UNIT: `/mnt/project-files/step-9-slice-end/fix-shots/` and the pull request body.
- REASON: the test game lists only en and es, so `phone-ja-*.png` shows English words; the names mislead.
- EVIDENCE: `phone-ja-id-other-0.5s.png` reads "A file has a mistake", "Stars", "Time".
- EXPECTED: names that say what the picture shows. Real Japanese pictures are in my folder (`360x640-ja-*`).
- FIX: delete or rename the sixteen `-ja-` files; no repo file.

### P1 (Pre-existing): at Bigger text 2 the longest sentence puts the card over the HUD and Pause at 360x640

- UNIT: `MistakeCard.svelte` (the lifted place).
- REQUIREMENT: `REVIEW.md`, no two controls overlap at any size in the device matrix.
- REASON: lifted over the pads, a 317 to 344 px card reaches up into the HUD.
- EVIDENCE: 360x640, Bigger text 2, the id sentence: en over Time; es and ja over all three chips and Pause (card at
  y 49, 344 tall). The same places with `main`'s card, measured the same way.
- EXPECTED: no chip or pause under the card.
- FIX: the same queue row as N1 (Normal-size words on an upright box take the card back under 210 px).

## For the design round's last look

The fix is as its bounded fix asked. N1 and P1 are for it to weigh; Japanese on the card at 360x640 is in
`/mnt/project-files/audits-step-9-fix-review/` (`360x640-ja-t0-*`, `360x640-ja-t2-*`).
