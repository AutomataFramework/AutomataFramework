# @automataframework/core

What a game's `update` uses: the tick, input, content files and their schemas. It runs in plain Node, with no
drawing and no clock, so the same inputs always give the same game. Formats may change.

## Keep game state in a simulation

Declare a key with `sharedAtom` for one value, `sharedMap` for a record, or `sharedDeepMap` for a nested record.
Register the key in `defineGame`. Every simulation starts with its own copy.

```ts
import { defineGame, sharedDeepMap } from '@automataframework/core'

const yard = sharedDeepMap('yard', { player: { x: 0, y: 0 } })
export const game = defineGame({
  shared: [yard],
  systems: {
    onTick: [(simulation) => {
      const store = simulation.shared(yard)
      store.setKey('player.x', store.get().player.x + 2)
    }],
  },
})
```

Read the current value with `get()`. Write through `set` or `setKey`. Pass the player directly to a draw call
so the renderer can follow its path between ticks. Use entities for a moving list.
A save keeps the value at `game.yard`. Use `sharedComputed` for values derived from other stores that
you can calculate again after loading. The HUD hears changes after a frame. Use events and observers
for rules that must run during a tick.

## Reading input in `update`

A game names its actions in its controls file (`config/controls.json`). Each tick system receives the simulation and asks about actions by name.

- `isDown(simulation, 'jump')`: the action is held this tick.
- `wasPressed(simulation, 'jump')`: the action went down this tick, and only this tick.
- `stick(simulation, 'move')`: a stick's push, `[x, y]`, each from -1 to 1.
- `takePress(simulation, 'jump')`: true once per press, when the game can act on it. See below.
- `heldTicks(simulation, 'use')`: how many ticks the action has been down: 0 while up and on the tick it went down.

Each takes the player as a last number, from 0 for player 1: `isDown(simulation, 'jump', 1)` is player 2's.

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

| `axis` | Key order | `stick(simulation, 'move')` |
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
Each tick, `state.players` lists the players present in id order. Read `playersJoined(simulation)` and `playersLeft(simulation)` for the
ids that changed on this tick. Use the id to read input even when an earlier place is empty.

Pass a list of seats to the browser reader as `readInputs(controls, bindings, environment, seats)`. For example,
`[{ pad: 2 }, null, { keys: 0, mouse: true }]` gives the first player pad 2 and the third the first key set and mouse.
Edit the list in place between ticks. A null seat sends `{ down: [], sticks: {}, away: true }`. A missing input
means the player is here and idle. Recordings keep the starting places and all later changes.

Use `popup(simulation, 'foundKey', { player: 2 })` to address the third player or `popup(simulation, 'foundKey')` for everyone.
Read the queue once with `takePopupDetails(simulation)` for the words and player ids or `takePopups(simulation)` for just the words.

### Online rollback

Keep everything the rules read in the saved state or in the tick's inputs. A correction can run the same tick
again. Use the seeded dice and the framework's effect queues. Keep clocks, device reads and network traffic in the
driver.

```ts
import { createRollbackSession } from '@automataframework/core'
const match = createRollbackSession(game, { players: 2, seed: 7 }, {
  place: 0,
  context: host,
  send: (packet) => relay({ type: 'inputs', ...packet }),
  hash: ({ tick, hash }) => compare(tick, hash),
  effects: ({ tick, sounds, buzzes, popups, cues, feedback }) => present(tick, sounds, buzzes, popups, cues, feedback),
})

// Once per fixed step
for (const message of arrivals) match.receive(message)
match.advance(readMyInput)
```

Each match needs its own simulation host. Pass the one that `loadGame(read, host)` filled or let the session create one
with `createSimulationHost()`. Call `drawFrame(game, match.state)` to draw and `match.context.destroy()` when done.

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
import { takePress, type Game } from '@automataframework/core'

type Jumper = { grounded: boolean; speed: number }
const update: Game<Jumper>['update'] = (state, _inputs, simulation) => {
  // Asked only on the ground: a press up to the early time before landing still jumps, once.
  if (state.game.grounded && takePress(simulation, 'jump')) state.game.speed = -4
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
optional `into` to write it in: give it only a vector you own, such as a local, a trait's own field or one in
`state.game`.

```ts
const chest = { x: 100, y: 40 }
state.game.place = moveToward2D(state.game.place, chest, 2) // 2 pixels closer, never past it
const close = distance2D(state.game.place, chest) < 8
const nearest = nearestIndex2D(state.game.place, [chest, { x: 10, y: 10 }]) // 1, the nearer: -1 for none
```

### Timers and cooldowns (Update Method: counted in ticks)

A timer is one number, the tick it ends at, kept in the game's state, so saves and replays keep it. A cooldown is the
same timer. `ticksPerSecond` is 60; `ticksFromSeconds` and `secondsFromTicks` turn one into the other.

```ts
if (wasPressed(simulation, 'dash') && timerDone(simulation, state.game.dashReady))
  state.game.dashReady = timerAfter(simulation, ticksFromSeconds(2))
const bar = timerShare(simulation, state.game.dashReady, ticksFromSeconds(2)) // 0 just used, 1 ready
const left = timerLeft(simulation, state.game.dashReady) // ticks to wait, never under 0
```

### Dice: `randomInteger`, `randomPick`, `chance`

No pattern of their own: each is a plain sum over the game's one seeded `random`, rolled exactly once, so a saved
game keeps its dice.

```ts
const x = randomInteger(state, 0, 320) // 0 to 320, both included
const prize = randomPick(state, ['star', 'heart', 'coin'])
if (chance(simulation, 0.25)) state.game.lucky = true
```

### A state machine (State, with a pushdown stack, parents and two machines side by side)

The stack is the game's own list of state names, kept in its state, so a save holds it. `push` pauses the state
under it, `pop` gives it back (never the last one), `replace` swaps the top, `popTo` goes back down to a state. A
state's `update` runs after its parents'; `handle` passes an event up to the parents until one takes it; `isIn` is
true for the top and its parents. Two machines with two stacks on one thing (how it moves, what it holds) run side
by side.

```ts
const hero = stateMachine({ ground: {}, standing: { parent: 'ground' }, opening: { enter: () => playSound(simulation, 'creak') } })
const stack = [...state.game.stack] // a copy, changed in place by the machine, then written back
if (wasPressed(simulation, 'use') && hero.isIn(stack, 'ground')) hero.push(stack, 'opening', state)
hero.update(stack, state)
state.game.stack = stack
```

### Things you can use: `hint` and `nextLit` (Event Queue, as `popup`)

Each tick, for each thing in reach (the nearest first), a game asks for a button per action with `hint`; the shell
draws the thing's marker and the buttons by the thumb. A game names two controls, `use` and `next` (each with
`"touch": false` in its controls file: on touch the buttons are theirs). It keeps which button is lit in its state:
`nextLit` moves it on a tap of `next`, and jumps to the next thing when `next` is held.

```ts
const chest = { x: 160, y: 90 }
hint(simulation, { label: 'open', at: chest, thing: 'chest', hold: heldTicks(simulation, 'use') / ticksPerSecond, lit: state.game.lit === 0 })
hint(simulation, { label: 'kick', at: chest, thing: 'chest', lit: state.game.lit === 1 })
hint(simulation, { label: 'look', at: chest, thing: 'chest', lit: state.game.lit === 2 })
state.game.lit = nextLit(state.game.lit, [3], wasPressed(simulation, 'next'), heldTicks(simulation, 'next'))
```

On touch, Open sits closest to the thumb. Tap **…** to switch from Open and Kick to Look, then
tap it again to return. Where only one action fits, **…** advances one action at a time.

### Game rules (Registry, Specification and Command)

Keep `memory: createRuleMemory()` in the game's initial state. Register triggers before adding rules.
A `rules` file in `public/content/` holds an array of rules with `id`, `trigger`, `when` and `then`.
Use `addRule` for a rule in code. More conditions win, then higher priority, then earlier registration.
Rules fire once unless `repeat` is `always` or `cooldown` with a positive `cooldownTicks`.

To fire rules from an event, register it with `rules.registerTrigger(doorSlam)`. Then add
`...rules.observers((simulation) => simulation.game.memory)` to `observers` in `defineGame`. Rules can name
a built-in event such as `hit` without registering it. `automata check` reports a trigger that nothing fires.

Create `const rules = createRuleManager()` once. Call `rules.registerTrigger('pickup')`, then
`rules.addRules(content<RulesFile>('gates'))` after loading the file. The rules write to
the memory in place.

```ts
const { memory } = state.game
addItem(memory, 'key')
rules.fire(simulation, memory, 'pickup', { tick: state.tick })
```

Use `setFlag` and `addQuality` for flags and numbers. Like `addItem` and `fire`, they write in place.
The Rules tab in `?debug` shows the last 20 firings. Call `clearFiredRules()` in `init` for a fresh list.

Pass a Zod schema or field shape as the third argument to `registerAction(name, run, params)` before adding rules.
`addRules` validates the entire batch before installing it. `frameworkActionParams` lists the schemas for
framework actions. Use `rules.test(memory, conditions, { tick: state.tick })` to check conditions without firing.

## Scenes, tweens and timelines

A scene is a part of a game that starts and stops, such as a shop, a storm or a talk. List each one in `scenes`,
then start it by name. Any number can run side by side, and one scene can run twice.

```ts
import { type SceneDefinition, defineGame, startScene, pauseScene, stopScene } from '@automataframework/core'
const storm: SceneDefinition = {
  name: 'storm',
  start: (simulation) => void simulation.spawn(cloud),
  update: (simulation, scene) => {}, // each tick while it runs and is not paused
}
export const game = defineGame({ traits: [cloud], scenes: [storm] })

const id = startScene(simulation, 'storm', { data: { strength: 2 } })
pauseScene(simulation, id, true)
stopScene(simulation, id) // removes every entity the scene made
```

A change that a system asks for happens at the end of the tick. `state.scenes` lists the running scenes in the order
they started. `Events.sceneStarted` and `Events.sceneStopped` tell the rest of the game.

`startTween` moves one number over some ticks. The number is in a shared thing of the game or in a trait of an entity.

```ts
import { startTween, startTimeline } from '@automataframework/core'
startTween(simulation, { target: { game: ['door', 'y'] }, from: 0, to: 40, ticks: 30, ease: 'inOutQuad' })
startTimeline(simulation, {
  tracks: [
    { at: 0, tween: { target: { entity: lamp, trait: 'light', field: 'power' }, from: 0, to: 1, ticks: 20, ease: 'linear' } },
  ],
  markers: [{ at: 20, name: 'lit' }],
})
```

Set `repeat: { times: 2, mirror: true }` to play twice more, with every second play backwards. `Events.tweenFinished`
gives the id of a tween that ended, and `Events.timelineMarker` gives the marker of a timeline. `stopTween` stops
either one where it is. Two tweens cannot move the same number at the same time.

Scenes and tweens are part of a save, and a rollback plays them again. While none runs, the state holds nothing of them.

## Starting again and cleaning up

`restartSimulation(simulation, start)` ends a run and starts another in the same world. `simulation.shutdown()` only
ends it. `simulation.destroy()` also gives back the world, and at most 16 can be open at once. A development build warns
at 12 and names who holds each one. Give a host of your own a name for that list with `createSimulationHost('minimap')`.

Call `renderer.shutdown()` between two runs. It forgets what the last run showed and keeps what is loaded. Call
`renderer.destroy()` when you are done with it. The shell does all of this for you.

In a test or a Node script, `using simulation = createSimulation(plan, content, start)` destroys it at the end of the
block. Use `try` and `finally` in code for a browser, because older versions of Safari cannot read `using`.

## Feedback and reach

In an update, call `shake(simulation, 0.5)`, `hitFlash(simulation, 0.5)` or `rumble(simulation, 0.5)`. Rumble defaults to 200 ms. A rule can
request the same effect with `{ "type": "rumble", "strength": 0.5 }`. Strength runs from 0 to 1.
For timed effects, use `fade(simulation, at, out, hold, durationIn)`, `signpost(simulation, words, at, ticks)` or `death(simulation, at, ticks)`,
where `at` is the current tick. You can also pass a `Feedback` object to `feedback`.
`takeFeedback(simulation)` drains the newest 64 requests in order. They never enter the state hash.

A `tip` request carries its ID, message key in `words`, tick in `at` and optional control action and player.
Keep the game's rule memory in the save so the tips extension can remember which tips it showed.

Start with `target = { id: null, until: 0 }` and save the result of
`pickTarget(state, target, from, facing, things)` each tick. The default reach is 48 game units.
A thing within 45 degrees of the facing direction wins, then the nearest, then the lowest id.
The pick holds for 12 ticks while in reach. Set `until` to `state.tick + 60` for a manual choice.

`distanceSquared2D(one, two)` compares positions without a square root.
`pullPickup2D(pickup, player, { pullReach: 48, takeReach: 4, speed: 2 })` moves the pickup in place.
Remove it when the result is `'taken'` so the game awards it once.

## Content files and their kinds

A game's numbers, colours and levels live in plain JSON files under `public/`, each listed in `automata.json` with its
`id`, `kind` and `path`. Every file starts with `format`, `id`, `uid` and `kind`. A game writes the shape of its own
kind as a plain JSON Schema file under `content/kinds/` and lists it by name:
`"kinds": { "level": "content/kinds/level.json" }`. Leave those four lines out of the schema: every file has them, and
they are checked apart. The keywords read are `type` (with `integer`), `properties`,
`required`, `additionalProperties`, `items`, `minimum`, `maximum`, `minLength`, `maxLength`, `minItems`, `maxItems`,
`pattern`, `enum`, `const`, `default`, `description`, `examples` and `x-automata` (`$schema` and `title` are notes); a
schema that uses another is a mistake. The first entry of `examples` is shown in a mistake's fix ("Write it like 4, with no quotes."), so give
one. `loadGame` and `automata check` check each file the same way (`checkFile`), and name every mistake in plain words
with its file and line.

`x-automata` says how a tool shows a field: `{ "label": "Speed", "unit": "metrePerSecond", "step": 0.5 }`. In a Zod
schema, `field(schema, note)` writes the same note. Call it last, because a later `.optional()` or `.default()` makes a
schema without it. A note may list buttons in `actions`. Each has an `id`, a `label` and either `tool` (the name of a
command) or `set` (values to write).

Use `fieldActionsAt(schema, value, path)` to find the buttons on a field. To list actions and component names
across all branches of a schema, use `inspectorFields(schema)`. Call `fieldActionOps(files, key, path, action)`
to plan one press. Each path in `set` starts at the object holding the field. Omit `to` to remove a key.
Apply all returned ops together with `applyTransaction`. The planner records each previous value, including
changes from earlier ops in the same press. A tool button returns an empty list.

A kind written in code with `kind({ name, format, path, schema, upgrades })` reads older files forward. `upgrades[1]`
takes format 1 data and returns format 2 data. The file on disk stays as it is, and a file with a newer `format` is
refused. `contentValue(kind, data)` reads a value written in code the same way.

Every record in a list has an `id` of its own, so a tool can name it after the list changes. A step gives older records
theirs: `upgrades: { 1: changeFields({ lines: withIds('line') }) }` names them `line-1`, `line-2` and so on.

A `uid` is the lasting name of a file. It stays when the file is moved or its `id` changes, and nobody edits it. The
row of the file in `automata.json` holds the same one. Leave it out of a new file. `automata check --write` saves older
files in the newest formats and gives each file its `uid`: `firstUid(kind, id)`, or the next one of `newUid` when that
is taken. Two machines write the same bytes, and a second run changes nothing. Language files in `messages/` have no `uid`.

Every content file has one standard form, so one changed field is one changed line. `writeContent(kind, value)` gives
that text: fields in the order of the schema, the keys of a record sorted, a list of numbers on one line, and a block of
32 by 32 tiles as 32 lines. A field that equals its schema default is left out, except inside `overrides`. A field the
schema does not know is kept. `canonicalFiles(texts, kinds)` does this for a whole game in memory and returns the files
whose text changes. It leaves out a file with a mistake or of an unknown kind. `contentHash(kind, value)` is the hash of what a file says, so its layout never changes the hash.

Files leave defaults out, so a changed default changes every file that relied on it. Give the kind a new `format` with a
step that writes the old value down.

`overrides` in `automata.json` replaces whole settings while a tag holds, such as
`{ "touch": { "size": [320, 180] }, "debug": { "start": "play" } }`. `builtInTags` lists the tags: `web`, `itch`, `ruken`,
`wavedash`, `desktop` and `mobile` for a target, `touch` for a device whose first way of input is touch, and `debug` for
a game on the development server. `startGame` applies the last two. The [export command](../tools/README.md#export-a-game)
applies target tags followed by the game’s own tags. `applyOverrides(manifest, tags)` gives the manifest with the settings of those tags,
and a later tag wins. A tag can replace `name`, `size`, `look3D`, `grows`, `orientations`, `fullscreen`, `languages` and
`start`. No tick reads any of them, so a tag never changes a play.

`direction` says which languages are written from right to left, such as `{ "ar": "rtl" }`. `extensionTargets` says what
to do with an extension for one export target, `strip` or `refuse`. It is checked, and later versions will use it.

`messages/notes.json`, or `messages/<area>/notes.json`, holds what a translator must know about the texts beyond their
words. It is a file of the kind `messageNotes`: `texts` gives a text its `context` (which meaning it has) and `plurals`
(the name of the value that it counts). `pluralCategories('ar')` lists the plural forms that a language needs. The list is
the same in every version of Node and Bun.

`automata check` compares every text in an area across the listed languages, including names such as
`{player}` in variant text. With `"coins": { "plurals": "count" }` in the notes, English needs
`count=one` and `count=other` in the variants' `match` maps. French may also include `count=many`.
Only `zero`, `one`, `two`, `few`, `many` and `other` are plural categories.

A [palette](../../docs/examples/palette.json) holds a nonempty list of `#rrggbb` colours. To check
pixels against a listed palette, read the file with `contentValue(coreKinds.palette, file)` and pass
its `colours` array as the `palette` option of `checkPixelArt`.

A changed file is taken live with `replaceContent(id, text, host)`: when it passes, `content(host, id)` gives the new value and the
game hears `Events.contentReloaded` once with the ids that changed, between two steps; when it fails, nothing changes.
Put `observe(Events.contentReloaded, (simulation, { ids }) => {})` in `observers` to place things where the file now
says. The game's `reload` group of systems runs right after it. Keep what is in play (where the player is, what they
caught) and change only what the file changed. A file may name an
`"episode"`; loaded with `{ later: true }`, it is read by `loadEpisode` when that episode is played, once.

## Load assets between ticks

Create one `AssetServer` for the host. Pass the manifest and a reader that returns bytes. A listed id
uses its manifest path. Other names are paths. JSON files decode to values and other files stay as
bytes unless you register a loader with `assets.add(loader)`. A loader can load dependencies through
its context and stop work when its signal aborts.

```ts
import { createAssetServer } from '@automataframework/core'
const assets = createAssetServer({
  manifest,
  async read(path, signal) {
    const response = await fetch(path, { signal })
    if (!response.ok) throw Error('Missing ' + path)
    return new Uint8Array(await response.arrayBuffer())
  },
})
const bell = assets.load<Uint8Array>('bell')
const { sound } = await assets.loadGroup('gate', { sound: bell })
```

Each `load` owns one reference. Repeated loads share a handle. Use `ready` to await one value or
check `state` before `get`. The function returned by `onProgress` stops reports. A failed group returns
its references automatically. After using a successful group, call `assets.release(bell)` for each
handle you acquired. Call `assets.destroy()` when closing the host.

In a tick, call `requestLoad(simulation, id)`. The host prepares the replacement and activates it only
after confirmation. See [portals](../worlds/README.md#link-two-environments) for a complete pairing.

## Editing content

An edit is an op on one file. It names the place and carries what was there before, so it can be undone without a
history, and an edit of a value that somebody else changed is found.

```ts
import { applyTransaction } from '@automataframework/core'
const faster = { op: 'set' as const, file: 'content/yard.json', path: ['speed'], from: 1, to: 2 }
const applied = applyTransaction(files, { id, base: 0, author: 'ann', label: 'Go faster', ops: [faster] }, kinds)
```

| Op | What it does |
| --- | --- |
| `set` | Changes one field. With no `from` the field was not there, and with no `to` it goes away. |
| `insert`, `remove`, `move` | Change a list of things with ids. A thing is found by its id, as in `path: ['objects', { id: 'coin' }]`. |
| `setCells` | Changes some numbers of a long list, such as the tiles of a map. |
| `createFile`, `deleteFile`, `renameFile` | Change the files of the game. List a new file in `automata.json` in the same transaction. |

`files` is a map from the key of a file to its value, in the standard form. A key is the path below `public/`, or one
that starts with `messages/`. `projectKinds(kinds, own)` gives the kinds to check with. All ops of a transaction happen,
or none, and the result is checked once at the end. `applied.ops` is what was really done. Store that, because
`invertTransaction` of it undoes the edit exactly. A refused edit gives `conflicts`, each with a reason.

To edit one [lamp](../3d/README.md#share-a-prefab), use a path such as
`['objects', { id: 'east/bulb' }, 'position3D', 'y']`. The `from` value is the stored override.
Omit `from` for the first edit. An explicit `to` pins the field even when it equals the default.
Omit `to` to let the bulb follow the prefab again.

To apply the height to both lamps, send these two ops in one transaction and store `applied.ops` for undo.

```ts
const ops = [
  { op: 'set', file: 'content/lamp.json', path: ['objects', { id: 'bulb' }, 'position3D', 'y'], from: 2, to: 3 },
  { op: 'set', file: 'content/yard.json', path: ['objects', { id: 'east/bulb' }, 'position3D', 'y'], from: 3 },
]
```

- `diffFiles(before, after)` gives the ops that lead from one set of files to another.
- `rebase(local, remote, files)` puts your edits on top of those of others. `files` must be the state after theirs. An
  edit of a place that they changed too comes back as a conflict, and is never written over theirs.
- `commitTransaction(log, transaction, kinds, time)` applies an edit and adds it to a log. An id that the log knows
  changes nothing. `revertGroup(history, group, files, kinds)` makes one transaction that undoes a whole group.

### References and safe renames

Mark an id with `field(z.string(), { label: 'Destination', reference: 'places' })`. The loader and
`checkProject(files, kinds)` check that field against the same targets. A kind can add derived links with
`moreReferences(value)` and check rules such as arrival doors with `check(value, project)`. The project view
looks up a key by kind and id with `find` and a file by key with `file`. Pass extra checks or asset sizes by
path in the third argument to `checkProject`. All of these checks work in a browser.

`referenceGraph(files, kinds, sourceFiles)` returns the ids, references, missing targets and lines of code that
mention ids in file and line order. The optional source map holds text by path. With `automata.json` present,
an unlisted file stays in the graph for repairs, but cannot satisfy a reference or a `find` lookup. Without a
manifest, all supplied nodes are available. For example, to rename the starter's menu screen, call
`renameOps(files, graph, 'screen', 'menu', 'home')`. Apply the resulting ops together with `applyTransaction`.
The screen keeps its `uid`. Only a filename that follows its id changes.

`uidIndex(files)` lists duplicate identities. `repairOps(files, graph)` plans a single edit for changes made
outside the tools. A manifest row takes precedence over an unlisted copy. For a tie the earlier key in plain
text order keeps the id and uid. For assets, give `repairOps` a third argument mapping paths to
`{ bytes, sha256 }`. A missing file moves only when one path matches the digest.

### While a game runs

`swapContent(simulation, next)` gives a running game new content between two ticks. Before the first tick there is
nothing to keep, so the run starts again from the new content with the same seed. In a pause, use
`swapPaused(renderer, simulation, next)`. It draws the new content and leaves the simulation as it is. The next tick
starts with one swap to the last content you gave. `stopSimulation(simulation)` goes back to tick 0 of the last run and
reads the content as it is now.

`recordPlay` gives an `edit(transaction)` beside `push`. The play keeps each edit with its tick in `edits`, and
`replayPlay` makes the same edits at the same ticks.

## Filling the screen: `size` and `grows`

`size` in `automata.json` is the part of the world always seen: whole on every screen, as big as it fits, kept
clear of a notch and of the shell's bars. A screen of another shape shows more of the world around it, which way
`grows` says: `"both"` (the default when left out), `"wider"`, `"taller"` or `"none"` (one fixed screen, such as a
puzzle). Where a game does not grow, the room around it is a soft, darker copy of its own picture; it is never
stretched and never black bars.

The view is for drawing only. `view2D(renderer)` (from `@automataframework/2d`) says how much of the world a screen shows, so
`onPrepare` can paint the background and ground across all of it. A game's `update` never reads it, nor `screenSize(renderer)`:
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

`createSaves(store, gameId, now, version, host)` keeps a game's four slots, `auto` and `1` to `3`, behind a small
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

### When to call `checkpoint(simulation)`

Call `checkpoint(simulation)` in `update` or a system when the player reaches something worth keeping: a star collected, a
door passed, a boss beaten. The shell autosaves at the end of that step; many calls in one step are one save, and
the mark is never part of the state, so hashes and replays stay the same. Pausing does not save.

## Game speed, slow moments and rounds

The game steps 60 times a second of game time, always (Game Loop). What changes is how fast game time runs, so a
game does the very same at any speed, and its hash, saves and replays never change.

- `startLoop({ step, draw, onError, speed })` (from `@automataframework/core/browser`): `speed()` is asked once a
  frame; 1 is normal, 0.5 half, 10 ten times, held between 0.01 and 10.
- `slowMotion(simulation, 0.25)`: a slow moment. Call it in `update` or a system on every tick the moment lasts; the next step
  runs at that share of the speed (0.01 to 1, the slowest asked wins). `takeSlowMotion(simulation)` reads it once, for the
  shell. Like `checkpoint(simulation)`, it is a mark beside the state, not in it.
- `recordRound(state)` keeps a round from where it begins (a new game, a retry, a load) as its inputs, in runs, with
  a copy of the state every 300 ticks and the ticks `checkpoint(simulation)` was called on; at most its last 10 minutes.
  `note(inputs)` before each step, `stepped(state, marked)` after, `finish(state)` at the end. `seekRound(game,
  round, tick)` gives the state at exactly that tick: the nearest copy put back, then the inputs played forward.
- `restoreState(saved)` is the one way a state comes back from its JSON; saves and rounds both use it.

## Sound

List a [sound file](../../docs/examples/sound.json) under `content` and its recording under `assets` in `automata.json`.
The sound's `file` names the recording's asset id. Read the settings with `contentValue(coreKinds.sound, file)`.
`gain` multiplies the recorded volume. A `pitchSpread` of 0.05 allows a 5% change either way, up to 0.5.
`distance.near` and `distance.far` give the full-volume and silent distances in metres.
`bus` names the audio bus. The loop starts at `loop.start` and ends at `loop.end`, in seconds.
These settings describe the sound. Playback still uses the options you pass in code.

`update` only asks for sound; the page plays what was asked once a frame, so sound never changes the state, a hash,
a save or a replay. Sounds are named in the game's manifest.

- `playMusic(simulation, 'garden')`: music by name. It fades in over 1.5 s while what played before fades out, and it loops.
  `playMusic(simulation, 'garden', { resume: true })` picks up where the track had got to. `stopMusic(simulation)` fades it out.
- `playBackground(simulation, 'wind')` and `stopBackground(simulation)`: background sound (wind, a crowd) under the music, on its own
  volume. With [the example layout](../../docs/examples/audioBusLayout.json), the background slider controls
  `ambience`. A sound with its own `bus` uses that route in play and in exported video.
- `playSound(simulation, 'chime')`: an effect. At most 16 play at once, the oldest stopping first; the same one asked again
  within 0.1 s plays once; each copy is a little higher or lower. `{ pitch: 0 }` plays it as it is (a voice line, a
  tune), and `{ pitch: 0.2 }` lets it vary more, up to 0.5.

For a synthesized effect, add up to four layers to its voice. Give each layer a unique `id` and a wave.
For example, `"layers": [{ "id": "echo", "wave": "triangle", "delay": 0.1, "gain": 0.3 }]` repeats the
voice's sweep and envelope after a tenth of a second at 30% gain.

Ask for the music every step, from the state, not only when something changes: asking for the track that already
plays does nothing, and after a load, a Continue or a retry the right track then plays by itself.

For a directional cue, call `listenFrom2D(renderer, position2D, width, facing)` while preparing each frame. The optional facing is
a clockwise turn in radians from screen up. Give `playSound` a `position2D`, a message key in `mark`,
and optionally a `markKind` (steps, door, bell, voice, pickup or beast), `danger` and `lift` (above or below).
The mixer returns these facts in `Heard` with the side, gain and whether the listener is within `reach.near`.
Repeating a marked loop renews its cue without restarting playback.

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
Pass the matching objects to `loadGame(read, host, { extensions: [weather] })`.
Leaving the list out gives an empty list. The loader reports mismatches and missing
dependencies before reading content files.

An `Extension` names its dependencies in `needs`, its file schemas in `kinds` and its
cross-file checks in `links`. Each game keeps its own schemas and checks. Use
`kindsOf(extensions)` and `actionCatalog(extensions)` to inspect the selected kinds
and action names.

Core supplies controls, episodes and rules. Import life, levels, goals, paths,
brains, items, skills, trade, stats and maps from their individual
`@automataframework/extensions` subpaths. A registered action with
`{ presentation: true }` can show feedback without recording a firing for an
always-repeating rule whose actions are all presentation only.

### Extension modules

Import `extensions` from the generated `extensions/index.ts` and spread it
into the game's `modules` list. Name saved stores and player preferences
`<id>:<name>`. A dot separates the store from a field or subject, as in
`score:run.player`.

Add `presentationFlag({ id: 'score:stars', label: 'stars', default: true })`
to the module's `presentationFlags` and repeat the definition in the manifest's
`flags`. Call `presentationFlagOn(view, 'score:stars')` during prepare or pass
the renderer during draw. Tick systems cannot read player preferences.

## HUD events and conditions

Call `hudEvent(simulation, 'pickup')` once when a player collects something. Call `hudWhile(simulation, 'combat')` on
each tick in combat. Pass a player number as the second argument to target only that player's
HUD items. Both calls write presentation feedback outside saved state. List custom names in
the page file's `hudNames`.

## Holding a player's controls

Return true from `game.holds(state, player)` to hide buttons and sticks from gameplay and drawing.
The game samples holds before commands each tick. Commands still run, including the one that ends
a hold. Sticks resume next tick. Release a held button for a tick before pressing it again.
Recordings keep the original controls.

Use `manager.run(simulation, memory, actions, { tick, player, trigger })` to run a list in order without firing
a rule. Validate authored lists with `ruleAction`. Spoken lines arrive through `takeFeedback(simulation)` as
`line` requests with speaker and word message keys, a start tick and a duration in ticks.

## The renderer: `@automataframework/core/render`

This entry opens the one `three` renderer of a canvas. No game draws through it yet, so its types may change. Import it
from code that runs in a browser only. The main entry never loads it, because nothing of `three` may load in Node.

```ts
import { openRenderOwner, type RenderOwner } from '@automataframework/core/render'

export async function startRun(canvas: HTMLCanvasElement): Promise<RenderOwner> {
  const owner = await openRenderOwner(canvas)
  owner.targets.resize(640, 360)
  owner.targets.add('scene-colour', { format: 'rgba8unorm' })
  return owner
}
```

- `owner.shutdown()` ends a run. The renderer and the loaded pictures stay for the next run on the same canvas.
- `await owner.destroy()` is the last use of a canvas. Make a new canvas to open a renderer again.
- `owner.programs.program(source, choice, state)` gives the material of a TSL shader. A shader that does not build logs
  one console error with its name and the reason, and `program.error` holds the same text.
- `await owner.read(texture)` gives the pixels, top row first on both backends.

## New Game+

Use `plus` to choose what survives a finished run. For example, a game can keep coins and reset the score.

```ts
import { type Game } from '@automataframework/core'
const game: Game<{ coins: number; score: number }> = {
  init: ({ plus }) => ({ coins: Number(plus?.kept ?? 0), score: 0 }),
  plus: (state) => state.game.coins,
  update: (state) => state,
}
```

The first New Game+ has `start.plus.cycle` equal to 1. Each later cycle adds one.
Keep the returned value JSON-safe so saves and recorded plays can reproduce the start.
Add `{ part: 'plus', from, step }` to the game definition's `versions` to update older kept values.
Episode changes still use `carry` within each run.

### Inspect a recording

`developModule()` records live steps only in development or test mode (`import.meta.env.DEV`,
`import.meta.env.MODE === 'test'`, `NODE_ENV=development` or `NODE_ENV=test`).
Add `...(import.meta.env.DEV ? [developModule()] : [])` to the game's modules to keep it out of production builds.
After the first draw, keep `const travel = renderer.shared(timeTravel)` to pause, seek and step the running game.
When the same host starts a new game, `travel.tick` and `travel.last` reset to zero before the next draw.
A seek drops effects. Resuming before the end offers the old Play file as a download before the new branch starts.
In Node, use `createTimeTravel` to inspect a recording in any mode.
Both functions accept an `offer(play)` callback for saving the previous branch.

```ts
import { createTimeTravel } from '@automataframework/core'

const branches = []
using travel = createTimeTravel(plan, content, play, { offer: (previous) => branches.push(previous) })
travel.seek(travel.last)
const end = travel.snapshot()
travel.seek(travel.last - 10)
travel.step()
const nearby = travel.inspect.entities({ trait: 'position2D' })
const changes = travel.inspect.changes(travel.tick - 1)
const rules = travel.inspect.rules(travel.tick - 1)
travel.restore(end)
```

Restore accepts snapshots only within the retained range. Resuming from an earlier tick cuts off later snapshots.

The Node tool indexes the Play file once and opens paused at the first retained tick. Steps use recorded
inputs until the end, then empty input. The tick counts input frames, including freezes. The last 600 ticks
have a memento every 30 ticks by default. Older positions use one every 300 ticks. Set `every` to a wider
interval for large worlds and read `mementoBytes` for the UTF-8 size of the retained mementos as JSON.

### Inspect a running game

Include the generated `extensions` in the game's modules. With `developModule()`, `plan.order` lists the
enabled extensions' monitor channels before the first sample. Call `monitor(simulation, 'score:coins', count)`
for a graph or pass a record of names and values for a table.

Declare channels in development with `developModule({ monitors: [{ id: 'speed', label: 'Speed', type: 'graph' }] })`.
In a tick system, call `monitor(simulation, 'speed', speed)`. The bridge groups the last value of each channel by tick.
Replaying recorded ticks with `time.seek` or `time.step` produces no new samples.

```ts
import { connectRemote, messagePort } from '@automataframework/core'
const client = connectRemote(messagePort(gameWindow, { origin, token }))
const stop = client.on('develop.monitors', sample => console.log(sample))
await client.call('time.pause')
await client.call('develop.place', { x: 4, y: 7 })
await client.call('time.step')
const { bytes } = await client.callForBytes('render.capture', { format: 'png' })
stop()
client.close()
```

To pause before a sequence step, call `await client.call('sequence.breakpoints', [['walk', 'second']])`.
Use `sequence.step` to enter the step or `sequence.continue` to run to the next mark.
Marks survive `time.stop` and `time.preset` until you clear them with an empty list or disconnect.

Use the game's exact origin and current session token. The game calls `serveRemote(renderer, port)` on its end.
Remote writes require `--allow-writes`. Close the connection to discard an unfinished content preview.

Before closing the connection, audition a pool, inspect the playing sounds and check a translated menu.

```ts
await client.call('sound.preview', { kind: 'sound', id: 'footsteps', count: 4, seed: 42 })
const heard = await client.call('sound.heard')
await client.call('sound.preview', null)
await client.call('access.preview', { motion: 2, textSize: 2 })
const issues = await client.call('screens.check', { screens: ['menu'], sizes: ['phone'], languages: ['es'] })
await client.call('access.preview', null)
```

Use your game's sound, screen and language ids. Omit any filter to check all of its values. The sizes are
`phone`, `phone-landscape`, `tablet`, `tablet-landscape`, `desktop` and `desktop-portrait`. A size like `390x844`
sets the box in CSS pixels. Closing the connection ends its previews and returns the listener to the game.

Run `node scripts/test-remote.ts` after building the workspace to exercise both starters in Chromium.

Outside time travel, call `const stop = listenToRules(host)` before reading `ruleTraces(host)`.
Call `stop()` when the tool closes. While listening, even the conditions after a failure run, so keep
custom conditions free of side effects.
