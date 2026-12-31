# tools

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/tools`

### `AdapterContext`

```typescript
export type AdapterContext = { http(request: Request): Promise<Response>; download(url: string): Promise<Uint8Array>; run(command: readonly string[], standardInput: string): Promise<{ code: number; output: string; }>; wait(milliseconds: number): Promise<void>; now(): Date; secret(name: string): string; setting(name: string): Json | undefined; charge(usd: number): void; checkpoint(taskId: string): void; say(line: string): void; readonly signal: AbortSignal; };
```

### `AssetAdapter`

```typescript
export type AssetAdapter = { readonly name: string; readonly label: string; readonly capabilities: readonly AssetCapability[]; readonly authMode: AuthMode; readonly source: 'stock' | 'generated'; readonly hosts: readonly string[]; readonly secrets?: readonly string[]; estimateCost?(brief: AssetBrief, options: GenerateOptions, context: Pick<AdapterContext, 'setting'>): number; search?(brief: AssetBrief, query: { words: string; limit: number; }, context: AdapterContext): Promise<readonly AssetCandidate[]>; generate(brief: AssetBrief, options: GenerateOptions, context: AdapterContext): Promise<AssetResult>; };
```

### `AssetBrief`

```typescript
export type AssetBrief = { readonly id: string; readonly capability: AssetCapability; readonly subject: string; readonly prompt: string; readonly outputs: readonly AssetOutput[]; readonly must: readonly string[]; readonly mustNot: readonly string[]; readonly size: Readonly<Record<string, number | string>>; readonly budget: Readonly<Record<string, number>>; readonly request: { readonly language?: string; readonly manner?: string; readonly loop?: boolean; readonly tiling?: boolean; readonly seconds?: number; readonly longest?: number; readonly frames?: number; }; };
```

### `AssetCandidate`

```typescript
export type AssetCandidate = { readonly id: string; readonly title: string; readonly sourceUrl: string; readonly license: string; readonly detail?: string; };
```

### `AssetCapability`

```typescript
export type AssetCapability = (typeof capabilities)[number];
```

### `AssetFile`

```typescript
export type AssetFile = { readonly class: string; readonly name: string; readonly bytes: Uint8Array; };
```

### `AssetInput`

```typescript
export type AssetInput = { readonly path: string; readonly bytes: Uint8Array; };
```

### `AssetOutput`

```typescript
export type AssetOutput = { readonly class: string; readonly file: string; };
```

### `AssetResult`

```typescript
export type AssetResult = { readonly files: readonly AssetFile[]; readonly provenance: Provenance; };
```

### `AssetSettings`

```typescript
export type AssetSettings = z.output<ReturnType<typeof assetSettingsKind>['schema']>;
```

### `AuthMode`

```typescript
export type AuthMode = 'none' | 'api-key' | 'subscription-cli' | 'mcp' | 'local' | 'custom';
```

### `BuildStep`

```typescript
export type BuildStep = { readonly name: string; readonly watch: readonly string[]; readonly outputs: readonly string[]; run(changed: readonly string[], context: ToolContext): Promise<ToolResult>; };
```

### `Command`

```typescript
export type Command = { name: string; tool: string; summary: string; input: z.ZodObject; run(input: never, io: Io): Promise<Result<unknown>>; };
```

### `ExportBuild`

```typescript
export type ExportBuild = { readonly folder: string; readonly files: readonly ExportFile[]; readonly contentHash: string; };
```

### `ExportFile`

```typescript
export type ExportFile = { readonly path: string; readonly bytes: number; readonly sha256: Sha256; };
```

### `ExportLimits`

```typescript
export type ExportLimits = { readonly files?: number; readonly totalMegabytes?: number; readonly fileMegabytes?: number; readonly pathCharacters?: number; readonly triangles?: number; readonly splats?: number; readonly gpuMegabytes?: number; readonly textureMegabytes?: number; readonly source?: { readonly url: string; readonly date: string; }; };
```

### `ExportPackage`

```typescript
export type ExportPackage = ExportFile;
```

### `ExportProject`

```typescript
export type ExportProject = ProjectView & { readonly contentHash: string; readonly extensions?: { index: string; omit(path: string): boolean; stripped: readonly string[]; }; readonly folder: string; readonly id: string; readonly name: string; readonly version: string; };
```

### `ExportSettings`

```typescript
export type ExportSettings = { format: 1; id: string; uid?: ResourceUID | undefined; kind: 'export'; targets: Readonly<Record<string, { enabled: boolean; limits?: z.output<typeof limits> | undefined; settings?: Json | undefined; tags?: readonly string[] | undefined; }>>; };
```

### `ExportTarget`

```typescript
export type ExportTarget<Settings = unknown> = { readonly id: ExportTargetId; readonly label: string; readonly settings: z.ZodType<Settings>; readonly limits: ExportLimits; readonly tags: readonly string[]; readonly host: string; validate(project: ExportProject, settings: Settings): Promise<readonly ContentProblem[]>; build(project: ExportProject, settings: Settings, io: ToolContext): Promise<ExportBuild>; package(build: ExportBuild, settings: Settings, io: ToolContext): Promise<ExportPackage>; publish?(made: ExportPackage, settings: Settings, io: ToolContext): Promise<{ url?: string; }>; };
```

### `ExportTargetId`

```typescript
export type ExportTargetId = 'web' | 'itch' | 'ruken' | 'wavedash' | 'desktop' | 'mobile' | (string & {});
```

### `ExtensionManifest`

```typescript
export type ExtensionManifest = DeepReadonly<Omit<Description, 'inspectorActions'>> & { readonly inspectorActions?: readonly InspectorAction[] | undefined; };
```

### `GenerateOptions`

```typescript
export type GenerateOptions = { readonly model?: string; readonly seed: number; readonly inputs: readonly AssetInput[]; readonly rig?: boolean; readonly remesh?: number; readonly pick?: string; readonly resume?: string; };
```

### `InspectorAction`

```typescript
export type InspectorAction = FieldAction & { on: string; };
```

### `Io`

```typescript
export type Io = { cwd: string; env: Record<string, string | undefined>; say(line: string): void; colour?: boolean; command?(name: string): ((input: unknown) => Promise<Result<unknown>>) | undefined; outside?: Outside; browser?(): Promise<Page>; };
```

### `PixelArtSettings`

```typescript
export type PixelArtSettings = NonNullable<AssetSettings['pixelArt']>;
```

### `PlaytestHazard`

```typescript
export type PlaytestHazard = PlaytestPlace & { id: string; radius: number; visible?: boolean; };
```

### `PlaytestPlace`

```typescript
export type PlaytestPlace = { position2D: Vector2D; position3D?: Vector3D; };
```

### `PlaytestProbe`

```typescript
export type PlaytestProbe<GameState = unknown> = { progress?(snapshot: PlaytestSnapshot<GameState>, player: number): number; vitality?(snapshot: PlaytestSnapshot<GameState>, player: number): number; reward?(snapshot: PlaytestSnapshot<GameState>, player: number): number; place?(snapshot: PlaytestSnapshot<GameState>, player: number): PlaytestPlace; hazards?(snapshot: PlaytestSnapshot<GameState>): readonly PlaytestHazard[]; risks?(snapshot: PlaytestSnapshot<GameState>): readonly PlaytestPlace[]; view2D?(snapshot: PlaytestSnapshot<GameState>, player: number): { left: number; top: number; right: number; bottom: number; }; evasive?: readonly string[]; thresholds?: Partial<PlaytestThresholds>; };
```

### `PlaytestSnapshot`

```typescript
export type PlaytestSnapshot<GameState = unknown> = { tick: number; seed: number; outcome: 'win' | 'lose' | null; game: GameState; shared?: Record<string, unknown>; };
```

### `Provenance`

```typescript
export type Provenance = { readonly provider: string; readonly model: string | null; readonly sourceUrl: string | null; readonly license: string; readonly prompt: string | null; readonly seed: number | null; readonly costUsd: number; };
```

### `ToolCommand`

```typescript
export type ToolCommand<Input extends z.ZodObject = z.ZodObject> = { readonly name: string; readonly tool: string; readonly summary: string; readonly input: Input; run(input: z.output<Input>, context: ToolContext): Promise<ToolResult>; };
```

### `ToolContext`

```typescript
export type ToolContext = { readonly folder: string; readonly environment: Readonly<Record<string, string | undefined>>; say(line: string): void; readonly signal: AbortSignal; };
```

### `ToolModule`

```typescript
export type ToolModule = { readonly name: string; readonly commands?: readonly ToolCommand[]; readonly kinds?: readonly ContentKind[]; readonly checks?: readonly ((project: ProjectView) => readonly ContentProblem[])[]; readonly targets?: readonly ExportTarget[]; readonly skills?: readonly string[]; readonly adapters?: readonly AssetAdapter[]; readonly builds?: readonly BuildStep[]; };
```

### `ToolResult`

```typescript
export type ToolResult = { ok: boolean; data?: Json; files?: readonly string[]; };
```

### `assetSettings`

```typescript
assetSettings: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "assetSettings"; sha256?: string | undefined; class?: string | undefined; pixelArt?: { maxColours: number; palette?: string | undefined; cell?: number | undefined; origin: "ai" | "hand" | "photo" | "unknown"; rawSha256?: string | undefined; originSign?: string | undefined; } | undefined; images?: Record<string, { pixelArt?: { maxColours: number; palette?: string | undefined; cell?: number | undefined; origin: "ai" | "hand" | "photo" | "unknown"; rawSha256?: string | undefined; originSign?: string | undefined; } | undefined; }> | undefined; up?: "y" | "z" | undefined; units?: "cm" | "m" | undefined; height?: number | undefined; longest?: number | undefined; scale?: number | undefined; pivot3D?: { x: number; y: number; z: number; } | undefined; camera?: "props" | "world" | undefined; materials?: Record<string, { material: string; }> | undefined; meshes?: Record<string, { hidden?: boolean | undefined; collider?: "box" | "hull" | "mesh" | "none" | undefined; tags?: string[] | undefined; }> | undefined; clips?: Record<string, { clip: string; }> | undefined; boneMap?: Record<string, string> | undefined; levels?: { near?: number | undefined; middle?: number | undefined; } | undefined; budget?: { triangles?: number | undefined; splats?: number | undefined; textureMegabytes?: number | undefined; gpuMegabytes?: number | undefined; bytes?: number | undefined; } | undefined; import?: Record<string, import("zod").JSONType> | undefined; }>
```

### `check`

```typescript
checkProject: typeof check
```

### `defineAssetAdapter`

```typescript
export declare function defineAssetAdapter(adapter: AssetAdapter): AssetAdapter;
```

### `defineTools`

```typescript
export declare function defineTools(options: Config): Config;
```

### `exportGame`

```typescript
exportProject: typeof exportGame
```

### `exportKind`

```typescript
exportKind: import("@automataframework/core").ContentKind<ExportSettings>
```

### `extensionKind`

```typescript
extensionKind: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "extension"; label: string; version: string; framework: string; needs?: string[] | undefined; files: { module?: string | undefined; editor?: string | undefined; tools?: string | undefined; kinds?: string[] | undefined; skills?: string[] | undefined; }; offers: { kinds?: string[] | undefined; components?: string[] | undefined; actions?: string[] | undefined; effects?: string[] | undefined; nodes?: string[] | undefined; shaders?: string[] | undefined; deformers?: string[] | undefined; commands?: string[] | undefined; state?: string[] | undefined; }; targets?: Record<string, "refuse" | "strip"> | undefined; flags?: { id: string; label: string; help?: string | undefined; default: boolean; }[] | undefined; inspectorActions?: InspectorAction[] | undefined; monitors?: { id: string; label: string; type: "graph" | "table"; unit?: "centimetre" | "count" | "decibel" | "degree" | "degreePerSecond" | "frame" | "hertz" | "hour" | "kelvin" | "kilogram" | "lumen" | "lux" | "megabyte" | "metre" | "metrePerSecond" | "metrePerSecondSquared" | "millimetre" | "millisecond" | "newton" | "perSecond" | "percent" | "pixel" | "pixelPerSecond" | "pixelPerSecondSquared" | "second" | "share" | "stop" | "tick" | "tile" | undefined; }[] | undefined; }>
```

### `findKeys`

```typescript
export declare function findKeys(text: string): { line: number; kind: string; }[];
```

### `gate`

```typescript
export declare function gate(cwd: string, request?: BakeRequest, configured?: Awaited<ReturnType<typeof configuration>>): Promise<Gate>;
```

### `link`

```typescript
link: { summary: string; input: z.ZodObject<{}, z.core.$strip>; run: (_input: object, io: Io) => Promise<{ ok: true; value: null; } | { ok: false; problems: import("@automataframework/core").Problem[]; }>; }
```

### `liveContent`

```typescript
export declare function liveContent(root?: string, kinds?: ProjectKinds): Promise<SyncPort>;
```

### `loadCommands`

```typescript
export declare function loadCommands(cwd: string): Promise<Command[]>;
```

### `main`

```typescript
export declare function main(args: string[], io: Io): Promise<number>;
```

### `nodeFolder`

```typescript
export declare function nodeFolder(path: string): FolderFiles;
```

### `scanFolder`

```typescript
export declare function scanFolder(root: string, dir?: string): KeyHit[];
```

### `socketPort`

```typescript
export declare function socketPort(socket: WebSocket, guard?: RemoteGuard): RemotePort;
```

## `@automataframework/tools/sync`

### `ExtensionManifest`

```typescript
export type ExtensionManifest = DeepReadonly<Omit<Description, 'inspectorActions'>> & { readonly inspectorActions?: readonly InspectorAction[] | undefined; };
```

### `FolderEntry`

```typescript
export type FolderEntry = { readonly path: string; readonly bytes: number; readonly changed: number; };
```

### `FolderFiles`

```typescript
export type FolderFiles = { list(folder: string): Promise<readonly FolderEntry[]>; read(path: string): Promise<Uint8Array>; writeWhole(path: string, bytes: Uint8Array): Promise<void>; remove(path: string): Promise<void>; watch(listener: (paths: readonly string[]) => void): () => void; };
```

### `InspectorAction`

```typescript
export type InspectorAction = FieldAction & { on: string; };
```

### `extensionIndex`

```typescript
export declare function extensionIndex(on: Enabled): Result<string>;
```

### `extensionKind`

```typescript
extensionKind: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "extension"; label: string; version: string; framework: string; needs?: string[] | undefined; files: { module?: string | undefined; editor?: string | undefined; tools?: string | undefined; kinds?: string[] | undefined; skills?: string[] | undefined; }; offers: { kinds?: string[] | undefined; components?: string[] | undefined; actions?: string[] | undefined; effects?: string[] | undefined; nodes?: string[] | undefined; shaders?: string[] | undefined; deformers?: string[] | undefined; commands?: string[] | undefined; state?: string[] | undefined; }; targets?: Record<string, "refuse" | "strip"> | undefined; flags?: { id: string; label: string; help?: string | undefined; default: boolean; }[] | undefined; inspectorActions?: InspectorAction[] | undefined; monitors?: { id: string; label: string; type: "graph" | "table"; unit?: "centimetre" | "count" | "decibel" | "degree" | "degreePerSecond" | "frame" | "hertz" | "hour" | "kelvin" | "kilogram" | "lumen" | "lux" | "megabyte" | "metre" | "metrePerSecond" | "metrePerSecondSquared" | "millimetre" | "millisecond" | "newton" | "perSecond" | "percent" | "pixel" | "pixelPerSecond" | "pixelPerSecondSquared" | "second" | "share" | "stop" | "tick" | "tile" | undefined; }[] | undefined; }>
```

### `folderSync`

```typescript
export declare function folderSync(folder: FolderFiles, kinds: ProjectKinds): Promise<SyncPort>;
```

### `memoryFolder`

```typescript
export declare function memoryFolder(files?: Readonly<Record<string, Uint8Array>>): FolderFiles & { readonly writes: number; stopAfter(count: number): void; };
```

### `packZip`

```typescript
export declare function packZip(files: FolderFiles, folder: string): Promise<Uint8Array>;
```
