# `newcomer.spec.ts` fails when npm's registry goes idle during the first `npm install`

Cause: a network dependency. The journey's `npm install` of the packed tarballs reaches `registry.npmjs.org`; the
connection went idle and npm gave up (`EIDLETIMEOUT`, "Idle timeout reached for host `registry.npmjs.org:443`"). This
is the stall `2026-12-02-newcomer-journey-silent-stall.md` closed, now failing fast and naming the command, as that fix
meant it to.

- Seen: `ci` run 47026662174, job "browser 1 of 6" (143981198569), `[small-phone] newcomer.spec.ts:172`, on #136 head
  be5326c, 2026-12-03 03:22 UTC. The other five pieces were cancelled when it failed, so they did not report.
- Also seen outside this journey: `main` push run 47025023001 at 2ee104d, job "lint" (143975746766), 03:12 UTC: pnpm's
  own self-install (`pnpm/action-setup`) hit the same `EIDLETIMEOUT`. So it is the registry from CI, not the journey.
- Green: the same journey passed in piece 1 of `ci` run 47025991475 on #136's previous head 7f59f13, 15 minutes before;
  #136 does not change `packages/tools/` or the shell's dependencies (only a dev dependency, which a packed tarball does
  not install). Never retried to green.
- Fix: not made here. The step the earlier record names is to stop the journey reaching the registry (a warm npm cache
  in CI), a CI workflow change (lane 3) of its own; reported to the coordinator for the queue.
- Reopen the earlier record's line of work if `npm install` times out again.
- Also seen: #137's `ci` run 47036634954 at 0580c3b, job "browser 1 of 6" (144014443544), the same `npm install`.
- Fixed by #139 (`docs/superpowers/specs/2026-12-03-ci-npm-cache-design.md`): pnpm comes from our own setup step
  (`.github/actions/setup-pnpm`), cached per version, in place of `pnpm/action-setup`; the browser job keeps the
  journey's npm cache in `~/.npm-journey` and runs npm offline on an exact hit, so a warm run never asks the registry.
  `tests/ci-caches.test.ts` keeps that shape. A cold cache still downloads once, bounded (30 s fetch timeout, 3-minute
  step). On #139's warm run, `ci` 48049193685 at c418c4f, all six pieces hit the journey cache with
  `npm_config_offline: true` and the journey passed on small phone, tablet and computer.

Recorded: 2026-12-03 03:23 UTC.

Closed: 2026-12-08, by #139 (merged as 6461152; offline journey in `ci` run 48049193685).
