# Core patterns audit (before the core batch's refactors)

Read-only audit. Owner, 2026-12-02 03:03 UTC: "see if we should refactor anything in core with that in mind", the
patterns rule (owner-rules 16:34 UTC 12-01, widened at 02:58 UTC 12-02, PR #76): software design patterns (GoF),
architecture patterns (layered, ports and adapters, plugin, event-driven, ECS, DI) and game patterns
(gameprogrammingpatterns.com) wherever they fit.

- Read at: `main` 83d9fc6 (#75 merged). Graphify index at 44dce83 (ranked files and dependents; files read whole).
- Scope: every file in `packages/core/src` (2,018 lines) and `packages/shell/src` (3,228 lines). 2D and 3D get their own
  audit as the first item of their batch (queue rows Pre-11 and Pre-15).
- Auditor: Opus 5.5, medium. Not touched: #68's branch (step 1).
- Rechecked after #68 merged (`main` a686afa): S1 is fixed by #68, and #68 added two more per-game queues of the
  same kind (`haptics/buzz.ts`, `popups/popups.ts`), which join R1.
- Earlier audit: Stage 1a spec (`2026-12-01-stack-move-design.md`, A1 to A12, K1 to K6). Every "Move" there is on
  `main` now: one loop, a context per game, Koota world with snapshot and restore, Nano Stores settings, a mitt bus,
  `start.ts` split into features (`begin` is now 180 lines of wiring, `Shell.svelte` 152 lines).

## Verdict in one line

The core is in good shape. One small refactor is worth doing before step 2: finish the per-game context (R1). The
sound bug found on the way (S1) was fixed by #68. Everything else is a keep, or a small tidy that belongs inside its
own step.

## Patterns already in place (keep)

| Area | Where | Pattern | Why it fits |
|---|---|---|---|
| Loop and state | `input/loop.ts` `startLoop` | Game Loop (fixed step, capped catch-up) | 60 steps a second, a late frame counts as 100 ms at most |
| Loop and state | `game/game.ts` `Game.update`, `tick.ts` `step` | Update Method | The one call a newcomer writes |
| Loop and state | `context/context.ts` | Service Locator, with `provide` as scoped DI | Plain calls (`isDown`) with no globals per game |
| Loop and state | `Context.now` / `before` | Double Buffer | `wasPressed` |
| Loop and state | `world/snapshot.ts`, `game/serialize.ts` | Memento; ECS (Koota) | One path to JSON for hash, saves, tools |
| Loop and state | `game/random.ts` | Seeded PRNG in the state | Replays and saves keep their dice |
| Input | `input/controls.ts` | Command (actions, bindings map inputs to them) | Remapping is data |
| Input | `input/read.ts` `InputEnv`; `input/feed.ts` | Adapter over the browser (port); Decorator-like feed over real input | Tests and tools drive input without a browser |
| Settings | `settings/settings.ts` | Observer (Nano Stores persistent atom) over a KeyValue port | Svelte and plain code read one store |
| Accessibility | `access/presets.ts`, `access.ts` | Observer; presets as data with undo (Memento of what each changed) | Turning a preset off puts back only its own changes |
| Saves | `saves/saves.ts` `createSaves(store: KeyValue)` | Repository over a port (ports and adapters) | `browserStore` and test stores swap in |
| Saves | `saves/version.ts`, `upgrade/upgrade.ts` | Chain of upgrade steps | Old files step forward one version at a time |
| Sound | `audio/queue.ts` `playSound` | Event Queue | `update` stays pure and runs in Node |
| Cues | `cues/cues.ts` | Event Queue | Same |
| Languages | `words/words.ts` | Chain of Responsibility (game words, shell words, plain text, the name) | A missing word is never blank |
| Record and replay | `plays/plays.ts` | Command log, run-length encoded; deterministic replay checked by hash | Exactly what replay needs |
| Content | `content/kinds.ts` | Registry (plugin point: `defineKind`) | A game adds its own kinds |
| Episodes | `episodes/episodes.ts` | Type Object (episodes, editions as data); pure rules | No code per episode |
| Page shell | `start/start.ts` `begin` | Composition Root (hand-wired DI) | Every part gets what it needs as arguments |
| Page shell | `start/host.ts` `makeHost`, `start/api.ts` | Facade | Screens and tools see one object each |
| Page shell | `bus/bus.ts` | Observer / event-driven (one mitt bus per game, forwarded to the page's) | Parts never call each other directly |
| Page shell | `flow/flow.ts` | State machine from a data file | The flow is content, not code |

Nothing here is over-engineered. The two upgrade chains look alike but differ on purpose (a missing format step
refuses; a missing game-version step means "no change"), so merging them would blur a real rule.

## Findings, by area, in roadmap order

### R1. Finish the per-game context (loop and state, sound, cues, content). Do it before step 2.

- **What is wrong.** The context promises "two games on one page never share any of it" (`context.ts` lines 9-12),
  and the 2D renderer, sprites, text and frame stats keep their state in `context().parts`. Three per-game things
  still live in module globals:
  - `audio/queue.ts` line 5: `const queue: QueuedSound[] = []`
  - `cues/cues.ts` line 6: `const queue: Cue[] = []`
  - `content/load.ts` line 11: `let loaded: Content | undefined` (read by `content(id)`)
  - since #68: `haptics/buzz.ts` line 2 and `popups/popups.ts` line 2, two more queues of the same shape
- **Evidence.** `grep` of module-level `let`/`const` state in `core/src` lists exactly these, plus registries that are
  rightly global (trait names, content kinds, upgrade and version steps, keyed by kind or game id). `access.ts` drains
  cues with its own `requestAnimationFrame` outside any `provide`, so with two games one game's access parts take the
  other's cues. In Node, a test's leftover cues and sounds stay in the queue for the next test (capped at 64 and 256).
- **Refactor.** Move the five into `Context.parts` under their own keys (the game side already runs inside
  `provide`, so `playSound`, `cue` and `content` change only where they read). The drain side takes the context:
  `takeCues(own)`, `audio.playQueued(own)`. One small `boundedQueue(limit)` helper replaces the four copies of the
  queue code (sounds, cues, buzzes, pop-ups). Optional in the same change: a typed `partOf<T>(key, make)` helper, which removes the four
  get-or-create casts in 2D (`renderer.ts`, `sprites.ts`, `text.ts`, `frame-count.ts`).
- **Pattern.** Service Locator (completed), Event Queue per game.
- **Size.** Small: about 80 changed lines in core and shell, 3 new tests (two contexts never share cues, sounds or
  content; a drain outside the game's context sees nothing of it).
- **Risk.** Low to medium, lane 2 (`packages/core/`, `packages/shell/`). Public API unchanged for games;
  `takeCues` (core/browser) gains an argument. Reaches: `audio`, `cues`, `content`, `shell/access`, `shell/sound`,
  `2d/run`, the cues and settings journeys.
- **When.** Before step 2 ("Game loop and state"): step 2's example is the one that shows what a context is, and it
  should show a context that keeps its promise. It is one pull request, after #68 merges, before step 2 starts.

### S1. Bug found on the way: a game's sounds never play in the shell. Fixed by #68.

At 83d9fc6 this held; #68 (merged as a686afa) added `shell/src/features/sound/sound.ts`, which loads the sound assets
and calls `playQueued` once a frame. Kept below as it was found.


- **What is wrong.** `createAudio().playQueued()` has no caller anywhere (`grep playQueued packages/*/src`: only its
  definition), and no code loads the manifest's `sound` assets into `audio.load`. `connectSound` only sets volumes.
  So `playSound('jump')` from a game's `update` is queued and dropped. The test game never calls `playSound`, which is
  why no journey caught it.
- **Expected.** A game that lists a sound asset and calls `playSound` hears it, at the Sound screen's volumes.
- **Fix.** In the shell: load each `sound` asset at start, call `playQueued` once a frame from the loop's `draw`, plus a
  journey that reads the gain and a played-sound count. Not a pattern change (the Event Queue is right; its consumer is
  missing). Reported, not fixed here (keep to the request). It belongs to step 6 (Sound example), which cannot work
  without it; if R1 lands first, `playQueued(own)` is the call.

### R2. The shell's own events in `navigate.ts` `send`. Defer to step 22.

- **What is there.** `send` (lines 117-152) is an if-chain for the shell's own events before the flow file gets them:
  the failed mode, `export-save`, `import-save`, `slot-*`, `continue`, `next-episode`.
- **Pattern that would fit.** A table of shell commands (Command), each saying whether it handled the event, tried
  before the flow (Chain of Responsibility), and the failed mode as its own state.
- **Size.** Medium. **Risk.** Medium (every screen journey goes through it).
- **When.** Not now: seven cases read fine today and the core steps add none. Online (1d) and buying (1f) in step 22
  will add events (`join-room`, `buy-episode`); do it in the first of those, so it has a user.

### R3. Input sources as adapters (`read.ts`). No refactor.

- `readInputs` is one 271-line function with the four sources inline (mouse already split into `listenToMouse`). A
  Strategy per source (keys, pad, touch, mouse) behind one interface was considered. Not warranted: the priority rule is
  one line (`[fromTouch, fromPad, fromMouse, keys].find(nonzero)`), the roadmap adds no new device, and splitting would
  spread one rule over four files. Keep.
- Note for step 3: `play/session.ts` lines 58-70 adds a `pointer` action and stick by hand, outside the bindings. It
  matches what 2D's `run` gives (Stage 1a A2), so it is consistent; the step-3 example should show it, not change it.

### R4. Settings checks (`settings.ts` `fits`). Optional tidy within step 4.

- Every other file format is checked with zod; settings use 16 hand-written checks. One zod object with a per-field
  `.catch(base)` would give the type and the check in one place and keep "anything that does not fit is the base's own".
  Small, low risk, consistency only. Do it only if step 4 is in this file anyway.
- Note: `setPersistentEngine` is page-wide in Nano Stores, so two games with different stores would share the last
  engine. Both use `browserStore` today, so no user is hurt; R1 does not need to change it.

### R5. Saves. No refactor.

Repository over a port, versioned by a chain, refuses newer saves, never writes over an unreadable one. `rebuild` reads
`context().world` and the session always calls it inside `provide`. Keep. (Damaged-save words are already step 10.)

### R6. Languages. No refactor.

`createWords` is a clean chain; the language is read through a function, so a change of language needs no rebuild.

### R7. Record and replay. No refactor.

The play file is a command log with a hash check; the feed lets tools drive a real browser. Keep.

### R8. Content. One tidy within step 9.

- The kinds registry is global on purpose (kinds are code). `controls.ts` registers its kind as a side effect of being
  imported, and the exported mutable `schemas` record is what the order-dependent flake #49 came from. Keep the
  registry; do not export the mutable record if step 9 touches it (export a read-only `schemaFor(name)` instead).
- The id rule (`/^[a-z][a-z0-9-]*$/` and its message) is written four times (`manifest.ts`, `controls.ts`,
  `episodes.ts`, shell `formats.ts`, twice there). One exported `idSchema` from core. Extra small.
- `content()` moving into the context is part of R1.

### R9. Episodes. No refactor.

Type Object with pure rules. Keep.

### R10. The page shell. No refactor beyond R1 and R2.

Composition Root, Facades, one bus per game, data-driven flow. `access.ts` runs its own animation-frame loop forever;
after R1 it drains the game's context, and stopping it with the game is a one-line follow-up only if a game can end
without the page closing (not today).

## What to do, in order

| # | What | Lane | When | Size |
|---|---|---|---|---|
| R1 | Finish the per-game context: sounds, cues, buzzes, pop-ups and loaded content into `Context.parts`; one bounded queue | 2 | After #68 merges, before step 2 | Small |
| S1 | Wire game sounds in the shell | n/a | Fixed by #68 | n/a |
| R4 | Settings checks as one zod object | 2 | Within step 4, only if touched | Small |
| R8 | One `idSchema`; no exported mutable `schemas` | 2 | Within step 9 | Extra small |
| R2 | Shell event table in `navigate.ts` | 2 | First step of 22 that adds an event | Medium |
| R3, R5, R6, R7, R9, R10 | Keep | n/a | n/a | n/a |
