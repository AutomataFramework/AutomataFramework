# `debug-window.spec.ts` 21: "a tap opens it ..., a tap folds it" on the computer

Cause: the test asked the window where "Hold still" is straight after the bar's label turned to "▶ Debug". The label
changes at once, but the window forgets its buttons only at its next animation frame (`debug.ts`, `frame()`:
`buttons.clear()`, then nothing is drawn while folded). On a slow runner the question came before that frame, so the
last open frame's "Hold still" was still noted.

- Seen: PR #243 run 49852131665, piece 2 of 10 (job 153614118978), `[computer]`, head 0c3ecc1 (a docs-only commit
  on top of ede610e, whose run passed every piece), 2026-12-16 16:59 UTC: `at(page, 'Hold still')` returned
  `{"left": 868, "right": 946, "x": 907, "y": 366.5}`, wanted undefined (`debug-window.spec.ts:132`).
- Fix: the test reads it until the window's next frame (`expect.poll`); a window that keeps a button after folding
  still fails.
- After the fix: 5 of 5 on small-phone locally (the computer profile's browser does not start in the cloud
  container); CI runs every profile.
- Never retried to green.

Closed: 2026-12-16, by the fix in `debug-window.spec.ts` (pull request #243).
