# `shell.spec.ts` journey stays on pause after the lose round's "Main menu", "Leave"

Cause: a race condition in the test helper, not in the shell. A dialog gives its main answer the focus one frame late
(`first` in `Dialog.svelte`), and under a dialog the screen is not drawn, so in that frame the page itself (`body`)
has the focus. `choose` in `packages/shell/tests/lib/fixture.ts` read the focused part's words with `textContent`,
and the page's words are every word on it: they begin with the question's title, "Leave the game? What you did since
your last save will be lost. Keep playing Leave". That starts with "Leave", so `choose` pressed Enter on the page,
which presses nothing; the question stayed up and the game's screen stayed "pause". It shows only when the CI machine
is busy enough that no frame is drawn between the dialog opening and `choose` reading the focus. The shell's own
focus code (`focusDue`, `settleFocus`) was not at fault, and the missing wait for the pause screen was not the cause
(`choose` waits for its button first).

- Seen: CI run 48212724912 (`ci`), job "browser 4 of 10" (147992931785), `[computer]` (Chromium), on pull request
  #173 head c09e2d8, 2026-12-09 02:27 UTC. That commit only adds two lines to `docs/superpowers/history.md`; the
  piece ran it next to `newcomer.spec.ts` (49 s, the heaviest journey), 2 workers.
- What: `packages/shell/tests/journeys/shell.spec.ts:71`: after `send('pause')`, `choose(page, 'Main menu')` and
  `choose(page, 'Leave')`, "Waited for the screen "menu" but the game showed "pause"." 29 passed, 1 failed, 4 skipped.
  The run kept no trace or report for that piece.
- Green before: CI on #173 head 4771372 (the same product and test files) and on `main` 86f838c.
- Locally on c09e2d8: 30 of 30 passed (`--repeat-each=30 --workers=4`, computer); 12 workers on 4 cores only timed
  out in setup, so it told nothing.
- Never retried to green.
- Proven (Chromium, computer profile): with the dialog up and its focus taken away (`blur()`, the state of the frame
  before its focus lands), the page's focused text read "Leave the game? …", and `choose(page, 'Leave')` failed every
  time with the same "showed pause" as CI. The same risk sat in the first round's "Leave" (line 32) and in `focusBy`
  (`focusedName` read the page's `textContent` too).
- Fix: `choose` and `focusBy` read no name while the page itself has the focus, so they press an arrow, which moves
  the focus into the dialog first. The journey "a button is pressed by keys even before the dialog has given out its
  focus" in `shell.spec.ts` presses "Leave" with nothing focused and fails without the fix. The journey also now
  waits for the pause screen before "Main menu", as the first round does.

Closed: 2026-12-09, by the pull request that changed `choose` (queue row 5-l).
