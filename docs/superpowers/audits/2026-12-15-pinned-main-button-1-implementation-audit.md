# Framework #207, a list screen's main button pinned under its rows: review 1, and F3's recheck

- Current task: #207's one lane 2 review and the recheck of the design round's F3, written 2026-12-15 12:25 UTC
  (Fable 5.2, medium; the reviewer that wrote the last look).
- Last commit: this file only, on `claude/project-thread-ninv5y`.
- Next step: the builder deletes its live-state file (N1); this reviewer rechecks that head in words.
- Open decisions: none.

**ef4ecd0 PASS**

F3 of `2026-12-15-step-7-languages-design-round-last-look.md` is fixed at `ef4ecd0`. Step 7's design round passes
once say-hello runs a shell with this change (the Examples bump after #82).

## What was judged

- The diff `4593935...ef4ecd0` (two commits: the failing case `3374588`, then the fix): `Screen.svelte` (+8, -1),
  `small-screens.spec.ts` (+81), `features.md` (+1), the builder's live-state file.
- `REVIEW.md` and `features.md` read from `main` (`4593935`).
- The test game on #207's preview (`pr-207-automata-framework-preview`), its languages set to the shell's six by a
  Playwright route, as say-hello lists them. 64 walks, after 12:16 UTC, Chromium.
- Graphify (index at `4593935`): `Screen.svelte` has one reader, `root/Shell.svelte`; no exported symbol changes.

## Acceptance criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| The new case covers 4 sizes, 3 text settings, 3 languages | PASS | 36 cases in the diff; CI ran each on 3 profiles |
| It failed before the fix | PASS | commit `3374588` is the case alone; the last look's shots show the button under the card |
| It passes now | PASS | CI: 36 pass on `computer` (browser 9), 36 on `small-phone` (8), 36 on `tablet` (7) |
| By keys Down reaches "Go on", Enter goes on | PASS | 64 of 64 walks: focus ends on the button, Enter opens "Flashing lights" |
| Lint, typecheck, unit tests, budgets | PASS | CI jobs below |

## F3's recheck: fixed

With six languages, on opening, "Go on" is whole inside the box and the card, outside the scrolling list, and on top
at its centre in 54 of 54 walks: computer, tablet, small phone upright and sideways, a 640 by 212 page and a 310 by
174 page; English, Spanish and Japanese; Normal, Bigger text 2 and dyslexia letters. Boxes `[left, top, width,
height]`:

| Size | Text | "Go on" | Card | List's band | Rows whole in view |
| --- | --- | --- | --- | --- | --- |
| 1280 by 720 | Normal | `[389,610,502,77]` | `[365,15,550,689]` | 87 to 603 | 6 of 6 |
| 1280 by 720 | Bigger 2 | `[314,577,652,100]` | `[283,20,715,680]` | 116 to 565 | 4 |
| 360 by 640 | Normal | `[19,567,323,60]` | `[0,100,360,540]` | 152 to 563 | 6 |
| 640 by 360 | Normal | `[126,275,388,60]` | `[108,12,425,336]` | 65 to 272 | 3 |
| 640 by 360 | Bigger 2 | `[68,250,504,77]` | `[44,15,553,329]` | 87 to 242 | 1 |
| 640 by 212 | Normal | `[126,160,388,44]` | `[108,0,425,212]` | 35 to 158 | 2 |
| 640 by 212 | Bigger 2 | `[68,157,504,44]` | `[44,0,553,212]` | 48 to 151 | 2 |
| 310 by 174 | Normal | `[19,122,273,44]` | `[0,0,310,174]` | 34 to 119 | 1 |

By keys every language takes the focus in turn, then the button; in the 212 px box each focused row is whole in the
band. With the test game's own two languages (10 walks) the screen is as before, the button 0 to 6 px lower (N3).
Pictures and logs: `/mnt/project-files/step-7-slice-end/design-round/last-look/recheck-207/` (128 pictures, 64 logs,
`pick.cjs`). Opened by eye: computer Normal, 212 px box Spanish Bigger 2, sideways Bigger 2 with the focus on the
button, phone Japanese Bigger 2.

## Reaches

`Screen.svelte` is read only by `Shell.svelte` (Graphify), as the body says. A list with a main button: only
`startup/startup.ts`'s `pickLanguage` (every `main: true` in `packages/` read). The journeys listed ran green in CI.

## Standing rules

- One main action in sight: now true of this screen at every size measured.
- Keyboard alone, focus visible: the focus ring on the pinned button is whole (`pr207-sideways-en-bigger2-02`).
- No two controls overlap: the list ends 2 to 13 px above the button at every size.
- A changed picture: no approved picture moves (CI's pictures are green). The new look is the owner's "Yes, build it
  as drawn" on the mockup, as the body says; it goes on the step's screens page.
- Line budgets: `budgets` green (`screens` 587 of 600).
- Lesson 2 (a new check names what turned it red): the body does. Lesson 4: measured in the 212 px box at the three
  text settings in English and Spanish, above.

## Findings

No Important finding.

### Nits

- N1, `docs/superpowers/live/claude-project-thread-0ajoru.md` is still in the diff, and its second line is stale
  ("the fix is the next commit"). `CLAUDE.md`: deleted before the merge. The builder has said it will.
- N2, `## Reaches` does not name `tests/journeys/page.spec.ts`, which opens "Pick your language" eight times (it ran,
  green).
- N3, the body says the button keeps today's look. With two languages it sits a little lower than on `main`: 4 px
  on a computer (439 to 443), 6 at Bigger 2 (463 to 469), 2 on a tablet, 4 sideways and in the 212 px box, 0 on the
  phone. Say so in the body.
- N4, the case runs 36 times on each of three profiles (108 runs) and sets its own viewport each time, so the
  profiles differ only by browser. Browser pieces 7 to 9 took 5.1 to 6.2 minutes. One profile for all 36 and a
  handful on the others would check the same.
- N5, in the 212 px box at Bigger 2 the list's band is 103 px, so on opening in Spanish the ticked row, "Español",
  is half under the fade (`pr207-box-es-bigger2-01-opening.png`). Scrolling the ticked row into the band on opening
  would show the choice whole. Goes with queue row 7-e (d).

### Pre-existing

- P1, on a 310 by 174 page (the Site's small-phone frame) at Bigger 2 the list's band is 73 px and a row focused by
  keys is not whole in it. The held Site row "Small phone: the examples frame".
- P2, nothing has the focus on opening, and the first Down lands on the first row, not the ticked one (7-e (d)).

## Edge cases

- Smallest phone: 360 by 640 and 640 by 360, 18 walks here; CI's `small-phone` profile, 36 cases: PASS.
- WebKit: not in this container. CI's `tablet` profile ran the 36 cases in `browser 7 of 10`: success.
- Leaving mid-request: the screen asks nothing of the network; a reload before "Go on" shows it again (each walk
  opens it fresh with `languagePicked` false): PASS.
- Slow or failed network: the screen draws from the shell's own bundle and the six names; the walks' route that
  rewrites `automata.json` delays it by one fetch and the button is still in sight: PASS.

## CI at `ef4ecd0`

plan, lint, typecheck, build, test, budgets, rules, private-names (twice), commit-authors (twice), preview, browser 1
to 10 of 10, browser-all, gate: all success. No job is red, skipped or missing.

## Verdict

**ef4ecd0 PASS.** No Important finding; five nits, of which N1 must be done before the merge. Deleting the live-state
file makes a new head: tell this reviewer, who rechecks it in words.
