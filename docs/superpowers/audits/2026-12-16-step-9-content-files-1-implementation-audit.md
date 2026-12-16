51e564a PASS

- Task: the one review of Framework #217 (step 9, S9-1), criteria 1 to 15 of the spec.
- Last commit judged: 51e564a (claude/project-thread-wxkxlr), the recheck of the fix. The reviewer commits only this file.
- Next step: none for the reviewer; the builder cherry-picks this file and merges.
- Open decisions: none.

## Recheck at 51e564a

The line before: `8855c80 FAIL: 2 Important`. **Now: 51e564a PASS.** Only the fix was read: e532ee2 (two test
files, 54 lines added, no source file touched) and the pull request body; 51e564a is this audit, cherry-picked.

- **I1 (a): fixed.** `live-content.spec.ts` "a change saved while the page is hidden is taken once it shows again and
  play goes on": the page is hidden (the game pauses), a level with a moved star is saved, the page shows, play
  resumes, the star is at 100, 100 and the page was not loaded again. Ran here on `computer`: the whole file, 13 of
  13 pass.
- **I1 (b): fixed, and it fails by itself.** `session.test.ts` "New game pressed while Continue is still being made
  ready": the read of episode two is held, `prepare('continue')` is begun, New game is pressed, the read is let go,
  and the state is still the fresh new game in episode one. Ran here: 32 of 32 pass. With `|| started` taken out of
  `prepare` (`play/session.ts`, by hand, then put back) the case goes red: the state after the read is the save's,
  not the new game's.
- **I2: fixed.** "Changed checks, named" now has a line for each file listed in the finding; criterion 15 is ticked
  and names the three `tablet` runs with their jobs; criterion 8 names `live-content`'s run and time; the two "not
  run" lines are gone; the body's last line of its own is "Requested by **McThayDT**" (the proxy's footer under it
  is the accepted one).
- CI at 51e564a (run 49683529296 and the checks runs beside it): every job ended and every one is green: `plan`,
  `rules`, `lint`, `typecheck`, `test`, `build`, `budgets`, `browser 1 of 10` to `browser 10 of 10`, `browser-all`,
  `gate`, `preview`, `commit-authors` (three runs), `private-names` (three runs). None cancelled, none failed.
- Not run again: lint, typecheck and the other journeys here (no source file changed since 8855c80; CI ran them all).

Two new Nits, neither blocking:

- **N7.** The body's line for `core/tests/node-only.test.ts` and `shell/tests/build.test.ts` gives the wrong why:
  both lists lost smol-toml (D2), and `build.test.ts` now follows imports into the shell's own chunks; neither list
  grew by `./kinds` and `./live`. The body's "Checked:" line still says 1201 pass (1202 with the new case).
- **N8.** The hidden-page step saves and shows the page with no wait between, so the change may reach the page after
  it shows. Waiting for the dev server's message (`changes()` from `openMarked`) before `setHidden(page, false)`
  would make it the case the spec means every time.

The first review, as written at 8855c80, follows unchanged.

# Step 9 Content files (S9-1): implementation review

Reviewer: Fable 5.2, medium. Spec: `docs/superpowers/specs/2026-12-09-step-9-content-files-design.md`, criteria 1 to
15, "Edge cases", "Boundaries", "Review focus". Criteria 16 to 18 belong to the Examples, Site and slice-end units.
`REVIEW.md` and the feature map were read from `main`. Both critics' audits (card and tip; preloading and episode
reads, each PASS at 1a44235) say what was already judged; this review did not judge those parts again, it read what
changed since (efaeb9b, 8855c80) and everything the critics did not have: criteria 1 to 6, 8 and 15, `## Reaches`, the
changed checks and CI.

**Verdict: 8855c80 FAIL: 2 Important, 6 Nit.** Both Importants are small: two test cases the spec names, and words
owed in the pull request body. Nothing found is wrong in what a player or a person making a game sees.

## What ran (at 8855c80, this container, and CI)

- `pnpm install --frozen-lockfile`, `pnpm build`: done, no error.
- `pnpm test` (`bun test --isolate`): 1201 pass, 0 fail, 166 files.
- `pnpm typecheck`: 0 errors in 455 files; svelte-check 0 errors. `pnpm lint`: clean, 592 files formatted.
- `bun scripts/check-line-budgets.ts`: every row inside its budget (core/content 749 of 800, core/rest 2855 of 3000,
  shell/play 350 of 350, shell/navigate 449 of 450, shell/start 696 of 700, shell/live-card 244 of 250).
- Journeys, Chromium, `small-phone` and `computer`: `episode-files`, `preload`, `loading-tip`, `live-content`
  (computer only) and `episodes`: 38 of 38 pass. Preload counts read: small phone 1 / 3 / 2 / 3, computer 1 / 4 / 1 / 4
  (new guessed, new not guessed, Continue guessed, Continue not guessed).
- The preview, https://pr-217-automata-framework-preview.ruken-beta.workers.dev (ultimate edition), driven by
  clicks and keys at 360 by 640 (touch), 810 by 1080 (touch) and 1280 by 720: loading, "Turn your screen sideways",
  "Pick your language", the menu, New game. Play began 37 to 59 ms after the press with no loading screen; ticks at
  0.5 s and 3.5 s were 31 and 212, 31 and 214, 32 and 214; `level-2.json` was never fetched before episode two; no
  page error and no failed request. In this built game `window.__automata.changeContent` is there (the port), a bad
  change answers `"stars" should be a list, not "many".` with line 2, and no card shows (the card is dev only).
- A throwaway probe of core's check (not committed): twenty files through `loadGame`. The sentences of criterion 2
  came out as the spec writes them (`"speed" should be a number, not "fast".` / `Write it like 4, with no quotes.`;
  `"speed" is 400, but the most it can be is 20.`; `"sped" is not something a level file has.` / `Did you mean
  "speed"?`; `"colour" should look like "#ffe92e", not "yellow".`; `"mode" should be "easy" or "hard", not
  "medium".`; `"x" is missing from Thing 3.`; `content/level.toml is not a JSON file.`), each on its own line. Two
  holes are N1 and N2.
- A throwaway step in `live-content.spec.ts` (not committed, the file put back) for I1's first case.
- Graphify (index at e97413a, before this branch): callers of `loadGame` (2D `run`, shell `loadFiles`, tools `gate`
  and `loadCode`, five tests), `defineKind` (core `controls.ts`, shell `defineShellKinds`, five tests) and
  `createSession` (`start.ts` `begin`, `session.test.ts`). All are in `## Reaches` or changed in the diff. A search
  of the files at 8855c80 finds `session.load` and `session.nextEpisode` called only in `navigate.ts`, and no
  `defineKind`, `defineShellKinds`, `schemas` or TOML left in any package's `src`.

## CI at 8855c80 (run 49681018778, and the checks runs beside it)

Every job ended. Green: `plan`, `rules`, `lint`, `typecheck`, `test`, `build`, `budgets`, `browser 1 of 10` to
`browser 10 of 10`, `browser-all`, `gate`, `preview`, `commit-authors` (three runs), `private-names` (three runs).
Not green: one `commit-authors` and one `private-names` job of run 49681018793 are `cancelled`; the same two jobs
ran again at this commit and passed, so nothing was left unjudged. No job failed.

The `tablet` (WebKit) runs the spec asks to be named: `episode-files.spec.ts`, 5 of 5 pass, in `browser 9 of 10`;
`preload.spec.ts`, 1 of 1, in `browser 8 of 10`; `loading-tip.spec.ts`, 4 of 4, in `browser 10 of 10`.
`live-content.spec.ts` ran on `computer` in `browser 10 of 10`. `newcomer.spec.ts` (the changed template's reader)
passed on all three profiles.

## Important

**I1. Two tests the spec's "Edge cases" names are not there.**
- UNIT: `packages/shell/tests/journeys/live-content.spec.ts`; `packages/shell/tests/features/play/session.test.ts`.
- REQUIREMENT: criterion 15, "The edge cases under "Edge cases" each have their test"; `REVIEW.md`, "A case with no
  line, or checked only by reading the code, is Important".
- REASON: (a) "A change saved while the page is hidden is taken when it shows again (the journey hides the page,
  writes, shows it, reads the change)": no journey hides the page. (b) "Leaving the menu by pressing the other button
  while the guess is being made: the guess is dropped and the press works as today (criterion 13's unit case)": no
  case presses while `prepare` is still waiting on its read (critic B's N9, left as a note there).
- EVIDENCE: a search of `live-content.spec.ts`, `tests/lib/live-game.ts` and the `live` and `live-card` unit tests for
  "hidden" and "visibility" finds nothing. `session.test.ts` "a dropped pick, the other button, or play already
  begun" awaits `prepare` to its end before each press.
- What the behaviour does today: (a) holds. My throwaway step played, hid the page (the game paused), saved a level
  with a star moved, showed the page and resumed: the star was at 100, 100 and the page was not loaded again. (b) was
  read in the code only (`started` is checked after the wait in `prepare`), which is why it needs its case.
- EXPECTED: each is a test that fails by itself.
- FIX: one step in `live-content.spec.ts` (hide as `saves.spec.ts` does, write, show, resume, read the star and the
  mark); one case in `session.test.ts` with a `readEpisode` that is held: `prepare('continue')` begun, New game
  pressed, the read let go, and the state is the fresh new game, not the save. Only those two files.

**I2. The pull request body does not name every changed or deleted check, nor three lines the spec asks it to carry.**
- UNIT: the body of #217.
- REQUIREMENT: `REVIEW.md` Lessons ("A new or changed check in a test: the body names the change that turned it
  red; with none, Important"); `review` ("A changed or deleted test ... is named in the body with why"); criterion 3
  ("its two cases are changed to another test file of the same kind, and that change is named"); criterion 8 ("its CI
  time named in the pull request"); "Review focus" (the `tablet` runs "are named in the pull request").
- EVIDENCE: "Changed checks, named" lists six. The diff also changes or deletes these, with no line:
  `tests/scripts/select-browser-tests.test.ts` (the sample path, `toml.test.ts` to `page.test.ts`);
  `core/tests/features/content/isolation-a.test.ts` and `isolation-b.test.ts` (deleted; the spec said they move);
  `shell/tests/features/formats/toml.test.ts`, `shell/tests/fixtures/toml/` and the TOML case of `locate.test.ts`
  (deleted); `tools/tests/features/commands/plays.test.ts` (the level's `required` is now `['goals']`);
  `core/tests/node-only.test.ts` (smol-toml out of the list); `shell/tests/build.test.ts` (smol-toml out, imports now
  followed into chunks); `shell/tests/architecture.test.ts` (`loading` moved under `error`) and `tests/lib/layers.ts`
  (`kinds.ts` and `live.ts` sit over every layer); `tests/scripts/check-line-budgets.test.ts` (the planted file moved
  from core to 2d; thirty-two rows to thirty-eight); the tests moved off `defineKind` (`apart`, `episodes`, `controls`,
  `layouts`, `mouse`, `page`). The body still reads "15 ... tablet (WebKit) runs come from CI here; not run locally"
  and "Tablet (WebKit) not run here: assumed to pass, not tested, until CI", and names no CI time for `live-content`.
- EXPECTED: each changed or deleted check has its line and its why; the three `tablet` runs are named with their job
  (they are above); the dev-server project's CI time is named; criterion 15 is ticked once I1 is in.
- FIX: the body only. Each of these changes is right in itself (I read every one): this is words owed, not a wrong
  check.

## Nit

- **N1. A content file of the kind `constructor` stops the load with a thrown error, not a sentence.** `kinds` is a
  plain object, so `kinds[entry.kind]` finds the object's own maker and `kind.check` is not there. Evidence (probe):
  a listed file of kind `constructor` gives `TypeError: undefined is not an object (evaluating
  'kind.check.safeParse')`; a kind of that name listed under `"kinds"` is said to be "listed twice". It is the only
  name the id pattern lets through. Fix: `Object.hasOwn` in `checkFile` and `readKinds` (`core/content/load.ts`,
  `kinds.ts`), with one case.
- **N2. A kind file that is a list, not a group, is taken and checks nothing.** Probe: `content/kinds/level.json`
  holding `[1,2]` loads with no mistake. Fix: name it as "not a shape the game can read", as a wrong `type` is.
- **N3. `automata check` lost two of its plainer sentences.** A drop-down inside a drop-down now reads `"type"
  cannot be "section" here.` and an empty one `"items" has 0 things, but needs at least 1.`, where `main` said `The
  drop-down "inner" is inside ...` and `The drop-down "go" has no rows` (named in the body; the running game gains
  the same words, which is better than its old ones). `check/sections.ts` can no longer be reached for those two
  cases: either give the screen kind those sentences, or take the dead branch out (DRY).
- **N4. Where the code sits differs from the spec's file table, with the same result.** A kind file outside
  `content/kinds/` is named by core's `readKinds` ("Move it to content/kinds/..."), not by `check/layout.ts`, and
  `check/systems.ts` needed no change to know `reload`. One place for the rule is the better call; no fix asked.
- **N5. A live change to a file whose episode is not read yet is kept without its episode being in**
  (`replaceContent` writes `files[id]` and leaves `episodesIn`), so `content(id)` answers before `loadEpisode`. Dev
  only, and the later read gives the same file. A note for when that code is next touched.
- **N6. Core's budget grew by the split.** 3500 became 800 and 3000. The shell's splits did the same under the
  owner's "split it, do not ask me", so this follows the precedent; said so the owner can see the sum.

The critics' open notes stand as they wrote them (critic A: N3, N4; critic B: N1 to N7); N9 is I1 (b) here.

## efaeb9b, read on its own

`navigate.ts` now shows play only when `session.nextEpisode()` has ended, as Continue does. The flow is already at
play while the read runs and the loop steps nothing (`reading`); a second press of "Play next episode" is not taken,
and a pause sent during the read ends on the pause screen of episode two. The 2 s journey reads the screen is still
`next` under the loading screen, then `play` in episode two; it passed here on both profiles and on WebKit in CI.

## Edge cases (`REVIEW.md`: one line each)

- **Leaving mid-request.** An editor's two writes: `live-content.spec.ts` "an editor that saves in two writes", ran
  here (computer) and in CI: PASS. A change saved while the page is hidden: no test (I1 a); my throwaway run: holds.
  Pressing the other button while the guess is made: no test (I1 b): FAIL until it has one.
- **A slow or failed network.** `episode-files.spec.ts`: the 2 s read shows the loading screen with a tip; the failed
  read names `content/level-2.json`; the quiet read that fails after the press is read again. Ran here on small-phone
  and computer and in CI on tablet: PASS. `loading-tip.spec.ts` "slow files": PASS on all three.
- **The smallest phone.** The card and the tip at 360 by 640, 640 by 360 and in the 212 px box at Normal and the
  biggest text: critic A's measures at 1a44235 (PASS), and `live-content.spec.ts`'s five size cases and
  `loading-tip.spec.ts` at the biggest text ran here again: PASS. The preview driven at 360 by 640: PASS.
- **WebKit.** None in this container. CI ran the `tablet` profile for `episode-files` (browser 9 of 10), `preload`
  (browser 8 of 10) and `loading-tip` (browser 10 of 10): PASS. `live-content` on WebKit is "assumed to pass, not
  tested" until the owner's walk, as the spec says.

## What holds

- One pipe (`checkFile`) behind the load, the episode read and the live change; one table of words (`say.ts`); no
  checker's word reaches a person (the banned-word case, and the probe).
- Kinds are per game in its context; core's own are `coreKinds`; the shell's come in through `{ kinds: shellKinds }`
  in the shell and in `automata check`; `automata content` no longer runs the game's code.
- A failed change changes nothing; a good one runs `reload` once before the next step, never inside one, and drops
  the kept round; a play with no change hashes as before (unit cases).
- TOML is gone from every package's source, the lockfile and the feature map.
- `live.js` and the card are not in a built game (`build.test.ts`, and the preview shows no card).
- The parts table, the layer list and the line budgets agree and pass.
- The body ends with "Requested by **McThayDT**" and carries its preview link.
