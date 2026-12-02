Task: recheck of the fix for finding 1 (shared `preview` environment) in Framework #80, Examples #51, Site #152
Last commit examined: Framework 6e2a285, Examples 6b3bcf7, Site 38503c1
Next step: none; all three PASS
Open decisions: none

# Preview link in CI, implementation audit 2 (fix recheck)

Reviewer: Fable 5.2, medium. I read only the fix diffs: 25e4030..6e2a285, 4d45ad4..6b3bcf7 and 2287ac8..38503c1.

## Verdicts

- Framework #80: `6e2a285 PASS`
- Examples #51: `6b3bcf7 PASS`
- Site #152: `38503c1 PASS`

## Finding 1, rechecked

- Each diff touches only `.github/workflows/preview.yml` and `tests/scripts/preview.test.ts`, which stays inside the fix's scope.
- The environment name is now
  `${{ github.event_name == 'pull_request' && format('preview-pr-{0}', github.event.pull_request.number) || 'preview' }}`,
  with a comment that says why. Pushes to `main` keep using `preview`.
- The new test pins that expression. Framework and Examples match it with `toContain`; Site uses an equivalent regex.
- Live: the deployments are in their own environments: Framework 8216173212 in `preview-pr-80` (status success,
  https://pr-80-automata-framework-preview.ruken-beta.workers.dev), Examples 8216173643 in `preview-pr-51` at 6b3bcf7, and
  Site 8216174217 in `preview-pr-152` at 38503c1. A deployment for one PR no longer marks another PR's deployment inactive.
- CI on the heads: Framework 20/20 success, Examples 11/11 success, Site 9 success + 1 skipped (docs-only matrix row).
- Side effect, a note only: there is now one GitHub environment per pull request. The existing queue row for cleaning up old
  previews can remove them too.

The nits from audit 1 still stand. They don't block the merge.
