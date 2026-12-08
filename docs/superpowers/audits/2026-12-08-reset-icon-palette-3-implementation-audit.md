# Reset icon and palette colours: implementation audit 3

- Current task: review of #145 (lane 2, `packages/shell/`), round 3: recheck of the fix diff `f3121e8..6154b56` only.
- Last commit judged: `6154b56` (6154b5672fe81d603dd9c3de4b2dfebaa8b758a1). Written 2026-12-08 14:22 UTC.
- Next step: the builder cherry-picks this file; this reviewer says in words whether the new head still passes.
- Open decisions: none for the owner.

**6154b56 PASS**

Reviewer: Fable 5.2, medium, the same reviewer as rounds 1 and 2
(`2026-12-08-reset-icon-palette-1-implementation-audit.md`, `2026-12-08-reset-icon-palette-2-implementation-audit.md`).

## The fix diff

- `b050ccd`: audit 2, cherry-picked, that file only.
- `6154b56`: `ControlRows.svelte`, one class (`max-w-full` on each key cap); `remap-extras.spec.ts`, the placement test
  now also counts overlaps between every `.lbl`, `.key` and `.reset` in a row and caps whose words spill, for en text 0
  and es text 0, 1 and 2, with Jump as it first opens and at its fullest.
- Both commits: McThayDT as author and committer; `6154b56` has a `Checked:` line.

## Findings

| # | Finding | Result at 6154b56 | Evidence |
| --- | --- | --- | --- |
| I1 | The reset icon dropped to a line of its own | Fixed, still | 36 Chromium runs here (360x640, 810x1080, 1280x720; en and es; text 0, 1, 2; Jump with two caps and with three): every icon 44 by 44, on its name's line, 18.7 to 31.5 px from the row's right edge, the same on both rows of a screen |
| I2 | No check that the running shell sets `playerColours` | Fixed, still | `palettes.spec.ts` test 19 passed on `small-phone`, `tablet` and `computer` in CI |
| I3 | `owner-rules.md` lacked the lines of 2026-12-08 | Fixed, untouched by this diff | Round 2 |
| I4 | "Añadir una tecla" drawn over "Saltar" on the small phone in Spanish | **Fixed** | The same 36 runs: no `.lbl`, `.key` or `.reset` rectangle overlaps another in any run, none leaves its row, no name or cap has words past its own box. At 360x640 Spanish the cap is 153 by 51 at text 1 and 132 by 57 at text 2: its words wrap to two lines inside the cap. Screenshots of es text 2 (two caps) and es text 1 (three caps) looked at: nothing touches. The builder's test covers the state I measured and is reported to fail at f3121e8; my own run at f3121e8 failed on the same two cases |

No Important finding is open.

### Nits (do not block)

- N6. A cap whose words wrap ("Añadir una tecla" on the small phone in Spanish at text 1 and 2) draws them from the
  left, where a one-line cap's words sit in the middle.
- N5 (round 2: the test game's players are blue and orange on Normal) and N1 to N4 and P1 from round 1 are unchanged.

## Edge cases

- Leave partway: the diff adds one class and a test; nothing is sent or saved. Read from the diff. PASS.
- Slow network: no new request. Read from the diff. PASS.
- Smallest phone: 360x640 Chromium, 12 runs here, and the placement test on `small-phone` in CI (4 of 4). PASS.
- Safari: no WebKit in this container. In CI the placement test ran on `tablet` (WebKit) for en 0, es 0, es 1, es 2,
  and `palettes.spec.ts` test 19 for palettes 0 and 3: all passed (browser piece logs, run 48079470014). PASS.

## Other checks

- Budgets, `scripts/check-line-budgets.ts` at 6154b56: look 546 of 550, input 540 of 600, pieces 1194 of 1200,
  controls 684 of 700, screens 815 of 850, start 850 of 850. PASS.
- Pull request body: the preview link line is there
  (https://pr-145-automata-framework-preview.ruken-beta.workers.dev); the last line is "Requested by **McThayDT**".
- No live-state file is left under `docs/superpowers/live/`.

## CI at 6154b56 (read 14:22 UTC, every job ended)

| Run | Job | Result |
| --- | --- | --- |
| 48079470014 | rules | success |
| 48079470014 | plan | success |
| 48079470014 | private-names | success |
| 48079470014 | commit-authors | success |
| 48079470014 | budgets | success |
| 48079470014 | lint | success |
| 48079470014 | typecheck | success |
| 48079470014 | build | success |
| 48079470014 | test | success |
| 48079470014 | browser 1 of 6 | success |
| 48079470014 | browser 2 of 6 | success |
| 48079470014 | browser 3 of 6 | success |
| 48079470014 | browser 4 of 6 | success |
| 48079470014 | browser 5 of 6 | success |
| 48079470014 | browser 6 of 6 | success |
| 48079470014 | browser-all | success |
| 48079470014 | gate | success |
| 48079470061 | preview | success |
| 48079514581 | commit-authors | success |
| 48079514581 | private-names | success |
| 48079469929 | private-names | success |
| 48079469929 | commit-authors | cancelled (an earlier run for the same head, replaced by 48079514581, where it passed) |

The six browser pieces: 91, 53, 61, 46, 69 and 85 passed, none failed, none flaky; the skips are tests a profile does
not take, by design.

Checked here: my own measuring spec in a throwaway worktree at 6154b56 (36 runs, 36 pass; not committed), the budgets
script, the six browser job logs, the pull request body and the check runs through `gh api`.
