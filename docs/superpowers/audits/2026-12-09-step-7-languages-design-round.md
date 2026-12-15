# Step 7 Languages: design round (slice-end row 7-d)

- Current task: design round for step 7 Languages, first look, written 2026-12-09 20:02 UTC (Opus 5.5, medium,
  standing in for Fable 5.2, which is at its usage limit; the earlier Fable reviewer stopped mid-round).
- Last commit: this file only, on `claude/project-thread-smht6b`, cut from `03d8861`.
- Next step: the #202 builder fixes F1 on #202's branch; once #202 merges and publishes, an Examples builder does F2;
  then the last look, by this reviewer's thread.
- Open decisions: none of the reviewer's. Two looks for the owner under "For the owner".

**03d8861 FAIL: 2 important**

## What was judged

| Repo | Commit | Where it was looked at |
| --- | --- | --- |
| Framework | `03d8861` (main; preview and publish green at it) | the test game on the Framework preview |
| Framework | `122dac5` (draft #202, "Fit the Keep it? question in short boxes") | the test game on the #202 preview |
| Examples | `7cd0397` (main), pinning `@automataframework/*` at `0.0.1-preview.175.sha-ba090cb` | `say-hello` on the Examples preview |
| Site | `69cf50e` (main) | `/examples/say-hello/` on the Site preview |

`03d8861`'s packages are the same as `4cc906a`'s, which the earlier shots were taken on (`git diff 4cc906a 03d8861 --
packages` is empty). The npm `preview` tag is `0.0.1-preview.181.sha-03d8861`; the example's pin, `ba090cb`, is two
shell commits behind (#198: the Language row's late focus, and its journey).

Bar: the approved mockup https://claude.ai/artifact/1s8zkHn2rR3F1C9K5ZuTru (version 1796793146-fd70, eight boards),
`docs/superpowers/specs/2026-12-09-step-7-languages-design.md` criteria 1, 6, 8, 12, 13 (N3), 15 and 16, and
`REVIEW.md` line 48: a shell question is measured in a real example's 212 px box at Normal and Bigger text 2, with
dyslexia letters, and a word cut is Important. With the owner's rules: no blank space in cards, no needless captions,
"how does AAA do it?".

Sizes: small phone upright 360 by 640, sideways 640 by 360 (in the example that is the real 212 px box), a 640 by 212
page (the test game's box at 212 px), tablet (iPad gen 7 landscape, 1080 by 810), computer 1280 by 720, and the Site's
small-phone frame (game box 310 by 174). All six languages (en, es, pt, ja, zh, ko). Text at Normal, Bigger 2, and
dyslexia letters.

Limits, said plainly:

- Chromium only. This container has no WebKit; "tablet" here is a size, not Safari.
- Graphify's index of this repo is at `69c248d`, from before step 7; `Dialog.svelte` and the language files were read
  directly.
- The test game lists only `en` and `es`. To see the shell's six there, the shots rewrite its `automata.json` to list
  all six (a Playwright route), as the earlier shots did. The example lists all six itself.
- #202 can only be seen on the test game: no example is built on it yet. The 640 by 212 page stands in for the
  example's 212 px box, and a 310 by 174 page for the Site's phone frame.
- Not every picture was opened by eye. Every picture has its measures in the logs (every heading, button, row, chip
  and the floating bar: its box, whether it is whole inside every box that clips it, ellipsis cuts, words broken
  mid-word, computed font, loaded fonts, fetched packs and fonts). About forty were opened by eye: each finding's
  pictures, every board's counterpart, and a sample of each language and size. The findings come from both.
- Two runs stopped part way: the Site at 640 by 360 (my script could not scroll the page to the frame's Back after
  the question; the question itself was shot), and the example at Bigger 2 in Japanese (the click on the hidden Keep
  button timed out; that is F2's evidence). One script artifact is set aside: a whole-page capture of the Site on the
  phone turned the floating bar to keyboard words; read on its own, without that capture, it says "Tap a button".

## Pictures

In `/mnt/project-files/step-7-slice-end/design-round/`:

- `v2/` (this round, 19:50 to 20:00 UTC): 1,045 pictures and 81 logs (`log-<surface>-<size>-<lang>-<text>.json`).
  Names: `<surface>-<size>-<lang>-<text>-NN-<screen>.png`, surface `game` (main), `pr202`, `ex`, `site`. Test game
  in pt, zh and ko at five sizes (Normal) and the phone and 212 box (Bigger 2); #202 in six languages in the 212 box
  and sideways, Bigger 2 and dyslexia letters in the 212 box, and the Site-frame size; the example in six languages at
  four sizes, and Bigger 2 in its 212 box; the Site page in six languages on phone and computer.
- The earlier reviewer's 2,393 pictures and logs (18:2x to 18:48 UTC): the test game in en, es and ja at five sizes,
  Normal, Bigger 2 and dyslexia letters, still valid for main. Its example and Site pictures are from before
  Examples #80 and Site #173 and were replaced by `v2/`.

Boxes below are `[left, top, width, height]` in pixels; "clip" is the visible band inside the card.

## Findings

### F1

- UNIT: `packages/shell/src/features/parts/Dialog.svelte` on #202 (`122dac5`), the short-box rules.
- TAG: Important.
- REQUIREMENT: `REVIEW.md` line 48 (212 px box at Bigger 2); criterion 8 ("both buttons whole").
- REASON: #202 fits the Keep question in the 212 px box at Normal text in all six languages, but at Bigger 2 the
  English question still puts both answers under the card's bottom fade.
- EVIDENCE: `v2/pr202-box-es-bigger2-06-keep-en.png`: "Keep English? 9" and its two-line body fill the card; "Keep
  English" and "Volver a Español" are `[68,131,246,77]` and `[326,131,246,77]`, the card shows 121 to 193, so 15 px
  of each answer is under the fade. The same in `pr202-box-pt-bigger2-06` and `pr202-box-ja-bigger2-06`. The
  question in the other language fits (`pr202-box-es-bigger2-08-keep-es`: answers `[68,104,246,77]`, whole). At
  Normal text all twelve question shots in the box and all twelve sideways are whole (`pr202-box-*-plain-0[789]`).
- EXPECTED: at Bigger 2 in a 212 px box, both answers whole and pressable in every language, the English body's two
  lines included.
- FIX: in `Dialog.svelte`'s short-box rules, let the answers shrink to the 44 px minimum (they are 77 px tall at
  Bigger 2) or the body line's size step down, in the same `@container(max-height:24em)` rule #202 adds. Add the case
  "English question, Bigger 2, 212 px box" to the journey #202 changes, `packages/shell/tests/journeys/languages.spec.ts`.
  Only those two files.

### F2

- UNIT: Examples root `package.json` and `pnpm-lock.yaml`.
- TAG: Important.
- REQUIREMENT: criterion 15 (the example on the new shell), criterion 8 and `REVIEW.md` line 48; criterion 17: the owner
  walks the example.
- REASON: the example runs `0.0.1-preview.175.sha-ba090cb`, without #202 (and without #198). In its real 212 px box
  the Keep question hides its answers in every language.
- EVIDENCE: `v2/ex-sideways-ja-plain-08-keep-ja.png`: the title "日本語 のまま / にしますか？" takes two lines, "日本語
  のままにす" is cut at the card's bottom and "Back to English" is a grey shape. Measured: both answers
  `[126,215,189,60]`, `[325,215,189,60]` against a visible band 205 to 252, at Normal text. The same for the English
  question in all six runs (`ex-sideways-*-plain-0[67]-keep-en`, answers `[126,201,…,60]`, band 191 to 252). At
  Bigger 2 in Japanese only the title and count show (`ex-sideways-ja-bigger2-07-keep-ja`) and a click on the Keep
  button timed out after 8 s: it cannot be pressed.
- EXPECTED: the example runs the shell with #202 (and F1), so the question shows whole in its 212 px box.
- FIX: once #202 has merged and published, bump the four `@automataframework/*` packages to that `preview` version
  (lane 2), run the harness. Only `package.json` and the lockfile. The last look shoots the example again.

### Nits

- N1, the Keep question's words in Spanish and Portuguese: the language's name is written with a capital in the
  middle of a sentence, "¿Seguir en Español?", "Seguir en Español", "Manter Português?"; board 1 draws "¿Seguir en
  español?" and "Seguir en español". It follows criterion 1 (`{language}` is `languageName`), so the mockup and the
  spec differ; Spanish and Portuguese write language names small there.
- N2, Japanese spacing and line ends: "日本語 のままにしますか？" has a space Japanese does not write (the `ja` pack puts
  one after `{language}`). Lines end with one kana alone: the box's main button "日本語 のままにす / る"
  (`pr202-box-ja-plain-09-keep-ja`), Controls "長押しのかわりにタッ / プ" (earlier `game-phone-ja-plain-11`), the
  example's greeting "你好！收集星星 / 吧。" (`ex-phone-zh-plain-12`). `word-break: keep-all` or `line-break: strict`
  on those parts would keep words whole.
- N3, Korean: "English(으)로 계속할까요?", "한국어(으)로 돌아가기" show the "(으)로" both-ways ending literally; with the
  name known it can be written as the right one. The four new packs are unchecked by a native speaker, as the
  shell's README says.
- N4, the example on an upright phone: the greeting chip sits under the touch stick's ring, and the ring's line
  crosses "Hello!" in every language (`ex-phone-*-plain-11-play-0.5s`; chip `[90,488,180,44]`, ring about
  `[35,413,102,102]`). Board 5 draws the greeting as a sign above the square.
- N5, Colours with dyslexia letters on the small phone (board 8): "Red is hard to / see" and "Me cuesta ver / el rojo"
  wrap, and the second line starts under the two colour dots, not under the name (earlier
  `game-phone-en-dyslexia-16-colours`, `game-phone-es-dyslexia-17-colours`). The wrap itself is by criterion 13 N3
  (the names do not fit 360 px with those letters; `letters.spec.ts` checks it). Board 8 draws them on one line.
- N6, the example's own name stays English in the top bar ("Say hello") while its menu title follows the language
  ("打个招呼", `ex-computer-zh-plain-03-menu`, "인사하기" on pause). The top bar's buttons do follow the language.

## For the owner

- Board 5's stars: the example draws plain yellow circles, the mockup ★ shapes; already on the screens page as the
  owner's call.
- Board 8's colour names (N5): with the dyslexia letters on, the longer names cannot be on one line at 360 px; they
  are at 460 px. The picture approved shows one line.

## Needs a queue row

- P1, the Site's small-phone frame (310 by 174) and the Keep question: even with #202 the answers stack and the way
  back is below the box ("Back to English" `[19,168,273,60]` in a 174 px box, `v2/pr202-siteframe-es-plain-09`); on
  main both answers are hidden (`v2/site-phone-*-plain-07` to `-09`). The count still brings the language back after
  10 s, so it never traps. Belongs to the held Site row "Small phone: the examples frame", with step 6's P2. In the
  same frame "Go on" on "Pick your language" is below the box and the cover's play button is under the top bar
  (`v2/site-phone-en-plain-02`, `-03`).
- P2, the flashing-lights start-up question at Bigger 2 in a 212 px box: its one button is under the fade in es, pt,
  ja, zh and ko (`v2/pr202-box-*-bigger2-01-startup-question`, e.g. "Vale, a jugar" `[68,131,504,77]`, band 121 to
  193), and with dyslexia letters in Spanish. A step 4 question, not step 7's; the same rule as F1 would fix it.
- P3, "Move the on-screen buttons" in short boxes and on the phone: the buttons being moved are drawn over the list
  ("Jump" over "Cancel"/"Save", earlier `game-framed-*-19`, `game-phone-*-12`). Step 4's editor.

## Right, by board

- Board 1, the question: title, count, line and the two answers, the way back in the language before, on phone,
  sideways phone, tablet and computer in all six languages, whole at every text size measured except F1 and F2.
- Board 2, the Language screen: six rows, each name in its own letters, a tick on the one on, Back under it; rows 44
  to 60 px tall; the list scrolls in short boxes and its last row comes into view (`*-language-list-end`).
- Board 3, Settings in Japanese: as drawn (`game-phone-ja-plain-05-settings`), and the same in Chinese and Korean.
- Boards 4 and 5, "Say hello": menu with Play and Language; play with the star count in the language on and the
  greeting drawn by the HUD in the shell's letters, no blank letter boxes seen in zh, ja or ko.
- Board 7, the floating bar: in every example and Site run it is 44 px tall, centred, whole in the game's box with 6
  px under it, over the dimmed picture, under "Click to try"/"Tap to try" without touching it; "Tap a button" on
  touch, Move and Choose on a computer, in each language (`*-01-cover-floating-bar`, logs' `bar`).
- One font: every part measured (titles, buttons, rows, chips, the top bar, the controls strip, the cover, the
  floating bar) computes to `"Noto Sans"` first, then the language's own JP, SC or KR family before the other two.
  `document.fonts` holds Noto Sans (100 to 900) and, only after that language is picked or started in, its 400 and 700
  cuts.
- Fetches: a start in English or Spanish fetched only `noto-sans-latin`; Portuguese added its pack; Japanese,
  Chinese and Korean each fetched their pack and their two cuts once, and nothing of the other two.
- Site: the "Say hello" row follows "Music and sounds" under "Menus and screens", and its frame plays.

## Verdict

**03d8861 FAIL: 2 important.** F1 (on #202 `122dac5`: the English question at Bigger 2 still hides its answers in a
212 px box) and F2 (the example still runs the shell from before #202, so its question hides its answers in its own
box). #202 is right at Normal text in all six languages and should carry F1's fix before it merges. Site `69cf50e`
has no Important of its own. The nits may ride with a fix that touches their file. P1 to P3 need queue rows. The last
look shoots #202's head at Bigger 2 and the example after its bump.
