# `saves.spec.ts` "13, 13a: by keys, save into a slot…": "Save over it" kept the old save

Cause: a race condition in the shell. A question (`packages/shell/src/features/parts/Dialog.svelte`) gives its main
answer the focus on its next frame, so the key that opened it does not answer it too. The test reached "Save over it"
by arrows before that frame came, then the late focus put it back on "Keep it", and Enter kept the old save. Slot 1
read the same as before (`saves.spec.ts:138`). A quick player on keys or a pad could hit the same thing. It is the
same kind of late focus that `settleFocus` already handles for screens.

- Seen: CI run 48191374148, job "browser 1 of 10" (147919999322), `[computer]` (Chromium), on pull request #172 head
  1821cda, 2026-12-08 23:57 UTC. That pull request does not touch dialogs or saves; the same test passed locally on it.
- Never retried to green.
- Fix: the question's late focus stands aside when the focus is already inside it. A new journey, "13b: arrows
  pressed the moment a question opens are kept", opens "Leave the game?" and sends two arrow taps before the next
  frame. It failed every run on the old code ("Keep playing") and passes on the new ("Leave").

Closed: 2026-12-09, by #172 (CI run 48192964661 green on 77609dc).
