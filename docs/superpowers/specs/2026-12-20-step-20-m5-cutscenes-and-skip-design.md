# Step 20, M5: cutscenes, camera steps, the 3D walker and hold to skip

This spec covers the fifth 3D milestone, **M5**: roadmap rows `20`, `20-t` and `20-q`
([roadmap, 3D](../roadmap-details.md#3d)). It is ready for an independent spec audit. Beautify and the public 3D
game are out of scope.

Base: `main` at `af0b2419e20cfdb20989cdb43f5b7746f449fafa`. It holds the audited
[M1 spec](2026-12-20-step-15-3d-stage-surfaces-look-scene-design.md),
[M2 spec](2026-12-20-step-15a-m2-figures-and-bake-design.md),
[M3 spec](2026-12-20-step-16-m3-physics-capsule-pose-worlds-design.md) and
[M4 spec](2026-12-20-step-17-m4-cameras-and-photo-mode-design.md), the built
[story step](2026-12-19-step-14b-story-design.md) with its sequences, and four built pieces: M0's stage seams,
M1-1's 3D stage, M3-1's physics core and M4-14's split of `Shell.svelte` into `root-input`. Reference: the saved implementation of #72 at
`8218c93f3fddd8d3fdbbc646a47f296210af27b7`, read with `git show`, never checked out. M5 ports only what each row
needs.

The owner's standing rule is that design questions are asked before a spec is written. This spec was written under
the overnight approval, so its questions are answered here and listed for the owner in
[Decisions taken under overnight auto-approval](#decisions-taken-under-overnight-auto-approval). One mockup gates
one UI unit and nothing else: the skip prompt (M5-7). Seven decisions are for the owner to confirm: G2, G4, G8, G9,
G10, G11 and G13. None of them stops a headless unit.

## Outcome

A 3D game has cutscenes. A cutscene is a `sequence` file, the step list the story step built: this happens, then
that. Six camera steps move the picture: a cut, a glide, a turn round a point, a ride along a rail, a hand-over to
one of the scene's cameras and a hand back to play. A figure walks a 3D world's routes inside the same list. A
spoken line is the story step's `say`, shown as a subtitle that names its speaker in the size and background the
player chose. The player's controls are held while it plays, the music and the sounds play on, and Pause pauses it.

A cutscene marked `skippable` can be skipped. The first press only shows "Hold to skip". Holding the button fills a
ring, and a full ring skips. With the button set to tap, one press asks "Skip?" instead. A skip is one recorded
command. It never moves the clock: every tick is still one tick. The state it leaves is the state of the same
cutscene watched to its end, with only the tick different, so saves and replays stay exact. A 2D game downloads
no 3D code, and a 2D sequence walks as it does today.

## What was checked

Checked on 2026-12-20 against the repository at the base commit, the four merged 3D specs, the story spec and the
saved #72 commit. Nothing was installed.

### This repository

| Fact | Where |
|---|---|
| A sequence runs inside ordinary ticks. `update` runs each run's step once a tick, and a run is `{ file, player?, at, own }`, plain data in the state | `extensions/src/features/sequences/sequencer.ts`, 241 lines |
| `registerStep(name, run, params?, { finish? })` registers a named step for `call`. A name under a reserved prefix is refused unless `frameworkStepParams` has it | the same file |
| `reservedStepPrefixes` is `['camera.']` and `frameworkStepParams` is an empty record. Both are in `sequences-check/schema.ts` | `extensions/src/features/sequences-check/schema.ts`, 100 lines |
| `skip` finishes every step left of the `skippable` run that holds the player, in order, removes the run and sets `sequence.<id>.done`. A `call` step is finished by its `finish` | `sequencer.ts` |
| `sequences.skip` is a rule action sent as a command, registered with `{ player: true }` | the same file |
| The built `move` step asks `parts.walker(who, event)` for a `Walker`: `{ map, blockers, walk, position2D, speed }`. It walks with `requestRoute` and `followRoute2D`. Skipped, it copies the place onto `position2D` and replaces the walk with `createWalk()` | the same file; `extensions/src/features/paths/walk.ts` |
| `followRoute2D` lands on a place's own numbers on arrival, sets `walk.goal` to -1 and keeps `walk.places` | `paths/walk.ts` |
| A `say` with `words` calls `talker.say`, which emits the feedback `{ type: 'line', speaker, words, ticks, at }`. Skipped, the line goes to the log and no feedback is emitted | `sequencer.ts`, `extensions/src/features/talk/talk.ts` |
| A talk or a sequence holds a player's controls through `Game.holds`. Core then reads that player's `down` and `sticks` as empty and still delivers `commands` | the story spec, "The control hold" |
| The pause holders are `menu`, `select`, `screen`, `wheel`, `debug` and `turn`. `menu` is held whenever the view is not `play`, and it stops the ticks | `shell/src/features/pause-holders/holders.ts`, 44 of 60 lines |
| `followSound` plays sound only while the view is `play` and no holder is held | the same file |
| `host.game.held` is true while the game holds every local player. `host.game.down(action, player)` and `pressed(action, player)` read the inputs as sent, hold or no hold | `shell/src/features/story-port/story.ts`, `host/host.ts` |
| `host.game.command(name, params, player)` queues a command with the inputs while play runs, and it is recorded | `shell/src/features/game-port/game.ts`, 120 of 120 lines |
| An extension's overlay is `{ id, component, show, persistent? }` in `ShellExtension.overlays`. `ExtensionOverlays.svelte` draws each one, with `visible` true only in play with no game screen open | `shell/src/features/host/extensions.ts`, `extension-overlays/` |
| `shell/play-overlays` is 80 of 80 lines. `Shell.svelte` was split by M4-14: `shell/root` is 187 of 350 and `shell/root-input` is 189 of 250 | `bun scripts/check-line-budgets.ts` |
| The ring that fills as a hold goes on is `hint-look/Ring.svelte`, with `share` from 0 to 1 and a `size`. The kit does not export it | `shell/src/features/hint-look/Ring.svelte`, `kit/` |
| An extension's UI imports the shell only through `@automataframework/shell/kit`, and a test holds that | `extensions/tests/architecture.test.ts` |
| `Subtitles.svelte` draws every `line` as "Speaker: words" through the word `speakerSays`, in the chosen size and background, and drops a line by the drawn tick | `shell/src/features/subtitles/Subtitles.svelte`, 128 of 150 lines |
| Core latches an action that a player's `Bindings.tap` lists: one press turns `down` on and the next turns it off | `core/src/features/input/read.ts` |
| `hudEvent(name, player?)` emits the feedback `{ type: 'hud', name, player? }`. Feedback is a queue beside the state and is in no hash | `core/src/features/hints/hints.ts`, `haptics/feedback.ts` |
| `LinkCheck` is `{ kind, locate(file, lineOf), problems(content) }` | `core/src/features/extensions/extensions.ts` |
| The shell's own words are `packages/shell/messages/{en,es,pt,ja,zh,ko}.json` | the folder |
| `extensions/rest` is every file outside `src/features`: the entry files and `src/lib`. `entries/ui/trade.ts` is 4 lines and `entries/sequences.ts` is 1 | `packages/extensions/src/` |
| The extensions package has no `src/index.ts`. Its entries are `src/entries/**`, matched by one path pattern in `tsconfig.json` and one entry pattern in `knip.json` | the repository's root |
| The shell's test game picks its extensions by a word in the address | `packages/shell/tests/fixtures/test-game/src/main.ts` |

Line budgets today, from `bun scripts/check-line-budgets.ts` at the base commit, for every existing part M5
touches or must leave alone:

| Part | Lines | Part | Lines |
|---|---|---|---|
| `extensions/sequences` | 261 of 300 | `shell/kit` | 52 of 60 |
| `extensions/sequences-check` | 196 of 200 | `shell/subtitles` | 128 of 150 |
| `extensions/ui-crafting` | 120 of 200 | `shell/play-overlays` | 80 of 80 |
| `extensions/paths` | 299 of 300 | `shell/root` | 187 of 350 |
| `extensions/rest` | 247 of 250 | `shell/pause-holders` | 44 of 60 |
| `3d/rest` | 22 of 100 | `shell/game-port` | 120 of 120 |
| `tools` | 2,607 of 3,000 | `shell/story-port` | 64 of 100 |
| `shell/root-input` | 189 of 250 | | |

### The saved implementation (#72)

Its cutscenes were four files: `core/features/cutscenes/{cutscenes,kinds}.ts` and
`shell/features/cutscene/{cutscene.ts,Cutscene.svelte}`, with a hook in core's `step`. M5 keeps two ideas (a
cutscene is a data file of steps, and a skip does every change the steps left would have done, in order) and drops
every rule it broke:

| In #72 | In M5 | Rule |
|---|---|---|
| a `cutscene` content kind with `at` ticks and a `length`, registered with `defineKind` at import | the story step's `sequence` kind and its step list. No new kind and no `defineKind` | one system (the story spec's decision 7); nothing registered at import |
| files in TOML | JSON in `content/`, or the same object in code | the content rule of step 9 |
| `setInterlude(advance)` at module load, and `step` returns before `update` and before every part while a cutscene runs | a sequence runs inside the game's own `update`. Core's `step` is not changed | no module singletons; one tick is one tick |
| a skip sets `state.tick = endsAt` | a skip is the recorded command `sequences.skip`. The tick goes up by one a step, always | deterministic ticks, replay and rollback |
| the played files kept in a `Map` in `context().parts`, and the state holding an id and a tick | the run in the state: `file`, `player`, `at`, `own`. Nothing is kept beside it | exact saves |
| `set = { path, value }` writing any path of the state | the built `run` step, which runs rule actions | one rule system |
| `shot = { from, to, rail }` with `[x, y, z]` tuples | six `camera.` steps with `position3D` and `target3D` | uppercase `3D`, full words |
| a `skip` action read with `wasPressed`, so one bumped press skips | the first press only shows the prompt, and a held ring or a second answer skips | row `20-q` |
| `say` and `describe` drawn by a shell part of its own | the story step's `say` and the built `subtitles` part | row `20-t` |
| a Skip button over the Pause menu that resumes and skips | Pause pauses the cutscene, and the prompt is not on the Pause screen | row `20-q` |
| locals `k`, `l`, `at`, `rest` | full words | full words |

## What M5 builds on

M5 changes the meaning of no seam below. If one lands under another name, the first M5 unit that uses it takes that
name and nothing else in this spec changes.

| From | Seam | Unit | Used by |
|---|---|---|---|
| Story step | `createSequencer`, `registerStep`, `skip`, `sequenceHolds`, `Sequences`, the `sequence` kind, `frameworkStepParams`, `reservedStepPrefixes` | on `main` | everything |
| Story step | `Game.holds`, `seen` inputs and the mask | on `main` | the control hold |
| Story step | `talker.say`, the `line` feedback, the `subtitles` part with its size and background | on `main` | spoken lines |
| Story step | `Bindings.tap`, one list for each player | on `main` | the "Skip?" question |
| Step 14 | `PathMap`, `Blockers`, `Walk`, `createWalk`, `atPlace2D`, from the `./paths` entry | on `main` | the 3D walker |
| M1 | `Vector3D` in core; `resolveScene3D`, `ResolvedScene3D` and an object's world matrix | M1-1, M1-6 | a shot from a scene object |
| M1 | `camera3D(shot)` and `Shot3D` | M1-1 | the cutscene shot ends in this call |
| M3 | core's `angles` and `WorldQuery3D` | M3-1 | the turn round a point; settling |
| M3 | `createPathMap3D(paths, positions3D)`: step 14's path map with `positions3D` beside `positions2D`, in the graph's order | M3-6 | the 3D walker |
| M4 | `camera-angles`: degrees, `forward3D`, the two conversions | M4-1 | the turn round a point |
| M4 | `railPoint3D(rail, along)`, the `rail3D` and `camera3D` components, the cameras of a resolved scene | M4-16 | `camera.rail`, `camera.blend`, the link check |
| M4 | `camera-blend`'s mix of two shots: the place and field of view straight, the direction mixed and brought back to length 1 | M4-17 | letting the picture go |
| M4 | `Cameras3D`, `createCameras3D`, `updateCameras3D`, `camerasShot3D`, `CameraTarget3D` | M4-17 | settling, `camera.blend`, `camera.reset` |
| M4 | the tools' 3D check file, which takes the 3D package's link checks | M1-2, M4-16 | the cutscene link check |

M5 asks one thing of M4 that M4's spec does not say: **nothing in `Cameras3D` is a tick counted from the start of
the game**. A camera may count ticks from when something began, and may not store the tick it began on. CUT-8
tests it. If the built director fails it, M5-2 changes the counter inside M4's own part and budget.

## Design

Patterns, of all three kinds the owner's rule asks for:

| Kind | Pattern | Where |
|---|---|---|
| Software design | Command, Strategy, Adapter, Memento | the skip as one recorded command; one run and one finish for each camera step; the 3D walker handed to the built `move`; a run, its camera and its actors as plain JSON |
| Software architecture | Ports and Adapters, Layered, Plugin | the camera steps match the sequencer's step shape with no import; schemas below runners below the fixture; the prompt as an extension overlay |
| Game programming | Update Method, State, Type Object | each step once a tick; the prompt's five phases; a step's values in the file |

### The conflict between #72 and the story step, and how it is settled

The two ran a cutscene in opposite ways.

| | #72 | The story step, on `main` |
|---|---|---|
| Who runs a tick | the cutscene, in place of `update`, physics and every part | the game's own `update`, which runs the sequencer |
| What stops the player | nothing runs | `Game.holds` empties the held player's buttons and sticks |
| What a skip does | `state.tick` jumps to `endsAt` | every step left is finished in order, on one tick |
| Where the run lives | an id and a tick in the state, the file in a `Map` beside it | `{ file, player, at, own }` in the state |

**M5 takes the story step's way whole, and nothing of #72's.** These are the reasons, each one a thing that breaks
under #72's way:

- **The clock.** A recording holds one input for each tick. A tick that jumps by 150 leaves 149 ticks with no
  input, and a replay, a rollback and an online match each count ticks. Under M5 `step` adds one to the tick,
  always.
- **The world.** With `update` and physics frozen, a body in the air hangs there and a sound's timer stops. Under
  M5 the world runs and only the held player's controls are empty.
- **The save.** A file kept beside the state is lost on a load. Under M5 a run is plain data in the state.
- **The steps.** #72 could skip only `set` lines. Under M5 every step type has a finish.

**What a skip is, exactly.** These six rules are the whole of it.

1. **A skip is the command `sequences.skip`** on `PlayerInput.commands`, sent by the prompt for the local player.
   It is recorded with that tick's inputs, so a replay runs it on the same tick.
2. **It runs inside one ordinary tick**, where commands run: after the holds are read and before `update`. The
   tick then goes on as any tick does, and `state.tick` goes up by one.
3. **It finishes the steps left, in order.** The sequencer already does this. A built step finishes as the story
   spec's table says. A camera step finishes through its `finish`, which puts the picture where the step would
   have ended. A `move` of a 3D actor finishes as the built `move` does, and the walker settles it (below).
4. **It ends the run.** The run leaves `sequences.runs` and `sequence.<id>.done` is set, as when it ends by
   itself.
5. **The end of a run settles the cameras and the actors.** This is M5's own rule and it is the same code for a
   run that ended by itself and for one that was skipped: `endCutscene3D` and `settleWalker3D`, called once a tick
   after the sequencer. Both write only values that are a pure function of things that are equal on the two
   paths.
6. **It emits one feedback, `sequences.skipped`,** so the page drops a line that is still showing. Feedback is in
   no hash.

**What "the same state" means.** Call the cutscene's own things its footprint: the rule memory's facts and items
and the talk log (the story spec's C25), `sequences`, every 3D actor a `move` named (`Walker3D`, whole), the
cutscene camera (`CutsceneCamera3D`, whole) and the play cameras (`Cameras3D`, whole). For a run that ends by
itself on tick `E`, and the same run skipped on any tick `k` before `E`:

- **The footprint is equal, value for value**, on the tick each run ended.
- **`state.tick` differs.** It is `E + 1` on one path and `k + 1` on the other. Nothing in the footprint is a
  tick: a step's progress is `own.elapsed`, a count that leaves with the step.
- **The rest of the world is `E - k` ticks younger.** A cutscene does not stop the world, so a day clock, a brain
  or a falling crate stands where it stood on tick `k`. That is what a player who skips expects: the gate is open
  and the guard has not yet walked off.

**The physics snapshot is not in the footprint.** M3 keeps Rapier's world in the state as one opaque snapshot,
`state.physics`. It holds sleep timers and contact data that count the steps the world has run, so it is rightly
different on tick `k + 1` and on tick `E + 1` even when no body moved. No criterion compares it across the two
paths. A save and a replay still carry it whole, and CUT-26 and CUT-27 compare hashes of the same play, where it
is equal.

**The precondition: the capsule is at rest.** The play cameras settle on the target, so the target must be the
same on both paths. A cutscene whose footprint is to be equal starts with the player's capsule grounded and at
zero velocity. The hold empties its stick from the next tick, so it stays where it is. A capsule still sliding
or falling when the run starts comes to rest in a place that depends on how many ticks it had, and a skip then
settles the cameras on a slightly different target. The gate fixture starts its run from a trigger the capsule
has stopped on, and CUT-25 asserts the precondition before it compares anything.

In the gate fixture nothing but the cutscene changes the state outside physics. So CUT-25 tests, for every `k`,
that the footprint and every other part of the state but `tick` and `state.physics` are equal. A game that wants
the world still while a cutscene plays reads the built condition `sequences.running` in its own rules.

**Why the footprint is equal.** Facts, items and the log are the story step's proof. The run is gone on both paths.
The cutscene camera is put back to `createCutsceneCamera3D()` by `endCutscene3D` on both. The play cameras are
replaced on both by `settleCameras3D`, a pure function of the scene, the settings and the target, which the held
player could not move and which was at rest when the run began. Each actor is put on its place's own `positions3D`
entry, its walk replaced by `createWalk()` and its facing set from the place it started from and the place it
reached.

**A save in the middle** holds the run with its `at` and `own`, the cutscene camera, the actors and the cameras,
all in the state, so a load plays on to the same end (CUT-26). **A replay** runs the same steps and the same skip
on the same ticks (CUT-27). **A rollback** re-simulates a skip like any command.

### The control hold, and why there is no new pause holder

Rows `20-t` and `20-q` say a cutscene "holds the pause". The story step settled what that means for a sequence,
and M5 keeps it: **a cutscene holds the player's controls, never the ticks, and `pauseHolderNames` gains no name
in M5.**

| What the rows ask | What gives it | New code |
|---|---|---|
| The player cannot move during a cutscene | `Game.holds` through `sequenceHolds`, built | none |
| Music and sounds play on, not ducked or stopped | `followSound` stops sound only for a pause holder, and a run is not one | none |
| Escape, or Start on a pad, pauses the cutscene | the view leaves `play`, `menu` is held, the ticks stop, and a run moves only on ticks | none |
| Resume carries on from the same step | the run is in the state, and the shell resumes as from any pause | none |
| The Select menu and the item wheel stay shut | `host.game.show` and the wheel already refuse while `host.game.held` | none |
| The prompt is not on the Pause screen | an overlay's `visible` is false under a menu | none |

A holder named `cutscene` would be wrong three ways. `followSound` would stop the sound. `host.game.command` would
run a command at once and outside a tick, since it queues only while every holder is free. And nothing would run
the ticks the cutscene's own waits count. CUT-29 and CUT-32 hold the table by test.

### Packages and what a game pays

No package is new. No dependency of either kind joins.

| Package | Gains | `dependencies` | `devDependencies` |
|---|---|---|---|
| `@automataframework/extensions` | the six camera steps' value shapes; `sequencesUi` from the new entry `./ui/sequences` | unchanged: `@automataframework/core` and `zod` | unchanged |
| `@automataframework/3d` | the cutscene camera, the six step runners and their link check, in `./scene` | unchanged: `@automataframework/core` and `zod` | unchanged |
| `@automataframework/worlds` | the 3D walker, in `.` | unchanged: core, the 3D package, `extensions` and `zod`, as M3 set | unchanged |
| `@automataframework/shell` | `HoldRing` in the kit; one rule in `subtitles`; the prompt's words | unchanged | unchanged |
| `@automataframework/tools` | the cutscene link check handed to the 3D check | unchanged | unchanged |
| `@automataframework/core` | nothing | unchanged | unchanged |

**How the arrows stay as they are.** `extensions` must not import the 3D package, and the 3D package must not
import `extensions` (M4's rule). So the camera steps are in two halves that never import each other:

- **The shapes are in `extensions`.** `automata check` and `registerStep` read `frameworkStepParams`, which is in
  `extensions`, so the six Zod shapes live there, in a part with no import but `zod`.
- **The runners are in the 3D package.** A runner is `(event, params, own) => 'running' | 'done'`, which is the
  sequencer's `StepRun` by shape. The 3D package declares that shape for itself and imports nothing.
- **The worlds package holds them together.** It depends on both already. Its fixture registers the runners with
  the sequencer, and CUT-24 fails if the two halves name different steps or disagree on a value.

A 2D game that lists `sequences` gets the six shapes, about 100 lines of Zod, and no 3D code (CUT-5).

### The camera steps (`20`, `20-t`)

A cutscene is a `sequence` file. This is the gate fixture's:

```json
{
  "format": 1,
  "id": "gate-opens",
  "kind": "sequence",
  "skippable": true,
  "paths": "harbour",
  "steps": [
    { "type": "call", "name": "camera.move", "params": { "position3D": { "x": 4, "y": 3, "z": 6 }, "target3D": { "x": 7, "y": 1, "z": 0 }, "seconds": 1.5 } },
    { "type": "say", "speaker": "keeper", "words": "gate-opens" },
    { "type": "together", "steps": [
      { "type": "call", "name": "camera.orbit", "params": { "around3D": { "x": 7, "y": 1, "z": 0 }, "degrees": 40, "seconds": 3 } },
      { "type": "move", "who": "keeper", "to": "gate" }
    ] },
    { "type": "run", "then": [{ "type": "custom", "name": "gate.open" }] },
    { "type": "call", "name": "camera.blend", "params": { "camera": "yard-camera", "seconds": 1 } },
    { "type": "wait", "ticks": 60 },
    { "type": "call", "name": "camera.reset", "params": { "seconds": 0.8 } }
  ]
}
```

**The six steps.** The set is closed in M5. `camera.pan`, the story spec's example name, is not one of them and
`automata check` still refuses it.

| Step | Values | Runs | Ends | `finish` |
|---|---|---|---|---|
| `camera.cut` | a shot | sets the picture to the shot | at once | the same |
| `camera.move` | a shot, `seconds`, `ease?` | glides from the picture as it is to the shot | after `seconds` | the picture is the shot |
| `camera.orbit` | `around3D`, `degrees`, `seconds`, `ease?` | turns the camera's place round the upright line through `around3D`, keeping its distance and height, while the aim moves to `around3D` | after `seconds` | the picture is the end of the turn |
| `camera.rail` | `rail`, `from?`, `to?`, `target3D?`, `seconds`, `ease?` | rides the scene's rail from `from` to `to` with M4's `railPoint3D`, looking at `target3D`, or at the aim it had | after `seconds` | the picture is at `to` |
| `camera.blend` | `camera`, `seconds?` | hands the picture to one of the scene's cameras | after `seconds` | that camera has the picture |
| `camera.reset` | `seconds?` | hands the picture back to the play camera | after `seconds` | the play camera has the picture |

- **A shot** is one of two forms, never both: `{ position3D, target3D, fieldOfView? }`, or `{ object, fieldOfView? }`,
  where `object` is the path of a scene object. The second looks from the object's place in the world along its own
  `-z`, so a level's maker places a camera mark in the scene file and a cutscene names it.
- **`fieldOfView`** is in degrees, from 10 to 120, M4's stops. Left out, it keeps the picture's.
- **`seconds`** is more than 0 and at most 600, turned to ticks with core's `ticksFromSeconds`. On `camera.blend`
  and `camera.reset` it may be left out, which is M4's `blend.seconds`, or be 0, which is a cut.
- **`ease`** is `smooth`, the default, or `straight`. `smooth` is `share * share * (3 - 2 * share)`.
- **`degrees`** is from -720 to 720 and not 0. Positive turns to the right, as M4's yaw grows.
- **`from` and `to`** are places along the rail, from 0 to its number of spans. Left out they are 0 and the last
  span.
- **Bad values are refused, never clamped in silence.** Each shape says, in one plain sentence with the field and
  the fix, what is wrong: a number that is not finite, `seconds` out of range, a `fieldOfView` outside 10 to 120,
  `degrees` of 0, both forms of a shot or neither, an unknown field. `automata check` prints it with the file and
  the line, and `sequencer.start` throws the same sentence.
- **A `call` takes a tick.** The sequencer runs one `call` or `move` of a run a tick, so a `camera.cut` followed
  by a `camera.move` starts the glide on the next tick. Two camera steps inside one `together` are refused by the
  link check: one picture cannot be in two places.

**The cutscene camera is plain JSON in the game's own state.**

```ts
export type CutsceneShot3D = { position3D: Vector3D; target3D: Vector3D; fieldOfView: number }
export type CutsceneCamera3D = {
  /** The picture while a cutscene has it. Null while the play cameras have it. */
  shot: CutsceneShot3D | null
  /** Set while the picture is being handed back to the cameras: how many ticks, and how many have passed. */
  letGo: { ticks: number; elapsed: number } | null
  /** Whose run has the camera, from its first camera step until that run ends: a player, or `'all'`. */
  holder: number | 'all' | null
}
createCutsceneCamera3D(): CutsceneCamera3D
/** The picture as it is: the cutscene's, or the cameras', as a shot a step can start from. */
cutsceneView3D(cutscene: CutsceneCamera3D, cameras: Cameras3D, settings?: CameraSettings3D): CutsceneShot3D
/** For `draw`: the cutscene's shot, mixed toward `playShot` while it lets go, or `playShot` itself. */
cutsceneShot3D(cutscene: CutsceneCamera3D, playShot: Shot3D): Shot3D
/** True while the run that has the camera is among `runs`: the one whose `player` is the holder. */
cutsceneRunning3D(cutscene: CutsceneCamera3D, runs: readonly { player?: number }[]): boolean
/** Once a tick, after the sequencer. Counts a hand-back on, and on the tick the run ends, settles everything. */
endCutscene3D(cutscene: CutsceneCamera3D, cameras: Cameras3D, running: boolean, scene: CutsceneScene3D): void
/** Puts the play cameras at rest on the target, in place. */
settleCameras3D(cameras: Cameras3D, scene: CutsceneScene3D): void
export type CutsceneScene3D = {
  resolved: ResolvedScene3D
  target: CameraTarget3D
  query: WorldQuery3D | null
  tick: number
  settings?: CameraSettings3D
}
```

- **It is a layer over M4's cameras, and M4's cameras are not changed by it.** A game goes on calling
  `updateCameras3D` every tick. In `draw` it calls `camera3D(cutsceneShot3D(cutscene, camerasShot3D(...)))`. With
  `shot` null that is the play shot itself, so a game with no cutscene running draws as M4 has it.
- **A step moves `shot` with plain sums.** A glide mixes the two places, the two aims and the two fields of view
  straight. A turn uses M4's `camera-angles`, so no `Math` trigonometry is in a camera part (M4's CAM-3, with these
  folders added). Up is always `+y`: a cutscene camera does not roll.
- **A step's start and its progress are in its own `own`.** The first tick writes the picture it started from as
  seven numbers, `startPositionX` to `startFieldOfView`, and `elapsed` counts ticks from 0. So a save in the
  middle of a glide resumes it, and no step stores the tick it began on.
- **The last tick and `finish` are one function.** Each step has a pure `end(start, params, scene)`. The last
  tick writes `end(...)` and so does `finish`, so a step that ran and a step that was finished leave the same
  bits (CUT-17).
- **Letting go.** `camera.blend` and `camera.reset` end the layer over their `seconds`. `letGo.elapsed` counts
  up, `cutsceneShot3D` mixes the layer's shot toward the play shot with `camera-blend`'s mix on a smooth step, and
  on the last tick `shot` and `letGo` become null.
- **`camera.blend` hands over to a scene camera.** It first copies the picture as it is into `shot`, sets
  `cameras.forced` to the camera's id, settles the cameras, and then lets go. `forced` is M5's one change to M4's
  director: a camera named there is the active one whatever the areas say. Null, the start, is M4's rule
  untouched.
- **`camera.reset` hands back to play.** It copies the picture as it is into `shot`, sets `forced` to null,
  settles the cameras, and lets go. A cutscene that ends with no `camera.reset` ends on a cut.

**Settling.** `settleCameras3D` builds the play cameras afresh and brings them to rest:

1. `createCameras3D(scene.resolved, scene.settings)`, with `forced` carried over.
2. `settleTicks`, 60, calls of `updateCameras3D` on it, with every look channel at rest, `recenter` true on the
   first call only, `move` zero, and the target standing still: its place, its facing and `grounded` as they are,
   its velocity zero and `landed` 0.
3. The result replaces what `cameras` held, in place.

Its result depends on the scene, the settings, `forced`, the target and what the world answers, and on nothing
`cameras` held before. That is why the cameras are equal after a cutscene however it ended: `endCutscene3D` calls
it on the tick the run ends, on both paths, with a target the held player could not move. It also means the play
camera is behind the player after every cutscene, at M4's rest pitch (G4). It uses only M4's public calls, so no M5
part writes a field of a camera's own state.

**Whose run.** A camera step sets `holder` from its event: the event's `player`, or `'all'` when it has none. The
sequencer lets at most one run hold a player, and a run for everyone holds alone, so a holder names one run.
`cutsceneRunning3D` is true while a run with that `player` is in the list, a run with no `player` for `'all'`. It
reads the runs by shape and imports nothing. Another player's run, or one that never touched the camera, does not
keep the cameras from settling. A second run that starts for the same player on the very tick the first ends is
read as the same holder, and the cameras settle when it ends.

`endCutscene3D` does three things, in this order. While `letGo` is set it counts it on. When `holder` is not null
and `running` is false it sets the cutscene camera to `createCutsceneCamera3D()`, sets `forced` to null and settles.
Otherwise it does nothing. Calling it again changes nothing.

**The runners.**

```ts
export type CutsceneStepEvent3D<Subject = undefined> = { tick: number; player?: number; subject?: Subject }
export type CutsceneStep3D<Subject = undefined> = {
  run(event: CutsceneStepEvent3D<Subject>, params: Record<string, unknown>, own: CutsceneStepData3D): 'running' | 'done'
  finish(event: CutsceneStepEvent3D<Subject>, params: Record<string, unknown>, own: CutsceneStepData3D): void
}
/** The sequencer's `StepData`, by shape. */
export type CutsceneStepData3D = Record<string, number | boolean | string>
export const cutsceneStepNames3D = ['camera.cut', 'camera.move', 'camera.orbit', 'camera.rail', 'camera.blend', 'camera.reset'] as const
cutsceneSteps3D<Subject = undefined>(
  read: (event: CutsceneStepEvent3D<Subject>) => { cutscene: CutsceneCamera3D; cameras: Cameras3D; scene: CutsceneScene3D },
): Record<(typeof cutsceneStepNames3D)[number], CutsceneStep3D<Subject>>
```

A game wires them in four lines, and the sequencer takes each step's shape from `frameworkStepParams`:

```ts
const steps = cutsceneSteps3D((event) => ({ cutscene: event.subject.cutscene, cameras: event.subject.cameras, scene: sceneOf(event) }))
for (const name of cutsceneStepNames3D) sequencer.registerStep(name, steps[name].run, undefined, { finish: steps[name].finish })
// in update, after sequencer.update(state, sequences, read):
const running = cutsceneRunning3D(game.cutscene, game.sequences.runs)
endCutscene3D(game.cutscene, game.cameras, running, sceneOf({ tick: state.tick }))
```

`cutsceneSteps3D` keeps nothing: every value a runner reads or writes comes through `read`, from the state. No
file M5 adds has a module-level `let` or `var`, or a module-level collection that is written to.

**The shapes, in `extensions`.** `camera-steps-3d` exports `cameraStepParams3D`, a frozen record of six Zod
shapes, and `sequences-check/schema.ts` sets `frameworkStepParams` to it. The table has the name it was built
with and is still never written after its module loads. The story spec's shapes, the `format` and a saved run do
not change. The two lines of `schema.ts` that say "The values for … are invalid" become the first Zod issue's own
sentence, path and fix, so a maker reads which value is wrong.

**The link check.** `cutscene-check` hands core one `LinkCheck` (`kind`, `locate`, `problems`) of kind `sequence`,
through the 3D check file the tools already read. It reports, with the file, the line and the nearest name:

- a `camera.rail` whose `rail` no listed `scene3D` file has as an object with `rail3D`;
- a `camera.blend` whose `camera` no listed `scene3D` file has as an object with `camera3D` and a `mode`;
- a shot whose `object` no listed `scene3D` file has;
- two camera steps in one `together`.

A sequence file does not name its scene and its shape is closed, so a name is looked for in every listed scene.
With no scene file listed, as when a world is compiled in code, the first three report nothing, and a runner
throws the plain sentence when it meets a name the resolved scene does not have.

### The 3D walker (`20-t`)

The built `move` step walks an actor along step 14's graph with `followRoute2D`. M5 does not change it, the
sequencer or any file of `extensions/paths`, which is at 299 of 300 lines. It adds an adapter in the worlds
package, beside M3's `paths-3d`, that lets the same step walk an actor in a 3D world.

```ts
export type Walker3D = {
  position3D: Vector3D
  /** Which way it faces, on the flat, of length 1. */
  facing3D: Vector3D
  walk: Walk
  /** Where it is on the graph's own flat places. The built `move` step moves this. */
  flat2D: Vector2D
  /** The flat place a walk began at, until it settles. */
  from2D: Vector2D | null
}
createWalker3D(map: PathMap3D, place: string, facing3D?: Vector3D): Walker3D
/** What the sequencer's `walker` part returns. `speed` is in metres a second. */
walkerFor3D(actor: Walker3D, map: PathMap3D, blockers: Blockers, speed: number): Walker
/** Once a tick, after the sequencer: lifts the flat place into the world. */
settleWalker3D(actor: Walker3D, map: PathMap3D): void
```

- **The adapter is the built `Walker`.** `walkerFor3D` returns `{ map, blockers, walk: actor.walk, position2D:
  actor.flat2D, speed }`. The sequencer walks `flat2D` over the graph's `positions2D` exactly as it walks a 2D
  actor, with step 14's routes, tie order and blockers.
- **Lifting.** While the walk is between two places, `settleWalker3D` finds how far along that edge `flat2D` is,
  as a share from 0 to 1 with `Math.sqrt`, and sets `position3D` to the two places' `positions3D` mixed by that
  share. So an actor climbs a ramp in a straight line between its two ends, and no world query is needed. Its
  `facing3D` is the edge's direction on the flat.
- **Speed in metres.** The flat places have their own scale, so `walkerFor3D` turns metres a second into flat
  units a tick for the edge being walked: `speed / 60` times the edge's flat length over its length in the world.
  On the tick a walk begins no edge is known yet, and the speed is 0: that tick plans the route and the next one
  walks.
- **Arriving.** When the walk has no goal and `from2D` is set, `settleWalker3D` sets `position3D` to a copy of the
  reached place's own `positions3D` entry, sets `facing3D` to the direction from `from2D` to the reached place on
  the flat (kept as it was when the two are the same place), replaces `walk` with `createWalk()` and sets
  `from2D` to null.
- **Beginning.** `walkerFor3D` copies `flat2D` into `from2D` when the walk has no goal. The sequencer asks for the
  walker just before it starts a walk and just before it finishes one for a skip, so `from2D` is the place the
  move began at on both paths.
- **Why a skip gives the same actor.** The built `move`, skipped, puts `flat2D` on the place and clears the walk.
  `settleWalker3D` then sees exactly what it sees on a walk that arrived: no goal, `from2D` set, `flat2D` on the
  place. It writes the same four values. Two moves of one actor finished in one skip leave `from2D` at the second
  one's start, as two walks would. CUT-21 tests every tick.
- **The body.** A game copies `position3D` onto a kinematic body with M3's `placeBody3D`, as M3's townsperson
  does, and gives `facing3D` to the figure it draws. The walker moves no body and imports no physics.

A 2D sequence is untouched: no file under `packages/extensions/src/features/{paths,sequences}` changes for the
walker, and step 14's and the story step's tests pass as they are (CUT-22).

### Spoken lines and subtitles (`20-t`, `20-q`)

Nothing new is drawn. A cutscene's line is the story step's `say` with `words`: it goes to the Talk log, is read
aloud under "Read game text out loud", and is drawn by the built `subtitles` part as "Keeper: The gate opens."
with the speaker in words, in the player's subtitle size and background, at most two lines at once. A `say` with
a `card` opens the talk box for a choice, and a sequence with one cannot be `skippable`, as the story step set.

M5 adds one rule. On a skip, a line that is on the screen would stay for the rest of its time, over play. So:

- `skip` in the sequencer calls `hudEvent('sequences.skipped', player)` when it skips a run.
- `Subtitles.svelte` drops its spoken lines when it reads that feedback. A cue's caption stays.

The feedback is emitted from the command, so a replay of a skipped cutscene drops the line on the same tick.

### Hold to skip (`20-q`)

**The headless half** is a pure state machine in `extensions`, with the clock handed in.

```ts
export type SkipHold = { phase: 'hidden' | 'hint' | 'holding' | 'asking' | 'sent'; since: number; share: number; down: boolean }
export const createSkipHold = (): SkipHold => ({ phase: 'hidden', since: 0, share: 0, down: false })
export type SkipInput = {
  /** Milliseconds, from the page's clock. */
  now: number
  /** A `skippable` run holds this player. */
  running: boolean
  /** The skip action is down, as sent. */
  down: boolean
  /** Any other action is down, or the picture was touched. */
  other: boolean
  /** The skip action is in the player's tap list. */
  tap: boolean
}
/** One frame. `send` is true on the one frame the skip should be sent. */
stepSkipHold(hold: SkipHold, input: SkipInput, settings?: SkipSettings): { hold: SkipHold; send: boolean }
/** The first run that holds `player`, when it is `skippable`, read from the state by shape. Else undefined. */
skippableRun(sequences: unknown, player: number, skippable: (file: string) => boolean): { file: string } | undefined
```

| Phase | Shows | Leaves when |
|---|---|---|
| `hidden` | nothing | any press, of the skip action or another, goes to `hint`, or to `asking` when `tap` is on and the press is the skip action |
| `hint` | "Hold to skip" with the button's face | the skip action goes down again after being up: `holding`. No input for `hintSeconds`, 3 s: `hidden` |
| `holding` | the same, with the ring filling | the action is up: back to `hint`, the ring empty. `share` reaches 1 after `holdSeconds`, 1 s: `send`, then `sent` |
| `asking` | "Skip?" with "Skip" and "Keep watching" | a second press of the skip action at least `askGuardSeconds`, 0.5 s, after the question came: `send`, then `sent`. Another action, "Keep watching", or `askSeconds`, 8 s, with no input: `hidden` |
| `sent` | nothing | the run is gone: `hidden` |

- **A bumped button never skips.** The press that brings up the hint never starts the ring, however long it is
  held: the action must come up and go down again. A press held from before the cutscene began is the same.
- **The ring empties at once** when the button comes up, and a hold starts from empty.
- **Tap.** With the action in the player's tap list core latches it, so each press flips `down`. The machine then
  counts a change of `down`, either way, as one press, asks on the first and skips on the second. A press inside
  the first 0.5 s is dropped, so a double bump does not skip.
- **`running` false** puts any phase back to `hidden` with the ring empty: a pause, a game screen, the end.
- **The skip action is `use`**, the action the talk box already reads (G8).
- **No timer and no clock of its own.** The part calls no `Date.now`, no `performance.now` and no `setTimeout`:
  `now` comes in, so every case is a table in a Node test.

**The seen half** is one Svelte component in `extensions`, `SkipPrompt.svelte`, drawn as an overlay:

```ts
export const sequencesUi: ShellExtension = {
  name: 'sequences',
  overlays: [{ id: 'skip', component: SkipPrompt, show: { on: ['skip'], for: 3 } }],
}
```

A game hands it in as it hands in `tipsUi`, and `show` has the form `tipsUi`'s has. The prompt reads only its
`for`, the seconds the hint stays. `PlayOverlays.svelte`, `Shell.svelte` and `root-input` do not change by a line.

- **What it reads.** Each drawn frame, for each seat on this page: `skippableRun(host.game.state().game.sequences,
  seat, …)` with `host.game.file('sequence', id)` for `skippable`; `host.game.down('use', seat)`; the tap list
  from `$settings.bindings[seat].tap`; and the page's clock at this one boundary.
- **The same run the command skips.** `skippableRun` takes the first run in `runs` that holds the seat, a run
  for that player or for everyone, and gives it only when its file is `skippable`. That is the run and the test
  `skip` in the sequencer uses, so the prompt never shows for a hold the command would refuse.
- **What it sends.** On `send`, `host.game.command('sequences.skip', undefined, seat)`, once.
- **What it draws.** The hint with the kit's `Face` for the live button, the kit's new `HoldRing` round it with
  `share`, and for `asking` the question with two real buttons. On touch, the first tap on the picture shows a
  "Skip" button at least 48 px across that is itself held, with the ring round it.
- **Where and when.** It is drawn only while `visible`: in play, with no game screen open and not under a menu.
  It is not drawn in a replay, where the recorded command does the skipping. It leaves room for the subtitles and
  the pause button, measured as they are (`noticeRoom`'s way), and the mockup fixes its corner.
- **Read aloud.** The hint and the question are in a polite live region and are said once. The ring is hidden
  from the narrator.
- **Words.** `holdToSkip`, `pressToSkip`, `skipQuestion`, `skipNow` and `keepWatching`, in the shell's six
  languages. `pressToSkip` is the hint when the action is set to tap.
- **Pause.** Escape or Start during a hold opens Pause. `visible` goes false, `running` reads false, and the ring
  is empty when play comes back.
- **Couch and online.** A run started for one player shows the prompt on that player's seat only. A run that holds
  everyone can be skipped by any held player, and it is skipped for all (G11).

The kit gains two lines: `HoldRing`, which is `hint-look/Ring.svelte` under a public name, as `Face` is.

**The new entry and the full `rest` part.** `extensions/rest` is at 247 of 250, and M4's compass takes it to 250.
M5 needs one line there, `entries/ui/sequences.ts`, a re-export of `ui-sequences/entry.ts` as `entries/sequences.ts`
is of its feature. To make room without raising the budget, M5-7 moves the body of `entries/ui/trade.ts`, 4 lines,
to `ui-crafting/entry.ts` and leaves a one-line re-export. `rest` is then 245 before M4's 3 lines and 248 after,
and `@automataframework/extensions/ui/trade` exports what it does today.

### Parts, budgets and layers

Every new line sits in a feature with its own budget in `scripts/check-line-budgets.ts`. **No budget that exists on
`main`, or that M1, M2, M3 or M4 set, is raised, and none is over 300.** Each table is in layer order, lowest
first, and its "Imports" column lists every feature of the same package a part may reach. Each one is above it in
the order block that follows the tables.

**`packages/3d`**, 3 new parts, all in the Node-safe entry:

| Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|
| `cutscene-camera` | 200 | `CutsceneCamera3D`, `CutsceneShot3D`, `CutsceneScene3D`, `createCutsceneCamera3D`, `cutsceneView3D`, `cutsceneShot3D`, `cutsceneRunning3D`, `endCutscene3D`, `settleCameras3D` | `maths`, `scene-resolve`, `camera`, `camera-settings`, `camera-blend`, `camera-director` | scene |
| `cutscene-steps` | 250 | `cutsceneSteps3D`, `cutsceneStepNames3D`, `CutsceneStep3D`, the six runs, their `end` and `finish`, the two eases | `maths`, `scene-resolve`, `camera-settings`, `camera-angles`, `rail`, `camera-scene`, `camera-director`, `cutscene-camera` | scene |
| `cutscene-check` | 100 | `cutsceneLinks3D`, the one `LinkCheck` | `scene-schema`, `camera-scene` | scene |

That is 550 lines.

**`packages/worlds`**, 1 new part:

| Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|
| `walker-3d` | 150 | `Walker3D`, `createWalker3D`, `walkerFor3D`, `settleWalker3D` | `paths-3d` | main |

That is 150 lines.

**`packages/extensions`**, 3 new parts:

| Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|
| `camera-steps-3d` | 120 | `cameraStepParams3D`: the six shapes, the shot's two forms, their sentences | | sequences |
| `ui-skip-hold` | 120 | `SkipHold`, `createSkipHold`, `stepSkipHold`, `skippableRun`, the four times | | ui/sequences |
| `ui-sequences` | 200 | `SkipPrompt.svelte`, `entry.ts` with `sequencesUi` | `ui-skip-hold` | ui/sequences |

That is 440 lines.

`packages/shell`, `packages/core` and `packages/tools` gain no part.

**The order, lowest first.** One line a package. A name from M1 to M4 keeps the place its own spec gave it.

```text
3d: maths, two-bone, scene-schema, scene-resolve, glb, gltf-meshes, gltf-splats, gltf-skins, gltf-clips, scene-check, bone-names, rig, clips, pose, pose-intent, pose-feet, pose-reach, pose-look, pose-solver, figure-schema, figure-read, figure-check, camera, grid, camera-settings, controls, camera-angles, look-input, camera-collision, spring-arm, aim-help, camera-feel, shoulder-camera, wall-fade, orbit-camera, rail, rail-camera, camera-blend, camera-scene, camera-director, cutscene-camera, cutscene-steps, cutscene-check, photo-filters, photo-camera, png, bake-sample, bake-splats, glb-write, bake, backend, backend-webgpu, backend-webgl2, backend-open, skin-shaders, surfaces, mesh-surface, splat-surface, look, plain-look, automata-look, photo-pass, shapes, assets, draw, effects, figures, fade, photo-port, frame-hooks, stage, run
worlds: map-plane, paths-3d, walker-3d, maps-3d, solid-parts, environment-schema, environment-compile, environment-check, world-questions, brains-3d, area-schema, portals, world-play, landing-feel
extensions: story-check, talk, talk-check, camera-steps-3d, sequences-check, sequences, ui-skip-hold, ui-tip-prompt, ui-sequences
```

The `extensions` line lists only the features M5 adds and the ones beside them, in the order that package's own
layer list has today. `camera-steps-3d` joins the `features` list right before `sequences-check`, `ui-skip-hold`
joins the named `ui-` list right before `ui-tip-prompt`, and `ui-sequences` is already a layer: the list makes
`ui-<name>` for every feature.

**The totals, summed by script from these tables before the commit.**

| Package | New parts | New budget lines | Largest |
|---|---|---|---|
| `packages/3d` | 3 | 550 | 250 |
| `packages/worlds` | 1 | 150 | 150 |
| `packages/extensions` | 3 | 440 | 200 |
| In all | 7 | 1,140 | 250 |

**Existing parts M5 changes, each inside its budget, counted.** A part that would pass its budget is split, never
raised, and the unit says so in its report.

| Part | Today | M5 adds at most | Why |
|---|---|---|---|
| `extensions/sequences-check` | 196 of 200 | 3 | one import, `frameworkStepParams` set to the six shapes on the line it has, and the first issue's own sentence in place of the fixed one. If 3 does not fit, the camera branch of the refinement moves to `camera-steps-3d` and `schema.ts` calls it |
| `extensions/sequences` | 261 of 300 | 3 | `hudEvent('sequences.skipped', player)` in `skip`, and its import |
| `extensions/ui-crafting` | 120 of 200 | 4 | `entry.ts`, the body of `entries/ui/trade.ts` |
| `extensions/rest` | 247 of 250 | -3, then +1 | `entries/ui/trade.ts` becomes one line; `entries/ui/sequences.ts` is one line |
| `shell/kit` | 52 of 60 | 2 | `HoldRing` |
| `shell/subtitles` | 128 of 150 | 2 | spoken lines dropped on `sequences.skipped` |
| `3d/camera-director` | M4's 200 | 8 | `forced` |
| `3d/rest` | 22 of 100 | 3 | one `export * from` a part, in `scene.ts` |
| `worlds/rest` | M3's 80 | 1 | the same, in `index.ts` |
| `tools` | 2,607 of 3,000 | 2 | `cutsceneLinks3D` handed to the 3D check, in M1-2's 3D check file. M2's rule applies if it does not fit |

`extensions/paths` (299 of 300), `shell/play-overlays` (80 of 80), `shell/root` (187 of 350), `shell/root-input`
(189 of 250), `shell/pause-holders`, `shell/game-port` (120 of 120), `shell/story-port`, `shell/host`,
`shell/facade` and every part of core do not change by a line.

Rules that hold the layers:

- The three 3D parts are reached from `scene.ts` and name no `document`, `window`, `navigator`, `GPU` or `WebGL`.
  M1-1's test counts the Node-safe parts from the front of the layer list, so each unit raises that count by the
  parts it adds.
- No M5 part of `packages/3d` imports `@automataframework/extensions`, `@automataframework/worlds` or
  `@automataframework/physics`. No M5 part of `packages/extensions` imports `@automataframework/3d` or
  `@automataframework/worlds`.
- `ui-skip-hold` imports no Svelte and no shell, so it is tested in Node. `ui-sequences` imports the shell only as
  `@automataframework/shell/kit`.
- `walker-3d` takes its step 14 names from `@automataframework/extensions/paths` and
  `@automataframework/extensions/sequences`, the public entries, as `paths-3d` does.

## Units

Each unit is one pull request that can be checked alone. A unit starts when every unit in its "Waits on" cell is
merged, and for the one UI unit when its mockup is approved as well. Two units may be built at the same time
exactly when neither waits on the other, directly or through another unit. There is no other rule.

| Unit | Rows | Waits on | Result |
|---|---|---|---|
| M5-1 | `20-t` | nothing in 3D | The six camera steps' shapes in `extensions`, their sentences, and the `sequences.skipped` feedback |
| M5-2 | `20`, `20-t` | M4-17 | The cutscene camera, settling, and `forced` in M4's director |
| M5-3 | `20-t` | M5-2 | The six runners and the link check |
| M5-4 | `20-t` | M3-6 | The 3D walker |
| M5-5 | `20`, `20-t` | M5-1, M5-3, M5-4, M3-8 | The gate fixture: a whole cutscene, its skip, save, replay and pause, with no prompt |
| M5-6 | `20-q` | M5-1 | The skip hold's state machine, `HoldRing` in the kit, and subtitles dropped on a skip |
| M5-7 | `20-q` | M5-6, mockup S | The skip prompt, its words and its journey in the shell's test game |
| M5-8 | `20-q` | M5-5, M5-7 | The prompt in the gate fixture, on both backends |

Read from that table: M5-1, M5-4 and M5-6 need no camera, so they start before M4 is done. M5-1 waits on nothing:
the sequencer is on `main`. M5-2 waits on M4-17, which brings every camera unit before it, the rail and the scene's
cameras. M5-5 waits on M3-8 for the harbour fixture and its gate, which brings M3-5's capsule. The headless chain,
M5-1 to M5-6, waits on no mockup. M5-7 is the only unit that waits on one, and it is tested in the shell's 2D test
game, so the prompt does not wait on the 3D chain either. Only M5-8 needs both. No unit waits on a unit that waits
on it: every arrow in the table points to a lower number or to another milestone.

The roadmap's waits hold. `20`, `20-t` and `20-q` wait on step 19: M5-2 waits on M4-17, `19-t`'s unit, and M5-3,
M5-5 and M5-8 wait on M5-2. Three units start earlier because they use nothing of steps 17 to 19: the shapes, the
walker and the hold's state machine.

**How paths are written below.** A path that starts with `<root>/` is from the top of the repository. Every other
path starts with `packages/` and is from the top as well.

### M5-1: the camera steps' shapes

Adds: `packages/extensions/src/features/camera-steps-3d/steps.ts`,
`packages/extensions/tests/features/camera-steps-3d/steps.test.ts`.

Changes: `packages/extensions/src/features/sequences-check/schema.ts` (`frameworkStepParams`, the sentence),
`packages/extensions/src/features/sequences/sequencer.ts` (the feedback),
`packages/extensions/src/features/sequences/entry.ts` (`cameraStepParams3D` exported),
`packages/extensions/tests/features/sequences/sequences.test.ts` (the story spec's C26 now names `camera.move`
as the step the table has and `camera.pan` as one it has not),
`packages/extensions/tests/architecture.test.ts` (`camera-steps-3d` right before `sequences-check`),
`packages/tools/tests/features/check/sequences.test.ts` (a camera step passes, a bad value and `camera.pan` are
refused with their lines); `<root>/scripts/check-line-budgets.ts` (the part),
`<root>/tests/scripts/check-line-budgets.test.ts` (a planted file over `extensions/camera-steps-3d`),
`<root>/docs/superpowers/features.md` (camera steps in a sequence).

`<root>/tests/dimension-names.test.ts` reads each package's `src/index.ts`, and the extensions package has none,
so it does not change in this unit; `cameraStepParams3D` carries its `3D` by the rule all the same.
`packages/core/tests/architecture.test.ts` does not change in M5: core gains no feature and no line.

Verify: CUT-1 to CUT-5.

### M5-2: the cutscene camera

Adds: `packages/3d/src/features/cutscene-camera/**`, `packages/3d/tests/features/cutscene-camera/**`.

Changes: `packages/3d/src/features/camera-director/**` and its tests (`forced`), `packages/3d/src/scene.ts`,
`packages/3d/tests/architecture.test.ts` (the part after `camera-director`, and the Node-safe count);
`<root>/scripts/check-line-budgets.ts`, `<root>/tests/scripts/check-line-budgets.test.ts` (a planted file over
`3d/cutscene-camera`), `<root>/tests/dimension-names.test.ts` (one more planted case: `cutsceneShot` and
`settleCameras` from the package `3d` are refused, `cutsceneShot3D` and `settleCameras3D` pass).

Verify: CUT-6 to CUT-10.

### M5-3: the runners and the link check

Adds: `packages/3d/src/features/{cutscene-steps,cutscene-check}/**`,
`packages/3d/tests/features/{cutscene-steps,cutscene-check}/**`,
`packages/3d/tests/fixtures/cutscene/{scene.json,steps.json}` (a room with a rail, a second camera and a camera
mark, and one of each step), `packages/tools/tests/features/check/cutscenes.test.ts`.

Changes: `packages/3d/src/scene.ts`, `packages/3d/tests/architecture.test.ts`; M1-2's 3D check file under
`packages/tools/src/features/check/` (`cutsceneLinks3D`); `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`.

Verify: CUT-11 to CUT-18.

### M5-4: the 3D walker

Adds: `packages/worlds/src/features/walker-3d/walker.ts`, `packages/worlds/tests/features/walker-3d/walker.test.ts`.

Changes: `packages/worlds/src/index.ts`, `packages/worlds/tests/architecture.test.ts` (`walker-3d` right after
`paths-3d`); `<root>/scripts/check-line-budgets.ts`, `<root>/tests/scripts/check-line-budgets.test.ts`,
`<root>/docs/superpowers/features.md` (a sequence's `move` in a 3D world).

Verify: CUT-19 to CUT-23.

### M5-5: the gate fixture

Adds: `packages/worlds/tests/fixtures/gate/**` (M3-8's harbour with a keeper, a rail, a yard camera, the
`gate-opens` sequence above and the same sequence built in code, a `paths` and a `dialogue` file, words in `en`
and `es`, and its game), `packages/worlds/tests/features/cutscene/{same,skip,save,replay,hold}.test.ts`,
`packages/worlds/tests/journeys/cutscene.spec.ts`.

Changes: `<root>/scripts/preview.ts` and `<root>/tests/scripts/preview.test.ts` (`<folder>/cutscene`),
`<root>/playwright.config.ts` (the new journey joins the worlds project M3-6 set up, on the three profiles),
`<root>/docs/superpowers/features.md` (cutscenes).

`<root>/scripts/select-browser-tests.ts` does not change: M3-6 already sends worlds' tests after core, 3D,
`extensions`, physics and worlds, and this journey holds no wall-clock budget.

Verify: CUT-24 to CUT-35.

### M5-6: the skip hold, headless

Adds: `packages/extensions/src/features/ui-skip-hold/hold.ts`,
`packages/extensions/tests/features/ui-skip-hold/hold.test.ts`.

Changes: `packages/shell/src/features/kit/kit.ts` (`HoldRing`), `packages/shell/tests/features/kit/**` (the
export), `packages/shell/src/features/subtitles/Subtitles.svelte`,
`packages/shell/tests/journeys/cues.spec.ts` (a spoken line leaves on `sequences.skipped`, a caption stays),
`packages/extensions/tests/architecture.test.ts` (`ui-skip-hold` right before `ui-tip-prompt`);
`<root>/scripts/check-line-budgets.ts`, `<root>/tests/scripts/check-line-budgets.test.ts` (a planted file over
`extensions/ui-skip-hold`).

`packages/shell/tests/parts.ts` and the shell's `architecture.test.ts` do not change: no shell part is new.

Verify: CUT-36 to CUT-41.

### M5-7: the skip prompt (waits on mockup S)

Adds: `packages/extensions/src/features/ui-sequences/{SkipPrompt.svelte,entry.ts}`,
`packages/extensions/src/entries/ui/sequences.ts`, `packages/extensions/src/features/ui-crafting/entry.ts`,
`packages/shell/tests/fixtures/test-game/src/skip.ts`,
`packages/shell/tests/fixtures/test-game/public/content/kinds/{skip-scene,stay-scene,skip-paths,skip-talk}.json`
(one `skippable` sequence, one that is not, and the smallest `paths` and `dialogue` files `sequences` needs),
`packages/shell/tests/journeys/skip.spec.ts`.

Changes: `packages/extensions/src/entries/ui/trade.ts` (one line),
`packages/shell/messages/{en,es,pt,ja,zh,ko}.json` (the five words),
`packages/shell/tests/fixtures/test-game/src/main.ts` (the `skip` word in the address),
`packages/shell/tests/fixtures/test-game/public/automata.json` (the four files listed),
`packages/extensions/tests/ui-build.test.ts` (`ui/sequences` and `ui/trade` build),
`packages/extensions/README.md` (the entry); `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts` (a planted file over `extensions/ui-sequences`),
`<root>/playwright.config.ts` (`skip` joins the shell's journeys on the tablet and the computer; the small phone
takes every shell journey already), `<root>/docs/superpowers/features.md` (hold to skip).

`<root>/knip.json` and `<root>/tsconfig.json` do not change in M5: no package is new, and the entry
`ui/sequences` is matched by the patterns `src/entries/**/*.ts` and `@automataframework/extensions/*` that are
there. `packages/extensions/package.json` does not change: `./ui/*` already covers the entry.

Verify: CUT-42 to CUT-52.

### M5-8: the prompt in the gate fixture

Adds: `packages/worlds/tests/journeys/skip.spec.ts`.

Changes: `packages/worlds/tests/fixtures/gate/**` (`sequencesUi` handed in),
`<root>/playwright.config.ts` (the journey joins the worlds project), `packages/worlds/README.md` (a cutscene in a
world), `<root>/docs/superpowers/features.md` (the gate fixture's route).

Verify: CUT-53 to CUT-55.

The public example for `20`, a short scene to watch or skip, lands in the Examples repository after the 3D
package's first publish, as M4's examples do. It is not a unit of this repository.

## Acceptance criteria

Each is a test or a measured number, and each belongs to exactly one unit. "Node" is `bun test`. "Browser" is
Playwright on software WebGL2 and, for the criteria marked both, software WebGPU with `--enable-unsafe-webgpu`.
"Hash" is core's state hash. "Twice" means two runs from the same seed and inputs. "Three profiles" are the phone,
tablet and computer profiles. "The run" is the gate fixture's `gate-opens` sequence, which ends by itself on tick
`E`.

**M5-1, the camera steps' shapes**

- **CUT-1.** Node: `bun scripts/check-line-budgets.ts` prints a row for `extensions/camera-steps-3d` under 120,
  `extensions/sequences-check` with 200 as its budget and at most 199 lines, and `extensions/sequences` with 300
  as its budget.
- **CUT-2.** Node: the keys of `frameworkStepParams` are exactly the six names. `registerStep('camera.move', run)`
  does not throw, and `registerStep('camera.pan', run)` throws the reserved-name sentence.
- **CUT-3.** Node: each of the six shapes takes its example from this spec. Each refuses, in one sentence that
  names the field and the fix: a number that is not finite, `seconds` of 0, of -1 and of 601, a `fieldOfView` of 9
  and of 121, `degrees` of 0 and of 721, a shot with both forms, a shot with neither, and an unknown field.
  `automata check` prints each with its file and line, and still refuses `camera.pan`.
- **CUT-4.** Node: a skip that returns true emits exactly one feedback `{ type: 'hud', name: 'sequences.skipped' }`
  with the player. A skip that returns false emits none. The hash is the same whether the feedback is read or
  not.
- **CUT-5.** Node: the built files of `@automataframework/extensions/sequences` import no `svelte` and nothing
  whose name holds `3d`, `worlds` or `physics`, and `packages/extensions/package.json` has the `dependencies`,
  `peerDependencies` and `devDependencies` the base has.

**M5-2, the cutscene camera**

- **CUT-6.** Node: the budgets print a row for `3d/cutscene-camera` under 200 and `3d/camera-director` inside its
  200. The part is reached from `scene.ts`. M4's CAM-3 scan, with the folder added, finds no `Math` trigonometry
  in it, and a scan finds no module-level `let`, `var` or written collection.
- **CUT-7.** Node: with `cameras.forced` naming a camera, that camera is active whatever regions hold the target.
  With `forced` null, M4's CAM-117 to CAM-122 pass unchanged. A `forced` that names no camera throws one plain
  sentence.
- **CUT-8.** Node: `settleCameras3D` twice from the same inputs gives deep-equal cameras. From two different
  earlier `cameras` with the same `forced` it gives deep-equal cameras. Called with `tick` 100 and with `tick`
  9,000 it gives deep-equal cameras. After it, a shoulder camera's yaw is the yaw of the target's facing.
- **CUT-9.** Node: `cutsceneShot3D` with `shot` null returns the play shot's own values. Holding, it returns the
  layer's. Letting go over 48 ticks, the place and field of view are between the two at every tick, the direction
  has length 1 within `1e-9`, and after tick 48 `shot` and `letGo` are null.
- **CUT-10.** Node: `endCutscene3D` with a `holder` and `running` false leaves the cutscene camera deep-equal to
  `createCutsceneCamera3D()`, `forced` null, and the cameras deep-equal to `settleCameras3D`'s. With `running`
  true, or `holder` null, it changes nothing but `letGo.elapsed`. A second call changes nothing.
  `cutsceneRunning3D` with holder 0 is true for runs `[{ player: 0 }]`, and false for `[{ player: 1 }]`, for
  `[{}]` and for none. With holder `'all'` it is true for `[{}]` only. So with player 0's cutscene over and
  player 1's run still going, the cameras settle on that tick.

**M5-3, the runners and the link check**

- **CUT-11.** Node: the budgets print rows for `3d/cutscene-steps` under 250 and `3d/cutscene-check` under 100.
  The keys of `cutsceneSteps3D(read)` are exactly `cutsceneStepNames3D`, and no file of the two parts imports
  `@automataframework/extensions`.
- **CUT-12.** Node: `camera.cut` answers `'done'` on its first call and the layer's shot is its values exactly.
  With `object`, the shot's place is the object's place in the world and its aim is along the object's `-z`.
- **CUT-13.** Node: `camera.move` over 1.5 s answers `'running'` 89 times and `'done'` on the 90th. Every shot
  before the last is strictly between the two, the last is the target exactly, and the middle tick differs
  between `smooth` and `straight`. Started on tick 10 and on tick 10,000 it gives the same shots and the same
  `own`.
- **CUT-14.** Node: `camera.orbit` keeps the camera's distance from the upright line and its height within
  `1e-9` at every tick. 360 degrees ends at the start place within `1e-9`. -40 degrees ends mirrored from 40. The
  aim ends at `around3D` exactly.
- **CUT-15.** Node: `camera.rail` puts the camera at `railPoint3D(rail, along)` for an `along` that moves from
  `from` to `to`, and ends at `to` exactly. A rail the resolved scene does not have throws one plain sentence.
- **CUT-16.** Node: `camera.blend` sets `forced`, and after its last tick `shot` is null and `cutsceneShot3D` is
  the forced camera's shot. `camera.reset` sets `forced` to null and ends the same way on the play camera. With
  `seconds` 0 each answers `'done'` on its first call.
- **CUT-17.** Node: for each of the six steps and for every tick `k` of its run, `finish` called on tick `k` with
  that tick's `own` leaves a cutscene camera deep-equal to the one the step leaves when it runs to its end. With
  an empty `own`, for a step not yet started, the same holds.
- **CUT-18.** Node: `cutsceneLinks3D` has exactly `kind`, `locate` and `problems`. It reports a `rail`, a `camera`
  and an `object` no listed scene has, each with its file, its line and the nearest name, and two camera steps in
  one `together`. With no scene file listed it reports only the last. `automata check` prints them.

**M5-4, the 3D walker**

- **CUT-19.** Node: the budgets print a row for `worlds/walker-3d` under 150. `packages/worlds/package.json` has
  the `dependencies` and `peerDependencies` M3 set, and worlds' main entry still reaches no file that imports
  Rapier (M3's test).
- **CUT-20.** Node: a `move` over a 7.5 m edge at 1.875 m a second, numbers that are exact in binary, arrives on
  the 241st tick: one to plan, 240 to walk. On arrival `position3D` is the place's `positions3D` entry by
  `Object.is` on each number, `walk` deep-equals `createWalk()` and `from2D` is null. On a ramp the height at
  every tick is between the two ends'. While walking `facing3D` is the edge's direction, and after a route with a
  bend it is the direction from the start place to the reached one.
- **CUT-21.** Node: for a sequence of two moves of one actor and a `together` of two actors, skipped on every tick
  `k`, each `Walker3D` after `settleWalker3D` is deep-equal to the one the sequence leaves when it ends by itself.
- **CUT-22.** Node: step 14's `paths` tests and the story step's `sequences` tests pass unchanged, and the unit's
  diff touches no file under `packages/extensions/`.
- **CUT-23.** Node: with the gate's blocker closed the actor waits at its place, and walks on the tick after it
  opens. Both runs twice give the same hash.

**M5-5, the gate fixture**

- **CUT-24.** Node: the keys of `cutsceneSteps3D` equal the keys of `frameworkStepParams`. Every camera step of
  the fixture passes its shape and runs, and the sequence built in code equals the JSON file.
- **CUT-25.** Node: the test first asserts that the capsule is grounded with zero velocity on the tick the run
  starts. The run ends by itself on tick `E`. For every `k` from 0 to `E - 1`, the same play with `sequences.skip`
  sent on tick `k` leaves a state deep-equal to the watched one in everything but `tick` and `state.physics`:
  `sequences`, the facts, flags and items, the Talk log, each `Walker3D` with its place and facing, the cutscene
  camera, the play cameras, `game.holds` for every player, and every other key of `state.game`. The Rapier
  snapshot is not compared. The capsule's place read from the two worlds differs by at most `1e-6` m.
- **CUT-26.** Node: for every `k` from 0 to `E`, a save on tick `k`, loaded and played on, has the hash of the
  unbroken play on tick `E + 60`. The ticks in the middle of the glide, the walk and the hand-back are among
  them.
- **CUT-27.** Node: a recorded play with the skip on tick 37 replays to the same hash, twice. The recording
  holds one `sequences.skip`, on tick 37. From the first tick to the last, `state.tick` rises by exactly one a
  `step`.
- **CUT-28.** Node: with `skippable` taken out, `sequences.skip` changes nothing and the hash is the unskipped
  play's. A skip from a player the run does not hold changes nothing.
- **CUT-29.** Node: while the run holds the player, `game.holds` is true, a full push on the move stick reads as
  empty and the capsule's place does not change. `pauseHolderNames` in the unit's tree equals the list at the
  unit's base.
- **CUT-30.** Node: watched, the run emits one `line` feedback with the speaker `keeper`. Skipped on tick 0, it
  emits none, the Talk log holds the same line, and one `sequences.skipped` is emitted.
- **CUT-31.** Browser, both backends, three profiles: walking the capsule to the gate starts the run. Shots during
  the glide, the turn and the hand-back are shown in the pull request and differ. The subtitle reads "Keeper: The
  gate opens." in `en` and its `es` line in `es`. With subtitle size Big and background Solid its measured font
  size and background change, and with subtitles off there is none.
- **CUT-32.** Browser: during the run no pause holder is held and the sound port is told to play. Escape opens
  Pause, and the run's `at` and `own` are the same 120 frames later. Resume carries on, and the play ends with the
  hash of one that was never paused. Start on a pad does the same.
- **CUT-33.** Browser: a skip sent through the page's game port gives the stick back to the capsule on the next
  tick, the footprint read through the fixture's test hook equals the watched run's by CUT-25's rule, with
  `state.physics` left out and the capsule at rest when the run starts, and the play opened from the Replay
  screen ends on the same hash.
- **CUT-34.** Node: `node scripts/preview.ts build` lists `<folder>/cutscene`, and the feature map names
  cutscenes with that route.
- **CUT-35.** Node, measured and written in the report, not asserted: the median time of `settleCameras3D` over
  200 calls in the fixture with a fake world, with the machine named. The target is under 2 ms, one eighth of a
  tick. Over it, `settleTicks` is lowered in the same unit and the new number reported.

**M5-6, the skip hold, headless**

- **CUT-36.** Node: the budgets print a row for `extensions/ui-skip-hold` under 120, `shell/kit` at most 54 of 60,
  `shell/subtitles` at most 130 of 150, `shell/play-overlays` 80 of 80, and `shell/root`, `shell/pause-holders`
  and `shell/game-port` with the counts they had at the unit's base.
- **CUT-37.** Node: from `hidden`, the skip action held for 10 s never sends. Released and held again, it sends
  exactly once, on the frame 1 s after the second press. Released at 0.9 s, it does not send and `share` is 0.
  With no input the hint leaves after 3 s. `running` false puts every phase to `hidden` with `share` 0.
- **CUT-38.** Node: with `tap` on, a change of `down` either way is one press. The first asks. A second inside
  0.5 s is dropped. A second after 0.5 s sends once. Another action, or 8 s with no input, goes to `hidden` and
  sends nothing.
- **CUT-39.** Node: the part's source holds no `Date.now`, `performance.now`, `setTimeout`, `setInterval` or
  `requestAnimationFrame`, and the same list of inputs twice gives the same list of answers.
- **CUT-40.** Node: `skippableRun` gives the run for the player it holds and for a run that holds everyone, and
  undefined for another player's run, for a run that is not `skippable` and for a state with no `sequences`.
  With a run that is not `skippable` first in `runs` and a `skippable` one after it, both holding the player, it
  gives undefined, and `sequencer.skip` for that player returns false on the same state.
- **CUT-41.** Browser, three profiles: the kit exports `HoldRing`, and it draws as `Ring.svelte` does at `share`
  0, 0.5 and 1. A spoken line on the screen is gone on the frame after `sequences.skipped`, and a cue's caption
  beside it stays.

**M5-7, the skip prompt**

- **CUT-42.** Node: the budgets print a row for `extensions/ui-sequences` under 200, `extensions/ui-crafting` at
  most 124 of 200 and `extensions/rest` at most 248 of 250. `@automataframework/extensions/ui/sequences` exports
  `sequencesUi` with the name `sequences` and one overlay, `skip`, and `ui/trade` still exports `tradeUi`.
- **CUT-43.** Browser, three profiles: in the test game's `skip` scene one press of Use shows "Hold to skip" and
  does not skip: 120 frames later the run is on a later step and still there.
- **CUT-44.** Browser, three profiles: a second press held for 1 s fills the ring, whose drawn share rises, and
  the run is gone. The state, with `tick` set equal, has the hash of the same scene watched to its end, and the
  play's recording holds one `sequences.skip`.
- **CUT-45.** Browser: a hold let go at 0.5 s does not skip, and the ring is empty on the next frame.
- **CUT-46.** Browser: with "Tap instead of hold" on for Use, one press asks "Skip?" and does not skip. "Keep
  watching" closes it and the run goes on. A second press 1 s later skips.
- **CUT-47.** Browser: three separate walks, by keys only, by a pad only and by touch only, each show the hint,
  skip by a hold and answer the question. On touch the first tap shows a "Skip" button at least 48 px across.
- **CUT-48.** Browser: Escape during a hold opens Pause with no prompt on it. Back in play the ring is empty and
  the hint is hidden until a press. In the replay of a skipped play there is no prompt and the run is skipped on
  its tick.
- **CUT-49.** Browser, in the 212 px game box at 640 by 360, in `en` and `es`, with Normal and Bigger text 2 and
  dyslexia letters: every word of the hint and the question is whole, nothing is clipped, and the prompt overlaps
  neither the subtitles nor the pause button by a pixel. Its text contrast is at least 4.5 to 1 over a light and
  a dark picture. Each state is within 8 px of mockup S.
- **CUT-50.** Browser: the hint and the question are in a polite live region and are announced once each. The
  ring is `aria-hidden`. The two buttons have their words as names.
- **CUT-51.** Node: the five words are in all six message files, and the languages check passes.
- **CUT-52.** Browser: in a couch game a run for player 1 shows the prompt on player 1's seat only, and a run for
  everyone is skipped for all by one player's hold. The run that is not `skippable` never shows the prompt.

**M5-8, the prompt in the gate fixture**

- **CUT-53.** Browser, both backends, three profiles: in the gate fixture one tap does not skip, a full hold
  does, and the footprint read through the test hook equals the watched run's by CUT-25's rule, with
  `state.physics` left out and the capsule at rest when the run starts. Shots of the hint and the ring over the
  3D picture are shown in the pull request.
- **CUT-54.** Browser: with a line on the screen, the prompt and the subtitle do not overlap on any profile, and
  the line is gone on the frame after the skip. Pause in the middle of a hold comes back with an empty ring.
- **CUT-55.** Node: the feature map and `packages/worlds/README.md` name the cutscene route and how a game hands
  in `sequencesUi`.

**Every unit.** `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, the line budgets and the
reached browser tests pass. A walk on a real phone, and for the units with a 3D fixture on a machine with a real
GPU on each backend, is run and shown in the report, or written "not tested".

## Decisions taken under overnight auto-approval

For the owner to keep or overrule on waking. Each is reversible before its unit is built. "Owner" marks the seven
to confirm, and G16 holds the mockup.

| # | Decision | Why | To overrule |
|---|---|---|---|
| G1 | A skip is the recorded command `sequences.skip`, run inside one ordinary tick. #72's jump of `state.tick` and its frozen `update` are not ported | A recording, a rollback and an online match count ticks, and a frozen world is a second way to run the game. The story step built the other way and its tests hold it | Port #72's interlude into core's `step` and give up replays across a skip |
| G2 | A cutscene holds the controls through `Game.holds`, not a pause holder. `pauseHolderNames` gains no name | A holder stops the ticks a cutscene's waits count, stops the sound, and makes the shell run commands outside a tick. Rows `20-t` and `20-q` say "hold the pause"; the story spec's decision 2 read it this way and step 14a's criteria hold it | **Owner:** say a cutscene must stop the world too. A game can do that today with `sequences.running` in its rules |
| G3 | "The same state" is the cutscene's footprint, value for value, with `tick` different and the rest of the world younger | A cutscene does not stop the world, so nothing else can be promised. It holds when the player's capsule is grounded and at zero velocity as the run starts, and it leaves out the opaque Rapier snapshot, `state.physics`, whose timers count steps. In the fixture everything else is equal and is tested so | Stop the world during a `skippable` cutscene, which is G2's other answer |
| G4 | The end of every run settles the play cameras: built afresh and run 60 ticks at rest behind the player. It gives equal cameras under G3's precondition, a capsule at rest as the run starts | It is the one way the cameras are equal after a watched and a skipped run with no M5 part writing a camera's own state. The camera behind the player after a scene is also what players expect | **Owner:** ask to keep the angle the player had. The settle then starts from the old yaw, and a cutscene may not turn the player |
| G5 | Six camera steps: `cut`, `move`, `orbit`, `rail`, `blend`, `reset`. The set is closed, and `camera.pan` is not one | Each is one sum a maker can picture, and together they reach every camera M4 has. A seventh is a new shape and a new runner, with no format change | Add a step in a later unit |
| G6 | The shapes are in `extensions` and the runners in the 3D package, matched by shape and tested together in worlds | `automata check` reads the shapes with no 3D package installed, and neither package may import the other | Make the 3D package an optional peer of `extensions` |
| G7 | The 3D walker is an adapter for the built `move`: it walks the graph's flat places and lifts them along each edge. A walk's first tick only plans. An actor that arrives faces from its start place to its goal | `extensions/paths` is full and must not change, and a facing that depends on the route could not be given by a skip that takes no route. On a one-edge walk the two are the same | Face along the last edge, and accept a skipped actor that faces another way after a bent route |
| G8 | The skip button is `use`, and the press that shows the hint never starts the ring, however long it is held | `use` is the button the talk box reads, so a game needs no new action. A controller lying on a button holds it, and the row says a bumped button never skips | **Owner:** say a first press that is held on may fill the ring, or name another action |
| G9 | The ring fills in 1 s, the hint stays 3 s, the question 8 s, and a press inside the question's first 0.5 s is dropped | Long enough not to be an accident and short enough not to be a chore. They are four numbers in one settings object | **Owner:** give other numbers |
| G10 | With tap on, the first press asks "Skip?" and a second press, or the "Skip" button, skips. The scene plays on under the question | A latched button cannot be held, and a question that stopped the scene would need a pause holder and a command run outside a tick | **Owner:** ask for the scene to stop under the question. It then opens as a shell question from Pause's own flow |
| G11 | A run that holds everyone is skipped for all by any one held player | It is what `sequences.skip` does today, and a vote is new UI | **Owner:** ask for every player to hold, in couch and online play |
| G12 | The prompt is `sequencesUi`, an extension overlay from the new entry `./ui/sequences`, and `entries/ui/trade.ts` shrinks to one line to make room in `extensions/rest` | Every extension's UI is handed in this way, `PlayOverlays.svelte` is full, and `rest` must not be raised | Draw the prompt from the shell's `story-overlays`, beside the talk box |
| G13 | The HUD and the touch controls are not hidden during a cutscene | Hiding them is a change to parts that are full (`touch-aside` at 80 of 80) and to what step 14a's mockups showed. The mockup shows the prompt with them on | **Owner:** ask for a clean screen during a cutscene, as a follow-up with its own mockup |
| G14 | The prompt reads the runs at `state.game.sequences`, where the story spec says to keep them | One fixed place needs no new field in the page file | Add a `sequences` path to the page file, as `talks` has |
| G15 | The fixtures are preview routes, the 3D starter gains no cutscene, and the public example follows the 3D package's first publish | As M1, M3 and M4. A starter is the smallest game, and a cutscene is not part of it | Add a short scene to `template-3d` |
| G16 | One mockup, S: the hint, the ring part full, the "Skip?" question and the touch button, each on the three profiles, in `en` and `es`, at Normal and Bigger text 2, over a light and a dark picture | The owner's rule for new UI. The headless half is two units of its own, so nothing else waits | **Owner:** approve it when shown |
| G17 | A skip drops the line on the screen through one `hud` feedback, `sequences.skipped` | The line's time is counted on drawn ticks and would run on over play. A feedback from the command reaches a replay as well | Let the line run out |
| G18 | `frameworkStepParams` keeps its name and its place and is set to the six shapes | The story spec's C26 and `registerStep` read it. It is still never written after its module loads | Rename it, with the story spec |

## Boundaries

- Not in M5: a cutscene that stops the world (G2), a clean screen during a cutscene (G13), a skip of one shot or
  one line, a camera that rolls, camera shake, fades between shots beyond the built `fade` feedback, lip sync,
  facial animation, a cutscene editor, voice files timed to lines, a vote to skip (G11), Beautify.
- No new package, no new runtime dependency and no new `devDependencies`.
- No budget that exists today, or that M1, M2, M3 or M4 set, is raised.
- Core, `PlayOverlays.svelte`, `Shell.svelte`, `root-input`, `pause-holders`, `game-port`, `story-port`, the talk
  box and every file under `packages/extensions/src/features/paths` do not change by a line. Photo mode is as M4
  built it.
- The `sequence` kind's shape, its `format` and a saved run do not change.
- A subtitle is not saved: a game loaded in the middle of a line shows the next line, as the story step has it.
- No workflow, protection or `publish.yml` changes.
- Only the files each unit lists. `docs/queue.md`, the roadmap and the owner rules are updated outside feature
  branches, as the 2026-12-19 rule says.
- No private name, file or number from the owner's own builders or the old template is in this spec or in M5's
  code.

## Risks

- **Most of M1 to M4 is not built yet.** M0, M1-1, M3-1 and M4-14 are on `main`. The rest is taken from the four
  audited specs. Each M5 unit takes the names that land, and [What M5 builds on](#what-m5-builds-on) is the list to
  compare.
- **The line counts will move.** Every count here is from the base commit. Each unit counts again first, and
  splits and never raises.
- **`sequences-check` has four lines left.** M5-1 adds at most three. The table of changed parts names the move
  that keeps it inside 200 if the sentence does not fit.
- **M4's cameras may keep a tick.** CUT-8 finds it, and M5-2 then changes the counter inside M4's part. If that
  part has no room, the unit splits it first.
- **Settling costs 60 camera updates on one tick.** CUT-35 measures it. With Rapier answering each sweep it may
  cost more than with the fake world, so M5-5's report gives the number in the browser too.
- **`PathMap3D` is M3's name for a thing not yet built.** The walker needs only `positions2D` and `positions3D`
  in the same order. If M3-6 lands another shape, M5-4 takes it.
- **A door that another branch opens while an actor walks.** The walker's own state is equal after a skip
  whatever the blockers did. A game rule that reads where the actor was at some tick in between is outside the
  footprint, as G3 says.
- **Two places with the same flat numbers.** Two floors one over the other can give two places one flat place.
  The built `move` finds a place by its flat numbers and takes the first, and the walker does the same on both
  paths, so a watched and a skipped run still agree. A world with stacked floors gives its places flat numbers
  that differ, and M5-4's report says whether M3's compiler does.
- **The prompt is drawn by an extension, through the kit.** If the mockup asks for something the kit does not
  give, M5-7 adds the export to the kit inside its 60 lines, or splits the kit, and reports it.
- **Software WebGPU in CI may lose its device.** A both-backend criterion then reports "not measured" for WebGPU,
  never a pass, as M1 says.
