# Code-first roadmap change, review 1

- Current task: review of Framework #204 at `fb3bd99` (child of `0efd2e3`), against `origin/main` `b52a409`.
- Last commit: this audit file only, on `claude/project-thread-h478ch`.
- Next step: the builder fixes I1 in the one row; this reviewer rechecks that row only.
- Open decisions: none for the owner.

Reviewer: Fable 5.2, medium. Written 2026-12-15 11:02 UTC.

**`fb3bd99` FAIL: 1 important**

## What was read

- `REVIEW.md` from `main`; the pull request body (lane 1, four acceptance criteria, `## Reaches`: the two doc files).
- `git diff origin/main...fb3bd99`: `docs/superpowers/queue.md` (+25) and `docs/superpowers/owner-rules.md` (+1),
  additions only, no existing line changed.
- The owner's handoff document (13 December 2026), the step 9 spec on `claude/project-thread-fkbtve`
  (`specs/2026-12-09-step-9-content-files-design.md`), and core's content code at this commit.
- Graphify (`automataframework/automataframework`, index at `03d8861`): `envelopeSchema` is found in
  `packages/core/src/features/content/manifest.ts`; it shows no caller edges, so the file was read directly. The diff
  changes no exported symbol, so `## Reaches` has no caller to list.

## Criteria

| Criterion | Result | Evidence |
|---|---|---|
| The rule is in the owner instructions and at the start of the queue | PASS | `owner-rules.md` last line; `queue.md` section "Game features in code and in editors" |
| Code and JSON checks sit with the steps that own them; game data JSON, TOML only for local editor settings | PASS | rows 9-data, 10a-events, 11-scene, 11-camera, 12-animation, 13a-shapes, 14-paths, 15-scene, 22-effects, each inside its step's table |
| A shared scene format and editor-free examples in Framework before World | PASS | row S2-world under "Stage 2 editor foundations" |
| The previous queue kept, with every status | PASS | the diff has no removed line |

## What was checked by a program

- Row ids: 232 table rows at `fb3bd99`, no step id used twice (the only repeat is the two `Item` header rows of Other
  work). All ten new rows have five columns and the status `waiting`.
- Every row a new row points to exists: 9, 10a, Pre-11, 11, 13a, 14-t1, 14-t2, Pre-15, 16, 17, 18, 19, 20-t, 21, 22-t.
- Both new links resolve to headings in the file: `#game-features-in-code-and-in-editors` and
  `#stage-2-editor-foundations`.
- The owner-rules line: the quote matches the handoff word for word; `0efd2e3` was committed 2026-12-13T12:01:23-06:00,
  which is 18:01 UTC as the line says; it is the last line, in date order, one dated line.
- Lane wording matches the queue's own ("1 (the spec), then 2", as rows 10a and, on `fkbtve`, 9). Waits follow the
  rows beside them (12-animation as 12-t, 13a-shapes as 13a-t, 22-effects as 22-t).
- Step 9's audited spec is not reopened: the diff touches no spec file, and 9-data waits on step 9. The spec does drop
  TOML in its criterion 3 (D2, owner 2026-12-09 20:16 UTC), as the row says.

## Findings

### I1

- UNIT: `docs/superpowers/queue.md`, row 9-data.
- TAG: Important.
- REQUIREMENT: DRY (owner, 2026-12-09 05:17 and 05:50 UTC), and the queue's own habit of naming what is "already
  there, not listed again" (rows 10a-g, 10a-u).
- REASON: the row lists as missing three things core already has, so its spec would be told to build them a second time.
- EVIDENCE: the row says the step 9 spec "leaves out: a format version in each game JSON file, stable IDs" and ends
  "Cover duplicate IDs". At `fb3bd99`, `packages/core/src/features/content/manifest.ts` line 19 has
  `envelopeSchema = z.looseObject({ format: z.number().int().positive(), id, kind: id })`, so every content file
  already carries a `format` number and an `id`; line 7 pins `automata.json` to `format: z.literal(1)`; and
  `content/load.ts` line 59 already says `The id "…" is used twice.` The step 9 spec, line 41, keeps those first three
  lines (`format`, `id`, `kind`) as "already there (not rebuilt)".
- EXPECTED: the row names what exists and asks only for what is missing: a file's `format` number is accepted today
  whatever it is, so reading an older one forward and refusing a newer one is new; ids for records inside a file, and
  references between records and to assets checked across files, are new.
- FIX: reword row 9-data only, in `docs/superpowers/queue.md`: say "Already there, not listed again: each file's
  `format`, `id` and `kind` (`content/manifest.ts`) and the repeated-id check (`content/load.ts`)", and keep the rest
  (what each `format` number means, upgrading and refusing, ids inside a file, references across files, the same
  words in `automata check` and in the game). No second version field.

### Nits

- N1, row 10a-events: its lane says it has a spec of its own while it waits on "10a's spec merged"; its sister rows
  10a-g and 10a-u are lane 2 under 10a's one spec. Say which. It also overlaps what is already queued or built: the
  bounded Event Queue (`lib/queue.ts`, named in 10a-g) and 20-t's "a step can call a named game function"; name them
  so one registry of names serves all three.
- N2, row 15-scene: "Extend this example as 3D bodies (16), camera targets, rails and blends (17–19), and named
  sequence actions (20-t) arrive" has no end of its own. Let the row end with step 15 and say rows 16 to 20-t each
  extend the example.
- N3, row S2-world: "the relevant Framework examples pass" cannot be checked. Name the rows: 11-scene, 15-scene,
  12-animation, 13a-shapes, 10a-events.
- N4, row 11-camera: the follow smoothing is 13a-t's one spring helper (part 39, "for moving, cameras and turning"),
  which is built two steps later; and 17-t (part 60) describes the same middle box for 3D. Say the camera's follow
  moves onto that helper when 13a-t lands, so there are not two.
- N5, wording: the ten new rows end in a full stop and use "17–19"; the queue's rows have no full stop and write
  "steps 15 to 21".

### Notes, not findings

- `fb3bd99` and step 9's spec branch `claude/project-thread-fkbtve` conflict in both files (`git merge-tree`): both add
  lines at the end of `owner-rules.md`, and both edit the rows around step 9. Whichever merges second takes `main` in
  and keeps both sets of lines; a clean merge of `main` keeps a PASS.
- The Editors repo's `owner-rules.md` has no line for this rule yet.
- YAGNI: all ten rows are spec-first and wait on their steps, and each asks for an example as its user, so nothing is
  built ahead of its step. The detail lists (tracks, blends, rig bindings, floor plans) are for those specs to trim.

## Edge cases

- Leaving mid-request: not applicable, no product code changes. PASS.
- Slow or failed network: not applicable, no product code changes. PASS.
- The smallest phone: not applicable, no screen changes. PASS.
- WebKit: not applicable; the sized run started no browser job for a docs-only change (below). PASS.

## CI at `fb3bd99`

Every job had ended when read: `gate` success, `preview` success, `private-names` success (twice), `rules` success,
`commit-authors` success (twice), `plan` success. Skipped by the sized run for a docs-only change: `lint`,
`typecheck`, `build`, `budgets`, `test`, `browser-all`, the browser pieces. None red.
