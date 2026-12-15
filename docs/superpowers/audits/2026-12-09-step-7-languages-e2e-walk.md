# Step 7 Languages: end-to-end walk (7-w, SE-1)

- Task: 7-w, the slice-end walk of step 7 Languages (spec `specs/2026-12-09-step-7-languages-design.md`, criterion 17).
- Last commit: walked Framework main 03d8861 (its built game is 4cc906a's: the two commits since touch only five docs files), Examples main 4c44b10 (framework pin `0.0.1-preview.175.sha-ba090cb`), Site main fe0d614; each main preview deployed from that commit, its `preview` run green.
- Next step: FAIL 1 passes on the fix's preview (Framework #202 at d1a3238, recheck below); FAIL 2 waits on the Examples bump after #202 merges, then `walk.cjs ex touch sideways en` reruns.
- Open decisions: none.

Walker: a fresh thread (Opus 5.5, medium) that built nothing in step 7. Walked 2026-12-09 18:51 to 18:54 UTC (final run; the
same steps were run first from 18:29 to tune the script) on the live main previews: `automata-framework-preview` (the shell
test game), `automata-examples-preview/say-hello/` and `automata-site-preview/examples/say-hello/` (the game in its frame).
Every step was a real key, stand-in pad button or finger tap (Chromium's touch driver) on the page, read back from the page.
The test hook `window.__automata` was used only to read: the screen's name, the state (tick, square, stars) and
`languages()` (the count). Requests for packs and font files were counted from the browser's own request log, with the
patterns of `languages.spec.ts`'s `watchFiles`. Shots: `/mnt/project-files/step-7-slice-end/walk/` (named in each line).
Scripts: `/mnt/project-files/step-7-slice-end/walk-scripts/` (`walk.cjs <game> <way> <size> <language>`, `all.cjs`).
Words are read from the shipped message files, never typed by hand.

**Result: 339 steps, 337 PASS, 2 FAIL.** The touch-only, keyboard-only and pad-only walks of the Language screen and its question pass, except the question in a 212 px tall box: both FAILs are there.

## FAIL (Important)

1. UNIT: the shell's "Keep it?" question (`packages/shell`, the question card in a short box). TAG: Important.
   REQUIREMENT: criterion 8, "in the short box ... no word is cut ... both answers are in view". REASON: in the 212 px tall
   box, playing in Spanish, picking English asks "Keep English?" whose line takes two lines, and both answers, "Keep
   English" and "Volver a Español", are cut off at the card's bottom edge. EVIDENCE: `walk.cjs test keys box es`, step
   "Keep it? (1, 8)": "Keep English not whole; Volver a Español not whole", shot `test-box-keys-es-08-fail.png` (seen
   at 18:47 and again at 18:51 UTC). EXPECTED: title, count, line and both whole answers in view at 640x212, as for
   "¿Seguir en Español?" in the same box (PASS in `test keys box en`). FIX: the question's style in short boxes
   (`packages/shell` question card) only; add this case (English asked from Spanish, at a 640 by 212 page) to
   `languages.spec.ts`'s short-box test, whose framed 377x212 box does not show it.
2. UNIT: the same question with a Japanese title. TAG: Important. REQUIREMENT: criterion 8 (Japanese is one of the four
   languages measured in the short box). REASON: in the example's 212 px box (640x360 sideways phone), picking 日本語
   from English asks "日本語 のままにしますか？", whose title takes two lines, and both answers, "日本語 のままにする"
   and "Volver a Español", are cut off at the card's bottom edge. EVIDENCE: `walk.cjs ex touch sideways en`, step "日本語
   (8)", shots `ex-sideways-touch-en-09-keep-ja.png` and `ex-sideways-touch-en-11-fail.png` (seen at 18:48 and again at
   18:52 UTC). The Korean question in the same box passes (`ex-sideways-touch-en-12-keep-ko.png`). EXPECTED: both
   answers whole in view. FIX: as 1 (one style change covers both); the short-box test gains the Japanese question
   (it now asks only "¿Seguir en Español?" and "Keep English?").

## Recheck of the fix, Framework #202 at d1a3238 (2026-12-09 19:19 to 19:21 UTC)

The test game on #202's preview (`https://pr-202-automata-framework-preview.ruken-beta.workers.dev`, its `preview` run
green at d1a3238), every test-game run above again, the same script: **154 steps, 154 PASS, 0 FAIL.**

- FAIL 1: **PASS on #202.** At 640x212, playing in Spanish and picking English, "Keep English?" shows its count beside
  the title, and its line and both answers are whole in view: "Keep English? 24.3px / 7 22.09px / If you do not choose,
  the game 44.19px / Keep English 59.5px / Volver a Español 59.5px"; shot
  `walk-recheck-202/test-box-keys-es-07-keep-question-3s.png`. It stays open here until #202 merges and main's preview
  shows the same.
- FAIL 2: **waits on the Examples bump.** The example pins framework `preview.175.sha-ba090cb`, so #202 reaches it only
  after #202 merges and Examples moves to the new preview; then `walk.cjs ex touch sideways en` reruns.
- Every other Keep-question step of the test game (keep it, let it run out, Escape, B, the Back button, the browser's
  Back, a reload mid-count) passes again at computer, tablet, small phone, sideways phone and the short box, by keys, pad
  and touch. Shots: `/mnt/project-files/step-7-slice-end/walk-recheck-202/`.

## Notes (no FAIL)

- The test game lists only English and Spanish, so Japanese and Korean were walked on the example and the Site row,
  which list all six. The small phone walked the example starting in Japanese; the computer and sideways runs picked
  日本語 and 한국어 after start-up and reloaded in Korean.
- The example on Examples main runs framework `preview.175.sha-ba090cb` (#190), not #198's focus fix (4cc906a). Its
  keys and pad runs still read the focus on the new language's row after Keep.
- Leaving the window (11) was walked with a `blur` event on the window, as `menus-help.spec.ts` does: a headless browser
  has no other window to click. The pointer (10) was walked with real mouse moves; "hidden again" was waited for.
- In the Site's frame the browser's Back is the page's, by design (`start.ts`: the shell follows Back only when
  `window.top` is the game), so that way back was walked on the test game and the example, not in the frame.
- In touch runs nothing held the square, so play's two looks read the tick (and the picture); the keys and pad runs read
  the square move and, in one, a star caught (Stars 0 -> 1).
- The test game's round lasts about 7 s; where it ended on its own the walker pressed Try again before pausing. This is
  the game's timer, not a rerun of a check.
- Not walked here, and why: WebKit (only Chromium here; CI's `tablet` profile runs `languages.spec.ts`), a real phone and
  thumb, menus read out loud (2), fonts and packs held back or failing (7 and the edge cases), the 100 ms median (14;
  each line here shows the time from the press to the question, script overhead included), text sizes and the
  dyslexia-friendly letters on the six-language list (8), Portuguese and Chinese past their rows, and `automata check`
  on a game's words: left to CI's journeys and unit tests, assumed to pass, not tested by hand. The owner's walk (on
  the iPad and the Mac) covers a real device.
- Headless Chromium logs "No available adapters." (no graphics card): the walker's machine, not the slice.
- Graphify's index is at 69c248d, older than step 7, so the walk read the journeys and the shell's files directly.

### Test game, computer 1280x720, keyboard only, English (23 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by keys, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-computer-keys-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 38 -> 232; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 3 / "; square 133,170 -> 624,170; test-computer-keys-en-02-play-0.5s.png, test-computer-keys-en-03-play-3.5s.png |
| Pointer (10) | in play the arrow hides after a key, shows on a mouse move, hides again 3 s later | PASS | after a key: none; after a move: auto; hidden again 3056 ms after the move (waited for, not slept) |
| Pointer (10) | on the pause screen the arrow shows | PASS | cursor "auto" on pause, 3.3 s after the last mouse move; test-computer-keys-en-04-pause-cursor.png |
| Away (11) | leaving the window in play pauses it; the tick stands still 0.5 s and 3 s on; coming back does not resume | PASS | window blur in play -> pause; tick 221 at 0.5 s and 221 at 3 s; still paused after focus came back; test-computer-keys-en-05-away-paused.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Resume" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controls ›"; test-computer-keys-en-06-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colours ›", then "Accessibility ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 77px, Español 77px), 2 whole in view; Back whole; test-computer-keys-en-07-language-English.png |
| Language screen (8) | the last row (Español) and Back reached by keys | PASS | focus reached "Español" and "‹ Back" |
| Keep it? (1) | picking Español by keys changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 227 ms after the press; test-computer-keys-en-08-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-computer-keys-en-09-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Seguir en Español" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 45.97px / 7 41.8px / Si no eliges, el juego vuelve  28.59px / Seguir en Español 77px / Back to English 77px |
| Keep it? (1) | the main button keeps Español; the question closes; the focus is on its row | PASS | title "Idioma"; page lang es; focus es |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9935 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-computer-keys-en-10-ran-out.png |
| Keep it? (1) | picking English and answering with Escape: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and pressing the "Back to" button by keys: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Test game, computer 1280x720, gamepad only (stand-in pad, standard layout), English (20 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by pad, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-computer-pad-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 41 -> 236; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 3 / "; square 136,170 -> 624,170; test-computer-pad-en-02-play-0.5s.png, test-computer-pad-en-03-play-3.5s.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Resume" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controls ›"; test-computer-pad-en-04-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colours ›", then "Accessibility ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 77px, Español 77px), 2 whole in view; Back whole; test-computer-pad-en-05-language-English.png |
| Language screen (8) | the last row (Español) and Back reached by pad | PASS | focus reached "Español" and "‹ Back" |
| Keep it? (1) | picking Español by pad changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 555 ms after the press; test-computer-pad-en-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-computer-pad-en-07-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Seguir en Español" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 45.97px / 6 41.8px / Si no eliges, el juego vuelve  28.59px / Seguir en Español 77px / Back to English 77px |
| Keep it? (1) | the main button keeps Español; the question closes; the focus is on its row | PASS | title "Idioma"; page lang es; focus es |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9776 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-computer-pad-en-08-ran-out.png |
| Keep it? (1) | picking English and answering with B: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and pressing the "Back to" button by pad: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Test game, computer 1280x720, keyboard only, starts in Spanish (23 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks Español by keys, no "Keep it?" asked | PASS | title "Elige tu idioma"; Go on read "Seguir"; test-computer-keys-es-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Juego de prueba"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in Español fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Juego nuevo" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 40 -> 230; HUD "Estrellas 0 / Tiempo 6 / " -> "Estrellas 0 / Tiempo 3 / "; square 133,170 -> 624,170; test-computer-keys-es-02-play-0.5s.png, test-computer-keys-es-03-play-3.5s.png |
| Pointer (10) | in play the arrow hides after a key, shows on a mouse move, hides again 3 s later | PASS | after a key: none; after a move: auto; hidden again 3078 ms after the move (waited for, not slept) |
| Pointer (10) | on the pause screen the arrow shows | PASS | cursor "auto" on pause, 3.3 s after the last mouse move; test-computer-keys-es-04-pause-cursor.png |
| Away (11) | leaving the window in play pauses it; the tick stands still 0.5 s and 3 s on; coming back does not resume | PASS | window blur in play -> pause; tick 214 at 0.5 s and 214 at 3 s; still paused after focus came back; test-computer-keys-es-05-away-paused.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Seguir jugando" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controles ›"; test-computer-keys-es-06-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colores ›", then "Accesibilidad ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (Español) | PASS | 2 rows (English 77px, Español ✓ 77px), 2 whole in view; Back whole; test-computer-keys-es-07-language-Español.png |
| Language screen (8) | the last row (Español ✓) and Back reached by keys | PASS | focus reached "Español ✓" and "‹ Volver" |
| Keep it? (1) | picking English by keys changes the words at once and asks "Keep it?" in them | PASS | "Keep English?" / count 10 / "If you do not choose, the game goes back to Español." / "Keep English" / "Volver a Español" (lang en); shown 199 ms after the press; test-computer-keys-es-08-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-computer-keys-es-09-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Keep English" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | Keep English? 45.97px / 7 41.8px / If you do not choose, the game 57.19px / Keep English 77px / Volver a Español 77px |
| Keep it? (1) | the main button keeps English; the question closes; the focus is on its row | PASS | title "Language"; page lang en; focus en |
| Keep it? (1) | picking Español and doing nothing: at 10 s English comes back, every word of the Language screen in it | PASS | closed 9954 ms after it showed; title "Language", buttons "English ✓ / Español / ‹ Back"; test-computer-keys-es-10-ran-out.png |
| Keep it? (1) | picking Español and answering with Escape: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and pressing the "Back to" button by keys: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and the browser's Back: English comes back, still on the Language screen | PASS | title "Language", screen language |
| Keep it? (3) | a reload 3 s into the count starts in English, the language from before | PASS | menu "Test Game": New game / Settings   › / Bring in a save; question after the reload ""; kept language/languageBefore en/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Test game, small phone upright (Pixel 5), touch only, English (16 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by touch, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-phone-touch-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 35 -> 227; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 3 / "; square 40,170 -> 40,170; test-phone-touch-en-02-play-0.5s.png, test-phone-touch-en-03-play-3.5s.png |
| Away (11) | on a touch device a window blur in play changes nothing | PASS | still play, tick 243 -> 296 |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 59.5px, Español 59.5px), 2 whole in view; Back whole; test-phone-touch-en-04-language-English.png |
| Language screen (8) | the last row (Español) scrolls into reach and can be tapped | PASS | last row "Español" in view after scrolling |
| Keep it? (1) | picking Español by touch changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 434 ms after the press; test-phone-touch-en-05-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-phone-touch-en-06-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 35.52px / 7 32.3px / Si no eliges, el juego vuelve  22.09px / Seguir en Español 59.5px / Back to English 59.5px |
| Keep it? (1) | the main button keeps Español; the question closes; a finger takes no focus | PASS | title "Idioma"; page lang es; focus BODY |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 10008 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-phone-touch-en-07-ran-out.png |
| Keep it? (1) | picking English and answering with the "Back to" button: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen Pon la pantalla de lado |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Test game, tablet (iPad landscape), touch only, English (16 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by touch, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-tablet-touch-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 37 -> 244; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 2 / "; square 40,170 -> 40,170; test-tablet-touch-en-02-play-0.5s.png, test-tablet-touch-en-03-play-3.5s.png |
| Away (11) | on a touch device a window blur in play changes nothing | PASS | still play, tick 274 -> 330 |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 73.5px, Español 73.5px), 2 whole in view; Back whole; test-tablet-touch-en-04-language-English.png |
| Language screen (8) | the last row (Español) scrolls into reach and can be tapped | PASS | last row "Español" in view after scrolling |
| Keep it? (1) | picking Español by touch changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 582 ms after the press; test-tablet-touch-en-05-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-tablet-touch-en-06-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 43.89px / 6 39.91px / Si no eliges, el juego vuelve  27.3px / Seguir en Español 73.5px / Back to English 73.5px |
| Keep it? (1) | the main button keeps Español; the question closes; a finger takes no focus | PASS | title "Idioma"; page lang es; focus BODY |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9998 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-tablet-touch-en-07-ran-out.png |
| Keep it? (1) | picking English and answering with the "Back to" button: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Test game, sideways phone 640x360, touch only, starts in Spanish (16 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks Español by touch, no "Keep it?" asked | PASS | title "Elige tu idioma"; Go on read "Seguir"; test-sideways-touch-es-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Juego de prueba"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in Español fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Juego nuevo" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 37 -> 230; HUD "Estrellas 0 / Tiempo 6 / " -> "Estrellas 0 / Tiempo 3 / "; square 40,170 -> 40,170; test-sideways-touch-es-02-play-0.5s.png, test-sideways-touch-es-03-play-3.5s.png |
| Away (11) | on a touch device a window blur in play changes nothing | PASS | still play, tick 249 -> 298 |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (Español) | PASS | 2 rows (English 59.5px, Español ✓ 59.5px), 2 whole in view; Back whole; test-sideways-touch-es-04-language-Español.png |
| Language screen (8) | the last row (Español ✓) scrolls into reach and can be tapped | PASS | last row "Español ✓" in view after scrolling |
| Keep it? (1) | picking English by touch changes the words at once and asks "Keep it?" in them | PASS | "Keep English?" / count 10 / "If you do not choose, the game goes back to Español." / "Keep English" / "Volver a Español" (lang en); shown 472 ms after the press; test-sideways-touch-es-05-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-sideways-touch-es-06-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | Keep English? 35.52px / 6 32.3px / If you do not choose, the game 44.19px / Keep English 59.5px / Volver a Español 59.5px |
| Keep it? (1) | the main button keeps English; the question closes; a finger takes no focus | PASS | title "Language"; page lang en; focus BODY |
| Keep it? (1) | picking Español and doing nothing: at 10 s English comes back, every word of the Language screen in it | PASS | closed 9889 ms after it showed; title "Language", buttons "English ✓ / Español / ‹ Back"; test-sideways-touch-es-07-ran-out.png |
| Keep it? (1) | picking Español and answering with the "Back to" button: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and the browser's Back: English comes back, still on the Language screen | PASS | title "Language", screen language |
| Keep it? (3) | a reload 3 s into the count starts in English, the language from before | PASS | menu "Test Game": New game / Settings   › / Bring in a save; question after the reload ""; kept language/languageBefore en/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Test game, short box (640x212 page, the journeys' stand-in), keyboard only, English (20 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by keys, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-box-keys-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 34 -> 220; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 3 / "; square 133,170 -> 624,170; test-box-keys-en-02-play-0.5s.png, test-box-keys-en-03-play-3.5s.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Resume" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controls ›"; test-box-keys-en-04-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colours ›", then "Accessibility ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 44px, Español 44px), 2 whole in view; Back whole; test-box-keys-en-05-language-English.png |
| Language screen (8) | the last row (Español) and Back reached by keys | PASS | focus reached "Español" and "‹ Back" |
| Keep it? (1) | picking Español by keys changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 116 ms after the press; test-box-keys-en-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-box-keys-en-07-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Seguir en Español" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 35.52px / 7 32.3px / Si no eliges, el juego vuelve  22.09px / Seguir en Español 59.5px / Back to English 59.5px |
| Keep it? (1) | the main button keeps Español; the question closes; the focus is on its row | PASS | title "Idioma"; page lang es; focus es |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9958 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-box-keys-en-08-ran-out.png |
| Keep it? (1) | picking English and answering with Escape: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and pressing the "Back to" button by keys: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Test game, short box (640x212 page), keyboard only, starts in Spanish (19 PASS, 1 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks Español by keys, no "Keep it?" asked | PASS | title "Elige tu idioma"; Go on read "Seguir"; test-box-keys-es-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Juego de prueba"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in Español fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Juego nuevo" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 35 -> 220; HUD "Estrellas 0 / Tiempo 6 / " -> "Estrellas 0 / Tiempo 3 / "; square 136,170 -> 624,170; test-box-keys-es-02-play-0.5s.png, test-box-keys-es-03-play-3.5s.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Seguir jugando" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controles ›"; test-box-keys-es-04-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colores ›", then "Accesibilidad ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (Español) | PASS | 2 rows (English 44px, Español ✓ 44px), 2 whole in view; Back whole; test-box-keys-es-05-language-Español.png |
| Language screen (8) | the last row (Español ✓) and Back reached by keys | PASS | focus reached "Español ✓" and "‹ Volver" |
| Keep it? (1) | picking English by keys changes the words at once and asks "Keep it?" in them | PASS | "Keep English?" / count 10 / "If you do not choose, the game goes back to Español." / "Keep English" / "Volver a Español" (lang en); shown 50 ms after the press; test-box-keys-es-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-box-keys-es-07-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Keep English" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | FAIL | Keep English not whole; Volver a Español not whole (shot test-box-keys-es-08-fail.png) |
| Keep it? (1) | the main button keeps English; the question closes; the focus is on its row | PASS | title "Language"; page lang en; focus en |
| Keep it? (1) | picking Español and doing nothing: at 10 s English comes back, every word of the Language screen in it | PASS | closed 9976 ms after it showed; title "Language", buttons "English ✓ / Español / ‹ Back"; test-box-keys-es-09-ran-out.png |
| Keep it? (1) | picking Español and answering with Escape: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and pressing the "Back to" button by keys: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and the browser's Back: English comes back, still on the Language screen | PASS | title "Language", screen language |
| Keep it? (3) | a reload 3 s into the count starts in English, the language from before | PASS | menu "Test Game": New game / Settings   › / Bring in a save; question after the reload ""; kept language/languageBefore en/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Say hello example, computer 1280x720, keyboard only, English, then Japanese and Korean (31 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Floating hint (12) | before the first press the hint floats in a bar at the bottom middle of the box; the strip shows no hint | PASS | bar "Move ↑ ↓ Choose Enter", 44px tall, 10px above the box's bottom, centred, under "Click to try", read with it (aria-describedby); strip blank; ex-computer-keys-en-01-cover-floating-bar.png |
| Floating hint (12) | after the first press the bar is gone and the game's box is the size it was | PASS | bar gone; box 1074x604 before and after |
| Start | "Pick your language" picks English by keys, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; ex-computer-keys-en-02-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Say hello"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Play" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 38 -> 225; HUD "Stars 0 / Hello! Collect the stars. / " -> "Stars 1 / Hello! Collect the stars. / "; square 136,164 -> 608,164; ex-computer-keys-en-03-play-0.5s.png, ex-computer-keys-en-04-play-3.5s.png |
| HUD (15) | the HUD counts stars under the word for them and greets in the language on | PASS | HUD "Stars 1 Hello! Collect the stars." |
| Pointer (10) | in play the arrow hides after a key, shows on a mouse move, hides again 3 s later | PASS | after a key: none; after a move: auto; hidden again 3066 ms after the move (waited for, not slept) |
| Pointer (10) | on the pause screen the arrow shows | PASS | cursor "auto" on pause, 3.3 s after the last mouse move; ex-computer-keys-en-05-pause-cursor.png |
| Away (11) | leaving the window in play pauses it; the tick stands still 0.5 s and 3 s on; coming back does not resume | PASS | window blur in play -> pause; tick 427 at 0.5 s and 427 at 3 s; still paused after focus came back; ex-computer-keys-en-06-away-paused.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Resume" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 6 rows (English ✓ 77px, Español 77px, Português 77px, 日本語 77px, 中文 77px, 한국어 77px), 4 whole in view; Back whole; ex-computer-keys-en-07-language-English.png |
| Language screen (8) | the last row (한국어) and Back reached by keys | PASS | focus reached "한국어" and "‹ Back" |
| Keep it? (1) | picking Español by keys changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 211 ms after the press; ex-computer-keys-en-08-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); ex-computer-keys-en-09-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Seguir en Español" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 45.97px / 7 41.8px / Si no eliges, el juego vuelve  28.59px / Seguir en Español 77px / Back to English 77px |
| Keep it? (1) | the main button keeps Español; the question closes; the focus is on its row | PASS | title "Idioma"; page lang es; focus es |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9989 ms after it showed; title "Idioma", buttons "English / Español ✓ / Português / 日本語 / 中文 / 한국어 / ‹ Volver"; ex-computer-keys-en-10-ran-out.png |
| Keep it? (1) | picking English and answering with Escape: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and pressing the "Back to" button by keys: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Di hola": Jugar / Idioma Español  ›; question after the reload ""; kept language/languageBefore es/; first words seen Haz clic para probar |
| 日本語 (5, 6, 15) | picking 日本語 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 日本語 | PASS | question "日本語 のままにしますか？" in "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto..., loaded Noto Sans JP; fetched {"noto-sans-ja-400":1,"noto-sans-ja-700":1,"pack ja":1}; HUD "スター 0 こんにちは！スターを集めよう。"; pause "あいさつしよう 一時停止中 ゲームに戻る 言語 日本語 › メインメニュー"; ex-computer-keys-en-11-keep-ja.png, ex-computer-keys-en-12-pause-ja.png |
| 日本語 (8) | the 日本語 question: title, count, line and both answers whole in view | PASS | 日本語 のままにしますか？ 91.94px / 8 41.8px / 選ばないと、Español に戻ります。 28.59px / 日本語 のままにする 77px / Volver a Español 77px; ex-computer-keys-en-11-keep-ja.png |
| 日本語 (5, 6) | from pause, 日本語 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| 한국어 (5, 6, 15) | picking 한국어 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 한국어 | PASS | question "한국어(으)로 계속할까요?" in "Noto Sans", "Noto Sans KR", "Noto Sans JP", "Noto..., loaded Noto Sans JP, Noto Sans KR; fetched {"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; HUD "별 0 안녕하세요! 별을 모아 보세요."; pause "인사하기 일시 정지됨 게임으로 돌아가기 언어 한국어 › 메인 메뉴"; ex-computer-keys-en-13-keep-ko.png, ex-computer-keys-en-14-pause-ko.png |
| 한국어 (8) | the 한국어 question: title, count, line and both answers whole in view | PASS | 한국어(으)로 계속할까요? 45.97px / 8 41.8px / 고르지 않으면 日本語(으)로 돌아가요. 28.59px / 한국어(으)로 계속 77px / 日本語 に戻す 77px; ex-computer-keys-en-13-keep-ko.png |
| 한국어 (5, 6) | from pause, 한국어 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| Reload (5, 6) | a reload starts in 한국어, the language kept, fetching its files once at start-up, no English word first | PASS | menu "인사하기"; words seen first: 클릭해서 해 보기/이동 ↑ ↓ 선택 Enter/ ; cover 클릭해서 해 보기 / bar 이동 ↑ ↓ 선택 Enter ; menu 인사하기; fetched {"noto-sans-latin":1,"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; ex-computer-keys-en-15-reload-ko.png |
| Warnings | no page error on the whole walk | PASS | 7 console warnings/errors; not about the machine: No available adapters. ; No available adapters. ; No available adapters. |

### Say hello example, computer 1280x720, gamepad only, starts in Spanish, then Japanese and Korean (28 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Floating hint (12) | before the first press the hint floats in a bar at the bottom middle of the box; the strip shows no hint | PASS | bar "Mover ↑ ↓ Elegir Enter", 44px tall, 10px above the box's bottom, centred, under "Haz clic para probar", read with it (aria-describedby); strip blank; ex-computer-pad-es-01-cover-floating-bar.png |
| Floating hint (12) | after the first press the bar is gone and the game's box is the size it was | PASS | bar gone; box 1074x604 before and after |
| Start | "Pick your language" picks Español by pad, no "Keep it?" asked | PASS | title "Elige tu idioma"; Go on read "Seguir"; ex-computer-pad-es-02-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Di hola"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in Español fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Jugar" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 43 -> 239; HUD "Estrellas 0 / ¡Hola! Recoge las estrellas. / " -> "Estrellas 0 / ¡Hola! Recoge las estrellas. / "; square 136,164 -> 608,164; ex-computer-pad-es-03-play-0.5s.png, ex-computer-pad-es-04-play-3.5s.png |
| HUD (15) | the HUD counts stars under the word for them and greets in the language on | PASS | HUD "Estrellas 0 ¡Hola! Recoge las estrellas." |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Seguir jugando" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (Español) | PASS | 6 rows (English 77px, Español ✓ 77px, Português 77px, 日本語 77px, 中文 77px, 한국어 77px), 4 whole in view; Back whole; ex-computer-pad-es-05-language-Español.png |
| Language screen (8) | the last row (한국어) and Back reached by pad | PASS | focus reached "한국어" and "‹ Volver" |
| Keep it? (1) | picking English by pad changes the words at once and asks "Keep it?" in them | PASS | "Keep English?" / count 10 / "If you do not choose, the game goes back to Español." / "Keep English" / "Volver a Español" (lang en); shown 346 ms after the press; ex-computer-pad-es-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); ex-computer-pad-es-07-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Keep English" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | Keep English? 45.97px / 7 41.8px / If you do not choose, the game 57.19px / Keep English 77px / Volver a Español 77px |
| Keep it? (1) | the main button keeps English; the question closes; the focus is on its row | PASS | title "Language"; page lang en; focus en |
| Keep it? (1) | picking Español and doing nothing: at 10 s English comes back, every word of the Language screen in it | PASS | closed 9772 ms after it showed; title "Language", buttons "English ✓ / Español / Português / 日本語 / 中文 / 한국어 / ‹ Back"; ex-computer-pad-es-08-ran-out.png |
| Keep it? (1) | picking Español and answering with B: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and pressing the "Back to" button by pad: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and the browser's Back: English comes back, still on the Language screen | PASS | title "Language", screen language |
| Keep it? (3) | a reload 3 s into the count starts in English, the language from before | PASS | menu "Say hello": Play / Language English  ›; question after the reload ""; kept language/languageBefore en/; first words seen Click to try |
| 日本語 (5, 6, 15) | picking 日本語 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 日本語 | PASS | question "日本語 のままにしますか？" in "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto..., loaded Noto Sans JP; fetched {"noto-sans-ja-400":1,"noto-sans-ja-700":1,"pack ja":1}; HUD "スター 1 こんにちは！スターを集めよう。"; pause "あいさつしよう 一時停止中 ゲームに戻る 言語 日本語 › メインメニュー"; ex-computer-pad-es-09-keep-ja.png, ex-computer-pad-es-10-pause-ja.png |
| 日本語 (8) | the 日本語 question: title, count, line and both answers whole in view | PASS | 日本語 のままにしますか？ 91.94px / 8 41.8px / 選ばないと、English に戻ります。 28.59px / 日本語 のままにする 77px / Back to English 77px; ex-computer-pad-es-09-keep-ja.png |
| 日本語 (5, 6) | from pause, 日本語 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":1}} |
| 한국어 (5, 6, 15) | picking 한국어 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 한국어 | PASS | question "한국어(으)로 계속할까요?" in "Noto Sans", "Noto Sans KR", "Noto Sans JP", "Noto..., loaded Noto Sans JP, Noto Sans KR; fetched {"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; HUD "별 0 안녕하세요! 별을 모아 보세요."; pause "인사하기 일시 정지됨 게임으로 돌아가기 언어 한국어 › 메인 메뉴"; ex-computer-pad-es-11-keep-ko.png, ex-computer-pad-es-12-pause-ko.png |
| 한국어 (8) | the 한국어 question: title, count, line and both answers whole in view | PASS | 한국어(으)로 계속할까요? 45.97px / 9 41.8px / 고르지 않으면 日本語(으)로 돌아가요. 28.59px / 한국어(으)로 계속 77px / 日本語 に戻す 77px; ex-computer-pad-es-11-keep-ko.png |
| 한국어 (5, 6) | from pause, 한국어 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| Reload (5, 6) | a reload starts in 한국어, the language kept, fetching its files once at start-up, no English word first | PASS | menu "인사하기"; words seen first: 클릭해서 해 보기/이동 ↑ ↓ 선택 Enter/ ; cover 클릭해서 해 보기 / bar 이동 ↑ ↓ 선택 Enter ; menu 인사하기; fetched {"noto-sans-latin":1,"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; ex-computer-pad-es-13-reload-ko.png |
| Warnings | no page error on the whole walk | PASS | 7 console warnings/errors; not about the machine: No available adapters. ; No available adapters. ; No available adapters. |

### Say hello example, small phone upright (Pixel 5), touch only, starts in Japanese, then Korean (22 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Floating hint (12) | before the first press the hint floats in a bar at the bottom middle of the box; the strip shows no hint | PASS | bar "ボタンをタップ", 44px tall, 10px above the box's bottom, centred, under "タップして遊ぶ", read with it (aria-describedby); strip blank; ex-phone-touch-ja-01-cover-floating-bar.png |
| Floating hint (12) | after the first press the bar is gone and the game's box is the size it was | PASS | bar gone; box 393x221 before and after |
| Start | "Pick your language" picks 日本語 by touch, no "Keep it?" asked | PASS | title "言語を選んでください"; Go on read "次へ"; ex-phone-touch-ja-02-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "あいさつしよう"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans, Noto Sans JP |
| Fetch (5, 6, 14) | start-up in 日本語 fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin, noto-sans-ja-400, noto-sans-ja-700, pack ja |
| Play | "プレイ" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 35 -> 229; HUD "スター 0 / こんにちは！スターを集めよう。 / " -> "スター 0 / こんにちは！スターを集めよう。 / "; square 40,164 -> 40,164; ex-phone-touch-ja-03-play-0.5s.png, ex-phone-touch-ja-04-play-3.5s.png |
| HUD (15) | the HUD counts stars under the word for them and greets in the language on | PASS | HUD "スター 0 こんにちは！スターを集めよう。" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (日本語) | PASS | 6 rows (English 59.5px, Español 59.5px, Português 59.5px, 日本語 ✓ 59.5px, 中文 59.5px, 한국어 59.5px), 6 whole in view; Back whole; ex-phone-touch-ja-05-language-日本語.png |
| Language screen (8) | the last row (한국어) scrolls into reach and can be tapped | PASS | last row "한국어" in view after scrolling |
| Keep it? (1) | picking Español by touch changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a 日本語." / "Seguir en Español" / "日本語 に戻す" (lang es); shown 406 ms after the press; ex-phone-touch-ja-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); ex-phone-touch-ja-07-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 35.52px / 7 32.3px / Si no eliges, el juego vuelve  22.09px / Seguir en Español 59.5px / 日本語 に戻す 59.5px |
| Keep it? (1) | the main button keeps Español; the question closes; a finger takes no focus | PASS | title "Idioma"; page lang es; focus BODY |
| Keep it? (1) | picking 日本語 and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 10033 ms after it showed; title "Idioma", buttons "English / Español ✓ / Português / 日本語 / 中文 / 한국어 / ‹ Volver"; ex-phone-touch-ja-08-ran-out.png |
| Keep it? (1) | picking 日本語 and answering with the "Back to" button: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking 日本語 and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Di hola": Jugar / Idioma Español  ›; question after the reload ""; kept language/languageBefore es/; first words seen Toca para probar / Pon la pantalla de lado |
| 한국어 (5, 6, 15) | picking 한국어 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 한국어 | PASS | question "한국어(으)로 계속할까요?" in "Noto Sans", "Noto Sans KR", "Noto Sans JP", "Noto..., loaded Noto Sans KR; fetched {"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; HUD "별 0 안녕하세요! 별을 모아 보세요."; pause "인사하기 일시 정지됨 게임으로 돌아가기 언어 한국어 › 메인 메뉴"; ex-phone-touch-ja-09-keep-ko.png, ex-phone-touch-ja-10-pause-ko.png |
| 한국어 (8) | the 한국어 question: title, count, line and both answers whole in view | PASS | 한국어(으)로 계속할까요? 35.52px / 9 32.3px / 고르지 않으면 Español(으)로 돌아가요. 22.09px / 한국어(으)로 계속 59.5px / Volver a Español 59.5px; ex-phone-touch-ja-09-keep-ko.png |
| 한국어 (5, 6) | from pause, 한국어 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| Reload (5, 6) | a reload starts in 한국어, the language kept, fetching its files once at start-up, no English word first | PASS | menu "인사하기"; words seen first: cover 탭해서 해 보기 / bar 버튼을 탭하세요 ; question 화면을 가로로 돌려 주세요 ; menu 인사하기; fetched {"noto-sans-latin":1,"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; ex-phone-touch-ja-11-reload-ko.png |
| Warnings | no page error on the whole walk | PASS | 7 console warnings/errors; not about the machine: No available adapters. ; No available adapters. ; No available adapters. |

### Say hello example, sideways phone 640x360 (the game's box 212 px tall), touch only, English, then Japanese and Korean (24 PASS, 1 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Floating hint (12) | before the first press the hint floats in a bar at the bottom middle of the box; the strip shows no hint | PASS | bar "Tap a button", 44px tall, 10px above the box's bottom, centred, under "Tap to try", read with it (aria-describedby); strip blank; ex-sideways-touch-en-01-cover-floating-bar.png |
| Floating hint (12) | after the first press the bar is gone and the game's box is the size it was | PASS | bar gone; box 377x212 before and after |
| Start | "Pick your language" picks English by touch, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; ex-sideways-touch-en-02-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Say hello"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Play" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 38 -> 230; HUD "Stars 0 / Hello! Collect the stars. / " -> "Stars 0 / Hello! Collect the stars. / "; square 40,164 -> 40,164; ex-sideways-touch-en-03-play-0.5s.png, ex-sideways-touch-en-04-play-3.5s.png |
| HUD (15) | the HUD counts stars under the word for them and greets in the language on | PASS | HUD "Stars 0 Hello! Collect the stars." |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 6 rows (English ✓ 44px, Español 44px, Português 44px, 日本語 44px, 中文 44px, 한국어 44px), 2 whole in view; Back whole; ex-sideways-touch-en-05-language-English.png |
| Language screen (8) | the last row (한국어) scrolls into reach and can be tapped | PASS | last row "한국어" in view after scrolling |
| Keep it? (1) | picking Español by touch changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 349 ms after the press; ex-sideways-touch-en-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); ex-sideways-touch-en-07-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 35.52px / 7 32.3px / Si no eliges, el juego vuelve  22.09px / Seguir en Español 59.5px / Back to English 59.5px |
| Keep it? (1) | the main button keeps Español; the question closes; a finger takes no focus | PASS | title "Idioma"; page lang es; focus BODY |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9992 ms after it showed; title "Idioma", buttons "English / Español ✓ / Português / 日本語 / 中文 / 한국어 / ‹ Volver"; ex-sideways-touch-en-08-ran-out.png |
| Keep it? (1) | picking English and answering with the "Back to" button: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Di hola": Jugar / Idioma Español  ›; question after the reload ""; kept language/languageBefore es/; first words seen Toca para probar |
| 日本語 (5, 6, 15) | picking 日本語 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 日本語 | PASS | question "日本語 のままにしますか？" in "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto..., loaded Noto Sans JP; fetched {"noto-sans-ja-400":1,"noto-sans-ja-700":1,"pack ja":1}; HUD "スター 0 こんにちは！スターを集めよう。"; pause "一時停止中 ゲームに戻る 言語 日本語 › メインメニュー"; ex-sideways-touch-en-09-keep-ja.png, ex-sideways-touch-en-10-pause-ja.png |
| 日本語 (8) | the 日本語 question: title, count, line and both answers whole in view | FAIL | "日本語 のままにする" not whole in view; "Volver a Español" not whole in view (ex-sideways-touch-en-09-keep-ja.png) (shot ex-sideways-touch-en-11-fail.png) |
| 日本語 (5, 6) | from pause, 日本語 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| 한국어 (5, 6, 15) | picking 한국어 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 한국어 | PASS | question "한국어(으)로 계속할까요?" in "Noto Sans", "Noto Sans KR", "Noto Sans JP", "Noto..., loaded Noto Sans JP, Noto Sans KR; fetched {"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; HUD "별 0 안녕하세요! 별을 모아 보세요."; pause "일시 정지됨 게임으로 돌아가기 언어 한국어 › 메인 메뉴"; ex-sideways-touch-en-12-keep-ko.png, ex-sideways-touch-en-13-pause-ko.png |
| 한국어 (8) | the 한국어 question: title, count, line and both answers whole in view | PASS | 한국어(으)로 계속할까요? 35.52px / 9 32.3px / 고르지 않으면 日本語(으)로 돌아가요. 22.09px / 한국어(으)로 계속 59.5px / 日本語 に戻す 59.5px; ex-sideways-touch-en-12-keep-ko.png |
| 한국어 (5, 6) | from pause, 한국어 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| Reload (5, 6) | a reload starts in 한국어, the language kept, fetching its files once at start-up, no English word first | PASS | menu "인사하기"; words seen first: 탭해서 해 보기/버튼을 탭하세요/ ; cover 탭해서 해 보기 / bar 버튼을 탭하세요 ; menu 인사하기; fetched {"noto-sans-latin":1,"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; ex-sideways-touch-en-14-reload-ko.png |
| Warnings | no page error on the whole walk | PASS | 7 console warnings/errors; not about the machine: No available adapters. ; No available adapters. ; No available adapters. |

### Say hello example, tablet (iPad landscape), touch only, English, then Japanese and Korean (25 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Floating hint (12) | before the first press the hint floats in a bar at the bottom middle of the box; the strip shows no hint | PASS | bar "Tap a button", 44px tall, 10px above the box's bottom, centred, under "Tap to try", read with it (aria-describedby); strip blank; ex-tablet-touch-en-01-cover-floating-bar.png |
| Floating hint (12) | after the first press the bar is gone and the game's box is the size it was | PASS | bar gone; box 1080x608 before and after |
| Start | "Pick your language" picks English by touch, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; ex-tablet-touch-en-02-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Say hello"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Play" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 39 -> 241; HUD "Stars 0 / Hello! Collect the stars. / " -> "Stars 0 / Hello! Collect the stars. / "; square 40,164 -> 40,164; ex-tablet-touch-en-03-play-0.5s.png, ex-tablet-touch-en-04-play-3.5s.png |
| HUD (15) | the HUD counts stars under the word for them and greets in the language on | PASS | HUD "Stars 0 Hello! Collect the stars." |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 6 rows (English ✓ 73.5px, Español 73.5px, Português 73.5px, 日本語 73.5px, 中文 73.5px, 한국어 73.5px), 6 whole in view; Back whole; ex-tablet-touch-en-05-language-English.png |
| Language screen (8) | the last row (한국어) scrolls into reach and can be tapped | PASS | last row "한국어" in view after scrolling |
| Keep it? (1) | picking Español by touch changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 592 ms after the press; ex-tablet-touch-en-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); ex-tablet-touch-en-07-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 43.89px / 6 39.91px / Si no eliges, el juego vuelve  27.3px / Seguir en Español 73.5px / Back to English 73.5px |
| Keep it? (1) | the main button keeps Español; the question closes; a finger takes no focus | PASS | title "Idioma"; page lang es; focus BODY |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9965 ms after it showed; title "Idioma", buttons "English / Español ✓ / Português / 日本語 / 中文 / 한국어 / ‹ Volver"; ex-tablet-touch-en-08-ran-out.png |
| Keep it? (1) | picking English and answering with the "Back to" button: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Di hola": Jugar / Idioma Español  ›; question after the reload ""; kept language/languageBefore es/; first words seen Toca para probar |
| 日本語 (5, 6, 15) | picking 日本語 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 日本語 | PASS | question "日本語 のままにしますか？" in "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto..., loaded Noto Sans JP; fetched {"noto-sans-ja-400":1,"noto-sans-ja-700":1,"pack ja":1}; HUD "スター 0 こんにちは！スターを集めよう。"; pause "あいさつしよう 一時停止中 ゲームに戻る 言語 日本語 › メインメニュー"; ex-tablet-touch-en-09-keep-ja.png, ex-tablet-touch-en-10-pause-ja.png |
| 日本語 (8) | the 日本語 question: title, count, line and both answers whole in view | PASS | 日本語 のままにしますか？ 87.78px / 9 39.91px / 選ばないと、Español に戻ります。 27.3px / 日本語 のままにする 73.5px / Volver a Español 73.5px; ex-tablet-touch-en-09-keep-ja.png |
| 日本語 (5, 6) | from pause, 日本語 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| 한국어 (5, 6, 15) | picking 한국어 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 한국어 | PASS | question "한국어(으)로 계속할까요?" in "Noto Sans", "Noto Sans KR", "Noto Sans JP", "Noto..., loaded Noto Sans JP, Noto Sans KR; fetched {"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; HUD "별 0 안녕하세요! 별을 모아 보세요."; pause "인사하기 일시 정지됨 게임으로 돌아가기 언어 한국어 › 메인 메뉴"; ex-tablet-touch-en-11-keep-ko.png, ex-tablet-touch-en-12-pause-ko.png |
| 한국어 (8) | the 한국어 question: title, count, line and both answers whole in view | PASS | 한국어(으)로 계속할까요? 43.89px / 8 39.91px / 고르지 않으면 日本語(으)로 돌아가요. 27.3px / 한국어(으)로 계속 73.5px / 日本語 に戻す 73.5px; ex-tablet-touch-en-11-keep-ko.png |
| 한국어 (5, 6) | from pause, 한국어 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| Reload (5, 6) | a reload starts in 한국어, the language kept, fetching its files once at start-up, no English word first | PASS | menu "인사하기"; words seen first: 탭해서 해 보기/버튼을 탭하세요/ ; cover 탭해서 해 보기 / bar 버튼을 탭하세요 ; menu 인사하기; fetched {"noto-sans-latin":1,"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; ex-tablet-touch-en-13-reload-ko.png |
| Warnings | no page error on the whole walk | PASS | 7 console warnings/errors; not about the machine: No available adapters. ; No available adapters. ; No available adapters. |

### Site examples/say-hello, computer 1280x720, keyboard only, English, then Japanese and Korean (30 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Floating hint (12) | before the first press the hint floats in a bar at the bottom middle of the box; the strip shows no hint | PASS | bar "Move ↑ ↓ Choose Enter", 44px tall, 10px above the box's bottom, centred, under "Click to try", read with it (aria-describedby); strip blank; site-computer-keys-en-01-cover-floating-bar.png |
| Floating hint (12) | after the first press the bar is gone and the game's box is the size it was | PASS | bar gone; box 661x372 before and after |
| Start | "Pick your language" picks English by keys, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; site-computer-keys-en-02-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Say hello"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Play" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 38 -> 229; HUD "Stars 0 / Hello! Collect the stars. / " -> "Stars 1 / Hello! Collect the stars. / "; square 133,164 -> 608,164; site-computer-keys-en-03-play-0.5s.png, site-computer-keys-en-04-play-3.5s.png |
| HUD (15) | the HUD counts stars under the word for them and greets in the language on | PASS | HUD "Stars 1 Hello! Collect the stars." |
| Pointer (10) | in play the arrow hides after a key, shows on a mouse move, hides again 3 s later | PASS | after a key: none; after a move: auto; hidden again 2996 ms after the move (waited for, not slept) |
| Pointer (10) | on the pause screen the arrow shows | PASS | cursor "auto" on pause, 3.3 s after the last mouse move; site-computer-keys-en-05-pause-cursor.png |
| Away (11) | leaving the window in play pauses it; the tick stands still 0.5 s and 3 s on; coming back does not resume | PASS | window blur in play -> pause; tick 425 at 0.5 s and 425 at 3 s; still paused after focus came back; site-computer-keys-en-06-away-paused.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Resume" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 6 rows (English ✓ 59.5px, Español 59.5px, Português 59.5px, 日本語 59.5px, 中文 59.5px, 한국어 59.5px), 3 whole in view; Back whole; site-computer-keys-en-07-language-English.png |
| Language screen (8) | the last row (한국어) and Back reached by keys | PASS | focus reached "한국어" and "‹ Back" |
| Keep it? (1) | picking Español by keys changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 222 ms after the press; site-computer-keys-en-08-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); site-computer-keys-en-09-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Seguir en Español" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 35.52px / 7 32.3px / Si no eliges, el juego vuelve  22.09px / Seguir en Español 59.5px / Back to English 59.5px |
| Keep it? (1) | the main button keeps Español; the question closes; the focus is on its row | PASS | title "Idioma"; page lang es; focus es |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9992 ms after it showed; title "Idioma", buttons "English / Español ✓ / Português / 日本語 / 中文 / 한국어 / ‹ Volver"; site-computer-keys-en-10-ran-out.png |
| Keep it? (1) | picking English and answering with Escape: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and pressing the "Back to" button by keys: Español comes back | PASS | title "Idioma" |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Di hola": Jugar / Idioma Español  ›; question after the reload ""; kept language/languageBefore es/; first words seen Haz clic para probar |
| 日本語 (5, 6, 15) | picking 日本語 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 日本語 | PASS | question "日本語 のままにしますか？" in "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto..., loaded Noto Sans JP; fetched {"noto-sans-ja-400":1,"noto-sans-ja-700":1,"pack ja":1}; HUD "スター 0 こんにちは！スターを集めよう。"; pause "あいさつしよう 一時停止中 ゲームに戻る 言語 日本語 › メインメニュー"; site-computer-keys-en-11-keep-ja.png, site-computer-keys-en-12-pause-ja.png |
| 日本語 (8) | the 日本語 question: title, count, line and both answers whole in view | PASS | 日本語 のままにしますか？ 71.03px / 8 32.3px / 選ばないと、Español に戻ります。 22.09px / 日本語 のままにする 59.5px / Volver a Español 59.5px; site-computer-keys-en-11-keep-ja.png |
| 日本語 (5, 6) | from pause, 日本語 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| 한국어 (5, 6, 15) | picking 한국어 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 한국어 | PASS | question "한국어(으)로 계속할까요?" in "Noto Sans", "Noto Sans KR", "Noto Sans JP", "Noto..., loaded Noto Sans JP, Noto Sans KR; fetched {"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; HUD "별 0 안녕하세요! 별을 모아 보세요."; pause "인사하기 일시 정지됨 게임으로 돌아가기 언어 한국어 › 메인 메뉴"; site-computer-keys-en-13-keep-ko.png, site-computer-keys-en-14-pause-ko.png |
| 한국어 (8) | the 한국어 question: title, count, line and both answers whole in view | PASS | 한국어(으)로 계속할까요? 35.52px / 9 32.3px / 고르지 않으면 日本語(으)로 돌아가요. 22.09px / 한국어(으)로 계속 59.5px / 日本語 に戻す 59.5px; site-computer-keys-en-13-keep-ko.png |
| 한국어 (5, 6) | from pause, 한국어 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| Reload (5, 6) | a reload starts in 한국어, the language kept, fetching its files once at start-up, no English word first | PASS | menu "인사하기"; words seen first: 클릭해서 해 보기/이동 ↑ ↓ 선택 Enter/ ; cover 클릭해서 해 보기 / bar 이동 ↑ ↓ 선택 Enter ; menu 인사하기; fetched {"noto-sans-latin":1,"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; site-computer-keys-en-15-reload-ko.png |
| Warnings | no page error on the whole walk | PASS | 7 console warnings/errors; not about the machine: No available adapters. ; No available adapters. ; No available adapters. |

### Site examples/say-hello, sideways phone 640x360 (frame box 332 px; the page scrolls), touch only, English, then Japanese and Korean (24 PASS, 0 FAIL)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Floating hint (12) | before the first press the hint floats in a bar at the bottom middle of the box; the strip shows no hint | PASS | bar "Tap a button", 44px tall, 10px above the box's bottom, centred, under "Tap to try", read with it (aria-describedby); strip blank; site-sideways-touch-en-01-cover-floating-bar.png |
| Floating hint (12) | after the first press the bar is gone and the game's box is the size it was | PASS | bar gone; box 590x332 before and after |
| Start | "Pick your language" picks English by touch, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; site-sideways-touch-en-02-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Say hello"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Play" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 35 -> 226; HUD "Stars 0 / Hello! Collect the stars. / " -> "Stars 0 / Hello! Collect the stars. / "; square 40,164 -> 40,164; site-sideways-touch-en-03-play-0.5s.png, site-sideways-touch-en-04-play-3.5s.png |
| HUD (15) | the HUD counts stars under the word for them and greets in the language on | PASS | HUD "Stars 0 Hello! Collect the stars." |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 6 rows (English ✓ 59.5px, Español 59.5px, Português 59.5px, 日本語 59.5px, 中文 59.5px, 한국어 59.5px), 2 whole in view; Back whole; site-sideways-touch-en-05-language-English.png |
| Language screen (8) | the last row (한국어) scrolls into reach and can be tapped | PASS | last row "한국어" in view after scrolling |
| Keep it? (1) | picking Español by touch changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 670 ms after the press; site-sideways-touch-en-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); site-sideways-touch-en-07-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 35.52px / 7 32.3px / Si no eliges, el juego vuelve  22.09px / Seguir en Español 59.5px / Back to English 59.5px |
| Keep it? (1) | the main button keeps Español; the question closes; a finger takes no focus | PASS | title "Idioma"; page lang es; focus BODY |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9943 ms after it showed; title "Idioma", buttons "English / Español ✓ / Português / 日本語 / 中文 / 한국어 / ‹ Volver"; site-sideways-touch-en-08-ran-out.png |
| Keep it? (1) | picking English and answering with the "Back to" button: Español comes back | PASS | title "Idioma" |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Di hola": Jugar / Idioma Español  ›; question after the reload ""; kept language/languageBefore es/; first words seen Toca para probar |
| 日本語 (5, 6, 15) | picking 日本語 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 日本語 | PASS | question "日本語 のままにしますか？" in "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto..., loaded Noto Sans JP; fetched {"noto-sans-ja-400":1,"noto-sans-ja-700":1,"pack ja":1}; HUD "スター 0 こんにちは！スターを集めよう。"; pause "あいさつしよう 一時停止中 ゲームに戻る 言語 日本語 › メインメニュー"; site-sideways-touch-en-09-keep-ja.png, site-sideways-touch-en-10-pause-ja.png |
| 日本語 (8) | the 日本語 question: title, count, line and both answers whole in view | PASS | 日本語 のままにしますか？ 35.52px / 9 32.3px / 選ばないと、Español に戻ります。 22.09px / 日本語 のままにする 59.5px / Volver a Español 59.5px; site-sideways-touch-en-09-keep-ja.png |
| 日本語 (5, 6) | from pause, 日本語 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| 한국어 (5, 6, 15) | picking 한국어 fetches its pack and letters once, the question is in them; kept, the HUD and pause are in 한국어 | PASS | question "한국어(으)로 계속할까요?" in "Noto Sans", "Noto Sans KR", "Noto Sans JP", "Noto..., loaded Noto Sans JP, Noto Sans KR; fetched {"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; HUD "별 0 안녕하세요! 별을 모아 보세요."; pause "인사하기 일시 정지됨 게임으로 돌아가기 언어 한국어 › 메인 메뉴"; site-sideways-touch-en-11-keep-ko.png, site-sideways-touch-en-12-pause-ko.png |
| 한국어 (8) | the 한국어 question: title, count, line and both answers whole in view | PASS | 한국어(으)로 계속할까요? 35.52px / 9 32.3px / 고르지 않으면 日本語(으)로 돌아가요. 22.09px / 한국어(으)로 계속 59.5px / 日本語 に戻す 59.5px; site-sideways-touch-en-11-keep-ko.png |
| 한국어 (5, 6) | from pause, 한국어 picked again fetches nothing; going back to it keeps the square and the count | PASS | 0 new requests; state the same: {"p":{"x":40,"y":164},"g":{"stars":0}} |
| Reload (5, 6) | a reload starts in 한국어, the language kept, fetching its files once at start-up, no English word first | PASS | menu "인사하기"; words seen first: 탭해서 해 보기/버튼을 탭하세요/ ; cover 탭해서 해 보기 / bar 버튼을 탭하세요 ; menu 인사하기; fetched {"noto-sans-latin":1,"noto-sans-ko-400":1,"noto-sans-ko-700":1,"pack ko":1}; site-sideways-touch-en-13-reload-ko.png |
| Warnings | no page error on the whole walk | PASS | 7 console warnings/errors; not about the machine: No available adapters. ; No available adapters. ; No available adapters. |

### Recheck on #202: test game, short box, keys, Spanish

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks Español by keys, no "Keep it?" asked | PASS | title "Elige tu idioma"; Go on read "Seguir"; test-box-keys-es-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Juego de prueba"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in Español fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Juego nuevo" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 36 -> 221; HUD "Estrellas 0 / Tiempo 6 / " -> "Estrellas 0 / Tiempo 3 / "; square 133,170 -> 624,170; test-box-keys-es-02-play-0.5s.png, test-box-keys-es-03-play-3.5s.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Seguir jugando" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controles ›"; test-box-keys-es-04-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colores ›", then "Accesibilidad ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (Español) | PASS | 2 rows (English 44px, Español ✓ 44px), 2 whole in view; Back whole; test-box-keys-es-05-language-Español.png |
| Language screen (8) | the last row (Español ✓) and Back reached by keys | PASS | focus reached "Español ✓" and "‹ Volver" |
| Keep it? (1) | picking English by keys changes the words at once and asks "Keep it?" in them | PASS | "Keep English?" / count 10 / "If you do not choose, the game goes back to Español." / "Keep English" / "Volver a Español" (lang en); shown 79 ms after the press; test-box-keys-es-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-box-keys-es-07-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Keep English" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | Keep English? 24.3px / 7 22.09px / If you do not choose, the game 44.19px / Keep English 59.5px / Volver a Español 59.5px |
| Keep it? (1) | the main button keeps English; the question closes; the focus is on its row | PASS | title "Language"; page lang en; focus en |
| Keep it? (1) | picking Español and doing nothing: at 10 s English comes back, every word of the Language screen in it | PASS | closed 10015 ms after it showed; title "Language", buttons "English ✓ / Español / ‹ Back"; test-box-keys-es-08-ran-out.png |
| Keep it? (1) | picking Español and answering with Escape: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and pressing the "Back to" button by keys: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and the browser's Back: English comes back, still on the Language screen | PASS | title "Language", screen language |
| Keep it? (3) | a reload 3 s into the count starts in English, the language from before | PASS | menu "Test Game": New game / Settings   › / Bring in a save; question after the reload ""; kept language/languageBefore en/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Recheck on #202: test game, short box, keys, English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by keys, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-box-keys-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 35 -> 222; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 3 / "; square 133,170 -> 624,170; test-box-keys-en-02-play-0.5s.png, test-box-keys-en-03-play-3.5s.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Resume" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controls ›"; test-box-keys-en-04-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colours ›", then "Accessibility ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 44px, Español 44px), 2 whole in view; Back whole; test-box-keys-en-05-language-English.png |
| Language screen (8) | the last row (Español) and Back reached by keys | PASS | focus reached "Español" and "‹ Back" |
| Keep it? (1) | picking Español by keys changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 145 ms after the press; test-box-keys-en-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-box-keys-en-07-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Seguir en Español" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 24.3px / 7 22.09px / Si no eliges, el juego vuelve  22.09px / Seguir en Español 59.5px / Back to English 59.5px |
| Keep it? (1) | the main button keeps Español; the question closes; the focus is on its row | PASS | title "Idioma"; page lang es; focus es |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9969 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-box-keys-en-08-ran-out.png |
| Keep it? (1) | picking English and answering with Escape: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and pressing the "Back to" button by keys: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Recheck on #202: test game, computer, keys, English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by keys, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-computer-keys-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 39 -> 231; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 3 / "; square 136,170 -> 624,170; test-computer-keys-en-02-play-0.5s.png, test-computer-keys-en-03-play-3.5s.png |
| Pointer (10) | in play the arrow hides after a key, shows on a mouse move, hides again 3 s later | PASS | after a key: none; after a move: auto; hidden again 3019 ms after the move (waited for, not slept) |
| Pointer (10) | on the pause screen the arrow shows | PASS | cursor "auto" on pause, 3.3 s after the last mouse move; test-computer-keys-en-04-pause-cursor.png |
| Away (11) | leaving the window in play pauses it; the tick stands still 0.5 s and 3 s on; coming back does not resume | PASS | window blur in play -> pause; tick 213 at 0.5 s and 213 at 3 s; still paused after focus came back; test-computer-keys-en-05-away-paused.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Resume" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controls ›"; test-computer-keys-en-06-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colours ›", then "Accessibility ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 77px, Español 77px), 2 whole in view; Back whole; test-computer-keys-en-07-language-English.png |
| Language screen (8) | the last row (Español) and Back reached by keys | PASS | focus reached "Español" and "‹ Back" |
| Keep it? (1) | picking Español by keys changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 222 ms after the press; test-computer-keys-en-08-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-computer-keys-en-09-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Seguir en Español" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 45.97px / 6 41.8px / Si no eliges, el juego vuelve  28.59px / Seguir en Español 77px / Back to English 77px |
| Keep it? (1) | the main button keeps Español; the question closes; the focus is on its row | PASS | title "Idioma"; page lang es; focus es |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9934 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-computer-keys-en-10-ran-out.png |
| Keep it? (1) | picking English and answering with Escape: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and pressing the "Back to" button by keys: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Recheck on #202: test game, computer, pad, English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by pad, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-computer-pad-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 41 -> 234; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 3 / "; square 133,170 -> 624,170; test-computer-pad-en-02-play-0.5s.png, test-computer-pad-en-03-play-3.5s.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Resume" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controls ›"; test-computer-pad-en-04-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colours ›", then "Accessibility ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 77px, Español 77px), 2 whole in view; Back whole; test-computer-pad-en-05-language-English.png |
| Language screen (8) | the last row (Español) and Back reached by pad | PASS | focus reached "Español" and "‹ Back" |
| Keep it? (1) | picking Español by pad changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 518 ms after the press; test-computer-pad-en-06-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-computer-pad-en-07-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Seguir en Español" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 45.97px / 6 41.8px / Si no eliges, el juego vuelve  28.59px / Seguir en Español 77px / Back to English 77px |
| Keep it? (1) | the main button keeps Español; the question closes; the focus is on its row | PASS | title "Idioma"; page lang es; focus es |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9812 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-computer-pad-en-08-ran-out.png |
| Keep it? (1) | picking English and answering with B: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and pressing the "Back to" button by pad: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Recheck on #202: test game, computer, keys, Spanish

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks Español by keys, no "Keep it?" asked | PASS | title "Elige tu idioma"; Go on read "Seguir"; test-computer-keys-es-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Juego de prueba"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in Español fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Juego nuevo" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 40 -> 238; HUD "Estrellas 0 / Tiempo 6 / " -> "Estrellas 0 / Tiempo 3 / "; square 136,170 -> 624,170; test-computer-keys-es-02-play-0.5s.png, test-computer-keys-es-03-play-3.5s.png |
| Pointer (10) | in play the arrow hides after a key, shows on a mouse move, hides again 3 s later | PASS | after a key: none; after a move: auto; hidden again 3033 ms after the move (waited for, not slept) |
| Pointer (10) | on the pause screen the arrow shows | PASS | cursor "auto" on pause, 3.3 s after the last mouse move; test-computer-keys-es-04-pause-cursor.png |
| Away (11) | leaving the window in play pauses it; the tick stands still 0.5 s and 3 s on; coming back does not resume | PASS | window blur in play -> pause; tick 214 at 0.5 s and 214 at 3 s; still paused after focus came back; test-computer-keys-es-05-away-paused.png |
| Focus (9) | pausing fresh from play puts the focus on the first part | PASS | focus on "Seguir jugando" |
| Focus (9) | Settings, Controls, Back: the focus is back on Controls | PASS | focus on "Controles ›"; test-computer-keys-es-06-focus-controls.png |
| Focus (9) | two levels deep: Accessibility, Colours, Back, Back: Colours, then Accessibility | PASS | focus "Colores ›", then "Accesibilidad ›" |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (Español) | PASS | 2 rows (English 77px, Español ✓ 77px), 2 whole in view; Back whole; test-computer-keys-es-07-language-Español.png |
| Language screen (8) | the last row (Español ✓) and Back reached by keys | PASS | focus reached "Español ✓" and "‹ Volver" |
| Keep it? (1) | picking English by keys changes the words at once and asks "Keep it?" in them | PASS | "Keep English?" / count 10 / "If you do not choose, the game goes back to Español." / "Keep English" / "Volver a Español" (lang en); shown 146 ms after the press; test-computer-keys-es-08-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-computer-keys-es-09-keep-question-3s.png |
| Keep it? (1) | the main button has the focus | PASS | focus on "Keep English" |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | Keep English? 45.97px / 7 41.8px / If you do not choose, the game 57.19px / Keep English 77px / Volver a Español 77px |
| Keep it? (1) | the main button keeps English; the question closes; the focus is on its row | PASS | title "Language"; page lang en; focus en |
| Keep it? (1) | picking Español and doing nothing: at 10 s English comes back, every word of the Language screen in it | PASS | closed 9972 ms after it showed; title "Language", buttons "English ✓ / Español / ‹ Back"; test-computer-keys-es-10-ran-out.png |
| Keep it? (1) | picking Español and answering with Escape: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and pressing the "Back to" button by keys: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and the browser's Back: English comes back, still on the Language screen | PASS | title "Language", screen language |
| Keep it? (3) | a reload 3 s into the count starts in English, the language from before | PASS | menu "Test Game": New game / Settings   › / Bring in a save; question after the reload ""; kept language/languageBefore en/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Recheck on #202: test game, small phone, touch, English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by touch, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-phone-touch-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 38 -> 233; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 3 / "; square 40,170 -> 40,170; test-phone-touch-en-02-play-0.5s.png, test-phone-touch-en-03-play-3.5s.png |
| Away (11) | on a touch device a window blur in play changes nothing | PASS | still play, tick 248 -> 300 |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 59.5px, Español 59.5px), 2 whole in view; Back whole; test-phone-touch-en-04-language-English.png |
| Language screen (8) | the last row (Español) scrolls into reach and can be tapped | PASS | last row "Español" in view after scrolling |
| Keep it? (1) | picking Español by touch changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 421 ms after the press; test-phone-touch-en-05-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-phone-touch-en-06-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 35.52px / 6 32.3px / Si no eliges, el juego vuelve  22.09px / Seguir en Español 59.5px / Back to English 59.5px |
| Keep it? (1) | the main button keeps Español; the question closes; a finger takes no focus | PASS | title "Idioma"; page lang es; focus BODY |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9952 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-phone-touch-en-07-ran-out.png |
| Keep it? (1) | picking English and answering with the "Back to" button: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen Pon la pantalla de lado |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Recheck on #202: test game, tablet, touch, English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks English by touch, no "Keep it?" asked | PASS | title "Pick your language"; Go on read "Go on"; test-tablet-touch-en-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Test Game"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in English fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "New game" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 41 -> 262; HUD "Stars 0 / Time 6 / " -> "Stars 0 / Time 2 / "; square 40,170 -> 40,170; test-tablet-touch-en-02-play-0.5s.png, test-tablet-touch-en-03-play-3.5s.png |
| Away (11) | on a touch device a window blur in play changes nothing | PASS | still play, tick 287 -> 340 |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (English) | PASS | 2 rows (English ✓ 73.5px, Español 73.5px), 2 whole in view; Back whole; test-tablet-touch-en-04-language-English.png |
| Language screen (8) | the last row (Español) scrolls into reach and can be tapped | PASS | last row "Español" in view after scrolling |
| Keep it? (1) | picking Español by touch changes the words at once and asks "Keep it?" in them | PASS | "¿Seguir en Español?" / count 10 / "Si no eliges, el juego vuelve a English." / "Seguir en Español" / "Back to English" (lang es); shown 754 ms after the press; test-tablet-touch-en-05-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 9 -> 6 (shown "6"); test-tablet-touch-en-06-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | ¿Seguir en Español? 43.89px / 6 39.91px / Si no eliges, el juego vuelve  27.3px / Seguir en Español 73.5px / Back to English 73.5px |
| Keep it? (1) | the main button keeps Español; the question closes; a finger takes no focus | PASS | title "Idioma"; page lang es; focus BODY |
| Keep it? (1) | picking English and doing nothing: at 10 s Español comes back, every word of the Language screen in it | PASS | closed 9904 ms after it showed; title "Idioma", buttons "English / Español ✓ / ‹ Volver"; test-tablet-touch-en-07-ran-out.png |
| Keep it? (1) | picking English and answering with the "Back to" button: Español comes back | PASS | title "Idioma" |
| Keep it? (1) | picking English and the browser's Back: Español comes back, still on the Language screen | PASS | title "Idioma", screen language |
| Keep it? (3) | a reload 3 s into the count starts in Español, the language from before | PASS | menu "Juego de prueba": Juego nuevo / Ajustes   › / Traer una partida; question after the reload ""; kept language/languageBefore es/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |

### Recheck on #202: test game, sideways phone, touch, Spanish

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | "Pick your language" picks Español by touch, no "Keep it?" asked | PASS | title "Elige tu idioma"; Go on read "Seguir"; test-sideways-touch-es-01-pick-language.png |
| Font (6) | the menu title is drawn in Noto Sans, loaded | PASS | title "Juego de prueba"; font "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR",...; --automata-letters 'Noto Sans', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans KR'; loaded: Noto Sans |
| Fetch (5, 6, 14) | start-up in Español fetched only the packs and letters it needs | PASS | requests so far: noto-sans-latin |
| Play | "Juego nuevo" starts play; looked at 0.5 s and 3.5 s apart, it moves on | PASS | tick 38 -> 240; HUD "Estrellas 0 / Tiempo 6 / " -> "Estrellas 0 / Tiempo 2 / "; square 40,170 -> 40,170; test-sideways-touch-es-02-play-0.5s.png, test-sideways-touch-es-03-play-3.5s.png |
| Away (11) | on a touch device a window blur in play changes nothing | PASS | still play, tick 271 -> 323 |
| Language screen (8) | every row whole on one line, 44 px or taller, Back in reach (Español) | PASS | 2 rows (English 59.5px, Español ✓ 59.5px), 2 whole in view; Back whole; test-sideways-touch-es-04-language-Español.png |
| Language screen (8) | the last row (Español ✓) scrolls into reach and can be tapped | PASS | last row "Español ✓" in view after scrolling |
| Keep it? (1) | picking English by touch changes the words at once and asks "Keep it?" in them | PASS | "Keep English?" / count 10 / "If you do not choose, the game goes back to Español." / "Keep English" / "Volver a Español" (lang en); shown 521 ms after the press; test-sideways-touch-es-05-keep-question.png |
| Keep it? (1) | the count goes down: read twice, 3 s apart | PASS | count 10 -> 7 (shown "7"); test-sideways-touch-es-06-keep-question-3s.png |
| Keep it? (1, 8) | title, count, line and both answers whole in the box, no word cut | PASS | Keep English? 24.3px / 6 22.09px / If you do not choose, the game 44.19px / Keep English 59.5px / Volver a Español 59.5px |
| Keep it? (1) | the main button keeps English; the question closes; a finger takes no focus | PASS | title "Language"; page lang en; focus BODY |
| Keep it? (1) | picking Español and doing nothing: at 10 s English comes back, every word of the Language screen in it | PASS | closed 9972 ms after it showed; title "Language", buttons "English ✓ / Español / ‹ Back"; test-sideways-touch-es-07-ran-out.png |
| Keep it? (1) | picking Español and answering with the "Back to" button: English comes back | PASS | title "Language" |
| Keep it? (1) | picking Español and the browser's Back: English comes back, still on the Language screen | PASS | title "Language", screen language |
| Keep it? (3) | a reload 3 s into the count starts in English, the language from before | PASS | menu "Test Game": New game / Settings   › / Bring in a save; question after the reload ""; kept language/languageBefore en/; first words seen (none before the menu) |
| Warnings | no page error on the whole walk | PASS | 6 console warnings/errors; not about the machine: No available adapters. ; No available adapters. |
