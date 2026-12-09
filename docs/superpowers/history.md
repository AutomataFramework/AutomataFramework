# History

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
  line for a head the reviewer did not name. It lowers no lane and skips no check.

## Approved screens

- 2026-12-02, #126 at 7c6cea0: the test game's main menu with no save, with "Bring in a save" (phone, tablet, computer)
- 2026-12-08, #162 at 0f09b76: step 5 Saves, the reviewer's 57 pictures at three sizes
  (https://claude.ai/artifact/Gvx7YCdELTGpxBhGjK2o3t), including the saving sign top right over a screen (the
  mockup had it bottom right). Owner, 22:56 UTC: "Approved".
- 2026-12-09, #173 at 4771372: step 5 design round fixes F1, F2, F3, F6 (save cards stack when narrow, both answers in
  a short box), shown on https://claude.ai/artifact/PpxEKTJUvHXhKqdTerygmu. Owner, 02:23 UTC: "approved".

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
