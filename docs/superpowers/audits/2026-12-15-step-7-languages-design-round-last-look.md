# Step 7 Languages: design round, last look (slice-end row 7-d)

- Current task: the last look of step 7's design round, written 2026-12-15 11:33 UTC (Fable 5.2, medium).
- Last commit: this file only, on `claude/project-thread-ninv5y`, cut from `fb989d1`.
- Next step: a builder fixes F3 in `packages/shell`; this reviewer's thread rechecks only that fix.
- Open decisions: none of the reviewer's. One look for the owner under "For the owner".

**fb989d1 FAIL: 1 important**

The first look's two findings are both fixed: F1 PASS at Framework `fb989d1`, F2 PASS at Examples `63ab3d9` (draft
#82). The one Important left, F3, is new to an audit: the first look's reviewer saw it and wrote no finding.

## What was judged

| Repo | Commit | Where it was looked at |
| --- | --- | --- |
| Framework | `fb989d1` (main; every CI job green at it, listed below) | the test game on the Framework preview |
| Examples | `63ab3d9` (draft #82, pins `@automataframework/*` at `0.0.1-preview.183.sha-b52a409`) | `say-hello` on #82's preview |
| Framework | `3051df5` on `df27703` (#189's preview, from before step 7) | one measure, to date candidate 2 |

`git diff b52a409 fb989d1 -- packages apps` is empty, so main's test game and the example's pinned packages are the
same shell. The Framework preview was redeployed at 11:26 UTC, during the shots, by #204 (docs only).

The first look: `2026-12-09-step-7-languages-design-round.md`, "03d8861 FAIL: 2 important" (`b71333d` on
`claude/project-thread-smht6b`). Bar: the same as the first look's, with `REVIEW.md` lesson 4 (a shell question is
measured in a real example's 212 px box at Normal and Bigger text 2, with dyslexia letters, in English and Spanish).

Sizes: small phone upright 360 by 640, sideways 640 by 360 (in the example the game's box is 640 by 212), a 640 by
212 page for the test game, tablet 1080 by 810, computer 1280 by 720. Text: Normal, Bigger text 2, dyslexia letters.
Languages: English and Spanish everywhere, and Japanese in the example's 212 px box.

Limits, said plainly:

- Chromium only; this container has no WebKit.
- "Say hello" ships no dyslexia letters (it brings no font, spec D6), so its dyslexia runs draw Noto Sans (the logs
  say `readable: false`). The dyslexia measures in a 212 px box are the test game's, on a 640 by 212 page.
- The controls strip is not on the Framework preview's test game, so candidate 4 was measured in the example only.
- Every one of the 873 shots has its measures in a log. 7 pictures were opened by eye: each finding's and each
  recheck's. The findings come from both.
- Graphify (index at `fb989d1`) gave `Dialog.svelte`'s neighbours: `Shell.svelte` is its one reader.

## Pictures

`/mnt/project-files/step-7-slice-end/design-round/last-look/`: 874 pictures and 57 logs
(`log-<surface>-<size>-<lang>-<text>.json`), shot 11:22 to 11:29 UTC. Names:
`<surface>-<size>-<lang>-<text>-NN-<screen>.png`, surface `game` (Framework main) or `ex` (Examples #82). Each run:
start-up, "Pick your language", the menu, the Language screen, both Keep questions (each twice, 3 s apart), the
Colours screen (test game), play at 0.5 s and 3.5 s, pause and the Leave question. `walk/` holds the walk rerun's 13
pictures. The scripts are beside them (`shoot.cjs`, `run.cjs`, `facts.cjs`, `chips.cjs`, `walk.cjs`).

Boxes below are `[left, top, width, height]` in pixels; "band" is the visible part of the card or list.

## The first look's findings

### F1: fixed (PASS)

The Keep question at Bigger text 2 in a 212 px box. On the test game's 640 by 212 page, both answers are whole in
English and Spanish at all three text settings: at Bigger 2 the English question's answers are `[68,135,249,44]` and
`[323,135,249,44]` (they were 77 px tall and 15 px under the fade), the Spanish one's `[68,121,249,44]`; with
dyslexia letters `[126,124,191,48]` (`game-box-es-bigger2-06-keep-en.png`, `game-box-*-0[68]-keep-*.png`).

### F2: fixed (PASS at `63ab3d9`)

The example on the new shell. In the example's real 212 px box (640 by 360 page), the question shows its title,
count, line and both answers whole in English, Spanish and Japanese, at Normal, Bigger 2 and the dyslexia setting:
18 of 18 shots (`ex-sideways-*-0[57]-keep-*.png`). Japanese at Bigger 2, which could not be pressed before, has
answers `[68,164,249,62]` and `[323,164,249,62]` inside the box (`ex-sideways-ja-bigger2-07-keep-ja.png`).

Across all 57 runs: 327 shots of a question (Keep, Leave, flashing lights, turn your screen), none with a part
outside its card or under its fade, no word broken mid-word, no ellipsis. The count dropped between the two looks in
all 114 pairs.

### The walk's FAIL 2 journey: passes

`node walk.cjs ex touch sideways en` on #82's preview: 25 of 25 steps PASS, the Keep question's steps included
("title, count, line and both answers whole in the box, no word cut"; count 10 to 7; the 日本語 and 한국어 questions
whole). Play looked at twice: tick 31 to 215.

## The five candidates

### F3 (candidate 1): confirmed

- UNIT: `packages/shell/src/features/screens/List.svelte`, drawing `startup/startup.ts`'s `pickLanguage` screen.
- TAG: Important.
- REQUIREMENT: `REVIEW.md` standing rule, the drunk-grandma test ("one main action per screen, big obvious buttons");
  `visual-check` step 1 ("one main action visible without scrolling"); criterion 15 (the example lists six languages).
- REASON: with six languages, "Pick your language" shows no "Go on" at Normal text on a phone, a sideways phone and a
  computer. It is the first screen after "Click to try", and nothing on it says there is more below but a fade.
- EVIDENCE: `ex-computer-en-plain-02-pick-your-language.png`: five languages and half of a sixth, no button; "Go on"
  is `[389,663,502,77]`, the list's band 139 to 633. Sideways (`ex-sideways-en-plain-02`): three languages, "Go on"
  `[126,385,388,44]`, band 87 to 264. Phone (`ex-phone-en-plain-03`): `[19,542,323,60]`, band 134 to 540. The same in
  Spanish, in Japanese, and at Bigger 2 and the dyslexia setting (23 of 27 example runs; only the tablet shows it, at Normal and with the
  dyslexia setting, `[301,638,479,74]`). By keys nothing has the focus on opening (queue row 7-e (d)), so Enter does nothing
  either. The test game, with two languages, shows the button at every size but sideways at Bigger 2
  (`game-sideways-en-bigger2-01`, `[68,269,504,77]`, band 87 to 337).
- EXPECTED: on "Pick your language" the main button is whole in view without scrolling, with six languages, at Normal
  text at the three sizes and in the 212 px box; the list of languages scrolls above it.
- FIX: in `List.svelte`, a screen's `main: true` button stays out of the scrolling list, pinned under it (the list
  takes the room left). A case in `packages/shell/tests/journeys/small-screens.spec.ts`: six languages, the framed
  212 px box and 1280 by 720 with the strip, Normal text, English and Spanish, "Go on" whole in view on opening. Only
  those two files (and the feature map's row). It changes a look: a box sketch first, and the owner sees it on the
  screens page.

### Candidate 2, the HUD chips overlap: confirmed, Pre-existing

Test game, small phone, Spanish, dyslexia letters: "Estrellas 0" `[12,12,154,37]` and "Tiempo 6" `[114,12,132,37]`
share 52 px, and the star count is under the Time chip (`game-phone-es-dyslexia-15-play-0.5s.png`, `-16-play-3.5s`).
The build from before step 7 (#189's preview) measures the same two boxes
(`before-step-7-pr189-phone-es-dyslexia-play.png`). English fits (`[12,12,112,37]`, `[128,12,104,37]`), and so does
every other size. Belongs with queue row 7-e (a), "the HUD keeps its items off each other".

### Candidate 3, the colour names wrap: confirmed, Nit (the first look's N5, wider)

With dyslexia letters the Spanish names take two lines at every size, the computer's 502 px row included, and
"Green is hard to see" does on tablet, sideways and computer; on the small phone all three wrap in both languages
(`game-computer-es-dyslexia-13-colours.png`, `game-phone-en-dyslexia-14-colours.png`). At Normal text every name is on
one line at every size. Criterion 13 N3 allows the wrap where the row is too narrow; the first look's "one line at
460 px" holds for English only. The second line starts under the dots. Board 8 draws one line: the owner's look.

### Candidate 4, CB-w, the strip's play line: not seen on the previews; row CB-w stands

In the example's real 212 px box at 640 wide the strip's line is whole on every screen, play included, in English,
Spanish and Japanese (297 of 357 strip measures whole). The 60 that are not are all the upright phone: "Move ↑ ↓
Choose Enter Back Esc" needs 354 px and has 256, and scrolls under its fade, as built. The test game's longer play
line could not be seen here. Row CB-w already asks the owner whether every hint must show whole.

### Candidate 5, the Leave question: not confirmed

57 Leave-question shots, every part whole, the 212 px box at Bigger 2 and with dyslexia letters included: "Seguir
jugando" `[68,135,249,44]`, "Salir" `[321,135,252,45]` (`game-box-es-bigger2-17-leave-question.png`). It is the same
card as the Keep question, so #202 fixed it. The flashing-lights question (the first look's P2) is whole there too:
"Vale, a jugar" `[64,135,511,45]`.

## Nits

The first look's N1 to N6 stand as written; none is fixed and none blocks. Seen again here: the lone る on the
Japanese Keep button at Bigger 2 (N2).

## For the owner

- F3's fix changes "Pick your language" (the button pinned under the list).
- Board 8's colour names (candidate 3): one line is not possible in Spanish with the dyslexia letters at any size.

## Needs a queue row

- Candidate 2, added to row 7-e (a): the test game's two top chips overlap on a small phone in Spanish with dyslexia
  letters, since before step 7.
- The first look's P1 and P3 still need theirs. P2 is fixed at 640 by 212; its other widths were not measured here.

## Edge cases

- Smallest phone: 360 by 640 and 640 by 360, 27 runs; PASS but F3 and candidate 2.
- WebKit: not run here. CI at `fb989d1` ran the journeys in the `browser 1 of 10` to `browser 10 of 10` jobs: success.
- Leaving mid-request: the walk's step "a reload 3 s into the count starts in Español": PASS.
- Slow or failed network: not run in this look; it changes no finding above.

## CI

- Framework `fb989d1`: plan, lint, typecheck, build, test, budgets, rules, private-names, commit-authors, browser 1
  to 10 of 10, browser-all, gate, preview: all success (commit-authors skipped on the merge-queue run).
- Examples `63ab3d9`: plan, static, checks, games, ruken, rules, commit-authors, preview, gate: all success.

## Verdict

**fb989d1 FAIL: 1 important.** F1 and F2 are fixed, and #82 does what it says (F2: `63ab3d9` PASS). F3 blocks: on
"Pick your language" the main button is out of sight in the example at Normal text. Candidates 2 to 5 do not block.
