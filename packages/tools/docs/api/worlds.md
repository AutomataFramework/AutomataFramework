# worlds

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/worlds`

### `Area`

```typescript
export type Area = z.infer<typeof area3D>;
```

### `BuiltWorld`

```typescript
export type BuiltWorld = ReturnType<typeof readBuiltWorld>;
```

### `CraftedPiece`

```typescript
export type CraftedPiece = zod.input<typeof crafted>;
```

### `Environment`

```typescript
export type Environment = z.input<typeof file>;
```

### `LinkType`

```typescript
export type LinkType = NavigationLink['type'];
```

### `MapPlane`

```typescript
export type MapPlane = { origin3D: Vector3D; scale: number; };
```

### `NavigationRoutes`

```typescript
export type NavigationRoutes = { readonly polygons: readonly (readonly Vector3D[])[]; readonly edges: readonly (readonly Edge[])[]; readonly unattached: readonly number[]; };
```

### `NextPlace`

```typescript
export type NextPlace = { status: 'idle' | 'blocked' | 'arrived'; } | { status: 'walking'; place: number; position3D: Vector3D; };
```

### `PathFlags`

```typescript
export type PathFlags = { readonly allow?: readonly LinkType[]; readonly refuse?: readonly LinkType[]; readonly closedLinks?: readonly number[]; };
```

### `PathMap3D`

```typescript
export type PathMap3D = PathMap & { sectors?: ReadonlySet<string>; positions3D: readonly Vector3D[]; };
```

### `PathStep`

```typescript
export type PathStep = { readonly kind: 'walk'; readonly to3D: Vector3D; } | { readonly kind: LinkType; readonly from3D: Vector3D; readonly to3D: Vector3D; readonly cost: number; };
```

### `Round`

```typescript
export type Round = { readonly position3D: Vector3D; readonly radius: number; };
```

### `SectorOcclusionIndex`

```typescript
export type SectorOcclusionIndex = { visible(from3D: Vector3D, to3D: Vector3D): boolean; wallsBetween(from3D: Vector3D, to3D: Vector3D): number; sectorsSeenFrom(sector: string): ReadonlySet<string>; setBox(id: string, open: boolean): void; };
```

### `Steered`

```typescript
export type Steered = { readonly id: string; readonly position3D: Vector3D; readonly velocity3D: Vector3D; readonly radius: number; readonly wish3D: Vector3D; readonly most: number; };
```

### `Walker3D`

```typescript
export type Walker3D = { position3D: Vector3D; facing3D: Vector3D; turn?: SecondOrderAngleState; navigation?: NavigationProgress; walk: Walk; flat2D: Vector2D; from2D: Vector2D | null; };
```

### `breakPiece3D`

```typescript
export declare function breakPiece3D(engine: Engine, piece: string): void; export declare function breakPiece3D(engine: Engine): void; export declare function breakPiece3D(simulation: Simulation, piece: string): void;
```

### `compileEnvironment`

```typescript
export declare function compileEnvironment(data: Environment): { paths: { format: number; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "paths"; grid?: { cellSize: number; diagonals: boolean; rows: string[]; } | undefined; graph?: { places: { id: string; position2D: { x: number; y: number; }; }[]; edges: { id?: string | undefined; from: string; to: string; cost: number; blocker?: string | undefined; oneWay?: true | undefined; }[]; } | undefined; places?: { id: string; cell: [number, number]; }[] | undefined; blockers?: { id: string; closed: boolean; cells?: [number, number][] | undefined; }[] | undefined; }; positions3D: { x: number; y: number; z: number; }[]; map: MapFile | null; scene: { format: number; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "scene3D"; sortingLayers?: string[] | undefined; paintedLight?: { id?: string | undefined; position3D: [number, number, number]; radius: number; colour: [number, number, number]; strength: number; mode: "add" | "multiply" | "replace"; sector?: string | undefined; }[] | undefined; prefabs?: Record<string, { objects: { model?: string | undefined; surface?: "mesh" | "splat" | undefined; id: string; parent?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x: number; y: number; z: number; } | undefined; region?: { shape: "box"; size3D: { x: number; y: number; z: number; }; } | { shape: "sphere"; radius: number; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; prefab?: string | undefined; overrides?: Record<string, { model?: string | undefined; surface?: "mesh" | "splat" | undefined; position3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; components?: Record<string, unknown> | undefined; }> | undefined; components?: Record<string, unknown> | undefined; }[]; }> | undefined; objects: { model?: string | undefined; surface?: "mesh" | "splat" | undefined; id: string; parent?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x: number; y: number; z: number; } | undefined; region?: { shape: "box"; size3D: { x: number; y: number; z: number; }; } | { shape: "sphere"; radius: number; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; prefab?: string | undefined; overrides?: Record<string, { model?: string | undefined; surface?: "mesh" | "splat" | undefined; position3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; components?: Record<string, unknown> | undefined; }> | undefined; components?: Record<string, unknown> | undefined; }[]; }; models: Record<string, Model>; };
```

### `craftPiece`

```typescript
export declare function craftPiece(piece: CraftedPiece, name?: string): { model: Model; shapes: ShapeDescription3D[]; };
```

### `createPathMap3D`

```typescript
export declare function createPathMap3D(paths: PathsFile, positions3D: readonly Vector3D[]): PathMap3D;
```

### `createSectorOcclusionIndex`

```typescript
export declare function createSectorOcclusionIndex(scene: Scene3D): SectorOcclusionIndex;
```

### `createWalker`

```typescript
export declare function createWalker(map: PathMap3D, place: string, facing3D?: Vector3D): Walker3D;
```

### `crossPortal`

```typescript
export declare function crossPortal(simulation: Simulation, portal: Environment['portals'][number]): string;
```

### `detachPart3D`

```typescript
export declare function detachPart3D(engine: Engine, figure: string, region: string): void; export declare function detachPart3D(engine: Engine): void; export declare function detachPart3D(simulation: Simulation, figure: string, region: string): void;
```

### `environment`

```typescript
export declare function environment(data: Environment): Environment;
```

### `environmentLoader`

```typescript
export declare function environmentLoader(assets: AssetServer, show: (environment: Awaited<ReturnType<typeof loadEnvironment>>) => void): PrepareLoad;
```

### `environmentSchema`

```typescript
environmentSchema: z.ZodType<Environment>
```

### `fairGrow`

```typescript
export declare function fairGrow(object: SceneObject, { hurtGrow, helpGrow }?: { helpGrow?: number | undefined; hurtGrow?: number | undefined; }): number;
```

### `findPath`

```typescript
export declare function findPath(routes: NavigationRoutes, from3D: Vector3D, to3D: Vector3D, flags?: PathFlags): { readonly status: 'complete' | 'partial' | 'failed'; readonly steps: readonly PathStep[]; };
```

### `fromMap2D`

```typescript
export declare function fromMap2D({ origin3D, scale }: MapPlane, position2D: Vector2D, query: Pick<WorldQuery3D, 'ground'>, reach: number): Vector3D | null;
```

### `hears`

```typescript
export declare function hears(query: Sight, ear3D: Vector3D, sound3D: Vector3D, loudness: number, ask?: WorldAsk3D): boolean;
```

### `landingFeelEntries`

```typescript
landingFeelEntries: readonly FeelEntry[]
```

### `loadEnvironment`

```typescript
export declare function loadEnvironment(assets: AssetServer, id: string): Promise<{ world: { id: string; revision: string; start: string; reach: string[]; paths: { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "paths"; grid?: { cellSize: number; diagonals: boolean; rows: string[]; } | undefined; graph?: { places: { id: string; position2D: { x: number; y: number; }; }[]; edges: { id: string; from: string; to: string; cost: number; blocker?: string | undefined; oneWay?: true | undefined; }[]; } | undefined; places?: { id: string; cell: [number, number]; }[] | undefined; blockers?: { id: string; closed: boolean; cells?: [number, number][] | undefined; }[] | undefined; }; positions3D: { x: number; y: number; z: number; }[]; clearances: { width: number; height: number; }[]; owners: Record<string, number>; sectors: { [x: string]: unknown; id: string; walkable: boolean; loop2D: [number, number][]; ceilingOwner?: number | undefined; holes2D?: [number, number][][] | undefined; triangles: { point2D: [number, number]; floor: number; ceiling: number; }[][]; region: string; }[]; walls: { [x: string]: unknown; id: string; owner: number; }[]; portals: { [x: string]: unknown; id: string; from: string; to: string; a2D: [number, number]; b2D: [number, number]; bottom: number; top: number; walkable: boolean; fade: boolean; door?: { closed: boolean; } | undefined; clearance: { width: number; height: number; }; position3D: { x: number; y: number; z: number; }; }[]; regions: { [x: string]: unknown; id: string; dependencies: string[]; sectors: string[]; }[]; routes: Record<string, string[]>; lightAreas: { [x: string]: unknown; id: string; sectors: string[]; lightArea3D: { lighting: string; }; }[]; stations: { [x: string]: unknown; id: string; }[]; prepareOcclusion: (read: (view: import("@automataframework/core").SimulationView) => { closed: Readonly<Record<string, boolean>>; broken: readonly string[]; }, show?: (index: import("../index.ts").SectorOcclusionIndex) => void, engine?: import("@automataframework/core").Engine) => import("@automataframework/core").PrepareSystem; bodies: { id: string; fadeable: boolean; body3D: { type: "kinematic" | "rigidbody" | "static"; movedBy?: "position" | "velocity" | undefined; lockRotation?: boolean | undefined; gravityScale?: number | undefined; shapes: ({ id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "box"; size3D: { x: number; y: number; z: number; }; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "sphere"; radius: number; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "capsule"; radius: number; height: number; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "cylinder"; radius: number; height: number; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "mesh"; model: string; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "hull"; points3D: { x: number; y: number; z: number; }[]; })[]; velocity3D?: { x: number; y: number; z: number; } | undefined; }; }[]; map: import("../index.ts").PathMap3D; blockers: import("@automataframework/extensions/paths").Blockers; scene: import("@automataframework/3d/scene").ResolvedScene; sceneFile: { format: number; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "scene3D"; sortingLayers?: string[] | undefined; paintedLight?: { id?: string | undefined; position3D: [number, number, number]; radius: number; colour: [number, number, number]; strength: number; mode: "add" | "multiply" | "replace"; sector?: string | undefined; }[] | undefined; prefabs?: Record<string, { objects: { model?: string | undefined; surface?: "mesh" | "splat" | undefined; id: string; parent?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x: number; y: number; z: number; } | undefined; region?: { shape: "box"; size3D: { x: number; y: number; z: number; }; } | { shape: "sphere"; radius: number; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; prefab?: string | undefined; overrides?: Record<string, { model?: string | undefined; surface?: "mesh" | "splat" | undefined; position3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; components?: Record<string, unknown> | undefined; }> | undefined; components?: Record<string, unknown> | undefined; }[]; }> | undefined; objects: { model?: string | undefined; surface?: "mesh" | "splat" | undefined; id: string; parent?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x: number; y: number; z: number; } | undefined; region?: { shape: "box"; size3D: { x: number; y: number; z: number; }; } | { shape: "sphere"; radius: number; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; prefab?: string | undefined; overrides?: Record<string, { model?: string | undefined; surface?: "mesh" | "splat" | undefined; position3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; components?: Record<string, unknown> | undefined; }> | undefined; components?: Record<string, unknown> | undefined; }[]; }; areas: ({ model?: string | undefined; surface?: "mesh" | "splat" | undefined; id: string; parent?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x: number; y: number; z: number; } | undefined; region?: { shape: "box"; size3D: { x: number; y: number; z: number; }; } | { shape: "sphere"; radius: number; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; prefab?: string | undefined; overrides?: Record<string, { model?: string | undefined; surface?: "mesh" | "splat" | undefined; position3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; components?: Record<string, unknown> | undefined; }> | undefined; components?: Record<string, unknown> | undefined; } & { fields: Record<string, "inherited" | "overridden">; world: import("@automataframework/3d/scene").Matrix4; visible: boolean; tags: string[]; position3D: NonNullable<import("@automataframework/3d/scene").SceneObject['position3D']>; rotation3D: NonNullable<import("@automataframework/3d/scene").SceneObject['rotation3D']>; scale3D: NonNullable<import("@automataframework/3d/scene").SceneObject['scale3D']>; })[]; }; built: import("@automataframework/3d/scene").BuiltScene; light: import("@automataframework/3d/scene").LightField; } & { release: () => void; }>;
```

### `mapPlace`

```typescript
export declare function mapPlace(file: MapFile, id: string, plane: MapPlane, query: Pick<WorldQuery3D, 'ground'>, reach: number): Vector3D | null;
```

### `nextPlace`

```typescript
export declare function nextPlace(map: PathMap3D, blockers: Blockers, walk: Walk, position3D: Vector3D, reach: number): NextPlace;
```

### `pinMap3D`

```typescript
export declare function pinMap3D(file: MapFile, memory: RuleMemory, plane: MapPlane, position3D: Vector3D): number | null;
```

### `readBuiltWorld`

```typescript
export declare function readBuiltWorld(source: unknown, colliders: unknown, objects?: SceneObject[]): { id: string; revision: string; start: string; reach: string[]; paths: { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "paths"; grid?: { cellSize: number; diagonals: boolean; rows: string[]; } | undefined; graph?: { places: { id: string; position2D: { x: number; y: number; }; }[]; edges: { id: string; from: string; to: string; cost: number; blocker?: string | undefined; oneWay?: true | undefined; }[]; } | undefined; places?: { id: string; cell: [number, number]; }[] | undefined; blockers?: { id: string; closed: boolean; cells?: [number, number][] | undefined; }[] | undefined; }; positions3D: { x: number; y: number; z: number; }[]; clearances: { width: number; height: number; }[]; owners: Record<string, number>; sectors: { [x: string]: unknown; id: string; walkable: boolean; loop2D: [number, number][]; ceilingOwner?: number | undefined; holes2D?: [number, number][][] | undefined; triangles: { point2D: [number, number]; floor: number; ceiling: number; }[][]; region: string; }[]; walls: { [x: string]: unknown; id: string; owner: number; }[]; portals: { [x: string]: unknown; id: string; from: string; to: string; a2D: [number, number]; b2D: [number, number]; bottom: number; top: number; walkable: boolean; fade: boolean; door?: { closed: boolean; } | undefined; clearance: { width: number; height: number; }; position3D: { x: number; y: number; z: number; }; }[]; regions: { [x: string]: unknown; id: string; dependencies: string[]; sectors: string[]; }[]; routes: Record<string, string[]>; lightAreas: { [x: string]: unknown; id: string; sectors: string[]; lightArea3D: { lighting: string; }; }[]; stations: { [x: string]: unknown; id: string; }[]; prepareOcclusion: (read: (view: import("@automataframework/core").SimulationView) => { closed: Readonly<Record<string, boolean>>; broken: readonly string[]; }, show?: (index: import("../occlusion/index.ts").SectorOcclusionIndex) => void, engine?: import("@automataframework/core").Engine) => import("@automataframework/core").PrepareSystem; bodies: { id: string; fadeable: boolean; body3D: { type: "kinematic" | "rigidbody" | "static"; movedBy?: "position" | "velocity" | undefined; lockRotation?: boolean | undefined; gravityScale?: number | undefined; shapes: ({ id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "box"; size3D: { x: number; y: number; z: number; }; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "sphere"; radius: number; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "capsule"; radius: number; height: number; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "cylinder"; radius: number; height: number; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "mesh"; model: string; } | { id?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; ground?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; density?: number | undefined; shape: "hull"; points3D: { x: number; y: number; z: number; }[]; })[]; velocity3D?: { x: number; y: number; z: number; } | undefined; }; }[]; map: import("../agents/paths.ts").PathMap3D; blockers: import("@automataframework/extensions/paths").Blockers; scene: import("@automataframework/3d/scene").ResolvedScene; sceneFile: { format: number; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "scene3D"; sortingLayers?: string[] | undefined; paintedLight?: { id?: string | undefined; position3D: [number, number, number]; radius: number; colour: [number, number, number]; strength: number; mode: "add" | "multiply" | "replace"; sector?: string | undefined; }[] | undefined; prefabs?: Record<string, { objects: { model?: string | undefined; surface?: "mesh" | "splat" | undefined; id: string; parent?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x: number; y: number; z: number; } | undefined; region?: { shape: "box"; size3D: { x: number; y: number; z: number; }; } | { shape: "sphere"; radius: number; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; prefab?: string | undefined; overrides?: Record<string, { model?: string | undefined; surface?: "mesh" | "splat" | undefined; position3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; components?: Record<string, unknown> | undefined; }> | undefined; components?: Record<string, unknown> | undefined; }[]; }> | undefined; objects: { model?: string | undefined; surface?: "mesh" | "splat" | undefined; id: string; parent?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x: number; y: number; z: number; } | undefined; region?: { shape: "box"; size3D: { x: number; y: number; z: number; }; } | { shape: "sphere"; radius: number; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; prefab?: string | undefined; overrides?: Record<string, { model?: string | undefined; surface?: "mesh" | "splat" | undefined; position3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; components?: Record<string, unknown> | undefined; }> | undefined; components?: Record<string, unknown> | undefined; }[]; }; areas: ({ model?: string | undefined; surface?: "mesh" | "splat" | undefined; id: string; parent?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x: number; y: number; z: number; } | undefined; region?: { shape: "box"; size3D: { x: number; y: number; z: number; }; } | { shape: "sphere"; radius: number; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; prefab?: string | undefined; overrides?: Record<string, { model?: string | undefined; surface?: "mesh" | "splat" | undefined; position3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; components?: Record<string, unknown> | undefined; }> | undefined; components?: Record<string, unknown> | undefined; } & { fields: Record<string, "inherited" | "overridden">; world: import("@automataframework/3d/scene").Matrix4; visible: boolean; tags: string[]; position3D: NonNullable<SceneObject['position3D']>; rotation3D: NonNullable<SceneObject['rotation3D']>; scale3D: NonNullable<SceneObject['scale3D']>; })[]; };
```

### `readNavigation`

```typescript
export declare function readNavigation(file: unknown, links: readonly NavigationLink[]): NavigationRoutes;
```

### `registerWalkAction3D`

```typescript
export declare function registerWalkAction3D<Subject>(runner: BrainRunner<Subject>, read: (subject: Subject) => Walker): void;
```

### `sectorSoundOcclusion`

```typescript
export declare function sectorSoundOcclusion(index: SectorOcclusionIndex): SoundOcclusion;
```

### `sees`

```typescript
export declare function sees(query: Sight, eye3D: Vector3D, facing3D: Vector3D, target3D: Vector3D, { range, halfAngle }: { range: number; halfAngle: number; }): boolean;
```

### `senseFacts`

```typescript
export declare function senseFacts(memory: RuleMemory, id: string, canSee: boolean, canHear: boolean): void;
```

### `settleWalker`

```typescript
export declare function settleWalker(actor: Walker3D, map: PathMap3D): void;
```

### `steer`

```typescript
export declare function steer(walkers: readonly Steered[], obstacles: readonly Round[], seconds: number): readonly Vector3D[];
```

### `toMap2D`

```typescript
export declare function toMap2D({ origin3D, scale }: MapPlane, position3D: Vector3D): Vector2D;
```

### `updateMap3D`

```typescript
export declare function updateMap3D(simulation: Simulation, file: MapFile, memory: RuleMemory, plane: MapPlane, position3D: Vector3D): void;
```

### `walkerFor`

```typescript
export declare function walkerFor(actor: Walker3D, map: PathMap3D, blockers: Blockers, speed: number): Walker; export declare function walkerFor(actor: MovingActor, map: NavigationRoutes, blockers: Blockers, speed: number): ReturnType<typeof meshWalker>; export declare function walkerFor(actor: Walker3D, map: PathMap3D | NavigationRoutes, blockers: Blockers, speed: number): Walker | ReturnType<typeof meshWalker>;
```

### `worldComponents`

```typescript
worldComponents: { area3D: z.ZodDiscriminatedUnion<[z.ZodObject<{ kind: z.ZodEnum<{ gravity: "gravity"; }>; scale: z.ZodNumber; fair: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ kind: z.ZodEnum<{ danger: "danger"; }>; amount: z.ZodInt; fair: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ kind: z.ZodEnum<{ death: "death"; }>; fair: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ kind: z.ZodEnum<{ checkpoint: "checkpoint"; }>; sound: z.ZodString; fair: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ kind: z.ZodEnum<{ door: "door"; }>; to: z.ZodString; arrive: z.ZodString; fair: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ kind: z.ZodEnum<{ final: "final"; win: "win"; }>; goal: z.ZodString; fair: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "kind">; start3D: z.ZodObject<{ name: z.ZodOptional<z.ZodString>; }, z.core.$strict>; }
```

### `worldKinds`

```typescript
worldKinds: { environment3D: import("@automataframework/core").ContentKind<{ format: number; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "environment3D"; map?: { origin3D: { x: number; y: number; z: number; }; scale: number; legend: { id: string; label: string; icon: string; }[]; } | undefined; pieces: Record<string, { model: string; surface?: "mesh" | "splat" | undefined; collider?: ({ id?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; ground?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; density?: number | undefined; shape: "capsule"; height: number; radius: number; } | { id?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; ground?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; density?: number | undefined; shape: "box"; size3D: { x: number; y: number; z: number; }; } | { id?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; ground?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; density?: number | undefined; shape: "sphere"; radius: number; } | { id?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; ground?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; density?: number | undefined; shape: "cylinder"; height: number; radius: number; } | { id?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; ground?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; density?: number | undefined; shape: "hull"; points3D: { x: number; y: number; z: number; }[]; } | { id?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; ground?: string | undefined; layer?: string | undefined; mask?: string[] | undefined; sensor?: boolean | undefined; friction?: number | undefined; bounce?: number | undefined; density?: number | undefined; shape: "mesh"; model: string; })[] | undefined; } | { parts: ({ id?: string | undefined; position3D: { x: number; y: number; z: number; }; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; color: string; solid?: boolean | undefined; shape: "box"; size3D: { x: number; y: number; z: number; }; } | { id?: string | undefined; position3D: { x: number; y: number; z: number; }; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; color: string; solid?: boolean | undefined; shape: "wedge"; size3D: { x: number; y: number; z: number; }; } | { id?: string | undefined; position3D: { x: number; y: number; z: number; }; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; color: string; solid?: boolean | undefined; shape: "cylinder"; radius: number; height: number; })[]; }>; sectors: { id: string; position3D: { x: number; y: number; z: number; }; size3D: { x: number; y: number; z: number; }; floor: string; travel?: { to: string; arrive: string; when?: import("@automataframework/core").WrittenCondition[] | undefined; } | undefined; name?: string | undefined; legend?: string | undefined; pieces?: { position3D: { x: number; y: number; z: number; }; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; id: string; piece: string; surface?: "mesh" | "splat" | undefined; }[] | undefined; }[]; portals: { id: string; position3D: { x: number; y: number; z: number; }; size3D: { x: number; y: number; z: number; }; from: string; to: string | { environment: string; sector: string; portal: string; }; oneWay?: boolean | undefined; cost?: number | undefined; door?: { closed: boolean; } | undefined; }[]; }>; }
```

### `worldLinks`

```typescript
worldLinks: readonly LinkCheck[]
```

### `worldQuestions`

```typescript
export declare function worldQuestions(query: WorldQuery3D, pathMap: PathMap3D, blockers: Blockers): { ground: (position3D: Vector3D, reach: number, ask?: import("@automataframework/core").WorldAsk3D) => import("@automataframework/core").WorldHit3D | null; sweep: (from3D: Vector3D, to3D: Vector3D, radius: number, ask?: import("@automataframework/core").WorldAsk3D) => import("@automataframework/core").WorldHit3D | null; sight: (from3D: Vector3D, to3D: Vector3D, ask?: import("@automataframework/core").WorldAsk3D) => import("@automataframework/core").WorldHit3D | null; sectorAt: (position3D: Vector3D) => string | null; route: (from3D: Vector3D, to3D: Vector3D) => Vector3D[] | null; };
```

## `@automataframework/worlds/play`

### `CapsuleFigureOptions`

```typescript
export type CapsuleFigureOptions = { walkLayer?: number; walkSpeed?: number; hipLow?: number; hipHigh?: number; };
```

### `LandingFeel`

```typescript
export type LandingFeel = { puffs: { position3D: Vector3D; tick: number; }[]; };
```

### `WorldPlay`

```typescript
export type WorldPlay = { respawn3D: Vector3D | null; checkpoint: string | null; fallAt: number | null; appearedAt: number; };
```

### `appearAt`

```typescript
export declare function appearAt(simulation: Simulation, play: WorldPlay, capsule: FloatingCapsule3D, scene: ResolvedScene, name: string, query: WorldQuery3D, tick: number, cameraPosition3D?: Vector3D): boolean;
```

### `createLandingFeel`

```typescript
export declare function createLandingFeel(): LandingFeel;
```

### `createWorldPlay`

```typescript
export declare function createWorldPlay(): WorldPlay;
```

### `landingFeelEntries`

```typescript
landingFeelEntries: readonly FeelEntry[]
```

### `openBuiltWorld`

```typescript
export declare function openBuiltWorld(simulation: SimulationHost | Simulation, world: BuiltWorld): { ground(position3D: Vector3D, reach: number, ask?: import("@automataframework/core").WorldAsk3D): import("@automataframework/core").WorldHit3D | null; sweep(from3D: Vector3D, to3D: Vector3D, radius: number, ask?: import("@automataframework/core").WorldAsk3D): import("@automataframework/core").WorldHit3D | null; sight(from3D: Vector3D, to3D: Vector3D, ask?: import("@automataframework/core").WorldAsk3D): import("@automataframework/core").WorldHit3D | null; areasAt(point: Vector3D): string[]; };
```

### `portalAction`

```typescript
export declare function portalAction(read: (simulation: Simulation) => Blockers): import("@automataframework/core").GameAction<{ door: string; open: boolean; ticks?: number | undefined; }>;
```

### `setPortal`

```typescript
export declare function setPortal(simulation: SimulationHost | Simulation, blockers: Blockers, id: string, closed: boolean): void;
```

### `syncCapsuleFigure`

```typescript
export declare function syncCapsuleFigure(simulation: Simulation, entity: Entity, capsule: FloatingCapsule3D, options?: CapsuleFigureOptions): void;
```

### `syncRagdollFigure`

```typescript
export declare function syncRagdollFigure(simulation: core.Simulation, entity: core.Entity, bones: readonly RagdollBone3D[], pose: readonly scene.BonePose3D[], offset: core.Vector3D, push3D?: core.Vector3D): void;
```

### `updateLandingFeel`

```typescript
export declare function updateLandingFeel(simulation: Simulation, feel: LandingFeel, capsule: FloatingCapsule3D, tick: number, appearedAt: number, { stride, speed, sprint, hardLanding, }?: { stride?: number | undefined; speed?: number | undefined; sprint?: number | undefined; hardLanding?: number | undefined; }): void;
```

### `updateWorldPlay`

```typescript
export declare function updateWorldPlay(simulation: Simulation, play: WorldPlay, state: Ticking, { capsule, life, levels, goals, memory, scene }: Pieces, { fallBelow, mapPlane }?: { fallBelow?: number; mapPlane?: MapPlane; }): void;
```
