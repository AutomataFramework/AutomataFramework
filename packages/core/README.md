# @automataframework/core

What a game's `update` uses: the tick, input, content files and their schemas. It runs in plain Node, with no
drawing and no clock, so the same inputs always give the same game. Formats may change.

## Reading input in `update`

A game names its actions in its controls file (`config/controls.json`). Each tick, `update` asks about them by name:

- `isDown('jump')`: the action is held this tick.
- `wasPressed('jump')`: the action went down this tick, and only this tick.
- `stick('move')`: a stick's push, `[x, y]`, each from -1 to 1.
- `takePress('jump')`: true once per press, when the game can act on it. See below.
- `heldTicks('use')`: how many ticks the action has been down: 0 while up and on the tick it went down.

Each takes the player as a last number, from 0 for player 1: `isDown('jump', 1)` is player 2's.

On a touch screen the stick stays in its place. A controls file that says `"touchStick": "floating"` has the stick
come to the thumb wherever it lands on the stick's half of the screen; `"fixed"`, the same as leaving it out, keeps it.

### Limit a stick to one axis

In `config/controls.json`, set `axis` on a stick to restrict movement. For example, this action moves left and right.

```json
{
  "id": "move",
  "label": "move",
  "kind": "stick",
  "axis": "horizontal",
  "keys": ["KeyA", "KeyD"],
  "pad": ["stick:left", "dpad"]
}
```

| `axis` | Key order | `stick('move')` |
| --- | --- | --- |
| `"horizontal"` | left, right | `[x, 0]` |
| `"vertical"` | up, down | `[0, y]` |
| omitted | left, right, up, down | `[x, y]` |

`stickDirections(action)` gives this order for the action, each player's keys and each layout's keys.
When a four-way stick gains an axis, the shell keeps the player's two keys for that axis.
Use `[]` to leave a stick without keys. A button cannot have an `axis`.

The reader ignores movement outside the axis on each input before choosing which push to record.
For example, a gamepad stick drifting up still lets the right key move the player right.

### Local players

Start with `{ players: 3, here: [0, 2], seed: 7 }` to leave the middle place open. Omit `here` to start with everyone.
Each tick, `state.players` lists the players present in id order. Read `playersJoined()` and `playersLeft()` for the
ids that changed on this tick. Use the id to read input even when an earlier place is empty.

Pass a list of seats to the browser reader as `readInputs(controls, bindings, environment, seats)`. For example,
`[{ pad: 2 }, null, { keys: 0, mouse: true }]` gives the first player pad 2 and the third the first key set and mouse.
Edit the list in place between ticks. A null seat sends `{ down: [], sticks: {}, away: true }`. A missing input
means the player is here and idle. Recordings keep the starting places and all later changes.

Use `popup('foundKey', { player: 2 })` to address the third player or `popup('foundKey')` for everyone.
Read the queue once with `takePopupDetails()` for the words and player ids or `takePopups()` for just the words.

### Online rollback

Keep everything the rules read in the saved state or in the tick's inputs. A correction can run the same tick
again. Use the seeded dice and the framework's effect queues. Keep clocks, device reads and network traffic in the
driver.

```ts
const match = createRollbackSession(game, { players: 2, seed: 7 }, {
  place: 0,
  context: loadedContext,
  send: (packet) => relay({ type: 'inputs', ...packet }),
  hash: ({ tick, hash }) => compare(tick, hash),
  effects: ({ tick, sounds, buzzes, popups, cues, feedback }) => present(tick, sounds, buzzes, popups, cues, feedback),
})

// Once per fixed step
for (const message of arrivals) match.receive(message)
match.advance(readMyInput)
```

Each match needs its own context. Pass the one holding the game's content or let the session create one.
Use `provide(match.context, ...)` when drawing `match.state` and `release(match.context)` when done.

Input tick 0 runs on the initial state. The first two ticks are idle. A sample at tick 0 is sent for tick 2.
The session holds each missing input at its last known value and corrects wrong guesses before the next step.
It waits at 12 ticks beyond `match.confirmed`. After 30 ticks more than one tick ahead of the slowest player,
it skips one step in ten. A wait or skip never reads the controller. Call `match.advance()` without a reader to
apply arrivals without playing a new tick.

Give `receive` validated messages. An `inputs` list starts at `from`, with `at` the sender's tick. Only the relay
can declare a place idle (`idle`, inclusive `from` through `to`), away (`gone`) or present again (`back`).
Send changes before the affected tick is confirmed. Effects go to the driver once per request, including new
requests from corrected ticks. Checkpoints and slow motion have no effect online.

Every 30 confirmed ticks the driver gets the hash of that exact state. The keeper's `match.capture()` returns a
copy at the confirmed tick. Call `match.restore(memento, messages)` with the relayed history from that tick,
including the local place's delayed inputs. Call `match.catchUp(targetTick)` once per frame until caught up,
at most ten ticks per call. To catch up after a wait while still sampling, use `match.catchUp(targetTick, readMyInput)`.

`match.play()` records confirmed inputs only. Pass a whole recording to `replayPlay`. After 36,000 ticks or
a resync that skips missing history, `whole` is false and only a suffix remains.

### A press a little early: `takePress`

A player often presses Jump a moment before their character lands. `wasPressed` is true only on the tick the press
went down, so that jump is lost. `takePress` keeps it: ask it only where the game can act, and it says yes once for a
press that went down this tick, or within the action's early time, that no earlier call took.

```ts
update(state) {
  // Asked only on the ground: a press up to the early time before landing still jumps, once.
  if (onGround(state) && takePress('jump')) jump(state)
  return state
}
```

The early time comes from the layout in use. A controls file can list `layouts`, and one can give an action an early
time in seconds (0.5 at most):

```json
{ "id": "easier", "label": "easier", "says": "easierSays", "tap": ["run"], "early": { "jump": 0.2 } }
```

With no early time, `takePress` is true only for a press made this tick. The early times travel with each tick's
inputs, so a replay plays the same on any machine. A new game and a load start with no presses.

## Game helpers

Small sums every game writes, written once. None reads a clock or `Math.random`, and none uses a sine, a power or
`Math.hypot`, whose last digit may differ between browsers: a replay recorded on an iPad plays the same on a computer.
Anything with a 3D twin to come ends in `2D`.

### Numbers: `clamp`, `lerp`, `inverseLerp`

No pattern: plain sums.

```ts
const remainingHealth = clamp(state.game.health - 30, 0, 100) // never under 0 or over 100
const halfway = lerp(0, 200, 0.5) // 100
const share = inverseLerp(0, 200, 50) // 0.25: how far 50 is from 0 to 200
```

### Ease curves: `ease` and `tween` (Strategy: a curve picked by name)

The names are anime.js's (`linear`, `inQuad`, `outQuad`, `inOutQuad`, `inCubic`, `outCubic`, `inOutCubic`,
`outBack`). A share under 0 or over 1 is clamped first, and every curve is exactly 0 at 0 and 1 at 1.

```ts
const size = tween(0, 1, 0.5, 'outBack') // a star that pops a little past full size, then settles
const height = lerp(300, 120, ease('outQuad', 0.25))
```

### 2D vectors (Data Locality: `into` writes in place, with no new object a tick)

`add2D`, `subtract2D`, `scale2D`, `lerp2D`, `normalize2D`, `clampLength2D`, `moveToward2D`, `length2D`,
`distance2D` and `nearestIndex2D`, on `{ x, y }` (the fields of `position2D`). Each that gives a vector takes a last,
optional `into` to write it in: give it only a vector you own (a local, a trait's own field), never `state.game`'s,
which is written through the store.

```ts
const chest = { x: 100, y: 40 }
state.store.setKey('place', moveToward2D(state.game.place, chest, 2)) // 2 pixels closer, never past it
const close = distance2D(state.game.place, chest) < 8
const nearest = nearestIndex2D(state.game.place, [chest, { x: 10, y: 10 }]) // 1, the nearer: -1 for none
```

### Finding a route on a grid or graph

`findRoute(from, to, neighbours, options)` returns the cheapest route as `{ places, cost }`, including both ends.
It returns `null` if the goal is unreachable or the search opens `limit` places (4096 by default).

```ts
const grid = { columns: 3, rows: 2, cellSize: 32, diagonals: true, open: [true, false, true, true, true, true] }
const neighbours = gridNeighbours(grid, () => false)
const route = findRoute(0, 2, neighbours, { estimate: gridEstimate(grid, 2) })
// The wall at 1 sends the route through [0, 3, 4, 5, 2] for a cost of 40.
```

Each cell's number is `row * columns + column`. `placeAt2D(grid, position2D)` returns the cell number or
`-1` for a position outside the grid or an invalid cell size. Check for `-1` before requesting a route.
Use `centreOf2D(grid, place, into?)` to get a cell's centre. A straight step costs 10. A diagonal costs 14 and needs
both adjacent cells open. The second argument to `gridNeighbours` tells whether a cell is temporarily closed.

For a graph, pass `graphNeighbours(graph, closed)`. Both ends of each edge must be valid indices in
`graph.places`. Each edge works both ways unless it has `oneWay: true`. The search checks `closed(id)` for
edges with a named blocker. Edge costs decide the route even when the cheapest path looks longer on screen.

For your own map, supply a `Neighbours` function that calls `visit(next, cost)` in a fixed order. Use whole
place numbers starting at zero and whole costs of at least one. The optional `estimate(place)` defaults to zero.
It must return a nonnegative whole number no greater than the remaining cost. Ties on cost so far plus estimate
favour the smaller estimate, then the smaller place number. The first equal-cost route to a place wins.

### Walking through a gate

List a `paths` file in `automata.json` or check an object with `pathsSchema.parse`. Prepare the map once.
Keep the blockers, each walk and its position in `state.game` so a save can resume between places.

```ts
const file = pathsSchema.parse({
  format: 1,
  id: 'town',
  kind: 'paths',
  grid: { cellSize: 32, diagonals: false, rows: ['...', '...'] },
  places: [{ id: 'market', cell: [2, 0] }],
  blockers: [{ id: 'gate', cells: [[1, 0]], closed: true }],
})
const map = createPathMap(file)
const blockers = createBlockers(file)
const walk = createWalk()
const courierPosition2D = { ...map.positions2D[0]! }
requestRoute(map, blockers, walk, 0, map.places.get('market')!)
// Call once per tick, in walker creation order.
const status = followRoute2D(map, blockers, walk, courierPosition2D, 2)
```

Grid cells use zero-based `[column, row]` coordinates. A dot is open and `#` is a wall.
For a graph, put `places` and `edges` inside `graph`. Give each place an `id` and a `position2D`.
Use place ids for `from` and `to` and a positive whole number for `cost`. An edge can name a `blocker`.
Graph blockers need only `id` and `closed`. Both maps support up to 4096 places.

Open the gate with `setBlocker(blockers, 'gate', false)`. Only a change increments the shared version.
To use rules, call `registerPathActions(rules, readBlockers)` before adding rules. The callback returns
the game's current blockers for a rule event. Use `paths.block` with `{ id: 'gate', closed: false }`.

`requestRoute` stores place numbers in `walk.places`. It returns false if no route exists.
Keep calling `followRoute2D` even when it returns `'blocked'`. The walker waits for a change, then tries again.
A moving walker returns `'walking'` and checks for changes at each place before taking another step.
It returns `'arrived'` when it reaches the goal, then `'idle'` until the next request.

### Timers and cooldowns (Update Method: counted in ticks)

A timer is one number, the tick it ends at, kept in the game's state, so saves and replays keep it. A cooldown is the
same timer. `ticksPerSecond` is 60; `ticksFromSeconds` and `secondsFromTicks` turn one into the other.

```ts
if (wasPressed('dash') && timerDone(state, state.game.dashReady))
  state.store.setKey('dashReady', timerAfter(state, ticksFromSeconds(2)))
const bar = timerShare(state, state.game.dashReady, ticksFromSeconds(2)) // 0 just used, 1 ready
const left = timerLeft(state, state.game.dashReady) // ticks to wait, never under 0
```

### Dice: `randomInteger`, `randomPick`, `chance`

No pattern of their own: each is a plain sum over the game's one seeded `random`, rolled exactly once, so a saved
game keeps its dice.

```ts
const x = randomInteger(state, 0, 320) // 0 to 320, both included
const prize = randomPick(state, ['star', 'heart', 'coin'])
if (chance(state, 0.25)) state.store.setKey('lucky', true)
```

### A state machine (State, with a pushdown stack, parents and two machines side by side)

The stack is the game's own list of state names, kept in its state, so a save holds it. `push` pauses the state
under it, `pop` gives it back (never the last one), `replace` swaps the top, `popTo` goes back down to a state. A
state's `update` runs after its parents'; `handle` passes an event up to the parents until one takes it; `isIn` is
true for the top and its parents. Two machines with two stacks on one thing (how it moves, what it holds) run side
by side.

```ts
const hero = stateMachine({ ground: {}, standing: { parent: 'ground' }, opening: { enter: () => playSound('creak') } })
const stack = [...state.game.stack] // a copy, changed in place by the machine, then written back
if (wasPressed('use') && hero.isIn(stack, 'ground')) hero.push(stack, 'opening', state)
hero.update(stack, state)
state.store.setKey('stack', stack)
```

### Things you can use: `hint` and `nextLit` (Event Queue, as `popup`)

Each tick, for each thing in reach (the nearest first), a game asks for a button per action with `hint`; the shell
draws the thing's marker and the buttons by the thumb. A game names two controls, `use` and `next` (each with
`"touch": false` in its controls file: on touch the buttons are theirs). It keeps which button is lit in its state:
`nextLit` moves it on a tap of `next`, and jumps to the next thing when `next` is held.

```ts
const chest = { x: 160, y: 90 }
hint({ label: 'open', at: chest, thing: 'chest', hold: heldTicks('use') / ticksPerSecond, lit: state.game.lit === 0 })
hint({ label: 'kick', at: chest, thing: 'chest', lit: state.game.lit === 1 })
hint({ label: 'look', at: chest, thing: 'chest', lit: state.game.lit === 2 })
state.store.setKey('lit', nextLit(state.game.lit, [3], wasPressed('next'), heldTicks('next')))
```

On touch, Open sits closest to the thumb. Tap **…** to switch from Open and Kick to Look, then
tap it again to return. Where only one action fits, **…** advances one action at a time.

### Game rules (Registry, Specification and Command)

Keep `memory: createRuleMemory()` in the game's initial state. Register triggers before adding rules.
A `rules` file in `public/content/` holds an array of rules with `id`, `trigger`, `when` and `then`.
Use `addRule` for a rule in code. More conditions win, then higher priority, then earlier registration.
Rules fire once unless `repeat` is `always` or `cooldown` with a positive `cooldownTicks`.

Create `const rules = createRuleManager()` once. Call `rules.registerTrigger('pickup')`, then
`rules.addRules(content<RulesFile>('gates'))` after loading the file. When the player picks up a key,
change a copy so the store can tell listeners what changed.

```ts
const memory = structuredClone(state.game.memory)
addItem(memory, 'key')
rules.fire(memory, 'pickup', { tick: state.tick })
state.store.setKey('memory', memory)
```

Use `setFlag` and `addQuality` for flags and numbers. Like `addItem` and `fire`, they write in place.
The Rules tab in `?debug` shows the last 20 firings. Call `clearFiredRules()` in `init` for a fresh list.

Pass a Zod schema or field shape as the third argument to `registerAction(name, run, params)` before adding rules.
`addRules` validates the entire batch before installing it. `frameworkActionParams` lists the schemas for
framework actions. Use `rules.test(memory, conditions, { tick: state.tick })` to check conditions without firing.

## Feedback and reach

In an update, call `shake(0.5)`, `hitFlash(0.5)` or `rumble(0.5)`. Rumble defaults to 200 ms. A rule can
request the same effect with `{ "type": "rumble", "strength": 0.5 }`. Strength runs from 0 to 1.
For timed effects, use `fade(at, out, hold, durationIn)`, `signpost(words, at, ticks)` or `death(at, ticks)`,
where `at` is the current tick. You can also pass a `Feedback` object to `feedback`.
`takeFeedback(own)` drains the newest 64 requests in order. They never enter the state hash.

Start with `target = { id: null, until: 0 }` and save the result of
`pickTarget(state, target, from, facing, things)` each tick. The default reach is 48 game units.
A thing within 45 degrees of the facing direction wins, then the nearest, then the lowest id.
The pick holds for 12 ticks while in reach. Set `until` to `state.tick + 60` for a manual choice.

`distanceSquared2D(one, two)` compares positions without a square root.
`pullPickup2D(pickup, player, { pullReach: 48, takeReach: 4, speed: 2 })` moves the pickup in place.
Remove it when the result is `'taken'` so the game awards it once.

## Health and respawn

Keep `createLife(4, { level: 'yard', position2D: { x: 20, y: 30 } })` in `state.game.life`.
Call `hurt(state, life, 1)` for a hit and `updateLife(state, life)` once per tick. A hit gives 60 ticks
of safety. Healing starts 180 ticks after the last hit and restores one point every 60 ticks up to full health.
Use `heal(life, amount)` for immediate healing. Use `kill(state, life)` to bypass safety.

A fatal hit increments `life.deaths`. After 150 ticks, `updateLife` returns `'respawn'` once and restores
full health and safety. Move the player to `life.respawn` then. Use `keepDeaths(checkpoint, lost)` to
carry the count into a retry. For other things that take damage, use the named `health` trait.

Before adding rules, call `registerLifeActions(rules, read)`. The `read` function receives the rule event
and returns the current player's `Life`. The custom actions `life.hurt` and `life.heal` take a positive
whole `amount`. The action `life.kill` takes no parameters. Pass `from2D` to `life.hurt` or as the fifth
argument to `hurt` to point from the player toward the attacker. Use `hitMark(position2D, { defeat, sound })`
for the target of a hit. The optional sound plays at the target.

## Levels, checkpoints and signs

List one `places` file per level under `content` in `automata.json`. Use a different id for each place
in the file. Each door names a destination file and the door where the player arrives.

```json
{
  "format": 1,
  "kind": "places",
  "id": "yard",
  "doors": [{ "id": "east", "position2D": { "x": 600, "y": 180 }, "to": "hall", "arrive": "west" }],
  "checkpoints": [{ "id": "lamp", "position2D": { "x": 320, "y": 180 } }],
  "signs": [{ "id": "welcome", "position2D": { "x": 120, "y": 180 }, "words": "hello", "repeat": "once" }]
}
```

Keep `createLevels('yard')` in `state.game.levels`. Call `addPlaces(state.world, file)` to spawn each
`door`, `savePoint` and `sign` with its `position2D`. On Use, call `useDoor(state, levels, doorData)`
or `reachCheckpoint(life, levels, position2D)`. A checkpoint copies the current level and position
to `life.respawn` and marks the step for Autosave.

Call `updateLevels(state, levels)` once a tick. It starts a fade and returns the change at tick +21.
Replace the old level's things then. While `levelBusy(levels)` is true, skip movement and Use.
The fade ends at +42 and marks an Autosave if the player is alive. Doors reopen 60 ticks later.
When `updateLife` returns `'respawn'`, queue the saved position with
`requestLevel(levels, { to: life.respawn.level, position2D: life.respawn.position2D, reason: 'respawn', urgent: true })`.
An urgent change waits for the active fade and goes ahead of ordinary requests.

Keep `createSigns()` per level. Call `updateSigns(state, signs, position2D, file.signs)` each tick,
passing an empty list on departure. A sign emits feedback for 180 ticks on entry within its
`reach` (48 pixels by default). Use `"once"` for the first visit or `"always"` for every entry.
Register `registerLevelActions(rules, read)` before adding rules. Return `{ life, levels, position2D }`
from `read(event)`. The actions are `levels.change` with `to` and `arrive`, `levels.checkpoint`
without parameters and `signs.show` with `words` and optional `ticks`.

## Goal chains

List a `goals` file under `content` in `automata.json`. Give each goal an `id` and a `words` message key.
Use `needs` for prerequisites and `needsAny` for alternatives. To offer a choice, put each goal's id in
the other's `closes` list. Mark side goals with `optional: true` and the last goal with `final: true`.

`openGoals(file, memory)` lists available goals in file order. Check one with `goalStatus(file, memory, id)`.
When `completeGoal(file, memory, id)` returns true, the game can fire its goal trigger with `params: { id }`.
Rules can read `goal.<id>.done` and `goal.<id>.closed` in the same saved rule memory.
Register `registerGoalActions(rules, file)` before adding rules that use `goals.complete` with an `id`.
Call `finalDone(file, memory)` to decide when to end play.

## Items and equipment

List an `items` file under `content` in `automata.json`. Give each item a kind, a name, an icon and a
positive whole-number `stack`. Use `itemOf(file, id)` for the definition and `heldItems(file, memory, kind)`
for the player's items in file order. Omit `kind` to include all kinds.

`giveItem(file, memory, id, count)` returns how many fit in the stack. `takeItem` takes the whole count or
returns false. Both default to one. Taking the last copy of a worn item removes its stat bonuses.
`useItem(file, memory, id)` equips an item with a slot or uses one with `use`. Set `use.spends` to true
to consume one copy.

Call `equipChange(file, memory, id)` to preview each stat's change before calling `equip` with the same
arguments. A swap updates `stat.<id>` by the difference between the two items. Read the worn item with
`equippedIn(file, memory, slot)` and take it off with `unequip(file, memory, slot)`.

Register `registerItemActions(rules, file)` before adding rules. Players can send `items.use`, `items.drop`
and `equipment.equip` with an item `id`, or `equipment.unequip` with a named `slot`. The use action fires
`item.<id>` when the item is used. Only rules can send `items.give` and `items.take`. Giving, taking and
dropping accept an optional `count`.

## Skills, shops and crafting

A `skills` file names a `points` item. Each node lists its cost, its cell and any skills it `needs`.
`skillStatus(file, memory, id)` returns `locked`, `open` or `unlocked`. Call `unlockSkill(file, memory, id)`
to spend points on an open node. Register `registerSkillActions(rules, file, itemIds)` to let players send
`skills.unlock` with an `id`. It fires `skill.<id>` on success. Pass a set of item ids to check the points item.

A `shop` names its `items` file and the item it takes as `money`. Call `buy(shop, items, memory, item, count)`
or `sell` with the same arguments. The whole transaction must fit. `stockLeft(shop, memory, item)` returns
the remaining stock or null for unlimited stock. A `recipes` file lists what each recipe `makes` and the
ingredients it takes `from` the inventory. `craft(recipes, items, memory, recipe)` leaves the inventory
untouched if ingredients are missing or the result will not fit.

Call `registerShopActions(rules, shops, items)` and `registerRecipeActions(rules, books, items)` with arrays
of shops and recipe files. Players can send `shop.buy` and `shop.sell` with `shop`, `item` and optional `count`,
or `recipes.craft` with `recipes` and `recipe`. Only rules can request a screen with `shop.open` or
`recipes.open` and the file's `id`. The requests stay out of saves and replay feedback. All transactions
check the file's `when` conditions. Use registered actions for custom conditions. Direct calls return
`closed` when a custom condition needs the rule manager.

For files built in code, use `itemsProblems(file, images)`, `skillsProblems(file, itemIds, images)` or
`tradeProblems(file, items)` to find mistakes before registration. The image and item id sets are optional.

## Stats, achievements and maps

List a `stats` file with `counts` and `achievements`. Give each count exactly one source. For `quality`
or `item`, read the number with `statCount(file, memory, id)`. For `shows`, the shell reads a state path
and `statCount` returns null. Call `earn(file, memory, id)` or register `stats.earn` with
`registerStatActions(rules, file)`. The first call sets `achievement.<id>` and queues an
`achievementEarned` notice. A repeated call returns false. Check the flag with `earned`.

A `map` file names a `picture`, a `paths` file or both. Each place names an entry in the legend.
Call `updateMap(file, memory, position2D)` each tick to discover places within reach. Use `findPlace`
to reveal one explicitly. Read discoveries with `placeFound` and pins with `mapPins`. A map holds
eight pins. `pinMap` returns the first free slot or null. `unpinMap` releases a slot.

Register `registerMapActions(rules, maps, read)` before adding rules. Return the player's `life` and
`levels` from `read(event)`. Players may send `map.pin`, `map.unpin` and `map.travel`. Only a rule
can send `map.find`. Travel checks discovery and the destination's conditions, then requests the
level change if the player is alive and no change is queued or running. For cross-file checks during registration,
pass a set of item ids after the stats file or `{ paths, places }` arrays after the map reader.

Call `marker({ kind: 'goal', position2D })` or use `'player'` each tick. The latest tick holds up to 16
markers. Call `listenFrom2D(position2D, width)` at the camera centre and pass `position2D` to `playSound`.
A marked loop renews its entry in `playQueued()` each time the game requests it within hearing range.
Neither markers nor the listener enter saves or hashes. Replay videos keep the sound centred.

## Townsfolk

Create one `createBrainRunner(rules)` and register each leaf action with `runner.registerAction(name, run)`.
An action receives the subject and its parameters and returns `'running'`, `'done'` or `'failed'`.
Give each townsperson a `mind` trait with its `brain` file id. Keep a separate
`{ stack: [], path: [], waitUntil: 0 }` in saved game state for each one.

Each tick, visit townsfolk in creation order. Use `withinSteps(from, to, file.near.steps, file.near.stepSize)`
for straight-line reach. Pass the result to `runner.update(state, own, file, memory, subject, near)`.
The runner writes `brain.<id>.near` and `brain.<id>.hour`. Remember other facts with calls such as
`setFlag(memory, 'brain.baker.robbed', true)`.

Each schedule entry names a start hour (`from`) and a `want`. The current entry adds 50 to its want's
score by default. Each matching `adds` entry contributes its `add` when all its `when` conditions pass.
A challenger needs a lead greater than 10 to interrupt. Set `scheduleScore` or `margin` to tune these values.
A new winner starts at the root. Use `sequence` or `selector` with `children`, `condition` with `when`,
`wait` with `ticks`, and `action` with a registered `name` and optional `params`.

For a want that walks to the market, call `registerWalkAction(runner, read)` once.
Have `read(subject)` return `{ map, blockers, walk, position2D, speed }`. Start at a place in `map.positions2D`.
Use `{ "type": "action", "name": "walk-to", "params": { "place": "market" } }` in the tree.
The action advances the walk each tick. It returns `'running'` on the way, `'done'` at the market and
`'failed'` when the way is blocked. A selector can then choose another action.

## Content files and their kinds

A game's numbers, colours and levels live in plain JSON files under `public/`, each listed in `automata.json` with its
`id`, `kind` and `path`. Every file starts with `format`, `id` and `kind`. A game writes the shape of its own kind as
a plain JSON Schema file under `content/kinds/` and lists it:
`"kinds": [{ "kind": "level", "path": "content/kinds/level.json" }]`. Leave `format`, `id` and `kind` out of the
schema: every file has them, and they are checked apart. The keywords read are `type` (with `integer`), `properties`,
`required`, `additionalProperties`, `items`, `minimum`, `maximum`, `minLength`, `maxLength`, `minItems`, `maxItems`,
`pattern`, `enum`, `const`, `description` and `examples` (`$schema` and `title` are notes); a schema that uses another
is a mistake. The first entry of `examples` is shown in a mistake's fix ("Write it like 4, with no quotes."), so give
one. `loadGame` and `automata check` check each file the same way (`checkFile`), and name every mistake in plain words
with its file and line.

A changed file is taken live with `replaceContent(id, text)`: when it passes, `content(id)` gives the new value and the
game's `reload` group of systems runs once, between two steps; when it fails, nothing changes. Write a `reload` set to
keep what is in play (where the player is, what they caught) and change what the file changed. A file may name an
`"episode"`; loaded with `{ later: true }`, it is read by `loadEpisode` when that episode is played, once.

## Filling the screen: `size` and `grows`

`size` in `automata.json` is the part of the world always seen: whole on every screen, as big as it fits, kept
clear of a notch and of the shell's bars. A screen of another shape shows more of the world around it, which way
`grows` says: `"both"` (the default when left out), `"wider"`, `"taller"` or `"none"` (one fixed screen, such as a
puzzle). Where a game does not grow, the room around it is a soft, darker copy of its own picture; it is never
stretched and never black bars.

The view is for drawing only. `view2D()` (from `@automataframework/2d`) says how much of the world a screen shows, so
`draw` can paint the background and ground across all of it. A game's `update` never reads it, nor `screenSize()`:
the same inputs must give the same game on every screen, or a replay plays one way on a phone and another on a
computer. Read in a check with no screen, both throw "Drawing has not started", so a slip is found at once.

## Allowed orientations and full screen

In `public/automata.json`, put the screen settings beside `size` and `grows`. For example, a game that
needs a wide touch screen and full screen on every device can use these fields.

```json
{ "size": [640, 360], "grows": "wider", "orientations": "landscape", "fullscreen": "required" }
```

`orientations` accepts `"landscape"`, `"portrait"` or `"both"`. `fullscreen` accepts `"required"` or
`"optional"`. When omitted, `loadGame` supplies `"both"` and `"optional"` on the loaded manifest. An
unknown value stops loading. Use `Manifest` for the file you write and `LoadedManifest` for the result with
both defaults filled in. The [shell](../shell/README.md#turning-a-touch-device) handles orientation changes.

If you write either field, even with its default value, add the [Home Screen tags and web manifest](../tools/README.md#home-screen).
Leave both fields out to keep the starter’s page unchanged.

## Saves

`createSaves(store, gameId, now, version)` keeps a game's four slots, `auto` and `1` to `3`, behind a small
key-value store (`browserStore()` in the browser). A save file is plain JSON:

```json
{
  "format": 1,
  "id": "my-game-auto",
  "game": "my-game",
  "savedAt": 1796760000000,
  "tick": 840,
  "state": { "tick": 840, "seed": 7, "players": [{ "id": 0 }], "outcome": null, "physics": null, "game": {} },
  "played": 5400,
  "picture": "data:image/jpeg;base64,/9j/4AAQ..."
}
```

`version`, `episode` and `carried` appear only when a game has them. Two facts are for the save cards, and both are
optional:

- `played`: the ticks played in the whole playthrough (60 a second), a whole number, 0 or more. A save without it,
  or with anything else there, reads as its `tick`. It is not part of the state, so hashes and replays never see it.
- `picture`: a small picture of the game as it was saved, kept only when it is a JPEG or WebP data URL of at most
  24,000 characters with only base64 letters after the comma. Anything else, an address included, is dropped on
  write and on read, and the save still reads.

`write(slot, state, { played, picture })` takes them, and `list()` hands them back on each row (`played` always,
`picture` when there is one); `aboutOf(slot)` gives `played` too. A game that passes neither writes the file it
always wrote. When the device refuses a save, `write` tries once more without the picture; if that fails too, it
gives one plain problem and the save already in the slot is kept. `remove(slot)` empties one slot.

### A damaged save, and the one before it

A slot's save sits under the key `automata:<game>:save:<slot>`. Each write (`write`, `importInto`) first copies the
save already there, when it reads, to `automata:<game>:save:<slot>:before`: the save before the newest, kept whole
and never opened until it is asked for. A damaged or newer save is never copied, so the earlier one is always a save
that read. `remove(slot)` empties both.

- `stateOf(slot)`: `'empty'`, `'reads'`, `'newer'` (from a newer version of the game or a newer save format, kept
  for an update) or `'damaged'` (anything else that does not read, a version step that throws included).
- `earlierOf(slot)`: the earlier save's `savedAt`, `tick` and `played`, only when the newest is damaged and the
  earlier one reads.
- `playable()`: `list()`, plus a row with `earlier: true` (and no picture) for each slot `earlierOf` offers.
- `restoreEarlier(slot)`: copies the earlier save back over a damaged newest and empties the second key; one plain
  problem, changing nothing, when there is nothing to put back or the device refuses.

### When to call `checkpoint()`

Call `checkpoint()` in `update` or a system when the player reaches something worth keeping: a star collected, a
door passed, a boss beaten. The shell autosaves at the end of that step; many calls in one step are one save, and
the mark is never part of the state, so hashes and replays stay the same. Pausing does not save.

## Game speed, slow moments and rounds

The game steps 60 times a second of game time, always (Game Loop). What changes is how fast game time runs, so a
game does the very same at any speed, and its hash, saves and replays never change.

- `startLoop({ step, draw, onError, speed })` (from `@automataframework/core/browser`): `speed()` is asked once a
  frame; 1 is normal, 0.5 half, 10 ten times, held between 0.01 and 10.
- `slowMotion(0.25)`: a slow moment. Call it in `update` or a system on every tick the moment lasts; the next step
  runs at that share of the speed (0.01 to 1, the slowest asked wins). `takeSlowMotion()` reads it once, for the
  shell. Like `checkpoint()`, it is a mark beside the state, not in it.
- `recordRound(state)` keeps a round from where it begins (a new game, a retry, a load) as its inputs, in runs, with
  a copy of the state every 300 ticks and the ticks `checkpoint()` was called on; at most its last 10 minutes.
  `note(inputs)` before each step, `stepped(state, marked)` after, `finish(state)` at the end. `seekRound(game,
  round, tick)` gives the state at exactly that tick: the nearest copy put back, then the inputs played forward.
- `restoreState(saved)` is the one way a state comes back from its JSON; saves and rounds both use it.

## Sound

`update` only asks for sound; the page plays what was asked once a frame, so sound never changes the state, a hash,
a save or a replay. Sounds are named in the game's manifest.

- `playMusic('garden')`: music by name. It fades in over 1.5 s while what played before fades out, and it loops.
  `playMusic('garden', { resume: true })` picks up where the track had got to. `stopMusic()` fades it out.
- `playBackground('wind')` and `stopBackground()`: background sound (wind, a crowd) under the music, on its own
  volume. It behaves as music does.
- `playSound('chime')`: an effect. At most 16 play at once, the oldest stopping first; the same one asked again
  within 0.1 s plays once; each copy is a little higher or lower. `{ pitch: 0 }` plays it as it is (a voice line, a
  tune), and `{ pitch: 0.2 }` lets it vary more, up to 0.5.

Ask for the music every step, from the state, not only when something changes: asking for the track that already
plays does nothing, and after a load, a Continue or a retry the right track then plays by itself.

A sound that did not load plays nothing, keeps what plays and is named once in a warning. Before the person first
touches or presses (browsers keep sound off until then), music and background sound wait and start from their
beginning; effects asked for are dropped, not played late.

## Adding a language

A game can speak any of the framework's six languages. The steps are in the README of `@automataframework/tools`,
under "Adding a language", where `automata check` says what is missing.

A connected player blocked by a device card sends `turned: true` with empty controls. The round continues,
and the player leaves and rejoins the active players as the card opens and closes.

## Loading extensions

List each extension once in `automata.json`, for example `"extensions": ["weather"]`.
Pass the matching objects to `loadGame(read, context, { extensions: [weather] })`.
Leaving the list out gives an empty list. The loader reports mismatches and missing
dependencies before reading content files.

An `Extension` names its dependencies in `needs`, its file schemas in `kinds` and its
cross-file checks in `links`. Each game keeps its own schemas and checks. Use
`kindsOf(extensions)` and `actionCatalog(extensions)` to inspect the selected kinds
and action names.

## HUD events and conditions

Call `hudEvent('pickup')` once when a player collects something. Call `hudWhile('combat')` on
each tick in combat. Pass a player number as the second argument to target only that player's
HUD items. Both calls write presentation feedback outside saved state. List custom names in
the page file's `hudNames`.
