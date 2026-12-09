# Step 7 languages: plan audit 2 (the G19 / N5 spec change)

- Task: audit commit d25e2f3's spec change (N5 under criterion 13, G19) at head f03e956; read-only otherwise.
- Last commit: f03e956 (slice branch `claude/project-thread-gnqrva`), 2026-12-09T15:06Z.
- Next step: the builder fixes I1; this auditor rechecks only that fix.
- Open decisions: none.

Auditor: Opus 5.5, medium. Scope: the 5 added and 2 removed lines of
`docs/superpowers/specs/2026-12-09-step-7-languages-design.md` in d25e2f3 (approvals row, N5 in criterion 13).

**Verdict: f03e956 FAIL: 1 important**

## What holds

- The owner's choices: the change is taken under the owner's 2026-12-09 04:55 UTC word and written as a dated row
  under "Approvals taken while the owner sleeps", with what it takes to reverse it, as the spec's own rule asks.
  It is step 6's Gauntlet note, not new scope (keep to the request).
- The behaviour is plain and testable: an `icon` chip is read as the item's word in the language on plus its value,
  never the icon's name, checked in English and Spanish. It fits criterion 13 (folded fixes) and S7-1.7
  ("the failing case first, then the fix").
- Budget: the hud files count in `pieces` (768 in `tests/parts.ts`, its reason written there); S7-1d measured
  764 of 768 at 1e21929.

## Findings

**I1 (Important). The spec names the wrong file for N5, and the parts table does not give S7-1d any hud file.**
- Wrong: N5 and the approvals row say the unit case is "on `hud/Hud.svelte`" and that "S7-1d owns `hud/Hud.svelte`
  and its test". `Hud.svelte` has no unit test file. The read-aloud name is `chipName` in
  `packages/shell/src/features/hud/chip.ts`, tested by `packages/shell/tests/features/hud/chip.test.ts`; S7-1d's
  1e21929 changed those two files plus `Hud.svelte`. Also, S7-1d's row in "Building S7-1 in parallel" ("Owns (and
  nothing else)", line 475) and "Files, S7-1" list no hud file, so the ownership table contradicts N5.
- Evidence: `git show --stat 1e21929` (Hud.svelte 7, chip.ts 14, chip.test.ts 20 lines);
  `git ls-tree f03e956 packages/shell/tests/features/hud/` has `chip.test.ts` and `read-path.test.ts`, no Hud test.
- Expected: the spec names the files the check runs on, and the one table of who owns what agrees with N5.
- Fix (bounded, spec only): in N5 and the approvals row, write "`hud/Hud.svelte` and `hud/chip.ts`, with
  `tests/features/hud/chip.test.ts`" and "a unit case on `chipName` in `hud/chip.ts`"; add the same three files to
  S7-1d's "Owns" cell. The Gauntlet file's G19 row says "the unit case on `hud/Hud.svelte`" too and needs the same
  word (the lead's file).

## Notes (not blocking)

- N1. Criterion 14 asks a journey only for what a person can see; the read-aloud name is heard. G19's check reads it
  from a running game by hand. `access.spec.ts` (already S7-1d's) could read one icon chip's name; leave it if not.
- N2. The budget table under "The shell's parts" still says `pieces` 750 while `tests/parts.ts` says 768 with its
  reason. Outside this change; the coordinator may want the table to match.

## Edge cases

- Leaves mid-request: not reachable; the name is computed from words already loaded, no request.
- Slow or failed network: N5 adds no fetch; the chip's word comes through `$t` like every other HUD word.
- Smallest phone: the name does not depend on size; `chip.test.ts` runs without a viewport.
- WebKit: `role="img"` with `aria-label` is read by VoiceOver; not run here (no WebKit in this container),
  assumed to pass, not tested. The `tablet` journeys in CI are where a check would show it.
