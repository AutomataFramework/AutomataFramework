# Roadmap step 14-paths: pathfinding on a grid or a graph

**Status, 2026-12-19.** Drafted with the [step 14 spec](2026-12-19-step-14-game-pieces-design.md). The owner
approved one combined example, **Find the way**, on 2026-12-19. Nothing is built. The core units need no mockup.
The example's page waits for its mockup and the owner's approval.

Sources: `docs/superpowers/roadmap-details.md` rows 14-paths, 14-t1 and 16c; `docs/queue.md` item 4;
`docs/owner-rules.md` lines of 2026-12-17 ("Move pathfinding and maps back at 14, that's core"), 2026-12-02
02:58 UTC (patterns of three kinds) and 2026-12-09 14:23 UTC (over budget: split, never raise); `AGENTS.md`. Code
read at `main` 2c8a2930: `packages/core/src/features/{maths,rules,world,plays,content}/`,
`packages/core/tests/architecture.test.ts` and `scripts/check-line-budgets.ts`.

**Goal:** a townsperson or an enemy asks for a route across a grid or a graph and follows it. It walks around a
closed gate, takes the shorter way once the gate opens, and takes the very same steps on replay.

**Architecture, in one paragraph.** One search walks any map through a single function that lists a place's
neighbours with a whole-number cost. A grid and a graph are two such functions, and a 3D world in row 16c is a
third. Blockers (a gate, a fallen tree) live in the state with one version number that goes up when any of them
changes. A walker keeps the version its route was planned at and plans again only when it next reaches a place
and the number has moved. Nothing is searched on a tick where nothing changed.

**Tech stack:** no new dependency. The search and its small heap are written in core.

## Product decisions

- Pathfinding is core and stays in step 14 (owner, 2026-12-17). The 3D worlds of row 16c reuse it.
- Routes are deterministic and identical on replay.
- One combined example, **Find the way**, shows a grid and a graph, a closed gate that forces the long way round,
  and a clean change to the shortcut once the gate opens (owner, 2026-12-19).

## Patterns

| Pattern | Kind | Where |
|---|---|---|
| Strategy | design | `Neighbours`: the one thing the search needs from a map. A grid, a graph and later a 3D world each supply it |
| Type Object | game | a `paths` file describes a map: its grid or its graph, and its named blockers |
| Dirty Flag | game | the blockers' version number: a route is planned again only after it has moved |
| Update Method | game | `followRoute2D`, called once a tick for each walker |
| Command | design | a route request, carried out when it is asked and kept as plain data in the walker |
| Data-driven content kinds | architecture | the `paths` kind, also buildable in code |
| ECS traits | architecture | a walker is a thing with `position2D`; its `Walk` is plain data the game keeps beside it |

## Core design

`packages/core/src/features/paths/`. Every function is deterministic and safe in Node.

### One search

```ts
/** What a search walks over (Strategy). A place is a whole number. Calls `visit` for each neighbour, in a fixed order. */
export type Neighbours = (place: number, visit: (next: number, cost: number) => void) => void
export type Route = { places: number[]; cost: number }

/**
 * The cheapest route from `from` to `to`, both ends included, or null when there is none or when the search has
 * opened `limit` places (4096 when not given). `estimate` is a whole number that never exceeds the true cost left;
 * without it the search is exact in every direction.
 */
export function findRoute(
  from: number,
  to: number,
  neighbours: Neighbours,
  options?: { estimate?: (place: number) => number; limit?: number },
): Route | null
```

Costs are whole numbers of 1 or more, and a cost that is not is refused with a plain sentence. The search is A*
over a binary heap. Its order is fixed.

1. The open place with the lowest cost so far plus estimate comes first.
2. Of equals, the one with the lower estimate.
3. Of equals again, the lower place number.
4. A place's route is replaced only by a strictly cheaper one, so of two equal routes the first found is kept.

Nothing else decides a route. There is no `Math.hypot`, no trigonometry and no fraction anywhere in the search.

### A grid

```ts
export type Grid = { columns: number; rows: number; cellSize: number; diagonals: boolean; open: boolean[] }
/** A cell's place number is `row * columns + column`. */
export function gridNeighbours(grid: Grid, closed: (place: number) => boolean): Neighbours
export function gridEstimate(grid: Grid, to: number): (place: number) => number
export function placeAt2D(grid: Grid, position2D: Vector2D): number
export function centreOf2D(grid: Grid, place: number, into?: Vector2D): Vector2D
```

A straight step costs 10 and a diagonal step 14. Neighbours are visited east, south, west, north, then
south-east, south-west, north-west and north-east when `diagonals` is on. A diagonal step is allowed only when
both cells beside it are open, so nobody cuts a corner. The estimate is `10 * (dx + dy)` without diagonals and
`10 * (dx + dy) - 6 * min(dx, dy)` with them, in whole numbers.

### A graph

```ts
export type Graph = {
  places: { id: string; position2D: Vector2D }[]
  edges: { from: number; to: number; cost: number; blocker?: string; oneWay?: true }[]
}
export function graphNeighbours(graph: Graph, closed: (blocker: string) => boolean): Neighbours
```

A `paths` file names an edge's ends by id, and the loaded graph holds their numbers. A place's number is its
index in `places`. Edges are visited in file order. A graph search uses no estimate
unless the game gives one, so it is always exact.

### Blockers and their version

```ts
export type Blockers = { version: number; closed: Record<string, boolean> }
export function createBlockers(file: PathsFile): Blockers
/** Opens or closes a named blocker. The version goes up only when the value changes. */
export function setBlocker(blockers: Blockers, id: string, closed: boolean): void
```

`Blockers` is plain data in `state.game`, so a save, the hash and a replay hold it. On a grid a blocker closes
the cells it lists. On a graph it closes the edges that name it. A game changes one from code or from a rule
through the registered action `paths.block`, with `{ "id": "gate", "closed": false }`.

### A walker

```ts
export type Walk = { goal: number; places: number[]; index: number; version: number }
export const createWalk: () => Walk
/** Plans from `from` to `goal` now. False, with the walk left empty, when there is no route. */
export function requestRoute(map: PathMap, blockers: Blockers, walk: Walk, from: number, goal: number): boolean
/**
 * Once a tick. Moves `position2D` toward the next place at `speed`. 'arrived' on the tick it reaches the goal,
 * 'blocked' when no route is left, 'idle' with no goal.
 */
export function followRoute2D(
  map: PathMap,
  blockers: Blockers,
  walk: Walk,
  position2D: Vector2D,
  speed: number,
): 'idle' | 'walking' | 'arrived' | 'blocked'
```

`PathMap` is a loaded `paths` file made ready once: its `Neighbours`, its estimate and where each place is.

Replanning is lazy and never moves a walker sideways.

1. A walker plans when `requestRoute` is called, and at no other time unless the version has moved.
2. On the tick it reaches a place, it compares `walk.version` with `blockers.version`. If they differ it plans
   again from that place to the same goal and stores the new version. Between two places it only walks.
3. Before it leaves a place it checks that the step ahead is still open. If a gate has closed in front of it, it
   plans again from where it stands.
4. With no route left it answers `'blocked'` and waits. It plans again only when the version next moves.

So opening the gate costs one search per walker, at the walker's next place, and a tick on which no blocker
changed costs none. Walkers are visited in the order they were made.

Movement uses `moveToward2D`, which stops exactly on the place and uses a square root, never `Math.hypot`.

### Brains use it

`brains` sits above `paths` in the layer list. The paths unit adds one behaviour-tree action,
`registerWalkAction(runner, read)`, which registers `walk-to` with `{ "place": "market" }`. It answers `running`
while `followRoute2D` walks, `done` on `'arrived'` and `failed` on `'blocked'`. This is how the townsfolk of row
14-t1 request and follow routes.

### The `paths` kind

It joins `coreKinds`. A file holds a `grid` or a `graph`, never both.

```json
{
  "format": 1,
  "id": "town-grid",
  "kind": "paths",
  "grid": {
    "cellSize": 32,
    "diagonals": false,
    "rows": [
      "####################",
      "#........#.........#",
      "#........#.........#",
      "#..................#",
      "#........#.........#",
      "####################"
    ]
  },
  "places": [
    { "id": "home", "cell": [2, 2] },
    { "id": "market", "cell": [17, 2] }
  ],
  "blockers": [{ "id": "gate", "cells": [[9, 3]], "closed": true }]
}
```

```json
{
  "format": 1,
  "id": "town-graph",
  "kind": "paths",
  "graph": {
    "places": [
      { "id": "home", "position2D": { "x": 80, "y": 80 } },
      { "id": "bridge", "position2D": { "x": 320, "y": 80 } },
      { "id": "ford", "position2D": { "x": 320, "y": 300 } },
      { "id": "market", "position2D": { "x": 560, "y": 80 } }
    ],
    "edges": [
      { "from": "home", "to": "bridge", "cost": 24, "blocker": "gate" },
      { "from": "bridge", "to": "market", "cost": 24 },
      { "from": "home", "to": "ford", "cost": 33 },
      { "from": "ford", "to": "market", "cost": 33 }
    ]
  },
  "blockers": [{ "id": "gate", "closed": true }]
}
```

In a grid row `#` is a wall and `.` is open. Checks made when the file is read, each with a file, a line and a
fix: exactly one of `grid` and `graph`; every row the same length; at most 4096 places; ids unique; a named place
on an open cell; an edge's ends and its blocker exist; an edge's cost a whole number of 1 or more; a blocker's
cells inside the grid. `automata check` also checks `paths.block` and `walk-to` against the listed `paths` files,
as the step 14 spec describes for the other registered actions, and `paths.` joins the reserved action prefixes.

The name `paths` becomes the framework's, so a game may no longer give its own kind that name. No file in this
repository does. The Examples are searched before the unit merges.

### Deterministic replay rules

The step 14 spec's six rules hold here. Three more are particular to routes.

1. Every cost and every estimate is a whole number, so two routes are equal or one is cheaper, with no rounding.
2. The tie order above is the only tie order. It never depends on the order of a `Map`, a `Set` or an object's
   keys: the heap and the visited lists are arrays indexed by place number.
3. A walk holds its route as plain place numbers in the state. A loaded save walks on without a new search unless
   the version has moved.

## Line budget

Counted at `main` 2c8a2930. `paths` is a new part of its own in `coreParts` in `scripts/check-line-budgets.ts`,
with a budget of 300 and about 230 lines: the search and heap (about 70), the grid (45), the graph (25), blockers
and the walker (55), the kind and its checks (35). The feature is added to the layer list in
`packages/core/tests/architecture.test.ts` between `goals` and `brains` in the same pull request. `brains` (budget
400, about 300 after step 14) takes `registerWalkAction` (about 20). `tools` (2040 of 3000) takes the checks
(about 40). `rest` takes the exports (about 12) and stays under 2100. The shell is not changed.

## The example: Find the way

One example in the Examples repository, played by touch first and also by keys, mouse and gamepad.

A courier walks from home to the market and back, again and again. A gate stands on the short way. With the gate
closed the courier takes the long way round. Use on the gate opens or closes it. Opened while the courier is on
the long way, the courier changes to the short way at its next place, with no jump and no turn in the middle of a
step. Closed in front of the courier, it turns back from where it stands. The route ahead is drawn as dots. The
HUD shows the steps left and how many searches have run, so a player sees that nothing is searched while nothing
changes. A second button switches the same town between its grid map and its graph map.

It ships with a readme, a harness case, feature-map rows, a row in the `find-an-example` skill's index and a Site
preview row. Its page file sets `topBar` with its `source`, `pressToStart` and `controlsBanner`. Its page is drawn
as a mockup with the other four example pages and approved by the owner before it is built.

## Units

| Unit | Repo | Waits on | Output | Criteria |
|---|---|---|---|---|
| P-1 | Framework: core | this spec | `findRoute`, the grid, the graph | P1 to P5 |
| P-2 | Framework: core, tools | P-1 | blockers, the walker, the `paths` kind and its checks, `paths.block` | P6 to P11 |
| P-3 | Framework: core | P-2 and step 14's C-6 | `registerWalkAction` | P12 |
| P-M | mockup, design lane | this spec | the Find the way page, and the owner's approval | the owner's word |
| P-E | Examples | P-3 published as preview packages, P-M | Find the way | P13 to P15 |
| P-S | Site | P-E merged | its preview row | P16 |

P-1 and P-2 wait on nothing in step 14 and can run beside its core units. Each unit ends with the feature map,
core's README, and the roadmap and queue rows brought up to date.

## Acceptance criteria

**The search (P-1)**

- P1. On a 20 by 11 grid with a wall, the route found has the cost a slow, exhaustive search gives for 200 seeded
  pairs of cells, with and without diagonals.
- P2. On an open grid, where many routes cost the same, the route for a given pair is the same list of places on
  every run and matches a list written in the test.
- P3. With diagonals on, no route passes between two walls that touch at a corner.
- P4. A search with no route answers null. A search on a map larger than `limit` answers null after opening
  exactly `limit` places.
- P5. The search's source has no `Math.hypot`, no trigonometry and no `Math.pow`, checked by a test that reads
  the files.

**Blockers and walkers (P-2)**

- P6. With the gate closed the route is the long way. With it open it is the short way, on the grid and on the
  graph.
- P7. `setBlocker` with the value a blocker already has leaves the version as it is.
- P8. A walker on the long way when the gate opens changes route on the tick it reaches its next place, and its
  position never moves away from that place before then.
- P9. A walker one step from a gate that closes stops at its place and turns back. With every way closed it
  answers `'blocked'`, and it walks again on the tick after a way opens.
- P10. Over 600 ticks with two gate changes, the number of searches run is exactly the number the four rules give,
  counted by the test.
- P11. A play with three walkers and four gate changes, recorded with `recordPlay`, replays with `replayPlay` to
  the same hash, and each walker's list of places at every tick equals the recording's. A save in the middle loads
  to the same end hash. A `paths` file with a ragged row, a place on a wall or an edge to nowhere fails
  `automata check` with its file, line and fix.

**Brains (P-3)**

- P12. A townsperson whose want runs `walk-to` reaches the named place, and its tree answers `failed` while every
  way is closed.

**The example and the Site (P-E, P-S)**

- P13. The example's Node test replays its recorded play to the same hash on its grid map and on its graph map.
- P14. Its harness case opens and closes the gate by touch, keys and gamepad at the three sizes, upright and
  sideways, with its top bar, Click or Tap to try and controls strip.
- P15. Its real screenshots at every size are shown to the owner inline and match the mockup.
- P16. The Site preview row loads it and passes the Site's own checks.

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

The example is built with the test game and the starter by `node scripts/preview.ts build
<empty-output-directory>`, served and played by touch, keys and a gamepad. The time a search takes is measured on
real target hardware before a budget for it is set. Emulation cannot establish it. Examples and Site run their own
roots' checks. A check that could not run is reported as not run.

## Boundaries

- Smoothed or any-angle routes, steering and walkers that avoid each other.
- A navigation mesh and 3D worlds: row 16c supplies its own `Neighbours` and reuses the search unchanged.
- Cells with their own cost. The file format leaves room for it and no example needs it.
- Searches spread over several ticks. A map is held to 4096 places and a search to `limit`.
- Maps, the minimap and fast travel: row 14-map in step 14a.

## Calls made in writing (the owner may overrule any)

1. **Step costs are 10 and 14.** They are the usual whole-number stand-ins for 1 and the square root of 2.
2. **A walker plans again only at a place.** It is what makes the change of route clean, at the cost of up to one
   step's delay.
3. **A graph search uses no estimate by default.** A wrong estimate would give a route that is not the cheapest.
4. **A blocked walker waits for the version to move.** It never searches every tick.
5. **One version for all blockers.** A version for each would save searches on a big map. No example here has
   one.
6. **The courier in Find the way is a brain with two wants**, so the example also proves the link to row 14-t1.

## Risks

- **A new kind name.** A game that already has a kind named `paths` must rename it.
- **A big map on a slow phone.** The limits bound the worst case, and the measured number comes from real
  hardware in P-E.
- **Graph costs are the author's.** A graph whose costs disagree with its drawn distances gives a route that looks
  wrong but is cheapest by the numbers. The readme says so.
