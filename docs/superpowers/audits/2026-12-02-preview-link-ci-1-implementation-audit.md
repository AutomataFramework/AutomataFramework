Task: lane 3 review of the preview-link-in-CI change (Framework #80, Examples #51, Site #152)
Last commit examined: Framework 25e4030, Examples 4d45ad4, Site 2287ac8
Next step: builder fixes the one Important finding; this reviewer rechecks only the fix diff
Open decisions: none

# Preview link in CI, implementation audit 1

Reviewer: Fable 5.2, medium. Read `REVIEW.md` and the `review` skill from Framework `main`. All three pull requests carry the
same change (workflow `environment:` + `scripts/preview.ts body` step + unit tests), so the findings apply to all three.

## Verdicts

- Framework #80: `25e4030 FAIL: 1 important`
- Examples #51: `4d45ad4 FAIL: 1 important`
- Site #152: `2287ac8 FAIL: 1 important`

## What ran

| Check | Result | Evidence |
| --- | --- | --- |
| CI on each head | all green | check-runs on 25e4030 (20 runs incl. `preview`, `gate`), 4d45ad4 (11), 2287ac8 (10), all success or skipped |
| Unit tests, Framework at 25e4030 | 14 pass, 0 fail | `bun test tests/scripts/preview.test.ts` in a worktree of the head |
| Body edit by the bot, not by hand | yes | Framework preview job log 143201783753, 03:50:21Z: "Put the link at the top of the pull request: https://pr-80-..." |
| Body layout on all three | link line is line 4, under the 2 attribution lines and a blank; last line still `Requested by **McThayDT**` | `gh api .../pulls/{80,51,152}` |
| Idempotence | second call returns null on every shape tried | probe of `bodyWithLink` on: empty, plain, attribution(2 lines), attribution(1 line), leading blank lines, marker-only line; second push on #80 (0a5026d -> 25e4030) left one link line |
| Human text kept | yes | only a line whose end is the marker is rewritten, in place; nothing else moves; a body already holding the link is left alone |
| Reaches | matches | Graphify file neighbours (Framework @44dce83, Examples @9768b3c): `scripts/preview.ts` is used only by `tests/scripts/preview.test.ts` (+ the workflow). New exports have no other callers. |
| Links open and play | yes | timed shots in `/mnt/project-files/audits/preview-link-ci-screens/` (below) |

### Links, looked at twice

- Framework pr-80: 200, "Test game". After English -> OK -> New game: at 0.5 s `Stars 0 Time 6`, at 3.5 s `Stars 0 Time 3`
  with the square moved right (held ArrowRight). No page errors. `fw80-3-english-play-0.5s.png`, `fw80-4-english-play-3.5s.png`.
- Examples pr-51: 200, "Pick an example" with 6 big links (Starter, Open a window, Move by gamepad, Move by touch, Draw shapes, Splat).
  Starter at 0.5 s shows the white square top left; at 3.5 s (ArrowRight held) it has left that spot. No page errors.
  `ex51-0-open.png`, `ex51-1-play-0.5s.png`, `ex51-2-play-3.5s.png`.
- Site pr-152: 200, "Automata Framework: coming soon", waitlist page renders, no page errors. `site152-0-open.png`, `site152-1-3s.png`.

### Permissions and secrets

- Trigger is `pull_request` (not `pull_request_target`), and the job is skipped unless the head repo is this repo, so a fork never
  reaches the token or the Cloudflare secret. Unchanged by this diff.
- Token scope: job keeps `contents: read`, `pull-requests: write` (log confirms: Contents read, Metadata read, PullRequests write).
  `PATCH pulls/{n}` needs exactly that. No new permission, no new secret. `CLOUDFLARE_API_TOKEN` still only on the two Cloudflare steps.
- The PR body is untrusted text; it is read and written only inside node via JSON, never interpolated into shell. The link comes
  from wrangler's own output. `edited` is not a trigger and GITHUB_TOKEN writes don't start workflows, so no loop.

## Findings

### 1. One shared `preview` environment: every new deployment marks the others inactive, so the "View deployment" button goes away

UNIT: `.github/workflows/preview.yml` (`environment.name`), in all three repos.
TAG: Important.
REQUIREMENT: acceptance criterion "This pull request shows a 'View deployment' button that opens the game."
REASON: GitHub gives each new successful deployment `auto_inactive`: every earlier non-production, non-transient deployment with the
same environment name in the repo becomes `inactive`, whatever its branch. With one environment named `preview`, the next pull
request's preview run, or any merge to `main` (the push run uses the same environment), turns this pull request's deployment inactive
and its "View deployment" button disappears. It only holds while this PR is the newest one to deploy.
EVIDENCE: Framework deployments in `preview`: 8215965964 (0a5026d) has statuses `success` 03:47:32Z, then `inactive` 03:50:32Z, the
moment 8215999291 (25e4030) succeeded (`gh api repos/automataframework/automataframework/deployments/8215965964/statuses`). Same
repo + environment name is all the rule keys on, so a different PR or `main` does the same thing.
EXPECTED: every open pull request keeps its own active deployment and button until its own next push.
FIX: give each pull request its own environment, e.g.
`name: ${{ github.event_name == 'pull_request' && format('preview-pr-{0}', github.event.pull_request.number) || 'preview' }}`, and
extend the workflow test to require the PR number in the environment name. Files: `.github/workflows/preview.yml`,
`tests/scripts/preview.test.ts`, in each repo. Check: open (or reuse) a second PR's preview run, then read the first PR's newest
deployment status: still `success`. (Leaves one environment per PR; the existing "clean up old previews" queue row can cover them.)

### 2. Nit: a person's line that ends with the raw marker is overwritten

`bodyWithLink` treats any line ending in `<!-- automata-preview-link -->` as the bot's. A person writing the bare marker at the end of a
line (outside backticks) loses that line. Very unlikely; the test already covers the backticked case. No change needed now.

### 3. Nit: Framework #80 body says "13 pass"; the head runs 14.
