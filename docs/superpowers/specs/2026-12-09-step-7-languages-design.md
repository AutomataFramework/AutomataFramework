# Roadmap step 7: languages, with its example, and the menu helpers and fixes folded into it

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. The slice is built the kit's way: the
Gauntlet loop first, the slice end last. The build is three units, one pull request each, in three repos, then five
slice-end units (table under "Units"). Staged because the units wait on each other. Spec and plan: this plan session
(Fable 5.2, medium). Plan audit: Opus 5.5, medium, a fresh thread. Slice lead: Fable 5.2, medium. Builders, fixes
and critics: Opus 5.5, medium. The one review of each lane 2 unit: Fable 5.2, medium. The owner's 2026-12-01 17:21
UTC rule covers the merges. **No unit starts building before step 6's retrospective (row 6-r) has its pull request
open, or learned nothing**; planning beside step 6 is the owner's word (2026-12-09 02:08 UTC: "one-thing-at-a-time
refers to the slice").

Sources: `docs/superpowers/queue.md` rows 7, 7-t, 7-q and the rows folded into step 7 (CB-p, 4-n); the owner's
card answers of 2026-12-02 14:47 and 15:06 UTC (old template parts 16 and 35), 2026-12-08 20:53 UTC (the folds) and
22:58 UTC (forgiving play); the owner's cards and words of 2026-12-09 05:03 to 05:13 UTC (D1 to D8 below);
`2026-12-02-back-on-track-design.md` (what a step is, and step 7's patterns); `owner-rules.md`; `REVIEW.md`; the
Lessons in `history.md`; the skills `staged-path`, `gauntlet`, `build`, `review`, `visual-check`, `release`; step
6's spec as the model. Read at `main` 71ee36f, 2026-12-09T05:03Z. Graphify's index is at 71ee36f, the same commit,
so its answers are used as they are. Step 6 is being built on its own branch while this is written: every line
count below is `main`'s plus what step 6's spec plans, and S7-1a counts again before anything else (task S7-1.1).

**Goal:** a game speaks its player's language, looks the same on every device, and a wrong pick is never a
trap. The framework brings its own words in six languages (English, Spanish, Portuguese, Japanese, Chinese,
Korean) and one font family for all of them, Noto Sans; the words and the letters of a language are fetched only
by the players who use it; a change of language asks "Keep it?" and goes back by itself; and one example shows it
all in six languages. With it, menus remember where you were, the mouse arrow gets out of the way, a game pauses
when you click away, and five small faults are gone.

**What is already there (not rebuilt):** the languages a game lists in `public/automata.json`; a game's own words
in `messages/<language>.json`, compiled by the framework's Vite plugin with Paraglide and found before the shell's
(`createWords`); the shell's own words in English and Spanish; English wherever a word is missing; the device's
language picked at the first visit; "Pick your language" before the first screen; the Language screen's list, each
name in its own language (`languageName`); `lang` on the page; menus read aloud in the language chosen; a font the
game lists as an asset, loaded behind the loading bar (`registerFonts`), and a theme file's own `fonts`;
`automata check` naming a word that is missing in a language. The shell ships no font today: its theme names
Bricolage Grotesque and Figtree, which only the shell's test game brings; the starter and the examples show the
device's own letters.

**Architecture:** a language is a pack (Plugin): one plain file of the shell's words, named by its language, and
where its letters need them, its font files, all inside the shell's package. English and Spanish words and the
Latin letters are there from the start, as every game needs them. The four new packs and the Japanese, Chinese and
Korean letters cost a download, so they stand behind a Proxy: one small piece that fetches them the first time
their language is picked or started in, and answers with what is there until they arrive (English words, the
device's letters). The "Keep it?" question is a small pure State machine with an injected clock (asking, kept, gone
back), drawn by the shell's own dialog. All of it lives in one new shell feature, `languages`, below the screens;
`settings` still holds the language, so everything that listens to it today (the words, the top bar, the narrator)
follows a change or a change back with no new wiring. The menu helpers are in `navigate` (where the focus goes;
pausing when the window is left) and `play` (the pointer).

**Tech stack:** Paraglide words, the browser's `FontFace`, Svelte 5, Nano Stores, anime.js for every move, Zod 4.
No package gains a dependency: the font files are made once by a script kept in the shell, which fetches its
tool and its source fonts by exact version when it is run by hand (`subset-font` 2.10.0, BSD-3-Clause;
`@fontsource-variable/noto-sans` 5.3.1 and `@expo-google-fonts/noto-sans-jp`, `-sc` and `-kr` 0.4.4, all OFL-1.1;
each checked on npm 2026-12-09), and the files it makes are kept in git with the licence text. The shell's
`devDependencies` lose `@fontsource-variable/bricolage-grotesque` and `@fontsource-variable/figtree`.

## Product decisions

Each was asked as a card with a recommendation, back to back while the draft was written (`history.md`, Lessons:
one spec pull request, one audit round), and the owner answered every one before going to sleep, by a tap or in
words in the project chat. Nothing is open.

- **D1, the look of what is new on screen: answered by the owner, 2026-12-09 05:05 UTC, card "Yes, build it as
  drawn", as recommended**, with one change typed at 05:03 UTC: "For step 7 img 7 go with a floating bar at the
  bottom" (owner, 2026-12-08 13:10 UTC: "do a mockup of new ui before building"; 2026-12-09 04:57 UTC: "do the
  mock-ups of everything you'll likely get done in the next 8 hours, I'll pre-approve them now"). The mockup,
  https://claude.ai/artifact/1s8zkHn2rR3F1C9K5ZuTru (version 1796793146-fd70, redrawn 05:12 UTC with that change,
  D2's six languages and D6's one font), has eight boards at the three sizes: 1 the "Keep this language?"
  question; 2 the Language screen with six languages; 3 Settings in Japanese; 4 and 5 the example "Say hello", its
  menu and play in Japanese; 6 a screen that remembers where you were (nothing new drawn); 7 the hint before the
  first tap, in a floating bar at the bottom; 8 the colour names on one line. After the redraw the owner typed,
  2026-12-09 05:13 UTC: "Step 7 approved": the mockup as it stands at that version is the one that is built.
- **D2, who writes the menus' words in the new languages: answered by the owner, 2026-12-09 05:04 UTC, card "The
  framework ships them" (the recommendation was "Each game brings them"), and typed at 05:05 UTC: "Framework
  should bake in English, Spanish, Portuguese, Japanese, Chinese, and Korean".** The shell ships its own words in
  those six. The four new ones are written by the builder (a machine) and no native speaker has checked them;
  the shell's README says so until one has.
- **D3, room in the shell: answered by the owner, 2026-12-09 05:04 UTC, card "Split it, add a languages part", as
  recommended** (the owner's rule of 2026-12-02 15:39 UTC: a part near its budget is split, not raised). Counted
  at 71ee36f with `bun scripts/check-line-budgets.ts`: `play` 646 of 650 (649 after step 6), `look` 550 of 550,
  `start` 680 of 700 (688 after step 6). `play` (650) splits into `play` (the `play` feature, 350) and `navigate`
  (the `navigate` feature, 450), and a new part `languages` (a new feature of that name, 200) is added.
- **D4, the Gauntlet bar: answered by the owner, 2026-12-09 05:04 UTC, card "The plan's checks and the mockup",
  as recommended**: every criterion's check passes and the screens match the mockup's boards, in at most 3 rounds;
  no comparison with another game.
- **D5, the letters the example shows: answered by the owner, 2026-12-09 05:03 UTC, card "Yes, Noto Sans, cut
  small"; overtaken by D6 seven minutes later.** The framework now carries the letters, so the example brings no
  font of its own.
- **D6, one font: answered by the owner in the project chat.** 05:10 UTC: "Why not just use noto for all since it
  supports all languages", and "Let's do that"; 05:11 UTC, "Yes one font", in answer to the coordinator's
  "Japanese, Chinese and Korean will each be about 1 MB, not tens of KB, because they're cut to each language's
  everyday letters rather than just the menu's. That way a game's own text works too, and English players still
  download nothing extra. One question: should English, Spanish and Portuguese switch to Noto as well? It would
  change the look of every screen you've already approved." (The card's recommendation had been the device's own
  letters; the planner closed that card and its two follow-up cards on these words.) So: the shell ships Noto
  Sans and it is the font of every screen in every language. The Latin letters come with every game. Japanese,
  Chinese and Korean are each cut to that language's everyday letters and fetched only when that language is
  picked. This replaces the owner's font decision of 2026-11-27 15:26 UTC (`history.md`, "Decisions still in
  force": Bricolage Grotesque and Figtree), and every screen approved before now changes its look; each comes
  back to the owner once, on step 7's screens page.
- **D7, where the floating bar shows: answered by the owner, 2026-12-09 05:09 UTC, card "Only before the first
  tap", as recommended.** Under "Tap to try" or "Click to try" the hint floats at the bottom of the picture, as
  board 7 shows. Once the game starts the controls strip is as it is today.
- **D8, room for the floating bar: answered by the owner, 2026-12-09 05:09 UTC, card "Split it, strip gets its
  own part", as recommended.** `pieces` is 1175 of 1200 at 71ee36f (about 1181 of 1210 after step 6); step 7 adds
  about 31 lines to it. `pieces` (1210) splits into `pieces` (750) and a new part `banner` (the `controls-banner`
  feature, 550). With D3 the budgets in all go from 8660 to 9100.
- Settled by the owner, not reopened: after a language change, a 10 s countdown with Keep, else it switches back
  (part 16); Chinese and Japanese load a font with their letters only when picked, and other languages fall back
  to it (35); a screen remembers where you were, the pointer hides in play, a computer game pauses when its window
  is left and a game can turn that off in its page file (7-q, "Nothing new is drawn, so no mockup"); CB-p and 4-n
  are built with step 7; one example per feature area; no caption unless it is truly needed.

## Approvals taken while the owner sleeps

None. The owner's word of 2026-12-09 04:55 UTC (project chat, message
`cmsg_01UBCuETUjmCL43V6ULyY9sNM9kBSoF8vkZqnaySbHnvNh`: "anything that needs to be approved is approved until I wake
up, but have it ready to show me in case I think it shouldn't be approved") was not used in writing this spec: the
owner answered D1 to D8 themselves, between 05:03 and 05:13 UTC. Any approval a later session takes under that
word for this step (the build's picture approvals are the likely one, criterion 17) is added here as a dated line,
with what it would cost to reverse, so the owner sees them all in one place.

| When taken (UTC) | What | Taken as | To reverse |
|---|---|---|---|
| 2026-12-09T11:08Z | N5 under criterion 13: the HUD chip's read-aloud name joins S7-1, with `hud/Hud.svelte`, `hud/chip.ts` and `tests/features/hud/chip.test.ts` given to S7-1d (step 6's Gauntlet note; no criterion or owner of the file before) | the coordinator's call on the Gauntlet lead's proposal, under the owner's 04:55 UTC word | take the N5 lines out of this spec and revert S7-1d's commit to `hud/Hud.svelte`, `hud/chip.ts` and `chip.test.ts`; the row then goes to `queue.md` |

## Outcome

A player opens Language, picks Español, and the whole game is in Spanish at once. A card asks "¿Seguir en
español?" with a count from 10. One press keeps it. If they do nothing, or press the other button, which is
written in the language they came from ("Back to English"), the game is in English again. A game that lists
Japanese, Chinese or Korean shows its menus in that language with nothing for its maker to write, in Noto Sans
letters that were fetched only then; a player who never picks them never downloads them, and until the letters
arrive the device's own show, never a blank. Every game looks the same on every device, because the letters come
with the framework. Coming back from Controls, the focus is on Controls. In play the mouse arrow is gone until the
mouse moves. Clicking on another window pauses the game. Before the first tap, the hint floats at the bottom of the
picture. The example, "Say hello", is a square, some stars, and six languages.

## Layout sketch (`visual-check`; the mockup above is the picture)

```
Small phone, upright (360 by 640)         Computer (1280 by 720)
+--------------------------------+        +--------------------------------------------+
|            Idioma              |        |                  Idioma                    |
| +----------------------------+ |        |      +------------------------------+      |
| |    ¿Seguir en español?     | |        |      |     ¿Seguir en español?      |      |
| |             8              | |        |      |              8               |      |
| | Si no eliges, el juego     | |        |      | Si no eliges, el juego       |      |
| | vuelve a English.          | |        |      | vuelve a English.            |      |
| | [   Seguir en español    ] | |        |      | [    Seguir en español     ] |      |
| | [    Back to English     ] | |        |      | [     Back to English      ] |      |
| +----------------------------+ |        |      +------------------------------+      |
+--------------------------------+        +--------------------------------------------+
Main action: "Seguir en español" (it has the focus). Way back: "Back to English", Escape, B, the browser's Back,
or waiting 10 s. In a short box the two answers sit side by side, as every question's do today.

Language screen: the list as today, one row per language the game lists, each in its own words, a tick on the one
that is on; Back under it. Nothing else changes on it.
```

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Unit S7-1, Framework. Languages:

1. **"Keep it?" after a change.** Picking a language that is not the one on, on any screen after start-up, changes
   the language at once and asks the shell's question: its title "Keep {language}?" and its main button "Keep
   {language}" in the new language, a count that starts at 10 and goes down by 1 each second, the line "If you do
   not choose, the game goes back to {before}." in the new language, and the button "Back to {before}" in the
   language the player came from. `{language}` and `{before}` are the languages' own names (`languageName`). The
   main button keeps the language. The other button, Escape, B, the browser's Back, and the count reaching 0 all put
   the language back to `{before}`. Either way the question closes and the focus is on the Language list's row of
   the language now on (for keys and a pad; a finger takes no focus). It is not asked on the start-up "Pick your
   language" screen, nor for the language already on. The Language list calls `host.changeLanguage(code)`
   in place of setting the language itself (`screens/List.svelte` line 59) and knows nothing else:
   `changeLanguage` asks only once the start-up questions are done, which the keeper is handed as a function, and
   before that it only sets the language (plan audit 1, I2; a unit case for each side). A pure piece `keepLanguage`
   with an injected clock has unit
   cases: kept at 3 s; back at the button; back at exactly 10 s and not at 9.999 s; a second change cannot start
   while one is asked. The journey `languages.spec.ts` picks Español by touch, by keys alone and by pad, reads the
   count at two moments 3 s apart and sees it lower, keeps it, and in a second case lets it run out and reads
   every word of the Language screen in English again.
2. **The question is read aloud once.** With menus read out loud on, the title, "10 seconds", the line and the
   focused button are said once, in the new language (`lang` is the new language's); the count going down is not
   said again each second. A unit case on what the narrator is handed.
3. **Leaving mid-count never traps.** While the question is up, the language the player came from is kept in a new
   setting, `languageBefore`, and cleared on either answer. A page that starts with it set starts in that language
   and clears it: a player who closed the game during the count, in a language they cannot read, gets their own
   back. The journey reloads 3 s into the count and reads the menu in the language from before.
4. **The shell's words in six languages.** The shell has every one of its words in English, Spanish, Portuguese
   (`pt`), Japanese (`ja`), Chinese in simplified letters (`zh`) and Korean (`ko`). The four new ones are plain
   files beside the first two, `packages/shell/messages/<language>.json`, with the same names and the same
   `{name}` places. A unit test fails when a pack lacks a name English has, has one English lacks, has an empty
   word, or names a different `{name}` in a word than English does. A game that lists one of the six gets the
   shell's words in it with nothing to write; a game's own word of the same name still wins, as today; a language
   the shell does not have shows the shell's English, as today. The device's language picks the first one as
   today (`pt-BR` picks `pt`, `zh-TW` picks `zh`). The shell's README names the six and says the four new ones
   were written by a machine and not yet checked by a native speaker.
5. **A pack is fetched only by the players who use it.** English and Spanish are in the game's build as today.
   Each of the other four is its own piece of a built game, fetched the first time its language is picked, or at
   start-up, behind the loading bar, when it is the language the game starts in; never otherwise, and once per
   visit. Until it arrives after a pick, and for good if it fails, the shell's English shows, with one warning
   that names the language; the next pick tries again. Unit cases for the lookup order (the game's word, the
   pack, the shell's built-in words, the plain text) and for `{name}`. The journey counts requests: 0 for any pack
   through start-up, the menu and play in English; 1 on picking Japanese; 0 on picking it a second time; and reads
   "設定" as the Settings title. A reload in Japanese shows the first screen in Japanese with no English word seen
   first.
6. **One font for every language: Noto Sans, and it comes with the shell (D6).** The shell's package carries its
   font files in `packages/shell/fonts/`: the Latin letters (the upright variable file's `latin` and `latin-ext`
   ranges, taken whole from `@fontsource-variable/noto-sans`), and for Japanese, Chinese and Korean two weights
   each (400 and 700), each cut to that language's everyday letters: for `ja` the kana, the signs and the 2,965
   kanji of JIS X 0208 level 1; for `zh` the signs and the 3,755 letters of GB 2312 level 1; for `ko` the signs
   and the 2,350 Hangul of KS X 1001; and every letter the shell's own pack for that language uses. Beside them
   are `OFL.txt`, one `letters-<language>.txt` that lists the letters each cut holds, `fonts.json` with each
   file's bytes and SHA-256, and the script that made them, `packages/shell/scripts/make-fonts.mjs`. A unit test
   fails when a letter of a pack is not in its language's letters file, when a font file's bytes or SHA-256
   differ from `fonts.json`, when the Latin files together pass 250,000 bytes, or when one language's two files
   together pass 1,500,000 bytes; the measured sizes are in the shell's README (plan audit 1 measured these cuts
   at 1,133,604 bytes for `ja`, 1,291,704 for `zh`, 388,484 for `ko` and 203,780 for the two Latin files). The
   default theme's title and body fonts are both Noto Sans, so every screen, the top bar, the controls strip and
   the HUD are drawn in it. A game whose theme file names its own `fonts` keeps them: they draw every letter they
   hold, and Noto Sans draws the rest. The dyslexia-friendly letters still switch on, for the letters they hold.
   **The font lists** (plan audit 1, I1) are built by one pure piece, `languages/fonts.ts`, and nothing else
   spells a Noto family. It sets one custom property on the page's root, `--automata-letters`: `'Noto Sans'`,
   then `'Noto Sans JP'`, `'Noto Sans SC'` and `'Noto Sans KR'` with the language that is on first of the three; a
   change of language sets it again and touches nothing else. Its `fontList` turns each of the look's four lists
   (`title`, `main`, `plain`, `readable`; the default's or a theme file's own) into: the families the list names,
   in its order; then `var(--automata-letters)`; then the list's own tail from its first generic family on
   (`sans-serif`, `monospace`, `system-ui` and the like), or the default's device letters when it has none. So the
   default `title`, `main` and `plain` are Noto Sans, the language's letters, then the device's (the top contrast
   level, which shows `plain`, is in Noto Sans too); `readable` is `'OpenDyslexic'` first, as `hasFontFace` needs,
   then the same; and a theme's `"'Pixel', monospace"` is `'Pixel', var(--automata-letters), monospace`.
   `start.ts` hands the look through `fontList` on the two lines where it calls `lookOf`; `theme/default.ts` only
   loses the two old names; `look` gains no line. The top bar, the controls strip, "Tap to try" and the loading
   notice, which each name the device's letters themselves today, put `var(--automata-letters, 'Noto Sans')`
   before them in the line that is there. Unit cases for `fontList` on each of the default's four lists, on
   `"'Pixel', monospace"`, on a list with no generic family and on a list that is only `monospace`, and for the
   order of the three in each language. Only the `latin` file loads at start-up, behind the loading bar, as a
   game's own fonts do today (35,820 bytes as measured); `latin-ext` is registered with its range of letters, so
   the browser fetches it only when such a letter shows (plan audit 1, N2). A Japanese, Chinese or Korean file is never
   fetched at start-up unless that is the language the game starts in; it is fetched the first time its language
   is picked (before the question is answered, so the question itself is in the right letters when they arrive in
   time), each file once per visit, and stays for the rest of the visit. The font of the language that is on is
   named before the other two, so a letter three languages share is drawn the way the language on draws it. A
   letter outside a cut shows in the device's own letters. The journey reads, in the test game with its own two
   font imports gone, that the menu title's computed font names Noto Sans and `document.fonts` holds it loaded;
   counts 0 requests for any Japanese, Chinese or Korean file through start-up, the menu, the Language screen (its
   "日本語" row showing) and play in English; counts each Japanese file once on picking 日本語 and 0 on picking it
   a second time; reads that the computed font of a Japanese title names Noto Sans JP, and names it
   after the list's first family with the top contrast level on and again with the dyslexia-friendly letters on;
   and after a reload in
   Japanese counts each file once, at start-up. A tools test builds the template game with the starter's own
   build and reads what comes out: each font file and each of the four packs is a file of its own, and no file the
   page loads first holds a Japanese word of the shell's or a font's bytes. The shell's code reaches each font
   file and each pack through the package's own name (`@automataframework/shell/fonts/...` and
   `.../messages/...`, both added to the package's `exports`), which the shell's build already leaves outside, so
   the game's build writes each as a file of its own (plan audit 1, N1: the shell's library build would otherwise
   put every file it reaches by a path inside its one built file).
7. **Never a blank letter, never a wait.** After start-up the language changes at once whether or not its pack
   and its font have arrived; until the font has, and if it never does, the device's own letters show. No screen
   waits on either and no word is hidden while they load. A font that fails at start-up does not hold the game:
   the device's letters, one warning that names the file. The journey holds the font's and the pack's requests
   back with a route for 3 s, reads words on screen meanwhile (English for the shell's, the game's own in
   Japanese), then lets them go and reads the Japanese words, 0.5 s and 3 s apart. Core's and the tools' READMEs
   each say in a short section how a game adds one of the six languages: list it in `public/automata.json` and
   add `messages/<language>.json` with the game's own words; the menus' words and the letters come with the
   framework. A tools test follows those lines on the template game for `pt` and for `ja`, and `automata check`
   passes; with the words file left out it names the file.
8. **The Language screen with six languages.** Measured on the three sizes with all six listed, in each of them,
   at each text size and with the dyslexia-friendly letters on: every name is whole on one line, nothing
   overlaps, every row is at least 44 px tall, the list scrolls where it does not fit and its last row can be
   reached by touch, by keys and by pad, Back can be reached, and the question of criterion 1 shows its title, its
   count, its line and both buttons whole. Every screen of the test game is shot in Japanese and in Korean on the
   small phone at Normal text and read for a cut word or a blank box. Measured too in the short box (`REVIEW.md`:
   a page of 640 by 360 with the game's box 212 px tall), in English, Spanish, Portuguese and Japanese at Normal
   text: no word is cut, a word broken mid-word counts as cut (Japanese, Chinese and Korean may break between any
   two letters), both answers are in view, and at least one whole row of the list shows between the title and
   Back. Noto Sans is wider than the letters the test game showed before: every measure an existing journey makes
   passes as it is, or the screen's style is fixed; a measure is never loosened.

Unit S7-1, Framework. Menus that help (row 7-q):

9. **A screen remembers where you were.** When a screen opens another screen (Settings opens Controls), it keeps
   which of its parts had the focus. Coming back to it by Back (the button, Escape, B, the browser's Back) puts the
   focus on that part, not on its first. A screen reached any other way starts on its first part, as today:
   opened from play (pause), by a timeout, or forward from another screen. Play starting forgets every screen's
   place. If the part is gone or cannot be pressed when the screen comes back, the first part takes the focus. For
   keys and a pad only: a finger takes no focus, as today. Unit cases on the pure piece that keeps the places; the
   journey `menus-help.spec.ts` goes Settings, Controls, Back by keys and again by pad and reads the focus on
   Controls; then two levels deep (Settings, Accessibility, Colours, Back, Back) and reads Colours, then
   Accessibility; then pauses fresh from play and reads the first part.
10. **The mouse pointer gets out of the way.** In play, over the game's box, the pointer is hidden while the
    device in use is the keyboard or a pad, and after 3 s of a mouse that has not moved; it shows again the moment
    the mouse moves. It always shows on a screen, a question, the top bar and the controls strip, and while the
    `?debug` window is open. A pure piece with an injected clock has unit cases (hidden at 3 s and not at 2.999 s;
    shown on a move; hidden at once on a key; never on a screen). The journey reads the game box's computed
    `cursor` on the `computer` profile: `none` after a key press in play, not `none` after a mouse move, `none`
    again 3 s later (waited for, never slept), and not `none` on the pause screen.
11. **Play pauses when the window is left.** On a device with a mouse, when the game's window stops being the one
    in use (the window's `blur`) during play, the game pauses as the pause button would: the pause screen, nothing
    saved by it. Coming back does not resume by itself. It never happens on a touch device (there a hidden page
    already pauses and saves, unchanged), never outside play, and never while the `?debug` window is open. A game
    turns it off with `"pauseWhenAway": false` in its page file; `automata check` names any other value. The
    journey on the `computer` profile sends the window a `blur` in play and reads the pause screen and the game's
    tick standing still 0.5 s and 3 s apart; with the key off, the tick goes on; on `small-phone` a `blur` changes
    nothing.

Unit S7-1, Framework. The folded fixes (CB-p, 4-n):

12. **The hint before the first tap is true, and floats (CB-p; the owner's change to board 7).** Before the first
    screen, when a question will come first (turn your screen sideways, pick your language, the flashing-lights
    warning), the hint shows what a question shows ("Tap a button" on touch; Move and Choose by keys and by pad),
    whatever the game starts in. With no question first it shows what it shows today. And under "Tap to try" or
    "Click to try" the hint is drawn in a floating bar at the bottom middle of the game's box, over the dimmed
    picture, for the device in use, as mockup board 7 shows; the strip's own place keeps its size and shows no
    hint until the first press, so nothing jumps when the game starts, and from then on the strip is as it is
    today (D7). The bar is at least 44 px tall, whole inside the box at the three sizes and in the short box of
    criterion 8, covers no part of "Tap to try", and is read aloud with it. A unit case in the strip's `placeOf`
    cases for each of the three questions; the journey `controls-banner.spec.ts` gains: a game that starts in
    play, with touch held upright on `small-phone` and `tablet`, reads "Tap a button" in the bar under "Tap to
    try", and held sideways reads "Use the buttons on the screen"; the bar's box is measured; after the first tap
    the bar is gone and the strip shows its hints, and the game's box is the size it was.
13. **Four notes from step 4 (4-n).** N1: `letters.spec.ts` also reads the controls strip's computed font with the
    letters on. N2: `navigate.ts`'s `clock` option is either given by a test that uses it or taken out; no option
    is left that nothing passes. N3: on the small phone with the dyslexia-friendly letters on, in English and
    Spanish, each palette name on the Colours screen is on one line where the row is wide enough for it, measured
    (the row's height is one line's), and no name is cut; mockup board 8. N4: `access.spec.ts`'s list of screens
    includes Colours. N5 (added 2026-12-09T11:08Z from step 6's Gauntlet note, "a HUD chip's icon is read by its
    name"; taken under the owner's 04:55 UTC word, listed above): an `icon` chip of the HUD is read aloud as the
    item's own word in the language on and its value, never as the icon's own name; a unit case on `chipName`
    in `hud/chip.ts` (`tests/features/hud/chip.test.ts`) reads the chip's name in English and in Spanish. S7-1d
    owns `hud/Hud.svelte`, `hud/chip.ts` and `tests/features/hud/chip.test.ts`.
14. **The quality bar.** Every new word is in all six languages and follows a language change at once; each of
    1 to 13 that a person can see has a journey on the device matrix with a row in
    `docs/superpowers/features.md`. Lint, typecheck, the unit tests and the line budgets pass. The four edge
    cases under "Edge cases" each have their test. No existing journey step changes but those named, with why, in
    the pull request. The time from a press on a language to its words on screen is under 100 ms at the median of
    20 presses on the `computer` profile in CI, with the font and the pack already there (emulation evidence, not
    a phone's budget). Start-up in English fetches no more than the one `latin` font file beyond what it fetches
    today, counted by the journey.

Unit S7-2, Examples:

15. `examples/core/say-hello` is a small game on the framework's own stack: the square and the stars are Koota
    entities with `position2D`, the star count is in the store. It lists `en`, `es`, `pt`, `ja`, `zh` and `ko`;
    its own words are in `messages/<language>.json` for each (`automata check` passes); the menus' words and the
    letters come with the framework, and the example brings no font and no pack of its own (D5, D6). A unit test
    fails when a letter of the example's Japanese, Chinese or Korean words is not in the shell's letters file for
    that language. The README says that the example's Portuguese, Japanese, Chinese and Korean words were written
    by a machine and not checked by a native speaker, what the example shows, how a game adds a language, and its
    patterns, in the form of step 6's. It has the top bar and "Click to try"; "Pick your language" on a first
    visit; a menu with Play and Language; play with a HUD that counts stars under the word for them in the
    language on, and a greeting ("Hello! Collect the stars.") in the language on, drawn by the HUD, so it is in the
    shell's
    letters (`drawText2D` draws in the device's own, which this step does not change), with no letter a blank box;
    pause with Resume, Language and Main menu.
    Harness cases, each a row in the Examples feature map, on the three sizes: play is seen 0.5 s and 3.5 s apart
    and the square or the count changed; the menu title's computed font names Noto Sans; picking Español shows
    the question and its count lower 3 s later; Keep keeps Spanish on the HUD; picking 日本語 and waiting 10 s
    brings the language from before back; picking 日本語 and keeping it shows the HUD's word and the pause
    screen's words in Japanese, with the font's files and the pack each fetched once and not before; the same for
    한국어; a reload starts in the language kept; changing language from pause keeps the square where it was and
    the count as it was. The controls strip cases cover it, with the floating bar before the first tap. The pull
    request has its playable preview link. The other examples change their look with the new packages (Noto Sans
    where the device's letters were): S7-2 moves every example to the new versions, runs every example's harness
    cases, and puts each example's changed pictures on the screens page.

Unit S7-3, Site:

16. The examples list has a row for it after step 6's, shown as that row is (in preview builds only until the core
    batch goes live), with a test that the row is there and its frame loads.

The slice end (units SE-1 to SE-5):

17. As step 6's criterion 25: the walk's audit has one line per step of every journey the slice added or changed,
    each PASS with its evidence at a named commit, with a touch-only, a keyboard-only and a pad-only walk of the
    Language screen and its question; the design round's reviewer looked at every screenshot of the changed
    screens at the three sizes and its Important findings are fixed and looked at again; the owner got one screens
    page link and the steps for their own walk (on the iPad and the Mac), and their approval of each changed
    picture is a line under "Approved screens" in `history.md`; the retrospective's audit names every loop and
    each lesson's home, or says nothing was learned. D6 changes the look of every screen: the screens page shows
    each screen once, old letters beside new, and one approval line may name them all.

## Edge cases (`build`'s quality bar; each is settled by a test or a run, never by reading the code)

- **The person leaves mid-request.** Closing or reloading during the count: criterion 3's journey. Hiding the page
  during the count: the count is the clock's, not the frames', so 10 s after the pick the language is back whether
  or not the page was seen; the journey hides the page 2 s in, shows it 10 s later and reads the language from
  before and no question. Going Back during the count is the answer "back" (criterion 1). Picking a language and
  leaving the screen while its font or pack still loads: they arrive and are used from then on (criterion 7's
  journey leaves the Language screen with the route still held). Going back to the language from before while the
  new one's files still load: they finish, are kept for the visit, and change nothing on screen.
- **A slow or failed network.** A font that fails or never answers: the device's letters, one warning that names
  the file, nothing waits, and the next pick of that language tries once more (criterion 7, and a journey that
  aborts the request; the Latin file aborted at start-up still reaches the menu). A pack that fails: English for
  the shell's words, one warning, and the next pick tries again. After both are there, a language change uses no
  network: the journey goes offline and changes language three times with 0 requests.
- **The smallest phone.** Criteria 1, 8, 12 and 13 are measured on the small phone, upright and sideways, the
  question also at the biggest text size in Spanish and in Portuguese. Criterion 8 is measured as well at 640 by
  360 inside the Examples' 212 px game box (`REVIEW.md`), where a word broken mid-word is a cut word; the floating
  bar of criterion 12 is measured there too.
- **Safari's engine.** `FontFace` from a fetched file, a fetched pack and the count's timers differ there:
  `languages.spec.ts` runs on the `tablet` profile (an iPad on WebKit) in CI's browser job, named in the pull
  request, and `menus-help.spec.ts`'s focus cases with it. The pointer and the window's `blur` are a computer's:
  they run on `computer` (Chromium); the device matrix has no Safari on a computer, so those two on the Mac's
  Safari are in the owner's walk (SE-4), and until then "assumed to pass, not tested".

## Boundaries

- Not built: a font or a pack of the shell's words that a game brings for a language (a game's own fonts load as
  today, for every language; a seventh language shows the shell's English and the device's letters for what Noto
  Sans lacks); Chinese in traditional letters; letters beyond each cut (they show in the device's own); italics;
  right-to-left languages; plural forms beyond what Paraglide gives a game's own words; a language per player;
  picking a language from the address; dates and numbers in a language's form beyond what is there; translating a
  game's content files (step 9); a setting for the count's length or for hiding the pointer; pausing on a touch
  device's `blur`; the floating bar after the first tap (D7); Noto Sans in what a game draws itself with `drawText2D`,
  and on
  the plain error page that shows before the shell has started.
- Not changed: how a game writes its own words; the start-up "Pick your language" screen (no count there); the
  device's language as the first pick; core's manifest and a game's font assets; a theme file's own `fonts`; the
  manifest's `format`; the page file's `format`; saves, state hashes and replays (nothing of language is in the
  game's state). The loading bar's own word may show in English until the pack of the starting language is there.
- The starter and the shell's test game keep the languages they list. The starter gains nothing but its README's
  lines on adding a language (criterion 7). The Site's own pages do not change beyond the row: the Site's own
  fonts are not the shell's.
- The words of the four new packs are a machine's. A native speaker's check is not part of this step; a wrong
  word found later is a copy change (lane 1).
- Budget: S7-1 about 10 hours of builder time across its parts (the font changes every screen's measures), S7-2
  about 4, S7-3 about 1, the slice end about 5 across its threads. Overrun is twice that. Gauntlet rounds: 3
  (Settings), then stop and report.
- The font tools are fetched from npm by exact version when the script is run. If the builder's machine cannot
  reach them, S7-1b stops and tells the coordinator; it does not swap in another source or another tool.

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| S7-1 | Framework, lane 2 (`packages/shell/`, and READMEs and tests in `packages/core/` and `packages/tools/`); its `tests/golden/` moves, if any, are the ones D6 explains | this spec merged; step 6's retrospective pull request open, or nothing learned | the files under "Files, S7-1", shared out among four builder threads under "Building S7-1 in parallel" | criteria 1 to 14 | 1 to 14 |
| S7-2 | Examples, lane 2 (root `package.json`) | S7-1 merged and its `preview` packages on npm | `examples/core/say-hello/`, its harness cases and feature-map rows, the `@automataframework/*` versions | the example | 15 |
| S7-3 | Site, lane 2 (`src/`) | S7-2 merged and on the Examples preview Worker | the row in `src/examples/list.ts` and its test | the row | 16 |
| SE-1 | walk, a fresh thread (Opus 5.5, medium), never a builder | S7-1 to S7-3 merged and green | `audits/<date>-step-7-languages-e2e-walk.md` | every step PASS | 17 |
| SE-2 | design round, a fresh reviewer (Fable 5.2, medium); fixes by the unit's builder | S7-1 to S7-3 merged; runs beside SE-1 | its findings; the fixes in one pull request per repo touched | every screenshot checked, fixes looked at again | 17 |
| SE-3 | screens page (the coordinator) | SE-1 and SE-2 done | one link, grouped by flow, each screen at each size with its name and commit, old beside new | the owner has the link | 17 |
| SE-4 | the owner's walk | SE-3, and every step of SE-1 passing | steps written for the owner (iPad and Mac, on the preview links): pick Español and keep it, pick 日本語 and let it run out, read a menu in Japanese and in Korean, come back from Controls and see where the ring is, watch the arrow hide in play and click another window (also in the Mac's Safari) | the owner's word, and the "Approved screens" line | 17 |
| SE-5 | retrospective, a fresh thread (Opus 5.5, medium) | SE-1 and SE-2 each have their audit (`staged-path`, Slice end); it does not wait for SE-3 or SE-4 | `audits/<date>-step-7-languages-retrospective.md`; at most one rule-change pull request (lane 3, the owner's yes) | lessons homed, memory tidied, rules pruned | 17 |

S7-1 is one pull request, S7-2 one, S7-3 one. S7-2 and S7-3 are small and their approach is plain: each builder
writes its own short plan in its pull request body from criteria 15 and 16, following step 6's example
(`music-and-sounds`) and its Site row, with its repo's `this-repo` and `verify` skills. A changed picture in S7-1
goes on the screens page for the owner before that pull request merges (`visual-check`); the mockup's approval is
not a picture's approval. While the owner's word of 2026-12-09 04:55 UTC stands, the coordinator may take that
approval under it and writes the dated line under "Approvals taken while the owner sleeps". SE-3 is the whole
slice's page. The coordinator also moves the font line under "Decisions still in force" in `history.md` to D6
when S7-1 merges. Step 8 is planned while step 7 wraps up; step 8's build starts when SE-5's pull request is
open, or nothing was learned.

## Building S7-1 in parallel (owner, 2026-12-08 19:48 UTC and card 19:58 UTC: one shared branch)

S7-1 is cut into four parts that own different files, so no two threads write the same file. Each part is a
builder thread (Opus 5.5, medium). The slice ships as one branch and one pull request with one review. The rules
are step 5's and step 6's (`history.md`, Lessons: keep it): every part pushes to the one slice branch (the branch
of the first thread the coordinator starts, named in every later brief with the owner's answer of 2026-12-08 19:58
UTC, "All push to one shared branch", which is each thread's permission to push there); a part commits only files
it owns and names its part first in each commit's subject ("S7-1b: ..."); before each push it fetches the slice
branch and merges it in with a merge commit, never a rebase or a force-push, and a merge that is not clean means a
part wrote a file it does not own: it stops and tells the coordinator; each part keeps its four live-state lines in
its own file, `docs/superpowers/live/<slice branch>-<part>.md`, and deletes it in the commit where it reports. At
most 2 parts write at once: the slice lead takes one of the 3 code-writing places (`gauntlet`).

| Part | Starts | Owns (and nothing else) | Tasks | Its own check before it reports |
|---|---|---|---|---|
| S7-1a, the ground | at once | `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` (D3, D8); `settings/settings.ts` (`languageBefore`); `formats/formats.ts` (`pauseWhenAway` in the page file); `host/host.ts` (the members `changeLanguage` and `pauseWhenAway`) with their stand-in lines in `make-host/make-host.ts` and `start/start.ts`; `navigate/navigate.ts`'s new option `pauseWhenAway`, declared and unused; `start/api.ts` (the type of the test API's `languages()`); the first file of `packages/shell/src/features/languages/`; every word of the Words table in `packages/shell/messages/en.json` and `es.json`, and the files under `compiled/` their tool makes; `playwright.config.ts` (the two new journeys on `tablet` and `computer`) | S7-1.1 | the architecture test, the line budgets counted and compared with the table under "The shell's parts", typecheck, every shell unit test as before |
| S7-1b, the packs, the letters and the READMEs | at once, beside S7-1a: the font files first, then the packs once S7-1a has reported (they follow `en.json` as S7-1a leaves it), then the fonts once more if a pack uses a letter outside a cut | `packages/shell/messages/pt.json`, `ja.json`, `zh.json`, `ko.json` and their test `packages/shell/tests/features/words/packs.test.ts`; everything in `packages/shell/fonts/`, `packages/shell/scripts/make-fonts.mjs` and their test `packages/shell/tests/fonts.test.ts`; `packages/shell/README.md`, `packages/core/README.md`, `packages/tools/README.md`, the starter's README lines; the tools test of criterion 7's README walk | S7-1.2 | the packs test, the fonts test, the tools' unit tests, the `newcomer` journey, typecheck, the budgets |
| S7-1c, languages (owns the pull request) | when S7-1a has reported its checks green on the slice branch, beside S7-1b | the folder `packages/shell/src/features/languages/` after S7-1a's first file, and its tests; `words/words.ts` and its tests; `parts/parts.ts`, `parts/Dialog.svelte`; `make-host/make-host.ts` and `start/start.ts` after S7-1a's lines; the one font: `theme/default.ts`, the loading notice's line in `theme/classes.ts`, `top-bar/top-bar.ts`, `press-to-start/press-to-start.ts`, `packages/shell/package.json` (the two old font packages out, `fonts/` and `messages/` in what the package ships and in its `exports`), the shell's build file only if a pack or a font does not come out as a file of its own, the test game's `src/main.ts` (its two font imports out), and the tools test of criterion 6's built game; the journey `languages.spec.ts` with its feature-map rows and its fixture files; the style of any screen no other part owns whose measure the wider letters break | S7-1.3, S7-1.4, S7-1.5, S7-1.8 | everything in S7-1.8, on the slice branch with all four parts in |
| S7-1d, menus that help | when S7-1b has reported, beside S7-1c | `navigate/navigate.ts` after S7-1a's line, and its tests; everything under `play/` and its tests; everything under `controls-banner/` and its tests; `screens/List.svelte` (the pick's one call to `host.changeLanguage`, its first commit, and N3) and the Colours rows' styles; the journeys `menus-help.spec.ts`, and the new cases in `controls-banner.spec.ts`, `letters.spec.ts` and `access.spec.ts`, with their feature-map rows; `hud/Hud.svelte`, `hud/chip.ts` and `tests/features/hud/chip.test.ts` (N5) | S7-1.6, S7-1.7 | its unit tests; its journeys on the three profiles; the measures of criteria 9 to 13 |

- After S7-1a has reported, `make-host/make-host.ts` and `start/start.ts` are S7-1c's and `navigate/navigate.ts` is
  S7-1d's; `host/host.ts`, `start/api.ts`, `en.json`, `es.json`, `settings/settings.ts` and `formats/formats.ts`
  stay S7-1a's, and no later part edits them: a member, a word or a setting found missing goes to the coordinator,
  who has S7-1a's thread add it, and tells S7-1b so the four packs get the word too.
- This spec fixes what S7-1c reads from S7-1b: a pack is a plain file of the shell's word names at
  `packages/shell/messages/<language>.json`; the font files are in `packages/shell/fonts/` under the names in
  `fonts.json`, with the families "Noto Sans", "Noto Sans JP", "Noto Sans SC" and "Noto Sans KR". S7-1b pushes
  the font files first, so S7-1c has them when it reaches task S7-1.5, and S7-1c writes its loader against a
  two-word stand-in pack in its fixtures until the four packs are in.
- The wider letters may break a measure on a screen another part owns (the list of a screen, the strip). S7-1c
  switches the font and runs every journey; a break in a file S7-1d owns goes to S7-1d through the coordinator.
- The pick's call (plan audit 1, I2): `screens/List.svelte` is S7-1d's, so S7-1d changes its line 59 to
  `host.changeLanguage(code)` in its first commit. S7-1a's stand-in sets the language as today, so that commit is
  safe before the keeper is there; S7-1c's keeper in `make-host.ts` then decides whether to ask. The strip's two
  font lines in `ControlsBanner.svelte` are S7-1d's too; every other font line is S7-1c's.
- S7-1d needs nothing from `start/start.ts` or `make-host/make-host.ts` beyond S7-1a's lines: the window's `blur`
  and the pointer are listened to inside `navigate` and `play`, which already hold the page's root and the stage,
  and the floating bar is the strip's own.
- `docs/superpowers/features.md` is the one file two parts add rows to, each at the end of a different section, so
  their lines never meet: S7-1c at the end of "The page around the game", S7-1d at the end of "Playing through the
  shell". S7-1b's rows ("Making a game") go to S7-1c, who adds them with its own.
- A part that finds it must change a file another part owns stops and tells the coordinator; it does not edit it.
- The coordinator starts S7-1a and S7-1b together, S7-1c when S7-1a reports, and S7-1d when S7-1b reports. S7-1c
  opens the draft pull request from the slice branch when it starts, and is the one thread that marks it ready,
  answers the review and queues the merge; it also checks that no live-state file is left. Fixes after the review
  go to the part that owns the file. The one reviewer (Fable 5.2, medium) reads the whole pull request once, after
  S7-1c reports with all four parts in. When builders report done, the coordinator starts the critics and the
  review the lead's brief names without waiting to be asked (the lead cannot start threads).

## The Gauntlet (`gauntlet`; the coordinator fills the two blanks and starts the lead; the slice's first step)

- `[GOAL]`: "A language change that asks 'Keep it?' and goes back by itself, the framework's own words in six
  languages and one font, Noto Sans, for all of them, with a language's words and letters fetched only when it
  is picked, menus that remember where you were, a pointer that hides in play, a pause when the window is left,
  a hint that floats before the first tap, five small faults fixed, and the example `say-hello` in six languages,
  as `docs/superpowers/specs/2026-12-09-step-7-languages-design.md` says."
- `[OPTIONAL REFERENCES]`: D4: the spec's criteria and the mockup,
  https://claude.ai/artifact/1s8zkHn2rR3F1C9K5ZuTru; no other game.
- The line that travels with the lead: "Stop after 3 rounds and report the bar reached, the evidence and what is
  left."
- The lead (Fable 5.2, medium) only reads. It splits each unit into the smallest pieces that can be judged alone
  and writes each builder's and critic's brief; the coordinator starts them (Opus 5.5, medium) as threads, at
  most 5 at once and 3 writing, the lead among the 3. This spec fixes what each unit and part owns and the
  criteria; how a part is cut finer is the lead's call, inside that part's files only.
- A critic is not the review. Each lane 2 pull request still gets its one fresh reviewer (Fable 5.2, medium)
  after the Gauntlet's last round, and a fix nobody judged never passes. A critic of the Portuguese, Japanese,
  Chinese and Korean screens judges that no letter is a blank box and nothing is cut; whether the words read
  well to a native speaker is nobody's to judge here, and the shell's README says so.

## The shell's parts (D3 and D8; `packages/shell/tests/parts.ts`)

Counted at 71ee36f; "after step 6" adds what step 6's spec plans (its parts `sound`, `touch` and `controls`, and
`pieces` at 1210 by the owner's card of 2026-12-09 04:35 UTC). S7-1a counts again on the slice branch first. The
packs, the font files and the font script are under `packages/shell/messages/`, `fonts/` and `scripts/`, outside
`src`, and are not counted; nor is a style sheet.

| Part | Features, in layer order | Lines after step 6, about | After step 7, about | Budget |
|---|---|---|---|---|
| `base` | formats, words, bus, settings | 756 | 773 (the page file's key 2, the setting 3, the pack in the lookup 12) | 800 |
| `look` | theme | 550 | 550 (no line is added: the two old font names go from lines that are there, the loading notice's font changes in its own line, and the font lists are built in `languages`) | 550 |
| `pieces` | parts, loading, error, host, hud, frame-counter, startup | 686 | 699 (the question's count and its second button's own words 10, the host's members 3) | 750 |
| `banner` (new, D8) | controls-banner | 495 | 513 (a question first 6, the floating bar 12) | 550 |
| `languages` (new, D3) | languages | 0 | 135 (the keeper 45; the packs and fonts asked for when picked, and the Latin letters at start-up, 65; the font lists 25) | 200 |
| `screens` | screens | 833 | 836 | 850 |
| `play` | play | 272 | 300 (the pointer) | 350 |
| `navigate` (new, D3) | navigate | 377 | 401 (the places kept 18, the window left 8, the option of N2 out 2) | 450 |
| `facade` | make-host | 202 | 215 (S7-1a's stand-in 2, S7-1c's wiring 11) | 250 |
| `start` | start | 688 | 694 (S7-1a's 3: the page file's key handed on 1, the test API's type 2; S7-1c's 3 at most, the rest of its wiring being in `make-host`) | 700 |

In the layer list of `tests/architecture.test.ts`, `languages` goes after `controls-banner` and before
`touch-controls`: it imports only `formats`, `words`, `settings` and the `Dialog` type of `parts`, all below it,
and its importers are `make-host` and `start`, above it. The first test's name, which spells the list out, changes
with it. `controls-banner` is the last feature of `pieces`, and `play` and `navigate` are neighbours, so neither
split moves a file. The parts not in the table gain no line. `start` has about 6 lines of room after its 6 (S7-1a's
9 lines are 3 in `host.ts`, 2 in `make-host.ts`, 3 in `start`, 1 in `navigate.ts`; S7-1.1's count says at once if
`start` has less room than S7-1c's 3 need), and `look` has none: a part that would pass its budget is a new card
naming the part, never a quiet move of lines. The
budgets in all go from 8660 to 9100 (200 for `languages`, 150 from the `play` split, 90 from the `pieces` split).
Core and the tools gain no counted line: their READMEs and tests change, not their `src`.

## Reaches (Graphify at 71ee36f, which is `main`, and where it holds no edge, a search of the files, named)

- Shell `words/words.ts` `createWords`: called by `start/start.ts` `begin()` (line 180) and
  `tests/features/words/words.test.ts` (Graphify). `words/plugin.ts` is not changed: a game's own words compile
  as today.
- Shell `theme/default.ts` (the two font names; `lookOf`'s callers, which test the fonts, are `begin()`,
  `default.test.ts`, `palettes.test.ts` and `player-colours.test.ts`, Graphify) and `theme/css.ts`
  `registerFonts`, whose one caller is `begin()` (line 186) (Graphify). The device's letters are spelled in
  `top-bar/top-bar.ts` line 31, `press-to-start/press-to-start.ts` line 8, `ControlsBanner.svelte` lines 154 and
  275 and `theme/classes.ts` line 107 (search); `hasFontFace` beside it reads the page's fonts for the
  dyslexia-friendly letters, which
  must still be found. The top bar names its font itself (search): it changes with the theme's. Every screen,
  the strip, the HUD and the loading bar are drawn in the theme's fonts, so every picture of the shell changes.
- The shell's test game, `packages/shell/tests/fixtures/test-game/src/main.ts`: the one place the two old font
  packages are imported (search); `packages/shell/package.json` lists them under `devDependencies`.
- Shell `settings/settings.ts` `Settings`: read across the shell; a new key reaches `settings.test.ts`,
  `presets.ts` (`languageBefore` joins no preset) and `formats.ts`'s list of settings a screen file may name (it
  is not added there: no screen sets it).
- Shell `parts/parts.ts` `Dialog`: used by `startup/startup.ts` (`askFlashing`), `navigate/navigate.ts`
  (`askFirst`), `Dialog.svelte`, `controls-banner` (a dialog is a question's place) and the narrator; its
  journeys are `menus`, `saves`, `save-cards`, `back`.
- Shell `screens/List.svelte`: `host.set('language', code)` at line 59 is the one place a screen sets the
  language (search); the start-up screen uses the same list, so the keeper is told which screen it is on.
- Shell `navigate/navigate.ts` `createNavigator`: its one caller is `begin()`; `focusScreen`, `show` and `hidden`
  are inside it (`hidden` is called from `start.ts` line 447). `flow.depth()` and `flow.send('back')` say when a
  move is a way back.
- Shell `play/session.ts`: its one caller is `begin()`; it holds the stage's canvas and the input reader
  (`lastUsed`).
- Shell `controls-banner/hints.ts` `placeOf`: called by `controls-banner.ts` (line 51 on) and its unit tests; the
  `startsInPlay` case at line 38 is CB-p's. The strip is drawn by the feature's own Svelte file, where the
  floating bar goes.
- `tests/parts.ts` is read by `tests/architecture.test.ts` and `scripts/check-line-budgets.ts`.
- `playwright.config.ts`: `languages` and `menus-help` join the `tablet` and `computer` lists (`small-phone` runs
  every spec already). Its readers: `scripts/select-browser-tests.ts` and
  `tests/scripts/select-browser-tests.test.ts`, which must pass as they are.
- The starter template: only its README (`REVIEW.md`'s lesson applies all the same: the builder lists and runs
  every reader of the template, `scripts/check-line-budgets.ts`, `packages/tools/tests/lib/tools.ts`
  `templateGame`, the tools' `newcomer` journey, `automata check`, the layout test). Its built game changes: it
  now carries the shell's font files and packs, which criterion 6's tools test reads.
- Outside this repo: every example's look (S7-2), and `history.md`'s font line under "Decisions still in force"
  (the coordinator's).
- Journeys reached: every journey of the shell, since each one's screen is drawn in the new letters; those that
  measure a box or read a font are the likely ones to move: `letters`, `settings`, `access`, `palettes`, `menus`,
  `top-bar`, `controls-banner`, `page`, `saves`, `save-cards`; and the tools' `newcomer` journey. Screens
  reached: all of them, with Language, its question and the first frame under "Tap to try" changed in what they
  show.

## Global constraints

- Owner rules: full words in names; a `2D` or `3D` ending only for a thing with both forms (`position2D` in the
  example; nothing new in core or the shell has two forms); config in `config/`, content in `content/`,
  `screens/` only for screens; examples use Koota and the store, with the top bar and "Click to try"; a mockup
  before any new screen or control is built (D1); no caption unless truly needed (the pointer and the focus
  explain nothing on screen); every pull request carries its playable preview link; touch first: the question is
  built and shot on the small phone first; plain words a drunk grandma could use; a browser test taps a key (down
  and up) and never holds one across frames on a screen (`REVIEW.md`); a new or changed check names the change
  that turned it red (`REVIEW.md`).
- No package gains a dependency; the shell loses two `devDependencies`. The font script's tools are fetched by
  exact version into a folder outside the repo when it is run by hand, never in CI and never at install.
- DRY and KISS (owner, 2026-12-09 05:17 UTC, a standing rule for every planner and builder). Here: one loader
  for packs and fonts (`languages/fetch.ts`), never one each; one builder of the font lists
  (`languages/fonts.ts`), and no other file spells a Noto family; the question is the shell's own `Dialog`, not a
  new card; the keeper's and the pointer's clocks are handed in the same way as each other (an option that gives the
  time); the
  device's letters are spelled where they are today and nowhere new; the places a screen remembers are one small
  map, not a history; and a builder who finds a second copy of something this step touches folds it into the
  first or says why not in the pull request.
- Patterns, named in each pull request and in the example's README; one that does not fit is dropped with a line
  saying why, never forced in:
  - **Design:** **Proxy** (the pack and the font of a language stand behind one piece that fetches them when
    first asked and answers with what is there until then); **Strategy** (where a word comes from: the game's
    words, a pack, the shell's built-in words, chosen by data); **State** (the keeper: asking, kept, gone back);
    **Memento** in its small form (`languageBefore`, and each screen's place kept and given back); **Observer**
    (everything that shows words hears the language setting); **dependency injection** (the clock of the keeper
    and of the pointer).
  - **Architecture:** **plugin** (a language is a pack of plain files, found by its name); **layered** (the
    shell's parts; `languages` below the screens); **validation at the boundary** (the packs test against
    English; the fonts test against `fonts.json`; the page file's schema); **convention over configuration** (a
    file's place and name say what it is).
  - **Game** (gameprogrammingpatterns.com): **State** (above); **Dirty Flag** in its small form (the focus a
    screen still waits for, as today, now with a place to go). The roadmap names no game pattern for this step and
    none is forced in.
- Pure logic lives in `.ts` files with unit tests; Svelte files draw. One job per file.
- A change does not edit its own check: a changed or deleted journey step is named, with why, in the pull request.

## Files, S7-1 (line counts are estimates of what is added)

| File | Part | Change | Lines |
|---|---|---|---|
| `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` | a | the parts and the layer order above (D3, D8), and the first test's name | 12 |
| `packages/shell/src/features/settings/settings.ts` | a | `languageBefore` (a language code or none), read at start | 3 |
| `packages/shell/src/features/formats/formats.ts` | a | `pauseWhenAway`, optional, in the page file | 2 |
| `packages/shell/src/features/host/host.ts`, `make-host/make-host.ts`, `start/start.ts`, `navigate/navigate.ts`, `start/api.ts` | a | `changeLanguage` on `Host` with a stand-in that only sets the setting; `pauseWhenAway` handed from the page file to the navigator, unused; the type of the test API's `languages()` (the fonts and packs fetched, and the count showing) | 9 |
| `packages/shell/messages/en.json`, `es.json`, `compiled/` | a | the words below | data |
| `playwright.config.ts` | a | `languages` and `menus-help` join the `tablet` and `computer` lists | 2 |
| `packages/shell/messages/pt.json`, `ja.json`, `zh.json`, `ko.json`; `tests/features/words/packs.test.ts` | b | the shell's every word in the four new languages, and the test of criterion 4 | data |
| `packages/shell/fonts/` (the Latin files, two files each for `ja`, `zh`, `ko`, `OFL.txt`, `letters-<language>.txt`, `fonts.json`); `packages/shell/scripts/make-fonts.mjs`; `packages/shell/tests/fonts.test.ts` | b | the font files of criterion 6, the script that made them, and their test | data |
| `packages/core/README.md`, `packages/tools/README.md`, `packages/shell/README.md`, the starter's README; the tools test of the README's lines | b | adding a language; the six, who wrote four of them, the font, its licence and its measured sizes | words |
| `packages/shell/src/features/languages/keep.ts` (new) | c | the keeper: the change, the count, the two answers, `languageBefore` | 45 |
| `packages/shell/src/features/languages/fetch.ts` (new) | c | a language's pack and font files, asked for once when picked; what is there until then; the Latin letters at start-up; the picked language's font named first | 65 |
| `packages/shell/src/features/languages/fonts.ts` (new) | c | the one builder of the font lists: `--automata-letters` for the language on, and `fontList` | 25 |
| `packages/shell/src/features/words/words.ts` | c | a pack in the lookup, with `{name}`; a word in a named language | 12 |
| `packages/shell/src/features/parts/parts.ts`, `parts/Dialog.svelte` | c | a question may show a count and may give a button its words ready-made | 10 |
| `packages/shell/src/features/make-host/make-host.ts`, `start/start.ts` | c | `changeLanguage` goes through the keeper; the pack and the font of the starting language behind the loading bar; the test API | 14 |
| `packages/shell/src/features/theme/default.ts`, `theme/classes.ts` (the loading notice's line), `top-bar/top-bar.ts`, `press-to-start/press-to-start.ts` | c | the two old font names out; `var(--automata-letters, 'Noto Sans')` before the device's letters, each in the line that is there | 0 |
| `packages/shell/package.json`, the test game's `src/main.ts`, the tools test of the built game | c | the two old font packages out; `fonts/` and `messages/` shipped; each pack and font a file of its own in a built game | 0 |
| `packages/shell/src/features/navigate/navigate.ts` | d | each screen's place kept and given back; the window left; N2 | 24 |
| `packages/shell/src/features/play/pointer.ts` (new), `play/session.ts` | d | when the pointer shows; the game box's `cursor` | 28 |
| `packages/shell/src/features/controls-banner/hints.ts`, `controls-banner.ts`, `ControlsBanner.svelte` | d | a question first (CB-p); the floating bar before the first press; the strip's two font lines name `var(--automata-letters, 'Noto Sans')` first | 18 |
| `packages/shell/src/features/screens/List.svelte` or its style sheet | d | the pick calls `host.changeLanguage(code)` (line 59, a changed line); palette names on one line where they fit (N3) | 0 to 3 |

## Words (the builder keeps the message files' own spelling and adds any small word in the same plain style)

| Use | Name | English | Spanish |
|---|---|---|---|
| The question's title | `keepLanguage` | Keep {language}? | ¿Seguir en {language}? |
| Its line | `keepLanguageBody` | If you do not choose, the game goes back to {before}. | Si no eliges, el juego vuelve a {before}. |
| Its main button | `keepLanguageYes` | Keep {language} | Seguir en {language} |
| Its other button, shown in the language from before | `keepLanguageBack` | Back to {before} | Volver a {before} |
| The count, read aloud once | `secondsLeft` | {seconds} seconds | {seconds} segundos |

S7-1b writes these five and every other word of `en.json` in Portuguese, Japanese, Chinese and Korean, in the same
plain style: short, the everyday word a game on that language's phones uses for it (設定 for Settings, 戻る for
Back), never a word-for-word carry of an English turn of phrase. The example's own words, in its six languages:
its name "Say hello", "Play", "Stars", "Hello! Collect the stars.".

## Review focus

- The start-up "Pick your language" screen asks no "Keep it?"; every other change of language does.
- The way back is always there: the other button is in the language from before, and Escape, B, the browser's
  Back, the count and a reload all go back (criteria 1 and 3).
- Nothing waits on a font or a pack, and nothing is fetched for a language nobody picked: not by the Language
  list's rows, and not by a style sheet's font rule that a browser would follow by itself (5, 6, 7).
- A game's own theme fonts still draw every letter they hold; the dyslexia-friendly letters still switch on;
  with either of them, or the top contrast level, Japanese is still in Noto Sans JP. No file but
  `languages/fonts.ts` spells a Noto family, and one loader fetches both packs and fonts (DRY).
- The font files are the ones `fonts.json` names, the licence text is beside them, and no package gained a
  dependency for them.
- A measure that moved because the letters are wider was fixed in the screen, never loosened in the test (8).
- The keeper, the pointer piece and the places piece are pure: no `Date`, no timers of their own, no DOM.
- A screen opened fresh never lands on a remembered place (9); a finger never gets a focus ring.
- Pausing when the window is left saves nothing and never happens on touch (11).
- The floating bar shows only before the first press, and the game's box does not change size when it goes (12).
- The parts table and the layer list agree; `languages` imports nothing above it.
- Every changed or removed journey step is named in the pull request; every changed picture is on the screens
  page; the `tablet` (WebKit) run of `languages.spec.ts` is named.

## Plan, S7-1 (test first; each task ends with its checks run through `check.mjs` and a commit with `Checked:`)

- [ ] **S7-1.1 The ground (a).** Count the parts on the slice branch with `bun scripts/check-line-budgets.ts` and
  compare with the table; a part with less room than the table needs is told to the coordinator as a card before
  S7-1c and S7-1d start. Change `parts.ts` and the layer list as D3 and D8 say (an empty `languages` folder
  cannot be in the list: the folder's first file, a one-line `languages.ts` that S7-1c fills, comes with it). Add
  `languageBefore` with its unit cases (none at first; a code kept; anything not a listed language dropped at
  start); `pauseWhenAway` in the page file with its cases (absent reads true; `false` kept; `"no"` named with its
  file and line); the host's two members with stand-ins; the words; the two journeys in the two profile lists.
  Check: the architecture test, the budgets, typecheck, and every shell unit test as before.
- [ ] **S7-1.2 The letters, the packs and the READMEs (b).** First the fonts test, failing (no files). Write
  `make-fonts.mjs`: it fetches its tool and its sources by the exact versions under "Tech stack" into a folder
  outside the repo, builds each language's list of letters (the three standard lists come from Node's
  own text decoders for those encodings, so nothing else is downloaded), cuts the two weights, copies the two
  Latin files and `OFL.txt`, and writes the letters files and `fonts.json`. Run it once by hand; commit what it
  made; say the measured sizes to the coordinator at once (a language over 1,200,000 bytes is told to the owner as
  a fact, over 1,500,000 is a card). Then, once S7-1a has reported: the packs test failing, the four packs, and
  the script once more if a pack's letter is outside a cut. Then the READMEs and the tools test that follows
  their lines.
- [ ] **S7-1.3 The outer journey, failing (c).** New `packages/shell/tests/journeys/languages.spec.ts` with its
  feature-map rows: criteria 1, 3, 5, 6, 7 and 8, the edge cases (hidden mid-count, held files, a failed font, a
  failed pack, offline), criterion 14's time and its count of what start-up fetches. The test game keeps its two
  languages: the journey hands the page a copy of the manifest that lists all six and the game's own words for
  the four new ones from `tests/fixtures/`. Confirm each case fails because the part is not there.
- [ ] **S7-1.4 The keeper and the question (c).** Unit tests first for `keep.ts` (criterion 1's cases, criterion
  2's words for the narrator, criterion 3's start). Then the dialog's count and ready-made button words, the
  keeper, `changeLanguage` in `make-host.ts`, which asks only once the start-up questions are done (a unit case
  for before and after). Small phone first.
- [ ] **S7-1.5 One font, and packs and letters when picked (c).** Unit tests first for `fetch.ts` (asked once;
  what is there until then; a failure warns once and may be tried again), for `fonts.ts` (criterion 6's cases
  for `fontList` and the order of the three) and for the lookup order in `words.ts`. Then the theme's two old
  names out, the look handed through `fontList` in `start.ts`, the font lines of the top bar, "Tap to try" and
  the loading notice, the `latin` file at start-up and `latin-ext` registered with its range, the package's
  `exports`,
  the test game's two imports and the two packages out, and the tools test of the built game. Then run every
  journey of the shell: each measure that moved is fixed in its screen, or sent to its owner through the
  coordinator; each golden that moved is listed for the screens page.
- [ ] **S7-1.6 Menus that help (d).** First, in a commit of its own, the Language list's pick calls
  `host.changeLanguage(code)` (`List.svelte` line 59), with the screens' unit test that reads the call. Then the
  journey `menus-help.spec.ts` first, failing: criteria 9, 10 and 11.
  Unit tests for the places piece and `pointer.ts`. Then `navigate.ts` and `play/`.
- [ ] **S7-1.7 The folded fixes and the floating bar (d).** For each of criteria 12 and 13: the failing case
  first, then the fix. The strip's two font lines name `var(--automata-letters, 'Noto Sans')` first, read by N1's
  case in `letters.spec.ts`.
- [ ] **S7-1.8 Finish (c).** Both new journeys pass on the device matrix; every journey of the shell and the
  tools' `newcomer` journey pass; `verify` drives new game, Settings, Language, a pick kept, a pick left to run
  out, a reload mid-count, Japanese and Korean kept, then Controls and Back, then play with the mouse still and a
  click away; shots of every screen at the three sizes in English, and of the question and the Language screen in
  all six, for the screens page, old beside new, and play 0.5 s and 3.5 s apart; lint, typecheck, unit tests,
  budgets; the pull request body (Lane, Acceptance criteria, Reaches, patterns, changed journey steps, the
  `tablet` WebKit runs named, the fonts' measured sizes); the review.

## Calls made in writing (each is the planner's, and the owner may overrule any)

- The second button is written in the language the player came from. A person who picked a language they cannot
  read can still read the way home; the mockup shows it.
- The count is 10 s by the clock, not by frames, so a hidden page still goes back on time.
- "Only when picked" is read as: picked now, or the language the game starts in. A player who kept Japanese gets
  its pack and its font at start-up, behind the loading bar.
- The Language list's "日本語", "中文" and "한국어" rows are in the device's own letters for a player who has
  picked none of them: fetching about 1 MB to draw three words would undo "only when picked". Once a language's
  font is there it draws those rows for the rest of the visit.
- "Everyday letters" are each country's own first standard list (JIS X 0208 level 1, GB 2312 level 1, KS X 1001's
  Hangul): long-standing, public, and made for exactly this. Two weights, 400 and 700, because the shell's titles
  are bold and a faked bold reads badly in these letters. The limits in criterion 6 are ceilings, not measures:
  S7-1b measures first and says the true sizes.
- A theme's font list keeps its own tail: `'Pixel', monospace` still ends in `monospace`, with the framework's
  letters between the two. A browser never looks past a generic family, so Noto Sans has to sit before it.
- Chinese measured 1,291,704 bytes for its two weights (plan audit 1), over the 1,200,000 the owner was told
  about ("about 1 MB") and under the ceiling. The owner is told the measured sizes as a fact; nothing is cut
  further without their word.
- The Latin letters are Noto Sans's `latin` and `latin-ext` ranges, which cover English, Spanish and Portuguese
  and most of Europe's languages besides. Only `latin` loads up front; the six languages need nothing else. Greek,
  Cyrillic and the rest of Noto Sans are not shipped: no language
  the framework has words for needs them, and a game that does brings its own font as today.
- The font files are kept in git and made by a script run by hand, with its tools fetched by exact version: no
  package gains a dependency, CI downloads nothing new, and anyone can make the same files again.
- The roadmap's "Proxy (words loaded when needed)" is the four packs and the three languages' letters. A game's
  own words, and the shell's English and Spanish, stay in the game's build as today: Paraglide puts every
  language of a word in one function, and they are small (the shell's two files are about 17,000 bytes together).
- A pack is plain JSON with `{name}`, not a Paraglide project: the shell's words take only names, never plurals.
- A game can no longer bring the shell's words or a per-language font for a language of its own choosing; the
  first draft had both, and the owner's D2 and D6 made them unneeded. A game's own fonts still load as today.
- Pausing when the window is left makes no save; the hidden page still does. A window left is often for a moment.
- The pointer hides only over the game's box in play. Over the strip and the top bar it is needed.
- The test game stays at two languages, so no journey of today gains a row; the other four come from a fixture
  the new journey hands the page.

## Self-review

- Every queue row is covered: 7 (criteria 15, 16), 7-t part 16 (1 to 3) and part 35 (5 to 7, widened by D2 and D6
  to six languages and one font, 4 and 8), 7-q (a) 9, (b) 10, (c) 11, CB-p (12, with the owner's floating bar),
  4-n N1 to N4 (13), and the slice end (17).
- Every owner answer has its home: D1 the mockup and the boards named in criteria 8, 12 and 13; D2 criteria 4 and
  5; D3 and D8 the parts table; D4 the Gauntlet; D5 and D6 criterion 6 and 15; D7 criterion 12.
- Every criterion names a check a program can run; 1, 8, 12 and 13 also give the reviewer pictures; 17 names
  files.
- No part owns a file another owns; where a file changes hands (S7-1a's stand-in lines and first file) the order
  is fixed; the three repos do not share a file.
- The four edge cases each have a test, named under "Edge cases".
- The lessons whose trigger this work matches are carried: every open choice asked back to back with one spec
  pull request and one audit round; parts by the files they own on one branch; the 640 by 360 page with a 212 px
  box; keys tapped, not held; a new check names what turned it red; a changed template's readers listed; the
  coordinator starts the critics when builders report.
- Plan audit 1 (`audits/2026-12-09-step-7-languages-1-plan-audit.md`, "95ee89b FAIL: 3 important") is answered:
  I1 the font lists (criterion 6, `languages/fonts.ts`, the parts and Files tables, task S7-1.5); I2 the pick's
  call (criterion 1, S7-1d's row and task S7-1.6); I3 DRY and KISS (Global constraints); N1 to N5 (the package's
  own name, `latin-ext` not loaded up front, `lookOf`'s callers, the greeting on the HUD, `start`'s lines split).
- Open: no product decision. Three risks are named where they bite: the font sizes in the build may differ a
  little from the audit's measure (criterion 6's ceilings hold either way, task S7-1.2); how a built game carries
  the packs and fonts as files of their own is planned through the package's own name and proved by the tools
  test; and the wider letters may
  move measures on screens of every part (criterion 8, task S7-1.5, the 10 hour budget).
