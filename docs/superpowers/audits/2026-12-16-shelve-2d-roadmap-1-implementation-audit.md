**946c217 PASS**

- Task: review Framework #236 (park 2D, `queue.md` and `owner-rules.md`), final head 946c217.
- Last commit: this audit file only, on `claude/project-thread-n3gfxh` from `main`.
- Next step: none; the builder cherry-picks this file and the merge follows the lane.
- Open decisions: none.

# Review: park 2D on the roadmap (#236), round 1

Reviewer: Opus 5.5, medium. Lane 1 (docs only). Examined commit dbba0427e7d31e5b1e4f55ad6237a1fab4c89006 against
`origin/main` (merge base as `git diff origin/main...origin/claude/project-thread-7dlycc`). Written 2026-12-16 05:51 UTC.

## How it was checked

- Both versions of `docs/superpowers/queue.md` parsed by a throwaway script into rows (id, section, columns), then:
  row ids compared old against new; every live row's Waits column scanned for the parked ids (Pre-11, 11, 11-scene,
  11-camera, 12, 12-p, 12-t, 12-animation, 13, 13a, 13a-t, 13a-q, 13a-shapes, 14c) and for "step N" with N parked;
  every old live row that waited on a parked id listed beside its new Waits; every live row's What column scanned for
  parked ids.
- Graphify: `queue.md` is not indexed (docs only; Graphify holds code), so no callers or tests to list. The only test
  naming `queue.md` (`tests/scripts/select-browser-tests.test.ts`) uses it as a path, as the body says.
- CI on dbba042: gate, commit-authors, plan, rules, private-names and preview succeeded; the code jobs skipped (docs).
- The owner's words: the two cited messages of 05:43:40 and 05:44:10 UTC and the coordinator's offer between them.

## The four checks

1. **No live row waits on a parked row: PASS.** 302 rows on the head (300 on `main` plus CG and 16-t1). The only live
   Waits naming a parked id is Pre-15, "step 14b (14c is parked with 2D, 2026-12-16)", an explanation, not a wait.
   The twelve old waits on parked rows now read: 8-i Pre-15; 14, 14-t1, 14-t2, 14-q, 14-select, 14-load row CG;
   14-talk "10a-events and 14-t2"; 14-paths "16c and 14-t1"; 14-map "14-select, 14-t1 and 16c"; Pre-15 step 14b;
   15-scene "Pre-15 and 9-data". The Item tables under Other work name none.
2. **Every rehome in the body matches the rows: FAIL (I1).** 8-i, 10a, CG, the step 14 waits, 14-paths, 14-map,
   15-scene, 16, 16a-t, Pre-15, the parked section and the headings all match. 16-t1 against 14-t1 does not: see I1.
3. **No row deleted: PASS.** No old id is missing; the two added ids are CG and 16-t1. All fourteen parked rows sit
   under "2D batch (Pre-11 to 13a and 14c), parked", after "After 3D", each with status "parked"; Pre-11 waits on
   "the owner's word to bring 2D back". The order paragraph's link `#2d-batch-pre-11-to-13a-and-14c-parked` matches
   GitHub's slug for that heading.
4. **The owner-rules line matches the owner's words: PASS.** It quotes "What are we doing for 2D, I kinda want to
   shelve it", records "yeah" to the offered order (core, the core examples live, step 14's systems, then 3D, 2D
   parked), and adds only what the offer said: parked, not deleted, and the needed pieces moved.

## The judgment call: step 14's physics and world parts into 16-t1, 14-paths and 14-map after 16c

Sound, with I1 fixed. With 13a parked, the 2D stage has no bodies, sensors or areas, so falls (42), gravity and danger
areas (44, 45), walk-through checkpoints (47), doors on touch (48), start places on the ground (51), win areas (52),
dust puffs and hard-landing rumble (58, 56) and fair shapes (14-q (c)) have nothing to stand on in step 14. Step 16
now carries 13a-shapes' sensors and layers and 16a the character that falls and lands, so 16-t1 waiting on 16a is the
first place they can be built; the brains' sight needs a world to look through, so "16c for the brains" is right.
14-paths and 14-map after 16c are right too: 16c brings the route question and already round-trips with the map,
and 14a's list drops 14-map to match. What stays in step 14 (lose screen, fades, autosave, health with its safety,
the death moment, goals by rule, doors by Use, things you can use, shake, bars, the "3, 2, 1") needs no physics.

## Findings

**I1. Important.** UNIT: `queue.md` rows 14-t1 and 16-t1. REQUIREMENT: check 2 (every rehome matches the rows).
REASON: 14-t1 moves all of the systemic brains (68) to 16-t1, but 16-t1 takes only "the systemic brains' sight and
hearing (68)", so the brains' memory, daily schedule, scored wants and behaviour tree have no row. EVIDENCE: 14-t1:
"the parts that need physics, areas or a world are built in 3D instead (row 16-t1): ... win and final areas (52) and
the systemic brains (68). Built here: the rest"; 16-t1: "the systemic brains' sight and hearing (68)"; the PR body:
"the brains' sight and hearing". EXPECTED: one owner for every part of 68. FIX (`queue.md` only, row 14-t1 or 16-t1):
either 14-t1 reads "the systemic brains' sight and hearing (68)", so the rest of the brains stays in step 14 (as the
body says, and 14-talk's townsfolk chat needs them there), or 16-t1 takes the whole of part 68 and the body says so.
The first matches the body and is recommended.

**I2. Important.** UNIT: `queue.md` row CG. REQUIREMENT: the queue's start rule (the coordinator starts the next row
whose wait is met) and rows 10-skills and 10-safe, which each say "built before the core batch goes live". REASON:
CG, new in this pull request and lane 3 (the live deploy), waits only on "steps 10, 10a, 10b and 10c, each with its
slice end done"; 10-skills and 10-safe have their own specs and wait only on "step 10's spec merged", so CG's wait
can be met while they are unbuilt. EVIDENCE: `queue.md` at dbba042, rows CG, 10-skills, 10-safe. EXPECTED: CG cannot
start before every row that must land before core goes live. FIX (`queue.md`, row CG's Waits only): add "10-skills
and 10-safe merged".

**N1. Nit.** 14-t1 lists "footsteps by ground (34)" as moved; 16-t1 takes "footsteps by speed and ground (34)". Name
the same part the same way in both (16-t1 taking all of 34 is fine).

**N2. Nit.** 14-select still lists Map (14-map) among its tabs, though 14-map now comes after 16c. Add "(from 16c on)"
or similar, so 14a's spec does not draw a tab it cannot fill.

**N3. Nit.** 13a-q (d), "the newest direction wins" (`input/read.ts` `keyVector`), is input, not physics, and now waits
for 16a-t in 3D. Fine as is; worth a word in 16a-t's spec that it could land sooner.

**N4. Nit.** 12-p (part (c) of 9-p, the picture upload before play's first frame) is parked with 2D, so that stall
has no live row. Note it under 9-p or Pre-15 if the owner wants it before 2D returns.

**N5. Nit.** The "## The order" heading still reads "core, then 2D, then 3D"; it is dated 2026-12-02 and the new
paragraph under it explains the change, so it may stay.

## Recheck at 946c217

Old line 1: `**dbba042 FAIL: 2 important**`. Read only the fix diff, `git diff dbba042 cace449` (`queue.md` only), at
05:52 UTC; `git diff cace449 946c217` adds only this audit file (the cherry-pick).

- **I1 fixed.** 14-t1 now moves "the systemic brains' sight and hearing (68)" and says "Built here: the rest, the
  brains' memory, daily schedule, scored wants and behaviour tree included", which matches 16-t1 and the body.
- **I2 fixed.** CG's Waits reads "steps 10, 10a, 10b and 10c, each with its slice end done; 10-skills and 10-safe
  merged".
- **N1 fixed** ("footsteps by speed and ground (34)" in both rows). **N2 fixed** ("Map (14-map, from 16c on)").
  N3 to N5 stay as notes.
- No other line changed, so checks 1, 3 and 4 hold as found at dbba042.
