# core

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/core`

### `Action`

```typescript
export type Action = { id: string; label: string; kind: 'button' | 'stick'; axis?: StickAxis; keys: string[]; pad: string[]; mouse?: string[]; canTap?: boolean; touch?: boolean; };
```

### `ActionCall`

```typescript
export type ActionCall = { readonly rule?: RuleEvent<unknown>; readonly player?: number; readonly subject?: Subject; readonly own: Record<string, number | boolean | string>; };
```

### `AnimationFile2D`

```typescript
export type AnimationFile2D = DeepReadonly<z.infer<typeof schema2D>>;
```

### `AnimationFile3D`

```typescript
export type AnimationFile3D = DeepReadonly<z.infer<typeof schema3D>>;
```

### `AnimationLayer`

```typescript
export type AnimationLayer = DeepReadonly<Omit<z.infer<ReturnType<typeof layer3D>>, 'joints'>>;
```

### `AnimationParameters`

```typescript
export type AnimationParameters = Readonly<z.infer<typeof parameters>>;
```

### `Applied`

```typescript
export type Applied = { ok: true; files: ContentFiles; changed: readonly string[]; ops: readonly AtomicOp[]; } | Refused;
```

### `Ask`

```typescript
export type Ask = QueuedTrack | { tick?: number; id: string; options: SoundOptions; };
```

### `AssetProgress`

```typescript
export type AssetProgress = { readonly group: string; readonly loaded: number; readonly total: number; readonly bytesLoaded: number; readonly bytesTotal: number | undefined; };
```

### `AssetServer`

```typescript
export type AssetServer = { add(loader: Loader): void; load<Value>(id: string): Handle<Value>; locate(find: (uid: ResourceUID) => Promise<string | undefined>): void; state(handle: Handle<unknown>): AssetState; get<Value>(handle: Handle<Value>): Value; ready<Value>(handle: Handle<Value>): Promise<Value>; onProgress(listener: (progress: AssetProgress) => void): () => void; loadGroup<Group extends Record<string, Handle<unknown>>>(name: string, group: Group): Promise<LoadedGroup<Group>>; release(handle: Handle<unknown>): void; destroy(): void; };
```

### `AssetSettings`

```typescript
export type AssetSettings = z.output<ReturnType<typeof assetSettingsKind>['schema']>;
```

### `AssetState`

```typescript
export type AssetState = 'waiting' | 'loading' | 'ready' | 'failed';
```

### `AtomStore`

```typescript
export type AtomStore<Value> = ReadableStore<Value> & { set(next: Value): void; };
```

### `AtomicOp`

```typescript
export type AtomicOp = { op: 'set'; file: string; path: ContentPath; from?: Json; to?: Json; } | { op: 'insert'; file: string; path: ContentPath; value: Json; after: string | null; } | { op: 'remove'; file: string; path: ContentPath; value: Json; after: string | null; } | { op: 'move'; file: string; path: ContentPath; id: string; from: string | null; to: string | null; } | { op: 'setCells'; file: string; path: ContentPath; cells: readonly { index: number; from: number; to: number; }[]; } | { op: 'createFile'; file: string; value: Json; } | { op: 'deleteFile'; file: string; value: Json; } | { op: 'renameFile'; file: string; to: string; };
```

### `AudioBusEffect`

```typescript
export type AudioBusEffect = z.infer<typeof effect>;
```

### `AudioBusLayout`

```typescript
export type AudioBusLayout = Omit<z.infer<typeof schema>, 'buses'> & { buses: readonly Bus[]; };
```

### `Billboard`

```typescript
export type Billboard = 'free' | 'y' | 'camera';
```

### `Bindings`

```typescript
export type Bindings = { keys: Record<string, string[]>; pad: Record<string, string[]>; mouse?: Record<string, string[]>; tap: string[]; early?: Record<string, number>; };
```

### `BlendSpace`

```typescript
export type BlendSpace = Omit<z.infer<typeof space>, 'points'> & { points: readonly z.infer<typeof point>[]; };
```

### `BuiltEngine`

```typescript
export type BuiltEngine = { readonly plan: EnginePlan; readonly content: ContentSet; };
```

### `CameraRig`

```typescript
export type CameraRig<Request, Pose, State = shots.RigState<Request, Pose>, Inputs extends unknown[] = []> = { state: State; shots: shots.ShotStack<Request>; resolve(simulation: Simulation, ...inputs: Inputs): Pose; current(simulation: Simulation | SimulationView): Pose | undefined; };
```

### `CameraRigAdapter`

```typescript
export type CameraRigAdapter<Request, Pose> = shots.RigAdapter<Simulation, Request, Pose>;
```

### `CameraShakeSample`

```typescript
export type CameraShakeSample = { across: number; up: number; roll: number; kick2D: Vector2D; amount: number; };
```

### `CameraShakeSettings`

```typescript
export type CameraShakeSettings = { decayPerSecond: number; noiseSpeed: number; kickTicks: number; };
```

### `CameraShakeState`

```typescript
export type CameraShakeState = { trauma: number; tick: number; seed: number; kick2D: Vector2D; kickTick: number; };
```

### `CapturePort`

```typescript
export type CapturePort = { picture(): Promise<Blob>; frame(): Promise<Uint8Array>; };
```

### `CardFrame2D`

```typescript
export type CardFrame2D = { front: number; back: number; area: Rectangle; background: string; cards: StageCard2D[]; occluders?: readonly { polygon: readonly { x: number; y: number; }[]; position3D: Vector3D; rotation: number; scale: number; oneWay?: boolean; }[] | undefined; lights: { component: unknown; position3D: Vector3D; }[]; radial?: { strip: RenderType<'texture'>; pixelsPerUnit: number; pixelArt: boolean; softSamples: number; maximumPenumbra: number; lamps: { id: string; position3D: Vector3D; range: number; colour: string; intensity: number; direction3D?: Vector3D; cone?: { inner: number; outer: number; }; plane: number; row: number; radius: number; softness: number; scene: boolean; }[]; }; atmosphere?: string | undefined; filters?: readonly FilterEntry[] | undefined; };
```

### `Change`

```typescript
export type Change = { tick: number; key: string; before: unknown; after: unknown; count: number; };
```

### `Clip2D`

```typescript
export type Clip2D = z.infer<typeof schema>;
```

### `ClipMarker`

```typescript
export type ClipMarker = { entity: Entity; clip: string; marker: string; name: string; data?: Json; };
```

### `CodeMention`

```typescript
export type CodeMention = { readonly file: string; readonly line: number; readonly id: string; };
```

### `Command`

```typescript
export type Command = { name: string; params?: Record<string, string | number | boolean>; };
```

### `Committed`

```typescript
export type Committed = { revision: number; time: string; transaction: Transaction; };
```

### `Condition`

```typescript
export type Condition<GameState = never> = [GameState] extends [never] ? RuleCondition | { id: string; type: 'any' | 'all'; of: readonly Condition[]; } : import('../schedule/system-groups.ts').Condition<GameState>;
```

### `ConditionTrace`

```typescript
export type ConditionTrace = { readonly id: string; readonly passed: boolean; readonly found?: Json; readonly needed?: Json; readonly of?: readonly ConditionTrace[]; };
```

### `Conflict`

```typescript
export type Conflict = { readonly index: number; readonly reason: 'stale-value' | 'missing-target' | 'missing-neighbour' | 'duplicate-id' | 'missing-file' | 'file-exists' | 'missing-blob' | 'too-large' | 'invalid-result'; readonly file: string; readonly path: ContentPath; readonly expected?: Json; readonly found?: Json; readonly problems?: readonly ContentProblem[]; };
```

### `Content`

```typescript
export type Content = { manifest: LoadedManifest; files: Record<string, unknown>; };
```

### `ContentFiles`

```typescript
export type ContentFiles = ReadonlyMap<string, Json>;
```

### `ContentKind`

```typescript
export type ContentKind<Value = unknown> = { readonly name: string; fromLegacy?(file: unknown): unknown; readonly upgrades?: Upgrades; readonly format: number; readonly path: string; readonly schema: ZodType<Value>; validateSet?(files: readonly unknown[], actions: ReadonlyMap<string, { params: ZodType; }>): void; moreReferences?(value: Value): readonly Reference[]; check?(value: Value, project: ProjectView): readonly ContentProblem[]; explain?(issue: core.$ZodIssue, file: unknown): Explanation | readonly Explanation[] | undefined; };
```

### `ContentPath`

```typescript
export type ContentPath = readonly ContentStep[];
```

### `ContentProblem`

```typescript
export type ContentProblem = { file: string; path: ContentPath; message: string; fix: string; replacement?: string; };
```

### `ContentSet`

```typescript
export type ContentSet = { readonly revision: number; readonly hash: string; get<Value>(kind: ContentKind<Value> | Pick<ContentKind, 'name'>, id: string): DeepReadonly<Value>; ids(kind: ContentKind): readonly string[]; };
```

### `ContentStep`

```typescript
export type ContentStep = string | { readonly id: string; } | number;
```

### `Controls`

```typescript
export type Controls = { format: 1 | 2; id: string; actions: Action[]; players: { id?: string; keys?: Record<string, string[]>; }[]; layouts?: Layout[]; touchLook?: TouchLook; aimHelp?: boolean; touchStick?: 'fixed' | 'floating'; };
```

### `Cue`

```typescript
export type Cue = { words: string; sound: string | undefined; side: CueSide | undefined; };
```

### `CueSide`

```typescript
export type CueSide = 'left' | 'right';
```

### `DeepReadonly`

```typescript
export type DeepReadonly<Value> = Value extends Primitive ? Value : Value extends (...parts: never[]) => unknown ? Value : Value extends object ? { readonly [Key in keyof Value]: ReadonlyField<Value[Key]>; } : Value;
```

### `DeliverResult`

```typescript
export type DeliverResult = { how: 'device' | 'handoff'; } | { how: 'refused'; reason: string; };
```

### `DrawSystem`

```typescript
export type DrawSystem = (renderer: Renderer) => void;
```

### `EaseName`

```typescript
export type EaseName = keyof typeof eases;
```

### `Edition`

```typescript
export type Edition = Episodes['editions'][number];
```

### `EditorView2D`

```typescript
export type EditorView2D = { position2D: Vector2D; zoom: number; };
```

### `EffectKey`

```typescript
export type EffectKey<Item> = Key<Item> & { readonly keep: 'every' | 'latest'; };
```

### `Effector2D`

```typescript
export type Effector2D = z.infer<typeof effector2D>;
```

### `Effector3D`

```typescript
export type Effector3D = z.infer<typeof effector3D>;
```

### `EffectorEffect`

```typescript
export type EffectorEffect<VolumeType, Vector> = { readonly name: string; readonly params?: z.ZodType; force?(point: Vector, effector: VolumeType, tick: number): Vector; act?(simulation: Simulation, subject: FoundSubject, effector: VolumeType): void; };
```

### `EffectorShape2D`

```typescript
export type EffectorShape2D = Effector2D['shape'];
```

### `EffectorShape3D`

```typescript
export type EffectorShape3D = Effector3D['shape'];
```

### `EffectorVisit`

```typescript
export type EffectorVisit = { effector: string; subject: Subject; player?: number; };
```

### `Emitter`

```typescript
export type Emitter = Omit<File, 'id' | 'direction' | 'colours'> & { readonly id: string; direction: readonly [number, number, number]; colours: readonly string[]; };
```

### `EmitterTime`

```typescript
export type EmitterTime = { startTick: number; tick: number; tickProgress: number; };
```

### `Engine`

```typescript
export type Engine = { readonly components2D: Readonly<Record<string, ContentKind['schema']>>; add(...modules: readonly Module[]): Engine; systems<GameState = unknown>(systems: Pick<Systems<GameState>, ScheduleName>): Engine; shared(...keys: readonly Registration[]): Engine; traits(...traits: readonly NamedTrait[]): Engine; observers(...observers: readonly Observer<unknown>[]): Engine; player(subject: PlayerSubject): Engine; actions(...actions: readonly GameAction[]): Engine; subjects(...finders: readonly SubjectFinder[]): Engine; kinds(...kinds: readonly ContentKind[]): Engine; versions(...steps: readonly VersionStep[]): Engine; build(options?: Partial<Pick<LoadContext, 'read' | 'signal'>> & { content?: ContentSet | null; }): Promise<BuiltEngine>; };
```

### `EnginePlan`

```typescript
export type EnginePlan = Pick<Module, 'camera2D' | 'camera3D' | 'requestMusic' | 'audioQuality'> & { readonly id: string; readonly version: number; readonly actions: ReadonlyMap<string, GameAction>; hasStore(name: string): boolean; readonly presentationFlags: readonly PresentationFlag[]; readonly moduleNames: readonly string[]; readonly order: Readonly<Record<ScheduleName, readonly string[]>>; readonly kinds: ReadonlyMap<string, ContentKind>; readonly traits: ReadonlyMap<string, NamedTrait>; readonly requiredTraits: RequiredTraits; readonly events: ReadonlyMap<string, EventKey<unknown>>; readonly player?: PlayerSubject; readonly subjects: readonly SubjectFinder[]; readonly versions: readonly VersionStep[]; readonly scenes: ReadonlyMap<string, SceneDefinition>; destroy(): void; };
```

### `Entities`

```typescript
export type Entities = Record<string, unknown>[];
```

### `Entity`

```typescript
type Entity = number & { add: (...traits: ConfigurableTrait[]) => void; remove: (...traits: (Trait | RelationPair)[]) => void; has: (trait: Trait | RelationPair) => boolean; destroy: () => void; changed: (trait: Trait) => void; set: <T extends Trait | RelationPair>(trait: T, value: TraitValue<ExtractSchema<T>> | SetTraitCallback<T>, flagChanged?: boolean) => void; get: <T extends Trait | RelationPair>(trait: T) => TraitRecord<ExtractSchema<T>> | undefined; targetFor: <T extends Trait>(relation: Relation<T>) => Entity | undefined; targetsFor: <T extends Trait>(relation: Relation<T>) => Entity[]; id: () => number; generation: () => number; isAlive: () => boolean; };
```

### `Entry`

```typescript
export type Entry = LoadedManifest['content'][number];
```

### `Episode`

```typescript
export type Episode = Episodes['episodes'][number];
```

### `Episodes`

```typescript
export type Episodes = z.infer<typeof episodesSchema>;
```

### `EventKey`

```typescript
export type EventKey<Payload> = Key<Payload>;
```

### `Events`

```typescript
Events: Readonly<{ effectorEntered: EventKey<EffectorVisit>; effectorLeft: EventKey<EffectorVisit>; interacted: EventKey<{ target: string; option: string; subject: Subject; player?: number; }>; clipMarker2D: EventKey<ClipMarker>; clipMarker3D: EventKey<ClipMarker>; unavailable: EventKey<{ figure: string; region: string; socket: string; }>; lostContact: EventKey<{ figure: string; region: string; socket: string; item: Entity; }>; teleported: EventKey<void>; entityAdded: EventKey<{ entity: Entity; }>; entityRemoved: EventKey<{ entity: Entity; }>; contentReloaded: EventKey<{ ids: readonly string[]; }>; sceneStarted: EventKey<{ id: string; scene: string; }>; sceneStopped: EventKey<{ id: string; scene: string; }>; tweenFinished: EventKey<{ id: string; }>; timelineMarker: EventKey<{ id: string; marker: string; }>; outcomeSet: EventKey<{ outcome: 'win' | 'lose'; }>; jump: EventKey<Impact>; land: EventKey<Impact>; step: EventKey<Impact>; dash: EventKey<Impact>; hit: EventKey<Impact>; parry: EventKey<Impact>; hurt: EventKey<Impact>; defeat: EventKey<Impact>; pickup: EventKey<Impact>; }>
```

### `Explanation`

```typescript
export type Explanation = { message: string; fix?: string; path?: readonly PropertyKey[]; };
```

### `ExportTargetId`

```typescript
export type ExportTargetId = 'web' | 'itch' | 'ruken' | 'wavedash' | 'desktop' | 'mobile' | (string & {});
```

### `Extension`

```typescript
export type Extension = { name: string; needs?: readonly string[]; offers?: { shaders?: readonly string[]; }; kinds?: Readonly<Record<string, ZodType | ContentKind>>; links?: readonly LinkCheck[]; actions?: Readonly<Record<string, ZodType>>; prefixes?: readonly string[]; facts?: readonly string[]; hudItems?: Readonly<Record<string, ZodType>>; tabs?: Readonly<Record<string, ZodType>>; shows?: { on?: readonly string[]; when?: readonly string[]; }; check?: { warnings?(files: readonly ListedFile[], warn: (message: string) => void): void; files?(files: readonly ListedFile[], manifest: Manifest): PlacedProblem[]; action?(name: string, params: Record<string, unknown>, files: readonly ListedFile[]): PlacedProblem[]; customActions?(file: ListedFile): Iterable<{ path: Path; action: { name: string; params?: unknown; }; }>; triggers?(file: ListedFile): Iterable<string>; messages?(file: ListedFile, written: ReadonlySet<string>, language: string, translations?: ReadonlyMap<string, string>): PlacedProblem[]; words?(file: ListedFile): Iterable<string>; }; };
```

### `Facing`

```typescript
export type Facing = { readonly position2D: Vector2D; readonly degrees: number; };
```

### `Feedback`

```typescript
export type Feedback = { type: 'tip'; id: string; words: string; action?: string; at: number; player?: number; } | { type: 'line'; speaker: string; words: string; at: number; ticks: number; } | { type: 'hud'; name: string; held?: true; player?: number; } | { type: 'screen'; open: string; id: string; player?: number; } | { type: 'shake'; strength: number; } | { type: 'kick'; strength: number; direction: readonly [number, number, number]; } | { type: 'flash'; strength: number; from2D?: Vector2D; } | (Position & { type: 'hit'; defeat?: boolean; }) | { type: 'rumble'; strength: number; milliseconds: number; phone?: false; } | { type: 'fade'; at: number; out: number; hold: number; in: number; } | { type: 'sign'; words: string; at: number; ticks: number; } | { type: 'death'; at: number; ticks: number; };
```

### `FeelEntry`

```typescript
export type FeelEntry = z.infer<typeof entry>;
```

### `FeelMoment`

```typescript
export type FeelMoment = { trauma: number; kickPercent: number; kickDirection: readonly [number, number, number]; hitstopTicks: number; slowMotion?: { scale: number; untilTick: number; }; flash: number; haptics?: { strength: number; milliseconds: number; phone: boolean; }; sounds: readonly Request[]; particles: readonly Request[]; };
```

### `FeelTable`

```typescript
export type FeelTable = { format: 1; id: string; kind: 'feel'; entries: readonly FeelEntry[]; };
```

### `FeltEvent`

```typescript
export type FeltEvent = { name: string; impact: Impact; };
```

### `FieldAction`

```typescript
export type FieldAction = { id: string; label: string; help?: string; tool?: string; params?: Readonly<Record<string, Json>>; set?: readonly { path: ContentPath; to?: Json; }[]; };
```

### `FieldChange`

```typescript
export type FieldChange = (value: unknown) => unknown;
```

### `FieldControl`

```typescript
export type FieldControl = (typeof controls)[number];
```

### `FieldMeta`

```typescript
export type FieldMeta = { label: string; help?: string; unit?: FieldUnit; unitless?: string; step?: number; min?: number; max?: number; group?: string; control?: FieldControl; reference?: string; actions?: readonly FieldAction[]; };
```

### `FieldUnit`

```typescript
export type FieldUnit = (typeof fieldUnits)[number];
```

### `FilterAccess`

```typescript
export type FilterAccess = { readonly lessMotion: boolean; readonly lessFlashing: boolean; readonly paletteTable?: 0 | 64; readonly flags?: Readonly<Record<string, boolean>>; };
```

### `FilterEntry`

```typescript
export type FilterEntry = { readonly id: string; readonly name: string; readonly settings: Json; readonly on: boolean; };
```

### `FiredRule`

```typescript
export type FiredRule = { tick: number; ruleId: string; trigger: string; };
```

### `FolderEntry`

```typescript
export type FolderEntry = { readonly path: string; readonly bytes: number; readonly changed: number; };
```

### `FolderFiles`

```typescript
export type FolderFiles = { list(folder: string): Promise<readonly FolderEntry[]>; read(path: string): Promise<Uint8Array>; writeWhole(path: string, bytes: Uint8Array): Promise<void>; remove(path: string): Promise<void>; watch(listener: (paths: readonly string[]) => void): () => void; };
```

### `FoundSubject`

```typescript
export type FoundSubject = { readonly key: string; readonly place: DeepReadonly<Place>; readonly entity?: Entity; readonly player?: number | undefined; };
```

### `FrameStats`

```typescript
export type FrameStats = { fps: number; lowest: number; worstMs: number; updateMs: number; drawMs: number; renderMs: number; calls: Record<string, number>; };
```

### `FrameView`

```typescript
export type FrameView = { readonly tick: number; readonly tickProgress: number; readonly milliseconds: number; readonly width: number; readonly height: number; readonly nativeWidth?: number; readonly nativeHeight?: number; readonly historyReset?: boolean; };
```

### `Game`

```typescript
export type Game<GameState> = { readonly [planKey]?: EnginePlan; canAutosave?(state: State<GameState>): boolean; traits?: readonly NamedTrait[]; init(start: Start, world: World, host: SimulationHost): GameState; update(state: State<GameState>, inputs: Inputs, simulation: Simulation<GameState>): State<GameState>; holds?(state: State<GameState>, player: number): boolean; command?(state: State<GameState>, command: Command, player: number, simulation: Simulation<GameState>): void; readonly [sampleTick]?: (simulation: Simulation<GameState>) => void; draw?(state: State<GameState>, tickProgress?: number): void; systems?: Systems<GameState>; version?: number; carry?(state: State<GameState>): unknown; plus?(state: State<GameState>): unknown; retry?(checkpoint: State<GameState>, lost: State<GameState>): State<GameState> | void; };
```

### `GameAction`

```typescript
export type GameAction<Params = unknown> = { readonly name: string; readonly label: string; readonly help?: string; readonly params: z.ZodType<Params>; run(simulation: Simulation, params: Params, call: ActionCall): 'running' | 'done'; finish?(simulation: Simulation, params: Params, call: ActionCall): void; };
```

### `GameDefinition`

```typescript
export type GameDefinition<GameState = unknown> = { readonly id?: string; readonly version?: number; readonly modules?: readonly Module[]; readonly shared?: readonly SharedKey<object>[]; readonly player?: PlayerSubject; readonly traits?: readonly NamedTrait[]; readonly systems?: Systems<GameState>; readonly observers?: readonly Observer<unknown>[]; readonly kinds?: readonly ContentKind[]; readonly versions?: readonly VersionStep[]; readonly scenes?: readonly SceneDefinition[]; start?(options: Start, simulation: Simulation): unknown; update?(game: ObjectsOf<GameState>, simulation: Simulation<GameState>): void; holds?(simulation: SimulationView<GameState>, player: number): boolean; command?(simulation: Simulation<GameState>, command: Command, player: number): void; canAutosave?(simulation: SimulationView<GameState>): boolean; carry?(simulation: SimulationView<GameState>): unknown; plus?(simulation: SimulationView<GameState>): unknown; retry?(checkpoint: GameState, lost: DeepReadonly<GameState>): void; };
```

### `GizmoStyle`

```typescript
export type GizmoStyle = { id?: string; layer?: string; colour?: string; behind?: 'faint' | 'hidden' | 'onTop'; };
```

### `Gizmos`

```typescript
export type Gizmos = OverlayScene['marks'][number][];
```

### `GlobalUniformType`

```typescript
export type GlobalUniformType = 'f32' | 'vec2' | 'vec3' | 'vec4';
```

### `GradeControl`

```typescript
export type GradeControl = 'exposure' | 'brilliance' | 'contrast' | 'highlights' | 'shadows' | 'whites' | 'blacks' | 'temperature' | 'tint' | 'vibrance' | 'saturation' | 'lift' | 'gamma' | 'gain' | 'vignette' | 'grain' | 'sharpness';
```

### `GradeOptions`

```typescript
export type GradeOptions = { exposure?: number; toneMap?: 'none' | 'ACES' | 'AgX'; lessMotion?: boolean; time?: number; };
```

### `GradeSettings`

```typescript
export type GradeSettings = Readonly<Partial<Record<GradeControl, number>>> & { readonly deband?: boolean; };
```

### `Group`

```typescript
export type Group = keyof LegacySystems<unknown>;
```

### `GroupOptions`

```typescript
export type GroupOptions = { phase?: TickPhase; before?: readonly string[]; after?: readonly string[]; when?(simulation: SimulationView): boolean; };
```

### `Grows`

```typescript
export type Grows = 'both' | 'wider' | 'taller' | 'none';
```

### `HandBack`

```typescript
export type HandBack = { readonly release: true; readonly blendTicks?: number; readonly ease?: 'smooth' | 'straight'; };
```

### `Handle`

```typescript
export type Handle<Value> = { readonly id: string; readonly uid: ResourceUID | undefined; readonly kind: string; readonly sha256: Sha256 | undefined; readonly [valueType]?: Value; };
```

### `Heard`

```typescript
export type Heard = Position & Pick<SoundOptions, 'markKind' | 'danger' | 'lift'> & { near: boolean; bearing?: number; facing?: number; id: string; mark: string; pan: number; gain: number; seconds: number; };
```

### `HeardSound`

```typescript
export type HeardSound = { readonly id: string; readonly sound: string; readonly bus: string; readonly loudness: number; readonly at?: Place; readonly why: readonly { readonly what: 'file' | 'row' | 'distance' | 'bus' | 'quieter' | 'player' | 'wall'; readonly factor: number; }[]; };
```

### `HeldBatch`

```typescript
export type HeldBatch = { format: 1; id: string; label: string; author: string; made: string; transactions: readonly Transaction[]; };
```

### `Hint`

```typescript
export type Hint = { label: string; at: Place; box?: { width: number; height: number; x?: number; y?: number; }; thing?: string; hold?: number; lit?: boolean; };
```

### `HostAbilities`

```typescript
export type HostAbilities = { readonly fullscreen: boolean; readonly saveFiles: 'device' | 'handoff' | 'none'; readonly haptics: boolean; readonly externalLinks: boolean; readonly purchases: boolean; };
```

### `HostPort`

```typescript
export type HostPort = { readonly id: ExportTargetId; readonly can: HostAbilities; readonly storage: HostStorage; deliver(file: Blob, name: string): Promise<DeliverResult>; readonly screen: { readonly full: boolean; setFull(full: boolean): Promise<boolean>; readonly safeArea: { top: number; right: number; bottom: number; left: number; }; lockOrientation(way: 'landscape' | 'portrait' | 'any'): Promise<boolean>; onChange(listener: () => void): () => void; }; readonly lifecycle: { onPause(listener: () => void): () => void; onResume(listener: () => void): () => void; quit?(): Promise<void>; }; haptic(pulse: { strength: number; milliseconds: number; }): void; readonly store?: HostStore; ready(): Promise<void>; };
```

### `HostStorage`

```typescript
export type HostStorage = { open(gameId: string): Promise<ReadonlyMap<string, string>>; write(key: string, value: string | null): void; flush(): Promise<void>; };
```

### `HostStore`

```typescript
export type HostStore = { owned(): Promise<readonly string[]>; buy(item: string): Promise<'bought' | 'cancelled' | 'failed'>; onChange(listener: (owned: readonly string[]) => void): () => void; };
```

### `Impact`

```typescript
export type Impact = { position2D?: Vector2D; position3D?: Vector3D; direction2D?: Vector2D; direction3D?: Vector3D; strength?: number; target?: Subject; player?: number; };
```

### `InputFrame`

```typescript
export type InputFrame = { isDown(action: string, player?: number): boolean; wasPressed(action: string, player?: number): boolean; heldTicks(action: string, player?: number): number; stick(name: string, player?: number): readonly [number, number]; };
```

### `Inputs`

```typescript
export type Inputs = PlayerInput[];
```

### `Interact2D`

```typescript
export type Interact2D = Interact;
```

### `Interact3D`

```typescript
export type Interact3D = Interact;
```

### `Interact`

```typescript
export type Interact = z.infer<typeof interact>;
```

### `Json`

```typescript
export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json; };
```

### `JumpSettings`

```typescript
export type JumpSettings = { jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; hopCut: number; apexSpeed: number; apexGravity: number; };
```

### `JumpTimers`

```typescript
export type JumpTimers = { lastGround: number | null; pressed: number | null; airJumps: number; cut: boolean; };
```

### `KeyValue`

```typescript
export type KeyValue = { get(key: string): string | null; set(key: string, value: string): void; remove(key: string): void; };
```

### `Kind`

```typescript
export type Kind = { check: ZodType; shape: Shape | undefined; own: boolean; };
```

### `Kinds`

```typescript
export type Kinds = Record<string, Kind | ContentKind>;
```

### `Layout`

```typescript
export type Layout = { id: string; label?: string; says?: string; keys?: Record<string, string[]>; pad?: Record<string, string[]>; mouse?: Record<string, string[]>; tap?: string[]; early?: Record<string, number>; };
```

### `LinkCheck`

```typescript
export type LinkCheck = { kind: string; locate(file: object, lineOf: (path: Path) => number): void; problems(content: { manifest: LoadedManifest; files: Record<string, unknown>; }): Problem[]; };
```

### `ListedFile`

```typescript
export type ListedFile = { path: string; kind: string; value: unknown; };
```

### `Listener2D`

```typescript
export type Listener2D = { position2D: Vector2D; width: number; facing?: number; };
```

### `Listener3D`

```typescript
export type Listener3D = { position3D: Vector3D; forward3D: Vector3D; up3D: Vector3D; head?: boolean; };
```

### `LoadContext`

```typescript
export type LoadContext = { readonly assets: AssetServer; read(path: string): Promise<Uint8Array>; readonly signal: AbortSignal; };
```

### `LoadOptions`

```typescript
export type LoadOptions = { extensions?: readonly Extension[]; later?: boolean; inspect?(content: Content): void; kinds?: Record<string, ZodType | ContentKind>; prepareKinds?(manifest: LoadedManifest): Promise<Record<string, ContentKind>>; };
```

### `LoadedGroup`

```typescript
export type LoadedGroup<Group> = { readonly [Key in keyof Group]: Group[Key] extends Handle<infer Value> ? Value : never; };
```

### `LoadedManifest`

```typescript
export type LoadedManifest = CheckedManifest & Required<Pick<CheckedManifest, keyof typeof screen>>;
```

### `Loader`

```typescript
export type Loader<Value = unknown> = { readonly kind: string; readonly extensions: readonly string[]; read(bytes: Uint8Array, context: LoaderContext): Promise<Value>; size?(value: Value): { bytes: number; gpuBytes: number; }; release?(value: Value): void; };
```

### `LoaderContext`

```typescript
export type LoaderContext = { load<Value>(id: string): Promise<Value>; readonly signal: AbortSignal; };
```

### `Log`

```typescript
export type Log = { readonly files: ContentFiles; readonly history: readonly Committed[]; };
```

### `LookPort`

```typescript
export type LookPort = { names(): readonly string[]; current(): string; choose(name: string): void; qualities(): readonly QualityLevel[]; setQuality(level: QualityLevel): void; lowered?(): readonly { readonly setting: string; readonly reason: string; }[]; };
```

### `Manifest`

```typescript
export type Manifest = z.input<typeof manifestSchema>;
```

### `ManifestOverride`

```typescript
export type ManifestOverride = z.infer<typeof override>;
```

### `Marker`

```typescript
export type Marker = Mark & { position2D: Vector2D; position3D?: Vector3D; };
```

### `Memento`

```typescript
export type Memento<GameState = unknown> = { tick: number; state: Serialized<GameState>; loaded?: true; now: Inputs; seen: Inputs; masked: string[][]; frozenPresses: SimulationHost['frozenPresses']; frozenCommands: SimulationHost['frozenCommands']; presses: SimulationHost['presses']; };
```

### `MessageNotes`

```typescript
export type MessageNotes = z.infer<typeof schema>;
```

### `ModifierTarget`

```typescript
export type ModifierTarget = z.infer<typeof target>;
```

### `Module`

```typescript
export type Module = { readonly monitors?: readonly MonitorChannel[]; readonly extensionPackage?: string; readonly presentationFlags?: readonly PresentationFlag[]; readonly audioQuality?: ((simulation: Simulation, name: string) => number | boolean) | undefined; readonly requestMusic?: MusicRequest | undefined; readonly camera2D?: CameraDirector | undefined; readonly camera3D?: CameraDirector | undefined; readonly offers?: { readonly nodes?: readonly string[]; readonly shaders?: readonly string[]; readonly deformers?: readonly string[]; readonly components2D?: Readonly<Record<string, ContentKind['schema']>>; }; readonly name: string; readonly needs?: readonly string[]; readonly after?: readonly string[]; build(engine: Engine): void; load?(context: LoadContext): Promise<void>; openRenderer?(renderer: Renderer): Promise<void>; };
```

### `MonitorChannel`

```typescript
export type MonitorChannel = { id: string; label: string; type: 'graph' | 'table'; unit?: import('../fields/field.ts').FieldUnit; };
```

### `MonitorValue`

```typescript
export type MonitorValue = number | Readonly<Record<string, number | string>>;
```

### `MouthShape`

```typescript
export type MouthShape = z.infer<typeof mouthShape>;
```

### `MusicTempo`

```typescript
export type MusicTempo = z.infer<typeof musicTempo>;
```

### `MusicTransition`

```typescript
export type MusicTransition = z.infer<typeof transition>;
```

### `NamedTrait`

```typescript
export type NamedTrait = { readonly traitName: string; readonly requires: readonly NamedTrait[]; };
```

### `NestedData`

```typescript
export type NestedData = Record<string, unknown> | unknown[];
```

### `NestedStore`

```typescript
export type NestedStore<Value extends NestedData> = AtomStore<Value> & Pick<DeepMapStore<Value>, 'setKey'>;
```

### `ObjectsOf`

```typescript
export type ObjectsOf<GameState> = { [Key in keyof GameState as GameState[Key] extends object ? Key : never]: GameState[Key]; };
```

### `Observer`

```typescript
export type Observer<Payload> = { readonly event: EventKey<Payload>; run(simulation: Simulation, payload: Payload, target: Entity | undefined): void; };
```

### `OpenStage`

```typescript
export type OpenStage = (options: Pick<RendererOptions, 'pipelines' | 'pipelineProgress' | 'quality'> & { manifest: Manifest; pixelArt: boolean; parent: HTMLElement; canvas?: HTMLCanvasElement; read(path: string): Promise<Blob>; }) => Promise<Stage & { draw<GameState>(game: Playable<GameState>, state: State<GameState>, tickProgress?: number): void; timeUpdate(ms: number): void; }>;
```

### `OrderProblem`

```typescript
export type OrderProblem = { kind: 'same-name' | 'missing' | 'loop'; set: string; nth: number; other?: string; whatIsWrong: string; fix?: string; message: string; };
```

### `OverlayMark`

```typescript
export type OverlayMark = { type: 'line'; from: Place; to: Place; width: number; } | { type: 'box'; low: Place; high: Place; turn?: Quaternion; } | { type: 'ring'; centre: Place; radius: number; facing?: Vector3D; } | { type: 'cone'; tip: Place; direction: Place; angle: number; length: number; } | { type: 'outline'; thing: string; } | { type: 'label'; at: Place; text: string; };
```

### `OverlayScene`

```typescript
export type OverlayScene = { readonly marks: readonly (OverlayMark & { readonly id?: string; readonly layer: string; readonly colour: string; readonly behind: 'faint' | 'hidden' | 'onTop'; })[]; };
```

### `Pace`

```typescript
export type Pace = { frozenTicks: number; frozenUntil?: number; };
```

### `PagePoint`

```typescript
export type PagePoint = Vector2D & { visible: boolean; pixelsPerUnit?: number; };
```

### `Palette`

```typescript
export type Palette = z.infer<typeof schema>;
```

### `PaneRenderer`

```typescript
export type PaneRenderer = { draw(pane: ViewPane, width: number, height: number): PaneFrame; destroy(): void; };
```

### `ParticleLook`

```typescript
export type ParticleLook = { size: number; colour: string; age: number; };
```

### `Path`

```typescript
export type Path = (string | number)[];
```

### `PickLayer`

```typescript
export type PickLayer = 'interface' | 'gizmo' | 'object' | 'ground';
```

### `PickResult`

```typescript
export type PickResult = { readonly layer: PickLayer; readonly id: string; readonly entity: Entity | undefined; readonly position2D?: Vector2D; readonly position3D?: Vector3D; };
```

### `PickView`

```typescript
export type PickView = { object(x: number, y: number): Promise<PickResult | undefined>; ground?(x: number, y: number, query: WorldQuery3D): PickResult | undefined; };
```

### `Picking`

```typescript
export type Picking = { at(x: number, y: number, options?: Options): Promise<PickResult | undefined>; hovered(): PickResult | undefined; };
```

### `PipelineManifest`

```typescript
export type PipelineManifest = { readonly format: 1; readonly id: string; readonly uid?: ResourceUID; readonly kind: 'pipelines'; readonly entries: readonly PipelineEntry[]; };
```

### `PixelArtSettings`

```typescript
export type PixelArtSettings = NonNullable<AssetSettings['pixelArt']>;
```

### `Place`

```typescript
export type Place = Vector2D | Vector3D;
```

### `PlacedProblem`

```typescript
export type PlacedProblem = ContentProblem & { path: Path; };
```

### `PlacedThing`

```typescript
export type PlacedThing = { readonly thing: string; readonly label: string; readonly low: Place; readonly high: Place; readonly plane?: string; };
```

### `PlainData`

```typescript
export type PlainData<Value> = Value extends null | undefined | boolean | number | string ? Value : Value extends ((...parts: never[]) => unknown) | ReadonlyMap<unknown, unknown> | ReadonlySet<unknown> | Date ? never : { [Field in keyof Value]: PlainData<Value[Field]>; };
```

### `PlanOrder`

```typescript
export type PlanOrder = { readonly order: EnginePlan['order']; readonly monitors: readonly MonitorChannel[]; };
```

### `Play`

```typescript
export type Play = { format: 1; id: string; game: string; build: string; seed: number; players: number; owned?: readonly string[]; here?: number[]; episode?: string; carried?: unknown; plus?: Start['plus']; runs: [ticks: number, inputs: Inputs][]; edits?: { tick: number; transaction: Transaction; }[]; end: { tick: number; hash: string; }; };
```

### `Playable`

```typescript
export type Playable<GameState> = Game<GameState> | (GameDefinition<GameState> & { init?: never; draw?(state: State<GameState>): void; });
```

### `Player`

```typescript
export type Player = { id: number; };
```

### `PlayerInput`

```typescript
export type PlayerInput = { down: string[]; sticks: Record<string, [number, number]>; early?: Record<string, number>; away?: true; turned?: true; commands?: Command[]; };
```

### `PlayerSubject`

```typescript
export type PlayerSubject = string | ((simulation: SimulationView, player: number) => Subject | undefined);
```

### `PluralCategory`

```typescript
export type PluralCategory = (typeof pluralCategoryNames)[number];
```

### `PngChunk`

```typescript
export type PngChunk = { type: string; data: Uint8Array; };
```

### `Popup`

```typescript
export type Popup = { word: string; player?: number; icon?: string; count?: number; fills?: Record<string, string>; };
```

### `PrepareLoad`

```typescript
export type PrepareLoad = (id: string) => Promise<Prepared>;
```

### `PrepareSystem`

```typescript
export type PrepareSystem<GameState = unknown> = (simulation: SimulationView<GameState>, renderer: Renderer) => void;
```

### `PresentationFlag`

```typescript
export type PresentationFlag = { readonly id: string; readonly label: string; readonly help?: string; readonly default: boolean; };
```

### `Problem`

```typescript
export type Problem = { file: string; line: number; message: string; fix: string; };
```

### `ProjectKinds`

```typescript
export type ProjectKinds = ReadonlyMap<string, ContentKind>;
```

### `ProjectView`

```typescript
export type ProjectView = { readonly files: ReadonlyMap<string, Json>; readonly graph: ReferenceGraph; file(path: string): Json | undefined; find(kind: string, id: string): string | undefined; };
```

### `Projection`

```typescript
export type Projection = { type: 'perspective'; fieldOfView: number; } | { type: 'orthographic'; height: number; };
```

### `PropertyTrack`

```typescript
export type PropertyTrack = NonNullable<Clip2D['propertyTracks']>[number];
```

### `QuadOptions`

```typescript
export type QuadOptions = { frame?: number; pivot?: readonly [number, number]; flipX?: boolean; flipY?: boolean; colour?: string; alpha?: number; pixelsPerUnit?: number; filter?: 'nearest' | 'linear'; cutout?: number; order?: number; shading?: Shading; material?: string; shader?: string; params?: Readonly<Record<string, Json>>; normalMap?: string; castsShadow?: boolean; owner?: number; };
```

### `QualityLevel`

```typescript
export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';
```

### `Quaternion`

```typescript
export type Quaternion = Vector3D & { w: number; };
```

### `Reachable`

```typescript
export type Reachable = { id: number; position2D: Vector2D; };
```

### `Read`

```typescript
export type Read = (path: string) => Promise<string>;
```

### `ReadableStore`

```typescript
export type ReadableStore<Value> = { get(): DeepReadonly<Value>; listen(listener: (value: DeepReadonly<Value>) => void): () => void; subscribe(listener: (value: DeepReadonly<Value>) => void): () => void; };
```

### `ReconcileRequest`

```typescript
export type ReconcileRequest = { readonly mark: SyncMark; readonly baseFiles: ContentFiles; readonly openBaseFiles?: ContentFiles; readonly files: ContentFiles; readonly commit?: string; readonly resolutions?: Readonly<Record<string, 'git' | 'log' | { readonly merged: Json; }>>; };
```

### `ReconcileResult`

```typescript
export type ReconcileResult = { ok: true; accepted: readonly string[]; conflicts: readonly { file: string; conflicts: readonly Conflict[]; }[]; mark: SyncMark; } | { ok: false; reason: 'wrong-base'; files?: readonly string[]; } | { ok: false; reason: 'missing-blobs'; blobs: readonly Sha256[]; };
```

### `RecordStore`

```typescript
export type RecordStore<Value extends object> = AtomStore<Value> & { setKey<Key extends keyof Value>(key: Key, next: Value[Key]): void; };
```

### `Rectangle`

```typescript
export type Rectangle = { left: number; top: number; width: number; height: number; };
```

### `Reference`

```typescript
export type Reference = { kind: string; id: string; path: ContentPath; alternativeKind?: string; reserved?: readonly string[]; within?: { kind: string; id: string; list: string; }; };
```

### `ReferenceEdge`

```typescript
export type ReferenceEdge = ReferenceNode & { readonly found: boolean; };
```

### `ReferenceGraph`

```typescript
export type ReferenceGraph = { readonly format: 1; readonly nodes: readonly ReferenceNode[]; readonly edges: readonly ReferenceEdge[]; readonly code: readonly CodeMention[]; };
```

### `ReferenceNode`

```typescript
export type ReferenceNode = Readonly<Reference & { file: string; fixedPath?: true; }>;
```

### `Refused`

```typescript
export type Refused = { ok: false; conflicts: readonly Conflict[]; };
```

### `RelationDefinition`

```typescript
export type RelationDefinition = Relation<Trait> & NamedTrait;
```

### `RemoteClient`

```typescript
export type RemoteClient = { call(method: string, params?: Json): Promise<Json>; callForBytes(method: string, params?: Json): Promise<RemoteAnswer>; on(topic: string, listener: Listener): () => void; close(): void; };
```

### `RemoteGuard`

```typescript
export type RemoteGuard = (action: 'read' | 'write') => boolean;
```

### `RemotePort`

```typescript
export type RemotePort = { send(message: string, bytes?: readonly ArrayBuffer[]): void; onMessage(listener: Receive): () => void; onClose(listener: () => void): () => void; close(): void; guard?: RemoteGuard; };
```

### `RemoteSession`

```typescript
export type RemoteSession = { origin: string; token: string; guard?: RemoteGuard; };
```

### `RenderType`

```typescript
export type RenderType<Key extends string> = Key extends keyof RenderTypes ? RenderTypes[Key] : object;
```

### `Renderer`

```typescript
export type Renderer = RendererOptions & { readonly plan: EnginePlan; readonly tickProgress: number; readonly milliseconds: number; beforeTick(simulation: Simulation | SimulationView): void; previous<Source extends object | string | number, Value>(source: Source, copy: (source: Source) => Value, identity?: object | string | number, sampling?: 'live' | 'frame', follow?: { value: object; replace(value: object): Source; }): Value | undefined; readonly development: boolean; shared<Value>(key: RendererKey<Value>): Value; shutdown(): void; destroy(): void; [Symbol.dispose](): void; };
```

### `RendererKey`

```typescript
export type RendererKey<Value> = Key<Value> & { readonly side: 'renderer'; };
```

### `RendererOptions`

```typescript
export type RendererOptions = { readonly quality?: QualityLevel; readonly pipelines?: PipelineManifest; pipelineProgress?(fraction: number): void; now?(): number; readonly host?: SimulationHost; readonly parent: HTMLElement; readonly canvas?: HTMLCanvasElement; readonly manifest?: Manifest; readonly pixelArt?: boolean; read?(path: string): Promise<Blob>; setStage?(stage: Stage, timeUpdate: (milliseconds: number) => void): void; };
```

### `RequiredTraits`

```typescript
export type RequiredTraits = Readonly<Record<string, readonly string[]>>;
```

### `ResourceUID`

```typescript
export type ResourceUID = string & { readonly brand: 'resourceUid'; };
```

### `Result`

```typescript
export type Result<Value, Found = Problem> = { ok: true; value: Value; } | { ok: false; problems: Found[]; };
```

### `RollbackEffects`

```typescript
export type RollbackEffects = { tick: number; sounds: Ask[]; buzzes: number[]; popups: Popup[]; cues: Cue[]; feedback: Feedback[]; };
```

### `RollbackInput`

```typescript
export type RollbackInput = { place: number; from: number; list: PlayerInput[]; at: number; };
```

### `RollbackMessage`

```typescript
export type RollbackMessage = ({ type: 'inputs'; } & RollbackInput) | { type: 'idle'; place: number; from: number; to: number; } | { type: 'gone' | 'back'; place: number; tick: number; };
```

### `RollbackOptions`

```typescript
export type RollbackOptions = { loads?: ReturnType<typeof createLoadBoundary>; place: number; context?: SimulationHost; about?: { game: string; build: string; }; send?(input: RollbackInput): void; hash?(confirmed: Play['end']): void; effects?(effects: RollbackEffects): void; };
```

### `Round`

```typescript
export type Round = { first: number; last: number; marks: number[]; end: { tick: number; hash: string; } | null; parts: { memento: Memento; runs: Runs; }[]; };
```

### `Rule`

```typescript
export type Rule = z.infer<typeof ruleSchema>;
```

### `RuleAction`

```typescript
export type RuleAction = z.infer<typeof ruleAction>;
```

### `RuleCondition`

```typescript
export type RuleCondition = z.infer<typeof leaf>;
```

### `RuleEvent`

```typescript
export type RuleEvent<RuleSubject = undefined> = RuleOptions<RuleSubject> & { trigger: string; memory: RuleMemory; };
```

### `RuleManager`

```typescript
export type RuleManager<Subject = undefined> = ReturnType<typeof createRuleManager<Subject>>;
```

### `RuleMemory`

```typescript
export type RuleMemory = { qualities: Record<string, number | boolean>; items: Record<string, number>; fired: Record<string, number>; };
```

### `RuleOptions`

```typescript
export type RuleOptions<RuleSubject = undefined> = { player?: number; tick: number; subject?: RuleSubject; params?: Record<string, unknown>; view?: Simulation | SimulationView; mode?: 'best' | 'all'; };
```

### `RuleTrace`

```typescript
export type RuleTrace = { readonly tick: number; readonly rule: string; readonly trigger: string; readonly passed: boolean; readonly conditions: readonly ConditionTrace[]; readonly ran: 'then' | 'else' | 'nothing'; };
```

### `RulesFile`

```typescript
export type RulesFile = z.infer<typeof rulesSchema>;
```

### `SavedWorld`

```typescript
export type SavedWorld = { game: unknown; entities: Entities; };
```

### `SceneDefinition`

```typescript
export type SceneDefinition = { readonly name: string; start?(simulation: Simulation, data: Json | undefined): void; update?(simulation: Simulation, scene: Readonly<SceneState>): void; stop?(simulation: Simulation): void; };
```

### `SceneObjects`

```typescript
export type SceneObjects = SubjectFinder & { lamp(simulation: Simulation, id: string): unknown; change(simulation: Simulation, id: string, fields: { visible?: boolean; components?: Record<string, Json>; }): void; };
```

### `SceneState`

```typescript
export type SceneState = { id: string; scene: string; since: number; paused: boolean; data?: Json; };
```

### `ScheduleName`

```typescript
export type ScheduleName = 'onStart' | 'onTick' | 'onPrepare' | 'onDraw';
```

### `ScreenFilter`

```typescript
export type ScreenFilter = { readonly name: string; readonly space: 'scene' | 'upscale' | 'display'; readonly filter?: 'nearest' | 'linear'; readonly historySource?: 'self' | 'input'; readonly settings: ContentKind; readonly shader: ScreenShader; open?(manifest: import('../kinds/manifest.ts').Manifest, read: (path: string) => Promise<Blob>): Promise<ScreenFilter>; features?(settings: Json, access: FilterAccess): readonly string[]; safe?(settings: Json, access: FilterAccess): Json; uniforms(settings: Json, frame: FrameView): Float32Array; };
```

### `ScreenProblem`

```typescript
export type ScreenProblem = { readonly screen: string; readonly element: string; readonly size: string; readonly language: string; readonly check: 'contrast' | 'target' | 'overlap' | 'cut' | 'wrap' | 'safeArea' | 'name' | 'focus' | 'movement'; readonly found: string; readonly needed: string; };
```

### `ScreenShader`

```typescript
export type ScreenShader = ShaderModule<RenderType<'node'>>;
```

### `Seat`

```typescript
export type Seat = { pad?: number; keys?: number; mouse?: boolean; } | null;
```

### `SecondOrderAngleState`

```typescript
export type SecondOrderAngleState = SecondOrderState;
```

### `SecondOrderSettings`

```typescript
export type SecondOrderSettings = { frequency: number; dampingRatio: number; initialResponse?: number; };
```

### `SecondOrderState2D`

```typescript
export type SecondOrderState2D = { value2D: Vector2D; velocity2D: Vector2D; previousTarget2D: Vector2D; };
```

### `SecondOrderState3D`

```typescript
export type SecondOrderState3D = { value3D: Vector3D; velocity3D: Vector3D; previousTarget3D: Vector3D; };
```

### `SecondOrderState`

```typescript
export type SecondOrderState = { value: number; velocity: number; previousTarget: number; };
```

### `SecondOrderStep`

```typescript
export type SecondOrderStep = { seconds: number; k1: number; k3: number; stableK2: number; };
```

### `Serialized`

```typescript
export type Serialized<GameState> = Omit<State<GameState>, 'world'> & { entities?: Entities; };
```

### `Sha256`

```typescript
export type Sha256 = string & { readonly brand: 'sha256'; };
```

### `ShaderFile`

```typescript
export type ShaderFile = z.infer<typeof schema>;
```

### `ShaderModule`

```typescript
export type ShaderModule<ShaderNode = object> = { readonly name: string; readonly features: readonly string[]; readonly parameters: readonly ShaderParameter[]; readonly instanceUniforms?: readonly { readonly name: string; readonly type: GlobalUniformType; }[]; readonly inputs: readonly ShaderInput[]; build(context: ShaderContext<ShaderNode>): ShaderResult<ShaderNode>; };
```

### `Shading`

```typescript
export type Shading = 'lit' | 'unlit' | 'raw';
```

### `SharedKey`

```typescript
export type SharedKey<Value, Name extends string = string> = Key<Value, Name> & { readonly scope: 'saved' | 'cache'; };
```

### `SharedObject`

```typescript
export type SharedObject<Value> = { create(simulation: Simulation): Value; save(value: Value): Json | undefined; load(saved: Json, simulation: Simulation): Value; stop?(value: Value): void; };
```

### `SharedThings`

```typescript
export type SharedThings<Keys extends readonly SharedKey<object>[]> = { [Key in Keys[number] as Key['name']]: Key extends SharedKey<ReadableStore<infer Inner>> ? DeepReadonly<Inner> : Key extends SharedKey<infer Value> ? Value : never; };
```

### `ShotStack`

```typescript
export type ShotStack<Request> = { next: number; runs?: Record<string, string>; shots: { id: string; request: Request; }[]; back?: Transition; };
```

### `Shown`

```typescript
export type Shown = { scale: number; canvas: Rectangle; origin: [number, number]; view: View; };
```

### `Simulation`

```typescript
export type Simulation<GameState = unknown> = Reading & { readonly state: SimulationState<GameState>; readonly game: GameState; readonly entities: World; shared<Value>(key: SharedKey<Value>): Value; spawn(...traits: ConfigurableTrait[]): Entity; trigger(event: EventKey<Impact>): void; trigger<Payload>(event: EventKey<Payload>, payload: Payload, target?: Entity): void; emit<Item>(effect: EffectKey<Item>, item: Item): void; shutdown(): void; destroy(): void; [Symbol.dispose](): void; };
```

### `SimulationHost`

```typescript
export type SimulationHost = { readonly name?: string | undefined; readonly children: Set<SimulationHost>; plan?: SavedPlan; worldRules?: WorldRules | undefined; flags?: Readonly<Record<string, boolean>>; hitFlash: boolean; motion: 0 | 1 | 2; shakeStrength: number; playerFieldOfView?: number; headBob: boolean; facing?: Facing; listener2D?: Listener2D; listener3D?: Listener3D; rules: FiredRule[]; traces: RuleTrace[]; timing: { clock?: () => number; times: SystemTimes; }; [Symbol.dispose](): void; destroy(): void; loaded?: true; now: Inputs; before: Inputs; seen: Inputs; seenBefore: Inputs; masked: string[][]; frozenPresses: string[][]; frozenCommands: { player: number; command: Command; }[]; pending: Map<number, Command[]>; recorded?: { inputs: Inputs; counts: number[]; }; replaying?: true; joined?: readonly number[]; left?: readonly number[]; presses: Presses[]; readonly [slot]: { made(): World | undefined; drop(): void; }; readonly world: World; readonly parts: Map<symbol, unknown>; };
```

### `SimulationState`

```typescript
export type SimulationState<GameState = unknown> = Omit<State<GameState>, 'world'> & { shared?: Record<string, Json>; scenes?: SceneState[]; tweens?: TweenState; };
```

### `SimulationView`

```typescript
export type SimulationView<GameState = unknown> = Reading & { readonly state: DeepReadonly<SimulationState<GameState>>; readonly game: DeepReadonly<GameState>; shared<Value>(key: SharedKey<Value>): Viewed<Value>; };
```

### `SkeletonModifier`

```typescript
export type SkeletonModifier = z.infer<typeof modifier>;
```

### `SoundFile`

```typescript
export type SoundFile = z.infer<typeof schema>;
```

### `SoundOcclusion`

```typescript
export type SoundOcclusion = (ear: Place, sound: Place) => number;
```

### `SoundOptions`

```typescript
export type SoundOptions = Omit<QueuedSound['options'], 'position2D'> & Partial<Position> & { velocity3D?: Vector3D; };
```

### `SoundPreviewRequest`

```typescript
export type SoundPreviewRequest = { readonly kind: 'sound'; readonly id: string; readonly count?: number; readonly seed?: number; readonly quality?: number | Readonly<Record<string, number>>; readonly next?: boolean; } | { readonly kind: 'transition'; readonly id: string; readonly from: string; readonly to: string; readonly music?: boolean; };
```

### `SoundPreviewResult`

```typescript
export type SoundPreviewResult = { readonly picked: readonly string[]; };
```

### `SoundSource`

```typescript
export type SoundSource = { type: 'synchronized'; stems: readonly (Omit<z.infer<typeof stem>, 'gain'> & { gain?: number; })[]; } | (Omit<z.infer<typeof interactive>, 'clips' | 'transitions'> & { clips: readonly z.infer<typeof interactive>['clips'][number][]; transitions: readonly MusicTransition[]; }) | (Omit<z.infer<typeof randomizer>, 'pool'> & { pool: readonly z.infer<typeof weighted>[]; }) | (Omit<z.infer<typeof playlist>, 'sounds'> & { sounds: readonly z.infer<typeof playlist>['sounds'][number][]; });
```

### `SoundVoice`

```typescript
export type SoundVoice = z.infer<typeof soundVoice>;
```

### `Spring`

```typescript
export type Spring = { value: number; velocity: number; };
```

### `Stage`

```typescript
export type Stage = { readonly canvas: HTMLCanvasElement; fit(width: number, height: number, keep?: Rectangle): void; view(): Shown; setUncoveredArea(box?: Rectangle): void; visibleArea(): Rectangle; resolution(): number; limitPixelRatio(cap: number): void; background(): string; pointAt(x: number, y: number): readonly [number, number]; toPage(place: Place): PagePoint; stats(): FrameStats; rendererName(): string; pipelines?(): readonly PipelineEntry[]; connect?(touch: TouchSender): void; shakesItself?(): boolean; hudValues?(): Readonly<Record<string, string | number>>; readonly looks?: LookPort; readonly capture?: CapturePort; };
```

### `StageCard2D`

```typescript
export type StageCard2D = { layer?: number; image: StageImage2D; picture: string; normal?: StageImage2D | undefined; position3D: Vector3D; rotation: number; size: readonly [number, number]; options: QuadOptions; };
```

### `StageImage2D`

```typescript
export type StageImage2D = { width: number; height: number; bytes: Uint8Array<ArrayBuffer>; target?: RenderType<'texture'>; groundShadow?: true; };
```

### `Start`

```typescript
export type Start = { owned?: readonly string[]; players: number; here?: number[]; seed: number; episode?: string; carried?: unknown; plus?: { cycle: number; kept: unknown; }; };
```

### `StartSystem`

```typescript
export type StartSystem<GameState = unknown> = (simulation: Simulation<GameState>, options: Start) => void;
```

### `State`

```typescript
export type State<GameState> = { tick: number; pace?: Pace; seed: number; players: Player[]; places?: number; outcome: null | 'win' | 'lose'; physics: unknown; game: GameState; readonly world: World; };
```

### `StateDefinition`

```typescript
export type StateDefinition<Subject, Event = string> = { parent?: string; enter?(subject: Subject): void; update?(subject: Subject): void; leave?(subject: Subject): void; handle?(event: Event, subject: Subject): boolean; };
```

### `StateMachine`

```typescript
export type StateMachine<Subject, Event = string> = { push(stack: string[], name: string, subject: Subject): void; pop(stack: string[], subject: Subject): boolean; popTo(stack: string[], name: string, subject: Subject): boolean; replace(stack: string[], name: string, subject: Subject): void; update(stack: readonly string[], subject: Subject): void; handle(stack: readonly string[], event: Event, subject: Subject): boolean; top(stack: readonly string[]): string | undefined; isIn(stack: readonly string[], name: string): boolean; };
```

### `StencilTest`

```typescript
export type StencilTest = { readonly reference: number; readonly compare?: StencilCompare | undefined; readonly pass?: StencilChange | undefined; readonly fail?: StencilChange | undefined; readonly depthFail?: StencilChange | undefined; readonly readMask?: number | undefined; readonly writeMask?: number | undefined; };
```

### `StoreValues`

```typescript
export type StoreValues<Sources extends readonly Source[]> = { [Index in keyof Sources]: Sources[Index] extends SharedKey<ReadableStore<infer Value>> ? DeepReadonly<Value> : never; };
```

### `Subject`

```typescript
export type Subject = Entity | string;
```

### `SubjectFinder`

```typescript
export type SubjectFinder = { find(simulation: SimulationView, name: string): FoundSubject | undefined; place(simulation: Simulation, name: string, place: Place): void; };
```

### `SubmitResult`

```typescript
export type SubmitResult = { ok: true; revision: number; } | { ok: false; revision: number; conflicts: readonly Conflict[]; newer: readonly Committed[]; };
```

### `SyncEvent`

```typescript
export type SyncEvent = { type: 'committed'; committed: Committed; } | { type: 'connection'; state: 'open' | 'retrying' | 'closed'; } | { type: 'presence'; people: readonly { id: string; name: string; selected?: ContentPath; data?: Json; }[]; };
```

### `SyncMark`

```typescript
export type SyncMark = { readonly revision: number; readonly contentHash: string; readonly open?: readonly { readonly file: string; readonly commit: string; readonly contentHash: string; }[]; };
```

### `SyncPort`

```typescript
export type SyncPort = { open(project: string, since?: number): Promise<SyncSnapshot>; submit(transaction: Transaction): Promise<SubmitResult>; subscribe(listener: (event: SyncEvent) => void): () => void; history(range: { from: number; to: number; }): Promise<readonly Committed[]>; reconcile(request: ReconcileRequest): Promise<ReconcileResult>; missingBlobs(hashes: readonly Sha256[]): Promise<readonly Sha256[]>; readBlob(hash: Sha256): Promise<Uint8Array>; writeBlob(hash: Sha256, bytes: Uint8Array): Promise<void>; present?(data: Json): void; close(): Promise<void>; };
```

### `SyncSnapshot`

```typescript
export type SyncSnapshot = { revision: number; files: ContentFiles; since?: readonly Committed[] | 'tooOld'; };
```

### `SyncStorage`

```typescript
export type SyncStorage = { initial: Log; blobs: ReturnType<typeof memoryBlobs>; persist(entry: Committed, files: ContentFiles, changed: readonly string[]): Promise<void>; watch(refresh: () => Promise<void>): () => void; readChanges(files: ContentFiles): Promise<ContentFiles>; };
```

### `System`

```typescript
export type System<GameState, Owner = unknown> = (state: State<GameState>, inputs: Inputs, simulation: Owner) => void;
```

### `SystemGroup`

```typescript
export type SystemGroup<System> = GroupOptions & { readonly name: string; readonly systems: readonly System[]; };
```

### `SystemList`

```typescript
export type SystemList<System> = readonly (System | SystemGroup<System>)[];
```

### `SystemSet`

```typescript
export type SystemSet<GameState, Owner = unknown> = { readonly name: string; readonly systems: readonly System<GameState, Owner>[]; readonly before: readonly string[]; readonly after: readonly string[]; readonly when: Condition<GameState> | undefined; };
```

### `SystemTimes`

```typescript
export type SystemTimes = { groups: Map<string, number>; sets: Map<string, number>; named: Map<string, number>; };
```

### `Systems`

```typescript
export type Systems<GameState = unknown> = LegacySystems<GameState, Simulation<GameState>> & { onStart?: SystemList<StartSystem<GameState>>; onTick?: SystemList<TickSystem<GameState>>; onPrepare?: SystemList<PrepareSystem<GameState>>; onDraw?: SystemList<DrawSystem>; };
```

### `Target`

```typescript
export type Target = { id: number | null; until: number; };
```

### `TestStateFile`

```typescript
export type TestStateFile = { format: 1; id: string; uid?: ResourceUID; kind: 'testState'; label: string; from: { play: string; tick: number; } | { save: string; version: number; } | { start: Start; commands?: readonly { tick: number; command: Command; }[]; }; expect?: { hash?: string; phase?: string; scene?: string; }; };
```

### `TickPhase`

```typescript
export type TickPhase = (typeof phases)[number];
```

### `TickSystem`

```typescript
export type TickSystem<GameState = unknown> = (simulation: Simulation<GameState>) => void;
```

### `Ticking`

```typescript
export type Ticking = { readonly tick: number; readonly pace?: Readonly<Pace>; };
```

### `TimeTravel`

```typescript
export type TimeTravel = { readonly first: number; readonly last: number; readonly tick: number; readonly paused: boolean; readonly mementoBytes: number; pause(): void; resume(): void; step(ticks?: number): void; seek(tick: number): void; snapshot(): WorldSnapshot; restore(snapshot: WorldSnapshot): void; play(): Json; readonly inspect: Inspection; };
```

### `TimelineItem`

```typescript
export type TimelineItem = { id: string; start: number; tracks: readonly { at: number; tween: Omit<TweenItem, 'id' | 'start'>; }[]; markers: readonly { at: number; name: string; }[]; };
```

### `TouchLook`

```typescript
export type TouchLook = { drag: string; doubleTap: string; };
```

### `TouchSender`

```typescript
export type TouchSender = (action: string, value: boolean | readonly [number, number]) => void;
```

### `TrackOptions`

```typescript
export type TrackOptions = { tempo?: MusicTempo; transitions?: readonly MusicTransition[]; fadeSeconds?: number; layers?: readonly { sound: string; gain: number; }[]; resume?: boolean; };
```

### `Trait`

```typescript
export type Trait<Fields extends Schema = Schema> = KootaTrait<Fields>;
```

### `TraitDefinition`

```typescript
export type TraitDefinition<Fields extends Schema> = Trait<Fields> & NamedTrait;
```

### `Transaction`

```typescript
export type Transaction = { readonly id: string; readonly base: number; readonly author: string; readonly label: string; readonly group?: { readonly id: string; readonly label: string; }; readonly ops: readonly AtomicOp[]; readonly blobs?: readonly Sha256[]; };
```

### `TravelOptions`

```typescript
export type TravelOptions = { every?: number; offer?(play: Play): void; };
```

### `TriggerFilter`

```typescript
export type TriggerFilter = z.infer<typeof triggerFilter>;
```

### `TweenItem`

```typescript
export type TweenItem = { id: string; target: TweenTarget; from: number; to: number; start: number; ticks: number; ease: EaseName; repeat?: { times: number; mirror: boolean; }; };
```

### `TweenState`

```typescript
export type TweenState = { next: number; tweens: TweenItem[]; timelines: TimelineItem[]; };
```

### `TweenTarget`

```typescript
export type TweenTarget = { game: readonly string[]; } | { entity: number; trait: string; field: string; };
```

### `UidIndex`

```typescript
export type UidIndex = { readonly files: ReadonlyMap<ResourceUID, string>; readonly twice: readonly { readonly uid: ResourceUID; readonly files: readonly string[]; }[]; };
```

### `Vector2D`

```typescript
export type Vector2D = { x: number; y: number; };
```

### `Vector3D`

```typescript
export type Vector3D = { x: number; y: number; z: number; };
```

### `VersionStep`

```typescript
export type VersionStep = { part: 'game' | 'carry' | 'plus' | 'world'; from: number; step(value: unknown): unknown; };
```

### `View`

```typescript
export type View = { left: number; top: number; right: number; bottom: number; };
```

### `ViewPane`

```typescript
export type ViewPane = { readonly id: string; readonly area: Rectangle; readonly view: { type: 'game'; } | { type: 'free'; camera: PaneCamera; } | { type: 'plan'; camera: PaneCamera; cutAt?: number; } | { type: 'flat'; view: EditorView2D; } | { type: 'layers'; view: EditorView2D; spread: number; }; readonly resolution: number; readonly framesPerSecond: number; readonly show: readonly string[]; };
```

### `Viewed`

```typescript
export type Viewed<Value> = Value extends ReadableStore<infer Inner> ? ReadableStore<Inner> : DeepReadonly<Value>;
```

### `World`

```typescript
type World = { readonly id: number; readonly isInitialized: boolean; readonly entities: Entity[]; readonly traits: Set<Trait>; [$internal]: WorldInternal; init(...traits: ConfigurableTrait[]): void; spawn(...traits: ConfigurableTrait[]): Entity; has(entity: Entity): boolean; has(trait: Trait): boolean; has(target: Entity | Trait): boolean; add(...traits: ConfigurableTrait[]): void; remove(...traits: Trait[]): void; get<T extends Trait>(trait: T): TraitRecord<ExtractSchema<T>> | undefined; set<T extends Trait>(trait: T, value: TraitValue<ExtractSchema<T>> | SetTraitCallback<T>): void; destroy(): void; reset(): void; query<T extends QueryParameter[]>(key: Query<T>): QueryResult<T>; query<T extends QueryParameter[]>(...parameters: T): QueryResult<T>; queryFirst<T extends QueryParameter[]>(key: Query<T>): Entity | undefined; queryFirst<T extends QueryParameter[]>(...parameters: T): Entity | undefined; onQueryAdd<T extends QueryParameter[]>(key: Query<T>, callback: (entity: Entity) => void): QueryUnsubscriber; onQueryAdd<T extends QueryParameter[]>(parameters: T, callback: (entity: Entity) => void): QueryUnsubscriber; onQueryRemove<T extends QueryParameter[]>(key: Query<T>, callback: (entity: Entity) => void): QueryUnsubscriber; onQueryRemove<T extends QueryParameter[]>(parameters: T, callback: (entity: Entity) => void): QueryUnsubscriber; onAdd<T extends Trait>(trait: T, callback: (entity: Entity) => void): QueryUnsubscriber; onAdd<T extends Trait>(relation: Relation<T>, callback: (entity: Entity, target: Entity) => void): QueryUnsubscriber; onAdd<T extends Trait>(pair: RelationPair<T>, callback: (entity: Entity, target: Entity) => void): QueryUnsubscriber; onAdd(input: Trait | Relation<Trait> | RelationPair, callback: (entity: Entity, target?: Entity) => void): QueryUnsubscriber; onRemove<T extends Trait>(trait: T, callback: (entity: Entity) => void): QueryUnsubscriber; onRemove<T extends Trait>(relation: Relation<T>, callback: (entity: Entity, target: Entity) => void): QueryUnsubscriber; onRemove<T extends Trait>(pair: RelationPair<T>, callback: (entity: Entity, target: Entity) => void): QueryUnsubscriber; onRemove(input: Trait | Relation<Trait> | RelationPair, callback: (entity: Entity, target?: Entity) => void): QueryUnsubscriber; onChange<T extends Trait>(trait: T, callback: (entity: Entity) => void): QueryUnsubscriber; onChange<T extends Trait>(relation: Relation<T>, callback: (entity: Entity, target: Entity) => void): QueryUnsubscriber; onChange<T extends Trait>(pair: RelationPair<T>, callback: (entity: Entity, target: Entity) => void): QueryUnsubscriber; onChange(input: Trait | Relation<Trait> | RelationPair, callback: (entity: Entity, target?: Entity) => void): QueryUnsubscriber; };
```

### `WorldAsk2D`

```typescript
export type WorldAsk2D = { mask?: readonly string[]; skip?: readonly string[]; };
```

### `WorldAsk3D`

```typescript
export type WorldAsk3D = { mask?: readonly string[]; skip?: readonly string[]; };
```

### `WorldHit2D`

```typescript
export type WorldHit2D = { distance: number; position2D: Vector2D; normal2D: Vector2D; body: string; ground: string; };
```

### `WorldHit3D`

```typescript
export type WorldHit3D = { distance: number; position3D: Vector3D; normal3D: Vector3D; body: string; ground: string; };
```

### `WorldQuery2D`

```typescript
export type WorldQuery2D = { ground(position2D: Vector2D, reach: number, ask?: WorldAsk2D): WorldHit2D | null; sweep(from2D: Vector2D, to2D: Vector2D, radius: number, ask?: WorldAsk2D): WorldHit2D | null; sight(from2D: Vector2D, to2D: Vector2D, ask?: WorldAsk2D): WorldHit2D | null; areasAt(position2D: Vector2D): string[]; };
```

### `WorldQuery3D`

```typescript
export type WorldQuery3D = { ground(position3D: Vector3D, reach: number, ask?: WorldAsk3D): WorldHit3D | null; sweep(from3D: Vector3D, to3D: Vector3D, radius: number, ask?: WorldAsk3D): WorldHit3D | null; sight(from3D: Vector3D, to3D: Vector3D, ask?: WorldAsk3D): WorldHit3D | null; areasAt(position3D: Vector3D): string[]; };
```

### `WorldSnapshot`

```typescript
export type WorldSnapshot = { readonly tick: number; readonly hash: string; readonly saved: Json; };
```

### `WorldStateFile`

```typescript
export type WorldStateFile = z.infer<typeof worldStateSchema>;
```

### `WrittenCondition`

```typescript
export type WrittenCondition = z.input<typeof leaf> | { id?: string | undefined; type: 'any' | 'all'; of: readonly WrittenCondition[]; };
```

### `WrittenRule`

```typescript
export type WrittenRule = z.input<typeof ruleSchema>;
```

### `action`

```typescript
export declare function action<Params>(definition: GameAction<Params>): GameAction<Params>;
```

### `actionCatalog`

```typescript
export declare function actionCatalog(extensions: readonly Extension[]): { shapes: Readonly<Record<string, z.ZodType>>; prefixes: readonly string[]; nearest(name: string): string | undefined; };
```

### `actionList`

```typescript
actionList: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>
```

### `add2D`

```typescript
add2D: (one: Vector2D, two: Vector2D, into?: Vector2D) => Vector2D
```

### `add3D`

```typescript
add3D: (one: Vector3D, two: Vector3D, into?: Vector3D) => Vector3D
```

### `addCameraKick`

```typescript
export declare function addCameraKick(state: CameraShakeState, strength: number, direction2D: Vector2D | undefined, tick: number, settings?: CameraShakeSettings): CameraShakeState;
```

### `addCameraTrauma`

```typescript
export declare function addCameraTrauma(state: CameraShakeState, amount: number, tick: number, seed: number, settings?: CameraShakeSettings): CameraShakeState;
```

### `addEffectorEffect2D`

```typescript
export declare function addEffectorEffect2D(engine: Engine, effect: EffectorEffect<Effector2D, Vector2D>): Engine;
```

### `addEffectorEffect3D`

```typescript
export declare function addEffectorEffect3D(engine: Engine, effect: EffectorEffect<Effector3D, Vector3D>): Engine;
```

### `addExtensionMessage`

```typescript
addExtensionMessage: (name: string) => string
```

### `addItem`

```typescript
export declare function addItem(memory: RuleMemory, name: string, count?: number): void;
```

### `addQuality`

```typescript
export declare function addQuality(memory: RuleMemory, name: string, by: number): void;
```

### `adler32`

```typescript
export declare function adler32(bytes: Uint8Array): number;
```

### `angleDegrees`

```typescript
export declare function angleDegrees(low?: number, high?: number): z.ZodNumber;
```

### `angleOf`

```typescript
export declare function angleOf(vertical: number, horizontal: number): number;
```

### `animation2D`

```typescript
animation2D: import("../kinds/kind.ts").ContentKind<{ readonly format: 1; readonly id: string; readonly uid?: import("../index.ts").ResourceUID | undefined; readonly kind: "animation2D"; readonly parameters: { readonly [x: string]: "boolean" | "number" | "trigger"; }; readonly layers: readonly { readonly id: string; readonly start: string; readonly states: readonly { readonly id: string; readonly speed?: number | undefined; readonly speedFrom?: string | undefined; readonly loop?: boolean | undefined; readonly clip: string; }[]; readonly transitions: readonly { readonly id: string; readonly from: string; readonly to: string; readonly when: readonly { readonly parameter: string; readonly is: "!=" | "<" | "<=" | "==" | ">" | ">="; readonly value: number | boolean; }[]; readonly afterEnd?: boolean | undefined; }[]; }[]; }>
```

### `animation3D`

```typescript
animation3D: import("../kinds/kind.ts").ContentKind<{ readonly format: 1; readonly id: string; readonly uid?: import("../index.ts").ResourceUID | undefined; readonly kind: "animation3D"; readonly blendSpaces?: readonly { readonly id: string; readonly x: string; readonly y?: string | undefined; readonly points: readonly { readonly id: string; readonly clip: string; readonly x: number; readonly y?: number | undefined; }[]; readonly sync?: boolean | undefined; }[] | undefined; readonly modifiers?: readonly ({ readonly id: string; readonly weight?: string | number | undefined; readonly type: "lookAt"; readonly joint: string; readonly target: { readonly subject: string; } | { readonly socket: string; } | { readonly position3D: { readonly x: number; readonly y: number; readonly z: number; }; }; readonly maxDegrees?: number | undefined; } | { readonly id: string; readonly weight?: string | number | undefined; readonly type: "aim"; readonly joint: string; readonly target: { readonly subject: string; } | { readonly socket: string; } | { readonly position3D: { readonly x: number; readonly y: number; readonly z: number; }; }; readonly maxDegrees?: number | undefined; readonly axis3D?: { readonly x: number; readonly y: number; readonly z: number; } | undefined; } | { readonly root: string; readonly tip: string; readonly id: string; readonly weight?: string | number | undefined; readonly type: "twoBoneIK"; readonly middle: string; readonly target: { readonly subject: string; } | { readonly socket: string; } | { readonly position3D: { readonly x: number; readonly y: number; readonly z: number; }; }; readonly pole?: { readonly subject: string; } | { readonly socket: string; } | { readonly position3D: { readonly x: number; readonly y: number; readonly z: number; }; } | undefined; } | { readonly root: string; readonly tip: string; readonly id: string; readonly weight?: string | number | undefined; readonly type: "fabrikIK"; readonly target: { readonly subject: string; } | { readonly socket: string; } | { readonly position3D: { readonly x: number; readonly y: number; readonly z: number; }; }; readonly iterations?: number | undefined; } | { readonly root: string; readonly tip: string; readonly id: string; readonly weight?: string | number | undefined; readonly type: "splineIK"; readonly path: string; } | { readonly id: string; readonly weight?: string | number | undefined; readonly type: "springBone"; readonly joints: readonly string[]; readonly stiffness: number; readonly damping: number; readonly gravity?: number | undefined; } | { readonly id: string; readonly weight?: string | number | undefined; readonly type: "boneConstraint"; readonly joint: string; readonly source: string; readonly copy: readonly ("position" | "rotation" | "scale")[]; } | { readonly id: string; readonly weight?: string | number | undefined; readonly type: "retarget"; readonly from: string; } | { readonly id: string; readonly weight?: string | number | undefined; readonly type: "physicalBone"; readonly joints: readonly string[]; readonly blend: string | number; })[] | undefined; readonly parameters: { readonly [x: string]: "boolean" | "number" | "trigger"; }; readonly layers: readonly { readonly id: string; readonly start: string; readonly states: readonly { readonly id: string; readonly speed?: number | undefined; readonly speedFrom?: string | undefined; readonly loop?: boolean | undefined; readonly clip: string; }[]; readonly joints?: readonly string[] | undefined; readonly transitions: readonly { readonly id: string; readonly from: string; readonly to: string; readonly when: readonly { readonly parameter: string; readonly is: "!=" | "<" | "<=" | "==" | ">" | ">="; readonly value: number | boolean; }[]; readonly afterEnd?: boolean | undefined; readonly blendTicks?: number | undefined; }[]; }[]; }>
```

### `animationPlayback`

```typescript
animationPlayback: TraitDefinition<() => { kind: 'animation2D' | 'animation3D'; id: string; values: Record<string, number | boolean>; layers: AnimationPosition[]; }>
```

### `applyOp`

```typescript
export declare function applyOp(files: ContentFiles, op: AtomicOp): Applied;
```

### `applyOverrides`

```typescript
export declare function applyOverrides<Given extends { overrides?: Readonly<Record<string, Readonly<ManifestOverride>>> | undefined; }>(manifest: Given, tags: readonly string[]): Given;
```

### `applyPropertyTracks`

```typescript
export declare function applyPropertyTracks(simulation: Simulation, entity: Entity, tracks: readonly PropertyTrack[] | undefined, at: number, length: number, loop: boolean, unitsPerTick?: number): void;
```

### `applyTransaction`

```typescript
export declare function applyTransaction(files: ContentFiles, transaction: Transaction, kinds: ProjectKinds): Applied;
```

### `arcCosine`

```typescript
arcCosine: (value: number) => number
```

### `assetDigest`

```typescript
export declare function assetDigest(bytes: Uint8Array): string;
```

### `assetHashes`

```typescript
export declare function assetHashes(files: ContentFiles): Sha256[];
```

### `assetSettingsKind`

```typescript
export declare function assetSettingsKind(): import("../kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("../index.ts").ResourceUID | undefined; kind: "assetSettings"; sha256?: string | undefined; class?: string | undefined; pixelArt?: { maxColours: number; palette?: string | undefined; cell?: number | undefined; origin: "ai" | "hand" | "photo" | "unknown"; rawSha256?: string | undefined; originSign?: string | undefined; } | undefined; images?: Record<string, { pixelArt?: { maxColours: number; palette?: string | undefined; cell?: number | undefined; origin: "ai" | "hand" | "photo" | "unknown"; rawSha256?: string | undefined; originSign?: string | undefined; } | undefined; }> | undefined; up?: "y" | "z" | undefined; units?: "cm" | "m" | undefined; height?: number | undefined; longest?: number | undefined; scale?: number | undefined; pivot3D?: { x: number; y: number; z: number; } | undefined; camera?: "props" | "world" | undefined; materials?: Record<string, { material: string; }> | undefined; meshes?: Record<string, { hidden?: boolean | undefined; collider?: "box" | "hull" | "mesh" | "none" | undefined; tags?: string[] | undefined; }> | undefined; clips?: Record<string, { clip: string; }> | undefined; boneMap?: Record<string, string> | undefined; levels?: { near?: number | undefined; middle?: number | undefined; } | undefined; budget?: { triangles?: number | undefined; splats?: number | undefined; textureMegabytes?: number | undefined; gpuMegabytes?: number | undefined; bytes?: number | undefined; } | undefined; import?: Record<string, z.JSONType> | undefined; }>;
```

### `audioBusLayout`

```typescript
audioBusLayout: import("../kinds/kind.ts").ContentKind<AudioBusLayout>
```

### `brightness`

```typescript
brightness: (red: number, green: number, blue: number) => number
```

### `builtInTags`

```typescript
builtInTags: readonly ["web", "itch", "ruken", "wavedash", "desktop", "mobile", "touch", "debug"]
```

### `buzz`

```typescript
export declare function buzz(simulation: Simulation, ms: number): void;
```

### `byType`

```typescript
byType: ({ type }: Readonly<Record<string, unknown>>) => string
```

### `cameraShake`

```typescript
export declare function cameraShake(renderer: Renderer): CameraShakeSample | undefined;
```

### `cameraShakeDefaults`

```typescript
cameraShakeDefaults: CameraShakeSettings
```

### `cameraShakeLimits`

```typescript
cameraShakeLimits: { readonly offsetPixels: { readonly x: 14; readonly y: 11; }; readonly offset3D: { readonly x: 0.14; readonly y: 0.11; }; readonly rollRadians: 0.045; readonly rotateRadians: 0.0209; readonly kickPixels: 10; readonly kick3D: 0.1; }
```

### `cameraShakeState`

```typescript
export declare function cameraShakeState(): CameraShakeState;
```

### `cameraTrauma`

```typescript
export declare function cameraTrauma(impulse: CameraShakeState, time: number, settings?: CameraShakeSettings): number;
```

### `canonicalFiles`

```typescript
export declare function canonicalFiles(texts: Readonly<Record<string, string>>, kinds: Readonly<Record<string, ContentKind | ZodType>>): Record<string, string>;
```

### `canonicalize`

```typescript
export declare function canonicalize(kind: Pick<ContentKind, 'schema'>, value: unknown): Json;
```

### `chance`

```typescript
chance: (simulation: Rolling, share: number) => boolean
```

### `changeEach`

```typescript
changeEach: (change: FieldChange) => FieldChange
```

### `changeFields`

```typescript
changeFields: (changes: Readonly<Record<string, FieldChange>>) => FieldChange
```

### `checkFile`

```typescript
export declare function checkFile(text: string, entry: Entry, kinds: Kinds | Registry, checks?: LinkCheck | readonly LinkCheck[]): Result<unknown>;
```

### `checkFilter`

```typescript
export declare function checkFilter(event: string, filter: TriggerFilter | undefined, check: z.RefinementCtx, path?: (string | number)[]): void;
```

### `checkPath`

```typescript
export declare function checkPath(path: string): string;
```

### `checkProject`

```typescript
export declare function checkProject(files: ContentFiles, kinds: ProjectKinds, options?: Options): readonly ContentProblem[];
```

### `checkTransitions`

```typescript
export declare function checkTransitions(clips: readonly { id: string; }[], rows: readonly MusicTransition[], tempo: MusicTempo | undefined, context: z.RefinementCtx): void;
```

### `checkpoint`

```typescript
export declare function checkpoint(simulation: Simulation): void;
```

### `clamp`

```typescript
export declare function clamp(value: number, least?: number, most?: number): number;
```

### `clampLength2D`

```typescript
export declare function clampLength2D(vector: Vector2D, most: number, into?: Vector2D): Vector2D;
```

### `clearFiredRules`

```typescript
export declare function clearFiredRules(own: SimulationHost): void;
```

### `clip2D`

```typescript
clip2D: import("../kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("../index.ts").ResourceUID | undefined; kind: "clip2D"; frames: readonly { id: string; picture: string; ticks: number; }[]; loop: boolean; markers: readonly { id: string; frame: string; name: string; data?: z.JSONType | undefined; }[]; propertyTracks?: readonly { id: string; target: { trait: string; field: string; } | { object: string; field: string; }; keys: readonly { id: string; at: number; value: number; ease?: "inCubic" | "inOutCubic" | "inOutQuad" | "inQuad" | "linear" | "outBack" | "outCubic" | "outQuad" | "step" | undefined; }[]; }[] | undefined; }>
```

### `clipMarker2D`

```typescript
clipMarker2D: EventKey<ClipMarker>
```

### `clipMarker3D`

```typescript
clipMarker3D: EventKey<ClipMarker>
```

### `clipPicture2D`

```typescript
export declare function clipPicture2D(simulation: Reading, entity: Entity | { id: string; since: number; }): string | undefined;
```

### `clipPictures2D`

```typescript
export declare function clipPictures2D(simulation: Reading, entity: Entity, fallback: string, renderer?: Renderer): string[];
```

### `closeName`

```typescript
export declare function closeName(name: string, known: readonly string[]): string | undefined;
```

### `closestNames`

```typescript
export declare function closestNames(name: string, known: readonly string[]): string;
```

### `combineFeel`

```typescript
export declare function combineFeel(table: FeelTable, events: readonly FeltEvent[], tick: number): FeelMoment;
```

### `commandRunner`

```typescript
export declare function commandRunner<GameState, Subject = undefined>(manager: RuleManager<Subject>, read: (state: State<GameState>, player: number) => { memory: RuleMemory; subject?: Subject; }): NonNullable<Game<GameState>['command']>;
```

### `commitTransaction`

```typescript
export declare function commitTransaction(log: Log, transaction: Transaction, kinds: ProjectKinds, time: string): { ok: true; log: Log; } | Refused;
```

### `conditionList`

```typescript
conditionList: z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly Condition[]; }, WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly Condition[]; }, WrittenCondition>>>
```

### `connectRemote`

```typescript
export declare function connectRemote(port: RemotePort): RemoteClient;
```

### `content`

```typescript
export declare function content<Value>(own: SimulationHost, id: string): Value; export declare function content<Value>(own: SimulationHost, kind: ContentKind<Value>, id: string): DeepReadonly<Value>;
```

### `contentHash`

```typescript
export declare function contentHash(kind: Pick<ContentKind, 'schema'>, value: unknown): string;
```

### `contentIds`

```typescript
export declare function contentIds(simulation: Simulation, kind: ContentKind): readonly string[];
```

### `contentKey`

```typescript
export declare function contentKey(text: string): Result<string, ContentProblem>;
```

### `contentSet`

```typescript
export declare function contentSet(own: SimulationHost): ContentSet;
```

### `contentStep`

```typescript
contentStep: z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodObject<{ id: z.ZodString; }, z.core.$strict>]>
```

### `contentValue`

```typescript
export declare function contentValue<Value>(kind: ContentKind<Value>, data: unknown): Value;
```

### `controlsSchema`

```typescript
controlsSchema: z.ZodObject<{ format: z.ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("../index.ts").ResourceUID, import("../index.ts").ResourceUID, z.core.$ZodTypeInternals<import("../index.ts").ResourceUID, import("../index.ts").ResourceUID>>>; actions: z.ZodArray<z.ZodObject<{ id: z.ZodString; label: z.ZodString; kind: z.ZodEnum<{ button: "button"; stick: "stick"; }>; axis: z.ZodOptional<z.ZodEnum<{ horizontal: "horizontal"; vertical: "vertical"; }>>; keys: z.ZodArray<z.ZodString>; pad: z.ZodArray<z.ZodString>; mouse: z.ZodOptional<z.ZodArray<z.ZodEnum<{ "click:left": "click:left"; "click:middle": "click:middle"; "click:right": "click:right"; move: "move"; "pinch:in": "pinch:in"; "pinch:out": "pinch:out"; scroll: "scroll"; "scroll:down": "scroll:down"; "scroll:left": "scroll:left"; "scroll:right": "scroll:right"; "scroll:up": "scroll:up"; }>>>; canTap: z.ZodOptional<z.ZodBoolean>; touch: z.ZodOptional<z.ZodBoolean>; }, z.core.$strip>>; players: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; keys: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString>>>; }, z.core.$strip>>; layouts: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodString; label: z.ZodOptional<z.ZodString>; says: z.ZodOptional<z.ZodString>; keys: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString>>>; pad: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString>>>; mouse: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString>>>; tap: z.ZodOptional<z.ZodArray<z.ZodString>>; early: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>; }, z.core.$strict>>>; touchLook: z.ZodOptional<z.ZodObject<{ drag: z.ZodString; doubleTap: z.ZodString; }, z.core.$strict>>; aimHelp: z.ZodOptional<z.ZodBoolean>; touchStick: z.ZodOptional<z.ZodEnum<{ fixed: "fixed"; floating: "floating"; }>>; }, z.core.$loose>
```

### `coreKinds`

```typescript
coreKinds: { manifest: import("./kinds/kind.ts").ContentKind<{ format: 2; id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; name: string; size: [number, number]; languages: string[]; start: "menu" | "play"; look3D?: string | undefined; grows?: "both" | "none" | "taller" | "wider" | undefined; orientations?: "both" | "landscape" | "portrait" | undefined; fullscreen?: "optional" | "required" | undefined; overrides?: Record<string, { name?: string | undefined; size?: [number, number] | undefined; look3D?: string | undefined; grows?: "both" | "none" | "taller" | "wider" | undefined; orientations?: "both" | "landscape" | "portrait" | undefined; fullscreen?: "optional" | "required" | undefined; languages?: string[] | undefined; start?: "menu" | "play" | undefined; }> | undefined; attributions?: readonly string[] | undefined; direction?: Record<string, "ltr" | "rtl"> | undefined; extensions: string[]; extensionTargets?: Record<string, Record<string, "refuse" | "strip">> | undefined; kinds?: Record<string, string> | undefined; content: { id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; kind: string; path: string; episode?: string | undefined; }[]; assets: { id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; kind: "font" | "image" | "model3D" | "sound"; surface?: "mesh" | "splat" | undefined; sha256?: string | undefined; bytes?: number | undefined; role?: "figure" | "piece" | undefined; path: string; }[]; }>; palette: import("./kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; kind: "palette"; colours: string[]; }>; emitter: import("./kinds/kind.ts").ContentKind<import("./emitters/schema.ts").Emitter>; feel: import("./kinds/kind.ts").ContentKind<import("./feel/table.ts").FeelTable>; sound: import("./kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; kind: "sound"; file?: string | undefined; voice?: { wave: "noise" | "saw" | "sine" | "square" | "triangle"; hertz: { from: number; to: number; }; seconds: { attack: number; hold: number; release: number; }; seed?: number | undefined; layers?: { wave: "noise" | "saw" | "sine" | "square" | "triangle"; hertz?: { from: number; to: number; } | undefined; seconds?: { attack: number; hold: number; release: number; } | undefined; seed?: number | undefined; id: string; delay?: number | undefined; gain?: number | undefined; }[] | undefined; } | undefined; source?: import("./audio-content/sources.ts").SoundSource | undefined; gain?: number | undefined; pitchSpread?: number | undefined; gainSpread?: number | undefined; distance?: { near: number; far: number; } | undefined; bus?: string | undefined; loop?: { start: number; end: number; } | undefined; mouth?: { tick: number; shape: "closed" | "narrow" | "open" | "rest" | "round" | "teeth" | "tongue" | "wide"; }[] | undefined; }>; audioBusLayout: import("./kinds/kind.ts").ContentKind<import("./audio-content/layout.ts").AudioBusLayout>; pipelines: import("./kinds/kind.ts").ContentKind<import("./pipelines/types.ts").PipelineManifest>; shader: import("./kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; kind: "shader"; use: "filter" | "material"; source: string; fields: { id: string; label: string; type: "colour" | "image" | "number" | "vector2D" | "vector3D"; unit?: "centimetre" | "count" | "decibel" | "degree" | "degreePerSecond" | "frame" | "hertz" | "hour" | "kelvin" | "kilogram" | "lumen" | "lux" | "megabyte" | "metre" | "metrePerSecond" | "metrePerSecondSquared" | "millimetre" | "millisecond" | "newton" | "perSecond" | "percent" | "pixel" | "pixelPerSecond" | "pixelPerSecondSquared" | "second" | "share" | "stop" | "tick" | "tile" | undefined; start: string | number | [number, number] | [number, number, number]; min?: number | undefined; max?: number | undefined; per?: "instance" | "material" | undefined; }[]; }>; clip2D: import("./kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; kind: "clip2D"; frames: readonly { id: string; picture: string; ticks: number; }[]; loop: boolean; markers: readonly { id: string; frame: string; name: string; data?: import("zod").JSONType | undefined; }[]; propertyTracks?: readonly { id: string; target: { trait: string; field: string; } | { object: string; field: string; }; keys: readonly { id: string; at: number; value: number; ease?: "inCubic" | "inOutCubic" | "inOutQuad" | "inQuad" | "linear" | "outBack" | "outCubic" | "outQuad" | "step" | undefined; }[]; }[] | undefined; }>; animation2D: import("./kinds/kind.ts").ContentKind<{ readonly format: 1; readonly id: string; readonly uid?: import("./fields/uid.ts").ResourceUID | undefined; readonly kind: "animation2D"; readonly parameters: { readonly [x: string]: "boolean" | "number" | "trigger"; }; readonly layers: readonly { readonly id: string; readonly start: string; readonly states: readonly { readonly id: string; readonly speed?: number | undefined; readonly speedFrom?: string | undefined; readonly loop?: boolean | undefined; readonly clip: string; }[]; readonly transitions: readonly { readonly id: string; readonly from: string; readonly to: string; readonly when: readonly { readonly parameter: string; readonly is: "!=" | "<" | "<=" | "==" | ">" | ">="; readonly value: number | boolean; }[]; readonly afterEnd?: boolean | undefined; }[]; }[]; }>; messages: import("./kinds/kind.ts").ContentKind<Record<string, string | { declarations?: string[] | undefined; selectors?: string[] | undefined; match: Record<string, string>; }[]>>; messageNotes: import("./kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; kind: "messageNotes"; texts: Record<string, { context?: string | undefined; plurals?: string | undefined; }>; }>; controls: import("./kinds/kind.ts").ContentKind<{ [x: string]: unknown; format: 2; id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; actions: { id: string; label: string; kind: "button" | "stick"; axis?: "horizontal" | "vertical" | undefined; keys: string[]; pad: string[]; mouse?: ("click:left" | "click:middle" | "click:right" | "move" | "pinch:in" | "pinch:out" | "scroll" | "scroll:down" | "scroll:left" | "scroll:right" | "scroll:up")[] | undefined; canTap?: boolean | undefined; touch?: boolean | undefined; }[]; players: { id: string; keys?: Record<string, string[]> | undefined; }[]; layouts?: { id: string; label?: string | undefined; says?: string | undefined; keys?: Record<string, string[]> | undefined; pad?: Record<string, string[]> | undefined; mouse?: Record<string, string[]> | undefined; tap?: string[] | undefined; early?: Record<string, number> | undefined; }[] | undefined; touchLook?: { drag: string; doubleTap: string; } | undefined; aimHelp?: boolean | undefined; touchStick?: "fixed" | "floating" | undefined; }>; episodes: import("zod").ZodObject<{ format: import("zod").ZodType<1, number, import("zod/v4/core").$ZodTypeInternals<1, number>>; id: import("zod").ZodString; uid: import("zod").ZodOptional<import("zod").ZodType<import("./fields/uid.ts").ResourceUID, import("./fields/uid.ts").ResourceUID, import("zod/v4/core").$ZodTypeInternals<import("./fields/uid.ts").ResourceUID, import("./fields/uid.ts").ResourceUID>>>; kind: import("zod").ZodLiteral<"episodes">; episodes: import("zod").ZodArray<import("zod").ZodObject<{ id: import("zod").ZodString; name: import("zod").ZodString; status: import("zod").ZodEnum<{ "coming-soon": "coming-soon"; locked: "locked"; out: "out"; }>; }, import("zod/v4/core").$strip>>; editions: import("zod").ZodArray<import("zod").ZodObject<{ id: import("zod").ZodString; name: import("zod").ZodString; opens: import("zod").ZodArray<import("zod").ZodString>; }, import("zod/v4/core").$strip>>; }, import("zod/v4/core").$loose>; rules: import("./kinds/kind.ts").ContentKind<{ format: 2; id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; kind: "rules"; rules: { id: string; trigger: string; filter?: { who?: string | undefined; target?: string | undefined; effector?: string | undefined; } | undefined; when: ({ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("./rule-content/schema.ts").Condition[]; })[]; then: ({ id: string; type: "notice"; words: string; icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; order?: number | undefined; } | { id: string; type: "rumble"; strength: number; milliseconds?: number | undefined; order?: number | undefined; } | { id: string; type: "setQuality"; name: string; value: number | boolean; order?: number | undefined; } | { id: string; type: "addQuality"; name: string; by: number; order?: number | undefined; } | { id: string; type: "setFlag"; name: string; value: boolean; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "addItem"; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "removeItem"; order?: number | undefined; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; order?: number | undefined; })[]; else?: ({ id: string; type: "notice"; words: string; icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; order?: number | undefined; } | { id: string; type: "rumble"; strength: number; milliseconds?: number | undefined; order?: number | undefined; } | { id: string; type: "setQuality"; name: string; value: number | boolean; order?: number | undefined; } | { id: string; type: "addQuality"; name: string; by: number; order?: number | undefined; } | { id: string; type: "setFlag"; name: string; value: boolean; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "addItem"; order?: number | undefined; } | { name: string; count?: number | undefined; id: string; type: "removeItem"; order?: number | undefined; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; order?: number | undefined; })[] | undefined; priority?: number | undefined; repeat?: "always" | "cooldown" | "once" | undefined; cooldownTicks?: number | undefined; }[]; }>; worldState: import("./kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("./fields/uid.ts").ResourceUID | undefined; kind: "worldState"; qualities: ({ id: string; label: string; type: "flag"; start: boolean; } | { id: string; label: string; type: "number"; start: number; least?: number | undefined; most?: number | undefined; names?: { id: string; label: string; from: number; }[] | undefined; })[]; }>; }
```

### `cosine`

```typescript
cosine: (radians: number) => number
```

### `crc32`

```typescript
export declare function crc32(bytes: Uint8Array, seed?: number): number;
```

### `createAssetServer`

```typescript
export declare function createAssetServer({ read, manifest, development }: Options): AssetServer;
```

### `createCameraRigState`

```typescript
export declare function createCameraRigState<Request extends shots.ShotRequest, Pose>(name: string, adapter: CameraRigAdapter<Request, Pose>): SharedKey<CameraRig<Request, Pose>>; export declare function createCameraRigState<Request extends shots.ShotRequest, Pose, State extends shots.RigState<Request, Pose, Travel>, Travel extends shots.Blend, Inputs extends unknown[]>(name: string, adapter: shots.StatefulAdapter<Simulation, Request, Pose, State, Travel, Inputs>): SharedKey<CameraRig<Request, Pose, State, Inputs> & { readonly rig: State; }>;
```

### `createContentOps`

```typescript
export declare function createContentOps(project: ProjectView, kind: ContentKind, id: string, values?: Json): Plan;
```

### `createEngine`

```typescript
export declare function createEngine(): Engine;
```

### `createFeed`

```typescript
export declare function createFeed(): { hold(inputs: Inputs | null): void; runs(runs: Runs): void; next(real: () => Inputs): Inputs; busy: () => boolean; };
```

### `createFeel`

```typescript
export declare function createFeel(table?: FeelTable): Module;
```

### `createImageChecked`

```typescript
export declare function createImageChecked(width: number, height: number, first: number, second: number, size?: number): { width: number; height: number; bytes: number[]; };
```

### `createImageColour`

```typescript
export declare function createImageColour(width: number, height: number, colour: number): { width: number; height: number; bytes: number[]; };
```

### `createImageGradient`

```typescript
export declare function createImageGradient(width: number, height: number, start: number, end: number): { width: number; height: number; bytes: number[]; };
```

### `createImageNoise`

```typescript
export declare function createImageNoise(width: number, height: number, seed: number): { width: number; height: number; bytes: number[]; };
```

### `createLoadBoundary`

```typescript
export declare function createLoadBoundary(prepare?: PrepareLoad, room?: Room): { predict: (simulation: Simulation | undefined, tick: number) => void; confirm: (tick: number) => void; prune(afterTick: number): void; hold(tick: number, confirmed: number): void; resume(tick: number): void; waiting(): boolean; reset(): void; };
```

### `createRollbackSession`

```typescript
export declare function createRollbackSession<GameState>(game: Game<GameState>, start: Start, options: RollbackOptions): ReturnType<typeof session<GameState>>; export declare function createRollbackSession<GameState>(game: Playable<GameState>, start: Start, options: RollbackOptions): ReturnType<typeof session<GameState>>;
```

### `createRuleManager`

```typescript
export declare function createRuleManager<Subject = undefined>(world?: WorldStateFile): { createMemory(): RuleMemory; registerGameAction(definition: GameAction, options?: { player?: true; }): void; gameActions(): GameAction[]; gameAction(simulation: Simulation, name: string): GameAction | undefined; hasAction(name: string): boolean; registerTrigger(trigger: string | EventKey<unknown>): void; observers(memory: (simulation: Simulation) => RuleMemory, subject?: (simulation: Simulation) => Subject): Observer<unknown>[]; onTrigger(name: string, listener: (event: RuleEvent<Subject> & { simulation: Simulation; }) => void): void; registerCondition(name: string, test: Hook<Subject, boolean>): void; registerAction(name: string, action: RegisteredAction<Subject>['run'], params?: ZodType | Record<string, ZodType>, options?: { player?: true; presentation?: true; }): void; command(simulation: Simulation, memory: RuleMemory, { name, params }: Command, options: RuleOptions<Subject> & { player: number; }): boolean; trace(memory: RuleMemory, test: WrittenCondition, options: RuleOptions<Subject>): import("../world/host.ts").ConditionTrace; test(memory: RuleMemory, tests: readonly WrittenCondition[], options: RuleOptions<Subject>): boolean; run(simulation: Simulation, memory: RuleMemory, list: readonly WrittenAction[], options: RuleOptions<Subject> & { trigger?: string; finish?: boolean; }): void; addRule(rule: WrittenRule): void; addRules: (source: readonly WrittenRule[] | { rules: readonly WrittenRule[]; }) => void; fire(simulation: Simulation, memory: RuleMemory, trigger: string, options: RuleOptions<Subject>): string[]; };
```

### `createRuleMemory`

```typescript
createRuleMemory: () => RuleMemory
```

### `createSaves`

```typescript
export declare function createSaves(store: KeyValue, gameId: string, now: () => number, version?: number, host?: SimulationHost): { list: () => Row[]; stateOf: (slot: string) => SlotState; earlierOf: (slot: string) => Earlier | undefined; playable(): (Row & { earlier?: true; })[]; restoreEarlier: (slot: string) => Result<true>; write(slot: string, state: State<unknown>, about?: RunAbout & { picture?: string; seats?: readonly Seat[]; }): Result<true>; aboutOf(slot: string): RunAbout & { seats?: Seat[]; }; read(slot: string, own?: SimulationHost): Result<State<unknown>>; exportSlot(slot: string): string; importInto(slot: string, text: string): Result<true>; remove(slot: string): Result<true>; canStore(): boolean; };
```

### `createSimulation`

```typescript
export declare function createSimulation<GameState = unknown>(plan: EnginePlan, content: ContentSet, given: Start, context?: { state: SimulationState<GameState>; own: SimulationHost; }): Simulation<GameState>;
```

### `createSimulationHost`

```typescript
export declare function createSimulationHost(name?: string): SimulationHost;
```

### `createStats`

```typescript
export declare function createStats(now: () => number): { count(kind: string): void; time(part: Part, ms: number): void; frameDone(): void; stats(): FrameStats; };
```

### `createTimeTravel`

```typescript
export declare function createTimeTravel(plan: EnginePlan, content: ContentSet, play: Json, options?: TravelOptions): TimeTravel & Disposable;
```

### `cross`

```typescript
cross: (one: Vector3D, two: Vector3D, into?: Vector3D) => Vector3D
```

### `cue`

```typescript
export declare function cue(simulation: Simulation, words: string, options?: { sound?: string; side?: CueSide; }): void;
```

### `curveComponent`

```typescript
export declare function curveComponent(a: number, b: number, c: number, d: number, fraction: number): number;
```

### `damageTrauma`

```typescript
export declare function damageTrauma(share: number): number;
```

### `death`

```typescript
death: (simulation: Simulation, at: number, ticks?: number) => void
```

### `deathTrauma`

```typescript
deathTrauma = 0.5
```

### `decayVelocity`

```typescript
export declare function decayVelocity(velocity: number, ratePerSecond: number, seconds: number): number;
```

### `defaultBindings`

```typescript
export declare function defaultBindings(controls: Controls): Bindings[];
```

### `defineGame`

```typescript
export declare function defineGame<const Keys extends readonly SharedKey<object>[] = readonly [], Started extends object = {}>(definition: { readonly shared?: Keys; start?(options: Start, simulation: Simulation): Started & PlainData<Started>; } & Omit<GameDefinition<NoInfer<SharedThings<Keys> & Started>>, 'shared' | 'start'>): GameDefinition<SharedThings<Keys> & Started>;
```

### `deleteContentOps`

```typescript
export declare function deleteContentOps(project: ProjectView, kind: ContentKind, id: string): Plan;
```

### `describeZodIssue`

```typescript
export declare function describeZodIssue(issue: core.$ZodIssue, overrides?: Partial<Record<string, (issue: core.$ZodIssue) => string | undefined>>): string;
```

### `developModule`

```typescript
export declare function developModule(options?: Options): Module;
```

### `diffFiles`

```typescript
export declare function diffFiles(before: ContentFiles, after: ContentFiles): AtomicOp[];
```

### `directShots`

```typescript
export declare function directShots<Context, Request>(stack: (simulation: Context) => ShotStack<Request>, take: (simulation: Context, request: Request) => string, releaseShot: (simulation: Context, id: string, back?: Transition) => void): { use(simulation: Context, run: string, request: Request): void; release: (simulation: Context, run: string, back?: Transition) => void; };
```

### `distance2D`

```typescript
distance2D: (one: Vector2D, two: Vector2D) => number
```

### `distance3D`

```typescript
distance3D: (one: Readonly<Vector3D>, two: Readonly<Vector3D>) => number
```

### `distanceSquared2D`

```typescript
export declare function distanceSquared2D(one: Vector2D, two: Vector2D): number;
```

### `doorAction`

```typescript
export declare function doorAction(change: (simulation: Simulation, id: string, open: boolean) => void): GameAction<{ door: string; open: boolean; ticks?: number | undefined; }>;
```

### `doorChanged`

```typescript
doorChanged: import("../engine/types.ts").EventKey<{ id: string; open: boolean; }>
```

### `dot`

```typescript
dot: (one: Vector3D, two: Vector3D) => number
```

### `drawFrame`

```typescript
export declare function drawFrame(simulation: Simulation, renderer: Renderer, milliseconds?: number, tickProgress?: number): void; export declare function drawFrame<GameState>(game: Playable<GameState>, state: State<GameState>, milliseconds?: number, tickProgress?: number): void;
```

### `drawGizmo`

```typescript
export declare function drawGizmo(renderer: Renderer, mark: OverlayMark, style?: GizmoStyle): void;
```

### `driftTicks`

```typescript
driftTicks = 30
```

### `ease`

```typescript
export declare function ease(name: EaseName, share: number): number;
```

### `eases`

```typescript
eases: { linear: (share: number) => number; inQuad: (share: number) => number; outQuad: (share: number) => number; inOutQuad: (share: number) => number; inCubic: (share: number) => number; outCubic: (share: number) => number; inOutCubic: (share: number) => number; outBack: (share: number) => number; }
```

### `editDistance`

```typescript
export declare function distance(a: string, b: string): number;
```

### `editionOf`

```typescript
export declare function editionOf(file: Episodes, name: string | undefined): Result<Edition>;
```

### `editorLayer`

```typescript
export declare function editorLayer(renderer: Renderer, canvas: HTMLCanvasElement, open: () => PaneRenderer): { draw: (main: PaneFrame) => void; reset: () => void; };
```

### `editorOverlay`

```typescript
export declare function editorOverlay(renderer: Renderer, scene: OverlayScene | null): void;
```

### `editorPanes`

```typescript
export declare function editorPanes(renderer: Renderer, panes: readonly ViewPane[] | null): void;
```

### `effect`

```typescript
export declare function effect<Item>(name: string, options?: { keep?: 'every' | 'latest'; }): EffectKey<Item>;
```

### `effectorEntered`

```typescript
effectorEntered: import("../engine/types.ts").EventKey<import("../engine/keys.ts").EffectorVisit>
```

### `effectorForces`

```typescript
export declare function effectorForces(simulation: Simulation, dimension: Dimension, affects: Volume['affects'][number]): ((point: Place, velocity: Place) => { x: number; y: number; z: number; }) | undefined;
```

### `effectorLeft`

```typescript
effectorLeft: import("../engine/types.ts").EventKey<import("../engine/keys.ts").EffectorVisit>
```

### `emitter`

```typescript
emitter: ContentKind<Emitter>
```

### `engineFor`

```typescript
export declare function engineFor<GameState>(definition: GameDefinition<GameState>): Engine;
```

### `entitiesOf`

```typescript
export declare function entitiesOf(world: World): Entity[];
```

### `entityCounts`

```typescript
export declare function entityCounts(world: World): { entities: number; traits: [name: string, count: number][]; };
```

### `envelope`

```typescript
export declare function envelope<Kind extends string, Format extends number, Id extends z.ZodType>(kind: Kind, format: Format, id: Id): { format: z.ZodType<Format, number, z.core.$ZodTypeInternals<Format, number>>; id: Id; uid: z.ZodOptional<z.ZodType<ResourceUID, ResourceUID, z.core.$ZodTypeInternals<ResourceUID, ResourceUID>>>; kind: z.ZodLiteral<Kind>; };
```

### `episodeLoaded`

```typescript
episodeLoaded: (episode: string, own: SimulationHost) => boolean
```

### `episodesSchema`

```typescript
episodesSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("../index.ts").ResourceUID, import("../index.ts").ResourceUID, z.core.$ZodTypeInternals<import("../index.ts").ResourceUID, import("../index.ts").ResourceUID>>>; kind: z.ZodLiteral<"episodes">; episodes: z.ZodArray<z.ZodObject<{ id: z.ZodString; name: z.ZodString; status: z.ZodEnum<{ "coming-soon": "coming-soon"; locked: "locked"; out: "out"; }>; }, z.core.$strip>>; editions: z.ZodArray<z.ZodObject<{ id: z.ZodString; name: z.ZodString; opens: z.ZodArray<z.ZodString>; }, z.core.$strip>>; }, z.core.$loose>
```

### `event`

```typescript
export declare function event<Payload>(name: string): EventKey<Payload>;
```

### `extensionProblems`

```typescript
export declare function extensionProblems(listed: readonly string[], given: readonly Extension[], lineOf: (index: number) => number): Problem[];
```

### `faceFrom`

```typescript
export declare function faceFrom(own: SimulationHost | Renderer, facing: Facing): void;
```

### `fade`

```typescript
fade: (simulation: Simulation, at: number, out: number, hold: number, durationIn: number) => void
```

### `feedback`

```typescript
export declare function feedback(simulation: Simulation, one: Feedback): void;
```

### `feel`

```typescript
feel: ContentKind<FeelTable>
```

### `feelParticles`

```typescript
export declare function feelParticles(renderer: Renderer): (Burst & { time: EmitterTime; })[];
```

### `feelShake`

```typescript
export declare function feelShake(renderer: Renderer): Readonly<Shake> | undefined;
```

### `feelTarget`

```typescript
export declare function feelTarget(renderer: Renderer, source: unknown): { squash: number; flash: number; } | undefined;
```

### `field`

```typescript
export declare function field<Schema extends z.ZodType>(schema: Schema, meta: FieldMeta): Schema;
```

### `fieldActionOps`

```typescript
export declare function fieldActionOps(files: ContentFiles, file: string, path: ContentPath, action: FieldAction): Result<readonly AtomicOp[]>;
```

### `fieldActionSchema`

```typescript
fieldActionSchema: z.ZodObject<{ id: z.ZodString; label: z.ZodString; help: z.ZodOptional<z.ZodString>; tool: z.ZodOptional<z.ZodString>; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodJSONSchema>>; set: z.ZodOptional<z.ZodArray<z.ZodObject<{ path: z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodObject<{ id: z.ZodString; }, z.core.$strict>]>>; to: z.ZodOptional<z.ZodJSONSchema>; }, z.core.$strict>>>; }, z.core.$strict>
```

### `fieldActionsAt`

```typescript
export declare function fieldActionsAt(schema: ZodType, value: Json, path: ContentPath): readonly FieldAction[] | undefined;
```

### `fieldUnits`

```typescript
fieldUnits: readonly ["metre", "centimetre", "millimetre", "pixel", "tile", "degree", "second", "millisecond", "tick", "frame", "hour", "percent", "share", "count", "lumen", "lux", "kelvin", "decibel", "stop", "hertz", "kilogram", "newton", "megabyte", "metrePerSecond", "metrePerSecondSquared", "pixelPerSecond", "pixelPerSecondSquared", "degreePerSecond", "perSecond"]
```

### `fileUid`

```typescript
fileUid: z.ZodOptional<z.ZodType<ResourceUID, ResourceUID, z.core.$ZodTypeInternals<ResourceUID, ResourceUID>>>
```

### `findSubject`

```typescript
export declare function findSubject(simulation: SimulationView | Simulation, subject: Subject, player?: number): FoundSubject | undefined;
```

### `fireClipMarkers`

```typescript
export declare function fireClipMarkers(simulation: Simulation, event: EventKey<ClipMarker>, entity: Entity, clip: string, markers: readonly Marker[], before: number, after: number, length: number, loop: boolean): void;
```

### `firedRules`

```typescript
firedRules: (own: SimulationHost) => readonly FiredRule[]
```

### `firstUid`

```typescript
export declare function firstUid(kind: string, id: string): ResourceUID;
```

### `fitScale`

```typescript
export declare function fitScale(boxWidth: number, boxHeight: number, width: number, height: number, whole: boolean): number;
```

### `flagOf`

```typescript
flagOf: (memory: RuleMemory, name: string) => boolean
```

### `gameFromPlan`

```typescript
export declare function gameFromPlan<GameState>(definition: GameDefinition<GameState>, plan?: EnginePlan, renderer?: Renderer | (() => Renderer)): Game<GameState>;
```

### `gameStore`

```typescript
export declare function gameStore(simulation: Simulation | SimulationView, name: string): import("../index.ts").ReadableStore<unknown> | undefined;
```

### `gameTick`

```typescript
export declare function gameTick(source: Ticking | { readonly state: Ticking; }): number;
```

### `gameplay2D`

```typescript
gameplay2D: { effector2D: z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; effect: z.ZodString; strength: z.ZodNumber; affects: z.ZodReadonly<z.ZodArray<z.ZodEnum<{ bodies: "bodies"; particles: "particles"; springs: "springs"; }>>>; enabled: z.ZodBoolean; params: z.ZodOptional<z.ZodJSONSchema>; shape: z.ZodUnion<readonly [z.ZodObject<{ box: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ circle: z.ZodNumber; }, z.core.$strict>]>; direction2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>; interact2D: z.ZodObject<{ reach: z.ZodNumber; options: z.ZodReadonly<z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; when: z.ZodOptional<z.ZodReadonly<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("../rule-content/schema.ts").Condition[]; }, import("../rule-content/schema.ts").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("../rule-content/schema.ts").Condition[]; }, import("../rule-content/schema.ts").WrittenCondition>>>>>; holdTicks: z.ZodOptional<z.ZodInt>; then: z.ZodReadonly<z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>>; }, z.core.$strict>>>; }, z.core.$strict>; }
```

### `gameplay3D`

```typescript
gameplay3D: { navigation3D: z.ZodUnion<readonly [z.ZodEnum<{ blocked: "blocked"; walkable: "walkable"; }>, z.ZodNumber]>; effector3D: z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; effect: z.ZodString; strength: z.ZodNumber; affects: z.ZodReadonly<z.ZodArray<z.ZodEnum<{ bodies: "bodies"; particles: "particles"; springs: "springs"; }>>>; enabled: z.ZodBoolean; params: z.ZodOptional<z.ZodJSONSchema>; shape: z.ZodUnion<readonly [z.ZodObject<{ box: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ sphere: z.ZodNumber; }, z.core.$strict>]>; direction3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>; interact3D: z.ZodObject<{ reach: z.ZodNumber; options: z.ZodReadonly<z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; when: z.ZodOptional<z.ZodReadonly<z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("../rule-content/schema.ts").Condition[]; }, import("../rule-content/schema.ts").WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly import("../rule-content/schema.ts").Condition[]; }, import("../rule-content/schema.ts").WrittenCondition>>>>>; holdTicks: z.ZodOptional<z.ZodInt>; then: z.ZodReadonly<z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>>; }, z.core.$strict>>>; }, z.core.$strict>; }
```

### `gradeData`

```typescript
export declare function gradeData(g: GradeSettings, options?: GradeOptions, into?: Float32Array): Float32Array<ArrayBufferLike>;
```

### `gradeSchema`

```typescript
gradeSchema: z.ZodObject<{ deband: z.ZodOptional<z.ZodBoolean>; exposure: z.ZodOptional<z.ZodNumber>; brilliance: z.ZodOptional<z.ZodNumber>; contrast: z.ZodOptional<z.ZodNumber>; highlights: z.ZodOptional<z.ZodNumber>; shadows: z.ZodOptional<z.ZodNumber>; whites: z.ZodOptional<z.ZodNumber>; blacks: z.ZodOptional<z.ZodNumber>; temperature: z.ZodOptional<z.ZodNumber>; tint: z.ZodOptional<z.ZodNumber>; vibrance: z.ZodOptional<z.ZodNumber>; saturation: z.ZodOptional<z.ZodNumber>; lift: z.ZodOptional<z.ZodNumber>; gamma: z.ZodOptional<z.ZodNumber>; gain: z.ZodOptional<z.ZodNumber>; vignette: z.ZodOptional<z.ZodNumber>; grain: z.ZodOptional<z.ZodNumber>; sharpness: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>
```

### `group`

```typescript
export declare function group<System>(name: string, systems: readonly System[], options?: GroupOptions): SystemGroup<System>;
```

### `hasListener`

```typescript
export declare function hasListener(own: SimulationHost | Renderer): boolean;
```

### `hashEveryTicks`

```typescript
hashEveryTicks = 30
```

### `hashState`

```typescript
export declare function hashState(state: SimulationState | Simulation): string;
```

### `headBob`

```typescript
export declare function headBob(own: SimulationHost | Renderer): boolean;
```

### `heldBatchSchema`

```typescript
heldBatchSchema: z.ZodType<HeldBatch>
```

### `heldTicks`

```typescript
heldTicks: (simulation: InputSource, action: string, player?: number) => number
```

### `hint`

```typescript
export declare function hint(simulation: Simulation, one: Hint): void;
```

### `hitFlash`

```typescript
hitFlash: (simulation: Simulation, strength: number, from2D?: Vector2D) => void
```

### `hitMark`

```typescript
export declare function hitMark(simulation: Simulation, place: Place, options?: { defeat?: boolean; sound?: string; }): void;
```

### `hostOf`

```typescript
export declare function hostOf(state: object): SimulationHost;
```

### `hostSuite`

```typescript
export declare function hostSuite(makeHost: () => HostPort | Promise<HostPort>): Promise<void>;
```

### `hudEvent`

```typescript
export declare function hudEvent(simulation: Simulation, name: string, player?: number): void;
```

### `hudWhile`

```typescript
export declare function hudWhile(simulation: Simulation, name: string, player?: number): void;
```

### `inReach`

```typescript
export declare function inReach(simulation: Simulation): boolean;
```

### `inScene`

```typescript
inScene: RelationDefinition
```

### `inputDelayTicks`

```typescript
inputDelayTicks = 2
```

### `insideView`

```typescript
export declare function insideView({ scale, origin: [x, y], view }: Shown, box?: Rectangle): View;
```

### `inspectionClient`

```typescript
export declare function inspectionClient<GameState>(read: () => SimulationState<GameState> | undefined, hold: (inputs: Inputs | null) => void): { state(): import("../simulation/run.ts").SavedRun<GameState> | undefined; hash(): string; feed: (inputs: Inputs | null) => void; };
```

### `inspectorFields`

```typescript
export declare function inspectorFields(schema: ZodType): { actions: FieldAction[]; components: string[]; };
```

### `interacted`

```typescript
interacted: import("../engine/types.ts").EventKey<{ target: string; option: string; subject: import("../engine/types.ts").Subject; player?: number; }>
```

### `interactionRules`

```typescript
export declare function interactionRules<Subject>(manager: RuleManager<Subject>, read: (simulation: Simulation) => { memory: RuleMemory; subject: Subject; }): SharedKey<() => { allowed: (option: Option, player: number) => boolean; run: (option: Option, player: number) => void; }, "interactionRules">;
```

### `inverseLerp`

```typescript
export declare function inverseLerp(from: number, to: number, value: number): number;
```

### `invertOp`

```typescript
export declare function invertOp(op: AtomicOp): AtomicOp;
```

### `invertTransaction`

```typescript
export declare function invertTransaction(transaction: Transaction, id: string, base: number): Transaction;
```

### `isDown`

```typescript
isDown: (simulation: InputSource, action: string, player?: number) => boolean
```

### `isOpen`

```typescript
export declare function isOpen(edition: Edition, episode: Episode): boolean;
```

### `isSavedStore`

```typescript
export declare function isSavedStore(key: SharedKey<unknown>): boolean;
```

### `itemCountOf`

```typescript
itemCountOf: (memory: RuleMemory, name: string) => number
```

### `joinBytes`

```typescript
export declare function joinBytes(parts: readonly Uint8Array[]): Uint8Array;
```

### `jsonKeyRow`

```typescript
jsonKeyRow: (text: string, key: string) => number
```

### `jumpTiming`

```typescript
export declare function jumpTiming(timers: DeepReadonly<JumpTimers>, input: { jumpPressed: boolean; jumpHeld: boolean; }, { rise, grounded }: { rise: number; grounded: boolean; }, tick: number, settings: JumpSettings): { timers: { lastGround: number | null; pressed: number | null; airJumps: number; cut: boolean; }; jumped: boolean; rise: number; gravityShare: number; };
```

### `kind`

```typescript
export declare function kind<Value>(definition: ContentKind<Value>): ContentKind<Value>;
```

### `kindOf`

```typescript
export declare function kindOf(file: string, value: Json, kinds: ProjectKinds): ContentKind | undefined;
```

### `kindsOf`

```typescript
export declare function kindsOf(extensions: readonly Extension[]): Record<string, ZodType | ContentKind>;
```

### `landingTrauma`

```typescript
export declare function landingTrauma(speed: number, hardLanding: number): number;
```

### `layoutBindings`

```typescript
export declare function layoutBindings(controls: Controls, layoutId: string): Bindings[];
```

### `length2D`

```typescript
length2D: (vector: Vector2D) => number
```

### `length3D`

```typescript
length3D: (vector: Vector3D) => number
```

### `lerp2D`

```typescript
lerp2D: (from: Vector2D, to: Vector2D, share: number, into?: Vector2D) => Vector2D
```

### `lerp`

```typescript
export declare function lerp(from: number, to: number, share: number): number;
```

### `listenFrom2D`

```typescript
export declare function listenFrom2D(renderer: Renderer, position2D: Vector2D, width: number, facing?: number): void;
```

### `listenFrom3D`

```typescript
export declare function listenFrom3D(renderer: Renderer, position3D: Vector3D, forward: Vector3D, up3D: Vector3D, options?: { head?: boolean; }): void;
```

### `listenToRules`

```typescript
export declare function listenToRules(own: SimulationHost, receive?: RuleListener): () => void;
```

### `loadAssetBundle`

```typescript
export declare function loadAssetBundle<Value extends object>(assets: AssetServer, name: string, prepare: (read: (ids: readonly string[]) => Promise<Record<string, unknown>>) => Promise<Value>): Promise<Awaited<Value> & { release: () => void; }>;
```

### `loadEpisode`

```typescript
export declare function loadEpisode(read: Read, episode: string, own: SimulationHost): Promise<Result<void>>;
```

### `loadGame`

```typescript
loadGame: (read: Read, into?: SimulationHost, options?: LoadOptions) => Promise<Result<Content>>
```

### `lose`

```typescript
lose: (simulation: Simulation) => void
```

### `marker`

```typescript
export declare function marker(simulation: Simulation, one: Marker | (Mark & Position)): void;
```

### `matchesFilter`

```typescript
export declare function matchesFilter<Subject>(event: RuleEvent<Subject> & { simulation: Simulation; }, filter?: TriggerFilter): boolean;
```

### `mementoCount`

```typescript
mementoCount: number
```

### `memoryFolder`

```typescript
export declare function memoryFolder(files?: Readonly<Record<string, Uint8Array>>): FolderFiles & { readonly writes: number; stopAfter(count: number): void; };
```

### `memoryHost`

```typescript
export declare function memoryHost(options?: { owned?: readonly string[]; }): HostPort;
```

### `memoryPorts`

```typescript
export declare function memoryPorts(session: RemoteSession, peer?: RemoteSession): readonly [RemotePort, RemotePort];
```

### `memorySync`

```typescript
export declare function memorySync(kinds?: ProjectKinds, now?: () => string): SyncPort;
```

### `messageNotes`

```typescript
messageNotes: import("../kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("../index.ts").ResourceUID | undefined; kind: "messageNotes"; texts: Record<string, { context?: string | undefined; plurals?: string | undefined; }>; }>
```

### `messagePort`

```typescript
export declare function messagePort(target: Window, options: RemoteSession): RemotePort;
```

### `modelBudgets`

```typescript
export declare function modelBudgets(): { sides: { 'prop-small': number; prop: number; 'prop-large': number; structure: number; tree: number; foliage: number; soft: number; figure: number; }; limits: (kind: "foliage" | "prop" | "prop-large" | "prop-small" | "soft" | "structure" | "tree") => { lod0: 1500 | 3000 | 4000 | 6000 | 12000 | 20000; lod1: 400 | 800 | 1000 | 1500 | 3000 | 5000; far: 10 | 14 | 24 | 40; side: number; textureBytes: number; }; figureTriangles: number; targets: { readonly 'prop-small': readonly [1500, 400, 10]; readonly prop: readonly [4000, 1000, 14]; readonly 'prop-large': readonly [12000, 3000, 24]; readonly structure: readonly [20000, 5000, 40]; readonly tree: readonly [6000, 1500, 24]; readonly foliage: readonly [3000, 800, 14]; readonly soft: readonly [3000, 800, 14]; }; };
```

### `monitor`

```typescript
export declare function monitor(simulation: Simulation, channel: string, value: MonitorValue): void;
```

### `mostCatchUpTicks`

```typescript
mostCatchUpTicks = 10
```

### `mostPlayTicks`

```typescript
mostPlayTicks = 36000
```

### `mostRollbackTicks`

```typescript
mostRollbackTicks = 12
```

### `motionLevel`

```typescript
export declare function motionLevel(own: SimulationHost | Renderer): Level;
```

### `mouseButtons`

```typescript
mouseButtons: readonly ['click:left', 'click:right', 'click:middle', 'scroll:up', 'scroll:down', 'scroll:left', 'scroll:right', 'pinch:in', 'pinch:out']
```

### `mouseSticks`

```typescript
mouseSticks: readonly ['scroll', 'move']
```

### `moveToward2D`

```typescript
export declare function moveToward2D(from: Vector2D, to: Vector2D, step: number, into?: Vector2D): Vector2D;
```

### `multiplyQuaternions`

```typescript
export declare function multiplyQuaternions(left: Quaternion, right: Quaternion): { x: number; y: number; z: number; w: number; };
```

### `musicTempo`

```typescript
musicTempo: z.ZodObject<{ beatsPerMinute: z.ZodNumber; beatsPerBar: z.ZodInt; }, z.core.$strict>
```

### `musicTransitions`

```typescript
musicTransitions: z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; from: z.ZodString; to: z.ZodString; at: z.ZodEnum<{ bar: "bar"; beat: "beat"; end: "end"; now: "now"; }>; fadeBeats: z.ZodOptional<z.ZodNumber>; stinger: z.ZodOptional<z.ZodString>; }, z.core.$strict>>
```

### `nameActions`

```typescript
nameActions: import("../fields/steps.ts").FieldChange
```

### `nameConditions`

```typescript
nameConditions: import("../fields/steps.ts").FieldChange
```

### `navigation3D`

```typescript
navigation3D: z.ZodUnion<readonly [z.ZodEnum<{ blocked: "blocked"; walkable: "walkable"; }>, z.ZodNumber]>
```

### `nearestIndex2D`

```typescript
export declare function nearestIndex2D(from: Vector2D, places: readonly Vector2D[]): number;
```

### `newAudioBusLayout`

```typescript
export declare function newAudioBusLayout(): AudioBusLayout;
```

### `newState`

```typescript
export declare function newState<GameState>(source: Game<GameState>, given: Start, own?: SimulationHost): State<GameState>; export declare function newState<GameState>(source: Playable<GameState>, given: Start, own?: SimulationHost): State<GameState>;
```

### `newUid`

```typescript
export declare function newUid(taken: ReadonlySet<ResourceUID>, kind: string, id: string): ResourceUID;
```

### `nextAfter`

```typescript
export declare function nextAfter(file: Episodes, id: string): Episode | undefined;
```

### `nextHoldTicks`

```typescript
nextHoldTicks = 24
```

### `nextLit`

```typescript
export declare function nextLit(lit: number, counts: readonly number[], pressed: boolean, held: number): number;
```

### `normalize2D`

```typescript
export declare function normalize2D(vector: Vector2D, into?: Vector2D): Vector2D;
```

### `normalize3D`

```typescript
export declare function normalize3D(vector: Vector3D, into?: Vector3D): Vector3D;
```

### `normalizeQuaternion`

```typescript
export declare function normalizeQuaternion(quaternion: Quaternion): Quaternion;
```

### `notice`

```typescript
export declare function notice(simulation: Simulation, word: string, { icon, count, fills, player, }?: { icon?: string | undefined; count?: number | undefined; fills?: Record<string, string> | undefined; player?: number | undefined; }): void;
```

### `observe`

```typescript
export declare function observe<Payload>(key: EventKey<Payload>, run: Observer<Payload>['run']): Observer<Payload>;
```

### `oklab`

```typescript
export declare function oklab(hex: string): readonly [number, number, number];
```

### `openRenderer`

```typescript
export declare function openRenderer(plan: EnginePlan, options: RendererOptions): Promise<Renderer>;
```

### `opsSchema`

```typescript
opsSchema: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ file: z.ZodString; path: z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodObject<{ id: z.ZodString; }, z.core.$strict>]>>; op: z.ZodLiteral<"set">; from: z.ZodOptional<z.ZodJSONSchema>; to: z.ZodOptional<z.ZodJSONSchema>; }, z.core.$strict>, z.ZodObject<{ file: z.ZodString; path: z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodObject<{ id: z.ZodString; }, z.core.$strict>]>>; op: z.ZodLiteral<"insert">; value: z.ZodJSONSchema; after: z.ZodNullable<z.ZodString>; }, z.core.$strict>, z.ZodObject<{ file: z.ZodString; path: z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodObject<{ id: z.ZodString; }, z.core.$strict>]>>; op: z.ZodLiteral<"remove">; value: z.ZodJSONSchema; after: z.ZodNullable<z.ZodString>; }, z.core.$strict>, z.ZodObject<{ file: z.ZodString; path: z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodObject<{ id: z.ZodString; }, z.core.$strict>]>>; op: z.ZodLiteral<"move">; id: z.ZodString; from: z.ZodNullable<z.ZodString>; to: z.ZodNullable<z.ZodString>; }, z.core.$strict>, z.ZodObject<{ file: z.ZodString; path: z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodObject<{ id: z.ZodString; }, z.core.$strict>]>>; op: z.ZodLiteral<"setCells">; cells: z.ZodArray<z.ZodObject<{ index: z.ZodNumber; from: z.ZodNumber; to: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>, z.ZodObject<{ op: z.ZodLiteral<"createFile">; file: z.ZodString; value: z.ZodJSONSchema; }, z.core.$strict>, z.ZodObject<{ op: z.ZodLiteral<"deleteFile">; file: z.ZodString; value: z.ZodJSONSchema; }, z.core.$strict>, z.ZodObject<{ op: z.ZodLiteral<"renameFile">; file: z.ZodString; to: z.ZodString; }, z.core.$strict>], "op">>
```

### `orderProblemDetails`

```typescript
export declare function orderProblemDetails<GameState>(game: GameDefinition<GameState>): Record<ScheduleName, OrderProblem[]>; export declare function orderProblemDetails(...args: Parameters<typeof groupProblems>): OrderProblem[];
```

### `orderProblems`

```typescript
export declare function orderProblems(group: string, sets: readonly Ordered[]): string[];
```

### `ordered`

```typescript
export declare function ordered<Item extends Ordered>(group: string, sets: readonly Item[]): Item[];
```

### `over`

```typescript
over: <GameState>(state: State<GameState>) => boolean
```

### `paeth`

```typescript
export declare function paeth(left: number, above: number, upperLeft: number): number;
```

### `pagePoint2D`

```typescript
export declare function pagePoint2D(place: Place, shown: Shown, parent: Pick<Rectangle, 'left' | 'top'>): { x: number; y: number; visible: boolean; };
```

### `palette`

```typescript
palette: import("./kind.ts").ContentKind<{ format: 1; id: string; uid?: import("../index.ts").ResourceUID | undefined; kind: "palette"; colours: string[]; }>
```

### `parseJson`

```typescript
export declare function parseJson(text: string): Parsed;
```

### `particlesAt2D`

```typescript
export declare function particlesAt2D(emitter: Emitter, time: EmitterTime, effectors?: readonly Effector2D[]): readonly (ParticleLook & { position2D: Vector2D; })[];
```

### `particlesAt3D`

```typescript
export declare function particlesAt3D(emitter: Emitter, time: EmitterTime, effectors?: readonly Effector3D[]): readonly Particle3D[];
```

### `pauseScene`

```typescript
export declare function pauseScene(simulation: Simulation, id: string, paused: boolean): void;
```

### `pickTarget`

```typescript
export declare function pickTarget(state: Ticking, target: Target, from: Vector2D, facing: Vector2D, things: readonly Reachable[], { reach, holdTicks }?: { reach?: number; holdTicks?: number; }): Target;
```

### `pickViews`

```typescript
export declare function pickViews(renderer: Renderer): ReturnType<typeof create>;
```

### `picking`

```typescript
picking: RendererKey<Picking>
```

### `placeSound2D`

```typescript
export declare function placeSound2D(position2D: Vector2D, listener: Listener2D, { near, far }?: { near: number; far: number; }): { pan: number; gain: number; };
```

### `placeSound3D`

```typescript
export declare function placeSound3D(position3D: Vector3D, listener: Listener3D, { near, far }?: { near: number; far: number; }): { pan: number; gain: number; bearing: number; lift?: 'above' | 'below'; };
```

### `placeSubject`

```typescript
export declare function placeSubject(simulation: Simulation, subject: Subject, place: Place, player?: number): void;
```

### `planFor`

```typescript
export declare function planFor<GameState>(definition: GameDefinition<GameState>): EnginePlan;
```

### `playAnimation2D`

```typescript
export declare function playAnimation2D(simulation: Simulation, entity: Entity, id: string): void;
```

### `playAnimation3D`

```typescript
export declare function playAnimation3D(simulation: Simulation, entity: Entity, id: string): void;
```

### `playBackground`

```typescript
export declare function playBackground(simulation: Simulation, id: string, options?: TrackOptions): void;
```

### `playClip2D`

```typescript
export declare function playClip2D(simulation: Simulation, entity: Entity, clip: string): void;
```

### `playMusic`

```typescript
export declare function playMusic(simulation: Simulation, id: string, options?: TrackOptions): void;
```

### `playSound`

```typescript
export declare function playSound(simulation: Simulation, id: string, options?: SoundOptions): void;
```

### `playerFieldOfView`

```typescript
export declare function playerFieldOfView(own: SimulationHost | Renderer): number | undefined;
```

### `playersJoined`

```typescript
playersJoined: (simulation: Simulation) => readonly number[]
```

### `playersLeft`

```typescript
playersLeft: (simulation: Simulation) => readonly number[]
```

### `playing`

```typescript
playing: <GameState>(state: State<GameState>) => boolean
```

### `pluralCategories`

```typescript
export declare function pluralCategories(language: string): readonly PluralCategory[];
```

### `pluralCategoryNames`

```typescript
pluralCategoryNames: readonly ["zero", "one", "two", "few", "many", "other"]
```

### `popup`

```typescript
export declare function popup(simulation: Simulation, word: string, { player }?: { player?: number; }): void;
```

### `position2D`

```typescript
position2D: TraitDefinition<{ x: number; y: number; }>
```

### `positiveNumber`

```typescript
export declare function positiveNumber(): z.ZodNumber;
```

### `presentationFlag`

```typescript
export declare function presentationFlag(definition: PresentationFlag): PresentationFlag;
```

### `presentationFlagOn`

```typescript
export declare function presentationFlagOn(from: SimulationView | Renderer, id: string): boolean;
```

### `projectKinds`

```typescript
export declare function projectKinds(kinds: Readonly<Record<string, ContentKind | ZodType | Registration>>, own?: Readonly<Record<string, object>>): ProjectKinds;
```

### `projectView`

```typescript
export declare function viewOf(files: ContentFiles, graph: ReferenceGraph): ProjectView;
```

### `pullPickup2D`

```typescript
export declare function pullPickup2D(pickup: Vector2D, player: Vector2D, { pullReach, takeReach, speed }: { pullReach: number; takeReach: number; speed: number; }): 'idle' | 'pulled' | 'taken';
```

### `qualityOf`

```typescript
qualityOf: (memory: RuleMemory, name: string) => number | boolean
```

### `random`

```typescript
export declare function random(simulation: Rolling): number;
```

### `randomInteger`

```typescript
randomInteger: (state: Seeded, least: number, most: number) => number
```

### `randomPick`

```typescript
export declare function randomPick<Item>(state: Seeded, list: readonly Item[]): Item | undefined;
```

### `readContent`

```typescript
export declare function readContent<Value>(kind: ContentKind<Value>, data: unknown, given?: { file?: string; shape?: Shape | undefined; }): Result<Value, PlacedProblem>;
```

### `readPngChunks`

```typescript
export declare function readPngChunks(bytes: Uint8Array): PngChunk[];
```

### `rebase`

```typescript
export declare function rebase(local: readonly Transaction[], remote: readonly Transaction[], files: ContentFiles): { rebased: readonly Transaction[]; conflicts: readonly { transaction: string; conflict: Conflict; }[]; };
```

### `reconcile`

```typescript
export declare function reconcile(request: ReconcileRequest, kinds: ProjectKinds, head: () => Head, missing: SyncPort['missingBlobs'], submit: (transaction: Transaction) => Promise<SubmitResult>): Promise<ReconcileResult>;
```

### `recordChanges`

```typescript
export declare function recordChanges(source: Simulation | SimulationHost, keep?: number, fold?: boolean): () => import("../schedule/changes.ts").Change[];
```

### `recordId`

```typescript
recordId: RecordId
```

### `recordPlay`

```typescript
export declare function recordPlay<GameState>(game: Playable<GameState>, start: Start, about?: { game: string; build: string; }, own?: SimulationHost): { push(inputs: Inputs): State<GameState>; edit(transaction: Transaction): Applied; finish(): Play; };
```

### `recordRound`

```typescript
export declare function recordRound(state: State<unknown>, options?: { every?: number; most?: number; }): { note(inputs: Inputs): void; stepped(state: State<unknown>, marked: boolean): void; finish(state: State<unknown>): Round; };
```

### `referenceGraph`

```typescript
export declare function referenceGraph(files: ContentFiles, kinds: ReadonlyMap<string, ContentKind>, sourceFiles?: ReadonlyMap<string, string>): ReferenceGraph;
```

### `registerFeelDefaults`

```typescript
export declare function registerFeelDefaults(simulation: Simulation, entries: readonly FeelEntry[]): void;
```

### `relation`

```typescript
export declare function relation(name: string, options?: { exclusive?: boolean; }): RelationDefinition;
```

### `removeItem`

```typescript
export declare function removeItem(memory: RuleMemory, name: string, count?: number): void;
```

### `renameOps`

```typescript
export declare function renameOps(files: ContentFiles, graph: ReferenceGraph, kind: string, from: string, to: string): Plan;
```

### `rendererHost`

```typescript
export declare function rendererHost(renderer: Renderer): SimulationHost;
```

### `rendererShared`

```typescript
export declare function rendererShared<Value>(name: string, methods: RendererFactory<Value>): RendererKey<Value>;
```

### `repairOps`

```typescript
export declare function repairOps(files: ContentFiles, graph: ReferenceGraph, inventory?: Assets, problems?: readonly ContentProblem[]): Plan;
```

### `replaceContent`

```typescript
export declare function replaceContent(id: string, text: string, own: SimulationHost): Result<unknown>;
```

### `replayPlay`

```typescript
export declare function replayPlay<GameState>(game: Game<GameState>, play: Play, own?: SimulationHost): { state: State<GameState>; hash: string; same: boolean; }; export declare function replayPlay<GameState>(game: Playable<GameState>, play: Play, own?: SimulationHost): { state: State<GameState>; hash: string; same: boolean; };
```

### `requestLoad`

```typescript
export declare function requestLoad(simulation: Simulation, id: string): void;
```

### `resolvePalette`

```typescript
export declare function resolvePalette(name: string, resurrect64: readonly string[], read: (path: string, from: 'local' | 'public') => unknown): readonly string[];
```

### `restartSimulation`

```typescript
export declare function restartSimulation(simulation: Simulation, start: Start): void;
```

### `restore`

```typescript
export declare function restore(world: World, saved: Entities, table?: Table): { ok: true; } | { ok: false; missing: string; };
```

### `restoreState`

```typescript
export declare function restoreState<GameState>(saved: SavedRun<GameState>, simulation: Simulation<GameState>): Restored<SimulationState<GameState>>; export declare function restoreState<GameState>(saved: Serialized<GameState>, host?: SimulationHost): Restored<State<GameState>>;
```

### `revertGroup`

```typescript
export declare function revertGroup(history: readonly Committed[], group: string, files: ContentFiles, kinds: ProjectKinds): { ok: true; transaction: Transaction; } | Refused;
```

### `ruleAction`

```typescript
ruleAction: z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">
```

### `ruleCondition`

```typescript
condition: z.ZodType<Condition, WrittenCondition>
```

### `ruleTraces`

```typescript
ruleTraces: (own: SimulationHost) => readonly RuleTrace[]
```

### `rulesSchema`

```typescript
rulesSchema: z.ZodObject<{ format: z.ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("../index.ts").ResourceUID, import("../index.ts").ResourceUID, z.core.$ZodTypeInternals<import("../index.ts").ResourceUID, import("../index.ts").ResourceUID>>>; kind: z.ZodLiteral<"rules">; rules: z.ZodArray<z.ZodObject<{ id: z.ZodString; trigger: z.ZodString; filter: z.ZodOptional<z.ZodObject<{ who: z.ZodOptional<z.ZodString>; target: z.ZodOptional<z.ZodString>; effector: z.ZodOptional<z.ZodString>; }, z.core.$strict>>; when: z.ZodArray<z.ZodType<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly Condition[]; }, WrittenCondition, z.core.$ZodTypeInternals<{ id: string; type: "quality"; name: string; is: "!=" | "<" | "<=" | "==" | ">" | ">="; value: number | boolean; } | { id: string; type: "named"; name: string; is: string; } | { id: string; type: "flag"; name: string; value: boolean; } | { id: string; type: "item"; name: string; atLeast?: number | undefined; atMost?: number | undefined; } | { id: string; type: "near"; who: string; target: string; within: number; } | { id: string; type: "inside"; who: string; effector: string; } | { id: string; type: "custom"; name: string; params?: Record<string, unknown> | undefined; } | { id: string; type: 'any' | 'all'; of: readonly Condition[]; }, WrittenCondition>>>; then: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>; else: z.ZodOptional<z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"notice">; words: z.ZodString; icon: z.ZodOptional<z.ZodString>; count: z.ZodOptional<z.ZodInt>; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"rumble">; strength: z.ZodNumber; milliseconds: z.ZodOptional<z.ZodInt>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setQuality">; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addQuality">; name: z.ZodString; by: z.ZodNumber; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"setFlag">; name: z.ZodString; value: z.ZodBoolean; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"addItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ name: z.ZodString; count: z.ZodOptional<z.ZodInt>; id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"removeItem">; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; type: z.ZodLiteral<"custom">; name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>; order: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>], "type">>>; priority: z.ZodOptional<z.ZodNumber>; repeat: z.ZodOptional<z.ZodEnum<{ always: "always"; cooldown: "cooldown"; once: "once"; }>>; cooldownTicks: z.ZodOptional<z.ZodInt>; }, z.core.$strict>>; }, z.core.$strict>
```

### `rumble`

```typescript
rumble: (simulation: Simulation, strength: number, milliseconds?: number) => void
```

### `runCommandsNow`

```typescript
export declare function runCommandsNow<GameState>(game: Game<GameState>, state: State<GameState>, player: number, commands: readonly Command[]): void;
```

### `runReload`

```typescript
export declare function runReload<GameState>(source: Playable<GameState>, state: State<GameState>, ids: readonly string[]): void;
```

### `sampleCameraShake`

```typescript
export declare function sampleCameraShake(state: CameraShakeState, time: number, settings?: CameraShakeSettings): CameraShakeSample;
```

### `scale2D`

```typescript
scale2D: (vector: Vector2D, by: number, into?: Vector2D) => Vector2D
```

### `scale3D`

```typescript
scale3D: ({ x, y, z }: Vector3D, factor: number) => Vector3D
```

### `sceneActionParams`

```typescript
sceneActionParams: { collider: z.ZodObject<{ body: z.ZodString; shape: z.ZodUnion<readonly [z.ZodLiteral<"all">, z.ZodInt]>; enabled: z.ZodBoolean; }, z.core.$strict>; animation: z.ZodObject<{ who: z.ZodString; name: z.ZodString; value: z.ZodUnion<readonly [z.ZodNumber, z.ZodBoolean]>; }, z.core.$strict>; light: z.ZodObject<{ light: z.ZodUnion<readonly [z.ZodString, z.ZodArray<z.ZodString>]>; on: z.ZodOptional<z.ZodBoolean>; strength: z.ZodOptional<z.ZodNumber>; colour: z.ZodOptional<z.ZodString>; ticks: z.ZodOptional<z.ZodInt>; flicker: z.ZodOptional<z.ZodInt>; }, z.core.$strict>; weather: z.ZodObject<{ atmosphere: z.ZodString; strength: z.ZodOptional<z.ZodNumber>; ticks: z.ZodOptional<z.ZodInt>; }, z.core.$strict>; show: z.ZodObject<{ thing: z.ZodString; shown: z.ZodBoolean; }, z.core.$strict>; effect: z.ZodObject<{ emitter: z.ZodString; at: z.ZodString; }, z.core.$strict>; door: z.ZodObject<{ door: z.ZodString; open: z.ZodBoolean; ticks: z.ZodOptional<z.ZodInt>; }, z.core.$strict>; }
```

### `sceneActions`

```typescript
sceneActions: readonly GameAction[]
```

### `sceneEffects`

```typescript
sceneEffects: import("../engine/types.ts").EffectKey<{ emitter: string; impact: Impact; }>
```

### `sceneFields`

```typescript
export { area, areaWithSize } from './area.ts'; export { id, hex, linear, colourFields, lightSchema, sprite } from './appearance.ts'; export { changeBodies, patch, record, components, withObjects } from './objects.ts';
```

### `sceneGameplay`

```typescript
export declare function sceneGameplay(dimension: Dimension, objects: Objects): { gameplay: { key: SharedKey<{ changes: Record<string, import("../gameplay/volumes.ts").Volume>; occupants: Record<string, string[]>; choices: Record<number, { lit: number; held: number; option: string; }>; memory?: RuleMemory; }, string>; dimension: Dimension; read: (simulation: Simulation | import("../engine/types.ts").SimulationView) => { state: { changes: Record<string, import("../gameplay/volumes.ts").Volume>; occupants: Record<string, string[]>; choices: Record<number, { lit: number; held: number; option: string; }>; memory?: RuleMemory; }; zones: { volume: import("../gameplay/volumes.ts").Volume; center: import("../index.ts").Place; }[]; options: { target: string; interact: Interact; }[]; }; }; tick: (simulation: Simulation) => void; key: SharedKey<unknown>; };
```

### `sceneLighting`

```typescript
sceneLighting: import("../engine/types.ts").SharedKey<Lighting, "sceneLighting">
```

### `schemaFromJson`

```typescript
export declare function schemaFromJson<Value>(shape: object): ZodType<Value>;
```

### `secondOrderAngleState`

```typescript
export declare function secondOrderAngleState(radians?: number): SecondOrderAngleState;
```

### `secondOrderCeiling`

```typescript
export declare function secondOrderCeiling(dampingRatio: number, seconds: number): number;
```

### `secondOrderSchema`

```typescript
export declare function secondOrderSchema(defaults: SecondOrderSettings): z.ZodObject<{ frequency: z.ZodPrefault<z.ZodNumber>; dampingRatio: z.ZodPrefault<z.ZodNumber>; initialResponse: z.ZodPrefault<z.ZodNumber>; }, z.core.$strict>;
```

### `secondOrderState2D`

```typescript
export declare function secondOrderState2D(value2D?: Vector2D): SecondOrderState2D;
```

### `secondOrderState3D`

```typescript
export declare function secondOrderState3D(value3D?: Vector3D): SecondOrderState3D;
```

### `secondOrderState`

```typescript
export declare function secondOrderState(value?: number): SecondOrderState;
```

### `secondOrderStep`

```typescript
export declare function secondOrderStep(settings: SecondOrderSettings, seconds: number): SecondOrderStep;
```

### `secondOrderValue`

```typescript
export declare function secondOrderValue(value: number, velocity: number, step: SecondOrderStep): number;
```

### `secondOrderVelocity`

```typescript
export declare function secondOrderVelocity(nextValue: number, velocity: number, target: number, targetVelocity: number, step: SecondOrderStep): number;
```

### `secondsFromTicks`

```typescript
secondsFromTicks: (ticks: number) => number
```

### `seededRandom`

```typescript
export declare function seededRandom(seed: number): () => number;
```

### `seekRound`

```typescript
export declare function seekRound<GameState>(game: Game<GameState>, round: Round, tick: number, own?: import("../world/host.ts").SimulationHost): State<GameState>;
```

### `serialize`

```typescript
export declare function serialize<GameState>(state: State<GameState>): Serialized<GameState>; export declare function serialize<GameState>(state: SimulationState<GameState> | Simulation<GameState>): SavedRun<GameState>;
```

### `serveRemote`

```typescript
export declare function serveRemote(renderer: Renderer, port: RemotePort): () => void;
```

### `set`

```typescript
export declare function set<GameState, Owner = unknown>(name: string, systems: readonly System<GameState, Owner>[], options?: { before?: string | readonly string[]; after?: string | readonly string[]; when?: Condition<GameState>; }): SystemSet<GameState, Owner>;
```

### `setAnimation2D`

```typescript
export declare function setAnimation2D(simulation: Simulation, entity: Entity, name: string, value: number | boolean): void;
```

### `setAnimation3D`

```typescript
export declare function setAnimation3D(simulation: Simulation, entity: Entity, name: string, value: number | boolean): void;
```

### `setEffector2D`

```typescript
export declare function setEffector2D(simulation: Simulation, id: string, change: Partial<Effector2D>): void;
```

### `setEffector3D`

```typescript
export declare function setEffector3D(simulation: Simulation, id: string, change: Partial<Effector3D>): void;
```

### `setFlag`

```typescript
setFlag: (memory: RuleMemory, name: string, value: boolean) => void
```

### `setHeadBob`

```typescript
export declare function setHeadBob(on: boolean, own: SimulationHost): void;
```

### `setMotion`

```typescript
export declare function setMotion(level: Level, own: SimulationHost): void;
```

### `setPlayerFieldOfView`

```typescript
export declare function setPlayerFieldOfView(degrees: number | undefined, own: SimulationHost): void;
```

### `setQuality`

```typescript
export declare function setQuality(memory: RuleMemory, name: string, value: number | boolean): void;
```

### `setShakeStrength`

```typescript
export declare function setShakeStrength(share: number, own: SimulationHost): void;
```

### `setSoundOcclusion`

```typescript
export declare function setSoundOcclusion(engine: Engine, occlusion: SoundOcclusion | null): void;
```

### `shader`

```typescript
shader: import("../kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("../index.ts").ResourceUID | undefined; kind: "shader"; use: "filter" | "material"; source: string; fields: { id: string; label: string; type: "colour" | "image" | "number" | "vector2D" | "vector3D"; unit?: "centimetre" | "count" | "decibel" | "degree" | "degreePerSecond" | "frame" | "hertz" | "hour" | "kelvin" | "kilogram" | "lumen" | "lux" | "megabyte" | "metre" | "metrePerSecond" | "metrePerSecondSquared" | "millimetre" | "millisecond" | "newton" | "perSecond" | "percent" | "pixel" | "pixelPerSecond" | "pixelPerSecondSquared" | "second" | "share" | "stop" | "tick" | "tile" | undefined; start: string | number | [number, number] | [number, number, number]; min?: number | undefined; max?: number | undefined; per?: "instance" | "material" | undefined; }[]; }>
```

### `shaderKind`

```typescript
export declare function shaderKind(names: readonly string[]): import("../kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("../index.ts").ResourceUID | undefined; kind: "shader"; use: "filter" | "material"; source: string; fields: { id: string; label: string; type: "colour" | "image" | "number" | "vector2D" | "vector3D"; unit?: "centimetre" | "count" | "decibel" | "degree" | "degreePerSecond" | "frame" | "hertz" | "hour" | "kelvin" | "kilogram" | "lumen" | "lux" | "megabyte" | "metre" | "metrePerSecond" | "metrePerSecondSquared" | "millimetre" | "millisecond" | "newton" | "perSecond" | "percent" | "pixel" | "pixelPerSecond" | "pixelPerSecondSquared" | "second" | "share" | "stop" | "tick" | "tile" | undefined; start: string | number | [number, number] | [number, number, number]; min?: number | undefined; max?: number | undefined; per?: "instance" | "material" | undefined; }[]; }>;
```

### `shake`

```typescript
shake: (simulation: Simulation, strength: number) => void
```

### `shakeNoise`

```typescript
export declare function shakeNoise(seed: number, position: number): number;
```

### `shakeStrength`

```typescript
export declare function shakeStrength(own: SimulationHost | Renderer): number;
```

### `shared`

```typescript
export declare function shared<const Name extends string, Value extends object>(name: Name, starting: Value & PlainData<Value>): SharedKey<Value, Name>;
```

### `sharedAtom`

```typescript
export declare function sharedAtom<const Name extends string, Value>(name: Name, starting: Value, ..._notPlainData: [Value] extends [PlainData<Value>] ? [] : [never]): SharedKey<AtomStore<Value>, Name>;
```

### `sharedCache`

```typescript
export declare function sharedCache<const Name extends string, Value>(name: Name, methods: Factory<Simulation, Value>): SharedKey<Value, Name>;
```

### `sharedComputed`

```typescript
export declare function sharedComputed<const Name extends string, const Sources extends readonly Source[], Value>(name: Name, sources: Sources, derive: (...values: StoreValues<Sources>) => Value): SharedKey<ReadableStore<Value>, Name>;
```

### `sharedDeepMap`

```typescript
export declare function sharedDeepMap<const Name extends string, Value extends NestedData>(name: Name, starting: Value & PlainData<Value>): SharedKey<NestedStore<Value>, Name>;
```

### `sharedMap`

```typescript
export declare function sharedMap<const Name extends string, Value extends object>(name: Name, starting: Value & PlainData<Value>): SharedKey<RecordStore<Value>, Name>;
```

### `sharedObject`

```typescript
export declare function sharedObject<const Name extends string, Value>(name: Name, methods: SharedObject<Value>): SharedKey<Value, Name>;
```

### `shotStack`

```typescript
export declare function shotStack<Request extends Transition & { priority?: number; }>(state: ShotStack<Request>): { active: () => { id: string; request: Request; } | undefined; take(request: Request): string; release(id: string, back?: Transition): void; };
```

### `signpost`

```typescript
signpost: (simulation: Simulation, words: string, at: number, ticks?: number) => void
```

### `simulationOf`

```typescript
export declare function simulationOf(own: SimulationHost): Simulation | undefined;
```

### `sine`

```typescript
export declare function sine(radians: number): number;
```

### `skipEveryTicks`

```typescript
skipEveryTicks = 10
```

### `slerpQuaternions`

```typescript
export declare function slerpQuaternions(from: Quaternion, to: Quaternion, share: number): Quaternion;
```

### `slots`

```typescript
slots: readonly ['auto', '1', '2', '3']
```

### `slowMotion`

```typescript
export declare function slowMotion(simulation: Simulation, speed: number): void;
```

### `slugId`

```typescript
slugId: z.ZodString
```

### `smoothStep`

```typescript
smoothStep: (share: number) => number
```

### `snapshot`

```typescript
export declare function snapshot(world: World, table?: Table): Entities;
```

### `sound`

```typescript
sound: import("../kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("../index.ts").ResourceUID | undefined; kind: "sound"; file?: string | undefined; voice?: { wave: "noise" | "saw" | "sine" | "square" | "triangle"; hertz: { from: number; to: number; }; seconds: { attack: number; hold: number; release: number; }; seed?: number | undefined; layers?: { wave: "noise" | "saw" | "sine" | "square" | "triangle"; hertz?: { from: number; to: number; } | undefined; seconds?: { attack: number; hold: number; release: number; } | undefined; seed?: number | undefined; id: string; delay?: number | undefined; gain?: number | undefined; }[] | undefined; } | undefined; source?: import("./sources.ts").SoundSource | undefined; gain?: number | undefined; pitchSpread?: number | undefined; gainSpread?: number | undefined; distance?: { near: number; far: number; } | undefined; bus?: string | undefined; loop?: { start: number; end: number; } | undefined; mouth?: { tick: number; shape: "closed" | "narrow" | "open" | "rest" | "round" | "teeth" | "tongue" | "wide"; }[] | undefined; }>
```

### `soundAction`

```typescript
soundAction: GameAction<{ sound: string; at?: string | undefined; volume?: number | undefined; }>
```

### `springToward`

```typescript
export declare function springToward(spring: Spring, target: number, { speed, bounce }: { speed: number; bounce: number; }, seconds: number): Spring;
```

### `srgbToLinear`

```typescript
srgbToLinear: (channel: number) => number
```

### `stageCards2D`

```typescript
stageCards2D: import("../index.ts").RendererKey<StageCards2D>
```

### `startScene`

```typescript
export declare function startScene(simulation: Simulation, scene: string, { id: wanted, data }?: { id?: string; data?: Json; }): string;
```

### `startTimeline`

```typescript
export declare function startTimeline(simulation: Simulation, timeline: Omit<TimelineItem, 'id' | 'start'>): string;
```

### `startTween`

```typescript
export declare function startTween(simulation: Simulation, tween: Omit<TweenItem, 'id' | 'start'>): string;
```

### `stateMachine`

```typescript
export declare function stateMachine<Subject, Event = string>(states: Record<string, StateDefinition<Subject, Event>>): StateMachine<Subject, Event>;
```

### `stencilTest`

```typescript
stencilTest: z.ZodObject<{ reference: z.ZodInt; compare: z.ZodOptional<z.ZodEnum<{ always: "always"; equal: "equal"; greater: "greater"; greaterEqual: "greaterEqual"; less: "less"; lessEqual: "lessEqual"; never: "never"; notEqual: "notEqual"; }>>; pass: z.ZodOptional<z.ZodEnum<{ decrement: "decrement"; increment: "increment"; invert: "invert"; keep: "keep"; replace: "replace"; zero: "zero"; }>>; fail: z.ZodOptional<z.ZodEnum<{ decrement: "decrement"; increment: "increment"; invert: "invert"; keep: "keep"; replace: "replace"; zero: "zero"; }>>; depthFail: z.ZodOptional<z.ZodEnum<{ decrement: "decrement"; increment: "increment"; invert: "invert"; keep: "keep"; replace: "replace"; zero: "zero"; }>>; readMask: z.ZodOptional<z.ZodInt>; writeMask: z.ZodOptional<z.ZodInt>; }, z.core.$strict>
```

### `step`

```typescript
export declare function step<GameState>(simulation: Simulation<GameState>, inputs: Inputs): void; export declare function step<GameState>(game: Playable<GameState>, state: State<GameState>, inputs: Inputs): State<GameState>;
```

### `stepAnimation`

```typescript
export declare function stepAnimation(simulation: Simulation, entity: Entity, kind: File['kind'], apply: (position: ReturnType<typeof advance>, index: number, joints?: readonly string[]) => { length: number; loop: boolean; }): boolean;
```

### `stepClips2D`

```typescript
export declare function stepClips2D(simulation: Simulation): void;
```

### `stepSecondOrder2D`

```typescript
export declare function stepSecondOrder2D(state: SecondOrderState2D, target2D: Vector2D, settings: SecondOrderSettings, seconds: number): SecondOrderState2D;
```

### `stepSecondOrder3D`

```typescript
export declare function stepSecondOrder3D(state: SecondOrderState3D, target3D: Vector3D, settings: SecondOrderSettings, seconds: number): SecondOrderState3D;
```

### `stepSecondOrder`

```typescript
export declare function stepSecondOrder(state: SecondOrderState, target: number, settings: SecondOrderSettings, seconds: number): SecondOrderState;
```

### `stepSecondOrderAngle`

```typescript
export declare function stepSecondOrderAngle(state: SecondOrderAngleState, target: number, settings: SecondOrderSettings, seconds: number): SecondOrderAngleState;
```

### `stick`

```typescript
stick: (simulation: InputSource, action: string, player?: number) => readonly [number, number]
```

### `stickDirections`

```typescript
export declare function stickDirections(action: { axis?: StickAxis | undefined; }): readonly (typeof allDirections)[number][];
```

### `stopBackground`

```typescript
export declare function stopBackground(simulation: Simulation): void;
```

### `stopMusic`

```typescript
export declare function stopMusic(simulation: Simulation): void;
```

### `stopScene`

```typescript
export declare function stopScene(simulation: Simulation, id: string): void;
```

### `stopSimulation`

```typescript
export declare function stopSimulation(simulation: Simulation): void;
```

### `stopTween`

```typescript
export declare function stopTween(simulation: Simulation, id: string): void;
```

### `subjectDistance`

```typescript
export declare function subjectDistance(simulation: Simulation | SimulationView, who: string, target: string, player?: number): number | undefined;
```

### `subjectName`

```typescript
subjectName: TraitDefinition<{ name: string; }>
```

### `submitWithBlobs`

```typescript
export declare function submitWithBlobs(port: SyncPort, transaction: Transaction, read: (hash: Sha256) => Uint8Array | Promise<Uint8Array>): Promise<SubmitResult>;
```

### `subtract2D`

```typescript
subtract2D: (one: Vector2D, two: Vector2D, into?: Vector2D) => Vector2D
```

### `subtract3D`

```typescript
subtract3D: (one: Vector3D, two: Vector3D, into?: Vector3D) => Vector3D
```

### `swapContent`

```typescript
export declare function swapContent(simulation: Simulation, next: ContentSet): readonly string[];
```

### `swapPaused`

```typescript
export declare function swapPaused(renderer: Renderer, simulation: Simulation, next: ContentSet): void;
```

### `syncHash`

```typescript
export declare function syncHash(files: ContentFiles): string;
```

### `syncPortSuite`

```typescript
export declare function syncPortSuite(makePort: () => SyncPort | Promise<SyncPort>): Promise<void>;
```

### `syncSession`

```typescript
export declare function syncSession(kinds: ProjectKinds, storage?: SyncStorage, now?: () => string): SyncPort;
```

### `takeBuzzes`

```typescript
export declare function takeBuzzes(simulation: Simulation | undefined, only?: 'standalone'): number[];
```

### `takeCheckpoint`

```typescript
export declare function takeCheckpoint(simulation: Simulation | undefined): boolean;
```

### `takeEffects`

```typescript
export declare function takeEffects<Item>(simulation: Simulation | SimulationView, key: EffectKey<Item>): Item[];
```

### `takeFacing`

```typescript
export declare function takeFacing(own: SimulationHost): Facing | undefined;
```

### `takeFeedback`

```typescript
export declare function takeFeedback(simulation: Simulation | undefined): Feedback[];
```

### `takeHints`

```typescript
export declare function takeHints(simulation: Simulation | undefined): Hint[];
```

### `takeListener2D`

```typescript
export declare function takeListener2D(own: SimulationHost): Listener2D | undefined;
```

### `takeListener3D`

```typescript
export declare function takeListener3D(own: SimulationHost): Listener3D | undefined;
```

### `takeMarkers`

```typescript
export declare function takeMarkers(simulation: Simulation | undefined): Marker[];
```

### `takePopupDetails`

```typescript
export declare function takePopupDetails(simulation: Simulation | undefined): Popup[];
```

### `takePopups`

```typescript
export declare function takePopups(simulation: Simulation | undefined): string[];
```

### `takePress`

```typescript
export declare function takePress(simulation: Simulation, action: string, player?: number): boolean;
```

### `takeReloaded`

```typescript
export declare function takeReloaded(own: SimulationHost): string[];
```

### `takeSlowMotion`

```typescript
export declare function takeSlowMotion(simulation: Simulation | undefined): number;
```

### `takeSounds`

```typescript
takeSounds: (simulation: Simulation | undefined, keepEffects?: boolean) => Ask[]
```

### `testStateKind`

```typescript
testStateKind: import("../kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: ResourceUID | undefined; kind: "testState"; label: string; from: { play: string; tick: number; } | { save: string; version: number; } | { start: { players: number; seed: number; owned?: string[] | undefined; here?: number[] | undefined; episode?: string | undefined; carried?: z.JSONType | undefined; plus?: { cycle: number; kept: z.JSONType; } | undefined; }; commands: { tick: number; command: { name: string; params?: Record<string, string | number | boolean> | undefined; }; }[]; }; expect?: { hash?: string | undefined; phase?: string | undefined; scene?: string | undefined; } | undefined; }>
```

### `testStateSchema`

```typescript
testStateSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<ResourceUID, ResourceUID, z.core.$ZodTypeInternals<ResourceUID, ResourceUID>>>; kind: z.ZodLiteral<"testState">; label: z.ZodString; from: z.ZodUnion<readonly [z.ZodObject<{ play: z.ZodString; tick: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ save: z.ZodString; version: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ start: z.ZodObject<{ players: z.ZodInt; seed: z.ZodInt; owned: z.ZodOptional<z.ZodArray<z.ZodString>>; here: z.ZodOptional<z.ZodArray<z.ZodInt>>; episode: z.ZodOptional<z.ZodString>; carried: z.ZodOptional<z.ZodJSONSchema>; plus: z.ZodOptional<z.ZodObject<{ cycle: z.ZodInt; kept: z.ZodJSONSchema; }, z.core.$strict>>; }, z.core.$strict>; commands: z.ZodDefault<z.ZodArray<z.ZodObject<{ tick: z.ZodInt; command: z.ZodObject<{ name: z.ZodString; params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>; }, z.core.$strict>; }, z.core.$strict>>>; }, z.core.$strict>]>; expect: z.ZodOptional<z.ZodObject<{ hash: z.ZodOptional<z.ZodString>; phase: z.ZodOptional<z.ZodString>; scene: z.ZodOptional<z.ZodString>; }, z.core.$strict>>; }, z.core.$strict>
```

### `ticksFromSeconds`

```typescript
ticksFromSeconds: (seconds: number) => number
```

### `ticksPerSecond`

```typescript
ticksPerSecond = 60
```

### `timeSystems`

```typescript
export declare function timeSystems(clock: () => number, own: SimulationHost): () => SystemTimes;
```

### `timeTravel`

```typescript
timeTravel: RendererKey<TimeTravel>
```

### `timed`

```typescript
export declare function timed<Result>(simulation: { readonly state: object; }, name: string, work: () => Result): Result;
```

### `timerAfter`

```typescript
timerAfter: (simulation: Simulation, ticks: number) => number
```

### `timerDone`

```typescript
timerDone: (simulation: Simulation, timer: number) => boolean
```

### `timerLeft`

```typescript
timerLeft: (simulation: Simulation, timer: number) => number
```

### `timerShare`

```typescript
timerShare: (simulation: Simulation, timer: number, length: number) => number
```

### `trait`

```typescript
export declare function trait<TraitSchema extends Schema>(name: string, schema?: TraitSchema, options?: { requires?: readonly NamedTrait[]; }): TraitDefinition<TraitSchema>;
```

### `triggerFilter`

```typescript
triggerFilter: z.ZodObject<{ who: z.ZodOptional<z.ZodString>; target: z.ZodOptional<z.ZodString>; effector: z.ZodOptional<z.ZodString>; }, z.core.$strict>
```

### `tween`

```typescript
export declare function tween(from: number, to: number, share: number, name?: EaseName): number;
```

### `uidIndex`

```typescript
export declare function uidIndex(files: ContentFiles): UidIndex;
```

### `unfilterPng`

```typescript
export declare function unfilterPng(rows: Uint8Array, width: number, height: number, bytesPerPixel: number): Uint8Array<ArrayBuffer>;
```

### `uniqueIds`

```typescript
export declare function uniqueIds(rows: readonly { id: string; }[], check: z.RefinementCtx): void;
```

### `unitShare`

```typescript
export declare function unitShare(): z.ZodNumber;
```

### `upgrade`

```typescript
export declare function upgrade(kind: string, file: unknown, steps?: Upgrades): Result<unknown>;
```

### `upgradeFiles`

```typescript
export declare function upgradeFiles(files: Readonly<Record<string, unknown>>, kinds: Readonly<Record<string, ContentKind | ZodType>>): Record<string, unknown>;
```

### `verifyAsset`

```typescript
export declare function verifyAsset(file: { id: string; sha256?: string | undefined; }, data: Uint8Array | { arrayBuffer(): Promise<ArrayBuffer>; }, development?: boolean): Promise<void>;
```

### `viewOf`

```typescript
export declare function viewOf(options: { box: { width: number; height: number; }; keep: Rectangle; size: readonly [number, number]; grows: Grows; wholeSteps: boolean; }): Shown;
```

### `wasPressed`

```typescript
wasPressed: (simulation: InputSource, action: string, player?: number) => boolean
```

### `win`

```typescript
win: (simulation: Simulation) => void
```

### `withIds`

```typescript
withIds: (noun: string | ((record: Readonly<Record<string, unknown>>) => string), change?: FieldChange) => FieldChange
```

### `withRunCommands`

```typescript
export declare function withRunCommands(inputs: Inputs, own: SimulationHost): Inputs;
```

### `worldStateKind`

```typescript
worldStateKind: import("../kinds/kind.ts").ContentKind<{ format: 1; id: string; uid?: import("../index.ts").ResourceUID | undefined; kind: "worldState"; qualities: ({ id: string; label: string; type: "flag"; start: boolean; } | { id: string; label: string; type: "number"; start: number; least?: number | undefined; most?: number | undefined; names?: { id: string; label: string; from: number; }[] | undefined; })[]; }>
```

### `worldStateSchema`

```typescript
worldStateSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("../index.ts").ResourceUID, import("../index.ts").ResourceUID, z.core.$ZodTypeInternals<import("../index.ts").ResourceUID, import("../index.ts").ResourceUID>>>; kind: z.ZodLiteral<"worldState">; qualities: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; type: z.ZodLiteral<"flag">; start: z.ZodBoolean; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; type: z.ZodLiteral<"number">; start: z.ZodNumber; least: z.ZodOptional<z.ZodNumber>; most: z.ZodOptional<z.ZodNumber>; names: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; from: z.ZodNumber; }, z.core.$strict>>>; }, z.core.$strict>], "type">>; }, z.core.$strict>
```

### `wrapAngle`

```typescript
export declare function wrapAngle(radians: number): number;
```

### `writeContent`

```typescript
export declare function writeContent(kind: Pick<ContentKind, 'schema'>, value: unknown): string;
```

### `writePngChunks`

```typescript
export declare function writePngChunks(chunks: readonly PngChunk[]): Uint8Array;
```

### `yawQuaternion`

```typescript
export declare function yawQuaternion(radians: number): Quaternion;
```

## `@automataframework/core/presets/palettes/*.json`

Exports `./presets/palettes/*.json`.

## `@automataframework/core/browser`

### `AudioState`

```typescript
export type AudioState = { time: number; tracks: Record<TrackBus, TrackLevel[]>; effects: number; };
```

### `InputEnv`

```typescript
export type InputEnv = MouseEnv & { pads(): (Gamepad | null)[]; };
```

### `LoopEnv`

```typescript
export type LoopEnv = { frame(callback: (time: number) => void): number; cancel(id: number): void; };
```

### `browserStore`

```typescript
export declare function browserStore(): KeyValue;
```

### `createAudio`

```typescript
export declare function createAudio(layout?: AudioBusLayout, supplied?: AudioContext | OfflineAudioContext): { play: (id: string, options?: SoundOptions | undefined, listener2D?: Listener2D | undefined, listener3D?: Listener3D | undefined, tick?: number | undefined) => Heard | undefined; define(sound: SoundFile): Promise<void>; load(id: string, bytes: ArrayBuffer): Promise<void>; playQueued(simulation: Simulation | undefined, own?: GameContext): Heard[]; buffer: (id: string) => AudioBuffer | undefined; stop: (id: string) => void; dispose(): void; setGain: (id: string, value: number) => void; settings: (values: Readonly<Record<string, number | boolean>>) => void; mute: (on: boolean) => void; gain: (id: string) => number; played: () => number; state(): AudioState; };
```

### `createSoundMixer`

```typescript
export declare function createSoundMixer(context: BaseAudioContext, definitions: ReadonlyMap<string, SoundFile>, buffer: (id: string) => AudioBuffer | undefined, layout?: AudioBusLayout): { output: (id: string) => GainNode; setGain: (id: string, value: number) => void; gain: (id: string) => number; settings(values: Readonly<Record<string, number | boolean>>): void; mute(on: boolean): void; updateQualities(read: ((name: string) => number | boolean | undefined) | undefined): void; plan: (root: string, tick: number, speed?: number, track?: boolean) => import("../audio-sources/plan.ts").SoundPlan | undefined; resetPools: () => void; schedule: (plan: Parameters<typeof import("../audio-sources/schedule.ts").scheduleSound>[1], play: Parameters<typeof import("../audio-sources/schedule.ts").scheduleSound>[2]) => { stop(at?: number): void; }; refresh: () => void; dispose(): void; };
```

### `createTrackPlayer`

```typescript
export declare function createTrackPlayer(context: BaseAudioContext, mixer: Mixer, started?: () => void): { play: (id: string, options: TrackOptions, tick: number, now: number, output: Output) => void; interactive(score: Interactive, clipId: string | undefined, tick: number, now: number, output: Output): void; settle: (now: number) => void; levels(now: number): { id: string; level: number; }[]; stop(now: number): void; dispose(): void; };
```

### `playVoice`

```typescript
export declare function playVoice(context: BaseAudioContext, output: AudioNode, voice: SoundVoice, gain: number, start?: number): void;
```

### `previewPage`

```typescript
export declare function previewPage(own: SimulationHost): Page;
```

### `readInputs`

```typescript
export declare function readInputs(controls: Controls, bindings: Bindings[], given?: Partial<InputEnv>, seats?: readonly Seat[]): { read(): Inputs; forget(from?: 'game-screen'): void; inPlay(on: boolean): void; nudge(action: string, amount: Vector, player?: number): void; lastUsed: () => 'touch' | 'pad' | 'keys' | 'mouse'; padsMissing: () => number[]; touch(action: string, value: boolean | Vector, player?: number): void; stop(): void; };
```

### `startLoop`

```typescript
export declare function startLoop(run: { mode?(): 'playing' | 'paused' | 'waiting' | 'ended'; step: (() => void) | (() => 'waiting' | 'frozen' | void); draw(tickProgress: number): void; onError(error: unknown): void; speed?(): number; }, env?: LoopEnv): { pause(): void; resume(): void; };
```

### `takeCues`

```typescript
export declare function takeCues(simulation: Simulation | undefined): Cue[];
```

## `@automataframework/core/render`

### `DrawState`

```typescript
export type DrawState = { readonly stencil?: Omit<StencilTest, 'reference'>; readonly blend?: 'none' | 'over' | 'premultiplied' | 'add'; readonly cull?: 'none' | 'back' | 'front'; readonly depth?: { readonly test: boolean | 'farther' | 'always'; readonly write: boolean; }; };
```

### `FilterAccess`

```typescript
export type FilterAccess = { readonly lessMotion: boolean; readonly lessFlashing: boolean; readonly paletteTable?: 0 | 64; readonly flags?: Readonly<Record<string, boolean>>; };
```

### `FilterEntry`

```typescript
export type FilterEntry = { readonly id: string; readonly name: string; readonly settings: Json; readonly on: boolean; };
```

### `GeometryKind`

```typescript
export type GeometryKind = 'screen' | 'sprite2D' | 'card' | 'mesh' | 'skinned' | 'splat' | 'skinnedSplat' | 'instances';
```

### `GlobalUniformType`

```typescript
export type GlobalUniformType = 'f32' | 'vec2' | 'vec3' | 'vec4';
```

### `GlobalUniforms`

```typescript
export type GlobalUniforms = { readonly names: readonly string[]; declare(name: string, type: GlobalUniformType): void; set(name: string, value: number | readonly number[]): void; node(name: string): ShaderNode; };
```

### `GpuBuffer`

```typescript
export type GpuBuffer = { readonly name: string; readonly use: 'vertex' | 'index' | 'instance' | 'storage'; readonly bytes: number; readonly attribute: BufferAttribute; write(data: GpuNumbers, atByte?: number): void; destroy(): void; };
```

### `GpuInfo`

```typescript
export type GpuInfo = { readonly api: 'webgpu' | 'webgl2'; readonly name: string; readonly limits: { readonly maxTextureSize: number; readonly maxColourTargets: number; readonly storageBuffers: number; }; readonly features: ReadonlySet<string>; };
```

### `GpuNumbers`

```typescript
export type GpuNumbers = Exclude<ArrayBufferView<ArrayBuffer>, DataView>;
```

### `GpuTexture`

```typescript
export type GpuTexture = { readonly name: string; readonly description: TextureDescription; readonly bytes: number; readonly texture: Texture; write(pixels: GpuNumbers | ImageBitmap, place?: { layer?: number; mipLevel?: number; }): void; destroy(): void; };
```

### `GradeControl`

```typescript
export type GradeControl = 'exposure' | 'brilliance' | 'contrast' | 'highlights' | 'shadows' | 'whites' | 'blacks' | 'temperature' | 'tint' | 'vibrance' | 'saturation' | 'lift' | 'gamma' | 'gain' | 'vignette' | 'grain' | 'sharpness';
```

### `GradeSettings`

```typescript
export type GradeSettings = Readonly<Partial<Record<GradeControl, number>>> & { readonly deband?: boolean; };
```

### `InputValue`

```typescript
export type InputValue = number | ArrayLike<number> | GpuTexture;
```

### `PipelineEntry`

```typescript
export type PipelineEntry = { readonly id: string; readonly source: string; readonly choice?: ShaderChoice; readonly state?: DrawState; readonly targets: readonly TextureFormat[]; readonly geometry: GeometryKind; };
```

### `PipelineManifest`

```typescript
export type PipelineManifest = { readonly format: 1; readonly id: string; readonly uid?: ResourceUID; readonly kind: 'pipelines'; readonly entries: readonly PipelineEntry[]; };
```

### `ProgramManager`

```typescript
export type ProgramManager = { add(sources: readonly ShaderSource[]): void; program(source: ShaderSource, choice?: ShaderChoice, state?: DrawState): ShaderProgram; build(entry: PipelineEntry): Promise<ShaderProgram>; warmPipelines(manifest: PipelineManifest, progress?: (fraction: number) => void): Promise<number>; seen(): readonly PipelineEntry[]; readonly count: number; text(id: string): { readonly vertex: string; readonly fragment: string; } | undefined; shutdown(): void; destroy(): void; };
```

### `Quad`

```typescript
export type Quad = { entity?: import('koota').Entity | undefined; options?: import('../../view/quad.ts').QuadOptions | undefined; layer?: { parallax?: number; castsShadow?: boolean; receivesLight?: boolean; order: number; depth: number; haze?: readonly number[]; } | undefined; picture: QuadPicture; cutout: number; order: number; shader: { source: ShaderSource; inputs: Record<string, InputValue>; } | undefined; x: number; y: number; scaleX: number; scaleY: number; rotation: number; tint: number; alpha: number; };
```

### `QuadPicture`

```typescript
export type QuadPicture = { atlas: GpuTexture; width: number; height: number; left: number; share: number; };
```

### `RenderOwner`

```typescript
export type RenderOwner = { readonly globalUniforms: GlobalUniforms; readonly gpu: GpuInfo; readonly renderer: WebGPURenderer; readonly programs: ProgramManager; readonly targets: TargetSet; buffer(name: string, use: GpuBuffer['use'], data: GpuNumbers, itemSize?: number): GpuBuffer; texture(name: string, description: TextureDescription): GpuTexture; renderTexture(name: string, description: RenderTextureDescription): RenderTexture; target(colours: readonly GpuTexture[], depth?: GpuTexture): RenderTarget; read(texture: GpuTexture, pixel?: { x: number; y: number; }): Promise<Uint8Array>; bytes(): { textures: number; buffers: number; }; shutdown(): void; destroy(): Promise<void>; };
```

### `RenderOwnerOptions`

```typescript
export type RenderOwnerOptions = { readonly api?: 'webgl2'; };
```

### `RenderTexture`

```typescript
export type RenderTexture = { readonly name: string; readonly width: number; readonly height: number; readonly texture: GpuTexture; readonly target: RenderTarget; read(): Promise<Uint8Array>; destroy(): void; };
```

### `RenderTextureDescription`

```typescript
export type RenderTextureDescription = { readonly width: number; readonly height: number; readonly colour: 'rgba8unorm' | 'rgba16float'; readonly depth?: boolean; readonly owner?: boolean; };
```

### `ScreenFilter`

```typescript
export type ScreenFilter = { readonly name: string; readonly space: 'scene' | 'upscale' | 'display'; readonly filter?: 'nearest' | 'linear'; readonly historySource?: 'self' | 'input'; readonly settings: ContentKind; readonly shader: ScreenShader; open?(manifest: import('../kinds/manifest.ts').Manifest, read: (path: string) => Promise<Blob>): Promise<ScreenFilter>; features?(settings: Json, access: FilterAccess): readonly string[]; safe?(settings: Json, access: FilterAccess): Json; uniforms(settings: Json, frame: FrameView): Float32Array; };
```

### `ScreenShader`

```typescript
export type ScreenShader = ShaderModule<RenderType<'node'>>;
```

### `ShaderChoice`

```typescript
export type ShaderChoice = { readonly features?: readonly string[]; readonly parameters?: Readonly<Record<string, number | boolean>>; };
```

### `ShaderContext`

```typescript
export type ShaderContext = Context<ShaderNode>;
```

### `ShaderInput`

```typescript
export type ShaderInput = { readonly name: string; readonly type: GlobalUniformType | 'mat4' | 'texture' | 'cube' | 'depth'; readonly length?: number | { readonly parameter: string; readonly base: number; readonly each: number; readonly most: number; }; readonly feature?: string; };
```

### `ShaderNode`

```typescript
export type ShaderNode = Node;
```

### `ShaderParameter`

```typescript
export type ShaderParameter = { readonly name: string; readonly type: 'u32' | 'i32' | 'f32' | 'bool'; readonly default: number | boolean; };
```

### `ShaderProgram`

```typescript
export type ShaderProgram = { readonly name: string; readonly key: string; readonly inputs: readonly ShaderInput[]; readonly instanceUniforms: NonNullable<ShaderSource['instanceUniforms']>; readonly material: NodeMaterial; readonly ready: boolean; readonly error: string | undefined; };
```

### `ShaderResult`

```typescript
export type ShaderResult = Result<ShaderNode>;
```

### `ShaderSource`

```typescript
export type ShaderSource = ShaderModule<ShaderNode>;
```

### `StencilChange`

```typescript
export type StencilChange = 'keep' | 'zero' | 'replace' | 'invert' | 'increment' | 'decrement';
```

### `StencilCompare`

```typescript
export type StencilCompare = 'always' | 'never' | 'equal' | 'notEqual' | 'less' | 'lessEqual' | 'greater' | 'greaterEqual';
```

### `StencilTest`

```typescript
export type StencilTest = { readonly reference: number; readonly compare?: StencilCompare | undefined; readonly pass?: StencilChange | undefined; readonly fail?: StencilChange | undefined; readonly depthFail?: StencilChange | undefined; readonly readMask?: number | undefined; readonly writeMask?: number | undefined; };
```

### `TargetSet`

```typescript
export type TargetSet = { readonly width: number; readonly height: number; add(name: string, options: { format: TextureFormat; scale?: number; size?: { width: number; height: number; }; filter?: 'nearest' | 'linear'; history?: boolean; frame?: () => number; storage?: boolean; }): void; get(name: string): GpuTexture; stencil(name: string, enabled: boolean): void; hasHistory(name: string): boolean; previous(name: string): GpuTexture | undefined; forget(): void; resize(width: number, height: number): void; destroy(): void; };
```

### `TextureDescription`

```typescript
export type TextureDescription = { readonly width: number; readonly height: number; readonly format: TextureFormat; readonly shape?: 'flat' | 'cube' | 'array'; readonly layers?: number; readonly mipLevels?: number; readonly use: readonly ('read' | 'target' | 'storage' | 'copy')[]; readonly filter?: 'linear' | 'nearest'; readonly wrap?: 'clamp' | 'repeat'; readonly wrapS?: 'clamp' | 'repeat'; readonly wrapT?: 'clamp' | 'repeat'; };
```

### `TextureFormat`

```typescript
export type TextureFormat = 'rgba8unorm' | 'rgba16float' | 'rg16float' | 'rgba32float' | 'depth24plus' | 'depth32float' | 'depth24plus-stencil8';
```

### `applyStencil`

```typescript
export declare function applyStencil(material: Material, state: NonNullable<DrawState['stencil']>, reference?: number): void;
```

### `bayerThreshold`

```typescript
bayerThreshold: import("three/tsl").FnNode<[import("three/webgpu").Vector2 | Node<"vec2">], Node<"float">>
```

### `colourMatrixFilter`

```typescript
colourMatrixFilter: ScreenFilter
```

### `crtFilter`

```typescript
crtFilter: ScreenFilter
```

### `depthReader`

```typescript
depthReader: ShaderSource
```

### `filterAccess`

```typescript
export declare function filterAccess(player?: Renderer): FilterAccess;
```

### `filterRunner`

```typescript
export declare function filterRunner(owner: RenderOwner, filters: readonly ScreenFilter[], entries: readonly FilterEntry[]): { draw(source: GpuTexture, frame: FrameView, access: FilterAccess): GpuTexture; destroy(): void; };
```

### `filterStep`

```typescript
export declare function filterStep({ filter, settings }: Step, globals?: RenderOwner['globalUniforms']['node'], access?: FilterAccess): { features: readonly string[]; bindTable: ((value: import("../programs/program.ts").InputValue) => void) | undefined; colour: ShaderNode; history: boolean; update(image: GpuTexture, previous: GpuTexture | undefined, frame: FrameView, current: FilterAccess): void; };
```

### `filterSteps`

```typescript
export declare function filterSteps(filters: readonly ScreenFilter[], entries: readonly FilterEntry[]): { id: string; filter: ScreenFilter; settings: Json; }[];
```

### `grade`

```typescript
grade: ShaderSource
```

### `gradeFilter`

```typescript
gradeFilter: ScreenFilter & { readonly tone: typeof tone; }
```

### `lcdFilter`

```typescript
lcdFilter: ScreenFilter
```

### `openRenderOwner`

```typescript
export declare function openRenderOwner(surface: HTMLCanvasElement | OffscreenCanvas, options?: RenderOwnerOptions): Promise<RenderOwner>;
```

### `packOwner`

```typescript
packOwner: (id: Node<'float'>) => Node<"vec4">
```

### `paletteSnapFilter`

```typescript
paletteSnapFilter: ScreenFilter & { live: typeof live; }
```

### `paletteTable`

```typescript
export declare function paletteTable(owner: RenderOwner, step: ReturnType<typeof filterSteps>[number]): import("../contract/types.ts").GpuTexture;
```

### `pipelineEntry`

```typescript
export declare function pipelineEntry(source: ShaderSource, { choice, state, targets, geometry }: Omit<PipelineEntry, 'id' | 'source'>): PipelineEntry;
```

### `programGeometry`

```typescript
export declare function programGeometry(kind: GeometryKind, numbers?: Readonly<Record<string, readonly number[]>>): BufferGeometry<import("three/webgpu").NormalBufferAttributes, import("three/webgpu").BufferGeometryEventMap>;
```

### `quadCard`

```typescript
quadCard: ShaderSource
```

### `quadGeometry`

```typescript
export declare function geometryFor(count: number): InstancedBufferGeometry;
```

### `quadMaterial`

```typescript
export declare function quadMaterial(source: ShaderSource): ShaderSource;
```

### `quadOwners`

```typescript
quadOwners: ShaderSource
```

### `quadPipelines`

```typescript
quadPipelines: import("../contract/types.ts").PipelineManifest
```

### `quadState`

```typescript
quadState: DrawState
```

### `quads`

```typescript
export declare function quads(owner: RenderOwner, scene: Scene): { prepare(pool: Quad[], used: number, transform: readonly number[] | ((layer: Quad['layer']) => readonly number[]), depth?: boolean): void; reset(): void; destroy(): void; };
```

### `radialBlocker`

```typescript
export declare function radialBlocker(map: TextureNode, offset: Node<'vec2'>, radius: Node<'float'>, row: Node<'float'>, width: Node<'float'>): Node<'float'>;
```

### `radialShadow`

```typescript
export declare function radialShadow(sample: { strip: TextureNode; offset: Point; distance: Scalar; radius: Scalar; row: Scalar; width: Scalar; same: Node<'bool'>; pixelArt: boolean | Node<'bool'>; filter?: Point; softness?: Scalar; bands?: Scalar; }): import("three/webgpu").VarNode<"float", import("three/webgpu").ConstNode<"float", number>>;
```

### `radialVisibility`

```typescript
export declare function radialVisibility(map: TextureNode, offset: Node<'vec2'>, radius: Node<'float'>, row: Node<'float'>, width: Node<'float'>): Node<'float'>;
```

### `sampledRadialShadow`

```typescript
export declare function sampledRadialShadow(sample: Parameters<typeof radialShadow>[0]): import("three/webgpu").VarNode<"float", import("three/webgpu").ConstNode<"float", number>>;
```

### `screenPass`

```typescript
export declare function screenPass(renderer: WebGPURenderer): { draw({ material }: ShaderProgram, target: RenderTarget | null, inputs?: Readonly<Record<string, InputValue>>): void; destroy(): void; };
```

### `setInputs`

```typescript
export declare function setInputs(object: Object3D, values: Readonly<Record<string, InputValue>>): void;
```

### `setOwner`

```typescript
export declare function setOwner(object: Object3D, id: number): void;
```

### `shaderInput`

```typescript
export declare function shaderInput(input: ShaderInput, parameters?: Required<ShaderChoice>['parameters']): Input;
```

### `sharpen`

```typescript
sharpen: (picture: TextureNode, strength: Node<'float'>, uv: Node<'vec2'>, clampUV?: (point: Node<'vec2'>) => Node<"vec2">) => Node<"vec3">
```

### `stopRenderOwner`

```typescript
export declare function stopRenderOwner(owner: RenderOwner): void;
```

### `targetSet`

```typescript
export declare function targetSet(make: Make, frame: () => number): TargetSet;
```

### `targetWriter`

```typescript
targetWriter: ShaderSource
```

### `tone`

```typescript
tone: (film: UniformArrayNode<'vec4'>, light: Node<'vec3'>, uv: Node<'vec2'>, deband?: boolean) => Node<"vec3">
```

### `unpackDepth`

```typescript
unpackDepth: (bytes: Uint8Array) => Float32Array<ArrayBuffer>
```

### `unpackOwner`

```typescript
unpackOwner: (bytes: Uint8Array) => Uint16Array<ArrayBuffer>
```

### `unpackOwnerNode`

```typescript
unpackOwnerNode: (texel: Node<'vec4'>) => Node<"float">
```
