# `cues.spec.ts` "with Read menus out loud, each screen title and each part with the focus is said" on the computer profile

Cause: two races in the product, the same family as `2026-12-08-settings-arrow-as-screen-opens.md` and
`2026-12-09-settings-keys-keep-english.md`. The test opens the language screen and at once has Playwright focus
"Español" and press Enter. When that lands before the screen's first frame:

1. A key on a screen first settles the screen's own focus (`settleFocus`, then `focusScreen` in
   `packages/shell/src/features/navigate/navigate.ts`), which moved the focus off "Español" to the screen's first
   part, "English ✓". Enter then pressed English, already on, so no "Keep it?" was asked.
2. The narrator (`packages/shell/src/features/access/narrate.ts`) reads a new screen's title on its first frame and
   says it alone 250 ms later unless a part takes the focus first. A part focused before that frame spoke without the
   title, and the title was then said alone, after it: the test's last line heard was "Language".

A player who clicks, taps Tab or presses a key in that frame hits the same thing.

- Seen: the merge queue's run for #248 (run 49897387721, `ci`), job "browser 2 of 10" (153774564138), `[computer]`,
  2026-12-16 20:35 UTC: `Expected pattern: /^¿Seguir en Español\? 10 segundos\. .*Seguir en Español$/, Received
  string: "Language"` (`cues.spec.ts:49`). 163 passed, 1 failed, 51 skipped. #248 left the queue.
- Green before: the same test in #248's own run (49892880677, mode all, on 0cd776d, the same `main` 9e806b4 under
  it). #248 does not touch the screens' focus or the narrator.
- Never retried to green.
- Traced (Chromium, computer profile): two new tests in `cues.spec.ts` put the press before the first frame on
  purpose. "Enter on a part focused before a new screen draws its first frame presses that part" holds the page's
  frames, focuses "Español", presses Enter, then lets the frames go: without the fix it fails every run with
  "English, chosen", as in CI. "a part focused before a new screen draws its first frame is said with the title, and
  the title not again" fails every run without the narrator's fix.
- Fix: the screen's late focus stands aside when the player focused a part of the new screen since it opened
  (`packages/shell/src/features/screen-focus/screen-focus.ts`, split out of `navigate`, which was 449 of 450), as
  the dialog's (#172) and the language row's late focus already do. The narrator reads the title on the first focus
  when that comes before the frame, and then does not say it again.

Closed: 2026-12-16, by the pull request that changed `screen-focus.ts` and `narrate.ts` (#248).
