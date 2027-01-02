# world-builder

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/world-builder/kinds`

### `blueprint`

```typescript
blueprint: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "blueprint3D"; snaps?: ("corner" | "edge" | "floor" | "opening" | "wall")[] | undefined; parameters: Record<string, { min: number; neutral: number; max: number; }>; body: BlueprintNode[]; }>
```

### `sectorsKinds`

```typescript
sectorsKinds: { sectors3D: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"sectors3D">; palette: z.ZodOptional<z.ZodString>; seed: z.ZodInt; bake: z.ZodOptional<z.ZodObject<{ tintedShadows: z.ZodOptional<z.ZodBoolean>; cornerOcclusion: z.ZodOptional<z.ZodBoolean>; coplanarCull: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; navigationMesh: z.ZodOptional<z.ZodBoolean>; start: z.ZodString; reach: z.ZodArray<z.ZodString>; sectors: z.ZodArray<z.ZodObject<{ id: z.ZodString; reverb: z.ZodOptional<z.ZodString>; region: z.ZodString; use: z.ZodEnum<{ interior: "interior"; outside: "outside"; roofed: "roofed"; }>; components: z.ZodOptional<z.ZodObject<{ foliage3D: z.ZodOptional<z.ZodObject<{ model: z.ZodString; density: z.ZodNumber; seed: z.ZodInt; sway: z.ZodDefault<z.ZodNumber>; }, z.core.$strict>>; navigation3D: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ blocked: "blocked"; walkable: "walkable"; }>, z.ZodNumber]>>; navigationLink3D: z.ZodOptional<z.ZodObject<{ from3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; to3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; type: z.ZodEnum<{ climb: "climb"; jump: "jump"; ladder: "ladder"; portal: "portal"; }>; cost: z.ZodNumber; }, z.core.$strict>>; navigationObstacle3D: z.ZodOptional<z.ZodObject<{ radius: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>>; walkable: z.ZodBoolean; loop2D: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; holes2D: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>>; floor: z.ZodNumber; ceiling: z.ZodNumber; floorSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; ceilingSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; surfaces: z.ZodObject<{ floor: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>; ceiling: z.ZodOptional<z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>>; walls: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>; }, z.core.$strict>; }, z.core.$strict>>; openings: z.ZodArray<z.ZodObject<{ id: z.ZodString; from: z.ZodString; to: z.ZodString; kind: z.ZodEnum<{ door: "door"; open: "open"; partition: "partition"; step: "step"; window: "window"; }>; a2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; b2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; sill: z.ZodOptional<z.ZodNumber>; height: z.ZodNumber; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; anatomy: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; kit: z.ZodString; on: z.ZodString; parameters: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>; }, z.core.$strict>>>; assets: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; components: z.ZodOptional<z.ZodObject<{ fracture3D: z.ZodOptional<z.ZodObject<{ cells: z.ZodInt; seed: z.ZodInt; inside: z.ZodString; }, z.core.$strict>>; }, z.core.$strict>>; asset: z.ZodString; moving: z.ZodOptional<z.ZodBoolean>; sector: z.ZodString; position2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; position3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; camera: z.ZodOptional<z.ZodNullable<z.ZodEnum<{ props: "props"; world: "world"; }>>>; turn: z.ZodOptional<z.ZodNumber>; class: z.ZodOptional<z.ZodEnum<{ foliage: "foliage"; prop: "prop"; "prop-large": "prop-large"; "prop-small": "prop-small"; soft: "soft"; structure: "structure"; tree: "tree"; }>>; surface: z.ZodOptional<z.ZodEnum<{ mesh: "mesh"; splat: "splat"; }>>; }, z.core.$strict>>>; splats: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; on: z.ZodString; radius: z.ZodNumber; count: z.ZodInt; kind: z.ZodEnum<{ bush: "bush"; canopy: "canopy"; cloud: "cloud"; ivy: "ivy"; mist: "mist"; moss: "moss"; vista: "vista"; }>; target3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; }, z.core.$strict>>>; decals: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; picture: z.ZodString; turn: z.ZodOptional<z.ZodNumber>; on: z.ZodString; at2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; size2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; }, z.core.$strict>>>; stations: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; position3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lookAt3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lens: z.ZodNumber; }, z.core.$strict>>>; }, z.core.$strict>; }
```

## `@automataframework/world-builder/pictures`

### `Palette3D`

```typescript
export type Palette3D = readonly string[];
```

### `convertPicture`

```typescript
export declare function convertPicture(picture: Picture, palette: Palette3D, { dither }?: { dither?: boolean | undefined; }): Picture;
```

### `dilateGutter`

```typescript
export declare function dilateGutter(image: Picture, coverage: Uint8Array): Picture;
```

### `figureTriangleLimit`

```typescript
figureTriangles: number
```

### `nearestColour`

```typescript
export declare function nearestColour(palette: Palette3D, hex: string): string;
```

### `readPalette3D`

```typescript
export declare function readPalette3D(input: unknown, file?: string): Result<Palette3D>;
```

### `resurrect64`

```typescript
resurrect64: readonly string[]
```

### `uvCoverage`

```typescript
export declare function uvCoverage({ width, height }: Pick<Picture, 'width' | 'height'>, meshes: readonly Surface[]): Uint8Array<ArrayBuffer>;
```

### `writePng`

```typescript
export declare function writePng(image: Picture | IndexedPicture, alpha?: boolean): Uint8Array;
```

## `@automataframework/world-builder/plan`

### `Opening`

```typescript
export type Opening = z.infer<typeof opening>;
```

### `Sector`

```typescript
export type Sector = z.infer<typeof sector>;
```

### `SectorsPlan`

```typescript
export type SectorsPlan = z.infer<typeof sectorsSchema>;
```

### `sectors`

```typescript
export declare function sectors(data: SectorsPlan): { format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "sectors3D"; palette?: string | undefined; seed: number; bake?: { tintedShadows?: boolean | undefined; cornerOcclusion?: boolean | undefined; coplanarCull?: boolean | undefined; } | undefined; navigationMesh?: boolean | undefined; start: string; reach: string[]; sectors: { id: string; reverb?: string | undefined; region: string; use: "interior" | "outside" | "roofed"; components?: { foliage3D?: { model: string; density: number; seed: number; sway: number; } | undefined; navigation3D?: number | "blocked" | "walkable" | undefined; navigationLink3D?: { from3D: [number, number, number]; to3D: [number, number, number]; type: "climb" | "jump" | "ladder" | "portal"; cost: number; } | undefined; navigationObstacle3D?: { radius: number; } | undefined; } | undefined; walkable: boolean; loop2D: [number, number][]; holes2D?: [number, number][][] | undefined; floor: number; ceiling: number; floorSlope2D?: [number, number] | undefined; ceilingSlope2D?: [number, number] | undefined; surfaces: { floor: { material: string; condition?: "pristine" | "weathered" | "worn" | undefined; }; ceiling?: { material: string; condition?: "pristine" | "weathered" | "worn" | undefined; } | undefined; walls: { material: string; condition?: "pristine" | "weathered" | "worn" | undefined; fade?: boolean | undefined; }; }; }[]; openings: { id: string; from: string; to: string; kind: "door" | "open" | "partition" | "step" | "window"; a2D: [number, number]; b2D: [number, number]; sill?: number | undefined; height: number; fade?: boolean | undefined; }[]; anatomy?: { id: string; kit: string; on: string; parameters?: Record<string, string | number | boolean> | undefined; }[] | undefined; assets?: { id: string; components?: { fracture3D?: { cells: number; seed: number; inside: string; } | undefined; } | undefined; asset: string; moving?: boolean | undefined; sector: string; position2D: [number, number]; position3D?: [number, number, number] | undefined; camera?: "props" | "world" | null | undefined; turn?: number | undefined; class?: "foliage" | "prop" | "prop-large" | "prop-small" | "soft" | "structure" | "tree" | undefined; surface?: "mesh" | "splat" | undefined; }[] | undefined; splats?: { id: string; on: string; radius: number; count: number; kind: "bush" | "canopy" | "cloud" | "ivy" | "mist" | "moss" | "vista"; target3D?: [number, number, number] | undefined; }[] | undefined; decals?: { id: string; picture: string; turn?: number | undefined; on: string; at2D: [number, number]; size2D: [number, number]; }[] | undefined; stations?: { id: string; position3D: [number, number, number]; lookAt3D: [number, number, number]; lens: number; }[] | undefined; };
```

### `sectorsKinds`

```typescript
sectorsKinds: { sectors3D: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"sectors3D">; palette: z.ZodOptional<z.ZodString>; seed: z.ZodInt; bake: z.ZodOptional<z.ZodObject<{ tintedShadows: z.ZodOptional<z.ZodBoolean>; cornerOcclusion: z.ZodOptional<z.ZodBoolean>; coplanarCull: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; navigationMesh: z.ZodOptional<z.ZodBoolean>; start: z.ZodString; reach: z.ZodArray<z.ZodString>; sectors: z.ZodArray<z.ZodObject<{ id: z.ZodString; reverb: z.ZodOptional<z.ZodString>; region: z.ZodString; use: z.ZodEnum<{ interior: "interior"; outside: "outside"; roofed: "roofed"; }>; components: z.ZodOptional<z.ZodObject<{ foliage3D: z.ZodOptional<z.ZodObject<{ model: z.ZodString; density: z.ZodNumber; seed: z.ZodInt; sway: z.ZodDefault<z.ZodNumber>; }, z.core.$strict>>; navigation3D: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ blocked: "blocked"; walkable: "walkable"; }>, z.ZodNumber]>>; navigationLink3D: z.ZodOptional<z.ZodObject<{ from3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; to3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; type: z.ZodEnum<{ climb: "climb"; jump: "jump"; ladder: "ladder"; portal: "portal"; }>; cost: z.ZodNumber; }, z.core.$strict>>; navigationObstacle3D: z.ZodOptional<z.ZodObject<{ radius: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>>; walkable: z.ZodBoolean; loop2D: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; holes2D: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>>; floor: z.ZodNumber; ceiling: z.ZodNumber; floorSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; ceilingSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; surfaces: z.ZodObject<{ floor: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>; ceiling: z.ZodOptional<z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>>; walls: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>; }, z.core.$strict>; }, z.core.$strict>>; openings: z.ZodArray<z.ZodObject<{ id: z.ZodString; from: z.ZodString; to: z.ZodString; kind: z.ZodEnum<{ door: "door"; open: "open"; partition: "partition"; step: "step"; window: "window"; }>; a2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; b2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; sill: z.ZodOptional<z.ZodNumber>; height: z.ZodNumber; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; anatomy: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; kit: z.ZodString; on: z.ZodString; parameters: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>; }, z.core.$strict>>>; assets: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; components: z.ZodOptional<z.ZodObject<{ fracture3D: z.ZodOptional<z.ZodObject<{ cells: z.ZodInt; seed: z.ZodInt; inside: z.ZodString; }, z.core.$strict>>; }, z.core.$strict>>; asset: z.ZodString; moving: z.ZodOptional<z.ZodBoolean>; sector: z.ZodString; position2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; position3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; camera: z.ZodOptional<z.ZodNullable<z.ZodEnum<{ props: "props"; world: "world"; }>>>; turn: z.ZodOptional<z.ZodNumber>; class: z.ZodOptional<z.ZodEnum<{ foliage: "foliage"; prop: "prop"; "prop-large": "prop-large"; "prop-small": "prop-small"; soft: "soft"; structure: "structure"; tree: "tree"; }>>; surface: z.ZodOptional<z.ZodEnum<{ mesh: "mesh"; splat: "splat"; }>>; }, z.core.$strict>>>; splats: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; on: z.ZodString; radius: z.ZodNumber; count: z.ZodInt; kind: z.ZodEnum<{ bush: "bush"; canopy: "canopy"; cloud: "cloud"; ivy: "ivy"; mist: "mist"; moss: "moss"; vista: "vista"; }>; target3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; }, z.core.$strict>>>; decals: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; picture: z.ZodString; turn: z.ZodOptional<z.ZodNumber>; on: z.ZodString; at2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; size2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; }, z.core.$strict>>>; stations: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; position3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lookAt3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lens: z.ZodNumber; }, z.core.$strict>>>; }, z.core.$strict>; }
```

### `sectorsSchema`

```typescript
sectorsSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"sectors3D">; palette: z.ZodOptional<z.ZodString>; seed: z.ZodInt; bake: z.ZodOptional<z.ZodObject<{ tintedShadows: z.ZodOptional<z.ZodBoolean>; cornerOcclusion: z.ZodOptional<z.ZodBoolean>; coplanarCull: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; navigationMesh: z.ZodOptional<z.ZodBoolean>; start: z.ZodString; reach: z.ZodArray<z.ZodString>; sectors: z.ZodArray<z.ZodObject<{ id: z.ZodString; reverb: z.ZodOptional<z.ZodString>; region: z.ZodString; use: z.ZodEnum<{ interior: "interior"; outside: "outside"; roofed: "roofed"; }>; components: z.ZodOptional<z.ZodObject<{ foliage3D: z.ZodOptional<z.ZodObject<{ model: z.ZodString; density: z.ZodNumber; seed: z.ZodInt; sway: z.ZodDefault<z.ZodNumber>; }, z.core.$strict>>; navigation3D: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ blocked: "blocked"; walkable: "walkable"; }>, z.ZodNumber]>>; navigationLink3D: z.ZodOptional<z.ZodObject<{ from3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; to3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; type: z.ZodEnum<{ climb: "climb"; jump: "jump"; ladder: "ladder"; portal: "portal"; }>; cost: z.ZodNumber; }, z.core.$strict>>; navigationObstacle3D: z.ZodOptional<z.ZodObject<{ radius: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>>; walkable: z.ZodBoolean; loop2D: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; holes2D: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>>; floor: z.ZodNumber; ceiling: z.ZodNumber; floorSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; ceilingSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; surfaces: z.ZodObject<{ floor: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>; ceiling: z.ZodOptional<z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>>; walls: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>; }, z.core.$strict>; }, z.core.$strict>>; openings: z.ZodArray<z.ZodObject<{ id: z.ZodString; from: z.ZodString; to: z.ZodString; kind: z.ZodEnum<{ door: "door"; open: "open"; partition: "partition"; step: "step"; window: "window"; }>; a2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; b2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; sill: z.ZodOptional<z.ZodNumber>; height: z.ZodNumber; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; anatomy: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; kit: z.ZodString; on: z.ZodString; parameters: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>; }, z.core.$strict>>>; assets: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; components: z.ZodOptional<z.ZodObject<{ fracture3D: z.ZodOptional<z.ZodObject<{ cells: z.ZodInt; seed: z.ZodInt; inside: z.ZodString; }, z.core.$strict>>; }, z.core.$strict>>; asset: z.ZodString; moving: z.ZodOptional<z.ZodBoolean>; sector: z.ZodString; position2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; position3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; camera: z.ZodOptional<z.ZodNullable<z.ZodEnum<{ props: "props"; world: "world"; }>>>; turn: z.ZodOptional<z.ZodNumber>; class: z.ZodOptional<z.ZodEnum<{ foliage: "foliage"; prop: "prop"; "prop-large": "prop-large"; "prop-small": "prop-small"; soft: "soft"; structure: "structure"; tree: "tree"; }>>; surface: z.ZodOptional<z.ZodEnum<{ mesh: "mesh"; splat: "splat"; }>>; }, z.core.$strict>>>; splats: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; on: z.ZodString; radius: z.ZodNumber; count: z.ZodInt; kind: z.ZodEnum<{ bush: "bush"; canopy: "canopy"; cloud: "cloud"; ivy: "ivy"; mist: "mist"; moss: "moss"; vista: "vista"; }>; target3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; }, z.core.$strict>>>; decals: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; picture: z.ZodString; turn: z.ZodOptional<z.ZodNumber>; on: z.ZodString; at2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; size2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; }, z.core.$strict>>>; stations: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; position3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lookAt3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lens: z.ZodNumber; }, z.core.$strict>>>; }, z.core.$strict>
```

## `@automataframework/world-builder`

### `Blueprint`

```typescript
export type Blueprint = Pick<BlueprintFile, 'id' | 'parameters' | 'snaps'> & { body: BlueprintNode[]; };
```

### `BlueprintFile`

```typescript
export type BlueprintFile = z.infer<typeof schema>;
```

### `BlueprintNode`

```typescript
export type BlueprintNode = InputNode<Node3D>;
```

### `CompiledSectors`

```typescript
export type CompiledSectors = Omit<ReturnType<typeof buildShell>, 'failures'> & { sectors: ReturnType<typeof meshSector>[]; };
```

### `LightBakeJob`

```typescript
export type LightBakeJob = { readonly scene: string; readonly geometry: string; readonly out: string; readonly threads: number; readonly seed: number; readonly hash?: string; };
```

### `LightBakeReport`

```typescript
export type LightBakeReport = { readonly baker: string; readonly version: string; readonly digest: string; readonly seconds: number; readonly rays: number; readonly bounces: number; readonly warnings: readonly string[]; };
```

### `LightBaker`

```typescript
export type LightBaker = { readonly name: string; readonly version?: string; readonly settings?: string; bake(job: LightBakeJob): Promise<LightBakeReport>; };
```

### `LightInput`

```typescript
export type LightInput = Geometry & Pick<Scene3D, 'paintedLight'>;
```

### `LightOptions`

```typescript
export type LightOptions = z.input<typeof settings>;
```

### `NavigationMeshFile`

```typescript
export type NavigationMeshFile = { format: 1; mesh: NavMesh; };
```

### `Occlusion`

```typescript
export type Occlusion = { (origin: Vector3D, direction: Vector3D, limit?: number): Hit | undefined; shadow?: (origin: Vector3D, direction: Vector3D, limit: number) => boolean; closest?: (origin: Vector3D, direction: Vector3D, into: Hit) => boolean; };
```

### `Opening`

```typescript
export type Opening = z.infer<typeof opening>;
```

### `Palette3D`

```typescript
export type Palette3D = readonly string[];
```

### `Picture`

```typescript
export type Picture = { width: number; height: number; pixels: Uint8Array; };
```

### `Point2D`

```typescript
export type Point2D = [number, number];
```

### `Polygon2D`

```typescript
export type Polygon2D = { loop2D: Point2D[]; holes2D?: Point2D[][] | undefined; };
```

### `Primitive`

```typescript
export type Primitive = { shape: (typeof shapes)[number]; size3D: Point3D; profile?: number[]; thickness?: number; count?: number; segments?: number; };
```

### `Sector`

```typescript
export type Sector = z.infer<typeof sector>;
```

### `SectorsPlan`

```typescript
export type SectorsPlan = z.infer<typeof sectorsSchema>;
```

### `Triangle2D`

```typescript
export type Triangle2D = [Point2D, Point2D, Point2D];
```

### `bakeLight`

```typescript
export declare function bakeLight(input: LightInput, options?: LightOptions): Uint8Array<ArrayBuffer>;
```

### `blueprint`

```typescript
blueprint: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "blueprint3D"; snaps?: ("corner" | "edge" | "floor" | "opening" | "wall")[] | undefined; parameters: Record<string, { min: number; neutral: number; max: number; }>; body: BlueprintNode[]; }>
```

### `blueprintSchema`

```typescript
blueprintSchema: z.ZodPreprocess<z.ZodType<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "blueprint3D"; snaps?: ("corner" | "edge" | "floor" | "opening" | "wall")[] | undefined; parameters: Record<string, { min: number; neutral: number; max: number; }>; body: Node3D[]; }, unknown, z.core.$ZodTypeInternals<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "blueprint3D"; snaps?: ("corner" | "edge" | "floor" | "opening" | "wall")[] | undefined; parameters: Record<string, { min: number; neutral: number; max: number; }>; body: Node3D[]; }, unknown>>, unknown>
```

### `buildColliders`

```typescript
export declare function buildColliders(plan: CompiledSectors): { revision: string; bodies: { id: string; fadeable: boolean; shapes: ReturnType<typeof hull>[]; }[]; };
```

### `buildEnvironment`

```typescript
export declare function buildEnvironment(cwd: string, id?: string, profile?: Profile): Result<string[]>;
```

### `buildSurfaces`

```typescript
export declare function buildSurfaces(plan: CompiledSectors, far?: readonly string[], pieces?: readonly StaticPiece[]): { atlases: { region: string; density: number; size: number; charts: { id: string; x: number; y: number; width: number; height: number; lightmapUV: number[]; }[]; }[]; notices: string[]; owners: Record<string, number>; shell: Uint8Array<ArrayBuffer>; };
```

### `buildWorld`

```typescript
export declare function buildWorld(plan: CompiledSectors, closedDoors?: readonly string[]): { id: string; start: string; reach: string[]; regions: { id: string; sectors: string[]; dependencies: string[]; }[]; routes: { [k: string]: string[]; }; revision: string; bake?: { tintedShadows?: boolean | undefined; cornerOcclusion?: boolean | undefined; coplanarCull?: boolean | undefined; }; stations: { id: string; position3D: [number, number, number]; lookAt3D: [number, number, number]; lens: number; }[]; sectors: { id: string; reverb?: string | undefined; region: string; use: "interior" | "outside" | "roofed"; components?: { foliage3D?: { model: string; density: number; seed: number; sway: number; } | undefined; navigation3D?: number | "blocked" | "walkable" | undefined; navigationLink3D?: { from3D: [number, number, number]; to3D: [number, number, number]; type: "climb" | "jump" | "ladder" | "portal"; cost: number; } | undefined; navigationObstacle3D?: { radius: number; } | undefined; } | undefined; walkable: boolean; loop2D: [number, number][]; holes2D?: [number, number][][] | undefined; floor: number; ceiling: number; floorSlope2D?: [number, number] | undefined; ceilingSlope2D?: [number, number] | undefined; surfaces: { floor: { material: string; condition?: "pristine" | "weathered" | "worn" | undefined; }; ceiling?: { material: string; condition?: "pristine" | "weathered" | "worn" | undefined; } | undefined; walls: { material: string; condition?: "pristine" | "weathered" | "worn" | undefined; fade?: boolean | undefined; }; }; triangles: { point2D: Point2D; floor: number; ceiling: number; }[][]; floorOwner: number; ceilingOwner: number | undefined; }[]; walls: { id: string; sector: string; a2D: Point2D; b2D: Point2D; fade: boolean; sharedWith: string[]; spans: { a2D: Point2D; b2D: Point2D; bottomA: number; bottomB: number; topA: number; topB: number; levelsA: number[]; levelsB: number[]; }[]; owner: number; }[]; owners: Record<string, number>; portals: { id: string; from: string; to: string; kind: "door" | "open" | "partition" | "step" | "window"; a2D: [number, number]; b2D: [number, number]; sill?: number | undefined; height: number; wallIds: string[]; bottom: number; top: number; width: number; walkable: boolean; fade: boolean; position3D: { x: number; y: number; z: number; }; clearance: { width: number; height: number; }; door?: { closed: boolean; }; }[]; lightAreas: { id: string; sectors: string[]; lightArea3D: { lighting: string; }; }[]; paths: { format: 1; id: string; kind: 'paths'; blockers: { id: string; closed: boolean; }[]; graph: { places: { id: string; position2D: { x: number; y: number; }; }[]; edges: { from: string; to: string; cost: number; blocker?: string; }[]; }; }; navigationLinks3D?: { from3D: [number, number, number]; to3D: [number, number, number]; type: "climb" | "jump" | "ladder" | "portal"; cost: number; }[]; positions3D: Vector3D[]; clearances: Clearance[]; };
```

### `checkAssets`

```typescript
export declare function checkAssets(cwd: string, listed: Set<string>): import("@automataframework/core").Problem[];
```

### `checkBuiltEnvironment`

```typescript
export declare function checkBuiltEnvironment(cwd: string, content: readonly Entry[], profile?: Profile): Problem[];
```

### `checkModels`

```typescript
export declare function checkModels(cwd: string, listed?: Set<string>): Problem[];
```

### `checkSectors`

```typescript
export declare function checkSectors(text: string, entry: Entry): Result<CompiledSectors>;
```

### `commands`

```typescript
commands: ({ name: string; tool: string; summary: string; input: z.ZodObject<{ file: z.ZodString; template: z.ZodString; map: z.ZodString; id: z.ZodString; frames: z.ZodString; loop: z.ZodDefault<z.ZodBoolean>; root: z.ZodDefault<z.ZodEnum<{ inPlace: "inPlace"; travel: "travel"; }>>; credit: z.ZodString; }, z.core.$strip>; run(args: z.infer<z.ZodObject<{ file: z.ZodString; template: z.ZodString; map: z.ZodString; id: z.ZodString; frames: z.ZodString; loop: z.ZodDefault<z.ZodBoolean>; root: z.ZodDefault<z.ZodEnum<{ inPlace: "inPlace"; travel: "travel"; }>>; credit: z.ZodString; }, z.core.$strip>>, { files, say }: { files?: import("@automataframework/core").FolderFiles; say(line: string): void; }): Promise<Result<string[]>>; } | { name: string; tool: string; summary: string; input: z.ZodObject<{}, z.core.$strip>; run(value: unknown, io: { cwd: string; say(line: string): void; browser?: unknown; }): Promise<Result<string[]>>; })[]
```

### `compileBlueprint`

```typescript
export declare function compileBlueprint(blueprint: unknown, span: number, parameters?: Values, kits?: readonly unknown[], measured?: Values): { material: string; positions: number[]; normals: number[]; uv: number[]; parts: { tag: "detail" | "structural"; first: number; count: number; }[]; }[];
```

### `compileSectors`

```typescript
export declare function compileSectors(plan: SectorsPlan): Result<CompiledSectors>;
```

### `contains2D`

```typescript
export declare function contains2D({ loop2D, holes2D }: Polygon2D, p: Point2D): boolean;
```

### `convertPicture`

```typescript
export declare function convertPicture(picture: Picture, palette: Palette3D, { dither }?: { dither?: boolean | undefined; }): Picture;
```

### `crosses2D`

```typescript
export declare function crosses2D(loop: Point2D[]): boolean;
```

### `decalSpans`

```typescript
export declare function decalSpans(plan: CompiledSectors, owners: Record<string, number>, pictures: Record<string, string>): { id: string; region: string; owner: number; material: string; condition: 'pristine'; normal: import("@automataframework/core").Vector3D; points: { x: number; y: number; z: number; }[]; uv: number[]; }[];
```

### `decodeJpeg`

```typescript
export declare function decodeJpeg(bytes: Uint8Array): { width: number; height: number; pixels: Uint8Array<ArrayBuffer>; };
```

### `dilateGutter`

```typescript
export declare function dilateGutter(image: Picture, coverage: Uint8Array): Picture;
```

### `downscale`

```typescript
export declare function downscale(image: Picture, maximum?: number): Picture;
```

### `expression`

```typescript
export declare function expression(source: number | string): Term;
```

### `figureTriangleLimit`

```typescript
figureTriangles: number
```

### `heightAt2D`

```typescript
export declare function heightAt2D(base: number, slope2D: Point2D | undefined, origin2D: Point2D, point2D: Point2D): number;
```

### `humanJoints`

```typescript
humanJoints: Readonly<{ hips: "pelvis"; spine: "spine_01"; chest: "spine_03"; neck: "neck_01"; head: "head"; leftShoulder: "clavicle_l"; leftUpperArm: "upperarm_l"; leftLowerArm: "lowerarm_l"; leftHand: "hand_l"; rightShoulder: "clavicle_r"; rightUpperArm: "upperarm_r"; rightLowerArm: "lowerarm_r"; rightHand: "hand_r"; leftUpperLeg: "thigh_l"; leftLowerLeg: "calf_l"; leftFoot: "foot_l"; leftToes: "ball_l"; rightUpperLeg: "thigh_r"; rightLowerLeg: "calf_r"; rightFoot: "foot_r"; rightToes: "ball_r"; }>
```

### `inspectCompare`

```typescript
export declare function inspectCompare(folderA: string, folderB: string): string[];
```

### `intersects2D`

```typescript
export declare function intersects2D(a: Point2D, b: Point2D, c: Point2D, d: Point2D): boolean;
```

### `isBuiltFresh`

```typescript
export declare function isBuiltFresh(cwd: string, content: readonly Entry[], profile?: Profile): boolean;
```

### `keepBake`

```typescript
export declare function keepBake(input: LightInput, options: LightOptions | undefined, out: string, baker?: LightBaker): Promise<Uint8Array<ArrayBuffer>>;
```

### `kitBuilder`

```typescript
export declare function kitBuilder(): { add: (primitive: Primitive, position3D: Point3D, material: string, tag: PartTag, axis?: 'x' | 'y' | 'z') => void; finish: () => Group[]; };
```

### `kitLibrary`

```typescript
export declare function kitLibrary(cwd?: string): { format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "blueprint3D"; snaps?: ("corner" | "edge" | "floor" | "opening" | "wall")[] | undefined; parameters: Record<string, { min: number; neutral: number; max: number; }>; body: import("@automataframework/3d/scene").BlueprintNode[]; }[];
```

### `lightHash`

```typescript
export declare function lightHash(input: LightInput, options?: LightOptions, baker?: LightBaker): Uint8Array<ArrayBuffer>;
```

### `lightOcclusion`

```typescript
export declare function lightOcclusion(scene: BuiltScene, assets?: readonly Float32Array[], anatomy?: Uint8Array): { (origin: Vector3D, direction: Vector3D, limit?: number): { normal: { x: number; y: number; z: number; }; position3D: { x: number; y: number; z: number; }; distance: number; } | undefined; shadow: (origin: Vector3D, direction: Vector3D, limit: number) => boolean; closest: (origin: Vector3D, direction: Vector3D, into: Hit) => boolean; };
```

### `loadPalette3D`

```typescript
export declare function loadPalette3D(name: string, directory?: string): Palette3D;
```

### `materials`

```typescript
materials: { brick: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; plaster: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; cobble: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; wood: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; iron: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; brass: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; glass: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; slate: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; stone: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; glow: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; concrete: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; asphalt: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; stucco: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; tile: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; steel: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; shutter: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; canvas: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; fabric: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; chrome: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; copper: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; rubber: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; enamel: { id: number; colour: number[]; roughness: number; bump: number; glow: number; transparent: boolean; }; }
```

### `measureSpan`

```typescript
export declare function measureSpan(plan: CompiledSectors, on: string): { cornerOrigin: ((groups: readonly { positions: readonly number[]; }[]) => { x: number; y: number; z: number; }) | undefined; width: number; height: number; sill: number; wallThickness: number; slope: number; normal: import("@automataframework/core").Vector3D; axis: import("@automataframework/core").Vector3D; region: string; origin: { x: number; y: number; z: number; }; kind: string | undefined; portal: { id: string; from: string; to: string; kind: "door" | "open" | "partition" | "step" | "window"; a2D: [number, number]; b2D: [number, number]; sill?: number | undefined; height: number; wallIds: string[]; bottom: number; top: number; width: number; walkable: boolean; fade: boolean; } | undefined; };
```

### `navigationPath`

```typescript
export declare function navigationPath(file: NavigationMeshFile, from3D: Vec3, to3D: Vec3): { readonly status: 'partial'; readonly points3D: Vec3[]; } | { readonly status: 'complete'; readonly points3D: Vec3[]; } | { readonly status: 'failed'; readonly points3D: Vec3[]; };
```

### `nearestColour`

```typescript
export declare function nearestColour(palette: Palette3D, hex: string): string;
```

### `overlaps2D`

```typescript
export declare function overlaps2D(first: Polygon2D, second: Polygon2D, conditions?: Distance[]): boolean;
```

### `packAnatomy`

```typescript
export declare function packAnatomy(plan: CompiledSectors, pictures?: Record<string, string>, kits?: Blueprint[]): { entries: { id: string; groups: { material: string; positions: number[]; normals: number[]; uv: number[]; parts: { tag: "detail" | "structural"; first: number; count: number; }[]; }[]; moving: boolean; }[]; bodies: { id: string; fadeable: boolean; shapes: { shape: 'hull'; layer: 'world'; points3D: { x: number; y: number; z: number; }[]; }[]; }[]; shell: import("../../surfaces/types.ts").SurfaceSpan3D[]; readonly anatomy: Uint8Array<ArrayBuffer>; };
```

### `prepareAsset`

```typescript
export declare function prepareAsset<Options extends { class: keyof typeof sizes; }>(cwd: string, value: Options): string; export declare function prepareAsset(cwd: string, value: unknown, browser?: OpenBrowser): string | Promise<string>;
```

### `prepareSound`

```typescript
export declare function prepareSound(cwd: string, value: unknown, decodeAudio?: DecodeAudio): Promise<string>;
```

### `primitive`

```typescript
export declare function primitive({ shape, size3D, profile, thickness, count, segments }: Primitive): Face[];
```

### `readModel`

```typescript
export declare function readModel(asset: Manifest['assets'][number], bytes: Uint8Array): { ok: true; value: Model; } | { ok: false; problems: import("@automataframework/core").Problem[]; } | { ok: true; value: { source: { [x: string]: unknown; asset: { version: string; }; extensionsRequired: string[]; buffers: { byteLength: number; uri?: string | undefined; }[]; bufferViews: { buffer: number; byteOffset: number; byteLength: number; byteStride?: number | undefined; extensions?: Record<string, unknown> | undefined; }[]; accessors: { [x: string]: unknown; bufferView: number; byteOffset: number; count: number; type: "MAT4" | "SCALAR" | "VEC2" | "VEC3" | "VEC4"; componentType: number; normalized: boolean; sparse?: undefined; }[]; meshes: { primitives: { [x: string]: unknown; attributes: Record<string, number>; targets?: Record<string, number>[] | undefined; indices?: number | undefined; mode: number; material?: number | undefined; extensions?: Record<string, unknown> | undefined; }[]; extras?: unknown; }[]; nodes: { [x: string]: unknown; mesh?: number | undefined; skin?: number | undefined; children: number[]; translation?: [number, number, number] | undefined; rotation?: [number, number, number, number] | undefined; scale?: [number, number, number] | undefined; matrix?: number[] | undefined; }[]; scenes: { nodes: number[]; }[]; scene?: number | undefined; skins: { [x: string]: unknown; joints: number[]; inverseBindMatrices?: number | undefined; }[]; animations: { [x: string]: unknown; channels: { [x: string]: unknown; sampler: number; target: { [x: string]: unknown; path: string; node?: number | undefined; }; }[]; samplers: { [x: string]: unknown; input: number; output: number; }[]; }[]; materials: { [x: string]: unknown; normalTexture?: { index: number; } | undefined; occlusionTexture?: { index: number; } | undefined; pbrMetallicRoughness?: { metallicRoughnessTexture?: { index: number; } | undefined; baseColorFactor?: [number, number, number, number] | undefined; baseColorTexture?: { index: number; texCoord: number; extensions?: Record<string, unknown> | undefined; } | undefined; } | undefined; }[]; textures: { source: number; sampler?: number | undefined; }[]; samplers: { wrapS: 10497 | 33071 | 33648; wrapT: 10497 | 33071 | 33648; }[]; images: { uri?: string | undefined; mimeType?: string | undefined; bufferView?: number | undefined; }[]; }; accessor: (slot: number) => number[]; views: Uint8Array<ArrayBufferLike>[]; splats: Splats[]; }; };
```

### `readPalette3D`

```typescript
export declare function readPalette3D(input: unknown, file?: string): Result<Palette3D>;
```

### `readWav`

```typescript
export declare function readWav(bytes: Uint8Array): AudioSamples;
```

### `resurrect64`

```typescript
resurrect64: readonly string[]
```

### `sampleMaterial`

```typescript
export declare function sampleMaterial(name: string, condition: 'pristine' | 'weathered' | 'worn', u: number, v: number): { id: number; roughness: number; bump: number; glow: number; transparent: boolean; wear: 0 | 1 | 2; colour: number[]; metallic: number; };
```

### `sectors`

```typescript
export declare function sectors(data: SectorsPlan): { format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "sectors3D"; palette?: string | undefined; seed: number; bake?: { tintedShadows?: boolean | undefined; cornerOcclusion?: boolean | undefined; coplanarCull?: boolean | undefined; } | undefined; navigationMesh?: boolean | undefined; start: string; reach: string[]; sectors: { id: string; reverb?: string | undefined; region: string; use: "interior" | "outside" | "roofed"; components?: { foliage3D?: { model: string; density: number; seed: number; sway: number; } | undefined; navigation3D?: number | "blocked" | "walkable" | undefined; navigationLink3D?: { from3D: [number, number, number]; to3D: [number, number, number]; type: "climb" | "jump" | "ladder" | "portal"; cost: number; } | undefined; navigationObstacle3D?: { radius: number; } | undefined; } | undefined; walkable: boolean; loop2D: [number, number][]; holes2D?: [number, number][][] | undefined; floor: number; ceiling: number; floorSlope2D?: [number, number] | undefined; ceilingSlope2D?: [number, number] | undefined; surfaces: { floor: { material: string; condition?: "pristine" | "weathered" | "worn" | undefined; }; ceiling?: { material: string; condition?: "pristine" | "weathered" | "worn" | undefined; } | undefined; walls: { material: string; condition?: "pristine" | "weathered" | "worn" | undefined; fade?: boolean | undefined; }; }; }[]; openings: { id: string; from: string; to: string; kind: "door" | "open" | "partition" | "step" | "window"; a2D: [number, number]; b2D: [number, number]; sill?: number | undefined; height: number; fade?: boolean | undefined; }[]; anatomy?: { id: string; kit: string; on: string; parameters?: Record<string, string | number | boolean> | undefined; }[] | undefined; assets?: { id: string; components?: { fracture3D?: { cells: number; seed: number; inside: string; } | undefined; } | undefined; asset: string; moving?: boolean | undefined; sector: string; position2D: [number, number]; position3D?: [number, number, number] | undefined; camera?: "props" | "world" | null | undefined; turn?: number | undefined; class?: "foliage" | "prop" | "prop-large" | "prop-small" | "soft" | "structure" | "tree" | undefined; surface?: "mesh" | "splat" | undefined; }[] | undefined; splats?: { id: string; on: string; radius: number; count: number; kind: "bush" | "canopy" | "cloud" | "ivy" | "mist" | "moss" | "vista"; target3D?: [number, number, number] | undefined; }[] | undefined; decals?: { id: string; picture: string; turn?: number | undefined; on: string; at2D: [number, number]; size2D: [number, number]; }[] | undefined; stations?: { id: string; position3D: [number, number, number]; lookAt3D: [number, number, number]; lens: number; }[] | undefined; };
```

### `sectorsKinds`

```typescript
sectorsKinds: { sectors3D: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"sectors3D">; palette: z.ZodOptional<z.ZodString>; seed: z.ZodInt; bake: z.ZodOptional<z.ZodObject<{ tintedShadows: z.ZodOptional<z.ZodBoolean>; cornerOcclusion: z.ZodOptional<z.ZodBoolean>; coplanarCull: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; navigationMesh: z.ZodOptional<z.ZodBoolean>; start: z.ZodString; reach: z.ZodArray<z.ZodString>; sectors: z.ZodArray<z.ZodObject<{ id: z.ZodString; reverb: z.ZodOptional<z.ZodString>; region: z.ZodString; use: z.ZodEnum<{ interior: "interior"; outside: "outside"; roofed: "roofed"; }>; components: z.ZodOptional<z.ZodObject<{ foliage3D: z.ZodOptional<z.ZodObject<{ model: z.ZodString; density: z.ZodNumber; seed: z.ZodInt; sway: z.ZodDefault<z.ZodNumber>; }, z.core.$strict>>; navigation3D: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ blocked: "blocked"; walkable: "walkable"; }>, z.ZodNumber]>>; navigationLink3D: z.ZodOptional<z.ZodObject<{ from3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; to3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; type: z.ZodEnum<{ climb: "climb"; jump: "jump"; ladder: "ladder"; portal: "portal"; }>; cost: z.ZodNumber; }, z.core.$strict>>; navigationObstacle3D: z.ZodOptional<z.ZodObject<{ radius: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>>; walkable: z.ZodBoolean; loop2D: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; holes2D: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>>; floor: z.ZodNumber; ceiling: z.ZodNumber; floorSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; ceilingSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; surfaces: z.ZodObject<{ floor: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>; ceiling: z.ZodOptional<z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>>; walls: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>; }, z.core.$strict>; }, z.core.$strict>>; openings: z.ZodArray<z.ZodObject<{ id: z.ZodString; from: z.ZodString; to: z.ZodString; kind: z.ZodEnum<{ door: "door"; open: "open"; partition: "partition"; step: "step"; window: "window"; }>; a2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; b2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; sill: z.ZodOptional<z.ZodNumber>; height: z.ZodNumber; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; anatomy: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; kit: z.ZodString; on: z.ZodString; parameters: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>; }, z.core.$strict>>>; assets: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; components: z.ZodOptional<z.ZodObject<{ fracture3D: z.ZodOptional<z.ZodObject<{ cells: z.ZodInt; seed: z.ZodInt; inside: z.ZodString; }, z.core.$strict>>; }, z.core.$strict>>; asset: z.ZodString; moving: z.ZodOptional<z.ZodBoolean>; sector: z.ZodString; position2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; position3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; camera: z.ZodOptional<z.ZodNullable<z.ZodEnum<{ props: "props"; world: "world"; }>>>; turn: z.ZodOptional<z.ZodNumber>; class: z.ZodOptional<z.ZodEnum<{ foliage: "foliage"; prop: "prop"; "prop-large": "prop-large"; "prop-small": "prop-small"; soft: "soft"; structure: "structure"; tree: "tree"; }>>; surface: z.ZodOptional<z.ZodEnum<{ mesh: "mesh"; splat: "splat"; }>>; }, z.core.$strict>>>; splats: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; on: z.ZodString; radius: z.ZodNumber; count: z.ZodInt; kind: z.ZodEnum<{ bush: "bush"; canopy: "canopy"; cloud: "cloud"; ivy: "ivy"; mist: "mist"; moss: "moss"; vista: "vista"; }>; target3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; }, z.core.$strict>>>; decals: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; picture: z.ZodString; turn: z.ZodOptional<z.ZodNumber>; on: z.ZodString; at2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; size2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; }, z.core.$strict>>>; stations: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; position3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lookAt3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lens: z.ZodNumber; }, z.core.$strict>>>; }, z.core.$strict>; }
```

### `sectorsSchema`

```typescript
sectorsSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"sectors3D">; palette: z.ZodOptional<z.ZodString>; seed: z.ZodInt; bake: z.ZodOptional<z.ZodObject<{ tintedShadows: z.ZodOptional<z.ZodBoolean>; cornerOcclusion: z.ZodOptional<z.ZodBoolean>; coplanarCull: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; navigationMesh: z.ZodOptional<z.ZodBoolean>; start: z.ZodString; reach: z.ZodArray<z.ZodString>; sectors: z.ZodArray<z.ZodObject<{ id: z.ZodString; reverb: z.ZodOptional<z.ZodString>; region: z.ZodString; use: z.ZodEnum<{ interior: "interior"; outside: "outside"; roofed: "roofed"; }>; components: z.ZodOptional<z.ZodObject<{ foliage3D: z.ZodOptional<z.ZodObject<{ model: z.ZodString; density: z.ZodNumber; seed: z.ZodInt; sway: z.ZodDefault<z.ZodNumber>; }, z.core.$strict>>; navigation3D: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ blocked: "blocked"; walkable: "walkable"; }>, z.ZodNumber]>>; navigationLink3D: z.ZodOptional<z.ZodObject<{ from3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; to3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; type: z.ZodEnum<{ climb: "climb"; jump: "jump"; ladder: "ladder"; portal: "portal"; }>; cost: z.ZodNumber; }, z.core.$strict>>; navigationObstacle3D: z.ZodOptional<z.ZodObject<{ radius: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>>; walkable: z.ZodBoolean; loop2D: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; holes2D: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>>; floor: z.ZodNumber; ceiling: z.ZodNumber; floorSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; ceilingSlope2D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; surfaces: z.ZodObject<{ floor: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>; ceiling: z.ZodOptional<z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; }, z.core.$strict>>; walls: z.ZodObject<{ material: z.ZodString; condition: z.ZodOptional<z.ZodEnum<{ pristine: "pristine"; weathered: "weathered"; worn: "worn"; }>>; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>; }, z.core.$strict>; }, z.core.$strict>>; openings: z.ZodArray<z.ZodObject<{ id: z.ZodString; from: z.ZodString; to: z.ZodString; kind: z.ZodEnum<{ door: "door"; open: "open"; partition: "partition"; step: "step"; window: "window"; }>; a2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; b2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; sill: z.ZodOptional<z.ZodNumber>; height: z.ZodNumber; fade: z.ZodOptional<z.ZodBoolean>; }, z.core.$strict>>; anatomy: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; kit: z.ZodString; on: z.ZodString; parameters: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>; }, z.core.$strict>>>; assets: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; components: z.ZodOptional<z.ZodObject<{ fracture3D: z.ZodOptional<z.ZodObject<{ cells: z.ZodInt; seed: z.ZodInt; inside: z.ZodString; }, z.core.$strict>>; }, z.core.$strict>>; asset: z.ZodString; moving: z.ZodOptional<z.ZodBoolean>; sector: z.ZodString; position2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; position3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; camera: z.ZodOptional<z.ZodNullable<z.ZodEnum<{ props: "props"; world: "world"; }>>>; turn: z.ZodOptional<z.ZodNumber>; class: z.ZodOptional<z.ZodEnum<{ foliage: "foliage"; prop: "prop"; "prop-large": "prop-large"; "prop-small": "prop-small"; soft: "soft"; structure: "structure"; tree: "tree"; }>>; surface: z.ZodOptional<z.ZodEnum<{ mesh: "mesh"; splat: "splat"; }>>; }, z.core.$strict>>>; splats: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; on: z.ZodString; radius: z.ZodNumber; count: z.ZodInt; kind: z.ZodEnum<{ bush: "bush"; canopy: "canopy"; cloud: "cloud"; ivy: "ivy"; mist: "mist"; moss: "moss"; vista: "vista"; }>; target3D: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>; }, z.core.$strict>>>; decals: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; picture: z.ZodString; turn: z.ZodOptional<z.ZodNumber>; on: z.ZodString; at2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; size2D: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>; }, z.core.$strict>>>; stations: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; position3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lookAt3D: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>; lens: z.ZodNumber; }, z.core.$strict>>>; }, z.core.$strict>
```

### `shapes`

```typescript
shapes: readonly ['box', 'beveledBox', 'frame', 'panelWithHole', 'lathe', 'ring', 'tube', 'prism', 'wedge', 'louverBank', 'fasteners']
```

### `signedArea2D`

```typescript
export declare function signedArea2D(loop: Point2D[]): number;
```

### `skyAt`

```typescript
export declare function skyAt(cast: Occlusion, position3D: Vector3D, portals?: readonly Window3D[]): { sky: number; bentNormals: number[]; };
```

### `surfaceSpans`

```typescript
export declare function surfaceSpans(plan: CompiledSectors): { owners: Record<string, number>; spans: SurfaceSpan3D[]; };
```

### `triangulate2D`

```typescript
export declare function triangulate2D({ loop2D, holes2D }: Polygon2D): Triangle2D[];
```

### `typescriptBaker`

```typescript
typescriptBaker: LightBaker
```

### `unwrapLightmaps`

```typescript
export declare function unwrapLightmaps(spans: Span[], far?: readonly string[]): { atlases: { region: string; density: number; size: number; charts: { id: string; x: number; y: number; width: number; height: number; lightmapUV: number[]; }[]; }[]; notices: string[]; };
```

### `uvCoverage`

```typescript
export declare function uvCoverage({ width, height }: Pick<Picture, 'width' | 'height'>, meshes: readonly Surface[]): Uint8Array<ArrayBuffer>;
```

### `validatePlacements`

```typescript
export declare function validatePlacements(cwd: string, plan: Pick<SectorsPlan, 'assets' | 'sectors'>): { assets: ({ id: string; components?: { fracture3D?: { cells: number; seed: number; inside: string; } | undefined; } | undefined; asset: string; moving?: boolean | undefined; sector: string; position2D: [number, number]; position3D?: [number, number, number] | undefined; camera?: "props" | "world" | null | undefined; turn?: number | undefined; class?: "foliage" | "prop" | "prop-large" | "prop-small" | "soft" | "structure" | "tree" | undefined; surface?: "mesh" | "splat" | undefined; } & { position3D: [number, number, number]; camera: "props" | "world" | null; class: "foliage" | "prop" | "prop-large" | "prop-small" | "soft" | "structure" | "tree"; })[]; bodies: { id: string; fadeable: boolean; shapes: ReturnType<typeof placeModel3D>['shapes']; }[]; geometry: Float32Array<ArrayBufferLike>[]; sources: { path: string; sha256: string; }[]; };
```

### `winding2D`

```typescript
export declare function winding2D(loop: Point2D[]): "ccw" | "cw";
```

### `writePng`

```typescript
export declare function writePng(image: Picture | IndexedPicture, alpha?: boolean): Uint8Array;
```
