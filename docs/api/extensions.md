# extensions

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/extensions/life`

### `Health`

```typescript
export type Health = { now: number; most: number; safeUntil: number; healAt: number; };
```

### `Life`

```typescript
export type Life = { health: Health; deaths: number; deadUntil: number; respawn: Respawn; };
```

### `LifeSettings`

```typescript
export type LifeSettings = { safeTicks: number; healAfterTicks: number; healEveryTicks: number; healBy: number; deathTicks: number; };
```

### `Respawn`

```typescript
export type Respawn = { level: string; position2D: Vector2D; };
```

### `createLife`

```typescript
export declare function createLife(most: number, respawn: Respawn): Life;
```

### `heal`

```typescript
export declare function heal(simulation: Simulation, life: Life, amount: number): void;
```

### `health`

```typescript
health: import("@automataframework/core").TraitDefinition<{ now: number; most: number; safeUntil: number; healAt: number; }>
```

### `hurt`

```typescript
export declare function hurt(simulation: Simulation, state: Ticking, life: Life, amount: number, settings?: LifeSettings, from2D?: Vector2D): 'safe' | 'hurt' | 'died';
```

### `isDead`

```typescript
isDead: (life: Life) => boolean
```

### `keepDeaths`

```typescript
export declare function keepDeaths(checkpoint: Life, lost: Life): void;
```

### `kill`

```typescript
export declare function kill(simulation: Simulation, state: Ticking, life: Life, settings?: LifeSettings): void;
```

### `life`

```typescript
life: Extension
```

### `lifeSettings`

```typescript
lifeSettings: LifeSettings
```

### `registerLifeActions`

```typescript
export declare function registerLifeActions<Subject>(manager: RuleManager<Subject>, read: (event: RuleEvent<Subject>) => Life): void;
```

### `updateLife`

```typescript
export declare function updateLife(simulation: Simulation, state: Ticking, life: Life, settings?: LifeSettings): 'respawn' | null;
```

## `@automataframework/extensions/levels`

### `LevelChange`

```typescript
export type LevelChange = { to: string; arrive?: string; position2D?: Vector2D; reason: 'door' | 'respawn' | 'rule' | 'game'; urgent?: true; };
```

### `LevelSettings`

```typescript
export type LevelSettings = { outTicks: number; holdTicks: number; inTicks: number; doorWaitTicks: number; };
```

### `Levels`

```typescript
export type Levels = { now: string; queue: LevelChange[]; change: (LevelChange & { swapAt: number; doneAt: number; }) | null; doorReadyAt: number; };
```

### `PlacesFile`

```typescript
export type PlacesFile = z.infer<typeof placesSchema>;
```

### `SignThing`

```typescript
export type SignThing = z.infer<typeof signSchema>;
```

### `Signs`

```typescript
export type Signs = { seen: Record<string, true>; inside: string | null; overlaps?: string[]; };
```

### `addPlaces`

```typescript
export declare function addPlaces(world: World, file: PlacesFile): void;
```

### `canAutosave`

```typescript
export declare function canAutosave(state: Ticking & { game?: unknown; outcome?: string | null; }): boolean;
```

### `createLevels`

```typescript
createLevels: (first: string) => Levels
```

### `createSigns`

```typescript
createSigns: () => Signs
```

### `door`

```typescript
door: import("@automataframework/core").TraitDefinition<{ id: string; to: string; arrive: string; }>
```

### `levelBusy`

```typescript
levelBusy: (levels: Levels) => boolean
```

### `levelSettings`

```typescript
levelSettings: LevelSettings
```

### `levels`

```typescript
levels: Extension
```

### `placesSchema`

```typescript
placesSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"places">; doors: z.ZodArray<z.ZodObject<{ id: z.ZodString; position2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; to: z.ZodString; arrive: z.ZodString; }, z.core.$strict>>; checkpoints: z.ZodArray<z.ZodObject<{ id: z.ZodString; position2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>>; signs: z.ZodArray<z.ZodObject<{ id: z.ZodString; position2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; words: z.ZodString; repeat: z.ZodEnum<{ always: "always"; once: "once"; }>; reach: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; }, z.core.$strict>
```

### `reachCheckpoint`

```typescript
export declare function reachCheckpoint(simulation: Simulation, life: Life, levels: Levels, here: Vector2D): boolean;
```

### `registerLevelActions`

```typescript
export declare function registerLevelActions<Subject>(manager: RuleManager<Subject>, read: (event: RuleEvent<Subject>) => { levels: Levels; life: Life; position2D: Vector2D; }): void;
```

### `requestLevel`

```typescript
export declare function requestLevel(levels: Levels, change: LevelChange): void;
```

### `savePoint`

```typescript
savePoint: import("@automataframework/core").TraitDefinition<{ id: string; }>
```

### `sign`

```typescript
sign: import("@automataframework/core").TraitDefinition<{ id: string; words: string; repeat: SignThing['repeat']; reach: number; }>
```

### `updateLevels`

```typescript
export declare function updateLevels(simulation: Simulation, state: Ticking & { game?: unknown; }, levels: Levels, settings?: LevelSettings): LevelChange | null;
```

### `updateSigns`

```typescript
export declare function updateSigns(simulation: Simulation, state: Ticking, signs: Signs, from: Vector2D, things: readonly SignThing[]): void;
```

### `useDoor`

```typescript
export declare function useDoor(state: Ticking, levels: Levels, one: { to: string; arrive: string; }): boolean;
```

## `@automataframework/extensions/goals`

### `CompassMark`

```typescript
export type CompassMark = { id: string; kind: 'goal' | 'pin'; position2D: Vector2D; };
```

### `CompassPlace`

```typescript
export type CompassPlace = { id: string; kind: CompassMark['kind'] | 'north' | 'east' | 'south' | 'west'; share: number; side: 'on' | 'left' | 'right'; distance: number; more: number; };
```

### `Goal`

```typescript
export type Goal = z.infer<typeof goalSchema>;
```

### `GoalStatus`

```typescript
export type GoalStatus = 'locked' | 'open' | 'done' | 'closed';
```

### `GoalsFile`

```typescript
export type GoalsFile = z.infer<typeof goalsSchema>;
```

### `compass`

```typescript
compass: Extension
```

### `compassItem`

```typescript
compassItem: z.ZodObject<{ type: z.ZodLiteral<"compass">; where: z.ZodLiteral<"top">; map: z.ZodOptional<z.ZodString>; plane: z.ZodOptional<z.ZodObject<{ origin3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strip>; scale: z.ZodNumber; }, z.core.$strip>>; }, z.core.$loose>
```

### `compassPlaces`

```typescript
export declare function compassPlaces(facing: Facing, marks: readonly CompassMark[], { span, gap }?: { span?: number; gap?: number; }): CompassPlace[];
```

### `completeGoal`

```typescript
export declare function completeGoal(simulation: Simulation, file: GoalsFile, memory: RuleMemory, id: string): boolean;
```

### `finalDone`

```typescript
export declare function finalDone(file: GoalsFile, memory: RuleMemory): boolean;
```

### `flatPlace`

```typescript
export declare function flatPlace(place: Vector2D | Vector3D): Vector2D;
```

### `goalStatus`

```typescript
export declare function goalStatus(file: GoalsFile, memory: RuleMemory, id: string): GoalStatus;
```

### `goals`

```typescript
goals: Extension
```

### `goalsSchema`

```typescript
goalsSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"goals">; goals: z.ZodArray<z.ZodObject<{ id: z.ZodString; words: z.ZodString; needs: z.ZodOptional<z.ZodArray<z.ZodString>>; needsAny: z.ZodOptional<z.ZodArray<z.ZodString>>; closes: z.ZodOptional<z.ZodArray<z.ZodString>>; optional: z.ZodOptional<z.ZodBoolean>; final: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; }, z.core.$strict>
```

### `openGoals`

```typescript
export declare function openGoals(file: GoalsFile, memory: RuleMemory): Goal[];
```

### `pinPlace`

```typescript
export declare function pinPlace(map: Vector2D, { origin3D, scale }: { origin3D: Vector3D; scale: number; }): Vector2D;
```

### `registerGoalActions`

```typescript
export declare function registerGoalActions<Subject>(manager: RuleManager<Subject>, file: GoalsFile): void;
```

## `@automataframework/extensions/paths`

### `Blockers`

```typescript
export type Blockers = { version: number; closed: Record<string, boolean>; };
```

### `Graph`

```typescript
export type Graph = { places: { id: string; position2D: Vector2D; }[]; edges: { from: number; to: number; cost: number; blocker?: string; oneWay?: true; }[]; };
```

### `Grid`

```typescript
export type Grid = { columns: number; rows: number; cellSize: number; diagonals: boolean; open: boolean[]; };
```

### `Neighbours`

```typescript
export type Neighbours = (place: number, visit: (next: number, cost: number) => void) => void;
```

### `PathMap`

```typescript
export type PathMap = { places: ReadonlyMap<string, number>; positions2D: readonly Vector2D[]; route(blockers: Blockers, from: number, goal: number): Route | null; };
```

### `PathsFile`

```typescript
export type PathsFile = z.input<typeof pathsSchema>;
```

### `Route`

```typescript
export type Route = { places: number[]; cost: number; };
```

### `Walk`

```typescript
export type Walk = { goal: number; places: number[]; index: number; version: number; };
```

### `centreOf2D`

```typescript
export declare function centreOf2D({ columns, cellSize }: Grid, place: number, into?: Vector2D): Vector2D;
```

### `createBlockers`

```typescript
export declare function createBlockers(file: PathsFile): Blockers;
```

### `createPathMap`

```typescript
export declare function createPathMap(file: PathsFile): PathMap;
```

### `createWalk`

```typescript
createWalk: () => Walk
```

### `findRoute`

```typescript
export declare function findRoute(from: number, to: number, neighbours: Neighbours, { estimate, limit }?: { estimate?: (place: number) => number; limit?: number; }): Route | null;
```

### `followRoute2D`

```typescript
export declare function followRoute2D(map: PathMap, blockers: Blockers, walk: Walk, position2D: Vector2D, speed: number): 'idle' | 'walking' | 'arrived' | 'blocked';
```

### `graphNeighbours`

```typescript
export declare function graphNeighbours(graph: Graph, closed: (blocker: string) => boolean): Neighbours;
```

### `gridEstimate`

```typescript
export declare function gridEstimate({ columns, diagonals }: Grid, to: number): (place: number) => number;
```

### `gridNeighbours`

```typescript
export declare function gridNeighbours(grid: Grid, closed: (place: number) => boolean): Neighbours;
```

### `paths`

```typescript
paths: Extension
```

### `pathsKind`

```typescript
pathsKind: import("@automataframework/core").ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "paths"; grid?: { cellSize: number; diagonals: boolean; rows: string[]; } | undefined; graph?: { places: { id: string; position2D: { x: number; y: number; }; }[]; edges: { id: string; from: string; to: string; cost: number; blocker?: string | undefined; oneWay?: true | undefined; }[]; } | undefined; places?: { id: string; cell: [number, number]; }[] | undefined; blockers?: { id: string; closed: boolean; cells?: [number, number][] | undefined; }[] | undefined; }>
```

### `pathsSchema`

```typescript
pathsSchema: z.ZodObject<{ format: z.ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"paths">; grid: z.ZodOptional<z.ZodObject<{ cellSize: z.ZodNumber; diagonals: z.ZodBoolean; rows: z.ZodArray<z.ZodString>; }, z.core.$strict>>; graph: z.ZodOptional<z.ZodObject<{ places: z.ZodArray<z.ZodObject<{ id: z.ZodString; position2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>>; edges: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; from: z.ZodString; to: z.ZodString; cost: z.ZodInt; blocker: z.ZodOptional<z.ZodString>; oneWay: z.ZodOptional<z.ZodLiteral<true>>; }, z.core.$strict>>; }, z.core.$strict>>; places: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; cell: z.ZodTuple<[z.ZodInt, z.ZodInt], null>; }, z.core.$strict>>>; blockers: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; closed: z.ZodBoolean; cells: z.ZodOptional<z.ZodArray<z.ZodTuple<[z.ZodInt, z.ZodInt], null>>>; }, z.core.$strict>>>; }, z.core.$strict>
```

### `placeAt2D`

```typescript
export declare function placeAt2D({ columns, rows, cellSize }: Grid, position2D: Vector2D): number;
```

### `registerPathActions`

```typescript
export declare function registerPathActions<Subject>(manager: RuleManager<Subject>, read: (event: RuleEvent<Subject>) => Blockers): void;
```

### `requestRoute`

```typescript
export declare function requestRoute(map: PathMap, blockers: Blockers, walk: Walk, from: number, goal: number): boolean;
```

### `setBlocker`

```typescript
export declare function setBlocker(blockers: Blockers, id: string, closed: boolean): void;
```

## `@automataframework/extensions/brains`

### `BrainAction`

```typescript
export type BrainAction<Subject> = (subject: Subject, params: Record<string, unknown>) => BrainStatus;
```

### `BrainFile`

```typescript
export type BrainFile = z.input<typeof brainSchema>;
```

### `BrainNode`

```typescript
export type BrainNode = z.input<typeof action> | z.input<typeof wait> | z.input<typeof test> | { id?: string | undefined; type: 'sequence' | 'selector'; children: BrainNode[]; };
```

### `BrainRunner`

```typescript
export type BrainRunner<Subject> = ReturnType<typeof createBrainRunner<Subject>>;
```

### `BrainState`

```typescript
export type BrainState = { stack: string[]; path: number[]; waitUntil: number; };
```

### `BrainStatus`

```typescript
export type BrainStatus = 'running' | 'done' | 'failed';
```

### `Brains`

```typescript
export type Brains = Record<string, BrainState>;
```

### `ScheduleFile`

```typescript
export type ScheduleFile = z.infer<typeof scheduleSchema>;
```

### `brainKind`

```typescript
brainKind: import("@automataframework/core").ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "brain"; near: { steps: number; stepSize: number; }; dayTicks: number; scheduleScore?: number | undefined; margin?: number | undefined; schedule: string | { id: string; from: number; want: string; }[]; wants: { id: string; score: number; adds?: { id: string; when: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[]; add: number; }[] | undefined; tree: NamedNode; }[]; }>
```

### `brainSchema`

```typescript
brainSchema: z.ZodObject<{ format: z.ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"brain">; near: z.ZodObject<{ steps: z.ZodInt; stepSize: z.ZodNumber; }, z.core.$strict>; dayTicks: z.ZodInt; scheduleScore: z.ZodOptional<z.ZodInt>; margin: z.ZodOptional<z.ZodInt>; schedule: z.ZodUnion<readonly [z.ZodString, z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; from: z.ZodInt; want: z.ZodString; }, z.core.$strict>>]>; wants: z.ZodArray<z.ZodObject<{ id: z.ZodString; score: z.ZodInt; adds: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; when: z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>; add: z.ZodInt; }, z.core.$strict>>>; tree: z.ZodType<NamedNode, BrainNode, z.core.$ZodTypeInternals<NamedNode, BrainNode>>; }, z.core.$strict>>; }, z.core.$strict>
```

### `brains`

```typescript
brains: Extension
```

### `createBrainRunner`

```typescript
export declare function createBrainRunner<Subject>(rules: RuleManager<Subject>, schedules?: readonly ScheduleFile[], dayTicks?: number): { registerAction(name: string, run: BrainAction<Subject>): void; update(state: Ticking | Simulation, own: BrainState, file: BrainFile, memory: RuleMemory, subject: Subject, near: boolean): void; };
```

### `hourOf`

```typescript
export declare function hourOf(state: Ticking, dayTicks: number): number;
```

### `mind`

```typescript
mind: import("@automataframework/core").TraitDefinition<{ brain: string; }>
```

### `registerWalkAction`

```typescript
export declare function registerWalkAction<Subject>(runner: BrainRunner<Subject>, read: (subject: Subject) => Walker): void;
```

### `scheduleKind`

```typescript
scheduleKind: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "schedule"; rows: { id: string; fromHour: number; when?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; want: string; place?: string | undefined; }[]; }>
```

### `scheduleSchema`

```typescript
scheduleSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"schedule">; rows: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; fromHour: z.ZodInt; when: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; want: z.ZodString; place: z.ZodOptional<z.ZodString>; }, z.core.$strict>>; }, z.core.$strict>
```

### `withinSteps`

```typescript
export declare function withinSteps(from: Vector2D, to: Vector2D, steps: number, stepSize: number): boolean;
```

## `@automataframework/extensions/items`

### `Item`

```typescript
export type Item = ItemsFile['items'][number];
```

### `ItemsFile`

```typescript
export type ItemsFile = z.infer<typeof itemsSchema>;
```

### `equip`

```typescript
export declare function equip(file: ItemsFile, memory: RuleMemory, id: string): boolean;
```

### `equipChange`

```typescript
export declare function equipChange(file: ItemsFile, memory: RuleMemory, id: string): Record<string, number>;
```

### `equippedIn`

```typescript
export declare function equippedIn(file: ItemsFile, memory: RuleMemory, slot: string): Item | undefined;
```

### `giveItem`

```typescript
export declare function giveItem(file: ItemsFile, memory: RuleMemory, id: string, count?: number): number;
```

### `heldItems`

```typescript
export declare function heldItems(file: ItemsFile, memory: RuleMemory, kind?: string): { item: Item; count: number; }[];
```

### `itemOf`

```typescript
itemOf: (file: ItemsFile, id: string) => Item | undefined
```

### `items`

```typescript
items: Extension
```

### `itemsProblems`

```typescript
export declare function itemsProblems(file: ItemsFile, images?: ReadonlySet<string>): import("../lib/file-issues.ts").FileIssue[];
```

### `itemsSchema`

```typescript
itemsSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"items">; kinds: z.ZodArray<z.ZodObject<{ id: z.ZodString; label: z.ZodString; }, z.core.$strict>>; slots: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; label: z.ZodString; }, z.core.$strict>>>; stats: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; label: z.ZodString; }, z.core.$strict>>>; items: z.ZodArray<z.ZodObject<{ id: z.ZodString; name: z.ZodString; icon: z.ZodString; kind: z.ZodString; stack: z.ZodInt; says: z.ZodOptional<z.ZodString>; slot: z.ZodOptional<z.ZodString>; stats: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodInt>>; use: z.ZodOptional<z.ZodObject<{ spends: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; }, z.core.$strict>>; }, z.core.$strict>
```

### `registerItemActions`

```typescript
export declare function registerItemActions<Subject>(manager: RuleManager<Subject>, file: ItemsFile): void;
```

### `takeItem`

```typescript
export declare function takeItem(file: ItemsFile, memory: RuleMemory, id: string, count?: number): boolean;
```

### `unequip`

```typescript
export declare function unequip(file: ItemsFile, memory: RuleMemory, slot: string): boolean;
```

### `useItem`

```typescript
export declare function useItem(simulation: Simulation, file: ItemsFile, memory: RuleMemory, id: string): 'equipped' | 'used' | 'nothing';
```

## `@automataframework/extensions/skills`

### `SkillStatus`

```typescript
export type SkillStatus = 'locked' | 'open' | 'unlocked';
```

### `SkillsFile`

```typescript
export type SkillsFile = z.infer<typeof skillsSchema>;
```

### `registerSkillActions`

```typescript
export declare function registerSkillActions<Subject>(manager: RuleManager<Subject>, file: SkillsFile, items?: ReadonlySet<string>): void;
```

### `skillStatus`

```typescript
export declare function skillStatus(file: SkillsFile, memory: RuleMemory, id: string): SkillStatus;
```

### `skills`

```typescript
skills: Extension
```

### `skillsProblems`

```typescript
export declare function skillsProblems(file: SkillsFile, items?: ReadonlySet<string>, images?: ReadonlySet<string>): import("../lib/file-issues.ts").FileIssue[];
```

### `skillsSchema`

```typescript
skillsSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"skills">; points: z.ZodString; nodes: z.ZodArray<z.ZodObject<{ id: z.ZodString; name: z.ZodString; says: z.ZodOptional<z.ZodString>; icon: z.ZodString; cost: z.ZodInt; needs: z.ZodOptional<z.ZodArray<z.ZodString>>; at: z.ZodObject<{ column: z.ZodInt; row: z.ZodInt; }, z.core.$strict>; }, z.core.$strict>>; }, z.core.$strict>
```

### `unlockSkill`

```typescript
export declare function unlockSkill(file: SkillsFile, memory: RuleMemory, id: string): boolean;
```

## `@automataframework/extensions/trade`

### `Bought`

```typescript
export type Bought = 'bought' | 'closed' | 'unknown' | 'no-money' | 'no-stock' | 'no-room';
```

### `Crafted`

```typescript
export type Crafted = 'crafted' | 'closed' | 'unknown' | 'missing' | 'no-room';
```

### `RecipesFile`

```typescript
export type RecipesFile = z.input<typeof recipesSchema>;
```

### `ShopFile`

```typescript
export type ShopFile = z.input<typeof shopSchema>;
```

### `Sold`

```typescript
export type Sold = 'sold' | 'closed' | 'unknown' | 'none-held';
```

### `buy`

```typescript
export declare function buy(shop: ShopFile, items: ItemsFile, memory: RuleMemory, item: string, count?: number): Bought;
```

### `craft`

```typescript
export declare function craft(recipes: RecipesFile, items: ItemsFile, memory: RuleMemory, recipe: string): Crafted;
```

### `recipesKind`

```typescript
recipesKind: import("@automataframework/core").ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "recipes"; name: string; items: string; when?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; recipes: { id: string; makes: { item: string; count: number; }; from: { item: string; count: number; id: string; }[]; }[]; }>
```

### `recipesSchema`

```typescript
recipesSchema: z.ZodObject<{ format: z.ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"recipes">; name: z.ZodString; items: z.ZodString; when: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; recipes: z.ZodArray<z.ZodObject<{ id: z.ZodString; makes: z.ZodObject<{ item: z.ZodString; count: z.ZodInt; }, z.core.$strict>; from: z.ZodArray<z.ZodObject<{ item: z.ZodString; count: z.ZodInt; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; }, z.core.$strict>>; }, z.core.$strict>>; }, z.core.$strict>
```

### `registerRecipeActions`

```typescript
export declare function registerRecipeActions<Subject>(manager: RuleManager<Subject>, recipes: readonly RecipesFile[], items: ItemsFile): void;
```

### `registerShopActions`

```typescript
export declare function registerShopActions<Subject>(manager: RuleManager<Subject>, shops: readonly ShopFile[], items: ItemsFile): void;
```

### `sell`

```typescript
export declare function sell(shop: ShopFile, items: ItemsFile, memory: RuleMemory, item: string, count?: number): Sold;
```

### `shopKind`

```typescript
shopKind: import("@automataframework/core").ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "shop"; name: string; items: string; when?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; money: string; sells: { id: string; item: string; price: number; stock?: number | undefined; }[]; buys: { id: string; item: string; price: number; }[]; }>
```

### `shopSchema`

```typescript
shopSchema: z.ZodObject<{ format: z.ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"shop">; name: z.ZodString; items: z.ZodString; when: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; money: z.ZodString; sells: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; item: z.ZodString; price: z.ZodInt; stock: z.ZodOptional<z.ZodInt>; }, z.core.$strict>>; buys: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; item: z.ZodString; price: z.ZodInt; }, z.core.$strict>>; }, z.core.$strict>
```

### `stockLeft`

```typescript
export declare function stockLeft(shop: ShopFile, memory: RuleMemory, item: string): number | null;
```

### `trade`

```typescript
trade: Extension
```

### `tradeProblems`

```typescript
export declare function tradeProblems(file: ShopFile | RecipesFile, items?: ItemsFile): FileIssue[];
```

## `@automataframework/extensions/stats`

### `StatsFile`

```typescript
export type StatsFile = z.infer<typeof stats>;
```

### `earn`

```typescript
export declare function earn(simulation: Simulation, file: StatsFile, memory: RuleMemory, id: string, player?: number): boolean;
```

### `earned`

```typescript
export declare function earned(file: StatsFile, memory: RuleMemory, id: string): boolean;
```

### `registerStatActions`

```typescript
export declare function registerStatActions<Subject>(manager: RuleManager<Subject>, file: StatsFile, items?: ReadonlySet<string>): void;
```

### `statCount`

```typescript
export declare function statCount(file: StatsFile, memory: RuleMemory, id: string): number | null;
```

### `stats`

```typescript
stats: Extension
```

### `statsProblems`

```typescript
export declare function statsProblems(file: StatsFile, items?: ReadonlySet<string>): { path: (string | number)[]; message: string; fix: string; }[];
```

### `statsSchema`

```typescript
statsSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"stats">; counts: z.ZodArray<z.ZodObject<{ id: z.ZodString; label: z.ZodString; shows: z.ZodOptional<z.ZodString>; quality: z.ZodOptional<z.ZodString>; item: z.ZodOptional<z.ZodString>; }, z.core.$strict>>; achievements: z.ZodArray<z.ZodObject<{ id: z.ZodString; name: z.ZodString; says: z.ZodOptional<z.ZodString>; icon: z.ZodOptional<z.ZodString>; hidden: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; }, z.core.$strict>
```

## `@automataframework/extensions/maps`

### `FloorBand`

```typescript
export type FloorBand<Item> = Pick<MapFloor, 'id' | 'from' | 'to'> & { items: Item[]; };
```

### `FogGrid`

```typescript
export type FogGrid = ReturnType<typeof fogGrid>;
```

### `FogMap`

```typescript
export type FogMap = { id: string; fog?: { mode: 'off' | 'room' | 'radius'; radius?: number | undefined; } | undefined; bounds2D?: MapBounds | undefined; floors?: readonly Pick<MapFloor, 'id' | 'from' | 'to'>[] | undefined; };
```

### `GlyphName`

```typescript
export type GlyphName = z.infer<typeof glyphName>;
```

### `MapArea`

```typescript
export type MapArea = { id: string; room?: string | undefined; kind: 'floor' | 'solid'; loops2D: readonly (readonly Vector2D[])[]; };
```

### `MapBounds`

```typescript
export type MapBounds = { x: number; y: number; width: number; height: number; };
```

### `MapDoor`

```typescript
export type MapDoor = MapSegment & { kind: 'open' | 'step' | 'door' | 'window' | 'partition'; };
```

### `MapFile`

```typescript
export type MapFile = z.input<typeof map> & { size?: { width: number; height: number; }; };
```

### `MapFloor`

```typescript
export type MapFloor = { id: string; from: number; to: number; areas: readonly MapArea[]; walls2D: readonly MapSegment[]; doors2D: readonly MapDoor[]; lines2D: readonly MapSegment[]; };
```

### `MapGeometry`

```typescript
export type MapGeometry = { unit: 'pixel' | 'metre'; bounds2D: MapBounds; floors: readonly MapFloor[]; };
```

### `MapGeometryFile`

```typescript
export type MapGeometryFile = z.infer<typeof mapGeometrySchema>;
```

### `MapPin`

```typescript
export type MapPin = { slot: number; position2D: Vector2D; };
```

### `MapReferences`

```typescript
export type MapReferences = { paths: readonly PathsFile[]; places: readonly PlacesFile[]; mapGeometry?: readonly { id: string; floors?: MapGeometryFile['floors']; }[]; sectors3D?: readonly { id: string; sectors?: readonly { region: string; walkable?: boolean | undefined; }[]; }[]; scene2D?: readonly { id: string; objects?: readonly { id: string; components?: Record<string, unknown>; }[]; }[]; tilemap2D?: readonly { id: string; }[]; };
```

### `MapSegment`

```typescript
export type MapSegment = { a2D: Vector2D; b2D: Vector2D; };
```

### `canTravel`

```typescript
export declare function canTravel<Subject>(file: MapFile, memory: RuleMemory, place: string, manager: RuleManager<Subject>, options: RuleOptions<Subject>): boolean;
```

### `clearWaypoint`

```typescript
export declare function clearWaypoint(file: MapFile, memory: RuleMemory): boolean;
```

### `findPlace`

```typescript
export declare function findPlace(simulation: Simulation, file: MapFile, memory: RuleMemory, place: string): void;
```

### `floorAt`

```typescript
export declare function floorAt<Floor extends Pick<MapFloor, 'from' | 'to'>>(floors: readonly Floor[], height?: number): Floor | undefined;
```

### `fogGrid`

```typescript
export declare function fogGrid(bounds2D: MapBounds, radius: number): { bounds2D: MapBounds; cell: number; columns: number; rows: number; words: number; };
```

### `geometryOfNavigation`

```typescript
export declare function geometryOfNavigation(file: NavigationSource): MapGeometry;
```

### `geometryOfPaths`

```typescript
export declare function geometryOfPaths(paths: PathsSource): MapGeometry;
```

### `geometryOfScene`

```typescript
export declare function geometryOfScene(scene: SceneSource, tilemaps: Readonly<Record<string, TilemapSource>>): MapGeometry;
```

### `geometryOfSectors`

```typescript
export declare function geometryOfSectors(file: SectorSource): MapGeometry;
```

### `geometryOfTilemap`

```typescript
export declare function geometryOfTilemap(tilemap: TilemapSource, layers?: readonly string[]): MapGeometry;
```

### `glyphName`

```typescript
glyphName: z.ZodEnum<{ checkpoint: "checkpoint"; chest: "chest"; danger: "danger"; door: "door"; enemy: "enemy"; exit: "exit"; home: "home"; item: "item"; key: "key"; person: "person"; pin: "pin"; quest: "quest"; save: "save"; shop: "shop"; sign: "sign"; "stairs-down": "stairs-down"; "stairs-up": "stairs-up"; star: "star"; }>
```

### `glyphNames`

```typescript
glyphNames: readonly ['pin', 'door', 'checkpoint', 'sign', 'shop', 'quest', 'person', 'enemy', 'item', 'chest', 'key', 'stairs-up', 'stairs-down', 'save', 'danger', 'star', 'home', 'exit']
```

### `mapGeometryKind`

```typescript
mapGeometryKind: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "mapGeometry"; unit: "metre" | "pixel"; bounds2D: { x: number; y: number; width: number; height: number; }; floors: { id: string; from: number; to: number; areas: { id: string; kind: "floor" | "solid"; room?: string | undefined; loops2D: { x: number; y: number; }[][]; }[]; walls2D: { a2D: { x: number; y: number; }; b2D: { x: number; y: number; }; }[]; doors2D: { a2D: { x: number; y: number; }; b2D: { x: number; y: number; }; kind: "door" | "open" | "partition" | "step" | "window"; }[]; lines2D: { a2D: { x: number; y: number; }; b2D: { x: number; y: number; }; }[]; }[]; }>
```

### `mapGeometrySchema`

```typescript
mapGeometrySchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"mapGeometry">; unit: z.ZodEnum<{ metre: "metre"; pixel: "pixel"; }>; bounds2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; width: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>; floors: z.ZodArray<z.ZodObject<{ id: z.ZodString; from: z.ZodNumber; to: z.ZodNumber; areas: z.ZodArray<z.ZodObject<{ id: z.ZodString; kind: z.ZodEnum<{ floor: "floor"; solid: "solid"; }>; room: z.ZodOptional<z.ZodString>; loops2D: z.ZodArray<z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>>; }, z.core.$strict>>; walls2D: z.ZodArray<z.ZodObject<{ a2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; b2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>>; doors2D: z.ZodArray<z.ZodObject<{ a2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; b2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; kind: z.ZodEnum<{ door: "door"; open: "open"; partition: "partition"; step: "step"; window: "window"; }>; }, z.core.$strict>>; lines2D: z.ZodArray<z.ZodObject<{ a2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; b2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>>; }, z.core.$strict>>; }, z.core.$strict>
```

### `mapKind`

```typescript
mapKind: import("@automataframework/core").ContentKind<{ format: 3; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "map"; level?: string | undefined; source?: { type: "tilemap2D"; tilemap: string; layers?: string[] | undefined; } | { type: "scene2D"; scene: string; } | { type: "paths"; paths: string; } | { type: "sectors3D"; sectors: string; } | { type: "geometry"; geometry: string; } | undefined; routes?: string | undefined; picture?: string | undefined; bounds2D?: { x: number; y: number; width: number; height: number; } | undefined; floors?: { id: string; from: number; to: number; label?: string | undefined; picture?: string | undefined; }[] | undefined; fog?: { mode: "off" | "radius" | "room"; radius?: number | undefined; } | undefined; markers?: { places?: boolean | undefined; rooms?: boolean | undefined; } | undefined; legend: { id: string; label: string; icon?: string | undefined; glyph?: "checkpoint" | "chest" | "danger" | "door" | "enemy" | "exit" | "home" | "item" | "key" | "person" | "pin" | "quest" | "save" | "shop" | "sign" | "stairs-down" | "stairs-up" | "star" | undefined; }[]; places: { id: string; name: string; position2D: { x: number; y: number; }; legend: string; reach?: number | undefined; found?: boolean | undefined; travel?: { to: string; arrive: string; when?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; } | undefined; }[]; }>
```

### `mapPins`

```typescript
export declare function mapPins(file: MapFile, memory: RuleMemory): MapPin[];
```

### `mapSchema`

```typescript
mapSchema: z.ZodPreprocess<z.ZodObject<{ format: z.ZodType<3, number, z.core.$ZodTypeInternals<3, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"map">; level: z.ZodOptional<z.ZodString>; source: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{ type: z.ZodLiteral<"tilemap2D">; tilemap: z.ZodString; layers: z.ZodOptional<z.ZodArray<z.ZodString>>; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"scene2D">; scene: z.ZodString; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"paths">; paths: z.ZodString; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"sectors3D">; sectors: z.ZodString; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"geometry">; geometry: z.ZodString; }, z.core.$strict>], "type">>; routes: z.ZodOptional<z.ZodString>; picture: z.ZodOptional<z.ZodString>; bounds2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; width: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>>; floors: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; from: z.ZodNumber; to: z.ZodNumber; label: z.ZodOptional<z.ZodString>; picture: z.ZodOptional<z.ZodString>; }, z.core.$strict>>>; fog: z.ZodOptional<z.ZodObject<{ mode: z.ZodEnum<{ off: "off"; radius: "radius"; room: "room"; }>; radius: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; markers: z.ZodOptional<z.ZodObject<{ places: z.ZodOptional<z.ZodBoolean>; rooms: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; legend: z.ZodArray<z.ZodObject<{ id: z.ZodString; label: z.ZodString; icon: z.ZodOptional<z.ZodString>; glyph: z.ZodOptional<z.ZodEnum<{ checkpoint: "checkpoint"; chest: "chest"; danger: "danger"; door: "door"; enemy: "enemy"; exit: "exit"; home: "home"; item: "item"; key: "key"; person: "person"; pin: "pin"; quest: "quest"; save: "save"; shop: "shop"; sign: "sign"; "stairs-down": "stairs-down"; "stairs-up": "stairs-up"; star: "star"; }>>; }, z.core.$strict>>; places: z.ZodArray<z.ZodObject<{ id: z.ZodString; name: z.ZodString; position2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; legend: z.ZodString; reach: z.ZodOptional<z.ZodNumber>; found: z.ZodOptional<z.ZodBoolean>; travel: z.ZodOptional<z.ZodObject<{ to: z.ZodString; arrive: z.ZodString; when: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; }, z.core.$strict>>; }, z.core.$strict>>; }, z.core.$strict>, unknown> & { shape: { format: z.ZodType<3, number, z.core.$ZodTypeInternals<3, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"map">; level: z.ZodOptional<z.ZodString>; source: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{ type: z.ZodLiteral<"tilemap2D">; tilemap: z.ZodString; layers: z.ZodOptional<z.ZodArray<z.ZodString>>; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"scene2D">; scene: z.ZodString; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"paths">; paths: z.ZodString; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"sectors3D">; sectors: z.ZodString; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"geometry">; geometry: z.ZodString; }, z.core.$strict>], "type">>; routes: z.ZodOptional<z.ZodString>; picture: z.ZodOptional<z.ZodString>; bounds2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; width: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>>; floors: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; from: z.ZodNumber; to: z.ZodNumber; label: z.ZodOptional<z.ZodString>; picture: z.ZodOptional<z.ZodString>; }, z.core.$strict>>>; fog: z.ZodOptional<z.ZodObject<{ mode: z.ZodEnum<{ off: "off"; radius: "radius"; room: "room"; }>; radius: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; markers: z.ZodOptional<z.ZodObject<{ places: z.ZodOptional<z.ZodBoolean>; rooms: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; legend: z.ZodArray<z.ZodObject<{ id: z.ZodString; label: z.ZodString; icon: z.ZodOptional<z.ZodString>; glyph: z.ZodOptional<z.ZodEnum<{ checkpoint: "checkpoint"; chest: "chest"; danger: "danger"; door: "door"; enemy: "enemy"; exit: "exit"; home: "home"; item: "item"; key: "key"; person: "person"; pin: "pin"; quest: "quest"; save: "save"; shop: "shop"; sign: "sign"; "stairs-down": "stairs-down"; "stairs-up": "stairs-up"; star: "star"; }>>; }, z.core.$strict>>; places: z.ZodArray<z.ZodObject<{ id: z.ZodString; name: z.ZodString; position2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; legend: z.ZodString; reach: z.ZodOptional<z.ZodNumber>; found: z.ZodOptional<z.ZodBoolean>; travel: z.ZodOptional<z.ZodObject<{ to: z.ZodString; arrive: z.ZodString; when: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; }, z.core.$strict>>; }, z.core.$strict>>; }; }
```

### `mapWaypoint`

```typescript
export declare function mapWaypoint(file: MapFile, memory: RuleMemory): Vector2D | null;
```

### `maps`

```typescript
maps: Extension
```

### `mapsProblems`

```typescript
export declare function mapsProblems(file: MapFile, references?: MapReferences): { path: (string | number)[]; message: string; fix: string; }[];
```

### `pinMap`

```typescript
export declare function pinMap(file: MapFile, memory: RuleMemory, position2D: Vector2D): number | null;
```

### `placeFound`

```typescript
export declare function placeFound(file: MapFile, memory: RuleMemory, place: string): boolean;
```

### `registerMapActions`

```typescript
export declare function registerMapActions<Subject>(manager: RuleManager<Subject>, files: readonly MapFile[], read: (event: RuleEvent<Subject>) => { levels: Levels; life: Life; }, references?: MapReferences): void;
```

### `resolveMap`

```typescript
export declare function resolveMap(content: Pick<Content, 'files'>, item: { map?: string; }, level?: string): { map: { id?: string; level?: string; picture?: string; } & { source?: Record<string, unknown> & { type: string; layers?: string[]; }; legend: unknown[]; places: unknown[]; }; picture: string | undefined; source: { kind: string; id: string; } | undefined; geometry: MapGeometry | undefined; diagnostic: string | undefined; };
```

### `revealFog`

```typescript
export declare function revealFog(file: FogMap, memory: RuleMemory, geometry: MapGeometry, from: Vector2D & { height?: number; }): void;
```

### `revealedRooms`

```typescript
export declare function revealedRooms(id: string, memory: RuleMemory, floor: MapFloor): MapArea['loops2D'][];
```

### `revealedRows`

```typescript
export declare function revealedRows(id: string, memory: RuleMemory, floor: string, grid: FogGrid): MapBounds[];
```

### `setWaypoint`

```typescript
export declare function setWaypoint(file: MapFile, memory: RuleMemory, position2D: Vector2D): boolean;
```

### `simplifyMapGeometry`

```typescript
export declare function simplify(geometry: MapGeometry): MapGeometry;
```

### `sliceFloors`

```typescript
export declare function sliceFloors<Item extends Span>(items: readonly Item[]): FloorBand<Item>[];
```

### `unpinMap`

```typescript
export declare function unpinMap(file: MapFile, memory: RuleMemory, slot: number): boolean;
```

### `updateMap`

```typescript
export declare function updateMap(simulation: Simulation, file: MapFile, memory: RuleMemory, from: Vector2D & { height?: number; }, geometry?: MapGeometry): void;
```

## `@automataframework/extensions/talk`

### `DialogueFile`

```typescript
export type DialogueFile = z.input<typeof dialogueSchema>;
```

### `OpenTalk`

```typescript
export type OpenTalk = { file: string; card: string; line: number; speaker: string; words: string; owner?: string; visited?: string[]; choices?: TalkChoice[]; };
```

### `TalkChoice`

```typescript
export type TalkChoice = { words: string; open: boolean; };
```

### `TalkLogLine`

```typescript
export type TalkLogLine = [speaker: string, words: string, chosen?: true];
```

### `Talker`

```typescript
export type Talker<Subject = undefined> = ReturnType<typeof createTalker<Subject>>;
```

### `Talks`

```typescript
export type Talks = { open: Record<string, OpenTalk>; log: TalkLogLine[]; };
```

### `Who`

```typescript
export type Who<Subject> = { player?: number; subject?: Subject; };
```

### `createTalker`

```typescript
export declare function createTalker<Subject = undefined>(manager: RuleManager<Subject>, files: readonly DialogueFile[], skippable?: ReadonlySet<string>): { start: (simulation: Simulation, state: Ticking, talks: Talks, memory: RuleMemory, about: string, who?: Who<Subject>) => boolean; open: (simulation: Simulation, state: Ticking, talks: Talks, memory: RuleMemory, file: string, card: string, who?: Who<Subject>) => boolean; finish: (simulation: Simulation, talks: Talks, memory: RuleMemory, file: string, card: string, owner: string, opened: boolean, who: Who<Subject>) => void; say: typeof say; registerActions: (read: (event: RuleEvent<Subject>) => Talks) => void; next(simulation: Simulation, state: Ticking, talks: Talks, memory: RuleMemory, who?: Who<Subject>): boolean; choose(simulation: Simulation, state: Ticking, talks: Talks, memory: RuleMemory, index: number, who?: Who<Subject>): boolean; update(simulation: Simulation, state: Ticking, talks: Talks, memory: RuleMemory, who?: Who<Subject>): void; close(talks: Talks, player?: number): void; };
```

### `createTalks`

```typescript
createTalks: () => Talks
```

### `dialogueKind`

```typescript
dialogueKind: import("@automataframework/core").ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "dialogue"; cards: { id: string; about?: string | undefined; opens?: "auto" | undefined; when?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; priority?: number | undefined; lines: { id: string; speaker?: string | undefined; words: string; then?: ({ id: string; type: "notice"; words: string; icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; order?: number | undefined; } | { id: string; type: "rumble"; strength: number; milliseconds?: number | undefined; order?: number | undefined; } | { id: string; type: "setQuality"; name: string; value: number | boolean; order?: number | undefined; } | { id: string; type: "addQuality"; name: string; by: number; order?: number | undefined; } | { id: string; type: "setFlag"; name: string; value: boolean; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "addItem"; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "removeItem"; order?: number | undefined; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; order?: number | undefined; })[] | undefined; choices?: { id: string; words: string; when?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; then?: ({ id: string; type: "notice"; words: string; icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; order?: number | undefined; } | { id: string; type: "rumble"; strength: number; milliseconds?: number | undefined; order?: number | undefined; } | { id: string; type: "setQuality"; name: string; value: number | boolean; order?: number | undefined; } | { id: string; type: "addQuality"; name: string; by: number; order?: number | undefined; } | { id: string; type: "setFlag"; name: string; value: boolean; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "addItem"; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "removeItem"; order?: number | undefined; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; order?: number | undefined; })[] | undefined; goto?: string | undefined; }[] | undefined; }[]; goto?: string | undefined; }[]; }>
```

### `dialogueSchema`

```typescript
dialogueSchema: z.ZodObject<{ format: z.ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"dialogue">; cards: z.ZodArray<z.ZodObject<{ id: z.ZodString; about: z.ZodOptional<z.ZodString>; opens: z.ZodOptional<z.ZodLiteral<"auto">>; when: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; priority: z.ZodOptional<z.ZodNumber>; lines: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; speaker: z.ZodOptional<z.ZodString>; words: z.ZodString; then: z.ZodOptional<z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>>; choices: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; words: z.ZodString; when: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; then: z.ZodOptional<z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>>; goto: z.ZodOptional<z.ZodString>; }, z.core.$strict>>>; }, z.core.$strict>>; goto: z.ZodOptional<z.ZodString>; }, z.core.$strict>>; }, z.core.$strict>
```

### `spokenTicks`

```typescript
spokenTicks = 180
```

### `talk`

```typescript
talk: Extension
```

### `talkHolds`

```typescript
talkHolds: (talks: Talks, player: number) => boolean
```

### `talkLogMost`

```typescript
talkLogMost = 300
```

### `talkProblems`

```typescript
export declare function talkProblems(files: readonly DialogueFile[], skippable?: ReadonlySet<string>): string[];
```

## `@automataframework/extensions/director`

### `DirectorFile`

```typescript
export type DirectorFile = z.infer<typeof directorSchema>;
```

### `DirectorFiles`

```typescript
export type DirectorFiles = { director: DirectorFile; music?: MusicFile | readonly MusicFile[]; worldState?: WorldStateFile; rules?: readonly RulesFile[]; missions?: readonly MissionFile[]; sequences?: readonly SequenceFile[]; dialogues?: readonly DialogueFile[]; goals?: GoalsFile; schedules?: readonly ScheduleFile[]; brains?: readonly BrainFile[]; };
```

### `DirectorModule`

```typescript
export type DirectorModule = Module & GameDirector & { state: SharedKey<DirectorState, 'gameDirector'>; rules: RuleManager<SequenceData>; sequences: ReturnType<typeof createSequenceRunner>; brains: ReturnType<typeof createBrainRunner<SequenceData>>; };
```

### `GameDirector`

```typescript
export type GameDirector = { phase(simulation: View): string; tension(simulation: View): number; goals(simulation: View): readonly { id: string; status: GoalStatus; }[]; };
```

### `MissionFile`

```typescript
export type MissionFile = z.input<typeof missionSchema>;
```

### `MusicFile`

```typescript
export type MusicFile = Omit<z.input<typeof musicSchema>, 'transitions'> & { transitions?: readonly MusicTransition[] | undefined; };
```

### `director`

```typescript
director: Extension
```

### `directorKind`

```typescript
directorKind: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "director"; phases: { id: string; parent?: string | undefined; when?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; enter?: ({ id: string; type: "notice"; words: string; icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; order?: number | undefined; } | { id: string; type: "rumble"; strength: number; milliseconds?: number | undefined; order?: number | undefined; } | { id: string; type: "setQuality"; name: string; value: number | boolean; order?: number | undefined; } | { id: string; type: "addQuality"; name: string; by: number; order?: number | undefined; } | { id: string; type: "setFlag"; name: string; value: boolean; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "addItem"; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "removeItem"; order?: number | undefined; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; order?: number | undefined; })[] | undefined; leave?: ({ id: string; type: "notice"; words: string; icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; order?: number | undefined; } | { id: string; type: "rumble"; strength: number; milliseconds?: number | undefined; order?: number | undefined; } | { id: string; type: "setQuality"; name: string; value: number | boolean; order?: number | undefined; } | { id: string; type: "addQuality"; name: string; by: number; order?: number | undefined; } | { id: string; type: "setFlag"; name: string; value: boolean; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "addItem"; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "removeItem"; order?: number | undefined; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; order?: number | undefined; })[] | undefined; music?: string | undefined; }[]; dayTicks?: number | undefined; pacing?: { quality: string; raise: { id: string; event: string; amount: number; }[]; fallPerSecond: number; bands: { id: string; label: string; from: number; stayTicks?: number | undefined; then?: ({ id: string; type: "notice"; words: string; icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; order?: number | undefined; } | { id: string; type: "rumble"; strength: number; milliseconds?: number | undefined; order?: number | undefined; } | { id: string; type: "setQuality"; name: string; value: number | boolean; order?: number | undefined; } | { id: string; type: "addQuality"; name: string; by: number; order?: number | undefined; } | { id: string; type: "setFlag"; name: string; value: boolean; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "addItem"; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "removeItem"; order?: number | undefined; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; order?: number | undefined; })[] | undefined; }[]; restTicks?: number | undefined; } | undefined; }>
```

### `directorModule`

```typescript
export declare function directorModule(files: DirectorFiles): DirectorModule;
```

### `directorSchema`

```typescript
directorSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"director">; phases: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; parent: z.ZodOptional<z.ZodString>; when: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; enter: z.ZodOptional<z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>>; leave: z.ZodOptional<z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>>; music: z.ZodOptional<z.ZodString>; }, z.core.$strict>>; dayTicks: z.ZodOptional<z.ZodInt>; pacing: z.ZodOptional<z.ZodObject<{ quality: z.ZodString; raise: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; event: z.ZodString; amount: z.ZodNumber; }, z.core.$strict>>; fallPerSecond: z.ZodNumber; bands: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; from: z.ZodNumber; stayTicks: z.ZodOptional<z.ZodInt>; then: z.ZodOptional<z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>>; }, z.core.$strict>>; restTicks: z.ZodOptional<z.ZodInt>; }, z.core.$strict>>; }, z.core.$strict>
```

### `missionKind`

```typescript
missionKind: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "mission"; label: string; startWhen?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; beats: { id: string; label: string; goal?: string | undefined; sequence?: string | undefined; doneWhen?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; then?: ({ id: string; type: "notice"; words: string; icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; order?: number | undefined; } | { id: string; type: "rumble"; strength: number; milliseconds?: number | undefined; order?: number | undefined; } | { id: string; type: "setQuality"; name: string; value: number | boolean; order?: number | undefined; } | { id: string; type: "addQuality"; name: string; by: number; order?: number | undefined; } | { id: string; type: "setFlag"; name: string; value: boolean; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "addItem"; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "removeItem"; order?: number | undefined; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; order?: number | undefined; })[] | undefined; checkpoint?: boolean | undefined; }[]; failWhen?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; onFail: "checkpoint" | "end" | "restart"; }>
```

### `missionSchema`

```typescript
missionSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"mission">; label: z.ZodString; startWhen: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; beats: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; goal: z.ZodOptional<z.ZodString>; sequence: z.ZodOptional<z.ZodString>; doneWhen: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; then: z.ZodOptional<z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>>; checkpoint: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; failWhen: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; onFail: z.ZodDefault<z.ZodEnum<{ checkpoint: "checkpoint"; end: "end"; restart: "restart"; }>>; }, z.core.$strict>
```

### `musicKind`

```typescript
musicKind: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "music"; fadeSeconds: number; tempo?: { beatsPerMinute: number; beatsPerBar: number; } | undefined; states: { id: string; fadeSeconds?: number | undefined; layers: { id: string; sound: string; quality?: string | undefined; from?: number | undefined; to?: number | undefined; }[]; }[]; transitions?: { id: string; from: string; to: string; at: "bar" | "beat" | "end" | "now"; fadeBeats?: number | undefined; stinger?: string | undefined; }[] | undefined; }>
```

### `musicParams`

```typescript
musicParams: z.ZodObject<{ state: z.ZodString; fadeSeconds: z.ZodOptional<z.ZodNumber>; resume: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>
```

### `musicSchema`

```typescript
musicSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"music">; fadeSeconds: z.ZodDefault<z.ZodNumber>; tempo: z.ZodOptional<z.ZodObject<{ beatsPerMinute: z.ZodNumber; beatsPerBar: z.ZodInt; }, z.core.$strict>>; states: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; fadeSeconds: z.ZodOptional<z.ZodNumber>; layers: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; sound: z.ZodString; quality: z.ZodOptional<z.ZodString>; from: z.ZodOptional<z.ZodNumber>; to: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; }, z.core.$strict>>; transitions: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; from: z.ZodString; to: z.ZodString; at: z.ZodEnum<{ bar: "bar"; beat: "beat"; end: "end"; now: "now"; }>; fadeBeats: z.ZodOptional<z.ZodNumber>; stinger: z.ZodOptional<z.ZodString>; }, z.core.$strict>>>; }, z.core.$strict>
```

### `phaseParams`

```typescript
phaseParams: z.ZodObject<{ phase: z.ZodString; }, z.core.$strict>
```

## `@automataframework/extensions/sequences`

### `ConditionTrace`

```typescript
export type ConditionTrace = { readonly id: string; readonly passed: boolean; readonly found?: Json; readonly needed?: Json; readonly of?: readonly ConditionTrace[]; };
```

### `Sequence`

```typescript
export type Sequence = z.output<typeof sequenceSchema>;
```

### `SequenceData`

```typescript
export type SequenceData = { sequences: Sequences; memory: RuleMemory; talks: Talks; };
```

### `SequenceFile`

```typescript
export type SequenceFile = Omit<z.input<typeof sequenceSchema>, 'steps'> & { steps: (SequenceStep | OldLeaf | { type: 'together'; id?: string; steps: OldLeaf[]; })[]; };
```

### `SequencePlace`

```typescript
export type SequencePlace = { path: readonly string[]; own: StepData; waiting?: true; };
```

### `SequenceRun`

```typescript
export type SequenceRun = { file: string; player?: number; places: SequencePlace[]; ends?: Record<string, number>; checkpoint?: readonly string[]; camera2D?: string; camera3D?: string; holdControls?: boolean; canSkip?: boolean; };
```

### `SequenceRunner`

```typescript
export type SequenceRunner = Module & { start(simulation: Simulation, id: string, who?: { player?: number; }): boolean; stop(simulation: Simulation, id: string): void; skip(simulation: Simulation, id: string): boolean; running(simulation: SimulationView | Simulation): readonly SequenceState[]; };
```

### `SequenceState`

```typescript
export type SequenceState = { readonly id: string; readonly player?: number; readonly lanes: readonly { path: readonly string[]; holdControls: boolean; waitsFor?: Wait; }[]; readonly early: readonly Early[]; };
```

### `SequenceStep`

```typescript
export type SequenceStep = Leaf | ({ id: string; } & Group);
```

### `Sequences`

```typescript
export type Sequences = { runs: SequenceRun[]; };
```

### `StepData`

```typescript
export type StepData = Record<string, number | boolean | string>;
```

### `StepEvent`

```typescript
export type StepEvent<Subject = undefined> = Who<Subject> & { tick: number; memory: RuleMemory; };
```

### `StepRun`

```typescript
export type StepRun<Subject> = (event: StepEvent<Subject>, params: Params, own: StepData) => 'running' | 'done';
```

### `TriggerFilter`

```typescript
export type TriggerFilter = z.infer<typeof triggerFilter>;
```

### `Walker`

```typescript
export type Walker = { map: PathMap; blockers: Blockers; walk: Walk; position2D: Vector2D; speed: number; };
```

### `cameraStepParams`

```typescript
cameraStepParams: Readonly<{ 'camera.cut': z.ZodObject<{ position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; target3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; object: z.ZodOptional<z.ZodString>; fieldOfView: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>; 'camera.move': z.ZodObject<{ seconds: z.ZodNumber; ease: z.ZodOptional<z.ZodEnum<{ smooth: "smooth"; straight: "straight"; }>>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; target3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; object: z.ZodOptional<z.ZodString>; fieldOfView: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>; 'camera.orbit': z.ZodObject<{ seconds: z.ZodNumber; ease: z.ZodOptional<z.ZodEnum<{ smooth: "smooth"; straight: "straight"; }>>; around3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; degrees: z.ZodNumber; }, z.core.$strict>; 'camera.rail': z.ZodObject<{ seconds: z.ZodNumber; ease: z.ZodOptional<z.ZodEnum<{ smooth: "smooth"; straight: "straight"; }>>; rail: z.ZodString; from: z.ZodOptional<z.ZodNumber>; to: z.ZodOptional<z.ZodNumber>; target3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>; 'camera.blend': z.ZodObject<{ camera: z.ZodString; seconds: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>; 'camera.reset': z.ZodObject<{ seconds: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>; }>
```

### `createSequenceRunner`

```typescript
export declare function createSequenceRunner(manager: RuleManager<SequenceData>, files: readonly SequenceFile[], dialogues?: readonly DialogueFile[]): { name: string; state: import("@automataframework/core").SharedKey<SequenceData, "sceneDirector">; talker: { start: (simulation: Simulation, state: import("@automataframework/core").Ticking, talks: Talks, memory: RuleMemory, about: string, who?: import("../talk/talk.ts").Who<SequenceData> | undefined) => boolean; open: (simulation: Simulation, state: import("@automataframework/core").Ticking, talks: Talks, memory: RuleMemory, file: string, card: string, who?: import("../talk/talk.ts").Who<SequenceData> | undefined) => boolean; finish: (simulation: Simulation, talks: Talks, memory: RuleMemory, file: string, card: string, owner: string, opened: boolean, who: import("../talk/talk.ts").Who<SequenceData>) => void; say: (simulation: Simulation, state: import("@automataframework/core").Ticking, talks: Talks, { speaker, words, ticks }: { speaker?: string; words: string; ticks?: number; }) => void; registerActions: (read: (event: import("@automataframework/core").RuleEvent<SequenceData>) => Talks) => void; next(simulation: Simulation, state: import("@automataframework/core").Ticking, talks: Talks, memory: RuleMemory, who?: import("../talk/talk.ts").Who<SequenceData> | undefined): boolean; choose(simulation: Simulation, state: import("@automataframework/core").Ticking, talks: Talks, memory: RuleMemory, index: number, who?: import("../talk/talk.ts").Who<SequenceData> | undefined): boolean; update(simulation: Simulation, state: import("@automataframework/core").Ticking, talks: Talks, memory: RuleMemory, who?: import("../talk/talk.ts").Who<SequenceData> | undefined): void; close(talks: Talks, player?: number): void; }; build(engine: import("@automataframework/core").Engine): void; start(simulation: Simulation, id: string, who?: { player?: number; } | undefined): boolean; stop(simulation: Simulation, id: string): void; skip(simulation: Simulation, id: string): boolean; running(simulation: Simulation | SimulationView): SequenceState[]; };
```

### `createSequencer`

```typescript
export declare function createSequencer<Subject = undefined>(manager: RuleManager<Subject>, files: readonly SequenceFile[], parts?: { talker?: Talker<Subject>; talks?(event: StepEvent<Subject>): Talks; walker?(who: string, event: StepEvent<Subject>): Walker | undefined; }): { registerStep: (name: string, run: StepRun<Subject>, params?: z.ZodType | Record<string, z.ZodType>, options?: { finish?: Finish<Subject>; }) => void; start: (state: Ticking | Simulation, sequences: Sequences, id: string, who?: Who<Subject>) => boolean; update: (simulation: Simulation, state: Ticking | Simulation, sequences: Sequences, read: Reader<Subject>) => void; skip: (simulation: Simulation, state: Ticking | Simulation, sequences: Sequences, read: Reader<Subject>, player?: number, id?: string) => boolean; stop: typeof stop; running: (simulation: Simulation | SimulationView, sequences: Sequences, read: Reader<Subject>) => import("../sequence-flow/state.ts").SequenceState[]; registerActions: (read: (event: RuleEvent<Subject>) => Sequences) => void; };
```

### `createSequences`

```typescript
createSequences: () => Sequences
```

### `frameworkStepParams`

```typescript
frameworkStepParams: Readonly<Record<string, z.ZodType>>
```

### `reservedStepPrefixes`

```typescript
reservedStepPrefixes: readonly ['camera.']
```

### `sequenceHolds`

```typescript
export declare function sequenceHolds(sequences: Sequences, player: number): boolean;
```

### `sequenceKind`

```typescript
sequenceKind: import("@automataframework/core").ContentKind<{ format: 3; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "sequence"; holdControls: boolean; skippable?: true | undefined; paths?: string | undefined; steps: SequenceStep[]; triggers?: { id: string; event: string; filter?: { who?: string | undefined; target?: string | undefined; effector?: string | undefined; } | undefined; when?: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; })[] | undefined; then: ({ id: string; type: "notice"; words: string; icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; order?: number | undefined; } | { id: string; type: "rumble"; strength: number; milliseconds?: number | undefined; order?: number | undefined; } | { id: string; type: "setQuality"; name: string; value: number | boolean; order?: number | undefined; } | { id: string; type: "addQuality"; name: string; by: number; order?: number | undefined; } | { id: string; type: "setFlag"; name: string; value: boolean; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "addItem"; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "removeItem"; order?: number | undefined; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; order?: number | undefined; })[]; }[] | undefined; }>
```

### `sequenceProblems`

```typescript
export declare function sequenceProblems(files: readonly SequenceFile[], about: About): string[];
```

### `sequenceSchema`

```typescript
sequenceSchema: z.ZodObject<{ format: z.ZodType<3, number, z.core.$ZodTypeInternals<3, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"sequence">; holdControls: z.ZodDefault<z.ZodBoolean>; skippable: z.ZodOptional<z.ZodLiteral<true>>; paths: z.ZodOptional<z.ZodString>; steps: z.ZodArray<z.ZodType<SequenceStep, unknown, z.core.$ZodTypeInternals<SequenceStep, unknown>>>; triggers: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; event: z.ZodString; filter: z.ZodOptional<z.ZodObject<{ who: z.ZodOptional<z.ZodString>; target: z.ZodOptional<z.ZodString>; effector: z.ZodOptional<z.ZodString>; }, z.core.$strict>>; when: z.ZodOptional<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("@automataframework/core").Condition[]; }, import("@automataframework/core").WrittenCondition>>>>; then: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>; }, z.core.$strict>>>; }, z.core.$strict>
```

### `sequences`

```typescript
sequences: Extension
```

## `@automataframework/extensions/journal`

### `FoundFile`

```typescript
export type FoundFile = z.infer<typeof foundSchema>;
```

### `FoundThing`

```typescript
export type FoundThing = FoundFile['things'][number];
```

### `findThing`

```typescript
export declare function findThing(simulation: Simulation, file: FoundFile, memory: RuleMemory, thingId: string, player?: number): boolean;
```

### `foundCount`

```typescript
export declare function foundCount(file: FoundFile, memory: RuleMemory): { found: number; total: number; };
```

### `foundSchema`

```typescript
foundSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"found">; groups: z.ZodArray<z.ZodObject<{ id: z.ZodString; label: z.ZodString; }, z.core.$strict>>; counts: z.ZodOptional<z.ZodBoolean>; things: z.ZodArray<z.ZodObject<{ id: z.ZodString; group: z.ZodString; name: z.ZodString; says: z.ZodOptional<z.ZodString>; icon: z.ZodString; }, z.core.$strict>>; }, z.core.$strict>
```

### `foundThings`

```typescript
export declare function foundThings(file: FoundFile, memory: RuleMemory): FoundThing[];
```

### `journal`

```typescript
journal: Extension
```

### `journalTabSchema`

```typescript
journalTabSchema: z.ZodObject<{ type: z.ZodLiteral<"journal">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; goals: z.ZodOptional<z.ZodString>; found: z.ZodOptional<z.ZodString>; talk: z.ZodOptional<z.ZodLiteral<true>>; tips: z.ZodOptional<z.ZodString>; }, z.core.$strict>
```

### `registerJournalActions`

```typescript
export declare function registerJournalActions<Subject>(manager: RuleManager<Subject>, files: readonly FoundFile[]): void;
```

### `selectProblems`

```typescript
export declare function selectProblems(files: readonly ListedFile[]): PlacedProblem[];
```

## `@automataframework/extensions/tips`

### `Tip`

```typescript
export type Tip = TipsFile['tips'][number];
```

### `TipChecks`

```typescript
export type TipChecks = { actions: readonly string[]; messages?: ReadonlyMap<string, string>; };
```

### `TipsFile`

```typescript
export type TipsFile = z.infer<typeof tipsSchema>;
```

### `registerTipActions`

```typescript
export declare function registerTipActions<Subject>(manager: RuleManager<Subject>, files: readonly TipsFile[], about?: Partial<TipChecks>): void;
```

### `seenTips`

```typescript
export declare function seenTips(file: TipsFile, memory: RuleMemory): Tip[];
```

### `showTip`

```typescript
export declare function showTip(simulation: Simulation, file: TipsFile, memory: RuleMemory, tipId: string, about: { tick: number; player?: number; }): boolean;
```

### `tipProblems`

```typescript
export declare function tipProblems(files: readonly TipsFile[], about: Partial<TipChecks>): string[];
```

### `tips`

```typescript
tips: Extension
```

### `tipsSchema`

```typescript
tipsSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"tips">; tips: z.ZodArray<z.ZodObject<{ id: z.ZodString; words: z.ZodString; action: z.ZodOptional<z.ZodString>; }, z.core.$strict>>; }, z.core.$strict>
```

## `@automataframework/extensions/difficulty`

### `DifficultyFile`

```typescript
export type DifficultyFile = z.infer<typeof difficultySchema>;
```

### `difficulty`

```typescript
difficulty: Extension
```

### `difficultyOf`

```typescript
export declare function difficultyOf(file: DifficultyFile, memory: RuleMemory): string;
```

### `difficultySchema`

```typescript
difficultySchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"difficulty">; default: z.ZodString; levels: z.ZodArray<z.ZodObject<{ id: z.ZodString; name: z.ZodString; says: z.ZodOptional<z.ZodString>; }, z.core.$strict>>; }, z.core.$strict>
```

### `registerDifficultyActions`

```typescript
export declare function registerDifficultyActions<Subject>(manager: RuleManager<Subject>, file: DifficultyFile): void;
```

### `setDifficulty`

```typescript
export declare function setDifficulty(file: DifficultyFile, memory: RuleMemory, level: string): boolean;
```

## `@automataframework/extensions/ui/difficulty`

### `difficultyUi`

```typescript
difficultyUi: ShellExtension
```

## `@automataframework/extensions/ui/goals`

### `goalsUi`

```typescript
goalsUi: ShellExtension
```

## `@automataframework/extensions/ui/items`

### `itemsUi`

```typescript
itemsUi: ShellExtension
```

## `@automataframework/extensions/ui/journal`

### `journalUi`

```typescript
journalUi: ShellExtension
```

## `@automataframework/extensions/ui/maps`

### `mapsUi`

```typescript
mapsUi: ShellExtension
```

## `@automataframework/extensions/ui/skills`

### `skillsUi`

```typescript
skillsUi: ShellExtension
```

## `@automataframework/extensions/ui/stats`

### `statsUi`

```typescript
statsUi: ShellExtension
```

## `@automataframework/extensions/ui/tips`

### `tipsUi`

```typescript
tipsUi: ShellExtension
```

## `@automataframework/extensions/ui/trade`

### `tradeUi`

```typescript
tradeUi: ShellExtension
```

## `@automataframework/extensions/catalog`

### `catalog`

```typescript
catalog: import("@automataframework/core").Extension[]
```

## `@automataframework/extensions/package.json`

Exports `./package.json`.
