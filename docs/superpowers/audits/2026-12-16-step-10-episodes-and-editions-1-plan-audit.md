**c6f3eee PASS**

- Current task: plan audit 1 of Framework #225 (step 10, episodes and editions); recheck of the fix done.
- Last commit: c6f3eee (the spec branch `claude/project-thread-micyh4`), read 2026-12-16 02:37 UTC.
- Next step: the planner cherry-picks this recheck and deletes the live file; this auditor confirms the final head
  in words, with CI read there.
- Open decisions: none. The owner answered D1 at 02:31 UTC ("Approved").

Auditor: Opus 5.5, medium, a fresh thread (`review`). Read: the spec
`docs/superpowers/specs/2026-12-16-step-10-episodes-and-editions-design.md`, the queue, owner-rules and live-state
diffs at 77df028, `REVIEW.md` at `main`, and the code at `main` 1e54b02 the plan changes: core `saves/saves.ts`, shell
`navigate/navigate.ts`, `play/session.ts`, `make-host/make-host.ts`, `saves-screen/saves-screen.ts`,
`tests/parts.ts`. Graphify (index 6df527b): callers of `createSaves` (13, the same list as the spec's Reaches),
`savesInOrder` and `mainSaveSlot` (both: `screens/List.svelte` and `saves-screen.test.ts`). Kept proportionate, as asked.

## Verdict

The plan is sound and well scoped: one deep earlier save under a second key, one `parse` that says why, the go-live
left out as the owner moved it, D1 asked and its consequences written, every queue row (10, 10-t, EP-d) mapped to a
criterion, budgets counted first with "split, never ask", models per Settings, the 212 px lesson and the edge cases
carried. Two gaps would send the builder off the plan, so it fails until they are written in.

## Findings

**I1. Important.** UNIT: "Files, S10-1", "The shell's parts" and "Reaches". REQUIREMENT: criterion 5 (sort by the
earlier save's time; a damaged slot pressable on "Your saves" and savable-over on "Save your game"); `REVIEW.md` Order
2. REASON: the files that decide a card's order, its pressable state and the save-over target are not in the plan, and
the plan does not say what `unread` means once `damaged` exists. EVIDENCE: `saves-screen/saves-screen.ts` on `main`:
`savesInOrder` puts every `unread` row after the saves, unsorted (line 13); `kept`, `mainSaveSlot` and `importSlot`
all exclude `unread`; `SaveCard.svelte` line 33 shuts a card on "Save your game" when `unread`; `screens/List.svelte`
line 33 picks the main card only if `!rows[0].unread`. Today `make-host` sets `unread` for any slot that holds text
`list()` leaves out, damaged included. None of `saves-screen.ts`, `saves-screen.test.ts` or `List.svelte` is in the
Files table; the `saves` part's "+3" counts only the card. EXPECTED: the spec says whether `unread` stays "newer
only" (damaged rows get `damaged`, not `unread`) or both are set, and names the changes that follow: `savesInOrder`
(a damaged row with an earlier save sorts by `earlier`'s time with the saves; one without sorts with the unreadable),
`mainSaveSlot` and `importSlot` (damaged: may be saved over by hand; import still only into empty or readable, as the
Boundaries say), `List.svelte`'s main card, and unit cases in `saves-screen.test.ts`. FIX: add those rows to "Files,
S10-1", the `saves` and `screens` lines of "The shell's parts" (re-estimate), and `savesInOrder`/`mainSaveSlot`/
`importSlot` with their callers to "Reaches"; one sentence under "Calls made in writing" for the flag. Spec only.

**I2. Important.** UNIT: criterion 6, `earlier-save.spec.ts`. REQUIREMENT: `REVIEW.md` standing rule "every journey
creates, reads, updates and deletes what a person can make in it, and the journey tests cover all four". REASON: the
new journey covers making the earlier save (a write), reading it (the offer) and putting it back, but not deleting a
damaged slot that has one, nor saving over a damaged slot, both new behaviours (criterion 2 "remove empties both
keys"; criterion 5 "can be saved over"). Criterion 5's `save-cards` case only reads that the bin is there. EVIDENCE:
criterion 6's case list (list yes, list not now, Continue yes, nothing earlier, ready pick). EXPECTED: two more cases on
the device matrix: delete a damaged card with an earlier save (after the delete question the card is empty, a reload
offers nothing, Continue is gone if it was the only save); save over a damaged slot from "Save your game" (the
save-over question, then the card reads as a save, and the earlier one is still the last save that read). FIX: those
two lines in criterion 6, and in S10-1.2's outer journey. Spec only.

**N1. Nit.** Criterion 9: "cuts the newest save's text in half, so the save made as the page left is the earlier
one". The save made as the page left is the newest, the one that is cut; the earlier one is the save before it (the
last star's checkpoint), as "Edge cases" says. Reword so the builder's harness reads the right stars.

**N2. Nit.** Queue row 10-d says "in the 640 by 212 box"; the spec's and `REVIEW.md`'s words are "a real example's
212 px box (640 by 360)".

**N3. Nit.** The example lets any visitor switch to Standard while their newest save is in Night (EP-n's "save in a
locked episode", not built). Say in Boundaries, or in the example's README, what the visitor then sees today, so the
walk does not log it as a FAIL.

**N4. Nit.** Every write, an Autosave at each checkpoint included, now runs `parse` (JSON, zod, version steps) on the
old text with its picture before moving it. Likely cheap; S10-1.6 could time one write on the tablet profile and name
it in the body.

## Edge cases (the plan's coverage, `build`'s quality bar)

- Leaving mid-request: covered (stop after the first set, reload on the question). PASS.
- Slow or failed network: covered (episode file delayed 2 s and aborted after "Load the earlier save"). PASS.
- Smallest phone: criterion 7, upright and in the 212 px box, measured. PASS.
- WebKit: both journeys on the `tablet` profile in CI's browser job, private browsing's refused storage. PASS.

## CI at 77df028 (read with `gh api .../commits/77df028/check-runs`)

gate, plan, private-names (2), commit-authors (2), rules, preview: success. test, browser-all, build, browser pieces,
typecheck, lint, budgets: skipped (docs-only change, sized run). No job failed.

## Recheck at c6f3eee

Old line 1: `77df028 FAIL: 2 important`. Read only the fix: `git diff 77df028 c6f3eee` on the spec, `queue.md` and
`owner-rules.md`, checked against the code at c6f3eee.

- **I1: fixed.** Criterion 5 now defines the three row flags (`unread` narrows to newer only, `damaged`, `earlier`)
  and one rule, `plays(row)`, read by `savesInOrder`, `mainSaveSlot`, `importSlot` and `List.svelte`'s main card,
  with `saves-screen.test.ts` cases. `SaveCard`'s shut rule is split by screen. The Files table, Reaches (Graphify
  callers of `savesInOrder`/`mainSaveSlot`, `importSlot` by search) and the parts table carry it. `saves` would end at
  354 of 350, so `picture.ts` moves to a new part `save-picture`. Checked: `takePicture` is imported only by
  `play/session.ts` in `src`, and `picture.ts` imports nothing of the shell, so the move breaks no layer. `importSlot`
  leaving out damaged rows agrees with the Boundaries line on "Bring in a save".
- **I2: fixed.** Criterion 6 and S10-1.2 add both cases: delete a damaged card with an earlier save (card empty,
  nothing offered after a reload, Continue gone when it was the only save) and save over a damaged slot (the earlier
  save, read from storage, is still the last that read).
- **Nits:** N1 reworded correctly; N2 fixed in 10-d; N3 in Boundaries (a Night save still continues under Standard,
  README says so); N4 a timed Autosave in S10-1.6. All four taken.
- **D1** answered by the owner 02:31 UTC; the spec, queue row 10 and `owner-rules.md` say so. Not an audit point; it
  is consistent.
- **CI:** at 02:37 UTC no workflow had run on c6f3eee (`gh api .../actions/runs?branch=...` lists only 77df028's
  three). This PASS is on the plan's content; the confirmation of the final head, after this file is cherry-picked
  and the live file deleted, names every CI job there and its result.
