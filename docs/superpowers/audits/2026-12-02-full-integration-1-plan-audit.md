# Plan audit 1: full stack integration (Framework PR #85)

- Task: fresh plan audit of `specs/2026-12-02-full-integration-design.md`, queue rows FI-1 to FI-3, the owner-rules line.
- Commit: PR #85 head a40799a (same content as closed #84 at e9bae56; `git diff` empty). Code read at `main` abbf686.
- Next step: the plan thread answers the five Important findings in the spec; this auditor rechecks only that change.
- Open decisions: none of mine. Auditor: Opus 5.5, medium. Graphify (Framework, index 44dce83) plus current files.

**Verdict: a40799a FAIL: 5 important.** The direction is sound and matches every owner card of 04:29 to 04:32 UTC.
The failures are places where the spec leaves the builder to guess, or where two of its own lines cannot both hold.

## The open questions, answered

### Q1. The store's shape on `state`, and `Game<G>`

Answer: **keep `Game<G>` and `state.game`; add the store beside the world.** Concretely:

- `newState` makes one Nano Stores `map` from `init`'s return and puts it on `state` as `state.store`, not enumerable,
  exactly as `withWorld` does for `world` (`core/src/features/game/game.ts:41`). The store lives in the game's
  `Context.parts` (the per-game place Pre-2 finishes), never a module global, so two contexts never share one.
- `state.game` becomes an enumerable getter that returns `state.store.get()`. Reading stays `state.game.score`.
  `serialize` spreads `{ ...state }` (`game/serialize.ts:14`), and a spread calls the getter, so the save, the replay
  hash, `tools play` (`commands/play.ts:107`) and `__automata.state()` all see the same plain JSON as today: C1 holds
  with no version step and no golden move.
- The one line to change a value: `state.store.setKey('score', state.game.score + 1)`.
- A load (`saves.ts:59` `rebuild`) and `step`'s copy repair (`game/tick.ts:11`, today it re-adds only `world`) both
  put the store back and `set()` it from the plain `game` they hold. A game whose `update` returns `{ ...state }` turns
  the getter into a plain data property; `step` must then `set()` the store from it, or the store goes stale.
- This makes `nanostores` a dependency of core (core has `koota`, `smol-toml`, `zod` only; the shell pins
  `nanostores` 1.5.5). Same pin. It is covered by the owner's 04:30 UTC message, but the spec must say core takes it.

Patterns: State (the store), Memento (serialize), Facade (`state.game` over the store), Observer (below).

### Q2. Do HUD paths such as `"game.score"` read the store unchanged?

Answer: **yes, for reading.** `readPath` walks plain properties (`shell/src/features/hud/read-path.ts:2`); with the
getter above `game.score` resolves through `store.get()` with no change. The test game's HUD uses `game.score` and
`game.seconds` (`fixtures/test-game/public/content/hud.json`). What does not hold unchanged is C4: see finding 2.

### Q3. Queue position

Answer: **Pre-2 before FI-1 is right** (owner card 03:08 UTC; the store must live in `Context.parts`, which Pre-2
finishes, so FI-1 builds on it). **The order still fails at step 1:** see finding 3.

## Findings

**1. Important. I1 leaves the store's shape, home and dependency open.**
REQUIREMENT: "the criterion is that an agent writes one obvious line to read and one to change a value"; C1, C3.
REASON: the builder must choose the shape, where the store lives and whether core takes `nanostores`; each choice
changes C1 (a wrong one moves every hash) and the Pre-2 contract.
EVIDENCE: spec I1 bullet 2 defers it; `game.ts:6-19`, `serialize.ts:14`, `tick.ts:11`, core `package.json` deps.
EXPECTED: the spec states the Q1 answer above (store beside the world, `state.game` a getter, per-game in
`Context.parts`, core depends on `nanostores` 1.5.5, `step` and `rebuild` restore it).
FIX: spec I1 only.

**2. Important. C4 cannot pass as written, and `setKey` makes a held reference stale.**
REQUIREMENT: C4 "the HUD updates from the store with no per-frame read"; C1 (a plain-object game still plays).
REASON: (a) a write in place (`state.game.score += 1`, or a nested array such as the test game's `bodies`) changes
the value without telling any listener, so a HUD that only subscribes misses it; C1 promises such games keep working.
(b) HUD paths outside `game.` (`tick`, `outcome`) are not in the store at all. (c) Nano Stores' `setKey` replaces
the map's object, so the common `const me = state.game` at the top of `update` (the test game does exactly this,
`fixtures/test-game/src/game.ts`) reads the old object after a `setKey`, and in-place writes to `me` after it are lost
from the save. This is the footgun an agent will hit first.
EVIDENCE: `navigate.ts:196` (today's read, already change-only: it sets `hudValues` only when the text changes).
EXPECTED: the HUD subscribes to the store for `game.*` paths (Observer) and keeps the change-only read once per drawn
frame for in-place writes and other paths. C4 becomes: "the chip changes the frame the value changes, and the HUD's
values are not re-set when nothing changed". The spec states one rule for agents (write through the store; do not
hold `state.game` across a `setKey`) and C3 gains a core test that a `setKey` after `const me = state.game` is in the
save and the hash.
FIX: spec I1 and C3, C4.

**3. Important. Step 1's example would be built the old way before FI-1.**
REQUIREMENT: owner order 04:11 to 04:29 UTC 12-02 (integration, then starter, test game, then examples, all on our
stack); spec Q3 ("every core example is built once on the new way"); owner rule 04:09 UTC (examples use our stack).
REASON: queue row 1 is "#68 merged; its example next", Pre-2 waits on "step 1", and FI-1 waits on Pre-2. So
`core/page-around-the-game` is built on plain `state.game` and bare game code, then rebuilt.
EVIDENCE: `docs/superpowers/queue.md` rows 1, Pre-2, FI-1 at a40799a.
EXPECTED: step 1's example moves after FI-3 (beside step 2), and Pre-2 waits on "#68 merged" only.
FIX: `queue.md` rows 1 and Pre-2.

**4. Important. I4 has two sources of truth for languages, and area folders override silently.**
REQUIREMENT: I4 "every language a file names becomes a language", "split by area for a big game".
REASON: (a) `automata.json` already lists `"languages": ["en", "es"]` (test game manifest), and Paraglide only
compiles locales named in its settings; the spec does not say which wins or what `automata check` says when they
differ. (b) The message-format plugin merges an array of `pathPattern`s with the **last file winning** on the same
key (plugin 4.4.4 README, "Multiple path patterns"), so `menus/en.json` and `level-1/en.json` both naming `title`
lose one word with no warning. (c) "a game ships only the words it uses" is not true here: `words.ts` looks words up
by name at run time (`sources.game?.[name]`), so every word is kept. Drop that claim.
EXPECTED: one source of languages (recommend `automata.json` `languages`, with `automata check` naming a messages
file whose language is not listed, and a listed language with no file), and `automata check` refusing the same word
name in two areas, in plain words.
FIX: spec I4, plus a criterion for the duplicate-word check.

**5. Important. FI-1 removes `run` while the starter still calls it until FI-2.**
REQUIREMENT: I3, C7; "Check before pushing" (the newcomer journey the change reaches passes).
REASON: `create-automata/template/src/main.ts` imports `run` from 2d and calls `run(game)`. Removing it from 2d's
public exports in FI-1 breaks the published starter, and its newcomer journey, until FI-2 merges.
EVIDENCE: `packages/create-automata/template/src/main.ts:1-4` at abbf686.
EXPECTED: FI-1 moves the template's `main.ts` to `startGame` in the same pull request (two lines), or `run` leaves
the exports in FI-2.
FIX: spec I3 and the FI-1 / FI-2 rows.

## Nits

- I2 says "with `position` from core", but core exports no `position` trait, only `trait` and `relation`
  (`world/traits.ts:39,49`). Say FI-1 adds it, named, so saves restore it by name in every game.
- C1 compares against "a run on `main` before this change": record that hash now as a committed fixture before any
  code moves, or the test has nothing fixed to compare to.
- I5 and the three "Then" rows name no patterns. I5: State (the flow file as the machine). Starter: Prototype (the
  template copied), Factory (the 2D/3D choice).
- FI-1 is five changes over core, 2d and the shell. Recommend the split the spec allows: FI-1a I1 + I2 (the uncertain
  part, findings 1 and 2), FI-1b I3 + I4 + I5. One at a time, as owner 02:47 UTC says.

## What passes

- Every owner card of 04:29 to 04:32 UTC is in the spec, word for word in meaning; none is reopened.
- I6 matches the 04:31 UTC card. FI-2's 3D "coming soon" matches 04:32 UTC, and row 15 turns it on.
- Lanes: the spec is lane 1; FI-1 to FI-3 touch `packages/core/` and `packages/shell/`, lane 2, one review each.
- Models match Settings (builders Opus 5.5 medium, reviewer Fable 5.2 medium).
- Testability: C2, C3, C5 to C10 are each a program check or a named journey; C11 is a person check, as it must be.
- Patterns named for I1 to I4 fit (State, Observer, Memento, Component, ECS, Update Method, Type Object, Facade,
  Template Method, Plugin, Convention over Configuration, Adapter).
