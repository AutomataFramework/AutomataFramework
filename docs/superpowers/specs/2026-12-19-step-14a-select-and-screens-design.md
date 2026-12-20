# Roadmap step 14a: the Select menu and the game's own screens (rows 14-select to 14-load)

**Status, 2026-12-19.** Drafted. The step 14a pre-spec audit asked six design questions and recommended an answer
to each. The owner was away, and the owner's word of 2026-12-19 was "go with recommendations until I wake up". This
spec takes the six recommended answers and records them, with every smaller call, under
[Calls made under overnight recommendation authorization](#calls-made-under-overnight-recommendation-authorization),
so the owner can keep or overrule each one on waking. Nothing is built. Every new screen and screen part waits for a
mockup and the owner's approval. The units that draw nothing new start first, after step 14.

**Revised, 2026-12-19,** against `main` 4dcf4d82 after an independent audit. The shell's layer plan and line
counts now start from step 14's merged unit H-1. The spec names the exact seam that routes keys, the pad and
touch to an open game screen, with the split that makes room for it. Ten smaller findings are folded into the
units. Two seams asked for by step 14b's pre-spec audit are taken: no sequence holds the ticks, and the tab strip
is a low part of its own.

**Revised, 2026-12-19, after the owner approved the mockups (rev 8).** Three things changed, and this revision
folds each in. The owner approved the step 14a mockups, rev 4 through rev 8, with thirteen new criteria, B72 to
B84. They are in [What the approved mockups changed](#what-the-approved-mockups-changed), which holds wherever an
older sentence in this spec disagrees with it. The owner chose one package for the game pieces,
`@automataframework/extensions`, so every piece this step adds beyond core's own primitives is built there. And
the fixed table that said when each HUD piece shows is replaced by `"show"` rules in `hud.json`. Both are
specified in the [extensions and HUD spec](2026-12-19-extensions-and-aaa-hud-design.md). At `main` 4887a744 the
units K-0 to K-4 are merged, so "nothing is built" above is true of the screens only.

Sources: `docs/superpowers/roadmap-details.md` rows 14a, 14-select, 14-notice, 14-inv, 14-equip, 14-skilltree,
14-shop, 14-stats, 14-goal, 14-map, 14-hits, 14-sounddir and 14-load; `docs/queue.md` item 4;
`docs/owner-rules.md` lines of 2026-12-01 16:34 UTC and 2026-12-02 02:58 UTC (patterns of three kinds), 2026-12-08
13:10 UTC (a mockup before new UI), 2026-12-09 05:04 UTC (six languages), 2026-12-09 05:32 UTC (drop-downs, not
tabs, where options are many), 2026-12-09 14:23 UTC (over budget: split, never raise), 2026-12-16 02:25 to 02:45 UTC
(the rows themselves, the clean screen, Pause apart from Select, touch first) and 2026-12-17 (design questions
before a spec, maps back in step 14a); `AGENTS.md`; `REVIEW.md`; the
[step 14 spec](2026-12-19-step-14-game-pieces-design.md) and the
[14-paths spec](2026-12-19-step-14-paths-design.md). Code read at `main` 4dcf4d82, which holds step 14's unit H-1:
`packages/core/src/features/{context,game,rules,popups,haptics,hints,audio,cues,plays,rollback,levels,goals,life,
content,paths-schema,input}/`, `packages/shell/src/features/{formats,bus,sound,rumble,parts,modals,loading,hud,
hud-bar,host,flow,navigate,navigation-options,play,play-input,play-overlays,room-session,round,speed,access,
settings,debug,root,start,load-files,online-play,online-port,film}/`, `packages/shell/src/kinds.ts`,
`packages/tools/src/features/check/layout.ts`, `packages/rooms/src/protocol.ts`, `packages/shell/messages/`,
`packages/shell/tests/parts.ts`, both `architecture.test.ts` files, `tests/lib/layers.ts` and
`scripts/check-line-budgets.ts`.

**Goal:** a game gets a Select menu for its own screens (Inventory, Equipment, Skills, Map and Stats), a quick
item wheel, a shop and a crafting screen, notices, a goal line with markers, a minimap, hit and sound direction, and
loading art. Each is a small core piece a game calls from code or JSON and a shell piece a player sees. Every piece
saves, loads, replays and plays online to the same state hash.

**Architecture, in one paragraph.** Everything these screens show is a fact the game already keeps. Items are the
counts in the game's `RuleMemory`. What is worn, which skills are unlocked, what a shop has sold, which achievements
are earned, which map places are found and where the pins sit are flags and numbers in that same memory. Core adds
five small features over it (`items`, `skills`, `trade`, `stats` and `maps`) and no second store. A screen never
changes the state. A press in a menu becomes a command on that player's next input, and core runs the command as a
registered rule action as the tick begins. Code, JSON rules, menus, a replay and an online match therefore share one
path. What a player only sees or hears (a notice, a hit mark, a sound's side, loading art) stays outside the state,
as step 14's feedback does.

**Tech stack:** no new dependency. Sound direction uses the browser's `StereoPannerNode`.

## Product decisions

The six answers below are the pre-spec audit's recommendations, taken under the overnight authorization. The
[calls section](#calls-made-under-overnight-recommendation-authorization) repeats each with its reason and what
overruling it would change.

1. **Menu actions in a replay, a rollback and online.** `PlayerInput` gains an optional `commands` list. Core runs
   each command at the start of the next stepped tick through a registered rule action.
2. **Select tabs.** Icon tabs at every width, along the bottom on a phone. The drop-down is gone. The owner
   reversed the first answer with rev 4 of the mockups.
3. **Pause in an online match.** Select opens over live play online. Only local play is held by the pause holders.
4. **Loading art.** One picture for the whole page, and a picture a level may name in its place. It shows only on a
   real load (the start of the page, and an episode's files being read). It fades in and never makes a load longer.
5. **Achievements.** Kept per save, as flags in the `RuleMemory`.
6. **Shop and crafting.** Opened by Use on a thing, through a rule action that opens the named screen and holds
   the pause. They are not Select tabs.

Five combined public examples replace one example per row, for step 14a only, as step 14 did.

| Example | Shows | Rows |
|---|---|---|
| **Pack and gear** | Select with its tabs, the Select button, the clean screen, notices that add up, the full inventory, the quick wheel and equipment with each stat's change | 14-select, 14-notice, 14-inv, 14-equip |
| **Shop and craft** | a shop opened by Use that buys and sells for coins, and a workbench that turns items into an item by recipe | 14-shop, 14-inv |
| **Grow and track** | a skill tree whose nodes cost points and need other nodes, stats the game counts, and achievements that fire a notice | 14-skilltree, 14-stats, 14-notice |
| **Find your way there** | the goal line, a marker on the goal and an arrow at the edge, the minimap, the full map with a legend, filters and pins, fast travel and loading art | 14-goal, 14-map, 14-load |
| **Where it came from** | the red edge brighter on the side a hit came from, hit and defeat marks, sounds that play from their side and fade with distance, and sound marks at the edge | 14-hits, 14-sounddir |

## Scope

| Row | Built here |
|---|---|
| 14-select | Pause stays the shell's menu. A separate Select menu holds the game's screens as tabs, with its own action, a pad button and a touch button. The pause holders. Every HUD piece shows only when it matters, by the `"show"` rules of the [extensions and HUD spec](2026-12-19-extensions-and-aaa-hud-design.md#the-hud-that-shows-by-data-and-events) |
| 14-notice | a notice with an icon, the same kind added up ("Coin ×3"), fired from a rule or from code |
| 14-inv | the `items` kind, giving, taking and counting items with no screen, the Inventory tab with a tab for each kind of item, and the quick wheel |
| 14-equip | named slots, wearing and taking off, each stat's change shown before a swap, the Equipment tab |
| 14-skilltree | the `skills` kind, unlocking a node for a cost once its needs are unlocked, the Skills tab |
| 14-shop | the `shop` and `recipes` kinds, buying, selling and crafting in code and from a rule, the shop and crafting screens |
| 14-stats | the `stats` kind, counts read from facts, achievements earned by a rule with a notice, the Stats tab |
| 14-goal | the current goal's words on the HUD, a marker on the goal, an arrow at the edge when it is out of view |
| 14-map | the `map` kind, places found as the player walks, a minimap, the Map tab with a legend, filters and pins, fast travel through step 14's level queue |
| 14-hits | a hit's direction on the red edge, a mark where the player's hit lands and another for a defeat |
| 14-sounddir | a sound made at a place plays from that side and quieter with distance. Marked sounds get a mark at the edge, under an Accessibility setting |
| 14-load | a loading picture for the page, and one a level may name, behind the loading words and the tip |

### Out of scope

- Step 14b's rows: Journal (a Select tab of step 14b, which this menu takes without change), dialogue, sequences,
  tips, the accessibility extras and New Game+. A sequence there is no pause holder. See
  [Pause holders](#pause-holders).
- Row 17-compass, the compass bar.
- Sound placed in 3D. Step 14a pans in stereo. The 3D steps place the same call in 3D.
- Sight and hearing for townsfolk, and anything else row 16-t1 holds.
- Store and platform achievements.
- A second way to keep facts. No inventory, equipment, skill, stat or map store exists outside the `RuleMemory`.

## Patterns

| Pattern | Kind | Where |
|---|---|---|
| Command | design | a `Command` on `PlayerInput.commands`. A menu press, a wheel pick and a map pin are each one, run by a registered rule action |
| Observer | design | the shell's bus carries `feedback` and the new `heard` to the parts that draw. Each screen reads the game's store and draws again when a fact changes |
| Strategy | design | the one show rule every HUD piece follows, each with its own `"show"` data. The wheel's `slow` or `hold` |
| Composite | design | the Select menu and each tab answer the same three calls (`open`, `back` and `close`), so a tab with tabs of its own (Inventory's kinds, the Journal in step 14b) nests with no special case |
| State, with Pushdown Automata | game | what is open inside Select is a stack on core's `stateMachine`: a tab, then an item's card, then a question. Back pops one |
| Blackboard | game | the one `RuleMemory` every screen reads and every command writes |
| Event Queue | game | `notice`, `marker`, the feedback list's new lines and `listenFrom2D` each write a line the shell takes once a frame |
| Type Object | game | an item's, a skill's, a recipe's and a map place's line in its content file |
| Ports and adapters | architecture | core asks through lists it owns. The shell's `GamePort` on the host is the one port the screens use, and the play session is its adapter. Node has no adapter and needs none |
| Data-driven content kinds | architecture | `items`, `skills`, `shop`, `recipes`, `stats`, `map` and `select`, each also buildable in code |

## Menu commands

This is decision 1. It comes first because every screen after it uses it.

### The shape

In `packages/core/src/features/context/context.ts`, beside `PlayerInput`.

```ts
/** One thing a player asked for in a menu: a registered rule action by name, with flat values. */
export type Command = { name: string; params?: Record<string, string | number | boolean> }

export type PlayerInput = {
  down: string[]
  sticks: Record<string, [number, number]>
  early?: Record<string, number>
  away?: true
  /** Menu commands for this tick, in the order asked. Left out when there are none. */
  commands?: Command[]
}
```

Limits, checked where an input crosses a boundary (the room's relay and the shell's online port): at most 4
commands on one input, a name of 1 to 48 characters, at most 8 values, and a string value of at most 64
characters. A fifth command waits for the next tick. A command never holds a nested value, so `map.pin` sends `x`
and `y` as two numbers.

### How a tick runs them

```ts
export type Game<GameState> = {
  // ...as today
  /** Runs one command a player sent. Make it with `commandRunner`. It reads the state and the command only. */
  command?(state: State<GameState>, command: Command, player: number): void
}

/** Runs `commands` for `player` now, between two ticks, for a game that is held. See "A held game" below. */
export function runCommandsNow<GameState>(
  game: Game<GameState>,
  state: State<GameState>,
  player: number,
  commands: readonly Command[],
): void
/** Puts the commands `runCommandsNow` ran since the last call first on each player's input, and marks them as run. */
export function withRunCommands(inputs: Inputs, own?: Context): Inputs
```

`step` runs the commands first, before `updatePlayers` and before the `input` group. It goes through the players
in order, and through each player's commands in order. A command runs when its player is in `state.players` as the
tick begins. `away` is not looked at. Nothing runs once the game has an outcome. A game with no `command` drops
every command.

```ts
// packages/core/src/features/commands/commands.ts
/** A game's `command`: finds the action by name, checks its values and runs it with that player's memory. */
export function commandRunner<GameState, Subject = undefined>(
  manager: RuleManager<Subject>,
  read: (state: State<GameState>, player: number) => { memory: RuleMemory; subject?: Subject },
): NonNullable<Game<GameState>['command']>
```

The rule manager changes in three places.

```ts
registerAction(
  name: string,
  action: Hook<Subject, void>,
  params?: ZodType | Record<string, ZodType>,
  options?: { player?: true }, // a player may send it as a command
): void
/** Runs one registered action as a command. False, with nothing changed, when a player may not send it. */
command(memory: RuleMemory, command: Command, options: RuleOptions<Subject> & { player: number }): boolean
export type RuleEvent<Subject = undefined> = RuleOptions<Subject> & {
  trigger: string
  memory: RuleMemory
  /** The player who sent the command, or whom the game names. Left out for a rule about nobody in particular. */
  player?: number
}
```

`command` refuses, and returns false, when the name is not registered, when the action was not registered with
`player: true`, or when the values do not fit the action's shape. It never throws, since an online peer may send
anything, and every peer refuses the same command the same way. Core warns once for each refused name, in the
console. A command's event has the trigger `command`.

A command is a request. The action decides whether it is allowed (`shop.buy` checks the money, `equipment.equip`
checks that the item is held), exactly as it does when a rule fires it. Only requests a player could make by hand
are marked `player: true`. `items.give`, `life.hurt` and `stats.earn` are not, so no input can grant an item.

### A held game

In local play Select holds the pause, so no tick is stepped while a player buys three things in a shop. The screen
must still show the new money after each press. Core therefore lets a held game run a command between two ticks.

1. The shell calls `runCommandsNow`. Core runs the commands on the state at once and remembers them in the
   context.
2. Before the next step, the shell's feed calls `withRunCommands`. Core puts the remembered commands first on that
   player's input and marks how many of them already ran.
3. `step` skips the marked commands and runs the rest. The recording holds the whole list.
4. A replay of that tick runs the whole list as the tick begins.

The two orders give the same state. No tick is stepped between the command and the tick that records it, and a
command reads only the state and its own values. `reset` and `restoreState` empty what core remembers, so a load
or a new game after a menu press records nothing stale. `runCommandsNow` is for a held local game only. A rollback
session never calls it. The limit of 4 commands is an online limit, so the one input that records a held game's
menu presses may hold more.

### Replay, rollback and online

| Place | Change |
|---|---|
| `core/src/features/plays/plays.ts` | none. `addingRuns` and `playRuns` copy an input whole, so a `Play` and a `Round` hold the commands. `format` stays 1, since the field is optional and a play without it reads as before |
| `core/src/features/rollback/ring.ts` | `actions` copies `commands`. A predicted input is the last input without its `commands`, so a guess never repeats a purchase |
| `core/src/features/rollback/effects.ts` | none. A notice or a screen line that a correction replays is emitted once, by `fresh` |
| `rooms/src/protocol.ts` and `shell/src/features/online-port/protocol.ts` | the input's shape gains `commands`, with the limits above |
| `shell/src/features/play-input/` | `commandFeed(feed, parts)` wraps the session's feed. Each tick it puts up to 4 queued commands on the player's input. While a pause holder holds or that player's wheel is open, the input it hands on is idle apart from its commands. It also watches the `select` and `wheel` actions: in the input each tick reads, and, while local play is held and no tick reads the input, in one read each drawn frame (`frame()`) |
| `shell/src/features/navigate/navigate.ts` | the loop's `playing` answers true for an online match while a game screen is open, so the match steps and the wrapped feed sends idle inputs with the commands |
| `shell/src/features/play/session.ts` | one member, `touched()`, beside `forget()`: it sets `playSaved` to false. The game port calls it after `runCommandsNow`, so Pause then Main menu still asks about progress that is not saved. The feed is wrapped before the session receives it, so nothing else changes |
| `shell/src/features/online-play/play.ts` | none. `play.ts` is 300 of 300 lines, and the wrapped feed is all it needs |

A command travels with its input, so the online input delay applies to it as it does to a button. A correction
simulates the confirmed commands again and reaches the same state. A replay shows a round's purchases and swaps
because the round's inputs hold them. A seek plays them forward from the nearest Memento, as it does a button.

## Core design

Every new function is deterministic and safe in Node. Names are fixed here.

### Facts the features keep

The game keeps one `RuleMemory`, as step 10a's rules ask. These names in it become the framework's.

| Fact | Kind | Written by |
|---|---|---|
| an item's count, by its id | `items` | `giveItem`, `takeItem`, the `addItem` and `removeItem` rule actions |
| `equip.<slot>.<item>` | flag | `equip`, `unequip` |
| `stat.<id>` | quality, a number | the game, and `equip` and `unequip` by each item's `stats` |
| `skill.<id>` | flag | `unlockSkill` |
| `shop.<shop>.sold.<item>` | quality, a count | `buy` |
| `achievement.<id>` | flag | `earn` |
| `map.<map>.found.<place>` | flag | `updateMap`, `findPlace` |
| `map.<map>.pin.<n>`, with `.x` and `.y` | flag and two qualities, `n` from 0 to 7 | `pinMap`, `unpinMap` |

A save keeps them because it keeps the memory. A rule tests any of them with a `flag`, `quality` or `item`
condition.

### Notices

In `packages/core/src/features/popups/popups.ts`, on the list `popup` already writes.

```ts
export type Popup = { word: string; player?: number; icon?: string; count?: number; fills?: Record<string, string> }
/**
 * A short message with a picture: "Item picked up", "Goal updated", "Level up". `words` is a message name, `icon` an
 * asset's id, `fills` message names for the gaps of `words`. The same words, icon and player asked again add their
 * counts.
 */
export function notice(
  words: string,
  options?: { icon?: string; count?: number; fills?: Record<string, string>; player?: number },
): void
```

A `notice` counts 1 when no count is given. A plain `popup` has no count and still drops a repeat, as today. The
list is not part of the state. A replay shows no notices, as it shows no pop-ups today.

The shell hands on the whole `Popup`, since today both of its paths keep only the word and the player.

- `packages/shell/src/features/sound/sound.ts`: `frame()` calls `parts.popup(item)` with the `Popup` it took, in
  place of `parts.popup(word, player)`. The page's pop-up list receives the icon, the count and the fills.
- `packages/shell/src/features/room-session/session.ts`: `emit`, which asks again for an online correction's fresh
  effects, calls `notice(item.word, item)` for a line with a count and `popup` for one without. An online notice
  then arrives as a local one does.

`notice` also joins the rule schema, as `rumble` did, because popups sit below the rules in the layer list.

```ts
z.strictObject({
  type: z.literal('notice'),
  words: name,
  icon: name.optional(),
  count: z.int().min(1).optional(),
  fills: z.record(z.string(), name).optional(),
  order,
})
```

```json
{ "type": "notice", "words": "pickedUp", "icon": "coin", "count": 1, "fills": { "name": "itemCoin" } }
```

### Items and equipment

`packages/core/src/features/items/`.

```ts
export type ItemsFile = z.infer<typeof itemsSchema>
export type Item = ItemsFile['items'][number]

export function itemOf(file: ItemsFile, id: string): Item | undefined
/** Adds up to `count`, held to the item's `stack`. Answers how many were added. */
export function giveItem(file: ItemsFile, memory: RuleMemory, id: string, count?: number): number
/** Takes `count`. False, with nothing changed, when the player holds fewer. */
export function takeItem(file: ItemsFile, memory: RuleMemory, id: string, count?: number): boolean
/** What the player holds, in file order, for one kind of item or for all. */
export function heldItems(file: ItemsFile, memory: RuleMemory, kind?: string): { item: Item; count: number }[]
/** 'equipped' for an item with a `slot`, 'used' for one with `use`, else 'nothing'. A used item that `spends`
 * loses 1. */
export function useItem(file: ItemsFile, memory: RuleMemory, id: string): 'equipped' | 'used' | 'nothing'

export function equippedIn(file: ItemsFile, memory: RuleMemory, slot: string): Item | undefined
/** Wears a held item in its slot. What was there comes off first. False when it is not held or has no slot. */
export function equip(file: ItemsFile, memory: RuleMemory, id: string): boolean
export function unequip(file: ItemsFile, memory: RuleMemory, slot: string): boolean
/** What wearing `id` would change, by stat: the new value less the value now. An unchanged stat is left out. */
export function equipChange(file: ItemsFile, memory: RuleMemory, id: string): Record<string, number>

export function registerItemActions<Subject>(manager: RuleManager<Subject>, file: ItemsFile): void
```

`equip` adds each of the item's `stats` to `stat.<id>` and `unequip` takes them away, so a rule reads a stat as one
number whatever is worn. `stack` is the most of an item a player holds. Core's plain `addItem` rule action stays as
it is and knows no file, so it has no cap. `items.give` is the action that knows the stack.

`registerItemActions` registers one trigger for each item with `use`, named `item.<id>`. `useItem` answers `used`
and the action then fires that trigger, so what an apple does is an ordinary rule on `item.apple`. No second system
decides it.

### Skills

`packages/core/src/features/skills/`.

```ts
export type SkillStatus = 'locked' | 'open' | 'unlocked'
export function skillStatus(file: SkillsFile, memory: RuleMemory, id: string): SkillStatus
/** Only an open node unlocks, and only when the player holds its cost. Takes the cost and sets `skill.<id>`. */
export function unlockSkill(file: SkillsFile, memory: RuleMemory, id: string): boolean
export function registerSkillActions<Subject>(manager: RuleManager<Subject>, file: SkillsFile): void
```

A node is open when every id in `needs` is unlocked. The cost is paid in the item the file names as `points`. The
tree is the screen only. After a node unlocks, the action fires the `skill.<id>` trigger, so the game's rules decide
what the skill does.

### Shop and crafting

`packages/core/src/features/trade/`.

```ts
export type Bought = 'bought' | 'closed' | 'unknown' | 'no-money' | 'no-stock' | 'no-room'
export type Sold = 'sold' | 'closed' | 'unknown' | 'none-held'
export type Crafted = 'crafted' | 'closed' | 'unknown' | 'missing' | 'no-room'

/** How many of an item the shop still sells, or null for no limit. */
export function stockLeft(shop: ShopFile, memory: RuleMemory, item: string): number | null
export function buy(shop: ShopFile, items: ItemsFile, memory: RuleMemory, item: string, count?: number): Bought
export function sell(shop: ShopFile, items: ItemsFile, memory: RuleMemory, item: string, count?: number): Sold
export function craft(recipes: RecipesFile, items: ItemsFile, memory: RuleMemory, recipe: string): Crafted

export function registerShopActions<Subject>(
  manager: RuleManager<Subject>,
  shops: readonly ShopFile[],
  items: ItemsFile,
): void
export function registerRecipeActions<Subject>(
  manager: RuleManager<Subject>,
  recipes: readonly RecipesFile[],
  items: ItemsFile,
): void
```

A purchase changes nothing unless the whole of it fits: the money is held, the stock is left and the stack has
room. Money is the item the shop names. A shop or a recipes file may list `when`, rule conditions tested with the
manager's `test`. `closed` is the answer while they fail, so a game can open a shop only while the player stands
at it.

`shop.open` and `recipes.open` write one line to step 14's feedback list, which is in `haptics`, a feature below
`trade`. The shell opens the screen and holds the pause. The line is not part of the state.

```ts
export type Feedback =
  // ...step 14's lines, and:
  | { type: 'flash'; strength: number; from2D?: Vector2D }
  | { type: 'hit'; position2D: Vector2D; defeat: boolean }
  | { type: 'screen'; open: 'shop' | 'crafting'; id: string; player?: number }
```

A replay passes no `screen` line on, as it passes no `rumble` on.

### Stats and achievements

`packages/core/src/features/stats/`.

```ts
/** A count read from a fact. A count that names a path into the state (`shows`) is read by the shell. */
export function statCount(file: StatsFile, memory: RuleMemory, id: string): number | null
export function earned(file: StatsFile, memory: RuleMemory, id: string): boolean
/** Sets `achievement.<id>` and writes its notice. False, with nothing written, when it is already earned. */
export function earn(file: StatsFile, memory: RuleMemory, id: string): boolean
export function registerStatActions<Subject>(manager: RuleManager<Subject>, file: StatsFile): void
```

An achievement is a rule the game writes whose action is `stats.earn`. Calling it twice earns once, so a rule with
`"repeat": "always"` is safe.

### Maps

`packages/core/src/features/maps/`.

```ts
export type MapPin = { slot: number; position2D: Vector2D }

export function placeFound(file: MapFile, memory: RuleMemory, place: string): boolean
export function findPlace(file: MapFile, memory: RuleMemory, place: string): void
/** Once a tick. Marks every place within its `reach` of `from` as found. Reach is compared as a squared distance. */
export function updateMap(file: MapFile, memory: RuleMemory, from: Vector2D): void
export function mapPins(file: MapFile, memory: RuleMemory): MapPin[]
/** Sets a pin in the first free slot of 8. Answers the slot, or null when all 8 are set. */
export function pinMap(file: MapFile, memory: RuleMemory, position2D: Vector2D): number | null
export function unpinMap(file: MapFile, memory: RuleMemory, slot: number): boolean
/** True when the place is found, names a `travel` and its `when` conditions pass. */
export function canTravel<Subject>(
  file: MapFile,
  memory: RuleMemory,
  place: string,
  manager: RuleManager<Subject>,
  options: RuleOptions<Subject>,
): boolean
export function registerMapActions<Subject>(
  manager: RuleManager<Subject>,
  files: readonly MapFile[],
  read: (event: RuleEvent<Subject>) => { levels: Levels; life: Life },
): void
```

Fast travel is `map.travel`. It refuses while the player is dead, while a level change runs, and when `canTravel`
is false. Otherwise it calls step 14's `requestLevel` with the place's `to` and `arrive` and the reason `rule`, so
the trip is the same fade a door gives. A pin's place is rounded to whole game units.

A map may name a `paths` file. Core then checks that every place lies inside the file's grid, or names one of its
graph's places. The shell draws the grid's walls or the graph's edges where the map has no picture.

### Markers

In `packages/core/src/features/hints/`, beside `hint`, and taken the same way.

```ts
export type Marker = { kind: 'goal' | 'player'; position2D: Vector2D; label?: string }
/** Asks the shell for one marker this tick. A game calls it every tick the marker should show. At most 16 a tick. */
export function marker(one: Marker): void
export function takeMarkers(own?: Context): Marker[]
```

A `goal` marker is the place of the current goal. The `player` marker is where the minimap and the full map draw
the player. The game calls both from its state each tick, so a load, a replay and a seek show them with no more
code. Like `hint`, the list is not part of the state.

### Hit direction and hit marks

In `packages/core/src/features/haptics/feedback.ts`.

```ts
/** `from2D` points from the player toward what hit them. Its length does not matter. */
export const hitFlash: (strength: number, from2D?: Vector2D) => void
/** A mark where the player's hit landed, or the mark for a defeat. `sound` is played from that place. */
export function hitMark(position2D: Vector2D, options?: { defeat?: boolean; sound?: string }): void
```

`hurt(state, life, amount, settings?, from2D?)` takes the direction and hands it to `hitFlash`. The `life.hurt`
rule action gains an optional `from2D` value. A hit with no direction flashes all four sides evenly, as step 14
draws it.

### Sound direction

In `packages/core/src/features/audio/`.

```ts
export type SoundOptions = {
  // ...as today
  /** Where the sound is made, in the game's own units. Left out, it plays from the middle, as today. */
  position2D?: Vector2D
  /** With `position2D`: full volume within `near` game units of the listener, silent from `far`. 200 and 900. */
  reach?: { near: number; far: number }
  /** A message name for a sound the player must not miss: steps, a shot, a voice. The shell may point to it. */
  mark?: string
}
export type Listener2D = { position2D: Vector2D; width: number }
/** Where the game is heard from: the camera's middle, and how many game units wide the view is. Call it each tick. */
export function listenFrom2D(position2D: Vector2D, width: number): void
export function takeListener2D(own?: Context): Listener2D | undefined
/** The pan, from -0.8 at the left edge of the view to 0.8 at the right, and the gain from 0 to 1. */
export function placeSound2D(
  position2D: Vector2D,
  listener: Listener2D,
  reach?: { near: number; far: number },
): { pan: number; gain: number }
/** A marked sound the mixer started: what the shell points to, and for how long. */
export type Heard = { id: string; mark: string; position2D: Vector2D; pan: number; gain: number; seconds: number }
```

`placeSound2D` is plain arithmetic, tested in Node. The pan is the sound's `x` less the listener's, over half the
view's width, held to 0.8 each way so no sound sits in one ear alone. The gain falls in a straight line from 1 at
`near` to 0 at `far`.

`createAudio` (the browser half) places each sound that names a `position2D`.

- The chain is the source, then a `GainNode` set to the sound's volume times the gain, then a `StereoPannerNode`
  made with `context.createStereoPanner()` and its `pan` set to the pan, then the sound's bus.
- A looping sound asked again with a new place moves there with `pan.setTargetAtTime` and
  `gain.setTargetAtTime`, over 50 ms, so a moving stream is heard moving.
- A browser with no `createStereoPanner` plays the sound from the middle with its distance gain.
- With no listener set, a placed sound plays from the middle at its own volume, as today.
- `playQueued(own)` now answers `Heard[]`: each marked, placed sound it started with a gain above 0. `seconds` is
  the sound's length, held from 0.4 to 3.
- A looping marked sound that is asked for again, and so only moved, is answered too, each time its gain is above
  0. A stream or a fire that plays for a minute then renews its mark for as long as the game keeps asking, and
  the mark goes within its `seconds` once the game stops.

The listener is kept in the context and is not a line of the sound list. A round's kept sounds therefore hold no
listener, and a saved video of a replay mixes every sound in the middle at its asked volume, as it does today. The
3D steps add `position3D` and `listenFrom3D`, which the mixer carries out with a `PannerNode` and the context's
`AudioListener`. Nothing in a 2D game's calls changes then.

### Rule actions

| Action | How it is known | Values | A player may send it |
|---|---|---|---|
| `notice` | a new `type` in `ruleSchema` | `words`, `icon`, `count`, `fills`, `order` | no |
| `items.give`, `items.take` | `custom`, registered by `registerItemActions` | `id`, `count` (optional) | no |
| `items.use`, `items.drop` | the same | `id`, and `count` for a drop | yes |
| `equipment.equip` | the same | `id` | yes |
| `equipment.unequip` | the same | `slot` | yes |
| `skills.unlock` | `registerSkillActions` | `id` | yes |
| `shop.open` | `registerShopActions` | `id` | no |
| `shop.buy`, `shop.sell` | the same | `shop`, `item`, `count` (optional) | yes |
| `recipes.open` | `registerRecipeActions` | `id` | no |
| `recipes.craft` | the same | `recipes`, `recipe` | yes |
| `stats.earn` | `registerStatActions` | `id` | no |
| `map.find` | `registerMapActions` | `map`, `place` | no |
| `map.pin` | the same | `map`, `x`, `y` | yes |
| `map.unpin` | the same | `map`, `slot` | yes |
| `map.travel` | the same | `map`, `place` | yes |
| `life.hurt` | step 14's, with one more value | `amount`, `from2D` (optional) | no |

Each shape joins `frameworkActionParams`. `reservedActionPrefixes` gains `items.`, `equipment.`, `skills.`,
`shop.`, `recipes.`, `stats.` and `map.`. `automata check` then treats them as it treats step 14's actions.

- A `notice` is checked by the schema, and its `words` and `fills` must be messages the game has.
- A `custom` action in the table has its values checked against its shape. Then each id must exist: an item in a
  listed `items` file, a shop, a recipe, a skill, an achievement, a map and a place in it.
- A `custom` name with a reserved prefix that is not in the table is a problem that names the nearest real action.

Two action ids in a game's controls file become the framework's, as `use` and `next` are. `select` opens and
closes the Select menu. `wheel`, while held, opens the quick wheel. A flow that names a Select menu without a
`select` action is a problem `automata check` reports with its file, line and fix.

### Content kinds

Six kinds join `coreKinds`. Each is a `strictObject` with `format: 1`, `id` and `kind`, listed under `content` in
`automata.json` and replaceable live like any content file. A game may build the same data in code. Every `name`,
`label` and `says` is a message name, and every `icon` and `picture` is an asset's id.

```json
{
  "format": 1,
  "id": "items",
  "kind": "items",
  "kinds": [
    { "id": "tool", "label": "kindTools" },
    { "id": "food", "label": "kindFood" },
    { "id": "money", "label": "kindMoney" }
  ],
  "slots": [
    { "id": "hand", "label": "slotHand" },
    { "id": "head", "label": "slotHead" }
  ],
  "stats": [
    { "id": "attack", "label": "statAttack" },
    { "id": "warmth", "label": "statWarmth" }
  ],
  "items": [
    { "id": "coin", "name": "itemCoin", "icon": "coin", "kind": "money", "stack": 999 },
    { "id": "apple", "name": "itemApple", "says": "itemAppleSays", "icon": "apple", "kind": "food", "stack": 9, "use": { "spends": true } },
    { "id": "axe", "name": "itemAxe", "icon": "axe", "kind": "tool", "stack": 1, "slot": "hand", "stats": { "attack": 2 } }
  ]
}
```

```json
{
  "format": 1,
  "id": "skills",
  "kind": "skills",
  "points": "skill-point",
  "nodes": [
    { "id": "strong-arm", "name": "skillStrongArm", "says": "skillStrongArmSays", "icon": "arm", "cost": 1, "at": { "column": 0, "row": 0 } },
    { "id": "long-reach", "name": "skillLongReach", "icon": "reach", "cost": 2, "needs": ["strong-arm"], "at": { "column": 1, "row": 0 } }
  ]
}
```

```json
{
  "format": 1,
  "id": "smith",
  "kind": "shop",
  "name": "shopSmith",
  "items": "items",
  "money": "coin",
  "when": [{ "type": "flag", "name": "near.smith", "value": true }],
  "sells": [
    { "item": "axe", "price": 12, "stock": 1 },
    { "item": "apple", "price": 2 }
  ],
  "buys": [{ "item": "ore", "price": 3 }]
}
```

```json
{
  "format": 1,
  "id": "forge",
  "kind": "recipes",
  "name": "craftingForge",
  "items": "items",
  "recipes": [
    {
      "id": "axe",
      "makes": { "item": "axe", "count": 1 },
      "from": [
        { "item": "ore", "count": 2 },
        { "item": "stick", "count": 1 }
      ]
    }
  ]
}
```

```json
{
  "format": 1,
  "id": "stats",
  "kind": "stats",
  "counts": [
    { "id": "deaths", "label": "statDeaths", "shows": "game.life.deaths" },
    { "id": "steps", "label": "statSteps", "quality": "steps" },
    { "id": "coins", "label": "statCoins", "item": "coin" }
  ],
  "achievements": [
    { "id": "first-loaf", "name": "achievementFirstLoaf", "says": "achievementFirstLoafSays", "icon": "loaf" },
    { "id": "night-owl", "name": "achievementNightOwl", "says": "achievementNightOwlSays", "icon": "owl", "hidden": true }
  ]
}
```

```json
{
  "format": 1,
  "id": "town-map",
  "kind": "map",
  "picture": "town-map-picture",
  "paths": "town-paths",
  "size": { "width": 1280, "height": 720 },
  "legend": [
    { "id": "shop", "label": "legendShops", "icon": "bag" },
    { "id": "gate", "label": "legendGates", "icon": "gate" }
  ],
  "places": [
    { "id": "smith", "name": "placeSmith", "position2D": { "x": 600, "y": 180 }, "legend": "shop", "reach": 96 },
    {
      "id": "east-gate",
      "name": "placeEastGate",
      "position2D": { "x": 1200, "y": 360 },
      "legend": "gate",
      "found": true,
      "travel": { "to": "room-two", "arrive": "west-door", "when": [{ "type": "flag", "name": "gate.open", "value": true }] }
    }
  ]
}
```

A count names exactly one of `shows`, `quality` and `item`. A map names a `picture`, a `paths` file, or both. With
no `size`, the size is the paths grid's columns and rows times its cell size.

Checks made when a file is read, each with a file, a line and a fix: ids unique in a file; an item's `kind`, `slot`
and `stats` are listed in the same file; a stack, a cost, a price, a stock and a count are whole numbers of 1 or
more; no skill needs itself through a chain, and no two nodes share a cell; a recipe's `from` lists each item once;
a place's `legend` is listed; a `reach` is 0 or more. Checks across files are functions each feature exports
(`itemProblems`, `skillProblems`, `tradeProblems`, `statProblems` and `mapProblems`). `automata check` calls them,
and each `register…Actions` runs its own once and throws a plain sentence. They cover a shop's and a recipe's items
and `money`, a skill tree's `points`, a count's `item`, a map's `paths` file with each place inside it, and a
`travel` that names a `places` file and a door in it.

The names `items`, `skills`, `shop`, `recipes`, `stats`, `map` and `select` become the framework's, so a game may no
longer give its own kind one of them. The Examples were searched before this spec was written and no file there
uses any of the seven.

### Deterministic replay rules

Step 14's six rules hold for every function above. Four are added.

1. A command's action reads the state, the memory and its own values. It never reads this tick's inputs, so a
   command run in a held game and the same command replayed as a tick begins give the same state.
2. Players' commands run in the order of the players, and each player's in the order asked.
3. Every count, price, cost, stock, stat and pin is a whole number. A reach is compared as a squared distance.
4. A screen being open, a tab, a filter, the wheel being open and every HUD piece's timing are the shell's and
   change no tick.

Each feature has a test that records a play with `recordPlay`, replays it with `replayPlay` and expects `same`. A
second test saves in the middle, loads and expects the same end hash. A third runs the feature's commands through
a rollback session with late inputs and expects the confirmed hash of a session that had no late inputs.

## Shell design

Behaviour is fixed here. How each piece looks is fixed by the mockups below.

### Pause holders

`packages/shell/src/features/pause-holders/`. One small store replaces the separate yes-or-no values that hold play
today (the flow not being on its play state, and the debug window's freeze).

```ts
export const pauseHolderNames = ['menu', 'select', 'screen', 'wheel', 'debug'] as const
export type PauseHolder = (typeof pauseHolderNames)[number]

export function createPauseHolders(): {
  /** Who holds play now, in the order of `pauseHolderNames`. */
  held: ReadableAtom<readonly PauseHolder[]>
  /** Holds, or lets go. Saying the same thing twice changes nothing. */
  set(name: PauseHolder, on: boolean): void
  /** True when nobody holds: local play steps. With `but`, true when nobody else holds. */
  free(but?: PauseHolder): boolean
}
```

| Holder | Held while |
|---|---|
| `menu` | the flow is on any state but the one that plays: Pause, settings, saves, the main menu |
| `select` | the Select menu is open |
| `screen` | a shop or a crafting screen is open |
| `wheel` | the quick wheel is open in a game that asked for `"play": "hold"` |
| `debug` | the debug window holds the game still |

Local play steps only while `free()` is true. Each holder lets go of its own name and no other, so closing the
debug window never resumes a game that Select still holds, and `set` is safe to call again. This is decision 3: an
online match ignores every holder, as it ignores the pause screen today. It keeps stepping, and the player whose
screen is open sends idle inputs with any commands. Step 14's resume count runs when the last holder lets go.

**Only the page's own screens and the debug window hold the ticks.** Nothing the game itself runs is a holder.
Step 14b's sequences and talks advance on ticks and keep their place in `state.game`, so holding the ticks would
stop the sequence itself. They hold the player's controls inside the game instead, with the deterministic hold
that step 14b's spec designs (`Game.holds`), and this store gains no name for them. `menu` still holds the ticks
under a sequence, so a cutscene pauses with the Pause screen and needs no code of its own.

**The debug window.** `packages/shell/src/features/debug/wire.ts` keeps its Decorator over the loop's hooks. Its
own `held` value becomes the `debug` holder (`freeze: (on) => holders.set('debug', on)`), and its `playing` reads
the store.

```ts
playing: () => {
  if (parts.waiting() || !hooks.playing()) return false
  if (!holders.held.get().includes('debug')) return true
  const go = oneTick
  oneTick = false
  return go
},
```

The navigator's own hook answers `holders.free('debug')` for local play, so the debug window alone decides what
its hold lets through. Step one tick still steps one tick. It steps none while Select also holds. The game still
waits on its first frame until "Click to try", because `waiting()` is asked first, as today.

**Sound.** Music and background sound play lower while any holder holds, as they do under a menu today. `start.ts`
says `sound.playing(navigator.view.get().kind === 'play' && holders.free())` when the view changes and when
`holders.held` changes. The debug window's hold lowers them too, which it does not do today.

### The game port

The screens reach the game through one new member of the host, `host.game`, typed in `host.ts`.

```ts
type GameScreen = { type: 'select' | 'shop' | 'crafting'; id: string; player: number }

/** What the game's own screens and HUD pieces read and ask (a port; the play session is its adapter). */
export type GamePort = {
  state(): State<unknown>
  /** The game's rule memory for a player, read at the page file's `ruleMemory` path. */
  memory(player?: number): RuleMemory
  /** A content file by kind and id, already checked. */
  file(kind: string, id: string): unknown
  /** Sends a command. In a held local game it runs at once. Otherwise it rides the next input. */
  command(name: string, params?: Command['params'], player?: number): void
  /** The game screen that shows now. */
  open: ReadableAtom<GameScreen | null>
  /** How many steps Back would undo in the open game screen: 0 with none open, 1 for the screen, 2 with a card. */
  depth: ReadableAtom<number>
  /** Opens a game screen. False, with nothing opened, in a replay, on a menu and once the game has an outcome. */
  show(screen: GameScreen): boolean
  /** One step back: a card or a question closed, else the screen itself. */
  back(): void
  /** The tab before (-1) or after (1) the open one. Nothing on a shop or a crafting screen, or with none open. */
  tab(step: 1 | -1): void
  /** Closes whatever is open, at once. */
  close(): void
  holders: ReturnType<typeof createPauseHolders>
}
```

The port is made in two halves.

- `select-menu`'s `createGameScreens(parts)` makes `open`, `depth`, `show`, `back`, `tab` and `close`. It is the
  stack on core's `stateMachine`, with no drawing, and it holds `select` or `screen` while something is open.
- The new part `game-port` makes the rest with `wireGame(parts)`, the adapter over the play session, as
  `wireDebug` and `wireReplay` are for theirs.

`wireGame` does five things.

1. **`command`.** In a held local game it runs `provide(own, () => runCommandsNow(game, session.state(), player,
   [command]))` and then calls `session.touched()`. Otherwise it queues the command for `commandFeed`.
2. **Leaving play.** It listens to the navigator's `view` and calls `close()` when the view is no longer `play`.
   A win, a loss, a lost pad's pause and Start therefore all close an open game screen.
3. **The game's keys.** When `open` changes it calls `session.reader?.inPlay`, with true only while the view is
   `play` and no game screen is open. The reader then stops taking a bound key from the page (Tab as `next`, an
   arrow as a move) while a game screen is open. On a close it calls `session.reader?.forget()`, so the key or
   button that closed the screen is not a game's press.
4. **The `select` and `wheel` actions.** Each drawn frame it calls `commandFeed`'s `frame()`. A fresh `select`
   press calls `show` for that player, or `close()` when Select is open.
5. **A shop or a crafting screen.** It calls `show` for each `screen` line of the feedback list.

`start.ts` makes the holders and the game screens before the navigator, which reads them, and calls `wireGame`
after it.

### File formats

In `formats.ts` and the new `game-formats`. Every addition is optional, so every game's files stay valid.

- `page`: `ruleMemory`, a path into the state for the game's `RuleMemory`, `game.rules` when not given. A game
  that keeps a memory for each player writes `{player}` in it, as in `game.memories.{player}`.
- `page`: `loadingArt`, described under [Loading art](#loading-art).
- `flow` state: `select`, the id of a `select` file, only on the state that plays.
- `hud` item `{ "type": "goal", "where": "top", "goals": "town-goals" }`.
- `hud` item `{ "type": "minimap", "where": "top-right", "map": "town-map" }`, with an optional `"show"`, as every
  HUD item has.
- `settingNames` gains `soundMarks`.

The `select` kind is the shell's. `formats` sits below `game-formats` in the layer list, so `formats.ts` cannot
name `selectSchema`. `game-formats` therefore exports the whole table, `shellKinds`: the table of `formats.ts`,
which keeps its own under the name `formatKinds`, with `select: selectSchema` added. `packages/shell/src/kinds.ts`
and `packages/shell/src/features/load-files/page.ts` import `shellKinds` from `game-formats`. Both sit above it, so
the page, `automata check` and `automata content` read a `select` file with the one table. In
`packages/tools/src/features/check/layout.ts`, `screenKinds` gains `select`. The file then belongs in
`public/screens/`, and one put in another folder is named with its fix.

```ts
const tab = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('inventory'), id, label: word.optional(), items: id }),
  z.strictObject({ type: z.literal('equipment'), id, label: word.optional(), items: id }),
  z.strictObject({ type: z.literal('skills'), id, label: word.optional(), skills: id }),
  z.strictObject({ type: z.literal('map'), id, label: word.optional(), map: id }),
  z.strictObject({ type: z.literal('stats'), id, label: word.optional(), stats: id }),
])
export const selectSchema = z.strictObject({
  format: z.literal(1),
  id,
  kind: z.literal('select'),
  tabs: z.array(tab).min(1).max(8),
  wheel: z
    .strictObject({
      items: id,
      kinds: z.array(id).min(1).optional(),
      play: z.enum(['slow', 'hold']).optional(),
      speed: z.int().min(5).max(100).optional(),
    })
    .optional(),
})
```

```json
{
  "format": 1,
  "id": "select",
  "kind": "select",
  "tabs": [
    { "type": "inventory", "id": "inventory", "items": "items" },
    { "type": "equipment", "id": "equipment", "items": "items" },
    { "type": "skills", "id": "skills", "skills": "skills" },
    { "type": "map", "id": "map", "map": "town-map" },
    { "type": "stats", "id": "stats", "stats": "stats" }
  ],
  "wheel": { "items": "items", "kinds": ["tool", "food"] }
}
```

A game lists only the tabs it uses, in the order it wants. A tab with no `label` takes the shell's word for its
type. `selectProblems` names a tab whose file is not listed in `automata.json`, with the fix. Step 14b adds the
`journal` type to the same union.

### Pause and Select

Pause is unchanged. It stays the shell's menu for Resume, settings, saves and leaving, opened by Escape, a pad's
Start and the pause button.

Select is the game's menu. It is not a flow state. It opens over the state that plays, so the game's picture stays
under it, and it holds `select`.

- **Opening.** The `select` action, which a game's controls file binds (the examples use `KeyI` and a pad's
  `button:8`), and on touch a Select button beside the pause button. Select never opens in a replay, on a menu, or
  while the game has an outcome.
- **Closing.** The `select` action again, Back, Escape, a pad's B, or the menu's own close button. Start closes
  Select and opens Pause.
- **Tabs.** This is decision 2, as reversed. The new part `tab-strip` draws them as icons at every width. On a
  computer and in a short box the strip is at the top, each icon with its word, and the panel's title stays
  "Select". On a phone the strip is a bar along the bottom that shares its row with Close, the icons have no
  words, and the title names the open tab. The open tab is marked by more than colour. Every tab is whole and in
  sight, and what shares the tabs' row gives way first. A pad's shoulder buttons and the `[` and `]` keys step
  through the tabs. `tab-strip` knows nothing of
  Select: it takes the tabs (an id, a word and an icon each), the open id and what to call on a pick. It sits low
  in the layer list, so Inventory's tabs for each kind of item use it one level down, and step 14b's Journal uses
  it with no change here.
- **Inside.** What is open is a stack on core's `stateMachine`: the menu, a tab, then a card or a question. Back
  pops one. The focus returns to the row it left.
- **Reading aloud.** Each tab and each card is read as it opens, with the narrator the screens already use.
- **Local multiplayer.** The player who pressed Select owns the menu. Its commands carry that player's number, and
  the menu shows that player's chip.

The shop and the crafting screen open from a `screen` feedback line, hold `screen`, and close the same ways. They
never have tabs.

### Keys, pad and touch while a game screen is open

A game screen opens over the state that plays, so the navigator's view stays `play`. At `main` 4dcf4d82 the shell
reads that one fact as "every key and button is the game's". Each place below would leave an open Select menu with
no way to move in it.

| Place at 4dcf4d82 | What `view.kind === 'play'` does there today |
|---|---|
| `Shell.svelte`, `arrow()` (line 138) | answers false, so no arrow moves the focus |
| `Shell.svelte`, `keydown` (lines 187, 214 and 215) | leaves a held arrow to the computer's own repeat, does not tick for Tab, and returns before the arrows |
| `Shell.svelte`, `keydown` (lines 209 to 212) and `goBack()` (line 270) | Escape and Back send `pause` |
| `Shell.svelte`, `padPress()` (line 226) | drops both shoulder buttons, in every view |
| `Shell.svelte`, `padPress()` (lines 239 to 242) | drops every pad command but Start |
| `Shell.svelte`, `padScroll()` (line 274) | scrolls only when the view is a `screen` |
| `Shell.svelte`, markup (lines 301 to 304) | draws the on-screen game controls and the action hints |
| `navigate.ts`, `show()` (line 101) | tells the input reader that play shows, so it keeps the game's bound keys from the page |
| `navigate.ts`, `padFrame()` (line 326) | calls `options.pads.rest()` every frame, so a held direction never repeats |
| `navigate.ts`, `padFrame()` (line 346) | never passes the right stick to `padScroll` |

**The rule.** The keys, the pad and the on-screen controls are the game's only while play shows and no game screen
is open. Both files ask that one question, each with a value of its own.

```ts
// Shell.svelte
const { open } = host.game
/** True while keys and the pad are the game's: play shows and no game screen is open over it. */
const gameKeys = $derived($view.kind === 'play' && $open === null)
/** Escape, Back and a pad's B: one step back in an open game screen, else Pause in play, else the flow's Back. */
const back = (): void => ($open ? host.game.back() : host.send($view.kind === 'play' ? 'pause' : 'back'))

// navigate.ts
/** True while the pad is the game's: play shows and no game screen is open over it. */
const gameKeys = (): boolean => playing && options.game.open.get() === null
```

`options.game` is the port's `open` and `holders`, typed in `navigation-options`.

**No second focus mover.** `GameScreens.svelte`, the one component `select-menu` mounts, gives its outer element
the class `view`, and the one list that scrolls in the open tab or screen the class `items`. Those are the two
names `focusable()` and `padScroll()` already look for. The shell's own arrows, d-pad, held repeat, slider steps,
rows of two and narration then work inside a game screen as they do on any screen. No game screen handles a
direction itself.

**`Shell.svelte`, change by change.**

| Where | Change | Lines |
|---|---|---|
| the two values and `back`, above | new, with the comment over `const { open }` that Svelte asks for | +6 |
| `arrow()` | `$view.kind === 'play'` becomes `gameKeys` | 0 |
| `keydown`, the repeat's line and Tab's line | `$view.kind !== 'play'` becomes `!gameKeys` | 0 |
| `keydown`, the arrows' line | `$view.kind === 'play'` becomes `gameKeys` | 0 |
| `keydown`, Escape | the four-line block becomes `if (event.key === 'Escape') return back()` | -3 |
| `padPress()`, the shoulder buttons | `slower` and `faster` call `host.game.tab(-1)` and `host.game.tab(1)` when no dialog shows. `video` and `picture` are dropped, as today | +1 |
| `padPress()`, play | the block is entered when `gameKeys`, or when the command is `start`. Start still sends `pause`, and `wireGame` closes the game screen as the view leaves play | 0 |
| `padPress()`, `back` | `host.send('back')` becomes `back()` | 0 |
| `goBack()` | its last line becomes `back()` | 0 |
| `padScroll()` | returns when a dialog shows, or when the view is not a `screen` and no game screen is open | 0 |
| markup, the `play` branch | `<GameScreens />` is drawn when `$open`. `TouchControls` and `ActionHints` are drawn only when it is not | +2 |
| the import of `GameScreens.svelte` | new | +1 |

That is 7 lines. The `[` and `]` keys, and the `select` action pressed again, are not `Shell.svelte`'s:
`GameScreens.svelte` listens for the two keys on its own element, and `wireGame` watches the action.

**`navigate.ts`, change by change.**

| Where | Change | Lines |
|---|---|---|
| `gameKeys`, above | new | +2 |
| `show()` | adds `options.game.holders.set('menu', !playing)` | +1 |
| `show()` | `inPlay(playing && !failed)` becomes `inPlay(gameKeys() && !failed)` | 0 |
| `padFrame()`, the rest | `if (playing)` becomes `if (gameKeys())`, so a held d-pad repeats in a game screen | 0 |
| `padFrame()`, the scroll | `!playing` becomes `!gameKeys()`, so the right stick scrolls a game screen's list | 0 |
| `run()` | the loop's `playing` answers `playing` for an online match and `options.game.holders.free('debug')` for local play | +1 |

That is 4 lines. The pad that goes away in play, the pause when the page loses the focus and `depth()` do not
change.

**Back and the browser's Back.** `start.ts` adds `host.game.depth` to `followBack`'s `depth`, and to the stores
whose change calls `back.sync()`. The browser's Back, a phone's Back gesture and Escape then each take one step in
an open game screen before anything else.

**Touch.** While a game screen is open the on-screen game controls and the action hints are not drawn, so no
thumb presses the game through the menu. The HUD stays, under the screen's own scrim.

**The split that makes room.** `shell/root` is 347 of 350 lines at 4dcf4d82, so it cannot take 7. K-0 first moves
the focus movers out of `Shell.svelte` into a new part below it, `focus-moves`, with no change a player can see.

```ts
// packages/shell/src/features/focus-moves/moves.ts
/** Moves the focus along a screen's parts or a dialog's buttons. `navigated` ticks for the part it lands on. */
export function focusMoves(
  root: () => HTMLElement | undefined,
  navigated: (move: () => void) => void,
): {
  focusable(): HTMLElement[]
  moveFocus(step: 1 | -1, vertical?: boolean): void
  alongRow(step: 1 | -1): boolean
  moveInModal(step: 1 | -1): void
  slides(part: Element | null, key: string): boolean
}
```

It takes `moveInModal`, `focusable`, `focus`, `moveFocus`, `alongRow` and `slides`: 43 lines of `Shell.svelte` at
4dcf4d82 (lines 78 to 84, 92 to 105, 107 to 125 and 128 to 130), with the import of `gridMove`. `Shell.svelte`
keeps one import and one call. No game screen imports `focus-moves`, so `Shell.svelte` stays the one mover.

| Part | At 4dcf4d82 | After K-0 | After V-1 | Budget |
|---|---|---|---|---|
| `root` | 347 | about 308: 43 lines and an import out, about 5 in | about 315 | 350, not raised |
| `focus-moves` (new) | none | about 55 | about 55 | 80 |
| `navigate` | 437 | 439: the `menu` holder and the loop's `playing` | 441 | 450, not raised |
| `navigation-options` | 49 | about 52: `game` | about 52 | 100, not raised |

Each unit counts again before it starts. If `navigate` has fewer than 4 lines free when V-1 starts, `padFrame()`
(37 lines at 4dcf4d82, 324 to 360) first becomes a part of its own below it, `pad-frame`, and its two changes are
made there.

### The clean screen

Every HUD piece shows only when it matters. The fixed table this section held, and its planned `context-show` part,
are replaced by a `"show"` rule on each item of `hud.json`, driven by what holds in the game and by what happens in
it. The shape, the names, the one pure rule (`showNext` in the shell's `hud-show` part), the defaults, the
`hud.peek` event, the player's HUD mode setting, and how the rule meets `uncoveredView2D()` and a saved video are
all in the [extensions and HUD
spec](2026-12-19-extensions-and-aaa-hud-design.md#the-hud-that-shows-by-data-and-events). This step's pieces take
these rows of its defaults.

| Piece | Shows while | Shows after | Stays |
|---|---|---|---|
| a bar | `combat`, `low` (25% or less) | `change`, `hit`, `heal` | 3 s |
| goal line | never at rest | `goal.changed`, `resume`, `hud.peek` | 4 s |
| goal marker and edge pointer | the game asks for a `goal` marker this tick | none | while asked |
| minimap | never at rest, even with a goal out of view | `move`, `discover`, `goal.changed`, `hud.peek` | 3 s |
| a counter (`count`, `icon`, `text`) | always, by default | none | while play shows |
| the Quick items button's count badge | never at rest | `change`, `use`, `wheel`, `hud.peek` | 3 s |
| the action buttons | `reach` | none | while in reach |
| hit arc and hit mark | never | a `hit` line | the arc 0.6 s, the mark 0.3 s |
| sound ring | never | a heard sound | while it plays |
| notice | never | a `notice` | 5 s, the pop-ups' rule |

A game that wants a piece kept writes `"show": { "when": ["always"] }` on it, which replaces the old
`"always": true` on a minimap. Time is the game's tick, so a piece holds still on Pause and runs slower at a lower
Game speed. The Select button, the Quick items button and the pause button are controls, not readouts, so they
stay. Coming back from Pause or Select also fires `hud.peek`. With the player's HUD mode at Always on, bars,
the goal line, the minimap and the count badge stay too, and the
last three rows still show only on their events.

### The parts that draw

- **`notices`**: the pop-up list, moved out of `parts.ts`, with the adding-up rule. A notice whose words, icon and
  player match one that shows adds its count to it and restarts its 5 s. It reads "Coin ×3". The list still shows
  at most 3, the oldest leaving first. Each notice is read aloud once, and an added count is read as the new total.
  The list's clock, `parts/clock.ts`, moves with it to `notices/clock.ts`. Its other users change their import in
  the same unit: `saves-screen/sign.ts`, `flow/timed.ts` and the tests' `hand-clock.ts`. All three sit above
  `notices`.
- **`tab-strip`**: the icon strip at every width, described under [Pause and Select](#pause-and-select).
- **`select-button`**: the touch button for Select, drawn by the HUD, with its own grid glyph. A tap sends
  `select`. It has no hold. The wheel has a button of its own, Quick items, by the stick. In a short box Pause
  and Select are one joined control.
- **`item-tile`**: one item's picture, name and count, shared by Inventory, the wheel, Equipment, the shop and
  crafting. A tile is a 44 px target at least.
- **`inventory`**: a tab for each kind of item, the items held, and a card for the chosen item with its words,
  Use and Drop. Use sends `items.use` and Drop sends `items.drop`. Use shows only for an item with a `slot` or
  `use`.
- **`item-wheel`**: up to 8 held items of the kinds the `select` file's `wheel` names, in file order. It opens
  while the `wheel` action is held, or from the Quick items button. A stick's direction, the mouse or a dragged
  finger lights a slice. On touch a tap on Quick items opens it and it stays open. Letting go sends `items.use` for
  the lit item, and letting go in the middle sends nothing. While it is open, play runs at 25% (`"play": "slow"`,
  the number being `speed`) or is held (`"play": "hold"`). The slowing is one more factor in `speedOf`. Less motion
  does not skip it, since it gives time to choose. Online the wheel opens over live play at full speed. While the
  wheel is open, that player's input to the game is idle, so the stick that picks does not also walk. The wheel has
  no tabs.
- **`equipment`**: each slot with what is worn. Choosing a slot lists the held items that fit. Each row shows
  `equipChange` before the swap: the stat's name, its value now and its value after, marked by a sign as well as a
  colour. Equip sends `equipment.equip` and Take off sends `equipment.unequip`.
- **`skill-tree`**: the nodes at their columns and rows with lines to what each needs. A node is locked, open or
  unlocked, each state marked by more than colour. A card gives its words, its cost and what it needs. Unlock
  sends `skills.unlock`. A tree wider than the box scrolls, and the focus keeps the chosen node in view.
- **`stats-screen`**: the counts, then the achievements. An earned one shows its name and words. One not earned
  shows them dimmed, and a `hidden` one shows only "Hidden achievement" until earned.
- **`minimap`**: the map's picture or its paths, the found places, the pins, the `goal` markers and the player, in
  a HUD corner. It also holds the one drawing of a map that the Map tab uses.
- **`map-screen`**: the full map. It shows places found so far, a legend, a filter for each legend entry, and the
  pins. A place not found is not drawn. Choosing a spot offers Add a pin, a pin offers Remove pin, and a found
  place with an open `travel` offers Travel here, which asks first. The commands are `map.pin`, `map.unpin` and
  `map.travel`. After a travel the menu closes. Filters last until the page closes and are not saved.
- **`goal-line`**: the words of the first open goal that is not optional, which is
  `openGoals(file, memory).find((goal) => !goal.optional)`, in its HUD slot. `openGoals` lists optional goals too,
  so its first entry is not always the one to show. With no such goal the line shows nothing. It is read aloud
  when it changes.
- **The HUD's two new items.** A `goal` and a `minimap` item have no `shows` and no `label`, which every item has
  today. `hud/read-path.ts` gains `isChip(item)`, true for the four types that have them. `valuesOf` answers an
  empty value for the other two, `readsGame` answers false, and `chip.ts` takes a chip only. `Hud.svelte` branches
  on `item.type` first: a `goal` draws `goal-line`, a `minimap` draws `minimap`, and every other item is the chip
  it is today.
- **`goal-marks`**: a marker on each `goal` marker's place while it is in view. Out of view, an arrow at the edge
  of the safe box points to it. It also takes `takeMarkers` once a frame and keeps the list in a store, which the
  minimap and the Map tab read.
- **`edge-pointer`**: pure geometry for the three parts that point. `edgePoint2D(box, from, to)` answers the place
  on the box's edge toward `to`, the arrow's angle and whether `to` is inside the box. `sidesFrom2D(from2D)`
  answers how strongly each of the four sides lights for a direction, from 0 to 1.
- **`hit-marks`**: a mark at each `hit` line's place for 0.3 s, a different one for a defeat, and an arc at the
  player on the side a hit came from. Step 14's `feel` part draws a thin red band on that side of the screen,
  weighting each side by `sidesFrom2D`. The arc's rules are under
  [Hits](#hits). With Hit flash off nothing is drawn. The sounds still play.
- **`sound-marks`**: with the Sound marks setting on, each `Heard` draws a mark for its `seconds` on a ring round
  the player, at the sound's bearing. The ring's rules are under [The sound ring](#the-sound-ring). At most 4
  show, and a repeat of the same mark
  from the same side renews the one that shows, which is how a looping sound's mark stays while the mixer keeps
  answering it. The mark's word is read aloud once with its side. The setting is a
  switch row a game lists under Accessibility, off by default, and the Help hearing preset turns it on. A cue's
  caption keeps its arrow as today.
- **`shop`** and **`crafting`**: described next.
- **`select-menu`**: the menu's frame around `tab-strip`, which game screen is open (`createGameScreens`), and
  `GameScreens.svelte`, the one component the shell mounts for all three game screens.
- **`focus-moves`** and **`game-port`**: no drawing. The first is the focus movers taken out of `Shell.svelte`,
  and the second is `wireGame`. See
  [Keys, pad and touch while a game screen is open](#keys-pad-and-touch-while-a-game-screen-is-open) and
  [The game port](#the-game-port).

### The shop and the crafting screen

This is decision 6. A thing in the world opens them, through a rule the game writes.

```json
{
  "id": "talk-to-the-smith",
  "trigger": "use",
  "when": [{ "type": "flag", "name": "near.smith", "value": true }],
  "then": [{ "type": "custom", "name": "shop.open", "params": { "id": "smith" } }],
  "repeat": "always"
}
```

The shop has two lists, Buy and Sell, behind one switch on a small phone and side by side where there is
room. Each row is an item tile with its price, and for Buy the stock left. The money held shows at the top. A row
the player cannot take is dimmed and says why in one line: not enough money, sold out, or no room. It still takes
the focus so the line is read aloud. Buy sends `shop.buy` and Sell sends `shop.sell`. The screen reads the memory
again after each command, so the money and the stock are right at once, in a held game and online.

The crafting screen lists the recipes. Each shows what it makes and each ingredient as held of needed. Make sends
`recipes.craft` and is dimmed, with its reason, while an ingredient is missing.

### Loading art

This is decision 4. In the page file.

```json
"loadingArt": { "picture": "loading-town", "levels": { "room-two": "loading-cellar", "episode-two": "loading-two" }, "level": "game.levels.now" }
```

`packages/shell/src/features/loading-art/` picks the picture with one pure function.

```ts
/** The asset to show behind the loading words: the save's level's, else the episode's, else the page's, else none. */
export function loadingArtFor(
  page: Partial<PageFile>,
  about: { level?: string | undefined; episode?: string | undefined },
): string | undefined
```

- It shows on a real load only: the start of the page, and an episode's files being read behind the loading
  screen. A level change inside a loaded game is step 14's fade and shows no art.
- At the start of the page no save is chosen yet, so the page's own picture shows. When a save or an episode is
  being read, the save's level is read at the `level` path (`game.levels.now` when not given), then the episode's
  id is tried, then the page's picture.
- The loading screen appears after 300 ms, as today. The picture is fetched beside the game's files and fades in
  over 0.2 s when it has arrived. With Less motion at None it appears with no fade.
- Nothing waits for it. A load that ends before the picture arrives never shows it, and no load is made longer.
- The loading words, the bar and step 9's tip sit over it on a band that keeps their contrast.

### Words

Forty-three new shell message keys, in `en`, `es`, `ja`, `ko`, `pt` and `zh`. The English is fixed here. The other
five are written with the unit that uses them and checked by the existing fit tests.

| Key | English | Used by |
|---|---|---|
| `selectMenu` | Select | the menu's name, the Select button |
| `hintSelect` | Select | the controls strip |
| `inventory` | Inventory | tab |
| `equipment` | Equipment | tab |
| `skills` | Skills | tab |
| `map` | Map | tab |
| `stats` | Stats | tab |
| `noticeCount` | {words} ×{count} | a notice that added up |
| `allKinds` | All | Inventory's first tab |
| `itemCount` | {name} ×{count} | an item tile, read aloud |
| `itemUse` | Use | Inventory |
| `itemDrop` | Drop | Inventory |
| `quickItems` | Quick items | the wheel's name, read aloud |
| `equip` | Equip | Equipment |
| `unequip` | Take off | Equipment |
| `emptySlot` | Nothing worn | Equipment |
| `statChange` | {name}: {from} to {to} | Equipment, before a swap |
| `skillUnlock` | Unlock | Skills |
| `skillUnlocked` | Unlocked | Skills |
| `skillCost` | Cost: {count} {name} | Skills |
| `skillNeeds` | Needs: {name} | Skills |
| `buy` | Buy | shop |
| `sell` | Sell | shop |
| `youHave` | You have {count} | shop, crafting |
| `soldOut` | Sold out | shop |
| `notEnough` | Not enough {name} | shop, Skills |
| `noRoom` | No room for more | shop, crafting |
| `craft` | Make | crafting |
| `haveOf` | {have} of {need} | crafting |
| `achievements` | Achievements | Stats |
| `achievementEarned` | Achievement: {name} | the notice `earn` writes |
| `achievementHidden` | Hidden achievement | Stats |
| `goalNow` | Goal: {words} | the goal line, read aloud |
| `youAreHere` | You are here | the map |
| `mapLegend` | Legend | the map |
| `mapShow` | Show | the map's filters |
| `mapPin` | Add a pin | the map |
| `mapUnpin` | Remove pin | the map |
| `mapTravel` | Travel here | the map |
| `mapTravelAsk` | Travel to {name}? | the map's question |
| `mapNotFound` | Not found yet | the map |
| `soundMarks` | Sound marks | Accessibility |

The approved mockups change this table. `sections`, `mapShow` and `mapNotFound` are removed. `haveOf` becomes
`{have} / {need}`, `statChange` becomes `{name} {from} → {to}`, and `skillCost` is shown as `★ {count}`. The new
keys are in [Words the mockups added](#words-the-mockups-added).

No key is in `packages/shell/messages/en.json` at 4dcf4d82. An example's own words (an item's name, a shop's name,
a goal's words) live in that example's `messages/`.

## What the approved mockups changed

The owner approved the step 14a mockups on 2026-12-19, at rev 8. Revs 4 to 8 changed the direction this spec
first drew. Where a sentence above disagrees with this section, this section holds. Its criteria are B72 to B84.

### Where each piece lives

Core keeps only its own primitives. Everything else of this step is in `@automataframework/extensions`, which a
game lists in `automata.json` and imports. The seams are in the
[extensions and HUD spec](2026-12-19-extensions-and-aaa-hud-design.md#the-extensions-package).

| Piece | Package | Folder |
|---|---|---|
| commands, `notice`, `marker`, the feedback lines, sound placed in 2D and the ring's facts | core | as built by K-0 and K-4 |
| `items` and equipment, `skills`, `trade`, `stats`, `maps` | extensions | `src/features/<name>/`, moved by EX-1 |
| `tab-strip`, `select-menu`, `select-button`, `notices`, `hud-show`, `position-dots`, `edge-pointer`, `goal-marks`, `hit-marks`, `sound-marks`, `loading-art`, `game-port`, `pause-holders`, `focus-moves` | shell | `src/features/<name>/` |
| `item-tile`, `inventory`, `item-wheel`, `equipment` | extensions, `/ui/items` | `src/features/ui-<name>/` |
| `skill-tree` | extensions, `/ui/skills` | `src/features/ui-skill-tree/` |
| `shop`, `crafting` | extensions, `/ui/trade` | `src/features/ui-shop/`, `ui-crafting/` |
| `stats-screen` | extensions, `/ui/stats` | `src/features/ui-stats-screen/` |
| `goal-line` | extensions, `/ui/goals` | `src/features/ui-goal-line/` |
| `minimap`, `map-screen` | extensions, `/ui/maps` | `src/features/ui-minimap/`, `ui-map-screen/` |

A shell part stays in the shell when it draws something core itself writes: a hit, a heard sound, a `goal`
marker, a notice. A part moves when it reads one extension's facts. `position-dots` is new, with a budget of 60,
just above `scroll-bar`. Each `ui-` folder keeps the budget its part has in the [Shell](#shell) table. The Select
file's five tab types and the `goal` and `minimap` HUD item types are added by the extensions that own them,
through `selectSchemaWith` and `hudSchemaWith`.

### Select, Pause and the tabs

- Icon tabs at every width. On a phone the Select tabs are a bar along the bottom that shares its row with
  Close, and the title names the open tab. On a computer the title is "Select" above a strip of icons with
  words. Six 44 px tabs need 296 px with their gaps, which fits at 360 px. Under 320 px the gaps shrink first.
- Select has a grid glyph of its own. The wheel has its own Quick items button by the stick, with a count badge.
- In a short box Pause and Select are one joined control: one outline, a divider and two 44 px targets, 89 by
  44 px in all, 8 px from the top and the right. The top-left chip row stops 8 px short of it at every text
  size.
- "Mochila" is the Spanish word for Select (`selectMenu`, `hintSelect`). "Menú" stays Pause's word.
- Back sits beside a left-aligned title on the game's own screens, and only when there is a step back.
- Nothing of the HUD, and no ring, shows behind Select. The online red edge is drawn over the Select frame at
  the box's own edge, so it shows on a phone, where the frame fills the box.

### Lists, rows and cards

- A list shows whole rows and a scroll bar. Nothing fades at an edge and no sliver of a next row shows. Scroll
  padding is 10 px, measured to the row's box. A scroll bar has a thumb, sits 4 px inside its panel, and words
  keep 8 px from it.
- In a short box a row is 44 px and one line, with its button as its end piece. A row that cannot be used says
  why where its button would be. No row is stretched, and spare height stays at the bottom.
- Type is never set smaller to fit. What gives way is, in order: what the player has enough of (the picture and
  tick, then not drawn), a worn mark's word, then the button's and the gaps' room, 8 px at the least.
- Wherever one row is in sight of several, the list shows position dots: one dot a row, five at most, the row in
  sight the large one, with the spoken name "Row {at} of {count}". The dots are not a control.
- No card scrolls inside itself. A card that cannot show two whole lines of its words beside its button stacks
  the button under them.
- In a short box the inventory's filters are one picker button in the tab row ("All ▾"), and nothing unseen
  takes focus.
- A focus ring reaches 5.5 px past its box and keeps 4 px or more from any clip.
- A count badge is 12 px type or more. It is a piece of its own shape, 8 px from every other piece, measured to
  its own outline. A wheel item's badge stays inside the wheel.
- The open wheel is placed 8 px or more clear of the player and of the pads. A piece it would cover is dimmed
  and switched off while it is open.

### Chips, notices and name tags

- Words end 8 px or more before the side of a status chip, a notice and a sound's name tag. Above and below the
  letters a chip keeps 5 px, a notice 3 px and a name tag 3 px. The owner approved these compact heights:
  8 px all round was tried and took names from the ring.
- The goal chip is never narrower than its longest word and its padding.
- Notices are a dark lane with a light rim and no close button, so they no longer look like the status chips.
  The adding-up rule, the limit of three and the 5 s stay. In a short box one shows at a time.
- Only a notice may wait, and only behind another notice. The order is goal change, achievement, item. An item
  notice that has waited 5 s behind another is added to its like or dropped, and the log keeps it. A goal change
  and an achievement never go stale.
- A notice with none ahead of it is given room. It first drops its small line, then wraps. Then room is made in
  this order. (1) The ring's guide line is not drawn. (2) The ring shrinks, keeping every wing's length in
  pixels and every name tag, or the shrink is not taken. (3) The notice takes the top row. (4) The notice takes
  any free place that is not across the player or under them: beside them, or wholly above their head.
- As that last step, and only on a cramped short screen, an item notice may show its picture and count alone,
  as `[icon] ×3`, beside the player. Its full name is read aloud and kept in the log. A goal change and an
  achievement have no short form.
- Nothing ever covers the player. If no allowed place exists the notice waits with its 5 s clock paused, and
  shows as soon as a place is free.
- The player's box is a keep-out piece for every HUD family, by 8 px. In a short box the goal line lives in the
  top row, or gives way to the pointer and 3 s of words.

### The skill tree

- The tree clips at whole nodes, with a scroll bar on each side that has more. The chosen node is always whole.
  Where every row and column is in sight there is no window and no scroll bar.
- A skill's badge, its cost as "★ 2" or its tick, sits inside the skill's top right corner, 2 px or more inside
  the box, in 12 px type or more. It adds no height and is 8 px or more below the tab strip. The picture sits at
  the lower left and is 16 px or more.
- The focus ring goes round the whole skill and never crosses a badge's words: its stroke keeps 2 px or more
  from every glyph of a badge.
- In a short box the points move to the top row, as the star and the number. Two skills in one column keep
  16 px between them. The tree gives a column to the card before the card loses a line of its words.

### The goal, the map and loading

- The goal is a gold flag everywhere: on its chip, on the goal and on the pointer at the edge.
- The minimap can be pressed. A tap opens Select on the Map tab.
- The full map pans and zooms, with Zoom in, Zoom out and find-me buttons. The legend is chips on the map. A
  kind with nothing found is not listed, and the flag is never cut at the edge. "Not found yet" and "Show" go.
- Loading words sit on a band at the bottom of the picture. A tip line is allowed.
- A shop's Buy and Sell are one switch and its stock is in words. A recipe's part reads "5 / 2", have and need,
  and recipes that can be made come first. A stat's change reads "2 → 5 ▲ +3". Counts on the Stats tab are plain
  numbers, not tiles that look pressable.

### Hits

- A hit draws a thin red band on the side it came from and an arc at the player, red on a white rim.
- The arc is at full opacity at every Less motion level and held 0.6 s or more. At Normal it fades out after the
  hold. At Less it has no fade and no glide, and only the red at the screen's edge is halved. At None it has no
  fade, no glide and no red at the screen's edge. This replaces "nothing at None".
- With Hit flash off nothing is drawn.
- The arc's core is Normal's red at every contrast level. A defeat is a burst.

### The sound ring

The ring replaces marks at the screen's edge. Each heard sound is a mark on a ring round the player, at the
sound's bearing, whether or not its place is in view. The limit of four, the renewal by a repeat, the read-aloud
and the one Sound marks setting stay. No size option and no separate switch for name tags is added.

Core's `audio` carries five more facts for it.

```ts
export type SoundOptions = {
  // ...as today, and:
  /** The icon a mark shows. A sound with none shows sound waves. */
  markKind?: 'steps' | 'door' | 'bell' | 'voice' | 'pickup' | 'beast'
  /** A danger. A flag beside the kind, so a danger mark still shows what it is. */
  danger?: boolean
}
export type Heard = {
  // ...as today, with `markKind` and `danger` carried from the options, and:
  /** True inside the sound's `reach.near`. */
  near: boolean
  /** For a 3D-looking game: the sound is above or below the listener. */
  lift?: 'above' | 'below'
}
export type Listener2D = {
  position2D: Vector2D
  width: number
  /** The camera's facing, for a 3D-looking game. */
  facing?: number
}
```

`audio` is 468 of 550 and takes these in about 20 lines.

- A mark is an icon in a disc with one or two wings along the ring. A wing has three lengths by loudness: 10%,
  20% and 32% of the ring's smaller radius.
- Two neighbours keep 6 px or more between their drawn ends and share the span between them. When one is a
  danger, it takes its length first. A stub under 4 px is not drawn, or under 9 px for a danger, the least that
  carries a tooth. Every mark keeps one wing. A name may take one of its mark's wings, never the last.
- A danger mark is a diamond with teeth that holds its kind's icon, with a light "!" bubble beside it. It is
  never red and never gold, and reads in greyscale and in every palette. No other mark has teeth or the bubble.
- A name tag stands 4 to 16 px from its badge, on the side away from the player, 8 px clear of every other
  piece. With no place there it may stand to 32 px from the badge, or to 16 px past the tip of the mark's longer
  wing. Names are placed in this order: danger, a mark with "+", very close, loudest. A name that finds no place
  is not drawn, and the mark is still read aloud.
- A mark that stands for more sounds shows "+" and always has its tag, "{name} +{count}" with the loudest
  sound's name (`soundMore`).
- In a 3D-looking game the top of the ring is ahead and the bottom is behind. An "ahead" bar is always drawn,
  over the marks, so a mark on the lower half reads as behind without its name.
- The icon's disc is 30 px, then 35 and 39 px at the two bigger text sizes. A short box caps it at 32 px.
- The ring keeps 8 px from every piece and from the player, 6 px from the box's edge and 8 px outside the hit
  arc. It cannot be pressed or focused.
- A ring shrunk for a notice sets its wings from the size it had before, so every wing keeps its length in
  pixels. A size at which a wing would be shorter, would drop under its floor, or a name tag would be lost is
  not taken.

### Contrast and the pads

- Most contrast never lowers a contrast. Every pair of drawn colours measures at Most contrast what it measures
  at Normal or more. Yellow marks the open tab, the main button and the focus ring. A chosen row, node or pin
  has a white double line. HUD chips are white with a black line, and notices are black with a white line of
  1.5 px. A notice's words keep 4.5:1 at More and at Most.
- The shell's setting is "More contrast" and its levels are Normal, More and Most. This spec says "Most
  contrast" for the top level.
- In a short box the touch pads use one layout, shared with step 14b. A is 80 px with its centre 52 px in and
  56 px up from the bottom right corner. B, X and Y are 60 px at 130 and 38, 186 and 81, and 140 and 141. Every
  pad keeps 8 px or more from every other and 6 px or more from the box's edge.

### Words the mockups added

| Key | English | Used by |
|---|---|---|
| `worn` | Worn | Equipment |
| `inStock` | {count} in stock, with plural forms | shop |
| `mapZoomIn`, `mapZoomOut`, `mapFindMe` | Zoom in, Zoom out, Find me | the map |
| `mapGo`, `mapStay` | Go, Stay | the map's travel question |
| `skillReady` | Ready | Skills |
| `back` | Back | a game screen, if the shell has none |
| `goalNew` | New goal | the goal's notice |
| `rowOf` | Row {at} of {count} | position dots, read aloud |
| `soundFrom` | {name}, {side} | the ring, read aloud |
| `sideLeft`, `sideRight`, `sideUp`, `sideDown`, `sideAhead`, `sideBehind` | left, right, up, down, ahead, behind | the ring |
| `sideTwo` | {a} and {b} | the ring |
| `soundAbove`, `soundBelow`, `soundClose` | above, below, very close | the ring |
| `soundMore` | {name} +{count} | a mark that stands for more sounds |

All Spanish in the mockups is a draft, for fit only.

## Line budgets

Counted at `main` 4dcf4d82 with `bun scripts/check-line-budgets.ts`. A part that would pass its budget is split,
never raised, and this step raises none. Each unit counts again before it starts. The "after" numbers are
estimates.

A new core feature is added to the layer list in `packages/core/tests/architecture.test.ts` and to `coreParts` in
`scripts/check-line-budgets.ts`, in the same pull request. A new shell feature is added to the layer list in
`packages/shell/tests/architecture.test.ts` and to one part in `packages/shell/tests/parts.ts`, in the same pull
request. The architecture tests fail until both agree.

The layer order below was checked by a script with the rule in `tests/lib/layers.ts`: a feature imports only
features before it in the list, which is `layers.indexOf(to) < layers.indexOf(from)`. The script read the two
lists in this section and the two real lists at 4dcf4d82. It found that each list here is the real one with only
the `+` names added, that each new part sits where its "Sits" cell says, and that every import named in this
section's tables goes down: 16 in core and 116 in the shell, counting the one `feel` gains.

**After the extensions spec.** The tables below were written before the owner chose the extensions package. They
still give each part's budget and what it imports. [Where each piece lives](#where-each-piece-lives) says which
package each part is built in, and no budget below is raised by the move. Core's `items`, `skills`, `trade`,
`stats` and `maps` rows move to `packages/extensions` at the same budgets. A shell part that draws one feature's
screen is a `ui-` folder there, at the same budget, and is not added to the shell's layer list.

### Core

The whole layer list after this step. A new name has a `+` before it.

```text
maths, timers, state-machine, context, content, world, game, upgrade, input, episodes, saves, plays, audio,
haptics, popups, hints, cues, reach, rules, +commands, life, levels, goals, +items, +skills, +trade, +stats,
paths-schema, +maps, paths, brains, rollback
```

| Part | Now | Step 14a | Plan |
|---|---|---|---|
| `rest` | 2014 of 2100 | `Command` and the remembered commands (about 20), `step` and `runCommandsNow` (about 30), `notice` (about 22), three feedback lines (about 14), exports and `coreKinds` (about 80) | split first: `audio` (409 lines) leaves `rest` for a part of its own. `rest` is then 1605 and ends at about 1770 |
| `audio` (new part, the existing feature) | 409, inside `rest` | `position2D`, `reach`, `mark`, the listener, `placeSound2D`, the panner chain, `Heard` and a looping sound's renewed `Heard` (about 80) | budget 550, about 490 |
| `rules` | 355 of 450 | the `notice` action (10), `registerAction`'s options and `command` (about 18), seventeen shapes and seven prefixes (about 32) | stays, about 415 |
| `commands` (new) | none | `commandRunner` | budget 80, about 30 |
| `helpers` | 360 of 450 | `marker` and `takeMarkers` in `hints` (about 28) | stays, about 388 |
| `rollback` | 329 of 450 | `actions` and the predicted input (about 6) | stays |
| `life` | 115 of 250 | `from2D` (about 4) | stays |
| `items` (new) | none | the `items` kind, giving, taking, using, equipment, its actions | budget 300, about 220 |
| `skills` (new) | none | the `skills` kind, status, unlocking, its action | budget 150, about 100 |
| `trade` (new) | none | the `shop` and `recipes` kinds, buying, selling, crafting, their actions | budget 300, about 220 |
| `stats` (new) | none | the `stats` kind, counts, earning, its action | budget 150, about 95 |
| `maps` (new) | none | the `map` kind, finding, pins, travel, its actions | budget 250, about 180 |
| `content` | 779 of 800 | nothing | not touched: the checks across files are each feature's own functions |
| `tools` | 2178 of 3000 | the checks above (about 230), and `select` in `screenKinds` (1) | stays |
| `rooms` | 595 of 800 | the input's `commands` (about 8) | stays |

What each new core feature imports, and each existing one that gains an import.

| Feature | Imports |
|---|---|
| `commands` (new) | `rules`, `game`, `context` |
| `items` (new) | `rules` |
| `skills` (new) | `rules` |
| `trade` (new) | `rules`, `items`, `haptics` |
| `stats` (new) | `rules`, `popups` |
| `maps` (new) | `rules`, `levels`, `life`, `paths-schema`, `maths` |
| `rules` | gains `popups` |

### Shell

New shell parts, lowest first. Each is one feature folder of the same name.

| Part | Sits | Budget | Imports |
|---|---|---|---|
| `game-formats` | after `formats` | 200 | `formats` |
| `pause-holders` | after `bus` | 60 | none |
| `edge-pointer` | after `safe-box` | 80 | none |
| `hud-show` | after `shows` | 120, set by the extensions and HUD spec's unit HUD-1 | none |
| `notices` | after `progress`, before `parts` | 180 | `theme` |
| `loading-art` | after `error`, before `loading` | 80 | `formats` |
| `hit-marks` | after `hud-bar` | 120 | `bus`, `settings`, `theme`, `edge-pointer`, `host` |
| `sound-marks` | after `hit-marks` | 120 | `bus`, `settings`, `theme`, `edge-pointer`, `hud-show`, `host` |
| `goal-line` | after `sound-marks` | 100 | `formats`, `hud-show`, `host`, `theme` |
| `goal-marks` | after `goal-line` | 150 | `edge-pointer`, `host`, `theme` |
| `minimap` | after `goal-marks` | 200 | `formats`, `goal-marks`, `hud-show`, `host`, `theme` |
| `select-button` | after `minimap`, before `hud` | 100 | `host`, `theme`, `touch-places` |
| `focus-moves` | after `lobby`, before `credits` | 80 | `lobby` |
| `tab-strip` | after `screens` | 100 | `theme` |
| `item-tile` | after `tab-strip` | 100 | `host`, `theme` |
| `item-wheel` | after `item-tile` | 200 | `item-tile`, `game-formats`, `host`, `theme`, `remap` |
| `inventory` | after `item-wheel` | 250 | `tab-strip`, `item-tile`, `scroll-bar`, `screens`, `host`, `theme` |
| `equipment` | after `inventory` | 200 | `item-tile`, `inventory`, `scroll-bar`, `screens`, `host`, `theme` |
| `skill-tree` | after `equipment` | 250 | `scroll-bar`, `screens`, `host`, `theme` |
| `stats-screen` | after `skill-tree` | 150 | `hud`, `scroll-bar`, `host`, `theme` |
| `map-screen` | after `stats-screen` | 300 | `minimap`, `goal-marks`, `fold`, `screens`, `host`, `theme` |
| `shop` | after `map-screen` | 250 | `item-tile`, `inventory`, `fold`, `screens`, `host`, `theme` |
| `crafting` | after `shop` | 200 | `item-tile`, `screens`, `host`, `theme` |
| `select-menu` | after `crafting`, before `play-overlays` | 200 | `game-formats`, `pause-holders`, `tab-strip`, `inventory`, `equipment`, `skill-tree`, `stats-screen`, `map-screen`, `shop`, `crafting`, `host`, `theme` |
| `game-port` | after `navigate`, before `debug-frame` | 120 | `host`, `pause-holders`, `select-menu`, `play-input`, `play`, `navigate` |

Three places follow from what must import what.

- `tab-strip` sits below `inventory`, so Inventory, `select-menu` and step 14b's Journal each import it downward.
  The strip was first drawn inside `select-menu`, which the Journal could not have imported.
- `play-overlays`, which step 14's H-1 merged just above `screens`, stays just below `root`. Every game screen
  part goes in between `screens` and it. It then sits above `hit-marks`, `sound-marks`, `goal-marks`, `item-tile`
  and `item-wheel`, the four it mounts and the one the wheel draws with.
- `sound` sits after `rumble`, where H-1 left it (`remap`, `device`, `rumble`, `sound`). Step 14a moves neither.

The shell's whole layer list after this step. A new name has a `+` before it. The four parts H-1 merged, `rumble`,
`hud-bar`, `credits` and `play-overlays`, are in their real places.

```text
formats, +game-formats, words, bus, +pause-holders, online-port, online-play, settings, seats, player-chip, theme,
safe-box, +edge-pointer, touch-arcs, touch-places, touch-drop, graphics, page, top-bar, press-to-start, remap,
device, rumble, sound, shows, +hud-show, access, scroll-bar, modals, progress, +notices, parts, error,
+loading-art, loading, local-input, room-session, host, frame-counter, startup, hud-count, clear-row, hud-bar,
+hit-marks, +sound-marks, +goal-line, +goal-marks, +minimap, +select-button, hud, live, card-place, live-card,
pad-pictures, banner-hints, hint-pages, controls-banner, strip, hint-place, hint-hold, hint-list, hint-markers,
hint-look, action-hints, letters, languages, touch-controls, capture, controls-screen, player-controls,
save-picture, saves-screen, fold, replay, film, slider, join, lobby, +focus-moves, credits, screens, +tab-strip,
+item-tile, +item-wheel, +inventory, +equipment, +skill-tree, +stats-screen, +map-screen, +shop, +crafting,
+select-menu, play-overlays, root, flow, next-episode, speed, round, preload, pointer, play-input, retry-point,
play, ask-first, screen-focus, navigation-options, room-navigation, navigate, +game-port, debug-frame, debug-rows,
debug, fit, watch, api, make-host, load-files, room-loader, start
```

Existing shell features that gain an import. Each goes down the list above.

| Feature | Gains an import of |
|---|---|
| `parts` | `notices` |
| `saves-screen` | `notices` |
| `flow` | `notices` |
| `loading` | `loading-art` |
| `host` | `pause-holders` |
| `hud` | `hud-show`, `goal-line`, `minimap`, `select-button` |
| `play-overlays` | `hit-marks`, `sound-marks`, `goal-marks`, `item-wheel` |
| `root` | `focus-moves`, `select-menu` |
| `navigation-options` | `host` |
| `debug` | `pause-holders` |
| `load-files` | `game-formats` |
| `start` | `pause-holders`, `select-menu`, `game-port`, `loading-art` |

`packages/shell/src/kinds.ts` is no feature. It imports `game-formats` in place of `formats`.

Existing parts this step touches.

| Part | Now | Step 14a adds | Plan |
|---|---|---|---|
| `formats` | 362 of 450 | two HUD items, the flow's `select`, the page's `ruleMemory` and `loadingArt`, `soundMarks` (about 28) | stays, about 390. Its table of kinds is renamed `formatKinds` in place. The `select` kind is in `game-formats` |
| `base` | 262 of 300 | the bus event `heard` (3) | stays |
| `settings` | 318 of 400 | `soundMarks` (about 4) | stays |
| `sound` | 190 of 200 | hands `playQueued`'s `Heard[]` to a `heard` callback (3). `parts.popup` takes the whole `Popup` in place (0) | stays at 193. `mixdown.ts` is not touched, since the listener is not a sound line |
| `access` | 406 of 450 | Help hearing turns Sound marks on (2) | stays |
| `pieces` | 445 of 450 | the notice's icon and count in `Popups.svelte` (about 8) | split first: `notices` takes the pop-up list and `clock.ts` out of `parts/` (about 80 lines), so `pieces` ends lower than it is |
| `loading` | 102 of 120 | the picture behind the words (about 12) | stays, about 114 |
| `room-session` | 158 of 200 | `emit` asks for a notice again with its icon, count and fills (about 2) | stays, about 160 |
| `host` | 233 of 450 | `GamePort` (about 26) | stays, about 259 |
| `hud` | 167 of 200 | `isChip` and the empty value (about 5), the two items' branches and the Select button's mount (about 10), three imports (3) | stays, about 185 |
| `input` | 549 of 600 | nothing | not touched. The shoulder buttons already arrive as `slower` and `faster`, and `Shell.svelte` hands them to the open game screen |
| `banner-hints` | 135 of 160 | the Select hint (about 4) | stays |
| `saves`, `flow` | 296 of 350, 269 of 300 | the clock's new import path (0) | stay as they are |
| `play-overlays` | 13 of 80 | mounts `hit-marks`, `sound-marks`, `goal-marks` and `item-wheel` (about 8) | stays, about 21, before step 14's own mounts |
| `root` | 347 of 350 | the input seam (7) | split first: K-0 moves the focus movers to `focus-moves`, so `root` is about 308 before V-1 and about 315 after. See [Keys, pad and touch while a game screen is open](#keys-pad-and-touch-while-a-game-screen-is-open) |
| `speed` | 22 of 100 | the wheel's factor (3) | stays |
| `round` | 130 of 150 | `drain` passes no `screen` line on (1) | stays |
| `play-input` | 22 of 80 | `commandFeed`, with its watch of `select` and `wheel` (about 50) | stays, about 72. Counted first. If it would pass 80, the watch becomes a part of its own first |
| `play` | 348 of 350 | `touched()` beside `forget()` (2) | 350 of 350. Counted first. If `play` has fewer than 2 lines free, `wireGame` sets `session.playSaved`, the store the session already hands out, and `play` is not touched |
| `online-play` | 300 of 300 | nothing | not touched: the feed is wrapped before the session receives it |
| `online-port` | 192 of 200 | the input's `commands` (about 6) | stays at about 198. Counted first. If it would pass 200, the input's shape becomes a part of its own first |
| `navigation-options` | 49 of 100 | `game`, the port's `open` and `holders` (about 3) | stays, about 52 |
| `navigate` | 437 of 450 | the `menu` holder and the loop's `playing` in K-0 (2), `gameKeys` in V-1 (2) | stays, 441. The open and close rules are in `select-menu`, and the wiring is in `game-port` |
| `debug` | 281 of 350 | the freeze becomes the `debug` holder (about 2) | stays, about 283. Step one tick and `waiting()` are kept |
| `facade` | 247 of 250 | `host.game` (2) | stays at 249. If it would pass 250, `downloads.ts` is split out first, as step 14 planned |
| `load-files` | 81 of 150 | `shellKinds` comes from `game-formats` (0) | stays |
| `start` | 657 of 700 | makes the holders and the game screens and calls `wireGame` (about 8), `sound.playing` on the holders (2), `followBack`'s depth (1), `heard` (2), the loading picture (about 6) | stays, about 676. The rest of the port's wiring is in `game-port` |
| `screens`, `replay`, `touch`, `film` | 584 of 600, 249 of 250, 457 of 460, 262 of 300 | nothing | not touched. `flowProblems`' check for `select` is `selectProblems`, in `game-formats` |

One part of step 14 is not merged at 4dcf4d82 and gains a little: `feel` reads `sidesFrom2D` (about 6). Step 14's
spec puts it after `access`, which is above `edge-pointer`. It is counted when its unit starts.

## Mockups before any new UI

**Approved.** The owner approved rev 8 of these mockups on 2026-12-19: 502 boards, none with a problem, after
revs 4 to 7 each answered a review. The seventeen surfaces are ticked below, with items 14 and 15 reworded and
three added. A later change to a surface follows the owner's 2026-12-19 rule: about 15 to 30 boards to agree a
direction, with small overlaps logged as build notes and fixed once in code and tests.

The design lane named in `AGENTS.md` draws each surface at real device sizes and the owner approves it before its
unit starts: 360 by 640, 640 by 360 with the game's box at 640 by 212, the short frames 640 by 212 and 640 by
183, 810 by 1080, 1080 by 810 and 1280 by 720. Each is drawn touch first, then with keys and a gamepad where the
surface differs, in English and in the longest of the six languages, at the biggest text size, and beside a full
set of on-screen game buttons.

- [x] 1. The Select menu's frame: the icon tab strip at every width, along the bottom on a phone.
- [x] 2. The Select button beside the pause button, and the clean screen: the same moment with nothing showing
      and with each HUD piece showing.
- [x] 3. Notices: one with an icon, one added up to "Coin ×3", three at once, beside the touch controls.
- [x] 4. Inventory: the tabs for each kind of item, the tiles, an item's card with Use and Drop, and nothing held.
- [x] 5. The quick wheel with 2, 5 and 8 items, by stick, mouse and finger, with no tabs.
- [x] 6. Equipment: the slots, the list for a slot, and a swap with each stat's change.
- [x] 7. The skill tree: locked, open and unlocked nodes, a node's card, and a tree wider than a small phone.
- [x] 8. The shop: Buy and Sell, a price, the stock, the money held, and a row that cannot be bought with its
      reason.
- [x] 9. Crafting: a recipe that can be made and one with an ingredient missing.
- [x] 10. Stats and achievements: counts, an earned achievement, one not earned and a hidden one.
- [x] 11. The goal line, the marker on the goal and the arrow at the edge.
- [x] 12. The minimap in a HUD corner, on the small phone and on the short frames.
- [x] 13. The full map: found places, the legend, the filters, pins, and the fast travel question.
- [x] 14. Hit direction and hit marks: the red band from one side and the arc at the player, a hit mark, a defeat
      mark; at Less motion Normal, Less and None; with Hit flash off; and at Most contrast. The still arc is held
      0.6 s at every level.
- [x] 15. The sound ring round the player in place of marks at the edge: one, four and more than four sounds, a
      very close one, above and below, behind (3D), with a name tag and without, a danger mark with its kind's
      icon and its "!" bubble, with the pad layout of a short box; and the Sound marks row under Accessibility.
- [x] 16. Loading art: the page's picture and a level's, with the tip over each, and the moment before it fades
      in.
- [x] 17. The five example pages, each with the top bar, Click or Tap to try and the controls strip.
- [x] 18. Notices: three at once, one in a short box with the others waiting, the lane 5 s on (stale item notices
      let go), a notice given room beside the ring, the ring shrunk for a notice beside the same ring before it,
      and an item notice in its short form beside the player.
- [x] 19. Position dots wherever one row is in sight of several.
- [x] 20. The touch pads of a short box with the Quick items button and its count badge.

The mockups settled the four points this spec left to them. Each tab has its icon. The Select button has a grid
glyph and no word. A sound is a mark on the ring whether or not its place is in view. The wheel opens 8 px or more
clear of the player and of the pads, from its own Quick items button.

## The examples

Each lives in the Examples repository, is played by touch first and also by keys, mouse and gamepad, and ships
with a readme, a harness case, feature-map rows and a row in the `find-an-example` skill's index. Each page file
sets `topBar` with its `source`, `pressToStart` and `controlsBanner`. Each has a Node test that records a play with
its menu commands, replays it and expects the same hash, and a second that saves in the middle and loads.

1. **Pack and gear.** A figure in a yard with apples, a hat and an axe to take. Each Take fires a notice, and
   three coins read "Coin ×3". Select opens Inventory with a tab for tools and one for food. Holding the wheel
   slows the yard and picks the apple, which heals. Equipment wears the hat and shows Warmth rise before the swap.
2. **Shop and craft.** A smith and a workbench. Use on the smith opens the shop: buy an axe for coins, sell ore.
   Use on the bench opens crafting: two ore and a stick make an axe. The money and the counts change at each press
   while the game is held.
3. **Grow and track.** Each task done gives a skill point. Skills unlocks Strong arm, then Long reach, which needs
   it. Stats counts steps and items found. The first unlock earns an achievement and its notice.
4. **Find your way there.** Two rooms and a gate. The goal line names the next goal, a marker sits on it, and an
   arrow points to it when it is out of view. The minimap shows while the figure walks. The Map tab shows the
   places found, takes a pin, and travels to the far gate once it is open. The page names a loading picture.
5. **Where it came from.** A figure between two traps and a bell. A hit from the left lights the left edge. The
   figure's own hit leaves a mark on a target, and the last one a defeat mark. The bell is heard from its side and
   fades with distance. With Sound marks on, a mark points to it.

The Site gets a preview row for each, in the order above.

## Units

Core and shell units that draw nothing new come first and do not wait for a mockup. Step 14a starts after step 14.
Step 14's H-1 is merged at 4dcf4d82, so no unit waits for it. V-5 still waits for step 14's U-1.

| Unit | Repo | Waits on | Output | Criteria |
|---|---|---|---|---|
| K-0 | Framework: core, shell, rooms, tools | step 14 | `PlayerInput.commands`, `Game.command`, `runCommandsNow`, `commandRunner`, the rule manager's `command`, the ring's and both protocols' changes, `commandFeed`, the session's `touched()`; the `notice` action and core `notice`, with the whole `Popup` handed on by `sound.ts` and by `room-session`'s `emit`; `pause-holders`, with the flow and the debug window moved onto it, Step one tick and "Click to try" kept, and `sound.playing` following the holders; `GamePort`, `createGameScreens` and `game-port`'s `wireGame`; `shellKinds` from `game-formats`, and `select` in the tools' `screenKinds`; the `audio`, `notices`, `game-formats` and `focus-moves` splits with no change a player can see, `clock.ts` and its three importers moved with `notices` | B1 to B9, B60 to B65 |
| K-1 | Framework: core, tools | K-0 | `items`, equipment, the `items` kind, their actions and checks | B10 to B13 |
| K-2 | Framework: core, tools | K-1 | `skills` and `trade`, the `skills`, `shop` and `recipes` kinds, their actions and checks, the `screen` line, which `trade` writes through `haptics` | B14 to B18 |
| K-3 | Framework: core, tools | K-0 | `stats`, `maps`, `marker`, the `stats` and `map` kinds, their actions and checks | B19 to B24 |
| K-4 | Framework: core, shell | K-0 | sound placed in 2D, the listener, `Heard`, also for a looping marked sound each time it is asked for again; `hitFlash`'s direction and `hitMark`; `edge-pointer`; `loadingArtFor` and the page file's `loadingArt` | B25 to B29, B66 |
| M-14a | mockup, design lane | this spec | the twenty surfaces above. Approved by the owner on 2026-12-19, rev 8 | done |
| V-1 | Framework: shell | K-0, M-14a | `tab-strip`; `select-menu`'s frame and `GameScreens.svelte`; the input seam in `Shell.svelte` and `navigate.ts`, and `followBack`'s depth; `select-button` and the joined control; the notice's look, lane and room; `position-dots`. `hud-show` is HUD-1's and is merged first | B30 to B35, B67 to B70, B76, B77, B79, B83, B84 |
| V-2 | Framework: extensions, shell | K-1, V-1 | `item-tile`, `inventory`, `item-wheel` with the Quick items button, `equipment`; the short-box pad layout | B36 to B40, B78 |
| V-3 | Framework: extensions | K-2, K-3, V-2 | `skill-tree`, `shop`, `crafting`, `stats-screen` | B41 to B45, B80 |
| V-4 | Framework: extensions, shell | K-3, K-4, V-1 | `goal-line`, which shows the first open goal that is not optional; `goal-marks`, `minimap`, `map-screen`; the HUD's `isChip` and its two new items | B46 to B50, B71 |
| V-5 | Framework: shell | K-4, M-14a, step 14's U-1 | `hit-marks`, the red edge's sides, `sound-marks`, which a looping sound's `Heard` renews, the Sound marks setting, the loading picture; the ring's five facts in core's `audio` | B51 to B55, B72 to B75, B81, B82 |
| X-1 to X-5 | Examples | the units each uses, published as preview packages | the five examples, one pull request each | B56 to B58 |
| S-1 to S-5 | Site | its example merged | the five preview rows | B59 |

K-0 to K-4 and M-14a are done. The V units wait on the [extensions and HUD
spec](2026-12-19-extensions-and-aaa-hud-design.md#units)'s EX-1, EX-2 and HUD-1, which move K-1 to K-3's features
into `packages/extensions`, give the shell its seams and replace the fixed show table. V-1 and V-5 then run beside
one another, and V-2 to V-4 follow V-1. Each unit ends with the feature map, the READMEs of the packages it
changed, and the roadmap and queue rows brought up to date. Step 14a is done when every unit is merged and the
owner has approved the real screenshots.

## Acceptance criteria

Each is a named test, a measured number or a picture a reviewer reads.

**Commands, notices and pause holders (K-0)**

- B1. A recorded play whose inputs hold commands replays to the same hash. The same play with one command taken
  out ends on a different hash.
- B2. Running a command with `runCommandsNow` and then stepping the tick that `withRunCommands` hands on gives the
  hash of stepping one tick whose input holds that command. The command's action runs once in each.
- B3. After `runCommandsNow`, a load or a new game leaves nothing for `withRunCommands` to hand on.
- B4. A command whose name is not registered, one not registered with `player: true` and one with a wrong value
  each change nothing, return false and never throw. `items.give` sent as a command gives no item.
- B5. In a rollback session a command sent late is run once in the confirmed state. A predicted input never holds
  a command. Two peers end on the same confirmed hash.
- B6. The room's relay and the shell's port both refuse an input with five commands, a name of 49 characters or a
  nested value.
- B7. A rule with a `notice` action writes one line, from JSON and from code, with the same hash as the game with
  the rule removed. Two notices with the same words, icon and player in one tick are one line with a count of 2.
  `{ "type": "notice", "count": 0 }` fails `automata check` with its file, line and fix.
- B8. Local play steps only while no holder holds. With `select` and `debug` both held, letting `debug` go steps
  no tick. Setting a holder twice and letting it go once frees it. `free('debug')` is true while `debug` alone
  holds and false while `select` holds too. `pauseHolderNames` has no name for a sequence.
- B9. Every existing journey and golden picture passes unchanged, but for the pop-up list's pictures, which the
  owner approved again with the dark notice lane. `bun scripts/check-line-budgets.ts` shows
  `core/rest` at 1800 or under and `shell/pieces` under 445.

**Items and equipment (K-1)**

- B10. `giveItem` with a stack of 9 and 8 held adds 1 of 3 and answers 1. `takeItem` of 2 with 1 held changes
  nothing and answers false.
- B11. `items.use` on an item with `use` fires `item.<id>` once and takes 1 when it `spends`. On an item with a
  `slot` it equips. On any other item it changes nothing.
- B12. Wearing an item with `attack: 2` raises `stat.attack` by 2 and taking it off lowers it by 2. Wearing a
  second item in the slot takes the first off. `equipChange` answers the difference before the swap and changes
  nothing.
- B13. An `items` file with a repeated id, an item whose `slot` is not listed and a stack of 0 are each a problem
  with a file, a line and a fix. A save in the middle loads to the same items, what is worn and the same hash.

**Skills, shop and crafting (K-2)**

- B14. A node is `locked` until its `needs` are unlocked, then `open`. Unlocking takes its cost and fires
  `skill.<id>` once. With too few points nothing changes.
- B15. `automata check` names a skill that needs itself through a chain and two nodes in one cell.
- B16. `buy` answers `no-money`, `no-stock`, `no-room` and `closed` in those cases and changes nothing. A bought
  item with a stock of 1 leaves a stock of 0, through a save and a load.
- B17. `craft` takes every ingredient and gives what the recipe makes, or changes nothing and answers `missing`.
- B18. `shop.open` writes one `screen` line and leaves the hash as it was. A replay passes no `screen` line on.

**Stats, maps and markers (K-3)**

- B19. `earn` sets the flag and writes one notice the first time, and nothing the second.
- B20. `statCount` reads a quality and an item's count. A count with two of `shows`, `quality` and `item` is a
  problem with a file, a line and a fix.
- B21. A place 1 unit outside its `reach` stays not found. Inside, it is found on that tick and stays found
  through a save and a load.
- B22. Eight pins fill the slots, the ninth answers null, and taking one away frees its slot.
- B23. `map.travel` to a found place whose `when` passes asks for a level change that replays to the same hash.
  It is refused for a place not found, while dead and while a level change runs.
- B24. A map whose place lies outside its `paths` grid, and a `travel` to a door that is not there, are each a
  problem with a file, a line and a fix. `marker` and `listenFrom2D` leave the hash as it was.

**Sound, hits and loading art (K-4)**

- B25. `placeSound2D` answers a pan of 0 at the listener's `x`, -0.8 at the view's left edge and beyond, a gain of
  1 inside `near`, 0.5 half way to `far` and 0 from `far`.
- B26. In a browser test, a sound at the view's left edge has at least four times the level in the left channel
  that it has in the right. The same sound with no `position2D` has equal levels.
- B27. A round with placed sounds replays to the same hash, and its saved video holds each of them with equal
  levels in both channels.
- B28. `sidesFrom2D` of a direction to the left answers 1 for the left side and 0 for the right. `edgePoint2D`
  answers `inside` for a place in the box and a place on the edge for one outside.
- B29. `loadingArtFor` answers the save's level's picture, then the episode's, then the page's, then nothing, in
  that order.

**Select and the clean screen (V-1)**

- B30. The `select` action, a pad's `button:8` and a tap on the Select button each open Select. Each of the five
  ways to close it closes it. A browser journey does it by touch, keys and gamepad.
- B31. With Select open in local play, the game's tick does not change. In an online match the tick keeps
  counting, the player with Select open sends idle inputs, and the other player moves on the first one's screen.
- B32. The tabs are icons at every width: at 320, 360, 479, 480 and 1280 px no drop-down is drawn. On a phone
  the strip is along the bottom and the title names the open tab. On a computer the title is "Select". Under
  320 px the bar's gaps shrink before any tab does, and every tab stays a 44 px target. Each tab is reached by
  touch, by keys and by a pad's shoulder buttons. `tab-strip` imports no shell feature but `theme`.
- B33. Start with Select open leaves Pause showing and `select` not held. Select does not open in a replay.
- B34. A notice that adds up reads "Coin ×3" and leaves 5 s after the last one. A fourth notice removes the
  oldest. No notice overlaps an on-screen control at any tested size.
- B35. Each HUD piece of this step follows the show rule, proved by the extensions and HUD spec's criteria H1 to
  H16. Select and the notices match the approved mockup at each size, in the six languages, at each text size.

**Inventory, wheel and equipment (V-2)**

- B36. The Inventory tab lists the items held under each kind and under All. Use and Drop each change the count
  shown at once, in a held game.
- B37. The wheel opens while its action is held, and from a tap on the Quick items button, after which it stays
  open. A hold on the Select button opens nothing. A stick, the mouse and a dragged finger each pick. Letting go
  in the middle sends no command.
- B38. With the wheel open the measured tick rate is 15 a second at Game speed 100%, and 0 with `"play": "hold"`.
  Online it stays 60.
- B39. A swap in Equipment shows each stat's change before it is made, and the values after match `equipChange`.
- B40. Each of the three parts matches its mockup at each size, and every tile is a 44 px target or more.

**Skills, shop, crafting and stats (V-3)**

- B41. A locked, an open and an unlocked node differ by more than colour. Unlock changes the node and the points
  shown at once.
- B42. Use on the smith opens the shop and holds `screen`. Three buys change the money shown three times while the
  tick stays the same. A replay of the round ends on the same hash and never opens the shop.
- B43. A row that cannot be bought is dimmed, takes the focus and has its reason read aloud.
- B44. Make is dimmed while an ingredient is missing and makes the item once all are held.
- B45. A hidden achievement shows "Hidden achievement" until it is earned. Each of the four parts matches its
  mockup at each size and in the six languages.

**Goal, minimap and map (V-4)**

- B46. The goal line shows for 4 s when the first open goal changes, after play resumes and after a peek, then
  goes. It is read
  aloud once for each change.
- B47. A goal marker in view sits on its place. Out of view, the arrow sits on the safe box's edge and points to
  it within 2 degrees.
- B48. The minimap shows while the player moves and for 3 s after, and for 3 s after a place is found, the goal
  changes and a peek. At rest it is hidden, even with a goal out of view. With
  `"show": { "when": ["always"] }` it never goes. A tap on it opens Select on the Map tab.
- B49. The Map tab draws no place that is not found. A filter hides its legend entry's places. A pin set there is
  on the minimap and in the save.
- B50. Travel here asks first, closes the menu on Yes and arrives through the level fade. A browser journey does
  it by touch, keys and gamepad.

**Hits, sound marks and loading art (V-5)**

- B51. A hit from the left draws the band on the left edge at least twice as bright as the right, and the arc at
  the player on its left. With Less motion at Less the red at the screen's edge is half. At None no red is drawn
  at the edge. The arc is as B73 says at every level. With Hit flash off nothing is drawn (B72). The sound still
  plays.
- B52. A hit mark shows for 0.3 s at the hit's place, and a defeat mark differs from it by shape.
- B53. With Sound marks off no mark is drawn. With it on, a marked sound draws a mark on the ring round the
  player, at the sound's bearing, for as long as it plays, in view or out of it, and at most 4 show (B74, B75).
- B54. The loading picture never shows before 300 ms. A load that takes 150 ms shows nothing. With the picture's
  file held back, the load ends at the time it ends with no `loadingArt`, within 50 ms.
- B55. The tip over each picture passes the contrast rule the theme tests already use. Each part matches its
  mockup.

**Examples and Site (X, S)**

- B56. Each example's Node test replays its recorded play, menu commands included, to the same hash and loads a
  mid-play save to the same end hash.
- B57. Each example's harness case passes by touch, keys and gamepad at the three sizes, upright and sideways where
  the example supports it, with its top bar, Click or Tap to try and controls strip.
- B58. Each example's real screenshots at every size are shown to the owner inline and match its mockup.
- B59. Each Site preview row loads its example and passes the Site's own checks.

**Added in the revision (K-0, K-4, V-1 and V-4)**

- B60. K-0. After the `focus-moves` split every existing journey and golden picture passes unchanged, and
  `shell/root` is 320 lines or under with its budget still 350.
- B61. K-0. With `debug` alone held, Step one tick steps exactly one tick. With `select` held too it steps none.
  Before "Click to try" no tick is stepped, with or without a holder.
- B62. K-0. A notice with an icon, a count of 2 and a fill reaches the page's pop-up list with all three: once in
  local play, and once after an online correction simulates its tick again.
- B63. K-0. A command run in a held local game leaves `playSaved` false, so Pause then Main menu asks before it
  leaves. With no command run it does not ask.
- B64. K-0. With the view on `play`, `sound.playing` is false while any holder holds and true again when the last
  one lets go.
- B65. K-0. `automata check` reads a `select` file in `public/screens/` with no problem, and names one in
  `public/content/` with its file and the folder to move it to. The page loads the same file through `shellKinds`.
- B66. K-4. A looping marked sound asked for on every tick for 5 s answers a `Heard` each time its gain is above
  0, and none while its gain is 0.
- B67. V-1. With Select open in local play, a browser journey proves each of these: ArrowDown and the d-pad's down
  each move the focus one row, a d-pad held for 1 s moves it more than once, Tab moves it and ticks, the right
  stick scrolls a tab longer than its box, each shoulder button changes the tab, A presses the focused row, and
  Escape and B each go one step back. The game's tick does not change, and no action bound to one of those keys
  or buttons is down in the game's next input.
- B68. V-1. Under an open Select, shop or crafting screen no on-screen game control and no action hint is drawn.
  Both return when it closes. The key or the button that closed it is not a press in the game's next input.
- B69. V-1. With a card open in Select, the browser's Back closes the card, a second Back closes Select, and a
  third pauses, as Back does in play today.
- B70. V-1. `bun scripts/check-line-budgets.ts` shows `shell/root` at 350 or under and `shell/navigate` at 450 or
  under, and `packages/shell/tests/parts.ts` holds no budget higher than it does at 4dcf4d82.
- B71. V-4. With an optional goal first in the file and open, the goal line shows the first open goal that is not
  optional. A HUD file with a `goal` and a `minimap` item beside the four chip types passes `pnpm typecheck`,
  every chip's value and read-aloud name is as before, and `shell/hud` is 200 or under.

**What the approved mockups added (rev 4 to rev 8)**

- B72. Hit flash off. With Hit flash off, a hit draws no arc, no band and no red edge at any Less motion level.
- B73. The still arc. A hit's arc at the player is at full opacity for 0.6 s or more at Less motion Normal, Less
  and None. At Less and None it has no fade and no glide. At None no red is drawn at the screen's edge. Its rim
  against its core, and the arc against its ground, measure 3:1 or more on the drawn pixels at every level, and
  Most contrast does not lower either.
- B74. The sound ring. A heard sound with Sound marks on draws a mark on the ring at the sound's bearing, not at
  the screen's edge. The ring keeps 8 px from every piece and from the player, 6 px from the box's edge and 8 px
  outside the hit arc. It is never red or gold, cannot be pressed or focused, and shows four marks at most. No
  sound is dropped.
- B75. Ring marks. Two marks keep 6 px or more between their drawn ink. Every mark keeps one wing or more. A
  danger wing is 9 px or longer and carries a tooth, and no other mark has teeth. A mark that stands for more
  sounds shows "+" and always has the tag "{name} +{count}".
- B76. Stale notices and room. An item notice that has waited 5 s behind another notice is added to a notice of
  the same thing or dropped, and the log keeps it. A goal change and an achievement never go stale. A notice
  with no notice ahead of it is given room in this order: the ring's guide line is not drawn; the ring shrinks;
  the notice takes the top row; the notice takes any free place that is not across the player or under them,
  where an item notice may show its picture and count alone, with its full name read aloud and in the log. No
  notice ever lies across the player or under them. If no allowed place exists the notice waits with its 5 s
  clock paused and the log keeps it. It never goes stale for lack of room.
- B77. Position dots. A list that shows one row of several draws one dot a row, five at most, the row in sight
  the large one, with the spoken name "Row {at} of {count}". The dots are not a control.
- B78. The pad layout. In a short box the four pads and the stick keep 8 px or more from each other and 6 px or
  more from the box's edge, at the places this spec gives, the same in step 14b.
- B79. Type size. No row sets its name smaller than the chosen text size to fit.
- B80. The skill tree's room. In every box the chosen skill's focus ring keeps 4 px or more from any edge that
  cuts it and from the tab strip, and every badge is whole. A badge is inside its skill's top right corner and
  8 px or more below the tab strip. No focus ring runs across a badge's words: its stroke keeps 2 px or more
  from every glyph of a badge.
- B81. Danger shows its kind. Every danger mark on the ring shows the icon of its sound's kind, or the sound
  waves when the game gives none, inside the diamond, and the "!" bubble beside it. No other mark carries the
  bubble. Both read in greyscale and in every palette.
- B82. A ring shrunk for a notice. While the ring is shrunk every wing is as long, in pixels, as it was at the
  ring's full size, no wing is under its floor, and every name tag the full ring had is drawn. A size that
  cannot keep all three is not used.
- B83. Words in chips, notices and name tags. Every line of words in a status chip, a notice and a sound's name
  tag ends 8 px or more before the side of its piece. Above and below, letters keep 5 px in a chip and 3 px in a
  notice and a name tag. The goal chip is as wide as its longest word and its padding, or wider.
- B84. Most contrast never lowers a contrast. For every board, each contrast pair measured on the drawn pixels
  at Most contrast is not under the same pair on the same board at Normal.

The rules of rev 4 that came with no number are each checked under one of these or under a criterion they
changed. Icon tabs at every width and the phone's bottom bar are B32. The joined Select and Pause control, at 89
by 44 px with 44 px targets, is checked with B30 and B78. Rows of 44 px with their dots are B77 and B79. Whole
rows with a scroll bar and no fade are checked with B40 and B45, where a list in a short box shows no fade and
no sliver of a next row.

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
gamepad. K-0 also plays an online match in two browser windows with Select open in one. Sound from each side
through real speakers, a screen reader and the owner's devices are tried in the owner's walk, since no emulation
proves them. Examples and Site run their own roots' checks. A check that could not run is reported as not run.

## Calls made under overnight recommendation authorization

The owner's word of 2026-12-19 was "go with recommendations until I wake up". Every call below was made under it.
None is the owner's own choice yet. The owner may keep or overrule each one, and nothing is built until the
mockups are approved, so overruling any of them costs a change to this spec and no code.

**Since then.** The owner approved rev 8 of the mockups on 2026-12-19. Two calls below are overruled
by that approval, and the rest stand. Answer 2a (a drop-down under 480 px) is replaced by icon tabs at every
width. The written call that a 0.3 s hold on the Select button opens the wheel is replaced by the Quick items
button. The owner also chose the extensions package and the `"show"` rules, which the
[extensions and HUD spec](2026-12-19-extensions-and-aaa-hud-design.md) records.

### The six pre-spec answers

| # | Question | Taken (the recommendation) | Why | If overruled |
|---|---|---|---|---|
| 1 | How does a menu action reach a replay, a rollback and an online match? | **1a.** `PlayerInput` gains an optional `commands` list, run at the start of the next stepped tick through registered rule actions | one path for code, JSON and menus. A recording and a peer already carry inputs, so they carry menu actions with no second channel | the "Menu commands" section and K-0 change. Every screen's buttons call the replacement |
| 2 | What do Select's tabs become on a small phone? | **2a.** An icon tab strip, one drop-down under 480 px | the owner asked for tabs here on 2026-12-16 and ruled for drop-downs on narrow screens on 2026-12-09. This gives each where it fits | surface 1 of the mockup and criterion B32 change. No core change |
| 3 | Does Select pause an online match? | **3a.** Select opens over live play online. Only local play is held | one player's menu cannot stop another player's game. The pause screen already works this way online | the "Pause holders" section and B31 change |
| 4 | When does loading art show? | **4a.** A picture for the page and one a level may name, only on a real load, fading in with no forced wait | row 14-load says "no forced wait". A level change inside a loaded game takes no time to load | `loadingArtFor`, B29 and B54 change |
| 5 | Where are achievements kept? | **5a.** Per save, as flags in the `RuleMemory` | row 14-stats says "kept with the player's saves". A flag is a fact any rule can test, and it needs no store of its own | `earn` writes to another store, and a save format step is needed |
| 6 | How do the shop and crafting open? | **6a.** By Use on a thing, through a rule action that opens the named screen and holds the pause | a shop is a place in the world, not a page of the player's own menu | they become Select tabs, the `screen` line is dropped and two tab types are added |

### Smaller calls named in the pre-spec audit

1. **`notice` is a schema action, as `rumble` is.** Any rule can fire one, and core's pop-ups sit below the rules.
2. **The quick wheel slows play to 25% unless the game asks for a hold.** The slowing is not skipped by Less
   motion.
3. **`map` is a content kind of its own and may name a `paths` file.** A game with a drawn map needs no paths, and
   a game with paths needs no drawing.
4. **A saved video of a replay keeps every sound in the middle.** The video is watched away from the game, where a
   sound's side means nothing.
5. **The skill tree is kept.** The owner raised it as a question on 2026-12-16 and may still drop it. Dropping it
   removes row 14-skilltree, the `skills` kind, the `skill-tree` part and half of the example Grow and track.
6. **Five combined examples** stand in place of one for each row: Pack and gear, Shop and craft, Grow and track,
   Find your way there and Where it came from. This sets aside the 2026-12-17 preference for one example per
   thing, for step 14a only, as the owner did for step 14.

### Calls made in writing

1. **A held local game runs a menu command at once and records it on the next stepped tick.** Decision 1 says the
   next stepped tick. A shop that showed the old money until the menu closed would be wrong on the screen, so core
   runs the command between two ticks and a replay runs it as that tick begins. Criterion B2 proves the two are
   the same.
2. **Only actions registered with `player: true` can come from an input.** Without it an online peer could send
   `items.give`.
3. **A command's values are flat.** A relay can check them with no knowledge of any game.
4. **Select is an overlay on the state that plays, not a flow state.** Online play stays in view under it, which
   decision 3 needs.
5. **`select` and `wheel` are action ids in the game's controls file**, as `use` and `next` are, so a player can
   remap them. The keys in the examples are `KeyI` and `KeyQ`.
6. **On touch, a tap on the Select button opens Select and a hold opens the wheel.** One button serves both, and
   the screen stays clean.
7. **Start with Select open goes to Pause.** Start means Pause everywhere else.
8. **What is worn is a flag for each slot and item**, since the memory holds numbers and yes-or-no values only.
9. **A `stack` is the most of an item a player holds**, not the size of one of many piles.
10. **Using an item fires the trigger `item.<id>`, and unlocking a skill fires `skill.<id>`.** Ordinary rules then
    decide what each does.
11. **Stock sold is a count in the memory**, so a save keeps a shop's stock.
12. **A shop and a recipes file may list `when` conditions.** A game can then close a shop to a player who is not
    at it, online too.
13. **A map has 8 pins**, each a flag and two numbers in the memory. Filters are not saved.
14. **Fast travel asks for an ordinary level change.** A place names a `places` file and a door in it.
15. **A goal's place comes from the game each tick, through `marker`.** The `goals` file holds no places.
16. **"On request" for the goal line means each return to play** from Pause, Select or a game screen. No new
    button is added for it.
17. **The minimap shows while the player moves and for 3 s after**, and stays while a goal is out of view.
18. **HUD timing follows the game's tick**, as step 14's does.
19. **A hit mark's sound is the one the game names in `hitMark`.** The framework ships no sound.
20. **A sound in view gets its mark at its own place**, and one out of view at the edge.
21. **A sound's pan stops at 0.8** each way, as the cue tones' pan does.
22. **The rule memory's place in the state is the page file's `ruleMemory`**, `game.rules` when not given.
23. **A loading picture is looked up by the save's level, then the episode, then the page.**
24. **A replay shows no notices and opens no shop.** It shows no pop-ups today.
25. **The pause holders replace the flow's and the debug window's own yes-or-no values**, so one rule says when
    play steps.

### Calls made in the revision

1. **No sequence holds the ticks.** This is step 14b's pre-spec audit's first seam. `sequence` is not a pause
   holder, because a sequence advances on ticks. Step 14b designs its own hold on the player's controls.
2. **The tab strip is a low part of its own, `tab-strip`.** This is the same audit's second seam. Step 14b's
   Journal can then import it downward with no change to step 14a's parts.
3. **One rule, `gameKeys`, hands the keys and the pad to an open game screen**, and a game screen draws inside the
   two class names the shell's focus movers already read. No game screen moves the focus itself.
4. **`root` is split before it gains a line**: the focus movers become `focus-moves` in K-0.
5. **The port's adapter is a part of its own, `game-port`**, as the debug window's and the replay's wiring are.
   `start` then gains about 19 lines, not about 35.
6. **The debug window's hold is the debug window's to count.** The navigator asks `free('debug')`, so Step one
   tick keeps working. One side effect: music plays lower while the debug window holds the game.
7. **Start, a win, a loss and a lost pad each close an open game screen**, because the screen closes whenever the
   view leaves play.
8. **The new HUD parts sit after `hud-bar`, and every game screen part between `screens` and `play-overlays`**,
   so nothing H-1 merged moves.

## Risks

- **A wide first unit.** K-0 changes core, the shell, the room's relay and the tools. It draws nothing, and each
  of its pieces has its own criterion, but its review is the longest of the step.
- **New kind names.** A game outside this repository that already has a kind named `items`, `skills`, `shop`,
  `recipes`, `stats`, `map` or `select` must rename it. The Examples use none.
- **Reserved fact names.** A game that already keeps a fact starting `equip.`, `stat.`, `skill.`, `shop.`,
  `achievement.` or `map.` shares the name with the framework. `automata check` warns of one in a rules file.
- **An older build and a newer play.** A build from before step 14a drops the commands of a newer recording and
  reports that it did not play back the same. A recording already names its build.
- **Commands from a changed client.** A peer can send any `player: true` command at any time, such as a purchase
  from a shop it is not at. Each action checks what it can, and a `when` on the shop closes the rest.
- **Tight parts.** `root` (347 of 350), `play` (348 of 350), `online-play` (300 of 300), `online-port`, `facade`,
  `navigate` (437 of 450), `play-input` and `pieces` have almost no room. `root` and `pieces` are split before
  they gain a line. `online-play` is not touched. `play` takes 2 lines, and `navigate` 4, each with a named way
  out if the room is gone when its unit starts. Each unit counts first and splits as planned before it adds a
  line.
- **Two class names are a contract.** A game screen is reached by the shell's focus movers through the classes
  `view` and `items`. A game screen that drops either cannot be moved in with keys or a pad. Criterion B67 fails
  when that happens.
- **One step 14 part is not built yet.** `feel` is planned in step 14's U-1 and not merged at 4dcf4d82. V-5 waits
  for it.
- **Stereo panning differs by device.** A phone's one speaker shows no side. Sound marks are the answer for that
  player, and criterion B26 is tested in a browser with two channels.
- **Words in five languages are drafts** until a native read. The fit tests catch a word that leaves its row.
- **This step now stands on three units of another spec.** EX-1, EX-2 and HUD-1 come first. A change to a seam in
  their review changes where a V unit puts its files, not what it draws.
- **The ring and the notice lane share one small space.** A short box holds the player, the ring, the pads and a
  notice. The make-room order is fixed and B76 and B82 test it, but a seventh language's longer words may leave
  more name tags not drawn. None may be a mark with "+".
- **Five examples carry twelve rows.** Each readme lists its rows with the step that shows each, and the harness
  case has a step for every row.
