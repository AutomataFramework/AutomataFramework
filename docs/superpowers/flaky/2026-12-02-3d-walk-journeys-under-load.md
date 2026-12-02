# 3D walk journeys fail now and then in a full local browser run

Cause: not found yet. Seen only under load (the whole Playwright run on two profiles, about 7 minutes); each passes
alone and in the next full run.

- Seen: 2026-12-02, cloud container, branch `claude/project-thread-ezzm7j` at the merge of `main` (b1569fe, before
  commit), profile `computer`:
  - `packages/3d/tests/journeys/walk.spec.ts` "by touch: the stick walks through all three areas …"
  - `packages/3d/tests/journeys/walk.spec.ts` "over the shoulder: backing into the wall pulls the camera in to near …"
  The failure messages were not kept (the next run wrote over `test-results/`). The next full run: 151 pass, 6 skipped.
- Earlier the same day the touch walk failed under load with the camera not turning after a touch drag; the cause was
  a touch stick push let go before the game read it, fixed in 74e2f92 (`core input/read.ts` keeps the last push until
  the next read). This new failure may be another cause.
- Likely place to look: `walkEast` and `ticks` in the journey wait on game ticks, but a touch or mouse push lasts one
  frame; a slow frame can still drop or stretch a push.
- Next: keep the failure output the next time (`--reporter line` with the error lines saved), then fix the cause or
  delete the check. Open until then.
- Seen again: 2026-12-02 02:54 UTC, CI `browser 4 of 6`, profile `tablet` (WebKit), head d5888c3: "by touch …" failed
  with `There is no on-screen stick.` at `walk.spec.ts:60`, called from the walk to the gate (`walkEast(…, 'cutscene')`).
  Cause found for this one: the cutscene can start between `walkEast`'s look at the camera and the next push, and a
  playing cutscene hides the stick. Fixed in the test's `touchStick`: a missing stick while a cutscene plays lets go and
  returns; a missing stick with no cutscene still fails. The two earlier local failures had no output kept, so this
  file stays open until a full run under load passes without them.
