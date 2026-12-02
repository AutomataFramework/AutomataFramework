# Full stack integration: the ECS and Nano Stores by default, one way to start, then the starters

A doc (lane 1): the plan for the builds below, which are lane 2 (`packages/core/`, `packages/shell/`, shared code).
Written in the thread "Plan full stack integration" (Opus 5.5, medium) from the owner's cards of 2026-12-02 04:29 to
04:31 UTC and the audit `audits/2026-12-02-core-shell-stack-audit.md` (same pull request). `main` abbf686.

## Why

The owner asked (04:20 UTC) "the core and shell are fully integrated with our stack? prove it". The audit found every
stack piece planned so far wired end to end and proven in a browser, but the Koota ECS used nowhere outside core's
unit tests: the starter, the shell's test game (which is also the preview game) and every example keep their things in
plain `state.game`, the starter starts with the bare `run` (no menus, saves or languages), and no browser test touched
the world. The owner chose (04:29 UTC) "ask questions as cards to fully integrate, then we do starter, test game, and
examples; also the starter should have a 2D and 3D variation".

## The owner's choices (2026-12-02 UTC)

| Time | Card or message | Choice |
|---|---|---|
| 04:29 | How should games use the ECS by default? | ECS-first with small helpers |
| 04:30 | Which way should every game start? | One way: the full shell (`startGame`); bare `run` only for the framework's own tests |
| 04:30 | How should a game add its own translated words? | Built in, zero setup: a framework Vite plugin wires Paraglide |
| 04:30 | Message | "Nano Stores for game state too, entity state stays in koota" |
| 04:30 | Must the play screen always name a HUD? | No: the flow marks play with `"play": true`; a HUD is optional |
| 04:31 | When should physics, online play, the database and app exports join? | With the roadmap step that needs each |
| 04:32 | When should the 3D starter be built, given 3D isn't merged yet? | The starter asks 2D or 3D now; 2D ships first and 3D turns on when the 3D package lands (step 15) |
| 04:31 | Message, on the words card | "this doesn't seem scalable?": answered in I4 (any number of languages, words split by area) |

The npm publish failure the builder named is already fixed: `publish.yml` passed on `main` at 3a2df99.

## What changes

### I1. Game state: entities in Koota, everything else in Nano Stores

- Things (anything there can be many of, or that is drawn) are Koota entities made with core's named `trait`. The rest
  of a game's own state (score, timer, phase, choices) lives in one Nano Stores `map` per game, made by the framework
  from what `init` returns. Entity state never goes in the store; game state never goes on the world itself.
- `update` and `draw` reach both through `state`: `state.world` (Koota) as today, and the game's store. The exact
  shape (`state.game` becoming the store, or a new `state.store`) is the plan audit's first question; the criterion
  is that an agent writes one obvious line to read and one to change a value.
- Saves, replays and the hash read the store's value with `get()` in `serialize`, and a load writes it back with
  `set()`, so a save made before this change loads (a version step if its shape moves). `update` stays synchronous
  and runs in plain Node; Nano Stores runs there.
- The shell's HUD subscribes to the store instead of reading `state.game` each frame.
- Patterns: State (store), Observer (HUD subscription), Memento (serialize), Component and Entity-Component-System
  (Koota), Update Method.

### I2. ECS helpers (small, on top of Koota)

- 2d: named traits a game can add (`sprite`, `shape`, `label`, with `position` from core) and one draw system,
  so a game that only shows things needs no `draw` of its own; a game can still draw by hand.
- `?debug`: the entity count and the count per named trait.
- A browser test: an ECS game through the shell moves entities with a query, saves on pause, reloads, continues, and
  the loaded hash equals the saved one (the audit's run, made permanent).
- Patterns: Component, Type Object (named traits), Update Method, Facade (the draw system over Pixi).

### I3. One way to start

- `startGame` from the shell is the only entry point a game, the starter, an example or a doc shows. 2d's `run`
  leaves the public exports and stays for the framework's own tests. `automata check` says so in plain words if a
  game calls it.
- Patterns: Facade, Template Method (the shell runs the loop and calls `init`, `update`, `draw`).

### I4. A game's own words, zero setup

- A framework Vite plugin (exported from the shell) wires Paraglide. A game puts its words in `messages/`, one JSON file per
  language (`messages/en.json`), or split by area for a big game (`messages/menus/en.json`, `messages/level-1/en.json`);
  the plugin finds every folder (the message-format plugin 4.4.4 takes a list of path patterns), and every language a
  file names becomes a language, so French is one more file. `startGame` finds the words with no import line and no
  `project.inlang`. Paraglide compiles each word to its own function, so a game ships only the words it uses. A game
  word with a shell word's name wins, as `words.ts` does today. A word missing in one language falls back to English,
  and `automata check` lists the missing ones.
- Patterns: Plugin (microkernel), Convention over Configuration, Adapter (Paraglide's messages to `words`).

### I5. HUD optional

- The flow marks its play state with `"play": true`; `hud` becomes optional there. A flow that still names a HUD on
  play keeps working, so every existing game loads unchanged. `automata check` explains a flow with no play state.

### I6. Later stack pieces

Rapier joins at the physics step (queue step 16, 3D; a 2D physics step is the owner's call when 2D starts), Colyseus
with online play (step 22), D1 with Prisma with cloud saves or accounts, Tauri and Capacitor at the export step. Each
arrives with its example, never as a stub. A 2D game never downloads Rapier.

## Then, in order

1. **Starter.** `create-automata` asks one plain question, "2D or 3D?", and makes a game on `startGame`, the ECS and
   the store, with its own words and an optional HUD. The 3D choice is there from the start and says plainly "3D is coming soon" until the 3D package lands at queue step 15; it then turns on in that step's pull request, with no change to the 2D starter.
2. **Test game.** The shell's test game (and so every preview link) is rebuilt the same way: stars and players as
   entities, score and timer in the store.
3. **Examples.** Every example on the ECS and the store (owner rule 04:09 UTC), one per roadmap step, in the existing
   order.

## Acceptance criteria

- C1. A game with zero entities and a plain object from `init` still plays; its save and replay hash match a run of
  the same game on `main` before this change, or a version step moves its old saves forward (core test).
- C2. Entity state round-trips: the browser test in I2 passes on the small-phone and computer profiles.
- C3. Store state round-trips: a value changed in the store is in the save, comes back on load, and is in the hash
  (core test that fails if `serialize` stops reading the store).
- C4. The HUD updates from the store with no per-frame read (shell journey: the chip changes the frame the value
  changes, and not when it does not).
- C5. A game drawn only by the 2d draw system matches a hand-drawn twin, pixel for pixel, on the computer profile.
- C6. `?debug` shows the entity count; a journey reads it.
- C7. `run` is gone from 2d's public exports; `automata check` on a game that imports it names the file and line
  and says to use `startGame`.
- C8. A new game made with the starter shows its own Spanish word after a language switch with no Paraglide config
  in its folder (newcomer journey).
- C9. A flow with `"play": true` and no HUD plays with nothing over the game; the current test game's flow still loads.
- C10. The starter's 2D game passes the newcomer journey (create, install, build, play, save, load) on the small phone,
  tablet and computer profiles; the iPad walk is run or marked "assumed to pass, not tested".
- C11. Every screen and the starter's copy pass the drunk-grandma test.

## Pull requests and lanes

| Row | What | Lane | Builder | Review |
|---|---|---|---|---|
| FI-1 | I1, I2, I3, I4, I5 in core, 2d and the shell; criteria C1 to C9 | 2 | Opus 5.5, medium | Fable 5.2, medium |
| FI-2 | The starter (2D now, the 3D choice shown as coming soon; 3D turns on in step 15); C10, C11 | 2 | Opus 5.5, medium | Fable 5.2, medium |
| FI-3 | The test game rebuilt on the ECS and the store | 2 | Opus 5.5, medium | Fable 5.2, medium |

FI-1 may split in two (state and helpers, then entry point and words) if its plan audit says the first half is
uncertain; the rows stay one at a time (owner, 02:47 UTC).

## Open questions for the plan audit

- Q1. The store's shape on `state` (I1), and whether `Game<G>`'s type parameter stays.
- Q2. Whether the HUD's `shows: "game.score"` paths read the store unchanged.
- Q3. The queue puts FI-1 to FI-3 after Pre-2 (the owner's 03:08 UTC card put Pre-2 before step 2, and both touch
  core's context) and before step 2, so every core example is built once on the new way. The audit checks that order.
