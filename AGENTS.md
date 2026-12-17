# Working in Framework

Use the [queue](docs/superpowers/queue.md) for order and status and the linked roadmap rows for requirements.
Follow [owner rules](docs/superpowers/owner-rules.md) unless a later decision supersedes them.

- Agree on observable results. Trace callers, test the change and review the diff. Use full words in names.
  Ask before changing product direction, UI mockups, dependencies, workflow, protections or approved golden pictures.
- Keep private names, projects, credentials, tool credits and session links out of public files, logs, commits and PRs.
  Keep previews behind Cloudflare Access. Ask before releases, tags, spending, account changes or real data writes.
  Keep npm trusted publishing in `.github/workflows/publish.yml`. Only the owner sets `latest`.
- Work on a branch. Never force-push, push directly to main, skip hooks, use admin merge or weaken checks.
  Report a mistaken refusal. Fix failures without retrying for green.
- For owner work use McThayDT <107786093+mcthaydt@users.noreply.github.com> as author and committer.
  Preserve other contributors’ identities. Include a truthful `Checked:` trailer. End owner PR descriptions with
  `Requested by **McThayDT**` and verify after every edit. Preserve the preview workflow’s link.
- Before ready or merge, check the playable preview for the current commit. Resolve findings and require review and
  green CI before merging through the queue with a merge commit.

## Verification checklist

Use Node 24, pnpm 10 and Bun from the repository root.

- [ ] Run `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test` and `pnpm build`.
- [ ] Check line budgets with `bun scripts/check-line-budgets.ts`. Split oversized parts.
- [ ] For product changes run the affected journeys with `pnpm test:browser` and play through the change.
  Build the test game and starter with `node scripts/preview.ts build <empty-output-directory>` and serve locally.
  Update the [feature map](docs/superpowers/features.md) and public example when behavior changes.
- [ ] For workflow changes run `actionlint` and check gate results for PRs, queue entries and main.
- [ ] Run `git diff --check`, inspect staged changes and report what passed or could not run.
