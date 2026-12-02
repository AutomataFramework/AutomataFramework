Current task: recheck of the one review of Framework #67 (Stage 1e episodes and editions), fix at 63bb47d.
Last commit: 63bb47d (the PR head this recheck read).
Next step: none for this reviewer; the builder merges on green CI.
Open decisions: none for the owner.

# Implementation audit 2: Stage 1e episodes and editions (#67), recheck

**63bb47d PASS**

Rechecked 2026-12-02T01:19:20Z by the round 1 reviewer (Fable 5.2, medium). Read only the fix: the diff c1fd8e3..63bb47d (`session.ts`, `host.ts`, `saves-screen.ts`, `files.ts`, `List.svelte`, `navigate.ts`, `flow.ts`, `start.ts`, the two words files with `compiled/`, `saves-screen.test.ts`, `episodes.spec.ts`), against `2026-12-02-episodes-1-implementation-audit.md`.

## Round 1 findings

1. **A new game or a save brought in writes over a newer save (Important): fixed.** `newGame` takes the first slot that holds nothing, else a slot the game can read, else only the autosave; it never takes a slot that holds a save the list leaves out. The saves rows now say `unread` for such a slot (`host.ts`), `importSlot` skips it and gives nothing when no slot is left, and `files.ts` then says the save was not read without writing. Evidence: the journey "a save from a newer version of the game is not played or written over" now starts a new game and pauses, and slot 1 still holds the version 99 text while slot 2 gets the new game (my round 1 probe failed this same check on the old rule); `saves-screen.test.ts` "is never chosen to bring a save into" covers the import side. The slot now reads "From a newer version of the game" in English and Spanish.
2. **A locked episode's save plays in another edition (Nit): deferred to 1f**, as round 1 allowed.
3. **`Game.version` never checked (Nit): fixed.** `start.ts` says one plain problem for a version that is not a whole number of 1 or more. No test was added for it.
4. **`next-episode` a kept word (Nit): fixed.** It is the shell's only on a state that shows the next-episode screen, and `nextEpisodeName` says so.
5. **`this.save()` (Nit): fixed.** `save` is a local function.

## New, from the fix diff

- **Nit:** `unread` is "holds something the list leaves out", which is also true of a damaged save or one from another game, not only a newer one. Such a slot now reads "From a newer version of the game" (pressing it still gives the right reason), and is kept where before a new game would reuse it. Keeping it is the safer side; when the file is next touched, word the line for any save that cannot be read, or take the reason from the problem.

No new Important finding.

## Checked (at 63bb47d, by this reviewer)

- `pnpm lint`: pass. `pnpm typecheck`: pass. `pnpm test`: 368 pass, 0 fail.
- Shell journeys, Chromium, small-phone and computer: 69 pass, 2 skipped. Tablet and phone-webkit not run here (WebKit does not start in this container); CI is their check.
