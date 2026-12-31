# shell

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/shell`

### `Credits`

```typescript
export type Credits = z.input<typeof creditsSchema>;
```

### `Events`

```typescript
export type Events = Emitter<ShellEvents>;
```

### `Flow`

```typescript
export type Flow = z.infer<typeof flowSchema>;
```

### `Hud`

```typescript
export type Hud = Pick<z.input<typeof hudSchema>, 'format' | 'id' | 'kind'> & Record<string, unknown> & { items: (Chip | Wayfinding)[]; };
```

### `HudPiece`

```typescript
export type HudPiece = { component: Component<HudPieceProps>; show: Show; };
```

### `NineSlice`

```typescript
export type NineSlice = z.infer<typeof nineSlice>;
```

### `Overlay`

```typescript
export type Overlay = { persistent?: boolean; id: string; component: Component<OverlayProps>; show: Show; };
```

### `Screen`

```typescript
export type Screen = z.input<typeof screenSchema>;
```

### `SelectFile`

```typescript
export type SelectFile = z.infer<typeof selectSchema>;
```

### `Settings`

```typescript
export type Settings = { language: string; master: number; music: number; effects: number; background: number; mute: boolean; textSize: 0 | 1 | 2; contrast: 0 | 1 | 2; hudMode: 0 | 1; minimapHeading: 0 | 1 | 2; motion: 0 | 1 | 2; palette: 0 | 1 | 2 | 3; readableFont: boolean; bindings: Bindings[]; touch: TouchPlace[]; frameCounter: boolean; graphics: 0 | QualityLevel; buzz: boolean; shakeStrength: number; saveGameOnly: boolean; flags?: Record<string, boolean> | undefined; hitFlash: boolean; rumbleStrength: number; languagePicked: boolean; languageBefore: string; flashSeen: boolean; gpuNoted: boolean; difficulty: string; playerOrder: number[]; subtitles: boolean; subtitleSize: 0 | 1 | 2; subtitleBackground: 0 | 1 | 2; narrateGame: boolean; narrate: boolean; soundMarks: boolean; captions: boolean; soundCues: boolean; presets: PresetName[]; presetKept: PresetKept; layout: string; touchOpacity: number; gameSpeed: number; };
```

### `ShellEvents`

```typescript
export type ShellEvents = { say: { words: string; kind: 'game' | 'talk'; }; cue: { words: string; side: CueSide | undefined; }; heard: Heard[]; feedback: Feedback[]; win: undefined; lose: undefined; pause: undefined; resume: undefined; padLost: { player: number; }; saved: { slot: string; }; screen: { name: string; }; send: string; popup: { word: string; player?: number; }; };
```

### `ShellExtension`

```typescript
export type ShellExtension = { difficulty?: DifficultyUi; name: string; hudItems?: Readonly<Record<string, HudPiece>>; tabs?: Readonly<Record<string, Component<TabProps>>>; screens?: Readonly<Record<string, Component<ScreenProps>>>; overlays?: readonly Overlay[]; };
```

### `Show`

```typescript
export type Show = z.infer<typeof showSchema>;
```

### `StartOptions`

```typescript
export type StartOptions = ExtensionOptions & { host?: HostPort; prepareLoad?: import('@automataframework/core').PrepareLoad; read?: (path: string) => Promise<Blob>; root?: HTMLElement; messages?: Messages; edition?: string; strip?: HTMLElement; };
```

### `Theme`

```typescript
export type Theme = z.infer<typeof themeSchema>;
```

### `browserHost`

```typescript
export declare function browserHost(): HostPort;
```

### `creditsSchema`

```typescript
creditsSchema: z.ZodObject<{ format: ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"credits">; lines: z.ZodArray<z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; role: z.ZodString; names: z.ZodArray<z.ZodString>; }, z.core.$strip>>; }, z.core.$loose>
```

### `events`

```typescript
events: Events
```

### `flowSchema`

```typescript
flowSchema: z.ZodObject<{ format: ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"flow">; players: z.ZodOptional<z.ZodObject<{ least: z.ZodNumber; most: z.ZodNumber; }, z.core.$strip>>; start: z.ZodString; screens: z.ZodRecord<z.ZodString, z.ZodObject<{ screen: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ join: "join"; "new-game-plus": "new-game-plus"; "next-episode": "next-episode"; }>, z.ZodString]>>; play: z.ZodOptional<z.ZodBoolean>; resumeCount: z.ZodOptional<z.ZodLiteral<true>>; hud: z.ZodOptional<z.ZodString>; select: z.ZodOptional<z.ZodString>; after: z.ZodOptional<z.ZodNumber>; skipAfter: z.ZodOptional<z.ZodNumber>; on: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodObject<{ ask: z.ZodString; yes: z.ZodString; }, z.core.$strip>]>>; }, z.core.$strip>>; }, z.core.$loose>
```

### `hudSchema`

```typescript
hudSchema: z.ZodObject<{ format: ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"hud">; items: z.ZodArray<ZodType<z.output<z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"icon">; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"bar">; of: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>; temporary: z.ZodOptional<z.ZodLiteral<true>>; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"text">; as: z.ZodOptional<z.ZodEnum<{ number: "number"; time: "time"; words: "words"; }>>; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"count">; icon: z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>; of: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>; }, z.core.$strip>>, unknown, z.core.$ZodTypeInternals<z.output<z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"icon">; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"bar">; of: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>; temporary: z.ZodOptional<z.ZodLiteral<true>>; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"text">; as: z.ZodOptional<z.ZodEnum<{ number: "number"; time: "time"; words: "words"; }>>; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"count">; icon: z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>; of: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>; }, z.core.$strip>>, unknown>>>; }, z.core.$loose>
```

### `hudSchemaWith`

```typescript
export declare function hudSchemaWith<Items extends Added>(items: Items): z.ZodObject<{ format: ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"hud">; items: z.ZodArray<ZodType<z.output<z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"icon">; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"bar">; of: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>; temporary: z.ZodOptional<z.ZodLiteral<true>>; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"text">; as: z.ZodOptional<z.ZodEnum<{ number: "number"; time: "time"; words: "words"; }>>; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"count">; icon: z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>; of: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>; }, z.core.$strip> | Items[keyof Items]>, unknown, z.core.$ZodTypeInternals<z.output<z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"icon">; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"bar">; of: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>; temporary: z.ZodOptional<z.ZodLiteral<true>>; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; icon: z.ZodOptional<z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"text">; as: z.ZodOptional<z.ZodEnum<{ number: "number"; time: "time"; words: "words"; }>>; }, z.core.$strip> | z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; show: z.ZodOptional<z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; gaps: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; choices: z.ZodOptional<z.ZodArray<z.ZodString>>; shows: z.ZodString; label: z.ZodString; where: z.ZodEnum<{ bottom: "bottom"; "bottom-left": "bottom-left"; "bottom-right": "bottom-right"; top: "top"; "top-left": "top-left"; "top-right": "top-right"; }>; player: z.ZodOptional<z.ZodNumber>; type: z.ZodLiteral<"count">; icon: z.ZodEnum<{ circle: "circle"; flag: "flag"; heart: "heart"; star: "star"; }>; of: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>; }, z.core.$strip> | Items[keyof Items]>, unknown>>>; }, z.core.$loose>;
```

### `playerColours`

```typescript
playerColours: ReadableAtom<readonly string[]>
```

### `readAsset`

```typescript
readAsset: (path: string) => Promise<Response>
```

### `screenSchema`

```typescript
screenSchema: z.ZodObject<{ format: ZodType<2, number, z.core.$ZodTypeInternals<2, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"screen">; skin: z.ZodOptional<z.ZodString>; title: z.ZodOptional<z.ZodString>; above: z.ZodOptional<z.ZodString>; layout: z.ZodOptional<z.ZodEnum<{ card: "card"; panel: "panel"; splash: "splash"; }>>; back: z.ZodOptional<z.ZodBoolean>; items: z.ZodArray<z.ZodUnion<readonly [z.ZodDiscriminatedUnion<[z.ZodObject<{ skin: z.ZodOptional<z.ZodString>; type: z.ZodLiteral<"button">; id: z.ZodString; label: z.ZodString; does: z.ZodString; main: z.ZodOptional<z.ZodBoolean>; pinned: z.ZodOptional<z.ZodBoolean>; opens: z.ZodOptional<z.ZodBoolean>; shows: z.ZodOptional<z.ZodEnum<{ fullscreen: "fullscreen"; language: "language"; }>>; when: z.ZodOptional<z.ZodEnum<{ "can-fullscreen": "can-fullscreen"; "can-multiplayer": "can-multiplayer"; "can-plus": "can-plus"; "has-keys": "has-keys"; "has-online": "has-online"; "has-pad": "has-pad"; "has-replay": "has-replay"; "has-save": "has-save"; "has-touch": "has-touch"; "no-save": "no-save"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"text">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; words: z.ZodString; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; shows: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"image">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; asset: z.ZodString; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"slider">; id: z.ZodString; label: z.ZodString; setting: z.ZodEnum<{ background: "background"; buzz: "buzz"; captions: "captions"; contrast: "contrast"; effects: "effects"; frameCounter: "frameCounter"; gameSpeed: "gameSpeed"; graphics: "graphics"; hitFlash: "hitFlash"; hudMode: "hudMode"; language: "language"; master: "master"; motion: "motion"; music: "music"; mute: "mute"; narrate: "narrate"; narrateGame: "narrateGame"; readableFont: "readableFont"; rumbleStrength: "rumbleStrength"; shakeStrength: "shakeStrength"; soundCues: "soundCues"; soundMarks: "soundMarks"; subtitleBackground: "subtitleBackground"; subtitleSize: "subtitleSize"; subtitles: "subtitles"; textSize: "textSize"; touchOpacity: "touchOpacity"; }>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"steps">; id: z.ZodString; label: z.ZodString; setting: z.ZodEnum<{ background: "background"; buzz: "buzz"; captions: "captions"; contrast: "contrast"; effects: "effects"; frameCounter: "frameCounter"; gameSpeed: "gameSpeed"; graphics: "graphics"; hitFlash: "hitFlash"; hudMode: "hudMode"; language: "language"; master: "master"; motion: "motion"; music: "music"; mute: "mute"; narrate: "narrate"; narrateGame: "narrateGame"; readableFont: "readableFont"; rumbleStrength: "rumbleStrength"; shakeStrength: "shakeStrength"; soundCues: "soundCues"; soundMarks: "soundMarks"; subtitleBackground: "subtitleBackground"; subtitleSize: "subtitleSize"; subtitles: "subtitles"; textSize: "textSize"; touchOpacity: "touchOpacity"; }>; levels: z.ZodArray<z.ZodString>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; "sharp-screen": "sharp-screen"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"switch">; padLabel: z.ZodOptional<z.ZodString>; id: z.ZodString; label: z.ZodString; setting: z.ZodEnum<{ background: "background"; buzz: "buzz"; captions: "captions"; contrast: "contrast"; effects: "effects"; frameCounter: "frameCounter"; gameSpeed: "gameSpeed"; graphics: "graphics"; hitFlash: "hitFlash"; hudMode: "hudMode"; language: "language"; master: "master"; motion: "motion"; music: "music"; mute: "mute"; narrate: "narrate"; narrateGame: "narrateGame"; readableFont: "readableFont"; rumbleStrength: "rumbleStrength"; shakeStrength: "shakeStrength"; soundCues: "soundCues"; soundMarks: "soundMarks"; subtitleBackground: "subtitleBackground"; subtitleSize: "subtitleSize"; subtitles: "subtitles"; textSize: "textSize"; touchOpacity: "touchOpacity"; }>; when: z.ZodOptional<z.ZodEnum<{ "can-buzz": "can-buzz"; "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"list">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; scrolls: z.ZodOptional<z.ZodLiteral<true>>; from: z.ZodEnum<{ controls: "controls"; credits: "credits"; difficulty: "difficulty"; languages: "languages"; layouts: "layouts"; palettes: "palettes"; presets: "presets"; saves: "saves"; subtitles: "subtitles"; tap: "tap"; touch: "touch"; }>; details: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; shows: z.ZodString; }, z.core.$strip>>>; does: z.ZodOptional<z.ZodLiteral<"save">>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>], "type">, z.ZodObject<{ type: z.ZodLiteral<"section">; id: z.ZodString; label: z.ZodString; padLabel: z.ZodOptional<z.ZodString>; items: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ skin: z.ZodOptional<z.ZodString>; type: z.ZodLiteral<"button">; id: z.ZodString; label: z.ZodString; does: z.ZodString; main: z.ZodOptional<z.ZodBoolean>; pinned: z.ZodOptional<z.ZodBoolean>; opens: z.ZodOptional<z.ZodBoolean>; shows: z.ZodOptional<z.ZodEnum<{ fullscreen: "fullscreen"; language: "language"; }>>; when: z.ZodOptional<z.ZodEnum<{ "can-fullscreen": "can-fullscreen"; "can-multiplayer": "can-multiplayer"; "can-plus": "can-plus"; "has-keys": "has-keys"; "has-online": "has-online"; "has-pad": "has-pad"; "has-replay": "has-replay"; "has-save": "has-save"; "has-touch": "has-touch"; "no-save": "no-save"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"text">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; words: z.ZodString; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; shows: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"image">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; asset: z.ZodString; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"slider">; id: z.ZodString; label: z.ZodString; setting: z.ZodEnum<{ background: "background"; buzz: "buzz"; captions: "captions"; contrast: "contrast"; effects: "effects"; frameCounter: "frameCounter"; gameSpeed: "gameSpeed"; graphics: "graphics"; hitFlash: "hitFlash"; hudMode: "hudMode"; language: "language"; master: "master"; motion: "motion"; music: "music"; mute: "mute"; narrate: "narrate"; narrateGame: "narrateGame"; readableFont: "readableFont"; rumbleStrength: "rumbleStrength"; shakeStrength: "shakeStrength"; soundCues: "soundCues"; soundMarks: "soundMarks"; subtitleBackground: "subtitleBackground"; subtitleSize: "subtitleSize"; subtitles: "subtitles"; textSize: "textSize"; touchOpacity: "touchOpacity"; }>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"steps">; id: z.ZodString; label: z.ZodString; setting: z.ZodEnum<{ background: "background"; buzz: "buzz"; captions: "captions"; contrast: "contrast"; effects: "effects"; frameCounter: "frameCounter"; gameSpeed: "gameSpeed"; graphics: "graphics"; hitFlash: "hitFlash"; hudMode: "hudMode"; language: "language"; master: "master"; motion: "motion"; music: "music"; mute: "mute"; narrate: "narrate"; narrateGame: "narrateGame"; readableFont: "readableFont"; rumbleStrength: "rumbleStrength"; shakeStrength: "shakeStrength"; soundCues: "soundCues"; soundMarks: "soundMarks"; subtitleBackground: "subtitleBackground"; subtitleSize: "subtitleSize"; subtitles: "subtitles"; textSize: "textSize"; touchOpacity: "touchOpacity"; }>; levels: z.ZodArray<z.ZodString>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; "sharp-screen": "sharp-screen"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"switch">; padLabel: z.ZodOptional<z.ZodString>; id: z.ZodString; label: z.ZodString; setting: z.ZodEnum<{ background: "background"; buzz: "buzz"; captions: "captions"; contrast: "contrast"; effects: "effects"; frameCounter: "frameCounter"; gameSpeed: "gameSpeed"; graphics: "graphics"; hitFlash: "hitFlash"; hudMode: "hudMode"; language: "language"; master: "master"; motion: "motion"; music: "music"; mute: "mute"; narrate: "narrate"; narrateGame: "narrateGame"; readableFont: "readableFont"; rumbleStrength: "rumbleStrength"; shakeStrength: "shakeStrength"; soundCues: "soundCues"; soundMarks: "soundMarks"; subtitleBackground: "subtitleBackground"; subtitleSize: "subtitleSize"; subtitles: "subtitles"; textSize: "textSize"; touchOpacity: "touchOpacity"; }>; when: z.ZodOptional<z.ZodEnum<{ "can-buzz": "can-buzz"; "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"list">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; scrolls: z.ZodOptional<z.ZodLiteral<true>>; from: z.ZodEnum<{ controls: "controls"; credits: "credits"; difficulty: "difficulty"; languages: "languages"; layouts: "layouts"; palettes: "palettes"; presets: "presets"; saves: "saves"; subtitles: "subtitles"; tap: "tap"; touch: "touch"; }>; details: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; shows: z.ZodString; }, z.core.$strip>>>; does: z.ZodOptional<z.ZodLiteral<"save">>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>], "type">>; when: z.ZodOptional<z.ZodEnum<{ "has-buttons": "has-buttons"; "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"panel">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; skin: z.ZodOptional<z.ZodString>; items: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ skin: z.ZodOptional<z.ZodString>; type: z.ZodLiteral<"button">; id: z.ZodString; label: z.ZodString; does: z.ZodString; main: z.ZodOptional<z.ZodBoolean>; pinned: z.ZodOptional<z.ZodBoolean>; opens: z.ZodOptional<z.ZodBoolean>; shows: z.ZodOptional<z.ZodEnum<{ fullscreen: "fullscreen"; language: "language"; }>>; when: z.ZodOptional<z.ZodEnum<{ "can-fullscreen": "can-fullscreen"; "can-multiplayer": "can-multiplayer"; "can-plus": "can-plus"; "has-keys": "has-keys"; "has-online": "has-online"; "has-pad": "has-pad"; "has-replay": "has-replay"; "has-save": "has-save"; "has-touch": "has-touch"; "no-save": "no-save"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"text">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; words: z.ZodString; fills: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; shows: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"image">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; asset: z.ZodString; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"slider">; id: z.ZodString; label: z.ZodString; setting: z.ZodEnum<{ background: "background"; buzz: "buzz"; captions: "captions"; contrast: "contrast"; effects: "effects"; frameCounter: "frameCounter"; gameSpeed: "gameSpeed"; graphics: "graphics"; hitFlash: "hitFlash"; hudMode: "hudMode"; language: "language"; master: "master"; motion: "motion"; music: "music"; mute: "mute"; narrate: "narrate"; narrateGame: "narrateGame"; readableFont: "readableFont"; rumbleStrength: "rumbleStrength"; shakeStrength: "shakeStrength"; soundCues: "soundCues"; soundMarks: "soundMarks"; subtitleBackground: "subtitleBackground"; subtitleSize: "subtitleSize"; subtitles: "subtitles"; textSize: "textSize"; touchOpacity: "touchOpacity"; }>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"steps">; id: z.ZodString; label: z.ZodString; setting: z.ZodEnum<{ background: "background"; buzz: "buzz"; captions: "captions"; contrast: "contrast"; effects: "effects"; frameCounter: "frameCounter"; gameSpeed: "gameSpeed"; graphics: "graphics"; hitFlash: "hitFlash"; hudMode: "hudMode"; language: "language"; master: "master"; motion: "motion"; music: "music"; mute: "mute"; narrate: "narrate"; narrateGame: "narrateGame"; readableFont: "readableFont"; rumbleStrength: "rumbleStrength"; shakeStrength: "shakeStrength"; soundCues: "soundCues"; soundMarks: "soundMarks"; subtitleBackground: "subtitleBackground"; subtitleSize: "subtitleSize"; subtitles: "subtitles"; textSize: "textSize"; touchOpacity: "touchOpacity"; }>; levels: z.ZodArray<z.ZodString>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; "sharp-screen": "sharp-screen"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"switch">; padLabel: z.ZodOptional<z.ZodString>; id: z.ZodString; label: z.ZodString; setting: z.ZodEnum<{ background: "background"; buzz: "buzz"; captions: "captions"; contrast: "contrast"; effects: "effects"; frameCounter: "frameCounter"; gameSpeed: "gameSpeed"; graphics: "graphics"; hitFlash: "hitFlash"; hudMode: "hudMode"; language: "language"; master: "master"; motion: "motion"; music: "music"; mute: "mute"; narrate: "narrate"; narrateGame: "narrateGame"; readableFont: "readableFont"; rumbleStrength: "rumbleStrength"; shakeStrength: "shakeStrength"; soundCues: "soundCues"; soundMarks: "soundMarks"; subtitleBackground: "subtitleBackground"; subtitleSize: "subtitleSize"; subtitles: "subtitles"; textSize: "textSize"; touchOpacity: "touchOpacity"; }>; when: z.ZodOptional<z.ZodEnum<{ "can-buzz": "can-buzz"; "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>, z.ZodObject<{ type: z.ZodLiteral<"list">; id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; scrolls: z.ZodOptional<z.ZodLiteral<true>>; from: z.ZodEnum<{ controls: "controls"; credits: "credits"; difficulty: "difficulty"; languages: "languages"; layouts: "layouts"; palettes: "palettes"; presets: "presets"; saves: "saves"; subtitles: "subtitles"; tap: "tap"; touch: "touch"; }>; details: z.ZodOptional<z.ZodArray<z.ZodObject<{ id: ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; label: z.ZodString; shows: z.ZodString; }, z.core.$strip>>>; does: z.ZodOptional<z.ZodLiteral<"save">>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>], "type">>; when: z.ZodOptional<z.ZodEnum<{ "has-keys": "has-keys"; "has-pad": "has-pad"; "has-touch": "has-touch"; }>>; }, z.core.$strip>]>>; }, z.core.$loose>
```

### `selectSchema`

```typescript
selectSchema: z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"select">; tabs: z.ZodArray<z.ZodType<z.output<z.ZodObject<{ type: z.ZodLiteral<"inventory">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; items: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"equipment">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; items: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"skills">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; skills: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"map">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; map: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"stats">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; stats: z.ZodString; }, z.core.$strict>>, unknown, z.core.$ZodTypeInternals<z.output<z.ZodObject<{ type: z.ZodLiteral<"inventory">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; items: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"equipment">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; items: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"skills">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; skills: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"map">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; map: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"stats">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; stats: z.ZodString; }, z.core.$strict>>, unknown>>>; wheel: z.ZodOptional<z.ZodObject<{ items: z.ZodString; kinds: z.ZodOptional<z.ZodArray<z.ZodString>>; play: z.ZodOptional<z.ZodEnum<{ hold: "hold"; slow: "slow"; }>>; speed: z.ZodOptional<z.ZodInt>; }, z.core.$strict>>; }, z.core.$strict>
```

### `selectSchemaWith`

```typescript
export declare function selectSchemaWith<Added extends Readonly<Record<string, z.ZodType>>>(added: Added): z.ZodObject<{ format: z.ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"select">; tabs: z.ZodArray<z.ZodType<z.output<z.ZodObject<{ type: z.ZodLiteral<"inventory">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; items: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"equipment">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; items: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"skills">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; skills: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"map">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; map: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"stats">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; stats: z.ZodString; }, z.core.$strict> | Added[keyof Added]>, unknown, z.core.$ZodTypeInternals<z.output<z.ZodObject<{ type: z.ZodLiteral<"inventory">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; items: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"equipment">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; items: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"skills">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; skills: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"map">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; map: z.ZodString; }, z.core.$strict> | z.ZodObject<{ type: z.ZodLiteral<"stats">; id: z.ZodString; label: z.ZodOptional<z.ZodString>; stats: z.ZodString; }, z.core.$strict> | Added[keyof Added]>, unknown>>>; wheel: z.ZodOptional<z.ZodObject<{ items: z.ZodString; kinds: z.ZodOptional<z.ZodArray<z.ZodString>>; play: z.ZodOptional<z.ZodEnum<{ hold: "hold"; slow: "slow"; }>>; speed: z.ZodOptional<z.ZodInt>; }, z.core.$strict>>; }, z.core.$strict>;
```

### `showSchema`

```typescript
showSchema: z.ZodObject<{ when: z.ZodOptional<z.ZodArray<z.ZodString>>; on: z.ZodOptional<z.ZodArray<z.ZodString>>; for: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>
```

### `softLook`

```typescript
softLook: { colours: { page: string; words: string; muted: string; button: string; buttonWords: string; primary: string; primaryWords: string; line: string; focus: string; player: string[]; }; fonts: { title: string; main: string; plain: string; readable: string; }; corners: { card: { size: number; steep: number; }; button: { size: number; steep: number; }; small: { size: number; steep: number; }; }; outline: number; pixelArt: boolean; playerMarks: string[]; }
```

### `startGame`

```typescript
export declare function startGame<GameState>(source: Game<GameState> | GameDefinition<GameState>, options?: StartOptions): Promise<void> & { events: Events; changeContent: ChangeContent; };
```

### `themeSchema`

```typescript
themeSchema: z.ZodObject<{ format: ZodType<1, number, z.core.$ZodTypeInternals<1, number>>; id: z.ZodString; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodLiteral<"theme">; style: z.ZodOptional<z.ZodEnum<{ base: "base"; modern: "modern"; retro: "retro"; }>>; tokens: z.ZodOptional<z.ZodRecord<z.ZodEnum<{ "--accent": "--accent"; "--beacon": "--beacon"; "--beacon-glow": "--beacon-glow"; "--beacon-ring": "--beacon-ring"; "--brk-t": "--brk-t"; "--btn-frame": "--btn-frame"; "--btn-ptr": "--btn-ptr"; "--btn-reticle": "--btn-reticle"; "--caption-bg": "--caption-bg"; "--caption-frame": "--caption-frame"; "--caption-timer": "--caption-timer"; "--chip-on-frame": "--chip-on-frame"; "--count-shadow": "--count-shadow"; "--cta-sheen": "--cta-sheen"; "--edge-dim": "--edge-dim"; "--edge-glow": "--edge-glow"; "--edge-lit": "--edge-lit"; "--edge-live": "--edge-live"; "--edge-scrim": "--edge-scrim"; "--fill-0": "--fill-0"; "--fill-1": "--fill-1"; "--fill-2": "--fill-2"; "--float-bg": "--float-bg"; "--float-frame": "--float-frame"; "--float-on-bg": "--float-on-bg"; "--glass": "--glass"; "--glint": "--glint"; "--glint-glow": "--glint-glow"; "--gold": "--gold"; "--hair": "--hair"; "--hud-bg": "--hud-bg"; "--hud-bg-strong": "--hud-bg-strong"; "--hud-blur": "--hud-blur"; "--hud-frame": "--hud-frame"; "--hud-line": "--hud-line"; "--hud-solid": "--hud-solid"; "--hud-text-shadow": "--hud-text-shadow"; "--ico-well": "--ico-well"; "--icon-render": "--icon-render"; "--ink": "--ink"; "--ink-2": "--ink-2"; "--ink-3": "--ink-3"; "--jump-bg": "--jump-bg"; "--jump-face": "--jump-face"; "--jump-frame": "--jump-frame"; "--key-acc-bg": "--key-acc-bg"; "--key-acc-frame": "--key-acc-frame"; "--key-acc-ink": "--key-acc-ink"; "--key-bg": "--key-bg"; "--key-face": "--key-face"; "--key-frame": "--key-frame"; "--key-ink": "--key-ink"; "--knob-bg": "--knob-bg"; "--knob-face": "--knob-face"; "--knob-shadow": "--knob-shadow"; "--locked-bg": "--locked-bg"; "--locked-frame": "--locked-frame"; "--map-compass": "--map-compass"; "--map-cone": "--map-cone"; "--map-door": "--map-door"; "--map-floor": "--map-floor"; "--map-fog": "--map-fog"; "--map-fog-edge": "--map-fog-edge"; "--map-goal": "--map-goal"; "--map-goal-line": "--map-goal-line"; "--map-goal-ring": "--map-goal-ring"; "--map-grid": "--map-grid"; "--map-line": "--map-line"; "--map-node": "--map-node"; "--map-node-ring": "--map-node-ring"; "--map-player": "--map-player"; "--map-player-line": "--map-player-line"; "--map-room-label": "--map-room-label"; "--map-route": "--map-route"; "--map-route-under": "--map-route-under"; "--map-solid": "--map-solid"; "--map-tick": "--map-tick"; "--map-wall": "--map-wall"; "--menu-bevel": "--menu-bevel"; "--menu-bg": "--menu-bg"; "--menu-blur": "--menu-blur"; "--menu-frame": "--menu-frame"; "--menu-map": "--menu-map"; "--menu-outline": "--menu-outline"; "--menu-outline-offset": "--menu-outline-offset"; "--menu-sheen": "--menu-sheen"; "--menu-ticks": "--menu-ticks"; "--navy": "--navy"; "--node-bg": "--node-bg"; "--node-label-bg": "--node-label-bg"; "--node-mark": "--node-mark"; "--notch-hud": "--notch-hud"; "--notch-menu": "--notch-menu"; "--objective-bg": "--objective-bg"; "--objective-frame": "--objective-frame"; "--objective-glow": "--objective-glow"; "--objective-mark": "--objective-mark"; "--on-accent": "--on-accent"; "--on-solid": "--on-solid"; "--on-solid-2": "--on-solid-2"; "--overlay": "--overlay"; "--owned-core": "--owned-core"; "--owned-frame": "--owned-frame"; "--panel-sheen": "--panel-sheen"; "--paper": "--paper"; "--pip-coin": "--pip-coin"; "--pip-food": "--pip-food"; "--pip-frame": "--pip-frame"; "--pip-gear": "--pip-gear"; "--pip-rare": "--pip-rare"; "--pip-turn": "--pip-turn"; "--pulse": "--pulse"; "--quiet-frame": "--quiet-frame"; "--r-card": "--r-card"; "--r-ctl": "--r-ctl"; "--r-key": "--r-key"; "--r-menu": "--r-menu"; "--r-pill": "--r-pill"; "--r-round": "--r-round"; "--rail-on-bg": "--rail-on-bg"; "--reticle": "--reticle"; "--reticle-glow": "--reticle-glow"; "--row-mark": "--row-mark"; "--row-sel-frame": "--row-sel-frame"; "--sel-frame": "--sel-frame"; "--sel-ring": "--sel-ring"; "--sheet-frame": "--sheet-frame"; "--slot-frame": "--slot-frame"; "--smooth": "--smooth"; "--solid-face": "--solid-face"; "--solid-frame": "--solid-frame"; "--stick-bg": "--stick-bg"; "--stick-face": "--stick-face"; "--stick-frame": "--stick-frame"; "--stick-notch": "--stick-notch"; "--tab-glow": "--tab-glow"; "--tab-line": "--tab-line"; "--tab-mark": "--tab-mark"; "--tab-on-bg": "--tab-on-bg"; "--tab-on-ink": "--tab-on-ink"; "--tick-c": "--tick-c"; "--tile-empty-frame": "--tile-empty-frame"; "--tile-frame": "--tile-frame"; "--tile-mark": "--tile-mark"; "--timer-glow": "--timer-glow"; "--timer-paint": "--timer-paint"; "--warn": "--warn"; "--well": "--well"; "--window": "--window"; }> & z.core.$partial, z.ZodString>>; skins: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodObject<{ picture: z.ZodString; edges: z.ZodObject<{ top: z.ZodInt; right: z.ZodInt; bottom: z.ZodInt; left: z.ZodInt; }, z.core.$strip>; fill: z.ZodOptional<z.ZodEnum<{ repeat: "repeat"; round: "round"; stretch: "stretch"; }>>; scale: z.ZodOptional<z.ZodInt>; states: z.ZodOptional<z.ZodObject<{ hover: z.ZodOptional<z.ZodString>; pressed: z.ZodOptional<z.ZodString>; disabled: z.ZodOptional<z.ZodString>; focus: z.ZodOptional<z.ZodString>; }, z.core.$strip>>; }, z.core.$strip>>>; colours: z.ZodOptional<z.ZodObject<{ good: z.ZodOptional<z.ZodString>; warn: z.ZodOptional<z.ZodString>; bad: z.ZodOptional<z.ZodString>; page: z.ZodOptional<z.ZodString>; words: z.ZodOptional<z.ZodString>; muted: z.ZodOptional<z.ZodString>; button: z.ZodOptional<z.ZodString>; buttonWords: z.ZodOptional<z.ZodString>; primary: z.ZodOptional<z.ZodString>; primaryWords: z.ZodOptional<z.ZodString>; line: z.ZodOptional<z.ZodString>; focus: z.ZodOptional<z.ZodString>; player: z.ZodOptional<z.ZodArray<z.ZodString>>; }, z.core.$strip>>; palettes: z.ZodOptional<z.ZodObject<{ red: z.ZodOptional<z.ZodObject<{ good: z.ZodOptional<z.ZodString>; warn: z.ZodOptional<z.ZodString>; bad: z.ZodOptional<z.ZodString>; page: z.ZodOptional<z.ZodString>; words: z.ZodOptional<z.ZodString>; muted: z.ZodOptional<z.ZodString>; button: z.ZodOptional<z.ZodString>; buttonWords: z.ZodOptional<z.ZodString>; primary: z.ZodOptional<z.ZodString>; primaryWords: z.ZodOptional<z.ZodString>; line: z.ZodOptional<z.ZodString>; focus: z.ZodOptional<z.ZodString>; player: z.ZodOptional<z.ZodArray<z.ZodString>>; }, z.core.$strip>>; green: z.ZodOptional<z.ZodObject<{ good: z.ZodOptional<z.ZodString>; warn: z.ZodOptional<z.ZodString>; bad: z.ZodOptional<z.ZodString>; page: z.ZodOptional<z.ZodString>; words: z.ZodOptional<z.ZodString>; muted: z.ZodOptional<z.ZodString>; button: z.ZodOptional<z.ZodString>; buttonWords: z.ZodOptional<z.ZodString>; primary: z.ZodOptional<z.ZodString>; primaryWords: z.ZodOptional<z.ZodString>; line: z.ZodOptional<z.ZodString>; focus: z.ZodOptional<z.ZodString>; player: z.ZodOptional<z.ZodArray<z.ZodString>>; }, z.core.$strip>>; blue: z.ZodOptional<z.ZodObject<{ good: z.ZodOptional<z.ZodString>; warn: z.ZodOptional<z.ZodString>; bad: z.ZodOptional<z.ZodString>; page: z.ZodOptional<z.ZodString>; words: z.ZodOptional<z.ZodString>; muted: z.ZodOptional<z.ZodString>; button: z.ZodOptional<z.ZodString>; buttonWords: z.ZodOptional<z.ZodString>; primary: z.ZodOptional<z.ZodString>; primaryWords: z.ZodOptional<z.ZodString>; line: z.ZodOptional<z.ZodString>; focus: z.ZodOptional<z.ZodString>; player: z.ZodOptional<z.ZodArray<z.ZodString>>; }, z.core.$strip>>; }, z.core.$strip>>; fonts: z.ZodOptional<z.ZodObject<{ title: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ cursive: "cursive"; emoji: "emoji"; fangsong: "fangsong"; fantasy: "fantasy"; math: "math"; monospace: "monospace"; "sans-serif": "sans-serif"; serif: "serif"; "system-ui": "system-ui"; "ui-monospace": "ui-monospace"; "ui-rounded": "ui-rounded"; "ui-sans-serif": "ui-sans-serif"; "ui-serif": "ui-serif"; }>, z.ZodString]>>; main: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ cursive: "cursive"; emoji: "emoji"; fangsong: "fangsong"; fantasy: "fantasy"; math: "math"; monospace: "monospace"; "sans-serif": "sans-serif"; serif: "serif"; "system-ui": "system-ui"; "ui-monospace": "ui-monospace"; "ui-rounded": "ui-rounded"; "ui-sans-serif": "ui-sans-serif"; "ui-serif": "ui-serif"; }>, z.ZodString]>>; plain: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ cursive: "cursive"; emoji: "emoji"; fangsong: "fangsong"; fantasy: "fantasy"; math: "math"; monospace: "monospace"; "sans-serif": "sans-serif"; serif: "serif"; "system-ui": "system-ui"; "ui-monospace": "ui-monospace"; "ui-rounded": "ui-rounded"; "ui-sans-serif": "ui-sans-serif"; "ui-serif": "ui-serif"; }>, z.ZodString]>>; readable: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{ cursive: "cursive"; emoji: "emoji"; fangsong: "fangsong"; fantasy: "fantasy"; math: "math"; monospace: "monospace"; "sans-serif": "sans-serif"; serif: "serif"; "system-ui": "system-ui"; "ui-monospace": "ui-monospace"; "ui-rounded": "ui-rounded"; "ui-sans-serif": "ui-sans-serif"; "ui-serif": "ui-serif"; }>, z.ZodString]>>; }, z.core.$strip>>; corners: z.ZodOptional<z.ZodObject<{ card: z.ZodOptional<z.ZodObject<{ size: z.ZodNumber; steep: z.ZodNumber; }, z.core.$strip>>; button: z.ZodOptional<z.ZodObject<{ size: z.ZodNumber; steep: z.ZodNumber; }, z.core.$strip>>; small: z.ZodOptional<z.ZodObject<{ size: z.ZodNumber; steep: z.ZodNumber; }, z.core.$strip>>; }, z.core.$strip>>; outline: z.ZodOptional<z.ZodNumber>; pixelArt: z.ZodOptional<z.ZodBoolean>; playerMarks: z.ZodOptional<z.ZodArray<z.ZodString>>; }, z.core.$loose>
```

## `@automataframework/shell/vite`

### `automata`

```typescript
automata: (options?: Parameters<typeof liveContent>[0]) => Plugin[]
```

## `@automataframework/shell/kit`

### `Card`

```typescript
Card: Component<{ children: Snippet; }>
```

### `Face`

```typescript
Face: Component<{ face: ControlFace; }>
```

### `HoldRing`

```typescript
HoldRing: Component<{ share: number; size: number; }>
```

### `Host`

```typescript
export type Host = { ui: import('./extensions.ts').ShellUi; game: GamePort; device: ReadableAtom<import('../devices/device.ts').Device>; hud: ReadableAtom<Hud | undefined>; facing(): Facing | undefined; readPath(path: string): string; round: ReadableAtom<number>; hudShares: WritableAtom<number[]>; drawnTick: ReadableAtom<number>; signBox: WritableAtom<HTMLElement | null>; counting: ReadableAtom<{ number: number; progress: number; } | null>; online?: import('../room/session.ts').RoomSession | undefined; local?: import('../local-input/local.ts').Local | undefined; t: ReadableAtom<(name: string, inputs?: Record<string, unknown>) => string>; presentationFlags?: readonly import('@automataframework/core').PresentationFlag[]; settings: ReadableAtom<Settings>; set<Key extends SettingName>(name: Key, value: Settings[Key]): void; changeLanguage(code: string): void; send(event: string): void; changedBars: Set<Hud['items'][number]>; hasSave: ReadableAtom<boolean>; languages: string[]; look: Look; lookAt(palette: number, order?: number[]): Look; readableFont: boolean; stageWidth: ReadableAtom<number>; setStageWidth(width: number): void; noteKeyboard(on?: boolean): void; settleFocus(): void; notice: ReadableAtom<string>; canSkip: ReadableAtom<boolean>; savesChanged: ReadableAtom<number>; saves(paths: string[]): SaveRow[]; saving: ReadableAtom<boolean>; cannotKeep: ReadableAtom<boolean>; playSaved: ReadableAtom<boolean>; saveInto(slot: string): boolean; load(slot: string): void; deleteSave(slot: string): boolean; controls: ReadableAtom<ControlRow[]>; has: ReadableAtom<Has>; usingPad: ReadableAtom<boolean>; usingMouse: ReadableAtom<boolean>; capturing: ReadableAtom<string | null>; capturePlace: ReadableAtom<number>; capture(action: string | null, at?: number): void; conflict?: ReadableAtom<number | undefined>; controlStatus: ReadableAtom<string>; reportControls(report: Report | null): void; layouts: LayoutRow[]; layoutInUse: ReadableAtom<string>; useLayout(id: string): void; resetAction(action?: string): void; tapping: ReadableAtom<boolean>; setTap(action: string, on: boolean, player: number): void; setTapping(on: boolean): void; touchControls: ReadableAtom<TouchControl[]>; touchShown: ReadableAtom<boolean>; touchDrawn: ReadableAtom<TouchControl[]>; touchFaces: MapStore<Record<string, string>>; touchStick: 'fixed' | 'floating'; touchPick: WritableAtom<number>; moveTouch(index: number, x: number, y: number): void; nudgeTouch(index: number, dx: number, dy: number): void; resizeTouch(index: number, by: number): void; resetTouch(): void; touchEdit: TouchEdit; touchInput(action: string, value: boolean | [number, number]): void; hints: { shakesItself?(): boolean; toPage: Stage['toPage']; own: SimulationHost; tick(): number; view(): { scale: number; canvas: Corner; view: Corner; uncovered?: Corner & { right: number; bottom: number; }; }; }; attributions?: readonly string[] | undefined; credits(): Credits | undefined; access: Access; assetUrl(id: string): string | undefined; parts: Parts; fullscreen: { can: boolean; on: ReadableAtom<boolean>; }; turn: ReturnType<typeof import('../turns/turn.ts').watchTurn>; sideways: { asking: ReadableAtom<boolean>; playUpright(): void; }; lowered?: import('@automataframework/core').LookPort['lowered']; qualities?: readonly QualityLevel[] | undefined; sharpScreen: boolean; actionRow: { update(): void; read(): ActionRow | undefined; }; placedHud(element: HTMLElement): void; picture(): HTMLElement; events: Events; canBuzz: boolean; replay: Replay; hasReplay: ReadableAtom<boolean>; focusKind: WritableAtom<'open' | 'closed' | 'slider' | 'other'>; saveFiles: import('@automataframework/core').HostAbilities['saveFiles']; destination: string; film: Film; };
```

### `HudPieceProps`

```typescript
export type HudPieceProps = { item: Record<string, unknown>; value: string; show: Show; };
```

### `OverlayProps`

```typescript
export type OverlayProps = { visible?: boolean; id: string; show: Show; };
```

### `PositionDots`

```typescript
PositionDots: Component<{ count: number; selected: number; }>
```

### `Row`

```typescript
Row: Component<{ children: Snippet; }>
```

### `RowNote`

```typescript
RowNote: Component<{ id: string; words: string; }>
```

### `ScreenProps`

```typescript
export type ScreenProps = { screen: GameScreen; short?: boolean; bar?: HTMLElement | undefined; };
```

### `ScrollBar`

```typescript
export declare function scrollBar(list: HTMLElement, measure: (list: HTMLElement) => void): { destroy(): void; };
```

### `ShellExtension`

```typescript
export type ShellExtension = { difficulty?: DifficultyUi; name: string; hudItems?: Readonly<Record<string, HudPiece>>; tabs?: Readonly<Record<string, Component<TabProps>>>; screens?: Readonly<Record<string, Component<ScreenProps>>>; overlays?: readonly Overlay[]; };
```

### `Show`

```typescript
export type Show = z.infer<typeof showSchema>;
```

### `TabProps`

```typescript
export type TabProps = ScreenProps & { narrow?: boolean; tab: Record<string, unknown>; };
```

### `TabStrip`

```typescript
TabStrip: Component<{ labels: string[]; icons?: string[]; words?: 'open' | 'all'; narrow?: boolean; selected: number; pick(index: number): void; }>
```

### `classes`

```typescript
export declare const card = "relative isolate flex flex-col gap-8 min-h-0 min-w-0 w-full px-11 pb-13 @min-[600px]:w-[min(100%_-_2em,25em)] [&>.shape_.body]:fill-page [&>.shape_.body]:stroke-words [&>.shape_.body]:[stroke-width:var(--outline)] [&>.shape]:[filter:drop-shadow(0_0.5em_1.3em_rgba(0,0,0,0.35))]"; export declare const tall = "max-h-[94%] pt-15 @min-[600px]:max-h-[calc(100%_-_1.4em)] @min-[600px]:pt-13"; export declare const short = "max-h-[66%] pt-10 pointer-events-auto"; export declare const header = "flex-none text-center"; export declare const eyebrow = "m-0 text-[0.8em] font-semibold text-muted"; export declare const title = "m-0 font-title font-bold leading-[1.1] tracking-[-0.01em] text-balance wrap-anywhere"; export declare const bigTitle = "text-[length:min(1.9em,9cqw)]"; export declare const smallTitle = "text-[length:min(1.3em,7cqw)]"; export declare const notice = "m-0 text-center font-semibold"; export declare const words = "m-0 font-normal text-muted text-center"; export declare const question = "m-0 font-medium text-muted text-center text-pretty"; export declare const picture = "max-w-full self-center"; export declare const list = "flex flex-col gap-5.5 min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin] p-[10px] -m-[10px] scroll-pt-[10px] scroll-px-[10px] scroll-pb-[calc(2.2em+10px)]"; export declare const fades = "[-webkit-mask-image:linear-gradient(#000_calc(100%_-_var(--fade,2.2em)),transparent)] [mask-image:linear-gradient(#000_calc(100%_-_var(--fade,2.2em)),transparent)]"; export declare const fadesAbove = "scroll-pt-[calc(var(--fade,2.2em)+10px)] [-webkit-mask-image:linear-gradient(transparent,#000_var(--fade,2.2em))] [mask-image:linear-gradient(transparent,#000_var(--fade,2.2em))]"; export declare const fadesBoth = "scroll-pt-[calc(var(--fade,2.2em)+10px)] [-webkit-mask-image:linear-gradient(transparent,#000_var(--fade,2.2em),#000_calc(100%_-_var(--fade,2.2em)),transparent)] [mask-image:linear-gradient(transparent,#000_var(--fade,2.2em),#000_calc(100%_-_var(--fade,2.2em)),transparent)]"; export declare const setting = "relative isolate flex flex-none py-4 font-semibold in-[.contrast-1]:[&>.shape_.body]:stroke-words in-[.contrast-1]:[&>.shape_.body]:stroke-2 text-button-words [&>.shape_.body]:fill-button w-full min-h-35 items-center justify-between flex-wrap gap-y-3 gap-x-10 px-11"; export declare const label = "flex-[0_1_auto] min-w-0"; type Row = { main?: boolean; lineUp?: boolean; opens?: boolean; small?: boolean; }; export declare function button(options: Row): Record<'button' | 'label', string>; export declare const save: (main: boolean) => string; export declare const small = "text-[0.8em] font-normal opacity-80"; export declare const says = "block font-normal text-[0.85em] opacity-85"; export declare const value = "flex-none font-normal opacity-85"; export declare const chevron = "absolute right-11 top-1/2 [transform:translateY(-50%)]"; export declare const tick = "flex-none w-[1.2em] text-center font-bold"; export declare const swatch = "inline-block size-[0.9em] rounded-full mr-[0.35em] align-[-0.1em] border border-line"; export declare const stepper = "flex flex-none items-center gap-2.5 ml-auto"; export declare const step = "relative isolate size-[44px] flex flex-none items-center justify-center text-[1.3em] leading-none disabled:opacity-35 disabled:cursor-default [&>.shape_.body]:fill-page in-[.contrast-1]:[&>.shape_.body]:stroke-words in-[.contrast-1]:[&>.shape_.body]:stroke-2 in-[.contrast-2]:text-words in-[.contrast-2]:[&>.shape_.body]:stroke-words in-[.contrast-2]:[&>.shape_.body]:stroke-2"; export declare const level = "flex flex-col items-center gap-2.5 min-w-[4.4em] text-center text-[0.9em]"; export declare const pips = "flex gap-[4px]"; export declare const pip: (on: boolean) => string; export declare const key = "in-[.contrast-2]:text-words relative isolate flex flex-none items-center justify-center min-w-[5em] min-h-[44px] px-8 py-0 [&>.shape_.body]:fill-page in-[.contrast-1]:[&>.shape_.body]:stroke-words in-[.contrast-1]:[&>.shape_.body]:stroke-2"; export declare const stickKeys = "in-[.contrast-2]:text-words relative isolate flex flex-initial min-w-0 items-center justify-center min-h-[44px] px-4 py-2 text-center leading-tight [overflow-wrap:anywhere] [&>.shape_.body]:fill-page in-[.contrast-1]:[&>.shape_.body]:stroke-words in-[.contrast-1]:[&>.shape_.body]:stroke-2"; export declare const switchSide = "flex flex-none items-center gap-6 ml-auto"; export declare const track = "relative block w-[46px] h-[26px] rounded-[9px] bg-line in-aria-checked:bg-primary"; export declare const knob = "absolute top-1/2 left-[3px] size-[20px] -mt-[10px] rounded-[6px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] in-aria-checked:[transform:translateX(20px)]"; export declare const slider = "relative isolate flex flex-none py-4 font-semibold in-[.contrast-1]:[&>.shape_.body]:stroke-words in-[.contrast-1]:[&>.shape_.body]:stroke-2 text-button-words [&>.shape_.body]:fill-button w-full min-h-35 items-center justify-between flex-wrap gap-y-3 gap-x-10 px-11 pointer-events-auto has-[input:focus-visible]:[&>.shape_.ring]:stroke-focus has-[input:focus-visible]:[&>.shape_.ring]:stroke-3"; export declare const out = "flex-none min-w-[2.5em] text-right tabular-nums"; export declare const range = "automata-range appearance-none [background:none] h-[44px] flex-[1_1_100%] m-0 min-w-0 cursor-pointer focus-visible:outline-none"; export declare const credit = "flex flex-col items-center justify-center gap-0.5 min-h-[2.8em] font-semibold"; export declare const role = "text-[0.8em] font-normal text-muted"; export declare const back = "self-center min-h-[44px] px-12 py-0 font-semibold text-muted focus-visible:outline-3 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:rounded-[8px]"; export declare const splash = "absolute inset-0 flex flex-col items-center justify-center gap-10 text-center p-15 cursor-pointer bg-page text-words pointer-events-auto focus-visible:outline-3 focus-visible:outline-focus focus-visible:-outline-offset-8"; export declare const logo = "flex flex-col items-center gap-4"; export declare const name = "font-title text-[2.4em] font-extrabold leading-none tracking-[-0.02em]"; export declare const skip = "absolute inset-x-0 bottom-16 text-[0.9em] text-muted"; export declare const popups = "absolute z-4 left-1/2 bottom-[calc(0.7em+var(--safe-bottom,0px))] [transform:translateX(-50%)] flex flex-col gap-5 w-[min(100%_-_1.4em,26em)] pointer-events-none"; export declare const popupLabel = "flex-auto [&_.mark]:inline! [&_.mark]:font-bold [&_.mark_svg]:inline-block [&_.mark_svg]:align-[-0.14em] [&_.mark_svg]:mr-[0.25em]"; export declare const popup = "relative isolate flex items-center gap-6 py-5.5 pr-5 pl-10 short-box:py-3 text-words font-semibold pointer-events-auto [&>.shape_.body]:fill-page [&>.shape_.body]:stroke-words [&>.shape_.body]:[stroke-width:var(--outline)] [&>.shape]:[filter:drop-shadow(0_0.4em_1em_rgba(0,0,0,0.35))]"; export declare const close = "flex-none size-[44px] text-[1.4em] leading-none text-inherit"; export declare const loading = "absolute inset-0 z-5 flex items-center justify-center bg-black text-white [font:600_calc(17px*var(--ts,1))/1.4_var(--automata-letters,Noto_Sans),system-ui,sans-serif]"; export declare const loadingBox = "w-[min(100%_-_3em,20em)] text-center"; export declare const loadingWords = "mt-0 mx-0 mb-6"; export declare const bar = "h-[0.75em] rounded-full bg-[color-mix(in_srgb,currentColor_22%,transparent)] overflow-hidden"; export declare const filled = "h-full rounded-[inherit] bg-current"; export declare const insetFocus = "focus-visible:outline-3 focus-visible:outline-focus focus-visible:-outline-offset-3"; export {};
```

### `edgePoint2D`

```typescript
export declare function edgePoint2D(box: { left: number; top: number; width: number; height: number; }, from: Vector2D, to: Vector2D & { visible?: boolean; }): { x: number; y: number; visible?: boolean; angle: number; inside: boolean; };
```

### `faceOf`

```typescript
export declare function faceOf(row: ControlRow | undefined, pad: boolean): Face;
```

### `getHost`

```typescript
getHost: () => Host
```

### `noticeRoom`

```typescript
export declare function noticeRoom(stage: Box, controls: Box[], player: Box | undefined, size: Size, compact?: boolean, laneOnly?: boolean, preferTop?: boolean): { x: number; y: number; } | undefined;
```

### `sidesFrom2D`

```typescript
export declare function sidesFrom2D(from2D?: Vector2D): { left: number; right: number; top: number; bottom: number; };
```

## `@automataframework/shell/kinds`

### `shellKinds`

```typescript
shellKinds: Record<string, ContentKind | z.ZodType<unknown, unknown, z.core.$ZodTypeInternals<unknown, unknown>>>
```

### `shellKindsWith`

```typescript
export declare function shellKindsWith(extensions: readonly Extension[]): Record<string, z.ZodType | ContentKind>;
```

## `@automataframework/shell/live`

### `previewRoom`

```typescript
export declare function previewRoom<GameState = object>({ players, delayTicks, lossShare, seed, game, }: Options<GameState>): Promise<{ clients: readonly [{ make(): void; join(code: string): void; retry(): void; ok(): void; readonly code: string; ready: () => void | undefined; leave: () => void; step: (read: (place: number) => PlayerInput, menuOpen?: boolean) => void; reconcile: () => void | undefined; readonly lobby: { type: "room"; code: string; place: number; token: string; places: { place: number; ready: boolean; connected: boolean; }[]; count: number; most: number; least: number; ready: boolean; waiting: boolean; } | undefined; readonly dialog: ("onlineCannotKeep" | "onlineCouldNotReturn" | "onlineNoRoom" | "onlineRoomFull" | "onlineRoomPlaying" | "onlineTooFew" | "onlineTooManyTries" | "onlineWrongVersion" | ("onlineNoServer" | "onlineWaking")) | undefined; readonly status: ("onlineSplit" | "onlineWaitingFor" | "onlineYouLostLine") | undefined; readonly splitTick: number | undefined; readonly waitingFor: number | undefined; readonly state: import("@automataframework/core").State<GameState> | undefined; readonly confirmed: number | undefined; readonly rollbacks: number | undefined; readonly stepMs: number; play: () => (import("@automataframework/core").Play & { whole: boolean; }) | undefined; }, { make(): void; join(code: string): void; retry(): void; ok(): void; readonly code: string; ready: () => void | undefined; leave: () => void; step: (read: (place: number) => PlayerInput, menuOpen?: boolean) => void; reconcile: () => void | undefined; readonly lobby: { type: "room"; code: string; place: number; token: string; places: { place: number; ready: boolean; connected: boolean; }[]; count: number; most: number; least: number; ready: boolean; waiting: boolean; } | undefined; readonly dialog: ("onlineCannotKeep" | "onlineCouldNotReturn" | "onlineNoRoom" | "onlineRoomFull" | "onlineRoomPlaying" | "onlineTooFew" | "onlineTooManyTries" | "onlineWrongVersion" | ("onlineNoServer" | "onlineWaking")) | undefined; readonly status: ("onlineSplit" | "onlineWaitingFor" | "onlineYouLostLine") | undefined; readonly splitTick: number | undefined; readonly waitingFor: number | undefined; readonly state: import("@automataframework/core").State<GameState> | undefined; readonly confirmed: number | undefined; readonly rollbacks: number | undefined; readonly stepMs: number; play: () => (import("@automataframework/core").Play & { whole: boolean; }) | undefined; }]; close: () => void; [Symbol.dispose]: () => void; readonly dropped: number; step(inputs?: Inputs): void; flush(): void; }>;
```

### `startLive`

```typescript
export declare function startLive(hot: { on(event: string, listener: (change: Change) => void): void; }): void;
```

## `@automataframework/shell/fonts/*`

Exports `./fonts/*`.

## `@automataframework/shell/messages/*`

Exports `./messages/*`.

## `@automataframework/shell/package.json`

Exports `./package.json`.
