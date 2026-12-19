# Roadmap step 14: game pieces (rows 14, 14-t1, 14-t2 and 14-q)

**Status, 2026-12-19.** Drafted. The owner answered the six design questions and approved four combined examples
for this spec, plus a fifth for [pathfinding](2026-12-19-step-14-paths-design.md), on 2026-12-19 ("Combine some of
those examples, go with recommendations"). Nothing is built. New screens and screen parts wait for mockups and the
owner's approval. The core and shell units that draw nothing new start first.

Sources: `docs/superpowers/roadmap-details.md` rows 14, 14-t1, 14-t2, 14-q and 16-t1; `docs/queue.md` item 4;
`docs/owner-rules.md` lines of 2026-12-01 16:34 UTC and 2026-12-02 02:58 UTC (patterns of three kinds),
2026-12-09 14:23 UTC (over budget: split, never raise), 2026-12-09 05:04 UTC (six languages), 2026-12-16 02:45 UTC
(touch first), 2026-12-16 05:43 UTC (2D parked) and 2026-12-17 (design questions before a spec, real screenshots);
`AGENTS.md`; `REVIEW.md`. Code read at `main` 2c8a2930: `packages/core/src/features/{haptics,rollback,rules,game,
hints,maths,timers,state-machine,world,plays,saves,content}/`, `packages/shell/src/features/{formats,settings,flow,
play,round,room-session,sound,hud,shows,bus,theme,touch-controls,root}/`, `packages/shell/messages/`,
`packages/shell/tests/parts.ts`, both `architecture.test.ts` files and `scripts/check-line-budgets.ts`.

**Goal:** a game gets health, death and respawn, checkpoints, doors between levels, signposts, goal chains,
townsfolk with a memory and a daily plan, and the feel of a hit (shake, a red edge, rumble), each as a small core
piece a game calls and a shell piece a player sees. Every piece saves, loads and replays to the same state hash.

**Architecture, in one paragraph.** Everything a rule of the game can read lives in the state: health, deaths,
the respawn place, the level queue, goals and each townsperson's run state. Core adds four features over the
existing rule memory (`life`, `levels`, `goals`, `brains`) and one helper feature (`reach`). What a player only
sees or feels leaves the step as one typed list of feedback beside `buzz`, and the shell draws it. A player's
settings (Less motion, shake strength, hit flash, rumble strength) change only what the shell draws, never a tick,
so two players with different settings replay the same recording to the same hash.

**Tech stack:** no new dependency. Gamepad rumble uses the browser's `GamepadHapticActuator`.

## Product decisions

Settled by the owner on 2026-12-19, not reopened:

1. **Less motion against shake and hit flash.** `Less` halves both. `None` turns both off, and the Shake strength
   and Hit flash rows say why. A player who asks for less motion gets less of the two strongest moves on the screen,
   and a row that does nothing never looks broken.
2. **Gamepad rumble strength.** A strength slider sits under Buzz and shows only while a gamepad is in use. It
   scales the strength the game asks for. One switch still turns every vibration off.
3. **Temporary HUD bar.** It hides 2 s after its value changes and stays in view while red. It is amber at 50% or
   less and red at 25% or less. The screen stays clean, and a player in danger never loses sight of it.
4. **Lose screen Retry.** It loads the last checkpoint's Autosave. A checkpoint that Retry ignored would mean
   nothing.
5. **Scrolling credits.** Back is always there. Holding Use, or a finger, speeds the scroll. Nobody is held on a
   screen they cannot leave.
6. **Sensing before 3D.** A townsperson reads rule facts, its schedule and "the player is within N steps". Sight
   and hearing arrive with 3D in row 16-t1.

Four combined public examples replace the twelve single-feature ones for this step. This supersedes the
2026-12-17 preference for one example per thing, for step 14 only. Each example still has a readme, a harness
case, a Site preview and feature-map rows.

| Example | Shows | Parts |
|---|---|---|
| **Take a hit** | health with 1 s safety and healing after 3 s, the temporary HUD bar, screen shake, the red edge flash, gamepad rumble and the Accessibility settings for them | 24, 25, 45, 55, 56, 57 |
| **Checkpoints and doors** | two rooms joined by a Use door with a black fade, the level queue, an autosave on each new level, a checkpoint by Use, the 2.5 s death moment, respawn, the deaths count on Lose, Retry from the checkpoint's Autosave and scrolling credits on a win | 18, 20, 28, 46, 47, 48 |
| **Signs and fair play** | signposts shown once and every time with the touch arc stepping aside, the thing the player faces offered first with a hold against flicker, pick-ups pulled in, and "3, 2, 1" before play resumes | 49, 50, 14-q (a), (b) and (d) |
| **A day in town** | a goal chain with an optional goal and a branch, restored from a save, beside a townsperson with a memory, a daily schedule, scored wants and a behaviour tree | 52, 68 |

## Scope

Built in this step, after the owner parked 2D on 2026-12-16 and moved the physics-bound parts to row 16-t1.

| Part | Built here | Row |
|---|---|---|
| 18 | the Lose screen's deaths line and Retry from the checkpoint; credits that scroll and return by themselves | 14-t1 |
| 20 | the level fade and the level-change queue, urgent changes first | 14-t1 |
| 28 | autosave at checkpoints and on each new level | 14-t1 |
| 45 | health, 1 s safety after a hit, healing after 3 s; damage arrives from a rule or from code | 14-t1 |
| 46 | the 2.5 s death moment, respawn at the checkpoint, deaths counted | 14-t1 |
| 47 | a checkpoint reached by Use or by a rule, with its sound and autosave | 14-t1 |
| 48 | a door to another level by Use or by a rule, 1 s between uses | 14-t1 |
| 52 | goals that unlock goals, optional and branching goals, a final goal, all restored from a save | 14-t1 |
| 68 | a townsperson's memory, daily schedule, scored wants and behaviour tree, with decision 6's sensing | 14-t1 |
| 49 | the thing the player faces is offered first (14-q a). Step 10a already built the marker, the action buttons, Use, Next and the hold ring | 14-t2, 14-q |
| 50 | signposts, 3 s, once or every time, the touch controls stepping aside | 14-t2 |
| 24 | the Shake strength slider (0 to 200%) and the Hit flash switch, both lowered by Less motion | 14-t2 |
| 25 | the temporary HUD bar | 14-t2 |
| 55 | shake that grows with the hit, adds up and dies down smoothly | 14-t2 |
| 56 | gamepad rumble on hits and death, and from any rule, under Buzz, with a strength | 14-t2 |
| 57 | the red edge flash, stronger for bigger hits | 14-t2 |
| 14-q (b) | pick-ups pulled in from a short reach | 14-q |
| 14-q (d) | "3, 2, 1" before play resumes, off unless the flow file asks | 14-q |

### Out of scope: deferred to row 16-t1

None of these is built, stubbed or given an API in step 14. Each needs physics, an area or a 3D world.

- 34: footsteps by speed and ground.
- 42: falling off the world for 0.6 s, the return to the checkpoint and its 1 s grace.
- 44: areas with weaker gravity.
- 45: danger areas and instant-death areas.
- 47: walk-through checkpoints.
- 48: doors on touch.
- 51: named start places on the ground facing the camera.
- 52: win areas and a final area.
- 68: the brains' sight and hearing.
- 58: dust puffs on landing and appearing.
- 56: rumble on hard landings.
- 14-q (c): fair shapes.

Also outside this step: step 14a's screens (Select, Inventory, Journal, the goal HUD and markers, notices, maps,
hit direction) and step 14b's story rows. The goals built here have no screen until 14-goal and 14-journal.
Online matches keep today's Retry, since they have no saves.

## Patterns

| Pattern | Kind | Where |
|---|---|---|
| Event Queue | game | the feedback list: a step writes shake, flash, rumble, fade, sign and death lines and the shell takes them |
| Update Method | game | `updateLife`, `updateLevels`, `updateSigns` and `updateBrain`, each called once a tick with the state's tick |
| Pushdown State | game | a brain's wants on core's `stateMachine` stack: a winning want is pushed over the scheduled one and popped when it ends |
| Command | design | a `LevelChange` in the level queue; a rule action; a behaviour tree's leaf action |
| Type Object | game | a `brain` file describes a kind of townsperson; a goal's line in a `goals` file; a door's line in a `places` file |
| Behavior Tree | game | each want's tree of `sequence`, `selector`, `condition`, `wait` and `action` nodes |
| Composite | design | a tree's nodes: a branch and a leaf answer the same `running`, `done` or `failed` |
| Strategy | design | how Less motion scales each drawn effect; how a target is ranked (`pickTarget`'s order) |
| Observer | design | the shell's bus carries each frame's feedback to the parts that draw it |
| Blackboard | game | the one rule memory every brain reads and writes under `brain.<id>.` |
| Ports and adapters | architecture | core asks for feedback through a list it owns; the shell's `feel`, `rumble`, `level-fade` and `signpost` parts are the adapters, and Node has none |
| Data-driven content kinds | architecture | `places`, `goals` and `brain` files, each also buildable in code |
| ECS traits | architecture | `health`, `door`, `savePoint`, `sign` and `mind` are named Koota traits on things; what is not a thing stays in `state.game` |

## Core design

Every new function is deterministic and safe in Node. Names are fixed here.

### The feedback list

One typed list per context, in `packages/core/src/features/haptics/feedback.ts`, beside `buzz.ts` and built the
same way (`partOf` and `boundedQueue`, the newest 64 kept).

```ts
export type Feedback =
  | { type: 'shake'; strength: number }
  | { type: 'flash'; strength: number }
  | { type: 'rumble'; strength: number; milliseconds: number }
  | { type: 'fade'; at: number; out: number; hold: number; in: number }
  | { type: 'sign'; words: string; at: number; ticks: number }
  | { type: 'death'; at: number; ticks: number }

/** Writes one line. A strength is kept from 0 to 1, milliseconds from 1 to 1000; a strength of 0 writes nothing. */
export function feedback(one: Feedback): void
export const shake: (strength: number) => void
export const hitFlash: (strength: number) => void
export const rumble: (strength: number, milliseconds?: number) => void // 200 ms when not given
/** Hands over the lines `own` wrote since the last call, and forgets them. */
export function takeFeedback(own?: Context): Feedback[]
```

`at` is the tick the line was written at and the other numbers are ticks. The shell reads the game's newest tick
(`host.hints.tick()`), so a fade, a sign and a death moment follow game time. They hold still on pause, run slower
at a lower Game speed and can never stick on the screen. The list is not part of the state. The hash, a save and a
replay are the same with or without it, as with `buzz`, `popup` and `cue`.

It is threaded through four files and nowhere else:

| File | Change |
|---|---|
| `core/src/features/rollback/effects.ts` | `RollbackEffects` gains `feedback: Feedback[]`. `collectEffects` takes it with `fresh('feedback', takeFeedback())`, so a line that a correction replays is emitted once |
| `shell/src/features/room-session/session.ts` | `emit` writes each fresh line back with `feedback(one)` |
| `shell/src/features/round/round.ts` | `drain` takes the list. With `keep` it writes every line back except `rumble`, so a replay shows the shake, flash, fade, sign and death moment and never shakes a gamepad. A seek drops them all |
| `shell/src/features/sound/sound.ts` | `frame` takes the list and hands it to a new `feedback(items)` callback. `start` puts it on the bus as `feedback`. Nothing is handed on while the page is hidden |

`ShellEvents` gains `feedback: Feedback[]`. The parts that draw listen for their own `type`.

### Life

`packages/core/src/features/life/`. Plain data and functions over it, kept wherever the game keeps anything, as a
timer is.

```ts
export type Health = { now: number; most: number; safeUntil: number; healAt: number }
/** The same fields as a named trait, for a thing that can be hurt. */
export const health = trait('health', { now: 0, most: 0, safeUntil: 0, healAt: 0 })

export type Respawn = { level: string; position2D: Vector2D }
export type Life = { health: Health; deaths: number; deadUntil: number; respawn: Respawn }
export type LifeSettings = {
  safeTicks: number // 60: 1 s safety after a hit
  healAfterTicks: number // 180: healing starts 3 s after the last hit
  healEveryTicks: number // 60
  healBy: number // 1
  deathTicks: number // 150: the 2.5 s death moment
}
export const lifeSettings: LifeSettings

export function createLife(most: number, respawn: Respawn): Life
/** 'safe' inside the safety time or while dead, and nothing changes. */
export function hurt(state: Ticking, life: Life, amount: number, settings?: LifeSettings): 'safe' | 'hurt' | 'died'
export function heal(life: Life, amount: number): void
export function kill(state: Ticking, life: Life, settings?: LifeSettings): void
/** Once a tick. 'respawn' on the one tick the death moment ends; health is full again and safe for `safeTicks`. */
export function updateLife(state: Ticking, life: Life, settings?: LifeSettings): 'respawn' | null
export const isDead: (life: Life) => boolean
```

`Ticking` is `{ readonly tick: number }`, as in `timers.ts`. A hurt writes `shake`, `flash` and `rumble` with a
strength of `amount / most`. A death adds 1 to `deaths`, sets `deadUntil` and writes
`{ type: 'death', at, ticks: deathTicks }`, a full `shake` and a 400 ms `rumble`. On `'respawn'` the game asks for
an urgent level change to `life.respawn`. The player's `Life` lives in `state.game`, so a HUD path such as
`game.life.health.now` reads it.

### Levels, doors and checkpoints

`packages/core/src/features/levels/`.

```ts
export type LevelChange = {
  to: string // a `places` file's id
  arrive?: string // a door's id in that file
  position2D?: Vector2D // or an exact place, as a respawn gives
  reason: 'door' | 'respawn' | 'rule' | 'game'
  urgent?: true
}
export type Levels = {
  now: string
  queue: LevelChange[]
  change: (LevelChange & { swapAt: number; doneAt: number }) | null
  doorReadyAt: number
}
export type LevelSettings = { outTicks: number; holdTicks: number; inTicks: number; doorWaitTicks: number }
export const levelSettings: LevelSettings // 18, 6, 18 and 60

export function createLevels(first: string): Levels
/** Queues a change: urgent ones before the rest, each kind in the order asked. One equal to the last asked is dropped. */
export function requestLevel(levels: Levels, change: LevelChange): void
/**
 * Once a tick. Starts the next queued change when none runs, and writes its `fade` line. Gives the change back on
 * the one tick the game swaps its things (`swapAt`, in the middle of the hold), and marks `checkpoint()` on `doneAt`.
 */
export function updateLevels(state: Ticking, levels: Levels, settings?: LevelSettings): LevelChange | null
/** True from the tick a change starts until it is done: the game takes no move and no Use. */
export const levelBusy: (levels: Levels) => boolean

export const door = trait('door', { id: '', to: '', arrive: '' })
export const savePoint = trait('savePoint', { id: '' })
/** False while a change runs or inside the 1 s between uses, which is counted from `doneAt`. */
export function useDoor(state: Ticking, levels: Levels, one: { to: string; arrive: string }): boolean
/** Sets the respawn place to here and marks `checkpoint()`. False while dead or while a change runs. */
export function reachCheckpoint(life: Life, levels: Levels, position2D: Vector2D): boolean
/** Makes a `places` file's doors, checkpoints and signs as things with `position2D` and their trait. */
export function addPlaces(world: World, file: PlacesFile): void
```

A change in progress always finishes. An urgent change jumps the queue, so a death asked for during a door's fade
runs next. The game time of a fade is the same for every player (42 ticks). Less motion changes only what is
drawn.

### Checkpoint, level change, Autosave and Retry

1. **Checkpoint.** Use on a `savePoint`, or the `levels.checkpoint` rule action, calls `reachCheckpoint`. It
   writes `life.respawn` and calls core's `checkpoint()`. The shell writes the Autosave at the end of that step, as
   it does today. The game plays its own sound.
2. **Level change.** `updateLevels` marks `checkpoint()` on `doneAt`, when the fade is over and the player moves
   again. A loaded Autosave therefore never begins inside a fade. No Autosave is written while dead, since
   `reachCheckpoint` refuses then and the shell never autosaves after an outcome.
3. **Death in play.** `hurt` or `kill` begins the death moment. 150 ticks later `updateLife` answers `'respawn'`
   and the game asks for an urgent change to `life.respawn`. The place comes from the state. No save is read, so a
   replay of the round needs no save and gives the same hash.
4. **Lose.** The game calls `lose(state)` when it decides the run is over. The Lose screen reads
   `game.life.deaths` from the lost state.
5. **Retry.** The play session keeps a retry point for the playthrough: `auto` once this playthrough has written
   it, else the slot it was loaded from, else none. Retry reads that slot, calls the game's new optional hook
   with the loaded and the lost state, begins a new round and writes the Autosave again. With no retry point, or
   one that cannot be read, Retry starts over as it does today.

```ts
export type Game<GameState> = {
  // ...as today
  /** What a lost run hands to the retry from its checkpoint. Called with the loaded state and the lost one. */
  retry?(checkpoint: State<GameState>, lost: State<GameState>): void
}
/** For a game's `retry`: the lost run's deaths, so the count never goes back. */
export function keepDeaths(checkpoint: Life, lost: Life): void
```

The hook mirrors `carry`, which hands a won episode's choices to the next. Without it, a player who dies after a
checkpoint and retries would see the same deaths count twice. A round always begins from a whole state after the
hook has run, so no replay ever reads a save.

### Signposts

In `levels`. A sign is a thing with `position2D` and
`trait('sign', { id: '', words: '', repeat: 'once', reach: 48 })`.

```ts
export type Signs = { seen: Record<string, true>; inside: string | null }
export const createSigns: () => Signs
/** Once a tick. A sign the player has just come within reach of shows for 180 ticks: once, or every time. */
export function updateSigns(state: Ticking, signs: Signs, from: Vector2D, things: readonly SignThing[]): void
```

Showing a sign writes `{ type: 'sign', words, at, ticks: 180 }`. Reach is compared as a squared distance. The
`signs.show` rule action shows any words the same way.

### Goals

`packages/core/src/features/goals/`. Goals add no second store. A goal's status is two flags in the game's
`RuleMemory`, `goal.<id>.done` and `goal.<id>.closed`, so a save restores them and any rule can test them with a
`flag` condition.

```ts
export type GoalStatus = 'locked' | 'open' | 'done' | 'closed'
export function goalStatus(file: GoalsFile, memory: RuleMemory, id: string): GoalStatus
/** The open goals in file order: what to do now. */
export function openGoals(file: GoalsFile, memory: RuleMemory): Goal[]
/** Only an open goal completes. Sets its flag and closes each goal it names in `closes`. */
export function completeGoal(file: GoalsFile, memory: RuleMemory, id: string): boolean
/** True once a goal marked `final` is done: the game calls `win(state)`. */
export function finalDone(file: GoalsFile, memory: RuleMemory): boolean
```

A goal is open when every id in `needs` is done, at least one id in `needsAny` is done (when it lists any) and it
is not closed. `optional` goals never block a `final` one. A branch is two goals that close each other. After
`completeGoal` the game fires its `goal` trigger with `params: { id }`, so goals unlock goals through ordinary
rules.

### Brains

`packages/core/src/features/brains/`. A townsperson is a thing with `position2D` and
`trait('mind', { brain: '' })`. Its run state is plain data in `state.game`.

```ts
export type BrainState = { stack: string[]; path: number[]; waitUntil: number }
export type Brains = Record<string, BrainState>
export type BrainStatus = 'running' | 'done' | 'failed'
export type BrainAction<Subject> = (subject: Subject, params: Record<string, unknown>) => BrainStatus

export function createBrainRunner<Subject>(rules: RuleManager<Subject>): {
  registerAction(name: string, run: BrainAction<Subject>): void
  /** Once a tick for each townsperson, in the order the things were made. */
  update(state: Ticking, own: BrainState, file: BrainFile, memory: RuleMemory, subject: Subject, near: boolean): void
}
/** Decision 6: true when `to` is within `steps` steps of `from`, a step being `stepSize` of the game's pixels. */
export function withinSteps(from: Vector2D, to: Vector2D, steps: number, stepSize: number): boolean
export function hourOf(state: Ticking, dayTicks: number): number // 0 to 23
```

Each tick `update` does four things in a fixed order.

1. **Sense.** It writes `brain.<id>.near` (from `near`) and `brain.<id>.hour` into the rule memory. Everything
   else a brain knows is a fact a rule or the game wrote under `brain.<id>.`, such as `brain.baker.robbed`. That is
   its memory of what the player did, and a save keeps it.
2. **Score.** Each want's score is its `score`, plus `scheduleScore` (50) when the schedule names it for this
   hour, plus each `adds` entry whose conditions pass. Conditions are rule conditions read through a new
   `test(memory, conditions, options)` on the rule manager. Scores are whole numbers.
3. **Pick.** The highest score wins. A tie goes to the want listed first. `stack` is a stack of want names on
   core's `stateMachine`, with the scheduled want at the bottom and the running want on top. Another want is pushed
   only when it beats the top by more than `margin` (10), so a brain does not flip between two wants. It is popped
   when its tree is done or failed, or when it no longer leads, and the want under it starts again.
4. **Act.** The top want's behaviour tree runs one tick. `sequence` runs its children in order and resumes at the
   one still running. `selector` takes the first child that does not fail. `condition` passes or fails. `wait`
   runs for its ticks. `action` calls the registered function. `path` holds the running child at each depth. A push
   or a pop clears it.

There is no planner. Sight and hearing arrive in row 16-t1 as two more sensed facts, with nothing here changed.

### Reach: the thing you meant and pick-ups that come to you

A new helper feature, `packages/core/src/features/reach/`, in the `helpers` part.

```ts
export type Reachable = { id: number; position2D: Vector2D }
export type Target = { id: number | null; until: number }
/**
 * 14-q (a). Of the things within `reach`, the one faced comes first, then the nearest, then the lowest id. The
 * pick holds for `holdTicks` (12) while it stays in reach, so the offer does not flicker between two things.
 */
export function pickTarget(
  state: Ticking,
  target: Target,
  from: Vector2D,
  facing: Vector2D,
  things: readonly Reachable[],
  options?: { reach?: number; holdTicks?: number },
): Target
/** 14-q (b). Moves a pick-up toward the player from inside `pullReach`; 'taken' once inside `takeReach`. */
export function pullPickup2D(
  pickup: Vector2D,
  player: Vector2D,
  options: { pullReach: number; takeReach: number; speed: number },
): 'idle' | 'pulled' | 'taken'
export const distanceSquared2D: (one: Vector2D, two: Vector2D) => number // in `maths/vector-2d.ts`
```

A thing is faced when it lies within 45 degrees of `facing`. That is tested without an angle: the dot product is
above 0 and its square, doubled, is at least the product of the two squared lengths. The game names the picked
thing first in its `hint` calls, so step 10a's marker and buttons light it. A press of Next sets the target itself
and holds it for 60 ticks.

### Rule actions

One action joins the rule schema. The rest are registered.

| Action | How it is known | Fields |
|---|---|---|
| `rumble` | a new `type` in `ruleSchema`, checked by Zod like `setFlag` | `strength` 0 to 1, `milliseconds` 1 to 1000 (optional), `order` |
| `life.hurt`, `life.heal`, `life.kill` | `custom`, registered by `registerLifeActions(manager, read)` | `amount`, a whole number of 1 or more (none for `life.kill`) |
| `levels.change`, `levels.checkpoint` | `custom`, registered by `registerLevelActions(manager, read)` | `to` and `arrive` (none for `levels.checkpoint`) |
| `goals.complete` | `custom`, registered by `registerGoalActions(manager, file)` | `id` |
| `signs.show` | `custom`, registered by `registerLevelActions` | `words`, `ticks` (optional) |

`rumble` is in the schema because the owner asked that any rule can rumble, and core's haptics sit below the rules
in the layer list. The others stay `custom`: the rule manager is below `life`, `levels` and `goals` and must not
import them, and the registry is how the rules were built to grow.

`registerAction(name, run, params?)` gains an optional third argument, a Zod shape for the action's `params`.
`addRules` checks every matching action against it, so a wrong file fails when it is added and not on the tick it
fires. Core exports the shapes of its own actions as `frameworkActionParams`, by name.

`automata check` behaves as follows.

- `rumble`: checked by the schema. A strength of 2 or a misspelt field is a problem with its file, line and fix.
- A `custom` action whose name is in `frameworkActionParams`: its `params` are checked against the shape. Then
  `levels.change` must name a listed `places` file and a door in it, `goals.complete` a goal in a listed `goals`
  file, and `signs.show` a message the game has.
- A `custom` name that starts with `life.`, `levels.`, `goals.` or `signs.` and is not in the table: a problem
  that names the nearest real action.
- Any other `custom` name is the game's own and is left alone, as today. Firing one that was never registered
  still throws `Register the action "…" first.`

### Content kinds

Three kinds join `coreKinds`. Each is a `strictObject` with `format: 1`, `id` and `kind`, listed under `content`
in `automata.json` and replaceable live like any content file. A game may build the same data in code.

```json
{
  "format": 1,
  "id": "room-one",
  "kind": "places",
  "doors": [{ "id": "east-door", "position2D": { "x": 600, "y": 180 }, "to": "room-two", "arrive": "west-door" }],
  "checkpoints": [{ "id": "lamp", "position2D": { "x": 320, "y": 180 } }],
  "signs": [{ "id": "welcome", "position2D": { "x": 120, "y": 180 }, "words": "signWelcome", "repeat": "once" }]
}
```

```json
{
  "format": 1,
  "id": "town-goals",
  "kind": "goals",
  "goals": [
    { "id": "buy-bread", "words": "goalBuyBread" },
    { "id": "feed-the-cat", "words": "goalFeedTheCat", "optional": true },
    { "id": "help-the-baker", "words": "goalHelpTheBaker", "needs": ["buy-bread"], "closes": ["help-the-miller"] },
    { "id": "help-the-miller", "words": "goalHelpTheMiller", "needs": ["buy-bread"], "closes": ["help-the-baker"] },
    { "id": "festival", "words": "goalFestival", "needsAny": ["help-the-baker", "help-the-miller"], "final": true }
  ]
}
```

```json
{
  "format": 1,
  "id": "baker",
  "kind": "brain",
  "near": { "steps": 3, "stepSize": 32 },
  "dayTicks": 3600,
  "schedule": [
    { "from": 0, "want": "sleep" },
    { "from": 6, "want": "work" },
    { "from": 18, "want": "chat" }
  ],
  "wants": [
    {
      "id": "scold",
      "score": 0,
      "adds": [
        {
          "when": [
            { "type": "flag", "name": "brain.baker.robbed", "value": true },
            { "type": "flag", "name": "brain.baker.near", "value": true }
          ],
          "add": 100
        }
      ],
      "tree": {
        "type": "sequence",
        "children": [
          { "type": "action", "name": "face-player" },
          { "type": "action", "name": "say", "params": { "words": "bakerScolds" } },
          { "type": "wait", "ticks": 120 }
        ]
      }
    },
    { "id": "work", "score": 10, "tree": { "type": "action", "name": "go-to", "params": { "place": "oven" } } },
    { "id": "chat", "score": 10, "tree": { "type": "action", "name": "go-to", "params": { "place": "square" } } },
    { "id": "sleep", "score": 10, "tree": { "type": "action", "name": "go-to", "params": { "place": "home" } } }
  ]
}
```

Checks made when a file is read, each with a file, a line and a fix: ids unique in a file; a door's `to` and
`arrive` exist; `needs`, `needsAny` and `closes` name goals in the file; no goal needs itself through a chain; at
most one `final` goal; schedule hours from 0 to 23 with no hour twice; every scheduled want exists; a tree is at
most 8 deep.

The names `places`, `goals` and `brain` become the framework's, so a game may no longer give its own kind one of
them. No file in this repository does, the starter included. The Examples are searched before the unit merges.

### Deterministic replay rules

1. New code uses `+`, `-`, `*`, `/`, `Math.sqrt`, `Math.floor`, `Math.round`, `Math.abs`, `Math.min` and
   `Math.max` only. No `Math.hypot`, no trigonometry and no `Math.pow`. A reach is compared as a squared distance.
2. Every tie is broken by whole numbers: a thing's id, a goal's or a want's place in its file, the order asked.
   Scores, costs, ticks and health are whole numbers.
3. Time is the state's tick. No clock, no `Math.random`, no setting and no device is read in a step.
4. The respawn place is in the state. A step never reads a save, a content file's text or the feedback list.
5. Anything a rule reads is in the state. Shake, the flash, rumble, the fade's look, the bar's fading and the
   resume count are the shell's and change no tick.
6. Things are visited in the order they were made, the order core already fixes for rollback.

Each feature has a test that records a play with `recordPlay`, replays it with `replayPlay` and expects `same`.
A second test saves in the middle, loads and expects the same end hash.

## Shell design

Behaviour is fixed here. How each piece looks is fixed by the mockups below.

### File formats

In `formats.ts`. Every addition is optional, so every game's files stay valid.

- `hud` bar item: `of` (a number or a path, as a count has) and `temporary: true`.
- `flow` state: `resumeCount: true` on the state that plays.
- `screen` text row: `shows`, a record from a gap to a path into the state, so `"words": "deaths"` with
  `"shows": { "count": "game.life.deaths" }` reads "Deaths: 3" in the player's language.
- `screen` list row: `scrolls: true`, only with `"from": "credits"`.
- `screen` switch row: `padLabel`, the word once a gamepad is in use, as a section has.
- `settingNames` gains `shakeStrength`, `hitFlash` and `rumbleStrength`. `sliderRanges` gains `shakeStrength`
  (0 to 200 in tens, a per cent) and `rumbleStrength` (0 to 100 in tens, a per cent).
- `theme` colours gain `good`, `warn` and `bad`, also under each palette.

### Settings

`Settings` gains `shakeStrength: number` (100), `hitFlash: boolean` (true) and `rumbleStrength: number` (100). A
stored value that does not fit is dropped, as any setting is.

| What is drawn | Normal | Less | None |
|---|---|---|---|
| Shake | strength × Shake strength | half of that | none |
| Red edge flash, death moment | strength, if Hit flash is on | half the opacity | none |
| Level fade | 0.3 s out, 0.1 s black, 0.3 s in | the last 40% of the fade out and the first 40% of the fade in | no black: the level cuts |
| Resume count | 3, 2, 1 at 1 s each | 3, 2, 1 at 0.4 s each, no growing | none: play resumes at once |
| Scrolling credits | scroll | the still list, as today | the still list, as today |
| Temporary bar | fades in and out | appears and goes | appears and goes |

A row that a second setting has changed says so in one line under it, and a row that does nothing is dimmed but
still takes the focus so the line is read aloud. A small table in `shows` holds the rule: Shake strength and Hit
flash read "Halved while Less motion is Less" or "Off while Less motion is None", and Rumble strength reads "Off
while Controller rumble is off".

The Buzz switch (`can-buzz`) now also shows while a gamepad with a rumble motor is in use, with its `padLabel`.
The Rumble strength slider (`has-pad`) sits directly under it.

### The parts that draw

- **`feel`**: shake and the red edge. Each `shake` line adds to a trauma from 0 to 1. The picture moves by at most
  8 game pixels × trauma², and the trauma falls to 0 in 0.5 s. Only the game's picture moves, never the HUD, the
  touch controls or a menu. Each `flash` line draws the red edge at its strength and fades it in 0.3 s. A flash
  within a third of a second of the last one only strengthens it, so the edge never flashes more than three times
  a second. A `death` line draws the approved death moment for its ticks.
- **`rumble`**: a gamepad's motors for each `rumble` line, at strength × Rumble strength, while Buzz is on. It
  also takes the phone's `buzz` out of `sound`.
- **`level-fade`**: black over the game's picture from a `fade` line and the game's tick.
- **`signpost`**: the sign's words while its ticks last, read aloud once. It gives its box to `touch-aside`.
- **`touch-aside`**: how far each on-screen control moves so that none overlaps the sign's box, and back.
- **`hud-bar`**: the bar item. A temporary bar appears when its value changes, stays 2 s, and stays while red. It
  is green above 50%, amber at 50% or less and red at 25% or less, in each palette's own three colours, and is
  read aloud as "Health: 25%" when it appears or turns red.
- **`credits`**: the credits list. With `scrolls` it scrolls from the bottom at 40 px a second times the text
  size, four times as fast while Use, Enter, a gamepad's main button or a finger is held, and sends `done` when
  the last line has left. Back is always drawn, whatever the screen file says.
- **`resume-count`**: after `resume` on a state with `resumeCount`, the count shows over the still game and play
  steps when it ends. Pause during the count goes back to the pause screen. It is read aloud. It never shows in a
  replay or an online match.

### Words

Thirteen new shell message keys, in `en`, `es`, `ja`, `ko`, `pt` and `zh`. The English is fixed here. The other
five are written with the unit that uses them and checked by the existing fit tests.

| Key | English | Used by |
|---|---|---|
| `deaths` | Deaths: {count} | Lose screen |
| `shakeStrength` | Screen shake | Accessibility, Playing |
| `hitFlash` | Hit flash | Accessibility, Playing |
| `rumble` | Controller rumble | the Buzz switch's `padLabel` |
| `rumbleStrength` | Rumble strength | Accessibility, Playing |
| `halvedByLessMotion` | Halved while Less motion is Less | a row's note |
| `offByLessMotion` | Off while Less motion is None | a row's note |
| `offByRumble` | Off while Controller rumble is off | a row's note |
| `resumeIn` | Resuming in {count} | the resume count, read aloud |
| `creditsFaster` | Hold to speed up | credits, with the live button |
| `sign` | Sign | the signpost's name, read aloud |
| `checkpointReached` | Checkpoint reached | a cue a game may use |
| `barAt` | {name}: {percent}% | the temporary bar, read aloud |

An example's own words (a sign's text, a goal's name, the baker's lines) live in that example's `messages/`.

## Line budgets

Counted at `main` 2c8a2930 with `bun scripts/check-line-budgets.ts`. A part that would pass its budget is split,
never raised. Each unit counts again before it starts.

A new core feature is added to the layer list in `packages/core/tests/architecture.test.ts` and to `coreParts` in
`scripts/check-line-budgets.ts`, in the same pull request. A new shell feature is added to the layer list in
`packages/shell/tests/architecture.test.ts` and to one part in `packages/shell/tests/parts.ts`, in the same pull
request. The architecture tests fail until both agree.

### Core

Layer order after this step: `…, 'cues', 'reach', 'rules', 'life', 'levels', 'goals', 'paths', 'brains',
'rollback'`.

| Part | Now | Step 14 | Plan |
|---|---|---|---|
| `rest` | 1906 of 2100 | `haptics/feedback.ts` (about 45), `Game.retry` (4), exports and `coreKinds` (about 30) | stays, about 1985. No new feature goes in `rest` |
| `rules` | 300 of 450 | the `rumble` action, `registerAction`'s `params`, `test`, `frameworkActionParams` (about 45) | stays, about 345 |
| `helpers` | 309 of 450 | new feature `reach` (about 70), `distanceSquared2D` (3) | stays, about 382. `features` gains `'reach'` |
| `rollback` | 319 of 450 | `effects.ts` (3) | stays |
| `life` (new) | none | health, death, respawn, `keepDeaths`, its actions | budget 250, about 170 |
| `levels` (new) | none | the queue, doors, checkpoints, signs, the `places` kind, its actions | budget 350, about 260 |
| `goals` (new) | none | status, completion, the `goals` kind, its action | budget 200, about 120 |
| `brains` (new) | none | sensing, scoring, the tree, the `brain` kind | budget 400, about 300 |

### Shell

| Part | Now | Step 14 adds | Plan |
|---|---|---|---|
| `base` | 599 of 600 | the format changes above, one bus event | split: `formats` becomes a part of its own (budget 450, 339 now, about 410 after). `base` keeps `words` and `bus` (budget 300, 260 now) |
| `look` | 546 of 550 | `good`, `warn` and `bad` for each palette and contrast level | new part `signal-colours` (80) right above `theme`. `look` is not touched |
| `sound` | 192 of 200 | takes the feedback list (3) | new part `rumble` (100) takes the phone's buzz out of `sound` and adds the gamepad. `sound` ends lower than it is |
| `hud` | 173 of 200 | the bar's new rules | new part `hud-bar` (120) takes the bar out of `Hud.svelte`. `hud` ends lower |
| `touch` | 457 of 460 | stepping aside | new part `touch-aside` (80), a pure function. `TouchControls.svelte` reads one store. If that still passes 460, `floating.ts` becomes a part of its own first |
| `screens` | 588 of 600 | the text row's `shows`, a row's note | new part `credits` (150) takes the credits list out of `List.svelte`, still and scrolling. If the note still passes 600, it is a part `row-notes` (60) |
| `root` | 349 of 350 | four overlays to mount | new part `play-overlays` (80): one component that mounts `feel`, `level-fade`, `signpost` and `resume-count`, and takes the frame counter's and the captions' mounts out of `Shell.svelte`, so `root` ends lower |
| `play` | 347 of 350 | the retry point and the hook | new part `retry-point` (80): which slot Retry reads and the hook's call. `retry()` becomes one call |
| `flow` | 269 of 300 | `resumeCount` in a place and in `flowProblems` (about 10) | stays. The count itself is the new part `resume-count` (100) |
| `replay` | 249 of 250 | nothing | not touched: `ReplayPort.drain` keeps its signature |
| `facade` | 247 of 250 | nothing | not touched: the new parts hear the bus and read `host.hints.tick()` and `host.settings`, which exist. If a member is ever needed, `downloads.ts` is split out first |
| `settings` | 309 of 400 | three settings (about 12) | stays |
| `shows` | 57 of 100 | the notes table and Buzz with a gamepad (about 30) | stays |
| `round` | 125 of 150 | `drain` (4) | stays |
| `room-session` | 156 of 200 | `emit` (2) | stays |
| `navigate` | 437 of 450 | the count's gate and credits' `done` | stays only if the gate is one call into `resume-count`. Counted first |
| `start` | 655 of 700 | the bus wiring, `rumble`, Buzz with a gamepad (about 12) | stays |
| `tools` | 2040 of 3000 | the checks above (about 150) | stays |

New shell parts and where each sits in the layer list:

| Part | Feature folder | Sits | Budget |
|---|---|---|---|
| `formats` | `formats` | lowest, as now | 450 |
| `signal-colours` | `signal-colours` | after `theme` | 80 |
| `rumble` | `rumble` | after `device` | 100 |
| `feel` | `feel` | after `access` | 150 |
| `level-fade` | `level-fade` | after `feel` | 80 |
| `signpost` | `signpost` | after `level-fade` | 150 |
| `touch-aside` | `touch-aside` | after `signpost` | 80 |
| `hud-bar` | `hud-bar` | before `hud` | 120 |
| `credits` | `credits` | before `screens` | 150 |
| `resume-count` | `resume-count` | before `screens` | 100 |
| `play-overlays` | `play-overlays` | before `root` | 80 |
| `retry-point` | `retry-point` | before `play` | 80 |

## Mockups before any new UI

The design lane (Opus, per `AGENTS.md`) draws each surface at real device sizes and the owner approves it before
its unit starts: 360 by 640, 640 by 360 with the game's box at 640 by 212, the short frames 640 by 212 and 640 by
183, 810 by 1080, 1080 by 810 and 1280 by 720. Each is drawn in English and in the longest of the six languages,
at the biggest text size, and with touch, keys and a gamepad where the surface differs.

1. The Lose screen with its deaths line.
2. Scrolling credits: mid-scroll, the hold-to-speed hint, Back, and the still list under Less motion.
3. The level fade at Normal, Less and None.
4. The 2.5 s death moment, also at Less and None.
5. A signpost with the touch arc stepped aside.
6. The temporary HUD bar: green, amber and red in each of the four palettes, and with More contrast.
7. The red edge flash, weak and strong, and with More contrast.
8. The "3, 2, 1" resume count.
9. Accessibility, Playing: Shake strength, Hit flash, the Buzz switch and Rumble strength, with each note.
10. The five example pages, each with the top bar, Click or Tap to try and the controls strip: Take a hit,
    Checkpoints and doors, Signs and fair play, A day in town and Find the way.

The mockup also settles two points this spec leaves to it: the Buzz switch's place beside Rumble strength in the
test game, and how the bar and the flash differ by more than colour with More contrast.

## The examples

Each lives in the Examples repository, is played by touch first and also by keys, mouse and gamepad, and ships
with a readme, a harness case, feature-map rows and a row in the `find-an-example` skill's index. Each page file
sets `topBar` with its `source`, `pressToStart` and `controlsBanner`. Each has a Node test that records a play
with `recordPlay`, replays it with `replayPlay` and expects the same hash, and a second that saves in the middle
and loads.

1. **Take a hit.** A figure stands in a small yard. A big touch button, a key and a gamepad button each land a
   small or a large hit through a rule. The bar appears, turns amber and red, and stays while red. After 3 s
   without a hit the figure heals and the bar goes. One second of safety follows each hit. The pause screen's
   Accessibility page changes shake, flash and rumble at once.
2. **Checkpoints and doors.** Two rooms. Use on the door fades to black and arrives at the other door. Use on the
   lamp makes a checkpoint. Use on the trap fires a rule that kills: the death moment plays, then the figure is back
   at the lamp. The third death loses, and Lose shows the deaths. Retry returns to the lamp's Autosave with
   the count kept. Reaching the far side wins and the credits scroll.
3. **Signs and fair play.** A path with two signs, one read once and one every time, three pick-ups and two
   things close together. Walking past a pick-up pulls it in. Facing one of the two things offers it first.
   Resume from pause counts "3, 2, 1".
4. **A day in town.** A baker sleeps, works and chats through a one-minute day. The goals are to buy bread, then
   to help the baker or the miller, then the festival, with feeding the cat on the side. Taking a loaf unpaid sets
   a fact the baker remembers the next day. A save and a load keep the goals and the memory.

The Site gets a preview row for each, in the order above.

## Units

Core and shell units that draw nothing new come first and do not wait for a mockup.

| Unit | Repo | Waits on | Output | Criteria |
|---|---|---|---|---|
| C-1 | Framework: core, shell, tools | this spec | the feedback list through the four files and the bus; the `rumble` action; `registerAction`'s `params`; `test`; `frameworkActionParams` and its checks; the `formats` and `base` split | A1 to A5 |
| C-2 | Framework: core | this spec | `reach`: `pickTarget`, `pullPickup2D`, `distanceSquared2D` | A6, A7 |
| C-3 | Framework: core | C-1 | `life` and its actions | A8 to A10 |
| C-4 | Framework: core, shell, tools | C-3 | `levels`, the `places` kind, doors, checkpoints, signs, `Game.retry`, the `retry-point` part | A11 to A16 |
| C-5 | Framework: core, tools | C-1 | `goals` and its kind | A17, A18 |
| C-6 | Framework: core, tools | C-1 | `brains` and its kind | A19 to A21 |
| H-1 | Framework: shell | this spec | splits with no change a player can see: `play-overlays`, `credits` (the still list), `hud-bar` (today's bar), `rumble` (the phone's buzz) | A22 |
| M-14 | mockup, design lane | this spec | the ten surfaces above, and the owner's approval | the owner's word |
| U-1 | Framework: shell | C-1, H-1, M-14 | `feel`, the gamepad in `rumble`, the three settings, the notes, `signal-colours` | A23 to A27 |
| U-2 | Framework: shell | C-3, H-1, M-14 | the temporary bar | A28, A29 |
| U-3 | Framework: shell | C-4, M-14 | `level-fade`, `signpost`, `touch-aside` | A30 to A32 |
| U-4 | Framework: shell | C-4, H-1, M-14 | the Lose screen's deaths line, scrolling credits | A33, A34 |
| U-5 | Framework: shell | M-14 | `resume-count` | A35 |
| E-1 to E-4 | Examples | the units each uses, published as preview packages | the four examples, one pull request each | A36 to A38 |
| S-1 to S-4 | Site | its example merged | the four preview rows | A39 |

C-2, C-5, C-6, H-1 and M-14 can run beside C-1. Each unit ends with the feature map, the READMEs of the packages
it changed, and the roadmap and queue rows brought up to date. Step 14 is done when every unit is merged and the
owner has approved the real screenshots.

## Acceptance criteria

Each is a named test, a measured number or a picture a reviewer reads.

**Feedback and rules (C-1)**

- A1. `shake`, `hitFlash` and `rumble` write lines that `takeFeedback` hands over once. The state hash of a game
  that calls them equals the hash of the same game with the calls removed.
- A2. In a rollback session, a line written on a tick that is simulated three times is emitted once.
- A3. A replay shows the shake, flash, fade and sign lines of the round and passes no `rumble` on. A seek passes
  none.
- A4. A rule file with `{ "type": "rumble", "strength": 2 }` fails `automata check` with its file, line and fix.
  A rule with `rumble` fires and writes one line, from JSON and from code, with the same hash.
- A5. A `custom` action named `levels.change` with a misspelt `to`, a door that is not there, and a name
  `life.hrut` are each a problem with a file, a line and a fix. A game's own `custom` name is still left alone.

**Reach (C-2)**

- A6. Of two things in reach the faced one is picked, though the other is nearer. With neither faced the nearer
  is picked, and at the same distance the lower id. Walking between two things, the pick changes at most once every
  12 ticks.
- A7. A pick-up 1 pixel outside `pullReach` does not move. Inside, it reaches the player and reports `taken`
  once. The same inputs give the same ticks on replay.

**Life (C-3)**

- A8. A hit inside 60 ticks of the last is `safe` and changes nothing. A hit at tick 60 lands.
- A9. Healing starts 180 ticks after the last hit, adds 1 every 60 ticks and stops at `most`. A new hit restarts
  the wait.
- A10. A fatal hit adds 1 to `deaths`, and `updateLife` answers `'respawn'` exactly 150 ticks later, once.

**Levels, checkpoints and Retry (C-4)**

- A11. A door change swaps at tick +21 and is done at tick +42. An urgent change asked during it runs next, ahead
  of one asked earlier.
- A12. A second use of a door within 60 ticks of `doneAt` is refused.
- A13. Use on a checkpoint writes the Autosave on that step. A level change writes it on `doneAt` and never
  earlier. No Autosave is written while dead.
- A14. A round with a door, a checkpoint, a death and a respawn replays to the same hash with the saves emptied
  first.
- A15. After a loss, Retry loads the Autosave, `deaths` equals the lost run's count and the Autosave is written
  again. With no Autosave in this playthrough Retry starts over, as today. A browser journey plays it by touch,
  keys and gamepad.
- A16. A sign with `repeat: "once"` writes its line the first time the player comes within reach and never again,
  through a save and a load. One with `"always"` writes it on every entry.

**Goals (C-5)**

- A17. A goal is `locked` until its `needs` are done. Completing one branch closes the other. An optional goal
  left undone does not stop the final goal. `finalDone` is true only after the final goal.
- A18. A save in the middle of the chain loads to the same statuses and the same hash. `automata check` names a
  goal that needs itself through a chain.

**Brains (C-6)**

- A19. With no facts set, the baker's want follows its schedule hour by hour. A want that leads by 10 or less
  does not replace the running one, and one that leads by 11 does.
- A20. After `brain.baker.robbed` is set and the player comes within 3 steps, `scold` wins on the next tick. The
  fact survives a save and a load.
- A21. A sequence resumes at its running child, and a new winner starts its tree from the root. A 600-tick play
  with two townsfolk replays to the same hash.

**Shell splits (H-1)**

- A22. Every existing journey and golden picture passes unchanged. `bun scripts/check-line-budgets.ts` shows
  `root`, `screens`, `hud` and `sound` each lower than at 2c8a2930.

**Feel, rumble and settings (U-1)**

- A23. With Shake strength at 100% a full shake moves the picture by 8 game pixels at most, the HUD and the touch
  controls by 0, and the picture is still again within 0.6 s. At 200% it is 16, at 0% it is 0.
- A24. With Less motion at Less the measured shake and the flash's opacity are half. At None both are 0, both
  rows are dimmed and each shows its note, which a screen reader reads.
- A25. Five hits in one second draw at most three flashes.
- A26. With a stand-in gamepad, a `rumble` of 0.5 at Rumble strength 50% calls the motor at 0.25. With Buzz off
  it is not called. The slider shows only while a gamepad is in use, and the Buzz switch shows then too.
- A27. The Playing section matches the approved mockup at each size, in the six languages, at each text size.

**Temporary bar (U-2)**

- A28. The bar is absent before any change, appears on a change and is gone 2 s after the last one. At 25% or
  less it stays. It is amber at 50% and red at 25%.
- A29. In each of the four palettes and with More contrast, the three levels match the approved pictures, and
  each pair of levels passes the contrast rule the theme tests already use.

**Fade, signpost and stepping aside (U-3)**

- A30. During a fade at Normal the picture is fully black on the swap tick. At None no black is drawn. Pausing in
  the middle keeps the black as it is.
- A31. A sign's words show for 180 ticks of game time, also at Game speed 50%, and are read aloud once.
- A32. While a sign shows on a touch screen, no on-screen control overlaps its box at any tested size, each keeps
  its 44 px target, and each is back in its place after the sign.

**Lose and credits (U-4)**

- A33. The Lose screen reads "Deaths: 3" after three deaths, in the six languages, and matches its mockup.
- A34. Credits scroll, send `done` by themselves and the flow moves on. Back leaves at any time by touch, Escape
  and a gamepad. Holding Use quadruples the measured speed. With Less motion the still list shows.

**Resume count (U-5)**

- A35. With `resumeCount`, no tick is stepped during the 3 s after Resume. Pause during the count returns to the
  pause screen. Without it, and with Less motion at None, play resumes at once. A replay of the round has the same
  hash as one played without the count.

**Examples and Site (E, S)**

- A36. Each example's Node test replays its recorded play to the same hash and loads a mid-play save to the same
  end hash.
- A37. Each example's harness case passes by touch, keys and gamepad at the three sizes, upright and sideways
  where the example supports it, with its top bar, Click or Tap to try and controls strip.
- A38. Each example's real screenshots at every size are shown to the owner inline and match its mockup.
- A39. Each Site preview row loads its example and passes the Site's own checks.

## Verification

Framework, from the repository root (Node 24, pnpm 10, Bun), for every unit:

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm knip
pnpm typecheck
pnpm test
pnpm build
bun scripts/check-line-budgets.ts
git diff --check
```

A shell unit also runs its journeys with `pnpm test:browser`, then builds the test game and the starter with
`node scripts/preview.ts build <empty-output-directory>`, serves them and plays the change by touch, keys and a
gamepad. A gamepad's real rumble, a screen reader and the owner's devices are tried in the owner's walk, since no
emulation proves them. Examples and Site run their own roots' checks. A check that could not run is reported as
not run.

## Calls made in writing (the owner may overrule any)

1. **A lost run hands its deaths to the retry through `Game.retry`.** Decision 4 loads the Autosave, which holds
   the count as it was at the checkpoint. Without the hook the Lose screen would show a count that goes back.
2. **Retry falls back to the slot the playthrough was loaded from**, then to a new game, when this playthrough
   has no Autosave yet.
3. **One schema action, `rumble`; the rest are registered `custom` actions with dotted names**, so no game's own
   action name can collide and the rule schema does not grow with every later system.
4. **Goals are flags in the rule memory**, not a store of their own.
5. **A brain's memory is facts under `brain.<id>.` in the same rule memory.**
6. **"Within N steps" is a straight distance of N × `stepSize`**, compared squared. It is not a count of path
   steps.
7. **The level change autosaves when the fade ends**, not when the level swaps.
8. **A fade lasts the same game time at every Less motion level.** Only its look changes.
9. **With any Less motion the credits do not scroll.** A slow scroll made shorter would be faster, which is the
   opposite of what the setting asks.
10. **Flashes are held to three a second.**
11. **Signposts show by reach, not by Use**, since the row has them appear as the player walks up. Reach is a
    distance, which needs no physics.
12. **Step 10a's hints are part 49's screen side.** This step adds only the ranking.
13. **A replay shows the feel of the round but never rumbles.**

## Risks

- **New kind names.** A game outside this repository that already has a kind named `places`, `goals` or `brain`
  must rename it. The Examples are searched first.
- **The settings screen moves.** If the mockup puts the Buzz switch beside Rumble strength, the test game's
  Settings journeys and golden pictures change. Each moved picture is named in U-1's pull request.
- **Gamepad rumble differs by browser.** Safari and some gamepads have no actuator. The switch and the slider then
  do not show, and the criterion is tested with a stand-in.
- **Tight parts.** `navigate` (437 of 450), `screens`, `root`, `play` and `touch` have almost no room. Each unit
  counts first and splits as planned before it adds a line.
- **Words in five languages are drafts** until a native read. The fit tests catch a word that leaves its row.
- **Four examples carry many parts.** A combined example can hide one part behind another. Each readme lists
  its parts with the step that shows each, and the harness case has a step for every part.
