- Current task: recheck 3 of PR #70 (input and accessibility): the Time chip fix and the cut Biggest text step.
- Last commit examined: 98ed19a (PR head), 2026-12-02 02:17 UTC.
- Next step: none for this reviewer.
- Open decisions: none.

# Implementation review 3 (recheck): input and accessibility (PR #70)

**98ed19a PASS**

Reviewer: Opus 5.5, medium, the same reviewer as rounds 1 and 2. Read 28a8aed..98ed19a, without the #67 content that
merge 3c5fbaf brings in: ad78440 (Time chip), 148b101 (cut Biggest text), 98ed19a (knip: un-export `stepCounts`).

## What ran (at 98ed19a, in this container)

- `pnpm lint`, `pnpm typecheck`, `pnpm knip`, `pnpm build`: pass. `pnpm test`: 410 pass, 0 fail.
- Journeys `loop`, `look`, `presets`, `settings`, `cues`, `inputs`, `access` on Chromium small phone and computer:
  66 pass, 10 skipped (touch-only or keys-only steps on the other profile), 0 fail. WebKit runs in CI only.
- **The preview played in Chromium** (https://pr-70-automata-framework-preview.ruken-beta.workers.dev, 1280x720),
  through the real buttons, mouse and keys:
  - Time chip: 6, then 4 about 1.5 seconds later; left to run out, the game goes to "Out of time" with
    "Try again" and "Main menu".
  - Holding the mouse on each star walks the square there: Stars goes 1, 2, 3, and the third ends on "You did it!".
  - With Help hearing on, each catch shows "Star caught →" over play.
  - Bigger text pressed "More" four times stops at `text-2` (three steps).
  - No page errors.

## The changes

- **ad78440, the Time chip.** The test game showed `seconds` from the level's start and never changed it; it now
  shows `ceil(ticksLeft / 60)`. The new `loop.spec.ts` journey reads the chip and waits for a smaller number. The bug was
  in the test game since it was added (41ecb3c, 2026-11-27), so it was on `main` too, not added by #70.
- **148b101, three text steps (owner, 01:57 UTC).** `textSize` is 0 to 2 (1, 1.15, 1.3). A kept 3 reads back as 2
  (tested). The text-3 CSS and its font switch are gone; contrast 2 keeps the plain font. A `steps` row must now name
  one word per step, and a wrong count gets a plain message (`steps.test.ts`). The Examples repo has no `steps` rows,
  so nothing there breaks. A `presetKept` value of 3 kept from before is refused by `fitsSetting`, so turning a preset
  off leaves text where it is. Changed tests are named in the commit.
- **98ed19a.** `stepCounts` is no longer exported; knip is clean.

No findings.

## Why rounds 1 and 2 missed the frozen timer

The bug was outside the diff (the test game's own code, unchanged since 2026-11-27), and no journey read the chip. My
own screens were all taken about half a second into play, when 6 is right. They were still pictures, and I never
watched the game run. Playing the game means watching it over time: a number that should move gets read twice.
Suggested lesson for `REVIEW.md`, which needs the owner's yes as a rules change: "TRIGGER: a review or walk that plays
the game. LOOK FOR: every number on the play screen read twice, seconds apart, and checked against what it should do.
FAILURE: the test game's Time chip never counted down through two reviews of #70."
