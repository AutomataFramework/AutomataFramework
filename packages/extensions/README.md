# @automataframework/extensions

List the features in `automata.json` and pass their descriptors to core.

```ts
import { loadGame } from '@automataframework/core'
import { life } from '@automataframework/extensions/life'
import { levels, canAutosave } from '@automataframework/extensions/levels'

await loadGame(read, host, { extensions: [life, levels] })
```

For this example use `"extensions": ["life", "levels"]` and set `game.canAutosave = canAutosave`
to keep Retry out of deaths and transitions. Maps needs both levels and life. Brains needs paths.
Trade needs items. Import helpers from the subpath named for each feature.
The Node-safe `/catalog` entry lists descriptors for tools. There is no root entry.

## Direct a game

List `talk`, `paths`, `sequences`, `goals` and `director` in the manifest. Add `brains` for shared schedules.
Import `directorModule` from `@automataframework/extensions/director`. Pass the loaded files to
`directorModule({ director, worldState, missions, sequences, rules, goals, brains, schedules })`
and add the returned module to the engine. Only the director file is required. The module owns its sequence
runner and exposes it as `sequences`. Read the current phase with `phase(simulation)` and goal statuses
with `goals(simulation)`.

The [river mission](../../docs/examples/mission.json) plays the [crossing](../../docs/examples/sequence.json)
and raises trust to 40. The [world state](../../docs/examples/worldState.json) calls that range
`friend`, so the [director](../../docs/examples/director.json) enters `home` on its next turn.
A phase condition selects its phase only when it becomes true. A `phase` action takes priority.
The transition runs exit and entry actions only below the shared parent.

A goal-only beat waits for the game to complete its goal before running `then`, while a beat with
a `sequence` or `doneWhen` completes its own goal and runs `then` once the sequence finishes and
all specified conditions hold.
Failure ends the mission by default. Use `restart` to return to the first beat or `checkpoint` to
return to the last checkpoint beat. Both keep the existing world facts.
A [shared schedule](../../docs/examples/schedule.json) uses the first eligible row. Put the later hours
first and finish with a fallback at hour zero. The director's `dayTicks` overrides each brain's day length.

## Writing UI

Keep the descriptor usable in Node. Give the UI the same name and pass it in
`startGame(game, { extensions: [atlas], ui: [atlasUi] })`. The game must also
list `"atlas"` in the manifest. See the [test extension](../shell/tests/fixtures/test-game/src/extension.ts).

UI components import only from `@automataframework/shell/kit`. Use `getHost()` inside a
component to read the game and send commands. Use `class={classes.title}` or a class
defined in the component’s own style block. The shell scans its own files for Tailwind
utilities. The kit exposes its geometry helpers in Node and its Svelte components in a page.

## Paths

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
  format: 2,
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
For a graph, put `places` and `edges` inside `graph`. Give each edge an `id`, and each place an `id` and a
`position2D`. Use place ids for `from` and `to` and a positive whole number for `cost`. An edge can name a `blocker`.
Graph blockers need only `id` and `closed`. Both maps support up to 4096 places.

Open the gate with `setBlocker(blockers, 'gate', false)`. Only a change increments the shared version.
To use rules, call `registerPathActions(rules, readBlockers)` before adding rules. The callback returns
the game's current blockers for a rule event. Use `paths.block` with `{ id: 'gate', closed: false }`.

`requestRoute` stores place numbers in `walk.places`. It returns false if no route exists.
Keep calling `followRoute2D` even when it returns `'blocked'`. The walker waits for a change, then tries again.
A moving walker returns `'walking'` and checks for changes at each place before taking another step.
It returns `'arrived'` when it reaches the goal, then `'idle'` until the next request.

## Health and respawn

Keep `createLife(4, { level: 'yard', position2D: { x: 20, y: 30 } })` in `state.game.life`.
Call `hurt(simulation, state, life, 1)` for a hit and `updateLife(simulation, state, life)` once per tick. A hit gives 60 ticks
of safety. Healing starts 180 ticks after the last hit and restores one point every 60 ticks up to full health.
Use `heal(simulation, life, amount)` for immediate healing. Use `kill(simulation, state, life)` to bypass safety.

A fatal hit increments `life.deaths`. After 150 ticks, `updateLife` returns `'respawn'` once and restores
full health and safety. Move the player to `life.respawn` then. Use `keepDeaths(checkpoint, lost)` to
carry the count into a retry. For other things that take damage, use the named `health` trait.

Before adding rules, call `registerLifeActions(rules, read)`. The `read` function receives the rule event
and returns the current player's `Life`. The custom actions `life.hurt` and `life.heal` take a positive
whole `amount`. The action `life.kill` takes no parameters. Pass `from2D` to `life.hurt` or as the fifth
argument to `hurt` to point from the player toward the attacker. Use `hitMark(simulation, position2D, { defeat, sound })`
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
or `reachCheckpoint(simulation, life, levels, position2D)`. A checkpoint copies the current level and position
to `life.respawn` and marks the step for Autosave.

Call `updateLevels(simulation, state, levels)` once a tick. It starts a fade and returns the change at tick +21.
Replace the old level's things then. While `levelBusy(levels)` is true, skip movement and Use.
The fade ends at +42 and marks an Autosave if the player is alive. Doors reopen 60 ticks later.
When `updateLife` returns `'respawn'`, queue the saved position with
`requestLevel(levels, { to: life.respawn.level, position2D: life.respawn.position2D, reason: 'respawn', urgent: true })`.
An urgent change waits for the active fade and goes ahead of ordinary requests.

Keep `createSigns()` per level. Call `updateSigns(simulation, state, signs, position2D, file.signs)` each tick,
passing an empty list on departure. A sign emits feedback for 180 ticks on entry within its
`reach` (48 pixels by default). Use `"once"` for the first visit or `"always"` for every entry.
Register `registerLevelActions(rules, read)` before adding rules. Return `{ life, levels, position2D }`
from `read(event)`. The actions are `levels.change` with `to` and `arrive`, `levels.checkpoint`
without parameters and `signs.show` with `words` and optional `ticks`.

## Writing an extension module

See the [outside package example](../../tests/fixtures/external-extension)
for a module with a saved store, an action and a player preference. Declare
the store in `offers.state` and use its full name in HUD paths. The same
prefix identifies subjects for `findSubject` and `placeSubject`. See the
[tools guide](../tools/README.md#local-and-installed-modules) for discovery
and per-target exports.

## Goal chains

List a `goals` file under `content` in `automata.json`. Give each goal an `id` and a `words` message key.
Use `needs` for prerequisites and `needsAny` for alternatives. To offer a choice, put each goal's id in
the other's `closes` list. Mark side goals with `optional: true` and the last goal with `final: true`.

`openGoals(file, memory)` lists available goals in file order. Check one with `goalStatus(file, memory, id)`.
When `completeGoal(simulation, file, memory, id)` returns true, the game can fire its goal trigger with `params: { id }`.
Rules can read `goal.<id>.done` and `goal.<id>.closed` in the same saved rule memory.
Register `registerGoalActions(rules, file)` before adding rules that use `goals.complete` with an `id`.
Call `finalDone(file, memory)` to decide when to end play.

## Headless compass

List `"goals"` and `"compass"` in the manifest and import both descriptors from
`@automataframework/extensions/goals`. To guide the player to the gate and their camp,
read the rig after it resolves the current tick. This works without drawing a frame.

```ts
import { cameraFacing3D } from '@automataframework/3d/scene'
import { compassPlaces, flatPlace, pinPlace } from '@automataframework/extensions/goals'

const plane = { origin3D: { x: -20, y: 0, z: -20 }, scale: 8 }
const facing = cameraFacing3D(simulation)
const places = facing
  ? compassPlaces(facing, [
      { id: 'gate', kind: 'goal', position2D: flatPlace({ x: 10, y: 2, z: -5 }) },
      { id: 'camp', kind: 'pin', position2D: pinPlace({ x: 40, y: 16 }, plane) },
    ])
  : []
```

Supply a turning view with `faceFrom(own, { position2D, degrees })`. Degrees run clockwise from north.
The shell samples it once per drawn tick. The compass and minimap can both read that sample through
`host.facing()` or subscribe to `host.parts.facing`.

The default span is 180 degrees. Each place has a `share` from −1 (left) to 1 (right).
A mark outside the span stays at the edge with `side` set to `left` or `right`. Marks closer
than `gap` (default 0.08 in share units) share the nearest mark's place. Its `more` counts
the other marks. The four cardinal directions always keep their own places.

The extension declares `compass.turned` and supplies data for your own HUD. It draws no bar.
For pins, enable `maps` and its dependencies, list a map file and use its id in the HUD item.
`automata check` reports the line of an unknown map. Omit `map` and `plane` for goals alone.

```json
{
  "type": "compass",
  "id": "direction",
  "where": "top",
  "map": "town",
  "plane": { "origin3D": { "x": -20, "y": 0, "z": -20 }, "scale": 8 }
}
```

## Items and equipment

List an `items` file under `content` in `automata.json`. Give each item a kind, a name, an icon and a
positive whole-number `stack`. Use `itemOf(file, id)` for the definition and `heldItems(file, memory, kind)`
for the player's items in file order. Omit `kind` to include all kinds.

`giveItem(file, memory, id, count)` returns how many fit in the stack. `takeItem` takes the whole count or
returns false. Both default to one. Taking the last copy of a worn item removes its stat bonuses.
`useItem(simulation, file, memory, id)` equips an item with a slot or uses one with `use`. Set `use.spends` to true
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
and `statCount` returns null. Call `earn(simulation, file, memory, id)` or register `stats.earn` with
`registerStatActions(rules, file)`. The first call sets `achievement.<id>` and queues an
`achievementEarned` notice. A repeated call returns false. Check the flag with `earned`.

Import `goalsUi` from `@automataframework/extensions/ui/goals` and `mapsUi` from
`@automataframework/extensions/ui/maps`. Pass them in `ui` alongside the headless
`extensions: [life, levels, paths, goals, maps]`. The HUD reads the player's rule memory.
The Map tab lists only discovered places from the legend. Drag to pan, zoom or find the player. Choose an empty spot to add
a pin, choose a pin to remove it, or choose an open gate and confirm travel. Legend filters last for the
page session. Pins live in rule memory and follow saves. The preview's `/map/` route demonstrates both HUD items.

Choose a place or point and press **Set waypoint** to follow it on both maps. **Clear waypoint**
returns the dashed line and minimap edge arrow to the tracked goal. With `routes`, the line follows
the shortest path between the nearest open cells or graph places. Without a path it runs straight
to the target. Set `--map-route` and `--map-route-under` to change the line and its backing.

Each map stores one waypoint in rule memory, including saves and replays. Use
`setWaypoint(file, memory, position2D)`, `mapWaypoint(file, memory)` and `clearWaypoint(file, memory)`
from `@automataframework/extensions/maps`. Player commands are `map.waypoint` with `{ map, x, y }`
and `map.unwaypoint` with `{ map }`.

A format 3 [map](../../docs/examples/map.json) can use a picture or name a drawing source.
Use `routes` to link travel to a paths file independently of the drawing. Each place names a legend
entry. Give the entry an image in `icon`, a built-in name from `glyphNames` in `glyph`, or just a label.
A label alone gives the place a pin. Both views label each room at its area-weighted centre and show
doors, checkpoints and signs from the `places` file named by `map.level` or the current level.
Set `markers.rooms` or `markers.places` to `false` to hide either automatic layer.

Call `marker(simulation, { kind: 'entity', id: 'guide', glyph: 'person', position2D })` each tick to
track a guide. An entity without a known glyph appears as a dot. Use `kind: 'waypoint'` for a ringed
diamond. Give a marker a translated `label` key for its Map button. The minimap opens the Map tab.

The minimap keeps the player marker centred. Set `range` to the distance from the player to the side
edge in map units. It defaults to one sixth of the map’s longer side. North stays up unless the HUD
item sets `heading: 'player'`, which turns the map and marks north on its rim. Without `faceFrom`,
the cone appears after the player moves at least one map unit and follows the last such move.

The Map tab’s **Rotate minimap** button saves the choice across visits. The shell setting
`minimapHeading` starts at 0 for the game’s default. Set it to 1 for north up or 2 for player up.

A picture needs `bounds2D` with an origin and positive dimensions unless a source supplies its extent.

Call `resolveMap(content, item, level)` with the loaded files and the current level id. It uses
`item.map` first, then a map for that level. Without either, the legend and places are empty.
A picture takes precedence over a named source. Without either, the resolver looks for
`mapGeometry`, `sectors3D`, `scene2D`, `tilemap2D`, then `paths`. In the first kind it finds, it uses
the level id or the only file. If several files remain, read `diagnostic` and set an explicit source.

The [lobby plan](../../docs/examples/mapGeometry.json) stores a room in metres. Each floor has
a lower height `from` and an exclusive upper height `to`. Bands may touch.

Set `fog` to `{ "mode": "radius", "radius": 100 }` to reveal nearby ground in map units, or
`{ "mode": "room" }` to reveal each room when the player enters a floor area with that room id.
Pass the geometry to `updateMap(simulation, file, memory, position2D, geometry)` each tick.
For several floors, pass `{ ...position2D, height: position3D.y }` as the fourth argument.
Omitting height selects the lowest floor. Omitting geometry leaves fog unchanged.

Exploration lives in rule memory and survives saves and replays. Both map views mask terrain,
pictures, room labels and places. Navigation stays visible. The [map example](../../packages/shell/tests/lib/map.ts)
uses radius fog. Walk right to reveal the street.

For a custom renderer, call `revealFog(file, memory, geometry, position2D)` to update exploration alone.
Use `fogGrid(file.bounds2D ?? geometry.bounds2D, radius)` and `revealedRows(file.id, memory, floor.id, grid)`
for merged rectangles, or `revealedRooms(file.id, memory, floor)` for outlines and holes grouped by area.

Call `updateMap(simulation, file, memory, position2D)` each tick to discover places within reach. Use `findPlace`
to reveal one explicitly. Read discoveries with `placeFound` and pins with `mapPins`. A map holds
eight pins. `pinMap` returns the first free slot or null. `unpinMap` releases a slot.

Register `registerMapActions(rules, maps, read)` before adding rules. Return the player's `life` and
`levels` from `read(event)`. Players may send `map.pin`, `map.unpin` and `map.travel`. Only a rule
can send `map.find`. Travel checks discovery and the destination's conditions, then requests the
level change if the player is alive and no change is queued or running. For cross-file checks during registration,
pass a set of item ids after the stats file or `{ paths, places }` after the map reader. Include arrays keyed by
source kind when a map names other files, such as `mapGeometry`.

Call `marker(simulation, { kind: 'goal', position2D })` or use `'player'` each tick. The latest tick holds up to 16
markers. Call `listenFrom2D(renderer, position2D, width)` at the camera centre and pass `position2D` to `playSound`.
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

## Dialogue

List `"talk"` in the manifest and pass `talk` to the loader for files of kind `dialogue`.
You can also build cards directly in code.

```ts
import { createRuleManager, createRuleMemory } from '@automataframework/core'
import { createTalker, createTalks, talkHolds, type Talks } from '@automataframework/extensions/talk'

const manager = createRuleManager<Talks>()
const talker = createTalker(manager, [{
  format: 1, kind: 'dialogue', id: 'dock',
  cards: [{ id: 'hello', about: 'boat', lines: [{ speaker: 'guide', words: 'welcome' }] }],
}])
talker.registerActions(event => event.subject!)
const init = () => ({ talks: createTalks(), memory: createRuleMemory() })
```

Use `holds: (state, player) => talkHolds(state.game.talks, player)` in the game.
Pass the talks as the rule subject. Call `talker.update` for each player each tick.
Rules can start a conversation with `talk.start`, open a specific card with `talk.open`,
or speak outside the box with `talk.say`. Only `talk.next` and `talk.choose` accept
player commands. Choice indices start at zero. The shared log keeps the latest 300 entries.

## Sequences

List `"talk"`, `"paths"` and `"sequences"` in `automata.json` and pass those extensions to the
loader. A file of kind `sequence` plays its steps in order. This example waits one second at
60 ticks per second, then sets `sequence.depart.done`.

```ts
import { createRuleManager, createRuleMemory } from '@automataframework/core'
import { createSequencer, createSequences, sequenceHolds } from '@automataframework/extensions/sequences'

const manager = createRuleManager()
const runner = createSequencer(manager, [{
  format: 1, kind: 'sequence', id: 'depart', skippable: true,
  steps: [{ type: 'wait', ticks: 60 }],
}])
const game = { sequences: createSequences(), memory: createRuleMemory() }
runner.registerActions(() => game.sequences)
runner.start({ tick: 0 }, game.sequences, 'depart', { player: 0 })
const held = sequenceHolds(game.sequences, 0)
runner.update(simulation, { tick: 0 }, game.sequences, () => ({ memory: game.memory }))
```

Keep the runs in saved game state. Call `update` each tick and use `sequenceHolds` in the game's
`holds` hook. Omit the player to hold everyone. Rules can use `sequences.start`, `sequences.running`
and `sequences.skip`. Only skip accepts a player command.

Supply a walker for `move` and a talker and talks for `say`. A card requires a player decision
and prevents skipping. For `give`, list `items` and register its actions. Register each named
`call` before starting and provide a `finish` function for effects a skip must preserve.

## Journal, tips and difficulty

List each extension you use in `automata.json` and pass the matching exports from
`@automataframework/extensions/journal`, `/tips` or `/difficulty` to `loadGame`.

- Register `registerJournalActions(manager, [found])` for `journal.find` with `{ found: found.id, id: 'shell' }`.
  The first find queues a notice. Read `foundThings(found, memory)` in file order and `foundCount(found, memory)`.
  A Select tab can use `{ "type": "journal", "id": "book", "found": "beach", "talk": true }`.
- Register `registerTipActions(manager, [hints], { actions: ['use'] })` for `tips.show` with
  `{ tips: hints.id, id: 'talk' }`. Include `{button}` in the message for a tip with an action.
  Code-only games can pass a `messages` map alongside `actions` to check the text at registration.
- Register `registerDifficultyActions(manager, levels)` and send
  `{ name: 'difficulty.set', params: { level: 'hard' } }` through player commands.
  List levels from easiest to hardest. The default has quality zero, including in old saves.

For a code-only game, these helpers take the same objects as the content files.

```ts
import { createRuleMemory } from '@automataframework/core'
import { showTip, type TipsFile } from '@automataframework/extensions/tips'

const hints: TipsFile = { format: 1, kind: 'tips', id: 'help', tips: [{ id: 'rest', words: 'takeASeat' }] }
const memory = createRuleMemory()
showTip(simulation, hints, memory, 'rest', { tick: 5 })
```

### Let players look back

List the extensions in the manifest and give the shell their UI entries.

```ts
import { startGame } from '@automataframework/shell'
import { goals } from '@automataframework/extensions/goals'
import { journal } from '@automataframework/extensions/journal'
import { tips } from '@automataframework/extensions/tips'
import { journalUi } from '@automataframework/extensions/ui/journal'
import { tipsUi } from '@automataframework/extensions/ui/tips'

startGame(game, { extensions: [journal, goals, tips], ui: [journalUi, tipsUi] })
```

Add this tab to the Select file, using your own content IDs.

```json
{ "type": "journal", "id": "book", "goals": "tasks", "found": "notes", "talk": true, "tips": "lessons" }
```

Leave out a key to hide that section. Leave out the tab to hide the Journal.
Write `{button}` in a tip with an action. The prompt and Journal use the current binding.
See the [playable test game](../shell/tests/fixtures/test-game/src/journal.ts) and its
[Select file and journeys](../shell/tests/journeys/journal.spec.ts).

## Inventory and equipment

```ts
import { startGame } from '@automataframework/shell'
import { items, registerItemActions } from '@automataframework/extensions/items'
import { itemsUi } from '@automataframework/extensions/ui/items'

registerItemActions(manager, pack)
startGame(game, { extensions: [items], ui: [itemsUi] })
```

List `items` in the manifest and use `commandRunner` with the same manager and rule memory.
Point the play screen’s `select` at a Select file. Its `inventory` and `equipment` tabs each name
the pack in `items`. Set `wheel.items` to that pack and optionally limit `wheel.kinds`.
The wheel offers the first eight matching held items in file order.
Inventory closes the detail card when the last copy leaves the pack, including after an online update.
Select an equipment slot to compare each candidate with the current stats before swapping.

### Difficulty in Settings

```ts
import { startGame } from '@automataframework/shell'
import { difficulty } from '@automataframework/extensions/difficulty'
import { difficultyUi } from '@automataframework/extensions/ui/difficulty'

startGame(game, { extensions: [difficulty], ui: [difficultyUi] })
```

List `difficulty` in the manifest's extensions and set the page's `difficulty` to the file id.
Point `ruleMemory` at the memory used by your command handler (default `game.rules`).
Add `{ "type": "list", "from": "difficulty" }` to the settings screen.
Use `registerDifficultyActions` with your rule manager, or call `setDifficulty` for
`difficulty.set` as in the [example game](../shell/tests/fixtures/test-game/src/game.ts).
Read the level with `difficultyOf(file, memory)` when applying the game's rules.

## Skills, Stats, shops and crafting

```ts
import { startGame } from '@automataframework/shell'
import { items } from '@automataframework/extensions/items'
import { skills } from '@automataframework/extensions/skills'
import { stats } from '@automataframework/extensions/stats'
import { trade } from '@automataframework/extensions/trade'
import { skillsUi } from '@automataframework/extensions/ui/skills'
import { statsUi } from '@automataframework/extensions/ui/stats'
import { tradeUi } from '@automataframework/extensions/ui/trade'

startGame(game, { extensions: [items, skills, stats, trade], ui: [skillsUi, statsUi, tradeUi] })
```

Point the Select tabs at the skills and stats files. Register the skill, stat, shop and recipe
actions on the game’s rule manager. Use a repeatable rule for each visit to a shop or workbench.
Its `shop.open` or `recipes.open` action takes the file id. The local game pauses while the screen
is open. Send player commands to the same manager so the next tick records purchases and unlocks.
See the [example files](../shell/tests/lib/market.ts) and [game](../shell/tests/fixtures/test-game/src/game.ts).

## Multi-storey floor plans

Use `geometryOfSectors` to read a `sectors3D` plan. In the [tower](../../docs/examples/navigation3D.json),
the hall and landing share a floor. The roof starts at five metres. Open passages and steps leave
gaps in the walls.

```ts
import { floorAt, geometryOfSectors } from '@automataframework/extensions/maps'

const plan = await fetch('/content/tower.json').then((response) => response.json())
const tower = geometryOfSectors(plan)
const landing = floorAt(tower.floors, 2.5)
const roof = floorAt(tower.floors, 5)
```

At bake time, `geometryOfNavigation(file)` projects the navigation mesh onto the XZ plane and
keeps only the perimeter of each floor. Both readers use `sliceFloors(items)` to group spans
with a common height. Each item has an `id`, a `low` and a `high`. Each returned `FloorBand`
includes its items and runs from `from` up to but excluding `to`.
