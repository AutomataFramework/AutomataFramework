# The extensions package and the HUD that shows by data and events

**Status, 2026-12-19.** Drafted from decisions the owner locked on 2026-12-19. Nothing here is built. The decisions
are recorded in `docs/owner-rules.md` and are not open questions. Calls this spec had to make to fit them to the
code are listed under [Calls made in writing](#calls-made-in-writing), each with what overruling it would change.

Sources: `docs/owner-rules.md` lines of 2026-12-19 (Option B, the data and event driven HUD, Step 14a rev 8, Step
14b rev 5), 2026-12-01 16:34 UTC and 2026-12-02 02:58 UTC (patterns of three kinds), 2026-12-09 14:23 UTC (over
budget: split, never raise) and 2026-12-19 19:14 UTC (the uncovered rectangle, saved pictures and videos);
`AGENTS.md`; `REVIEW.md`; the [step 14a spec](2026-12-19-step-14a-select-and-screens-design.md), the [step 14b
spec](2026-12-19-step-14b-story-design.md) and the [game API follow-ups
spec](2026-12-19-step-14-game-api-follow-ups-design.md). Code read at `main` 4887a744, and counted again at
31fcffca after pull requests #325, #326 and #328 merged: `pnpm-workspace.yaml`, `packages/core/package.json`,
`packages/core/src/index.ts`,
`packages/core/src/features/{rules,rule-parameters,commands,content,haptics,hints,levels,life}/`,
`packages/tools/src/features/commands/{check,content}.ts`, `packages/tools/src/features/check/`,
`packages/shell/src/kinds.ts`, `packages/shell/src/features/{formats,game-formats,hud,hud-bar,uncovered-view,
game-port,select-menu,retry-point,settings}/`, `packages/shell/package.json`, `tests/lib/layers.ts`,
`scripts/check-line-budgets.ts`, `scripts/select-browser-tests.ts`, `scripts/publish-preview.ts` and
`.github/workflows/publish.yml`.

**Goal:** `@automataframework/core` holds only what every game needs. The game pieces of steps 14, 14a and 14b
live in one new package, `@automataframework/extensions`, and a game lists the ones it uses. The HUD shows each
piece when the game's state or an event calls for it, by rules written in `hud.json`, with a setting for a player
who wants it always on.

**Architecture, in one paragraph.** An extension is plain data: its content kinds, its rule action shapes, the HUD
item and Select tab shapes it adds, and its checks. Core reads the list a game hands in and never names an
extension itself. A game opts in twice, and the two must agree: `"extensions"` in `automata.json`, which
`automata check` reads without running code, and an import in the game's code, which is what puts the code in the
bundle. What an extension draws is a second object from a `/ui/` subpath, which only a game with a shell imports.
The HUD's show rule is one pure function of the game's tick, what holds now and what just happened. Everything it
decides stays outside the state, so a replay, a rollback and a saved video are unchanged by it.

**Tech stack:** no new runtime dependency. The new package builds with the Svelte and Vite versions the shell
already pins, as development dependencies. It adds no workflow change.

## Owner decisions

All locked on 2026-12-19.

1. **Option B.** One new workspace package, `packages/extensions/`, published as `@automataframework/extensions`,
   with `"sideEffects": false`. `packages/core/package.json` gains `"sideEffects": false` too.
2. **One subpath for each feature:** `/life`, `/levels`, `/goals`, `/paths`, `/brains`, `/items`, `/skills`,
   `/trade`, `/stats`, `/maps`, `/talk`, `/sequences`, `/journal`, `/tips` and `/difficulty`, and `/ui/*` for what
   each draws. `@automataframework/shell` is an optional peer dependency, so Node code and tests never load Svelte
   or the DOM.
3. **Opt-in is written down.** `automata.json` takes an optional `"extensions"` list of names, empty when left
   out. An unknown name fails with its file, line and fix. A content file, a rule action or a HUD item that
   belongs to an extension the game does not list fails `automata check` with a clear fix. The game's code
   imports and hands in each extension through seams for content kinds, rule actions and the shell's HUD items,
   screens and overlays.
4. **A clean cut in core.** The eleven merged features leave core with no re-export kept for old names: `life`,
   `levels`, `goals`, `paths-schema`, `paths`, `brains`, `items`, `skills`, `trade`, `stats` and `maps`. None of
   the 15 live core examples uses one. Core keeps `commands`, `rules`, `rule-parameters`, `haptics`, `popups`,
   `hints`, `cues` and `reach`, and step 14b's two hooks, `Game.holds` and `Game.plus`.
5. **Publishing.** `.github/workflows/publish.yml` already leaves out a package npm has never seen and never sets
   `latest`. No workflow changes. The owner makes the first npm version of `@automataframework/extensions` and
   sets its trusted publisher once, before the Examples repository pins it.
6. **The HUD shows by data and events.** Each item in `hud.json` takes `"show": { "when", "on", "for" }`. It
   replaces step 14a's fixed table. The defaults, the `hud.peek` event and the player's **HUD mode** setting
   (Dynamic or Always on) are in [The HUD that shows by data and events](#the-hud-that-shows-by-data-and-events).

## Scope

| Built here | Unit |
|---|---|
| The package, its entries, its layer and budget checks, and core's extension seam | EX-0 |
| The eleven features moved out of core, with their tests, and the tools' checks moved onto the seam | EX-1 |
| The shell's seams for HUD items, Select tabs, game screens and overlays, and the kit extension UI draws with | EX-2 |
| `"show"` in `hud.json`, the show rule, `hud.peek`, the HUD mode setting, and the rule for the uncovered rectangle | HUD-1 |
| The show rule on the film's clock | HUD-2 |

### Out of scope

- Any new screen. Steps 14a and 14b draw theirs, from their approved mockups, into this package's `/ui/` folders.
- A way for a game to write its own extension package. The seam takes any `Extension`, and that is all this spec
  promises about it.
- A HUD editor. `"show"` is JSON or code.
- A change to `.github/workflows/publish.yml`, to any protection or to any account.
- `docs/queue.md` and `docs/superpowers/roadmap-details.md`. They are brought up to date outside this branch.

## Patterns

| Pattern | Kind | Where |
|---|---|---|
| Plugin | architecture | an `Extension` handed to `loadGame` and `startGame`. Core and the shell name none |
| Ports and adapters | architecture | core's `Extension` is the port. The headless entry is one adapter and the `/ui/` entry a second, which only a page loads |
| Layered | architecture | `extensions` sits over `core`, and its `/ui/` half over the shell's `kit` entry. Neither lower package imports it |
| Registry | design | `actionCatalog(extensions)` and `kindsOf(extensions)`, each a pure function of the list, with no table kept between games |
| Strategy | design | one show rule for every HUD piece. A piece differs only in its `Show` data |
| Observer | design | the shell's bus carries `hud.peek` and each tick's `hud` lines to the one part that keeps the show clocks |
| Null Object | design | an item with no `"show"` gets its type's default, so `hud-show` never branches on a missing rule |
| Type Object | game | a HUD item's `"show"` line, and an extension's row for each kind, action and item type |
| Event Queue | game | `hudEvent` and `hudWhile` write `hud` lines to the feedback list, which the shell takes once for each shown tick |
| Update Method | game | the show clocks step once for each shown tick, called by the loop and by the film through `shown-frame` |
| Dirty Flag | game | the uncovered rectangle is searched again only when a reserved place changes, never when a piece shows or hides |

## The extensions package

### The package

```json
{
  "name": "@automataframework/extensions",
  "type": "module",
  "sideEffects": false,
  "exports": {
    "./life": { "types": "./dist/entries/life.d.ts", "import": "./dist/entries/life.js" },
    "./ui/*": { "types": "./dist/entries/ui/*.d.ts", "import": "./dist/entries/ui/*.js" },
    "./catalog": { "types": "./dist/entries/catalog.d.ts", "import": "./dist/entries/catalog.js" },
    "./package.json": "./package.json"
  },
  "dependencies": { "@automataframework/core": "workspace:*", "zod": "4.6.6" },
  "peerDependencies": { "@automataframework/shell": "workspace:*" },
  "peerDependenciesMeta": { "@automataframework/shell": { "optional": true } }
}
```

The `exports` block has one line like `./life` for each of the fifteen features. There is no `"."` entry, so
nothing imports the whole package by accident. `./catalog` is every headless extension in one list, for
`automata check`, which runs no game code. It is Node-safe and imports no `/ui/` file.

`pnpm-workspace.yaml` already lists `packages/*`, so it does not change. The licence is MIT, as every package but
`art` is. The package's `publishConfig` matches core's.

Folders follow the layout the line budget script and the layer test read today.

```text
packages/extensions/
  src/features/<feature>/       the headless code, moved from packages/core/src/features/<feature>/
  src/features/ui-<feature>/    what the feature draws, in Svelte
  src/entries/<feature>.ts      one file for each subpath; it exports the feature's API and its Extension
  src/entries/ui/<feature>.ts   exports the feature's ShellExtension
  src/entries/catalog.ts        exports `catalog`, every Extension by name
  tests/architecture.test.ts    the layer list, with `entries` last
  tests/node-only.test.ts       fails if a headless entry reaches Svelte, the shell or the DOM
```

`entries` is the top name of the layer list, so `tests/lib/layers.ts` needs no change: a file under
`src/entries/` belongs to the layer `entries`, which may import every feature. A `ui-` feature sits above every
headless feature. `tests/node-only.test.ts` bundles each headless entry and `catalog`, as core's test of the same
name does, and fails on an import of `svelte`, `@automataframework/shell` or a `ui-` feature.

### The seam in core

A new core feature, `extensions`, holds the type and the two pure functions the loader needs. It sits just under
`content`, which imports it. The third function, `actionCatalog`, lives in `rule-parameters`, which already sits
above `content` and uses its `distance` for the nearest name.

```ts
/** One opt-in set of game pieces. Plain data and pure functions: no page, no Svelte, nothing kept between games. */
export type Extension = {
  /** The name a game lists under "extensions" in automata.json. */
  name: string
  /** Extensions that must be listed with this one. */
  needs?: readonly string[]
  /** Its kinds of content file, by kind. */
  kinds?: Readonly<Record<string, ZodType>>
  /** Its checks across files, run by the loader as the places check is today. */
  links?: readonly LinkCheck[]
  /** Its rule actions: each name with the shape of its parameters. */
  actions?: Readonly<Record<string, ZodType>>
  /** The action name prefixes it keeps for itself, such as "items." and "equipment.". */
  prefixes?: readonly string[]
  /** The fact name prefixes it writes, such as "equip.". automata check warns when a rule writes one. */
  facts?: readonly string[]
  /** The HUD item types it adds to hud.json, each with its shape. */
  hudItems?: Readonly<Record<string, ZodType>>
  /** The Select tab types it adds to a select file, each with its shape. */
  tabs?: Readonly<Record<string, ZodType>>
  /** The events it fires and the predicates it holds for a HUD item's "show". */
  shows?: { on?: readonly string[]; when?: readonly string[] }
  /** What automata check asks of it. Each answer names a place in a file, which the tools turn into a line. */
  check?: {
    files?(files: readonly ListedFile[], manifest: Manifest): PlacedProblem[]
    action?(name: string, params: Record<string, unknown>, files: readonly ListedFile[]): PlacedProblem[]
    words?(file: ListedFile): Iterable<string>
  }
}
export type ListedFile = { path: string; kind: string; value: unknown }
export type PlacedProblem = { file: string; path: Path; message: string; fix: string }

/** A check across files, with the lines it found. Moved here from `content/load.ts`, where it is private today. */
export type LinkCheck = {
  kind: string
  locate(file: object, lineOf: (path: Path) => number): void
  problems(content: { manifest: LoadedManifest; files: Record<string, unknown> }): Problem[]
}

/** Every kind the listed extensions add. Throws a plain sentence when two name the same kind. */
export function kindsOf(extensions: readonly Extension[]): Record<string, ZodType>
/** What is wrong between the names a game lists and the extensions handed in, as mistakes in automata.json. */
export function extensionProblems(
  listed: readonly string[],
  given: readonly Extension[],
  lineOf: (index: number) => number,
): Problem[]

// In `rule-parameters`.
/** The action shapes and kept prefixes of the listed extensions, and the nearest known name to a wrong one. */
export function actionCatalog(extensions: readonly Extension[]): {
  shapes: Readonly<Record<string, ZodType>>
  prefixes: readonly string[]
  nearest(name: string): string | undefined
}
```

The loader holds one `LinkCheck` today and holds a list after this. `Path` is a one-line type in
`content/locate.ts`. It moves into `extensions` with `LinkCheck`, and `locate.ts` imports it from there, so no
import goes up the layers.

`LoadOptions` gains `extensions?: readonly Extension[]`. `loadGame` then does four things in order.

1. It reads `automata.json` and takes `manifest.extensions`, which is `[]` when left out.
2. It runs `extensionProblems`. A listed name with no extension handed in, an extension handed in that is not
   listed, and a listed extension whose `needs` are not all listed each fail the load with the line of the name
   in `automata.json`.
3. It checks files against `coreKinds`, the caller's `kinds` and `kindsOf(extensions)`.
4. It runs every `links` check of every listed extension where it runs `placeProblems` today.

`loadGame` no longer passes `placeProblems` or `placesSchema` itself. The `levels` extension carries both, as
`links` and `kinds`.

### What a game writes

```json
{ "format": 1, "id": "ferry", "extensions": ["life", "items", "trade"] }
```

```ts
import { items, registerItemActions } from '@automataframework/extensions/items'
import { life, registerLifeActions } from '@automataframework/extensions/life'
import { trade } from '@automataframework/extensions/trade'
import { itemsUi } from '@automataframework/extensions/ui/items'
import { tradeUi } from '@automataframework/extensions/ui/trade'

startGame({ game, extensions: [life, items, trade], ui: [itemsUi, tradeUi] })
```

A headless test hands the same list to `loadGame` and imports no `/ui/` entry. `registerItemActions(manager, read)`
keeps today's signature. It reads each shape from `items.actions`, where it reads `frameworkActionParams` today.

`manifestSchema` gains one line.

```ts
/** The extensions the game uses, by name. Each is also handed in by the game's code. */
extensions: z.array(id).default([]),
```

A name listed twice fails in the schema, with the sentence `"items" is listed twice.` and the fix
`List each extension once.` Whether a name is a real extension is not the schema's to know, since core names none.
The loader and `automata check` each say it, below.

### Rule actions

`rule-parameters` keeps its folder, its budget and its place in the layer list. Its table goes: every row of
`frameworkActionParams` and every entry of `reservedActionPrefixes` belongs to one of the eleven features. What
it holds after is `actionCatalog`, whose nearest name uses `distance` from `content/say.ts` as today.
`frameworkActionParams`, `reservedActionPrefixes` and `nearestFrameworkAction` leave core's exports with no
alias kept.

| Extension | Action prefixes | Actions | Fact prefixes |
|---|---|---|---|
| `life` | `life.` | `life.hurt`, `life.heal`, `life.kill` | none |
| `levels` | `levels.`, `signs.` | `levels.change`, `levels.checkpoint`, `signs.show` | none |
| `goals` | `goals.` | `goals.complete` | none |
| `paths` | `paths.` | `paths.block` | none |
| `brains` | `brains.` | none in a rules file | none |
| `items` | `items.`, `equipment.` | `items.give`, `items.take`, `items.drop`, `items.use`, `equipment.equip`, `equipment.unequip` | `equip.` |
| `skills` | `skills.` | `skills.unlock` | `skill.` |
| `trade` | `shop.`, `recipes.` | `shop.open`, `shop.buy`, `shop.sell`, `recipes.open`, `recipes.craft` | `shop.` |
| `stats` | `stats.` | `stats.earn` | `stat.`, `achievement.` |
| `maps` | `map.` | `map.find`, `map.travel`, `map.pin`, `map.unpin` | `map.` |

Step 14b's five features add their own rows when they are built, as its spec lists them.

Two lines of core name a feature that is leaving, and each becomes general.

- `rules/manager.ts` treats `shop.open` and `recipes.open` as actions that only show something, by name.
  `registerAction`'s options gain `presentation?: true`, and `presentationOnly` reads the registered flag. The
  `trade` extension registers both with it. A `notice` stays presentation only, as a built-in type.
- `haptics/feedback.ts` types the `screen` line's `open` as `'shop' | 'crafting'`. It becomes `string`, the name
  of a game screen an extension's UI registered.

### Content kinds

`coreKinds` keeps `controls`, `episodes` and `rules`. The other ten leave with their features.

| Extension | Kinds | Needs |
|---|---|---|
| `life` | none | none |
| `levels` | `places` | `life` |
| `goals` | `goals` | none |
| `paths` | `paths` | none |
| `brains` | `brain` | `paths` |
| `items` | `items` | none |
| `skills` | `skills` | none |
| `trade` | `shop`, `recipes` | `items` |
| `stats` | `stats` | none |
| `maps` | `map` | `levels`, `life` |

`Needs` is read from what each feature imports at 4887a744. `levels` reads a `Life` in `canAutosave`, `brains`
imports `paths`, `trade` imports `items`, and `maps` imports `levels` and `life`. `paths-schema` has no subpath
and no name of its own: it is a folder inside the package that `paths` and `maps` both import, and it keeps its
own line budget. EX-1 confirms each row against the code it moves and lowers a `needs` only with a test.

### The shell's seams

```ts
/** What one extension draws. Handed to startGame beside the Extension of the same name. */
export type ShellExtension = {
  name: string
  /** The piece that draws each HUD item type the extension adds. */
  hudItems?: Readonly<Record<string, HudPiece>>
  /** The component for each Select tab type it adds. */
  tabs?: Readonly<Record<string, Component<TabProps>>>
  /** Game screens opened by a `screen` feedback line, by the line's `open` name. */
  screens?: Readonly<Record<string, Component<ScreenProps>>>
  /** What it draws over play: a hit arc, the sound ring, goal marks, the talk box, a tip. */
  overlays?: readonly Overlay[]
}
export type HudPiece = { component: Component<HudPieceProps>; show: Show }
export type Overlay = { id: string; component: Component<OverlayProps>; show: Show }
```

`StartOptions` gains `extensions?: readonly Extension[]` and `ui?: readonly ShellExtension[]`. `startGame` hands
`extensions` on to `loadGame` and throws a plain sentence, before any file is read, when a `ui` entry names an
extension that was not handed in. A HUD item type or a tab type that a listed extension adds, with no piece
handed in to draw it, fails the load with the file, the line and the fix `Hand in "itemsUi" from
"@automataframework/extensions/ui/items".`

The shell's two files that list fixed types become functions of the list.

- `formats/formats.ts` exports `hudSchemaWith(items: Readonly<Record<string, ZodType>>)`. `hudSchema` is
  `hudSchemaWith({})`, the four chip types.
- `game-formats/formats.ts` exports `selectSchemaWith(tabs)`. Its five tab types leave with the extensions that
  own them: `inventory` and `equipment` with `items`, and `skills`, `map` and `stats` with theirs. A select file
  must still have one tab at least.
- `packages/shell/src/kinds.ts` gains `shellKindsWith(extensions: readonly Extension[])`, which answers the
  shell's kinds with `hud` and `select` built from the listed extensions' `hudItems` and `tabs`. `shellKinds`
  stays, as `shellKindsWith([])`. Both are Node-safe, as the entry is today.

Extension UI imports the shell through one new entry, `@automataframework/shell/kit`, and through nothing else
of the shell. The kit is a closed list: the `Host` type and the context reader that answers it, the theme's class
names, `ScrollBar`, the tab strip, the position dots, the card and row frames, `edgePoint2D` and `sidesFrom2D`,
and the `Show`, `HudPieceProps`, `TabProps`, `ScreenProps` and `OverlayProps` types. A test in
`packages/extensions/tests/architecture.test.ts` fails on any other import of the shell.

A file under `packages/extensions/` writes no Tailwind utility class. It uses the kit's class names and a
component's own `<style>`. The shell's `@source` list therefore never needs a path outside the shell, and the
`REVIEW.md` rule about `@source` holds with no new line. A test reads every `.svelte` file in the package and
fails on a `class` value that is not a kit name or a class the same file styles.

### What automata check says

`check.ts` reads the manifest's `"extensions"` first, then finds the package beside the game the way
`shellKindsFor` finds the shell: the one installed there, else the one next to the tools in this repository. It
imports `./catalog`. A game that lists none, with no package installed, is checked exactly as today.

| Mistake | Message | Fix |
|---|---|---|
| a listed name the catalog does not have | `"itmes" is not an extension.` | `Did you mean "items"?`, or `Use one of: ` and the names |
| a name listed, and the package is not installed | `The game lists extensions, but @automataframework/extensions is not installed.` | `Add @automataframework/extensions to the game's package.json.` |
| a listed extension whose `needs` is not listed | `"trade" needs "items".` | `Add "items" to "extensions" in automata.json.` |
| a content file whose kind belongs to an extension not listed | `"shop" files need the "trade" extension.` | `Add "trade" to "extensions" in automata.json.` |
| a rule action under a kept prefix of an extension not listed | `"items.give" needs the "items" extension.` | `Add "items" to "extensions" in automata.json.` |
| a HUD item type or a Select tab type of an extension not listed | `A "minimap" item needs the "maps" extension.` | `Add "maps" to "extensions" in automata.json.` |
| a `"show"` name no listed extension and no built-in has | `"show" has no event named "heel".` | `Did you mean "heal"?` |

Each names its file and line: the name's line in `automata.json`, the entry's line there for a content file, and
the action's or the item's line in its own file. `automata check` cannot see which extensions the game's code
hands in, since it runs none. The loader checks that half when the game starts, with the same sentences' form.

The tools' own checks for the eleven features move behind `Extension.check`.

| Today, in `packages/tools/src/features/check/` | After |
|---|---|
| `inventory.ts` (97 lines): `inventoryProblems`, `inventoryWords`, `checkInventoryAction` | `items`, `skills` and `trade` each answer `check.files`, `check.words` and `check.action` |
| `stats-maps.ts` (36) | `stats` and `maps` answer `check.files` |
| `paths.ts` (39) | `paths` answers `check.files` |
| `rules.ts` (144): the action table lookup, and the `levels.change`, `paths.block`, `goals.complete`, `stats.earn` and map checks | the lookup reads `actionCatalog(listed)`; each named check is its extension's `check.action`; the rule-id check and the reserved-fact warning stay, the warning reading `facts` |
| `words.ts`: the `map`, `places` and `stats` words | each extension's `check.words` |
| `shell.ts`: `shellKindsFor(cwd)` | `shellKindsFor(cwd, extensions)` calls `shellKindsWith` |

One new file, `check/extensions.ts`, finds the catalog, runs every listed extension's `check` and turns each
`PlacedProblem` into a line with `parseJson(...).lineOf`. `content.ts` builds its shapes from `coreKinds`, the
shell's kinds and `kindsOf(listed)`.

### The clean cut in core

Moved to `packages/extensions/src/features/`, each folder as it is: `life`, `levels`, `goals`, `paths-schema`,
`paths`, `brains`, `items`, `skills`, `trade`, `stats` and `maps`. Their tests move from
`packages/core/tests/features/` with them. Core's `index.ts` loses every export of theirs. No name is kept as a
re-export, an alias or a deprecated copy.

Each moved file imports core through `@automataframework/core` in place of a relative path. Every name they use
is exported today except three, which core's `index.ts` gains: the `Ticking` type from `timers`, the `Path` type
from `content/locate.ts`, and the `condition` schema from `rules/schema.ts`, exported as `ruleCondition`.

One core hook replaces the one place the shell reaches into a leaving feature. `retry-point/retry.ts` imports
`canAutosave` from core, which is `levels`' and reads a `Life`. `Game` gains one optional member.

```ts
/** False while a save taken now would load into a bad moment, such as a death or a change of level. */
canAutosave?(state: State<GameState>): boolean
```

`retry.ts` then asks `!checkpoint.outcome && (game.canAutosave?.(checkpoint) ?? true)`.
`@automataframework/extensions/levels` exports today's `canAutosave` for a game to name there. A game with no
`canAutosave` behaves as one with no life and no levels does today.

What stays in core, with nothing moved: `commands`, `rules`, `rule-parameters`, `haptics`, `popups`, `hints`,
`cues`, `reach`, `audio`, and every feature under them in the layer list. Step 14b's control hold (`Game.holds`,
`setInputs`' second value, `seen` and `masked`) and `Game.plus` are built in core by step 14b's units, as its
spec says. The rule manager's `run`, the `line` and `tip` feedback lines, and `Start.plus` stay in core with
them.

Core's layer list after the cut.

```text
maths, timers, state-machine, context, +manifest, +extensions, content, world, game, upgrade, input, episodes,
saves, plays, audio, haptics, popups, hints, cues, reach, rule-parameters, rules, commands, rollback
```

`manifest` is `content/manifest.ts` as a feature of its own, split out for room (see
[Line budgets](#line-budgets)). It imports nothing of core. `extensions` imports `manifest`, for the manifest's
types, and nothing else. `content` imports both. `rule-parameters` imports `extensions` and `content`.

### Publishing

`scripts/publish-preview.ts` plans each run with `plan(packages, known)`. A package whose name npm does not know
is left out with the line `... is not on npm yet, so it is left out: its first version is the owner's step.`, and
any package that depends on it is left out too. `@automataframework/extensions` depends on core and is depended
on by nothing in this repository, so leaving it out leaves every other preview as it is. `tools` finds it at run
time and does not list it.

The order is fixed.

1. EX-0 to EX-2 merge. Each `publish` run leaves the package out and says so.
2. The owner publishes the first version by hand and sets this repository's `publish.yml` as its trusted
   publisher.
3. The next merge publishes its preview under the `preview` tag.
4. The Examples repository pins that preview.

Until step 2, an example that needs an extension cannot be built from npm. The Examples units of steps 14a and
14b wait on it.

## The HUD that shows by data and events

This replaces step 14a's "The clean screen" table and its `context-show` part. The part is now `hud-show`.

### The shape in `hud.json`

```json
{
  "type": "bar",
  "shows": "game.health",
  "label": "health",
  "where": "top-left",
  "show": { "when": ["combat", "low"], "on": ["change", "hit", "heal"], "for": 3 }
}
```

```ts
const showName = z.string().regex(/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)?$/)
export const showSchema = z
  .strictObject({
    /** Shown while any of these holds. */
    when: z.array(showName).min(1).optional(),
    /** Shown for `for` seconds after any of these happens. */
    on: z.array(showName).min(1).optional(),
    /** Seconds the item stays after its last event, and after its last `when` stops holding. */
    for: z.number().min(0.5).max(30).optional(),
  })
  .superRefine(/* the three rules below */)
export type Show = z.infer<typeof showSchema>
```

Every HUD item type takes an optional `show`, the four chip types and each type an extension adds. Three rules
are checked in the schema, each with a fix.

- `show` has `when`, `on` or both. An empty `show` fails: `Give "show" a "when" or an "on", or take it out.`
- `"always"` stands alone: `"when": ["always"]` with no other name, no `on` and no `for`.
- `for` needs something to time: an `on`, or a `when` other than `"always"`.

A `temporary` bar keeps step 14's rule and look, and takes no `show`. Writing both fails with
`Use "temporary" or "show", not both.`

### The names

A `when` name holds or does not at each tick. An `on` name happens at one tick.

| Name | Kind | Whose | Holds or happens when |
|---|---|---|---|
| `always` | when | built in | always |
| `low` | when | built in | the item's own value is 25% of its total or less. A `bar` reads 0 to 1. A `count` needs `of` |
| `reach` | when | built in | a thing the player can act on is in reach, which is when `nextLit` answers one |
| `combat` | when | the game | the game calls `hudWhile('combat')` this tick |
| `change` | on | built in | the item's own shown value differs from the tick before |
| `move` | on | built in | the `player` marker's place differs from the tick before |
| `resume` | on | the shell | play comes back from Pause, Select or a game screen. From Pause and from Select it fires `hud.peek` too |
| `wheel` | on | the shell | the quick wheel opens |
| `hud.peek` | on | the shell | the player presses `peek`, or comes back from Pause or Select |
| `hit`, `heal` | on | `life` | `hurt` takes health, `heal` gives it |
| `goal.changed` | on | `goals` | the first open goal that is not optional becomes another |
| `discover` | on | `maps` | `findPlace` finds a place for the first time |
| `use` | on | `items` | `useItem` uses one |

A game fires and holds its own names with two calls in core's `hints`, beside `marker`.

```ts
/** Something happened that a HUD item may show for. Read by the shell once for the tick. */
export function hudEvent(name: string, player?: number): void
/** Something holds this tick. Call it each tick while it holds, as `marker` is called. */
export function hudWhile(name: string, player?: number): void
```

Each writes a `{ type: 'hud', name, held?, player? }` line to the feedback list. The list is taken once for each
shown tick, as every line on it is, and is outside the state. An extension calls the same two functions, from the
code that already writes its other feedback. A line with a `player` reaches that player's HUD only.

`low` on an item with no total, and a name that no built-in and no listed extension has, fail `automata check`.
A game's own name passes when the page file lists it under `"hudNames"`, so a misspelt name is still caught.

### The rule

```ts
export type ShowClock = { until: number }
export type ShowNow = {
  /** The tick shown. */
  tick: number
  /** The `when` names that hold at this tick, with the item's own `low`. */
  held: ReadonlySet<string>
  /** The `on` names that happened at this tick, with the item's own `change`. */
  events: ReadonlySet<string>
  mode: 'dynamic' | 'always'
  /** True for an item of `hud.json`. False for an overlay and for the action buttons. */
  standing: boolean
}
/** Whether the item shows at this tick, and its clock for the next. Pure: the same values give the same answer. */
export function showNext(show: Show, clock: ShowClock, now: ShowNow): { shown: boolean; clock: ShowClock }
/** How much of the item shows, from 0 to 1, for a fade worked out from ticks alone. */
export function shownShare(clock: ShowClock, shown: boolean, tick: number, motion: 0 | 1 | 2): number
```

`showNext` follows five steps.

1. `when: ["always"]` shows.
2. In **Always on** mode a `standing` piece shows. An overlay and the action buttons never take this step.
3. If any name in `when` is in `held`, the item shows and its clock is set to `tick + ticksFromSeconds(for)`.
4. If any name in `on` is in `events`, or `hud.peek` is, the clock is set to the same value.
5. The item shows while `tick < clock.until`.

So a `when` that stops holding leaves the item for `for` seconds more, and a second event starts the window
again. `hud.peek` opens the window of every item that has one, whether it lists the name or not. Time is the
game's tick, as in step 14: a window holds still on Pause and runs slower at a lower Game speed.

With Less motion at Normal an item fades in and out over 9 ticks. At Less and None it appears and goes with no
fade. The fade is `shownShare`, set as the item's opacity when the shown tick changes. No CSS transition and no
page timer takes part, so a film draws it exactly.

### The defaults

An item with no `"show"` takes its type's row. The rows are data in `hud-show`, and an extension's `HudPiece` and
`Overlay` carry their own.

| Piece | `when` | `on` | `for` |
|---|---|---|---|
| a `bar` (health, a resource) | `combat`, `low` | `change`, `hit`, `heal` | 3 |
| the goal line (`goal`) | none | `goal.changed`, `resume`, `hud.peek` | 4 |
| the minimap (`minimap`) | none | `move`, `discover`, `goal.changed`, `hud.peek` | 3 |
| a counter (`count`, `icon`, `text`) | `always` | none | none |
| the count badge on the Quick items button | none | `change`, `use`, `wheel`, `hud.peek` | 3 |
| the action buttons | `reach` | none | none |
| a hit arc | none | `hit` | its own 0.6 s |
| a sound mark | none | a heard sound | the sound's own seconds |
| a notice | none | a `notice` | its own 5 s |
| a tip | none | a `tip` | its own 8 s |

The minimap is hidden at rest, even with a goal out of view. A game that wants it kept writes
`"show": { "when": ["always"] }`.

A counter stays by default (owner, 2026-12-19), so an arcade score is always in sight and a HUD of chips looks
as it does today. A game moves any counter to Dynamic by writing its rule, such as
`"show": { "on": ["change", "use"] }`.

Pause, Select, the stick and the Quick items button are controls, not readouts, and always stay, so a touch
player can open the wheel at any time. Only the Quick items button's count badge follows the show rule, as step
14a draws it. The action buttons are drawn by the touch controls, not by `hud.json`. They follow the same
function with the one fixed row above, and take no `"show"` of their own in this spec.

**A `"show"` with no `for`.** An item that writes `on`, or a `when` other than `always`, and leaves `for` out
takes its type's own length: 3 s for a bar, a counter and the minimap, 4 s for the goal line, and for an
extension's piece the `for` of its `HudPiece.show`, or 3 s when that has none.

The last four rows fire on events alone and are never on the screen at rest, in either mode. Their lengths stay
their own parts' rules, in steps 14a and 14b.

### `hud.peek`

`hud.peek` is a shell event. It never enters the game's state, and a play with peeks hashes the same as the play
without them.

- **Keys and pad.** A game binds an action named `peek` in `controls.json`. The shell reads it where it reads
  `select` and `wheel` today, in `game-port`'s watch of the local player's input, and emits `hud.peek` on the
  press. A game's `update` has no reason to read `peek`, and the shell's test game does not.
- **Touch, and every device.** Coming back to play from Pause or from Select fires `hud.peek` (owner,
  2026-12-19). So a touch player peeks by opening and closing either menu, and no new button is drawn. A game
  may still place a `peek` action among its on-screen controls, which works as any action does.
In a replay and while a file is made, `hud.peek`, `resume` and `wheel` are not fired, whatever the recorded
input holds. Those three come from a device and a menu, which a replay does not have.

### HUD mode

A new setting, `hudMode`, with the levels `0` (Dynamic, the default) and `1` (Always on). It is one more name in
`settingNames` and one more key of `Settings`, kept by the shell's settings store on the device. It is never in
the game's state, a save or a recording. A game lists its row on its Settings screen as it lists any `steps`
row. The words are `hudMode`, `hudModeDynamic` and `hudModeAlways`, in the six languages.

In Always on, the standing pieces stay: bars, the goal line, the minimap, every counter and the count badge on
the Quick items button. The button itself stays in both modes, as a control.
The pieces that fire on events alone do not: a hit arc, a sound mark, a notice and a tip still show only when
their event comes. The action buttons still follow `reach`. A game's own `"when": ["always"]` shows in both
modes.

### The uncovered rectangle

`uncoveredView2D()` must not move because a piece faded in. The rule is one sentence: **a piece's place counts,
not whether it shows.**

- Every item in `hud.json` keeps its place in the layout at all times. A hidden item is drawn at no opacity and
  takes no press and no focus. It has its full box, and its name and value stay where a screen reader finds them
  today, so hiding a chip from the eye takes nothing from a player who cannot see it. `spaceSlots` and
  `uncovered-view`'s `standingChips()` measure it as they measure a chip today.
- So the rectangle is what it is at 31fcffca with every chip on the screen. The first row is still one band
  across the width, and a second row still moves it once (owner, 2026-12-19 19:14 UTC, point 9).
- A hidden item whose value changes may change its width, as a shown chip's does. That is a change of layout and
  is measured once, by the `ResizeObserver` already there.
- An overlay never counts: a hit arc, the sound ring, goal marks, a notice, a tip, and a `temporary` bar, which
  `standingChips()` already leaves out with `:not(.temporary)`.
- The touch action row's room is kept the same way. `uncovered-view` asks `barRoom` (in `hint-row`) for the
  room the row needs and counts it whether or not an action shows. So hiding the action buttons by `reach`
  never moves `uncoveredView2D()`.
- HUD mode changes nothing here. Both modes give the same rectangle, so the setting cannot move what a game
  draws.

`watchUncovered`'s key is unchanged, so a show or a hide makes no new search. The test API's `view().searches`
proves it.

### While a file is made

`shown-frame` is the game API follow-ups spec's part. Its unit G-4 merged in pull request #326, so HUD-2 waits
on HUD-1 alone. `hud-show` joins it by the three ways `createShownFrame` gives a part.

- **The clock.** `hud-show` keeps no timer. Its clocks step inside `refreshHud`, which the loop calls for each
  drawn tick and `film()` calls for each filmed tick. Each step takes that tick's `hud` lines from the lines
  `shown-frame` hands on, and the tick from `drawnTick`.
- **`holds`.** `hud-show` tells `shown-frame` how to read the windows it holds now, as `play-overlays` does for a
  sign. A window is a line with a tick and a length.
- **`keep` and `restore`.** When a video starts, the windows are kept, then every clock is reset to hidden, then
  the film seeks to its first tick. When it ends, after the `go-to`, the kept windows are handed back and each
  clock drops one that has ended. A picture neither keeps nor restores: it is the frame on the screen.

A film's first tick starts with every window closed. A `when` that holds at that tick shows from the first frame,
since it is renewed each tick. An item whose window opened before the first filmed tick is not shown until its
next event. Two films of the same ticks with the same settings are therefore the same, frame for frame.

A saved file uses the settings chosen when it is saved (owner, 2026-12-19 19:14 UTC, point 7), so a file made in
Always on shows the standing pieces throughout. A "Game only" file has no HUD at all, as today.

### The parts

| Part | Sits | Budget | Holds |
|---|---|---|---|
| `hud-show` (new, in the shell) | after `shows`, where step 14a planned `context-show` | 120 | `showSchema`'s type, `showNext`, `shownShare`, the defaults table, and the store of clocks by item |

`hud-show` imports nothing of the shell. `formats` holds `showSchema` itself, beside `hudItem`. `hud` imports
`hud-show`, and so does `play-overlays`, for the overlays' rows.

## Deterministic replay rules

1. An extension keeps every fact in the game's state, through the `RuleMemory` or a trait, as each of the eleven
   does today. Moving a feature changes no hash: a play recorded before EX-1 replays to the same hash after it.
2. `actionCatalog`, `kindsOf` and `extensionProblems` are pure functions of the list handed in. Nothing is kept
   in a module between two games, so two games on one page each have their own.
3. The order of `extensions` changes no state. Registering actions in another order gives the same hash.
4. `hudEvent` and `hudWhile` write only to the feedback list, which is outside the state. A game that calls them
   hashes the same as one that does not.
5. `showNext` reads the tick, the tick's lines and the item's own values. It reads no wall clock, no random
   number and no display frame.
6. `hud.peek`, `resume`, `wheel` and `hudMode` come from the shell. None is in the state, a save or a recording.
   A rollback that steps a tick again produces the same `hud` lines, and `hud-show` takes each tick's lines once,
   by the tick, so a corrected tick does not open a window twice.
7. `uncoveredView2D()` is read in `draw` only, as its own spec says. It is the same in both HUD modes.
8. A film steps the show clocks by filmed ticks from closed windows. The same play, range and settings give the
   same file.

## Line budgets

Counted at `main` 31fcffca with `bun scripts/check-line-budgets.ts`. A part that would pass its budget is split,
never raised, and this spec raises none. Every budget that moves keeps its number. Each unit counts again before
it starts. Every "about" number is an estimate.

`scripts/check-line-budgets.ts` gains `extensions` in `parted`, with `extensionParts` beside `coreParts`. The
eleven rows leave `coreParts` and arrive in `extensionParts` with the same budgets.

| Part | Now, in core | After, in extensions | Budget, unchanged |
|---|---|---|---|
| `life` | 122 | about 125 | 250 |
| `levels` | 243 | about 246 | 350 |
| `goals` | 128 | about 131 | 200 |
| `items` | 172 | about 200, with its checks from the tools | 300 |
| `skills` | 120 | about 135, with its checks | 150 |
| `trade` | 257 | about 285, with its checks | 300 |
| `stats` | 102 | about 120, with its checks | 150 |
| `paths-schema` | 96 | 96 | 150 |
| `maps` | 217 | about 240, with its checks | 250 |
| `paths` | 295 | 295 | 300 |
| `brains` | 245 | about 248 | 400 |
| `rest` (new: `src/entries/`) | none | about 150 | 250 |

Three of these are tight, and each has its way out before it gains a line.

- `paths` (295 of 300) gains nothing: its import line changes in place, and its one check, `walkProblems`' 39
  lines, goes to a new part, `paths-check` (budget 80), not into `paths`.
- `trade` (257 of 300): if its checks would pass 300, they go to a part of their own, `trade-check` (budget 80).
- `skills` (120 of 150) and `maps` (217 of 250): the same, `skills-check` and `maps-check` (budget 60 each).

A `-check` part is a folder of its own under `src/features/`, above the feature it checks in the layer list.

Core and the other packages.

| Part | Now | This spec | Plan |
|---|---|---|---|
| `core/rest` | 1815 of 2100 | loses about 110 lines of exports and ten lines of `coreKinds`; gains `canAutosave` on `Game` (2), three exports (3), `hudEvent` and `hudWhile`'s exports (2) | stays, about 1710 |
| `core/extensions` (new) | none | the `Extension` and `LinkCheck` types, `kindsOf`, `extensionProblems` | budget 100, about 70 |
| `core/manifest` (new part, the existing file) | 31, inside `content` | the `extensions` line (2) | budget 80, about 33 |
| `core/rule-parameters` | 65 of 150 | loses its table (about 50); gains `actionCatalog` (about 25) | stays, about 40 |
| `core/rules` | 363 of 450 | `presentation` on `registerAction` (about 3) | stays, about 366 |
| `core/helpers` | 378 of 450 | `hudEvent` and `hudWhile` in `hints` (about 14) | stays, about 392 |
| `core/content` | 787 of 800 | `LoadOptions.extensions` and the four steps in `load.ts` (about 14); loses `LinkCheck` (5) | split first: `manifest.ts` (31 lines) leaves `content` for the `manifest` part. `content` is then 756 and ends at about 765 |
| `tools` | 2478 of 3000 | loses `inventory.ts`, `stats-maps.ts`, `paths.ts` and about 60 lines of `rules.ts` (about 230); gains `check/extensions.ts` (about 70) and the `"show"` name check (about 25) | stays, about 2345 |
| `shell/formats` | 371 of 450 | `showSchema` and its three rules (about 22), `hudSchemaWith` (about 4), `hudMode` in `settingNames` (1), the page file's `hudNames` (2) | stays, about 400 |
| `shell/game-formats` | 27 of 200 | `selectSchemaWith` in place of the fixed tabs (about 0) | stays |
| `shell/settings` | 329 of 400 | `hudMode` (about 4) | stays, about 333 |
| `shell/hud` | 173 of 200 | each item's `shown` and opacity (about 6), the piece of an extension's type (about 6) | stays, about 185. Pull request #325 moved the slots to `hud-slots`, which gave the room. Counted first. If it would pass 200, `chip.ts` and `read-path.ts` (57 lines) leave `hud` for a part of their own, `hud-values` (budget 100), just under `hud` |
| `shell/hud-slots` | 56 of 60 | nothing: a hidden item keeps its box, so the slots are placed as today | not touched |
| `shell/shown-frame` | 75 of 100 | nothing: `hud-show` uses `refreshHud`, `holds`, `keep` and `restore` as they are | not touched |
| `shell/hud-show` (new) | none | see [The parts](#the-parts) | budget 120, about 95 |
| `shell/uncovered-view` | 138 of 150 | nothing: the selector and `barRoom` are unchanged | not touched |
| `shell/game-port` | 108 of 120 | `peek` in the watch (about 4), `resume` and `wheel` on the bus (about 3) | stays, about 115. Counted first. If it would pass 120, the three events are emitted from `hud-show`'s own wiring in `start` |
| `shell/retry-point` | 54 of 80 | `game.canAutosave` in place of the import (0) | stays |
| `shell/play-overlays` | 74 of 80 | mounts the handed-in overlays (1) | 75 of 80. The loop over the overlays, with each one's show rule, is a component in a new part, `extension-overlays` (budget 60, about 30), just under `play-overlays`, which mounts it in one line. Steps 14a and 14b then add no mount of their own |
| `shell/start` | 690 of 700 | `StartOptions`' two members and one call (about 4), the `kit.ts` entry file (1) | stays, about 695. `start` is the last part, so it also counts the entry files beside `features/`. The two splits the game API follow-ups spec named are merged (`top-bar/open.ts` and `first-steps`), so no block is left to move for room. Counted first. If it would pass 700, `StartOptions`' two members are read inside `extension-start`, which takes the whole options object, and `start` gains the one call alone. The rest of the wiring is in `extension-start` |
| `shell/first-steps`, `shell/full-gate` | 52 of 80, 82 of 150 | nothing | not touched |
| `shell/extension-start` (new) | none | checks `ui` against `extensions`, and hands the pieces, tabs, screens and overlays to the host | budget 80, about 50, just under `start` |
| `shell/kit` (new) | none | the closed list `kit.ts` re-exports, as a feature folder | budget 60, about 25, just under `extension-start` |
| `create-automata`, `2d`, `rooms`, `art` | 132 and 348, 1120, 603, 493 | nothing | not touched |

For the shell, `tests/lib/layers.ts`' list of entry files gains `kit.ts`.
`tests/scripts/check-line-budgets.test.ts` gains the `extensions` rows. `scripts/select-browser-tests.ts` reads
each package's `package.json`, so the new package reaches `core` and, through its peer, `shell`, with no change.
`writtenReach.tools` gains `'extensions'`, since the tools find the catalog without listing it, and
`tests/sized-runs.test.ts` is brought up to date with it. The package's browser specs sit under
`packages/extensions/`, inside the selector's `testDir`.

## Units

| Unit | Repo | Waits on | Output | Criteria |
|---|---|---|---|---|
| EX-0 | Framework: core, extensions, scripts | this spec | the package with no feature in it: `package.json`, its build, its two tests, `extensionParts`; core's `extensions` feature and `LoadOptions.extensions`; the manifest's `"extensions"`; `"sideEffects": false` in core; the `manifest` split | E1 to E8 |
| EX-1 | Framework: core, extensions, tools, shell | EX-0 | the eleven features and their tests moved; core's exports cut; `presentation`, the `screen` line's `open`, `Game.canAutosave`; the tools' checks behind `Extension.check`, `check/extensions.ts`, and the table of mistakes | E9 to E20 |
| EX-2 | Framework: shell, extensions | EX-0 | `ShellExtension`, `StartOptions.extensions` and `ui`, `hudSchemaWith`, `selectSchemaWith`, `shellKindsWith`, the `kit` entry, `extension-start`, `extension-overlays`, the two tests on extension UI | E21 to E28 |
| HUD-1 | Framework: core, shell, tools | EX-0 | `hudEvent` and `hudWhile`; `showSchema`; `hud-show`; the defaults; `hud.peek`; `hudMode`; the hidden item's kept place; the `"show"` checks | H1 to H16 |
| HUD-2 | Framework: shell | HUD-1 | `hud-show` on `shown-frame`: the clock, `holds`, `keep` and `restore` | H17 to H20 |

EX-1, EX-2 and HUD-1 can run beside one another once EX-0 is merged. They touch different folders but for two
files. `packages/shell/src/features/formats/formats.ts` is EX-2's for `hudSchemaWith` and HUD-1's for
`showSchema`: whichever merges second rebases onto the other. `scripts/check-line-budgets.ts` is EX-0's alone:
EX-0 adds every row of `extensionParts` at budget with no lines yet, so EX-1 changes no row there.

Steps 14a and 14b then build on these. Step 14a's V units and step 14b's Y-1 to Y-4 and W units put their code
under `packages/extensions/`, as each spec's table says. HUD-1 replaces step 14a's `context-show` before V-1
starts.

Each unit ends with the feature map, the READMEs of the packages it changed, and the roadmap and queue rows
brought up to date outside the feature branch.

## Acceptance criteria

Each is a named test, a measured number or a picture a reviewer reads.

**The package and the seam (EX-0)**

- E1. `pnpm install --frozen-lockfile`, `pnpm build` and `pnpm typecheck` pass with `packages/extensions` in the
  workspace. Its `package.json` has `"sideEffects": false`, no `"."` export and the shell as an optional peer.
  Core's `package.json` has `"sideEffects": false`.
- E2. `packages/extensions/tests/node-only.test.ts` bundles every headless entry and `catalog` and finds no
  import of `svelte`, the shell or a `ui-` feature. Adding one such import to a headless feature fails it.
- E3. `packages/extensions/tests/architecture.test.ts` passes with `entries` last, and fails when a headless
  feature imports a `ui-` feature.
- E4. `bun scripts/check-line-budgets.ts` prints an `extensions/` row for each part and exits 0. No budget in
  the file is higher than at 4887a744.
- E5. A manifest with no `"extensions"` loads with `manifest.extensions` equal to `[]`, and every existing
  manifest test passes unchanged.
- E6. A name listed twice, a listed name with no extension handed in, an extension handed in and not listed, and
  a listed extension whose `needs` is not listed each fail `loadGame` with `automata.json`, the name's line, a
  message and a fix.
- E7. `kindsOf` throws a plain sentence for two extensions with one kind. `actionCatalog` and `kindsOf` given
  the same list twice answer equal values, and a second game on the same page sees none of the first's.
- E8. A bundle of a game that imports `@automataframework/extensions/life` alone holds no code of `items`,
  `trade` or `maps`, measured by a marker string from each in `tests/lib/bundle.ts`' output.

**The cut (EX-1)**

- E9. `packages/core/src/features/` has none of the eleven folders. Core's `index.ts` exports none of their
  names, and `pnpm knip` passes.
- E10. Every test that moved passes under `packages/extensions/tests/` with only its imports changed.
- E11. A play recorded at 4887a744 from a test game that uses `life`, `levels`, `items` and `maps` replays after
  EX-1 to the same hash.
- E12. The 15 core examples' checks pass against the built packages with no change to an example. This is run
  in the Examples repository against the preview, or against packed tarballs before the first publish.
- E13. A rule whose only actions are `shop.open` writes no `fired` fact when it repeats `always`, as today, and
  the rule manager's source names no action of any extension.
- E14. On a lost game, Retry restores the last checkpoint when the game names `canAutosave` from
  `@automataframework/extensions/levels`, and the checkpoint taken at zero health is refused, as today. A game
  with no `canAutosave` restores any checkpoint without an outcome.
- E15. `automata check` on a game that lists `"itmes"` fails with `public/automata.json`, the name's line,
  `"itmes" is not an extension.` and `Did you mean "items"?`
- E16. `automata check` fails, each with its file, line and the fix that names the extension to add, for: a
  `shop` file without `trade` listed; a rule with `items.give` without `items` listed; a `minimap` HUD item
  without `maps` listed; `trade` listed without `items`.
- E17. `automata check` on a game that lists an extension, with the package not installed, fails with the
  sentence in the table. On a game that lists none, with the package not installed, it passes as today.
- E18. Every message `automata check` gave at 4887a744 for a mistake in an `items`, `skills`, `shop`, `recipes`,
  `stats`, `map`, `paths` or `places` file, and for a wrong action parameter, is given word for word after
  EX-1, by the tools' existing tests with the extension listed.
- E19. `automata content` lists an extension's file with its kind's shape.
- E20. `tools` is 3000 lines or under and lower than its count on the commit EX-1 starts from (2478 at 31fcffca).
  `core/rest`, `core/content` and `core/rules` are each under their budgets.

**The shell's seams (EX-2)**

- E21. `startGame` with a `ui` entry whose extension is not handed in throws one plain sentence before any file
  is read.
- E22. A `hud.json` with an extension's item type and no piece handed in fails the load with the file, the line
  and the fix that names the `/ui/` entry to hand in.
- E23. `hudSchemaWith({})` accepts and refuses exactly what `hudSchema` does at 4887a744, by the existing format
  tests. `shellKindsWith([])` equals `shellKinds`.
- E24. The test game with one test extension shows its HUD piece, its Select tab, its game screen and its
  overlay, in a browser journey at 360 by 640 and 640 by 360.
- E25. An import of the shell other than `@automataframework/shell/kit` in `packages/extensions/` fails the
  package's architecture test.
- E26. A Tailwind utility class written in a `.svelte` file under `packages/extensions/` fails the class test.
- E27. `import '@automataframework/shell/kit'` in Node, with no DOM, throws nothing for its type and pure
  exports. The Svelte components are reached only in a page.
- E28. `shell/start`, `shell/play-overlays`, `shell/extension-start` and `shell/kit` are each at or under their
  budgets.

**The show rule (HUD-1)**

- H1. `showNext` unit tests, one for each of its five steps, and one that feeds the same inputs twice and gets
  equal answers.
- H2. A `when` that stops holding leaves the item shown for `for` seconds of ticks and then hides it. A second
  event inside a window starts the window again.
- H3. `showSchema` refuses an empty `show`, `always` beside another name, `for` with nothing to time, and
  `temporary` with `show`, each with its fix. `automata check` names the file and line.
- H4. `automata check` fails a `"show"` name that no built-in, no listed extension and no `"hudNames"` entry
  has, with the nearest name as its fix, and fails `low` on an item with no total.
- H5. With no `"show"`, a `bar` shows for 3 s after its value changes and after a `hit` and a `heal`, shows
  while `combat` is held, and shows while its value is 25% or less. At 26% and at rest it is hidden.
- H6. With no `"show"`, the goal line shows 4 s after `goal.changed`, `resume` and `hud.peek`. The minimap shows
  3 s after `move`, `discover`, `goal.changed` and `hud.peek`, and is hidden at rest with a goal out of view. A
  `count`, an `icon` and a `text` chip with no `"show"` are shown at rest. A counter with
  `"show": { "on": ["change"] }` and no `for` shows 3 s after its value changes and is hidden at rest. The count
  badge on the Quick items button shows 3 s after `change`, `use`, `wheel` and `hud.peek`, and the button itself
  is drawn at every tick of play on touch.
- H7. `"show": { "when": ["always"] }` on a minimap keeps it shown in both modes.
- H8. A hit arc, a sound mark, a notice and a tip are never drawn at rest, in Dynamic and in Always on. Each is
  drawn on its event in both.
- H9. In Always on, every bar, the goal line, the minimap and every counter are shown at rest. The action
  buttons are still hidden with nothing in reach.
- H10. `hudMode` is kept after a reload of the page. A save written in Always on, a recording made in it and
  the state's hash are each byte for byte what they are in Dynamic.
- H11. Two plays of the same inputs, one with ten `peek` presses, end on the same hash. `hud.peek` shows every
  item that has a window for that item's own `for`.
- H12. A game that calls `hudEvent` and `hudWhile` each tick hashes the same as the same game without the
  calls. A line with `player: 1` opens no window on player 0's HUD.
- H13. Over 600 frames in which a bar, the goal line, a counter written as Dynamic and the action buttons each
  show and hide twenty times, `view().uncovered` never changes and `view().searches` does not rise. In the same journey, switching HUD mode
  changes neither.
- H14. A hidden item cannot be pressed or focused. Its box is the size it has when shown, within 1 px, and its
  accessible name and value are what they are when shown.
- H15. With Less motion at Less and at None an item appears and goes in one tick. At Normal its opacity at each
  tick equals `shownShare`.
- H16. Every golden picture whose HUD holds only counters and `temporary` bars passes unchanged. A changed one,
  which holds a standing bar, the goal line or a minimap, is listed in HUD-1's pull request beside its reason. `shell/hud`,
  `shell/formats`, `shell/settings` and `shell/game-port` are each at or under their budgets.

**The film (HUD-2)**

- H17. `hud-show`'s source has no `setTimeout`, `requestAnimationFrame`, `performance.now` or CSS transition.
- H18. Two videos made of the same ticks of the same play with the same settings are the same, frame for frame,
  in the HUD's part of the picture.
- H19. A video whose first tick is inside a bar's window starts with the bar hidden, and shows it from the next
  event. A video whose first tick has `combat` held shows the bar from the first frame.
- H20. After a video is made, the replay shows each HUD item as it showed before the save began, and a window
  that ended meanwhile is closed.

## Verification

From the repository root (Node 24, pnpm 10, Bun), for every unit:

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

EX-2, HUD-1 and HUD-2 also run their journeys with `pnpm test:browser`, then build the test game and the starter
with `node scripts/preview.ts build <empty-output-directory>`, serve them and play the change by touch, keys and
a gamepad, in English and Spanish, at Normal and Bigger text, in both HUD modes. EX-1 also packs the packages and
runs the Examples repository's checks against the tarballs. A check that could not run is reported as not run.

## Calls made in writing

The owner's decisions did not settle these. Each is the smallest thing that fits the code, and each can be
overruled at the cost named.

1. **`Game.canAutosave`.** The shell's Retry reads `canAutosave`, which belongs to `levels`. A hook on `Game`
   keeps the shell free of the package. The other way is for the shell to import the extension, which would make
   the peer run the wrong way.
2. **Two objects for one extension.** `Extension` is headless and `ShellExtension` draws. One object would pull
   Svelte into every Node test, which decision 2 forbids.
3. **Listed and handed in must agree, both ways.** `automata check` runs no code, so it can only trust the list.
   The loader therefore refuses an extension the code hands in without listing it.
4. **`./catalog`.** `automata check` needs every extension's shapes without the game's code. One Node-safe entry
   gives them. The tools find it as they find the shell and do not depend on it.
5. **A piece's place counts, not whether it shows.** The other rule, counting only what shows, would move
   `uncoveredView2D()` each time a bar faded in, and would give the two HUD modes different rectangles.
6. **`hudEvent` and `hudWhile` go on the feedback list.** It is the one queue the shell already takes once a
   tick, a film already hands it on, and it is outside the state.
7. **`combat` is the game's to hold.** No extension can know when a fight is on. `life` fires `hit` and `heal`,
   and the default `on` list covers a game that never calls `hudWhile('combat')`.
8. **`hud.peek` on touch.** Settled by the owner on 2026-12-19: coming back from Pause or Select fires
   `hud.peek`, so no touch button and no new UI is needed.
9. **A game's own show names are listed under `"hudNames"`** in the page file, so a misspelt name fails the
   check and is not taken for a new one.
10. **No Tailwind utility in the package.** It keeps the shell's `@source` list inside the shell.
11. **A film starts from closed windows.** Carrying a half-open window into a file would make the file depend on
    what happened before its first tick.
12. **Existing counters stay.** Settled by the owner on 2026-12-19: a counter defaults to
    `"when": ["always"]`, so an arcade score stays in sight and the approved golden pictures of chips are kept.
    The instruction named `count` items. This spec reads it as the three counter types, `count`, `icon` and
    `text`, because a score is a `text` chip and the golden pictures hold all three. Keeping `icon` and `text`
    Dynamic instead would change those pictures. A bar that is not `temporary` still takes the Dynamic default,
    so a golden picture with such a bar at rest does change.

## Risks

- **A standing bar looks different at rest.** Counters keep their place and their golden pictures. A bar that is
  not `temporary` is hidden at rest in Dynamic, so a golden picture that holds one changes. HUD-1 lists each
  one, and the Examples pin moves only with the owner's approval of the new pictures.
- **A cut with no alias breaks any code outside these repositories** that imports one of the eleven features
  from core. The packages are previews and the 15 examples use none, which is why the owner chose it.
- **The package cannot be installed from npm until the owner's first publish.** Until then the Examples and the
  starter cannot use an extension. Framework's own tests use the workspace.
- **Two places to opt in.** A game can list an extension and forget the import, or the other way round. Both
  fail at load with the fix, and the first also passes `automata check`, which cannot see code.
- **Tight parts.** `core/content` (787 of 800), `shell/start` (690 of 700), `shell/play-overlays` (74 of 80),
  `shell/game-port` (108 of 120) and `paths` (295 of 300) have little room. Each has its split or its way out
  named above, taken before it gains a line.
- **The kit is a public surface.** Whatever extension UI imports from `@automataframework/shell/kit` is hard to
  change later. It starts as the closed list above and grows only with a unit that needs it.
- **A hidden item still takes room.** A minimap that is hidden keeps its corner out of the uncovered rectangle.
  That is the price of a rectangle that never moves.
- **`peek` rides the input.** A recording holds the press, and a game's `update` could read it. H11 proves the
  shell's own path changes no state. What a game does with the action is the game's.
- **Tree shaking is the bundler's.** `"sideEffects": false` is a promise that no module does work when
  imported. E8 fails if a moved feature registers anything at import.
