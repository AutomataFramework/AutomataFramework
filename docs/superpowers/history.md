# History

Historical record. Follow the [queue](../queue.md) for current status and deployment approvals and [AGENTS.md](../../AGENTS.md) for working rules. Earlier permissions do not authorize a new deployment.

Closed milestones and standing permissions. Carried forward from
`docs/superpowers/archive/2026-11-29/carry-forward.md` at the kit v8 setup.

## Standing permissions

- Putting a finished batch's examples live on the Site (the owner, 2026-12-02 02:54 UTC: "we'll have them go live as
  we complete the batch"): when the last step of a batch (core, 2D or 3D; spec `2026-12-02-back-on-track-design.md`)
  is merged and green, its examples block and `/examples/<name>/` pages may be deployed to the live Site. Nothing else
  on the live Site changes under this permission; it lowers no lane and skips no check.
- Merging (the owner, decision card 2026-11-27 04:32 UTC, confirmed 2026-11-27 13:14 UTC): sessions may merge any
  pull request in Framework, Examples, Editors and Site, lane 3 included, once its required reviews pass and CI is
  green, and report after. Not covered: product choices, money, new accounts, releases and tags, credentials,
  production data, and running fork code on RunPod pods. It never lowers a lane or removes a check.
- The kit v8 setup (the owner, 2026-12-01 15:44 UTC): the owner's request is the standing permission for the setup check
  (first-time setup is lane 2).
- Posting a reviewer's pass line (the owner, decision card 2026-12-09 02:22 UTC in "Wrap up step 5 Saves": "Yes, for
  every pull request"): in any of the four repos, a builder may post its reviewer's own `<sha> PASS` verdict line word
  for word, at the head that line names, and queue the merge, with no card. Never a PASS no reviewer gave, and never a
  line for a head the reviewer did not name. It lowers no lane and skips no check. The owner again, typed 2026-12-09
  07:11 UTC after one more card for #177's pass line: "Do not wait for me to approve things like that", then
  "Approve them on your own". A session the auto-mode check refuses cites both, the 02:22 UTC card and these 07:11 UTC
  words, and reports the refusal's own words to the coordinator. No longer needed once "verdicts from audit files"
  merges (owner 2026-12-15 11:28 UTC): the hooks read the reviewer's verdict from its audit file, so nobody posts it.

## Approved screens

- 2026-12-02, #126 at 7c6cea0: the test game's main menu with no save, with "Bring in a save" (phone, tablet, computer)
- 2026-12-08, #162 at 0f09b76: step 5 Saves, the reviewer's 57 pictures at three sizes
  (https://claude.ai/artifact/Gvx7YCdELTGpxBhGjK2o3t), including the saving sign top right over a screen (the
  mockup had it bottom right). Owner, 22:56 UTC: "Approved".
- 2026-12-09, #173 at 4771372: step 5 design round fixes F1, F2, F3, F6 (save cards stack when narrow, both answers in
  a short box), shown on https://claude.ai/artifact/PpxEKTJUvHXhKqdTerygmu. Owner, 02:23 UTC: "approved".
- 2026-12-09, #177 at baaba9f: step 6 Sound's changed pictures (the menu, Settings and Sound with the notice, play, pause
  at five sizes), shown on https://claude.ai/artifact/8ZD8sqL7rjVeySjAhgzzr4; merged under the overnight word of
  04:55 UTC. Owner, 2026-12-09 18:17 UTC: "Approved for all".
- 2026-12-09, step 6 Sound's slice end at Framework ba090cb and Examples 93a29e9: the screens page
  https://claude.ai/artifact/QoJP3Ys6QiJipMHKNu8pSt and the owner's walk on it (row 6-o). Owner, 2026-12-09 18:17 UTC: "Approved for all". The notice's
  narrow side column is not part of this: the owner replaced it with a modal at 17:10 UTC (rows 6-p and 6-x).
- 2026-12-15, step 7 Languages' slice end at Framework df54e57, Examples 19e171d (#82) and Site fe0d614: the screens page
  https://claude.ai/artifact/D6nNccbv2gkv3k6Cq5985d and the owner's walk on it (row 7-o), with "Go on" pinned under the
  language list (#207, mockup approved by card 11:37 UTC). Board 5's greeting chip and circle stars are kept; two-line
  colour names with the dyslexia letters are accepted (board 8). Owner, 2026-12-15 17:51 UTC: "approved".
- 2026-12-16, step 8 Record and replay's slice end at Framework 292c656, Examples 3f79d8f (#86) and Site 3d0e9ec: the
  screens page https://claude.ai/artifact/SCQkWFGgbns7Hg25L4gQ31 and the owner's walk on it (row 8-o). Kept as shown:
  the saved sign at the top middle (board 4b drew it low; it covers the middle chip for 2 s, row 8-e N10), solid gate
  bars in the example (the mockup drew hoops), and the four choices taken overnight on 12-09 (D2 a dot per checkpoint,
  D3 shell parts and budget 9600, D4 the plan's own bar, D5 replay sound at Normal only). Owner, 2026-12-16 01:27 UTC:
  "it's approved man, keep moving forward".

- 2026-12-16, step 9 Content files' slice end at Framework 01bf71d (#229, the design round's two fixes), Examples
  13c5294 (#87) and Site a6722d6 (#177): the screens page https://claude.ai/artifact/MgUSyhuYNZWoZFMgShpfPM (row
  9-o). Kept as shown: the example's top bar over the game column only, and no gamepad reach into its file pane.
  The Site frame is fixed with step 10; mistake sentences go to all six languages (row 9-l). Owner, 2026-12-16
  03:22 UTC: "approved".
- 2026-12-16, step 10 Episodes and editions' slice end at Framework 6fe6b5d (#234) and 7f6a4c2 (#238, the design
  round's next-episode fix), Examples 60f0ec2 (#90) and 822c94c (#91, stars below the HUD chips, edition buttons
  stacked in a narrow pane) and Site 38d879a (#179): the screens page https://claude.ai/artifact/SvJuGjnzuUGTaUoU1hWgeA
  and the owner's walk on it (row 10-o). Kept as shown: the refusal "Not in your edition.", the sideways pane at the
  top, the wider computer pane and circle stars, Deluxe as the example's first edition, and the overnight calls listed
  on the page. Not part of this: the Site frame on phones (its row, a sketch first) and the short-list scroll bar (row
  10-cue). Owner, 2026-12-16 11:33 UTC: "Approve all" (card).
- 2026-12-16, step 10c Fill the whole screen's slice end at Framework 2197256 (#239) and 1be9107 (#243, the design
  round's fix: a pop-up in play waits for the HUD and the buttons), Examples 3ccac97 (#96, Wide world), 61cb249 (#98,
  the pin) and 0f60b6a (#100, pane examples taller upright) and Site 23a17b1 (#181, the taller phone frame): the
  screens page https://claude.ai/artifact/WNzSpdHTY6mfXbD2MQfxqy and the owner's walk on it (row 10c-o), with the
  builders' calls listed there (the Site's taller frame on phones only, 590 px sideways; one-letter words in a ring).
  Not part of this, each decided by the owner and built on its own: the six touch buttons and the stick as an arc of
  see-through rings (card 19:28 UTC), the "may run slowly" notice as a full-screen pop-up at start-up (19:47 UTC), the
  "Your edition" pane between the game and the strip (card 19:28 UTC). Owner, 2026-12-16 21:39 UTC: "approve Step 10c
  screens".
## Lessons

Lessons no test or diff can show, in the `review` skill's form. A plan carries those whose trigger its work matches.

- ACCEPTED: step 5's seven owner answers came one card at a time after its spec had merged, and each reopened it:
  four spec pull requests (#158 to #161) and five plan-audit rounds took 2 h of the step's first 8 (step 5
  retrospective). DERIVED: ask every open choice as soon as the draft spec names it, back to back; keep the one spec
  pull request open while the answers come in, and run its plan audit once, after the last. TRIGGER: a spec with an
  open owner choice. LOOK FOR: one spec pull request and one audit round per step. LANDS IN: the plan's brief.
- ACCEPTED: a CI change that ran more tests side by side (6 to 10 pieces, two workers; #165 to #167) gave four red
  runs in three hours, on `main` and on pull requests, on timing tests (#169, #170, #172), each a pull request of its own while the slice
  waited. DERIVED: a CI change that adds pieces or workers runs the full browser suite three times on its own pull
  request before it merges, and each test that fails there gets its flaky record then, not after `main` goes red. These
  are stress runs that find flakes, not reruns to get green. TRIGGER: a change to `ci.yml`'s pieces, workers or
  selection. LOOK FOR: three full runs named in the body. LANDS IN: the plan's brief.
- ACCEPTED: S5-1 was built by four threads on one shared branch (owner, 2026-12-08 19:58 UTC) in 2 h 36 min, with
  no file clash. DERIVED: keep it: split a step's build by the files each part owns, one branch, one pull request.
  TRIGGER: a step with parts that own separate files. LOOK FOR: each part's files named in the spec. LANDS IN: the
  plan's brief.
- ACCEPTED: step 6's critics and reviewer measured shell screens in the test game at a 640 by 212 page and at Normal
  text. The notice squeezing the menu showed only in a real example's frame, after #177 merged (E2, #186, 1 h 34), and
  #186's first fix was cut off at Bigger text and in Spanish (step 6 retrospective). DERIVED: a critic of a shell
  screen also drives a real example built against the branch, at Normal and Bigger text 2, with the
  dyslexia-friendly letters, in English and Spanish, before the bar is called reached. TRIGGER: a Gauntlet piece that
  changes a shell screen. LOOK FOR: those looks named in the critic's brief and in its report. LANDS IN: the Gauntlet
  lead's critic brief.
- ACCEPTED: Examples #75 merged on npm preview 169 at 09:16 UTC; the shell fix #186 merged at 10:33 UTC and nobody
  moved the pin, so the walk and the design round judged the example on the old shell (design round F2). DERIVED: a
  shell fix that an example shows ends with the Examples pin moved to the fix's preview, named as a step in the fix's
  own brief; the walk and the design round read the example's pin against npm's `preview` tag before they judge.
  TRIGGER: a Framework fix merged after its step's example. LOOK FOR: the pin's version in the walk's first lines.
  LANDS IN: the fix builder's brief; the walk's and the design round's brief. SEEN AGAIN in step 7: #198 (the red
  `main` fix) merged at 17:58 UTC after Examples #79 at 17:27, its brief named no pin, and the example stayed on
  preview 175; the walk and the design round read the pin, as asked, and caught it (design round F2). Also LANDS IN:
  the pulse, which reads the Examples pin against npm's `preview` tag.
- ACCEPTED: the Gauntlet lead cannot start threads and wakes only on a message; when builders reported, the critics
  its brief named did not start for about 15 minutes (the coordinator's measure, step 6). DERIVED: when a part
  reports, the coordinator sends the lead the report with its commit and starts the critic that part's row names, in
  the same turn. TRIGGER: a Gauntlet builder or critic reports. LOOK FOR: the critic's thread started within the
  turn. LANDS IN: the coordinator's own loop.
- ACCEPTED: #177's body was written when the first of five parts landed and was not brought up to the head; the
  review failed on it alone (I1: readers and changed checks of four parts left out). DERIVED: on a shared branch,
  the part that owns the pull request rewrites the body after the last part's last fix and before the review is
  asked. TRIGGER: a pull request built by more than one thread. LOOK FOR: every part's readers under `## Reaches`
  and every changed check named. LANDS IN: the owning builder's brief. SEEN AGAIN in step 7: #190's review failed on
  `## Reaches` (I2: callers and the template's readers left out, the 15:18 UTC body edit dropped them), while
  Graphify's index stood at 69c248d (05:53 UTC) for the whole step, 14 hours behind; its docs say a push re-indexes.
  Also DERIVED: a builder reads the index's commit before `## Reaches`; when it is behind the branch's base, each
  changed export's callers are found by search and the body says so. SEEN AGAIN in step 8: #193's review failed on
  the body alone (I1 readers, I2 changed steps, I4 a stale status), 36 minutes to merge (step 8 retrospective L3).
  SEEN AGAIN in step 9: #217's review failed on the body (I2) beside two missing tests, and its Checked line kept a
  stale count (N7). SEEN AGAIN in step 10c: #239's review failed on the starter's readers and the WebKit runs (I3)
  and on eight journey cases with no feature-map row (I2).
- ACCEPTED: step 7's critics drove the real 212 px frame at every text size but measured the wrong thing: critic B's
  frame log read the canvas and the strip while the question was up, never the card's parts, and asked only from
  English; G17's critic took `short667-09-keep-japanese-question.png`, with both answers under the card's fade, and
  reported MEETS. The walk found both cuts after every merge (7-w, two FAILs). DERIVED: a critic brief names what is
  measured on each screen (every part whole inside each box that clips it, as `REVIEW.md`'s short-box lesson says),
  and every shot in a report is measured by the script that took it, never only taken. TRIGGER: a Gauntlet critic of
  a screen piece. LOOK FOR: a measure beside each shot in the critic's report. LANDS IN: the lead's critic brief.
  SEEN AGAIN in step 8 (briefed before this lesson existed): the strip's "Close Esc" and the two-second saved sign
  were never measured in the 212 px box (walk FAIL 1, design F1). Also DERIVED: a brief lists the short-lived parts
  too (signs, hints in each mode), not only the screens. SEEN AGAIN in step 10c: builder C's four "dyslexia" shots of
  the real example showed the usual letters (same byte sizes; the page declares no OpenDyslexic face, row 10c-n (c)).
  Also DERIVED: a shot named for a look shows that the look is on (the setting read back and the font drawn), else it
  is taken in the test game.
- ACCEPTED: the walk's FIX lines named only its two failing cases at Normal text; #202 was built to them and its
  first review failed on Bigger text 2 (122dac5, the same cut the design round found as F1). DERIVED: a finding or
  fix brief on a shell screen in a short box names the short-box lesson's whole list (Normal and Bigger 2, dyslexia
  letters, English and Spanish, each question both ways) as the fix's own criteria. TRIGGER: a FAIL or finding on a
  shell screen's fit. LOOK FOR: that list in the fix's acceptance criteria. LANDS IN: the walk's and the design
  round's FIX lines; the fix builder's brief.
- ACCEPTED: Fable 5.2 hit its usage limit on 2026-12-09; the design round stopped at 18:48 UTC with its pictures and
  no audit, it was seen at 19:19 (the coordinator's record), the owner's card came at 19:44 and the Opus stand-in wrote the audit at 20:02
  (1 h 14 lost); #202's review waited too. DERIVED: a stand-in model by rule (`CLAUDE.md` Settings, the rule-change
  pull request), and a thread stopped by a usage limit is started again on the stand-in in the same turn, from its
  files. TRIGGER: a thread reports or is found stopped by a usage limit. LOOK FOR: the new thread within the turn.
  LANDS IN: the coordinator's own loop.
- ACCEPTED: #197's builder cherry-picked the reviewer's audit and git kept the session's committer; `commit-authors`
  failed, and with no force-push the same work moved to a new branch and pull request (#198, opened 17:35, merged 17:58 UTC). DERIVED: a
  builder sets `user.name` and `user.email` to McThayDT in the checkout before its first commit or cherry-pick, and
  reads `git log --format="%an | %cn"` before each push. A second sighting makes it a pre-push hook. TRIGGER: a
  commit or cherry-pick in any session. LOOK FOR: McThayDT on both sides. LANDS IN: every builder's brief.
- ACCEPTED: twice in step 8 a journey on a touch profile pressed with Chromium's `click`, which sends mouse events:
  the replay's touch walk (G14-1) and the debug window's Speed line, where a finger acted one tap late (walk FAIL 2,
  #218). DERIVED: on `small-phone` and `tablet` a press is a finger (`touchscreen.tap`, or CDP touch for a canvas);
  row 8-ft makes it one helper. TRIGGER: a journey or critic run that presses on a touch profile. LOOK FOR: a touch
  press, not a click. LANDS IN: the builder's and the critic's brief.
- ACCEPTED: Examples #82 had auto-merge on at 15:13 UTC 12-15 and was not put in the merge queue until 17:52 (2 h 39),
  holding step 8's example; the same stuck case as Examples #69 and #70 on 12-08. DERIVED: whoever queues a merge reads
  the timeline for `added_to_merge_queue` within 10 minutes; if absent, DELETE `ccr/auto_merge` and PUT it again once.
  TRIGGER: auto-merge turned on. LOOK FOR: queued within 10 minutes. LANDS IN: every builder's brief; the pulse.
- ACCEPTED: in step 9 two fixes made the next defect and got past their critic's recheck: critic A's I1 fix put the
  mistake card above the touch controls, onto the picture of an upright phone (design round I2), and its I3 fix
  ("Loading" in the player's language) was rechecked in Spanish only, whose words come in the first file, not in
  Japanese, Chinese or Korean, whose words come later (design round I1). DERIVED: a fix brief names what the fix must
  not move (the mockup's board for that size) and every case the cause covers (each language path, not one
  language); the recheck measures those, not only the finding. TRIGGER: a fix for a critic's, reviewer's or design
  round's finding. LOOK FOR: the board and the cases named in the fix and in the recheck. LANDS IN: the lead's and the
  fix builder's brief. SEEN AGAIN in step 10: the card critic's I1 fix changed every short list in `Screen.svelte`
  (no test linked in Graphify); its recheck measured "Your saves" only, and #234's review then failed three rounds,
  each on the last fix's defect (I1, I4, I5); I5 shipped in row 10-cue. Also DERIVED: a fix is scoped to the screen of
  its finding; a fix that must change a shared shell file lists every screen that file draws and measures each.
  SEEN AGAIN in step 10c: "a pop-up in play never covers a control, a HUD chip or Pause" was fixed three times for
  the look in front of it (critic C R2-I1, then #239 review I1, both inside `'side' in place` in `Popups.svelte`, no
  test linked in Graphify); the design round found the other placements over the chips (I1, #243). Also DERIVED: a
  rule with branches (placements, modes, sizes) is checked once, outside the branches, and its test runs every branch.
- ACCEPTED: step 9's critic A ran 4 rounds and critic B 3, past the owner's cap of 2 (2026-12-09 14:03 UTC); the later
  rounds judged defects the earlier fixes made. DERIVED: the lead stops a piece at round 2 and writes what is still
  open as a `queue.md` row, as the cap says. TRIGGER: a critic's second FAIL on one piece. LOOK FOR: a queue row, not a
  third round. LANDS IN: the Gauntlet lead's brief.
- ACCEPTED: a pull request body edited over `gh api -X PATCH .../pulls/<n>` from a local file drops the preview job's
  link line; the job writes it only on open, push, reopen and ready, and the hooks then refuse ready (12-08, again in
  step 9). The hooks guard the drop only on `gh pr edit` and the GitHub MCP route (step 9 retrospective). DERIVED:
  start every body file from the body on GitHub now and keep its link line as it is. TRIGGER: a
  body edit. LOOK FOR: the `<!-- automata-preview-link -->` line in the file sent. LANDS IN: every builder's brief.
- ACCEPTED: step 10's "10-cue" case asserted a short list's `--fade` value (0.8, then 0.44) and was green while the
  band lay on an empty gap and 0 pixels changed (#234 review I5). DERIVED: a check that something shows measures what
  is drawn (pixels, or the box of the thing shown), never a CSS value. TRIGGER: a check of a fade, sign, mark or fit.
  LOOK FOR: a pixel or box measure, red before the fix. LANDS IN: every builder's and critic's brief.
- ACCEPTED: the damaged card's Spanish words measured 97 px in two cloud containers and 102 px in CI's small-phone
  piece, against a 103 px list; it passed locally and failed in CI (#234 review I4). DERIVED: font metrics differ
  between machines; a fit within about 6 px of its limit is not fixed until CI's piece is green, and a fix leaves more
  room than that. TRIGGER: a fit measure close to its limit. LOOK FOR: the margin named, CI's piece read. LANDS IN:
  the builder's and the reviewer's brief.
- ACCEPTED: the owner folded the Site's held row "Small phone: the examples frame" into step 10 on 2026-12-08 20:53
  UTC (Site `owner-rules.md`, "Fold into step 10 (go live)"; Framework rows 6-x and 7-dp point at it), and go-live
  later moved to after steps 10a to 10c. Step 10's spec (12-16) named no frame row, so no unit took it; it came back
  as the Site review's P2 and the design round's I3 after every merge, and the 03:21 UTC 12-16 card only restated
  the fold. DERIVED: a spec's planner reads every repo's `queue.md` for rows folded into or waiting on its step (held
  rows included) and gives each a unit or a written "not in this step, because". TRIGGER: a step's spec is written.
  LOOK FOR: each such row named in the spec. LANDS IN: the plan's brief.
- ACCEPTED: step 10c's criterion 20 said the Site frame is 80% of the screen "under 722 px of column" and that the
  computer keeps its height; the tablet's column is 524 px and the computer's 662, so both cannot hold. The plan audit
  checked every Framework number and never read the Site's widths; the builder chose "on a phone" (Site #181).
  DERIVED: a plan audit computes each size or threshold rule on every profile's real sizes, read from the repo the
  rule changes, and names the results. TRIGGER: a spec with a size rule. LOOK FOR: a result per profile in the audit.
  LANDS IN: the plan audit's brief.
- ACCEPTED: Examples #96 waited 1 h 30 (13:47 to 15:17 UTC 12-16) on an owner card: its builder asked the reviewer for
  a PASS in words and tried to post it, auto mode refused the comment and ready, as project notes from 12-09 said to
  expect. The hooks of all four repos read the verdict from the cherry-picked audit file since 2026-12-15 (Examples
  #83), so the line was not needed. DERIVED: once the reviewer's audit is cherry-picked, the builder marks the pull
  request ready and turns on auto-merge; it never asks for a PASS in words or posts one. A refusal of ready itself
  goes to the coordinator with its words, not to a card. TRIGGER: a review passes. LOOK FOR: no PASS comment on the
  pull request. LANDS IN: every builder's brief.
- ACCEPTED: five journeys failed only on CI's `small-phone` piece while #239 was built, one red run each (09:3x to
  11:10 UTC 12-16): the test game's 5 to 6 s round ended inside a case's real-time waits; most were fixed by a 120 s
  round on the case's game copy, found with CDP CPU throttling at 8x to 14x. DERIVED: a journey that waits in real time
  on the test game gives its game a round longer than the case, unless it tests the round's end; a builder runs a new
  real-time case once under CPU throttling before pushing. TRIGGER: a journey with a timed wait or a frame watch. LOOK
  FOR: the round set, or the throttled run named. LANDS IN: the builder's and the critic's brief.
- ACCEPTED: in O-1b #290, container `font-size` caps kept Bigger text 2 from enlarging copy. The controls strip
  could fit one hint too many before web fonts loaded or when the available width rounded up. DERIVED: compare
  computed sizes, remeasure when fonts load and floor the available width. TRIGGER: a text size or strip change.
  LOOK FOR: larger copy and whole hints at fractional widths. LANDS IN: `REVIEW.md`, Experience.
- ACCEPTED: in O-1b #290 Rev 2, a stale player number could put a `<PlayerChip>` on a disconnect notice.
  DERIVED: pass the player only for a player notice and render the chip only if the translation has its placeholder.
  TRIGGER: an optional slot in a notice. LOOK FOR: switch from waiting for a player to a disconnect and check
  that the chip disappears. LANDS IN: the notice review and regression case.
- ACCEPTED: with O-1b #291, Ubuntu `[computer]` `O7` timings fell from 0.80 / 1.20 / 5.00 ms at `d9e23da2` to
  0.40 / 0.80 / 1.50 ms at `a9698896` (min / median / max). DERIVED: isolate wall-clock specs from the second
  worker and avoid per-tick allocations for redundant rollback copies. TRIGGER: a browser timing budget.
  LOOK FOR: a `docs/superpowers/flaky/` record, an `alone` entry in `scripts/select-browser-tests.ts`
  and the slowest correction under 4 ms. LANDS IN: `REVIEW.md`, Experience, and the rollback review.
- ACCEPTED: in L-3 (Site #197), a fractional `calc()` height left a 1 px black seam on the framed preview.
  DERIVED: round the container height down with `round(down, ..., 1px)`. TRIGGER: a framed or overflowing surface.
  LOOK FOR: an unbroken edge at sizes that yield fractional heights. LANDS IN: `REVIEW.md`, Experience.

## Budgets

- None of this repo's own; CI on GitHub's runners (free, public repo). Fresh-agent runs use
  `ANTHROPIC_API_KEY` and `OPENROUTER_API_KEY`; capped at $25 a month (owner, 2026-12-01).

## Setup

- 2026-12-01 15:44 UTC: kit v8 installed (claude-md-kit tag `v8`, commit 38d7c37, Base 8, Apps 8). The setup check results follow
  in the setup pull request.
- 2026-12-08 12:13 UTC: kit updated to v18 (claude-md-kit tag `v18`, commit 558b682, Base 18, Apps 12), from the v15
  content it carried; the owner's request (2026-12-08 12:04 UTC, "fetch the latest claude kit, we dropped sonnet").
- 2026-12-08 16:02 UTC: correction to the line above: the files were v8 text, not v15 content. Checked line by line
  against kit v18 on this date (K-F, at 859238d); `.claude/kit/` pins the v18 text and `kit-match.test.ts` holds the
  files to it, with the project lines listed in `.claude/kit/differences.json`.

## Decisions still in force

- `@automataframework/art` is GPL-3.0-or-later (it copies unfake.js 1.4.0, which includes `imagequant`); every other
  package is MIT. Owner, 2026-11-27 14:22 UTC, PR #15.
- The shell's fonts come from `@fontsource-variable/bricolage-grotesque` 5.3.0 and `@fontsource-variable/figtree`
  5.3.0, as `devDependencies` of `/shell`. Owner, 2026-11-27 15:26 UTC.
- `/shell` keeps `typescript` 6.0.3 and `vite` 8.4.0 as `devDependencies` for the Svelte tools only; remove them once
  the Svelte tools load TypeScript 7. Owner, 2026-11-27 16:47 UTC, PR #22.
