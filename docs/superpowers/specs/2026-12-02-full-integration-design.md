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
- The store's shape (plan audit 1, Q1). `Game<G>` and `state.game` stay. `newState` makes one Nano Stores `map` from
  `init`'s return and puts it on `state` as `state.store`, not enumerable, as `withWorld` does for `world`
  (`game/game.ts:41`). The store lives in the game's `Context.parts` (finished by Pre-2), never a module global.
  `state.game` becomes an enumerable getter for `state.store.get()`, so reading stays `state.game.score`, and
  `serialize`'s spread, the replay hash, `tools play` and `__automata.state()` see the same plain JSON as today.
- Core takes `nanostores` 1.5.5 as a dependency (the shell's pin), under the owner's 04:30 UTC message.
- The one rule an agent learns: **write through the store** (`state.store.setKey('score', state.game.score + 1)`),
  and do not keep `state.game` in a variable across a `setKey` (`setKey` replaces the map's object). A write in place
  (`state.game.score += 1`) still saves and hashes, because `get()` returns the object it changed, but no listener
  hears it; the HUD's per-frame read below catches it.
- A load (`saves.ts` `rebuild`) and `step`'s copy repair (`game/tick.ts`, today it re-adds only `world`) put the
  store back and `set()` it from the plain `game` they hold. A game whose `update` returns `{ ...state }` turns the
  getter into plain data; `step` then `set()`s the store from it, so the store never goes stale.
- `update` stays synchronous and runs in plain Node; Nano Stores runs there.
- The shell's HUD subscribes to the store for `game.*` paths (Observer) and keeps today's change-only read once per
  drawn frame (`navigate.ts`, it sets a value only when its text changes) for in-place writes and paths outside
  `game.` (`tick`, `outcome`).
- Patterns: State (store), Facade (`state.game` over the store), Observer (HUD subscription), Memento (serialize),
  Component and Entity-Component-System (Koota), Update Method.

### I2. ECS helpers (small, on top of Koota)

- Core adds one named `position` trait (`trait('position', { x: 0, y: 0 })`), so saves restore it by name in every game.
- 2d: named traits a game can add (`sprite`, `shape`, `label`) and one draw system over `position` and them, so a
  game that only shows things needs no `draw` of its own; a game can still draw by hand.
- `?debug`: the entity count and the count per named trait.
- A browser test: an ECS game through the shell moves entities with a query, saves on pause, reloads, continues, and
  the loaded hash equals the saved one (the audit's run, made permanent).
- Patterns: Component, Type Object (named traits), Update Method, Facade (the draw system over Pixi).

### I3. One way to start

- `startGame` from the shell is the only entry point a game, the starter, an example or a doc shows. 2d's `run`
  leaves the public exports and stays for the framework's own tests. `automata check` says so in plain words if a
  game calls it.
- The same pull request moves the starter template's `main.ts` to `startGame` (with the shell's content files the
  shell needs), so the published starter and its newcomer journey never break between FI-1b and FI-2.
- Patterns: Facade, Template Method (the shell runs the loop and calls `init`, `update`, `draw`).

### I4. A game's own words, zero setup

- A framework Vite plugin (exported from the shell) wires Paraglide, with no `project.inlang` and no import line.
- **One source of languages:** `automata.json` `languages` (it already lists them). The plugin compiles exactly those.
  `automata check` names, in plain words, a messages file whose language is not listed and a listed language with no
  file. Adding French is one line in `automata.json` and one file per area.
- A game puts its words in `messages/`, one JSON file per language (`messages/en.json`), or split by area for a big
  game (`messages/menus/en.json`, `messages/level-1/en.json`). The message-format plugin 4.4.4 takes a list of path
  patterns but lets the last file win when two name the same word, so `automata check` refuses the same word name in
  two areas, naming both files.
- A game word with a shell word's name wins, as `words.ts` does today. A word missing in one language falls back to
  English, and `automata check` lists the missing ones. Every word ships (the shell looks words up by name).
- Patterns: Plugin (microkernel), Convention over Configuration, Adapter (Paraglide's messages to `words`).

### I5. HUD optional

- The flow marks its play state with `"play": true`; `hud` becomes optional there. A flow that still names a HUD on
  play keeps working, so every existing game loads unchanged. `automata check` explains a flow with no play state.
- Patterns: State (the flow file as the machine).

### I7. Every screen move on anime.js

- The stack-move spec (row A11) put every screen move on the animation library; the build moved only the splash fade
  and the logo (`screens/moves.ts`: "The card and the knobs stay CSS moves"), and no spec or review records why
  (owner 04:40 UTC: fix it). The card, knob, pop-up and screen-change moves move to anime.js through the same `enter`
  action and `easeOf` adapter, scaled by Less motion as today. CSS keeps only what is not a move (colour, layout).
- Patterns: Adapter (CSS easings to anime.js), Strategy (Less motion levels).

### I6. Later stack pieces

Rapier joins at the physics step (queue step 16, 3D; a 2D physics step is the owner's call when 2D starts), Colyseus
with online play (step 22), D1 with Prisma with cloud saves or accounts, Tauri and Capacitor at the export step. Each
arrives with its example, never as a stub. A 2D game never downloads Rapier.

## Then, in order

1. **Starter.** `create-automata` asks one plain question, "2D or 3D?", and makes a game on `startGame`, the ECS and
   the store, with its own words and an optional HUD. The 3D choice is there from the start and says plainly "3D is
   coming soon" until the 3D package lands at queue step 15; it then turns on in that step's pull request, with no
   change to the 2D starter. Patterns: Prototype (the template copied), Factory (the 2D or 3D choice).
2. **Test game.** The shell's test game (and so every preview link) is rebuilt the same way: stars and players as
   entities, score and timer in the store.
3. **Examples.** Every example on the ECS and the store (owner rule 04:09 UTC), one per roadmap step, in the existing
   order, starting with step 1's `core/page-around-the-game`, which now waits on FI-3.

## Acceptance criteria

- C1. A game with zero entities and a plain object from `init` still plays, and its save and replay hash equal a
  fixture recorded on `main` before any code moves (the first commit of FI-1a records it; core test).
- C2. Entity state round-trips: the browser test in I2 passes on the small-phone and computer profiles.
- C3. Store state round-trips: a value changed with `setKey` is in the save, comes back on load, and is in the hash
  (core test that fails if `serialize` stops reading the store); and a `setKey` made after `const me = state.game`
  is still in the save and the hash (core test).
- C4. The HUD chip changes the frame its value changes, whether written with `setKey` or in place, and the HUD's
  values are not set again when nothing changed (shell journey).
- C5. A game drawn only by the 2d draw system matches a hand-drawn twin, pixel for pixel, on the computer profile.
- C6. `?debug` shows the entity count; a journey reads it.
- C7. `run` is gone from 2d's public exports; `automata check` on a game that imports it names the file and line
  and says to use `startGame`; the starter's newcomer journey passes in the same pull request.
- C8. A new game made with the starter shows its own Spanish word after a language switch with no Paraglide config
  in its folder (newcomer journey).
- C9. A flow with `"play": true` and no HUD plays with nothing over the game; the current test game's flow still loads.
- C10. The starter's 2D game passes the newcomer journey (create, install, build, play, save, load) on the small phone,
  tablet and computer profiles; the iPad walk is run or marked "assumed to pass, not tested".
- C11. Every screen and the starter's copy pass the drunk-grandma test.
- C13. No CSS transition or keyframe moves a shell part; every move runs through anime.js and stops at Less motion 0
  (shell test reading the built CSS and a journey per motion level).
- C12. `automata check` refuses the same word name in two message areas and a language missing from `automata.json`,
  each in one plain sentence naming the files (tools test).

## Pull requests and lanes

| Row | What | Lane | Builder | Review |
|---|---|---|---|---|
| FI-1a | I1 and I2 in core, 2d and the shell; criteria C1 to C6 | 2 | Opus 5.5, medium | Fable 5.2, medium |
| FI-1b | I3, I4, I5 and I7, with the starter's `main.ts` on `startGame`; criteria C7 to C9, C12, C13 | 2 | Opus 5.5, medium | Fable 5.2, medium |
| FI-2 | The starter (2D now, the 3D choice shown as coming soon; 3D turns on in step 15); C10, C11 | 2 | Opus 5.5, medium | Fable 5.2, medium |
| FI-3 | The test game rebuilt on the ECS and the store | 2 | Opus 5.5, medium | Fable 5.2, medium |

One at a time (owner, 02:47 UTC). FI-1 is split because its first half (the store) is the uncertain part.

## The plan audit's answers (audit 1, a40799a)

- Q1. Answered in I1: `state.store` beside the world, `state.game` a getter, the store per game in `Context.parts`.
- Q2. HUD paths such as `game.score` read through the getter unchanged; C4 covers updates.
- Q3. Pre-2 before FI-1a is right; step 1's example moves after FI-3, and Pre-2 waits only on #68 merged.
