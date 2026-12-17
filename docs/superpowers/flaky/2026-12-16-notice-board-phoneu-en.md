# `notice-page.spec.ts` "11: the notice on phoneU in en is drawn where its board has it" on the computer profile

Cause: not known. The test failed in 899 ms in CI and passed when run alone here (9.6 s with the test game's build).
The job was then stopped at its 15-minute limit, so its report, and the failure's message, were never kept. The
likeliest cause is a measure taken before Noto Sans arrived: the board's boxes are where the words sit once every font
is in, and nothing in the test waited for the fonts.

- Seen: #250's run 49918859686 (`ci`, pull request, head 7b5fecf), job "browser 6 of 10" (153851947118), `[computer]`,
  2026-12-16 22:30 UTC, the 297th test of that piece. The other eleven phoneU boards in the same piece passed.
- Green before: the same test in this branch's local runs at 307c9bd and 7b5fecf.
- Fix (the S10a-1d build, after 7b5fecf): the boards moved to `notice-page-boards.spec.ts`. Each board now waits for
  `document.fonts.ready` before it measures, and a failure prints the drawn and the board's numbers, so a second miss
  names its cause.
- Closed: when the next CI run on #250 is green with this test in it. Reopen with the printed numbers if it fails again.
