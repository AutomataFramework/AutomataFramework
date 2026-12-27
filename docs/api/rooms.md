# rooms

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/rooms`

### `startRoomServer`

```typescript
export declare function startRoomServer({ port, now, delayMs, host }: Options): Promise<{ port: number; close(): Promise<void>; }>;
```

## `@automataframework/rooms/sync`

### `AuthoritativeLog`

```typescript
export type AuthoritativeLog = Pick<SyncPort, 'submit' | 'history' | 'reconcile'> & { open(since?: number): SyncSnapshot; };
```

### `BlobStore`

```typescript
export type BlobStore = { has(hash: Sha256): Promise<boolean>; read(hash: Sha256): Promise<Uint8Array | undefined>; write(hash: Sha256, bytes: Uint8Array): Promise<void>; };
```

### `LiveLog`

```typescript
export type LiveLog = AuthoritativeLog & { subscribe(listener: (entry: Committed) => void): () => void; resume(transaction: Transaction): Promise<SubmitResult>; };
```

### `LogRows`

```typescript
export type LogRows = { head(): number; committed(id: string): number | undefined; append(entry: Committed): void; entries(from: number, to: number): readonly Committed[]; file(path: string): Json | undefined; files(): Iterable<readonly [string, Json]>; writeFile(path: string, value: Json | undefined): void; };
```

### `LogStorage`

```typescript
export type LogStorage = { transaction<Result>(run: (rows: LogRows) => Result): Result; };
```

### `authoritativeLog`

```typescript
export declare function authoritativeLog(storage: LogStorage, blobs: BlobStore, kinds: ProjectKinds, now?: () => string): LiveLog;
```

### `durableLogStorage`

```typescript
export declare function durableLogStorage(storage: DurableStorage): LogStorage & { compact(): void; };
```

### `memoryBlobStore`

```typescript
export declare function memoryBlobStore(): BlobStore;
```

### `memoryLogStorage`

```typescript
export declare function memoryLogStorage(): LogStorage & { compact(): void; };
```

### `r2BlobStore`

```typescript
export declare function r2BlobStore(bucket: Bucket): BlobStore;
```

### `syncClients`

```typescript
export declare function syncClients(log: LiveLog, blobs: BlobStore): (identity: { id: string; name: string; }) => Client;
```

## `@automataframework/rooms/protocol`

### `ClientMessage`

```typescript
export type ClientMessage = z.infer<typeof clientMessage>;
```

### `PlayerInput`

```typescript
export type PlayerInput = z.infer<typeof playerInput>;
```

### `Relay`

```typescript
export type Relay = z.infer<typeof relay>;
```

### `RoomListener`

```typescript
export type RoomListener = { receive(message: ServerMessage): void; closed(): void; };
```

### `RoomPort`

```typescript
export type RoomPort = { send(message: ClientMessage): void; close(): void; };
```

### `ServerMessage`

```typescript
export type ServerMessage = z.infer<typeof serverMessage>;
```

### `alphabet`

```typescript
alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
```

### `clientMessage`

```typescript
clientMessage: z.ZodDiscriminatedUnion<[z.ZodObject<{ type: z.ZodLiteral<"make">; protocol: z.ZodExactOptional<z.ZodInt>; least: z.ZodInt; most: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"join">; protocol: z.ZodExactOptional<z.ZodInt>; code: z.ZodString; token: z.ZodExactOptional<z.ZodString>; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"ready">; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"inputs">; from: z.ZodInt; list: z.ZodArray<z.ZodObject<{ turned: z.ZodExactOptional<z.ZodLiteral<true>>; commands: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>>>; down: z.ZodArray<z.ZodString>; sticks: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; early: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodInt>>; }, z.core.$strict>>; at: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"hold">; tick: z.ZodInt; reason: z.ZodLiteral<"load">; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"ready-at-tick">; tick: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"hash">; tick: z.ZodInt; hash: z.ZodString; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"memento">; memento: z.ZodObject<{ tick: z.ZodInt; state: z.ZodObject<{ tick: z.ZodInt; }, z.core.$loose>; now: z.ZodArray<z.ZodObject<{ turned: z.ZodExactOptional<z.ZodLiteral<true>>; commands: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>>>; down: z.ZodArray<z.ZodString>; sticks: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; early: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodInt>>; away: z.ZodExactOptional<z.ZodLiteral<true>>; }, z.core.$strict>>; seen: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ turned: z.ZodExactOptional<z.ZodLiteral<true>>; commands: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>>>; down: z.ZodArray<z.ZodString>; sticks: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; early: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodInt>>; away: z.ZodExactOptional<z.ZodLiteral<true>>; }, z.core.$strict>>>; masked: z.ZodExactOptional<z.ZodArray<z.ZodArray<z.ZodString>>>; frozenPresses: z.ZodArray<z.ZodArray<z.ZodString>>; frozenCommands: z.ZodArray<z.ZodObject<{ player: z.ZodInt; command: z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>; }, z.core.$strict>>; loaded: z.ZodExactOptional<z.ZodLiteral<true>>; presses: z.ZodArray<z.ZodRecord<z.ZodString, z.ZodObject<{ age: z.ZodInt; taken: z.ZodBoolean; }, z.core.$strict>>>; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"leave">; }, z.core.$strict>], "type">
```

### `limits`

```typescript
limits: { readonly places: 4; readonly connections: 64; readonly actions: 16; readonly ticks: 600; readonly bytes: number; readonly perSecond: 120; readonly overSeconds: 3; readonly wrongCodes: 5; readonly quietMs: 3000; readonly holdMs: 60000; readonly emptyMs: 600000; }
```

### `playerInput`

```typescript
playerInput: z.ZodObject<{ turned: z.ZodExactOptional<z.ZodLiteral<true>>; commands: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>>>; down: z.ZodArray<z.ZodString>; sticks: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; early: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodInt>>; away: z.ZodExactOptional<z.ZodLiteral<true>>; }, z.core.$strict>
```

### `serverMessage`

```typescript
serverMessage: z.ZodDiscriminatedUnion<[z.ZodObject<{ type: z.ZodLiteral<"refused">; why: z.ZodEnum<{ onlineCouldNotReturn: "onlineCouldNotReturn"; onlineNoRoom: "onlineNoRoom"; onlineRoomFull: "onlineRoomFull"; onlineRoomPlaying: "onlineRoomPlaying"; onlineTooManyTries: "onlineTooManyTries"; onlineWrongVersion: "onlineWrongVersion"; }>; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"room">; code: z.ZodString; place: z.ZodInt; token: z.ZodString; places: z.ZodArray<z.ZodObject<{ place: z.ZodInt; ready: z.ZodBoolean; connected: z.ZodBoolean; }, z.core.$strict>>; count: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"start">; seed: z.ZodInt; here: z.ZodArray<z.ZodInt>; most: z.ZodInt; }, z.core.$strict>, z.ZodDiscriminatedUnion<[z.ZodObject<{ type: z.ZodLiteral<"inputs">; from: z.ZodInt; list: z.ZodArray<z.ZodObject<{ turned: z.ZodExactOptional<z.ZodLiteral<true>>; commands: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>>>; down: z.ZodArray<z.ZodString>; sticks: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; early: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodInt>>; }, z.core.$strict>>; at: z.ZodInt; place: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"idle">; place: z.ZodInt; from: z.ZodInt; to: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"gone">; place: z.ZodInt; tick: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"back">; place: z.ZodInt; tick: z.ZodInt; }, z.core.$strict>], "type">, z.ZodObject<{ type: z.ZodLiteral<"hold">; tick: z.ZodInt; reason: z.ZodLiteral<"load">; place: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"resume">; tick: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"split">; tick: z.ZodInt; hashes: z.ZodExactOptional<z.ZodTuple<[z.ZodString, z.ZodString], null>>; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"capture">; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"resync">; memento: z.ZodObject<{ tick: z.ZodInt; state: z.ZodObject<{ tick: z.ZodInt; }, z.core.$loose>; now: z.ZodArray<z.ZodObject<{ turned: z.ZodExactOptional<z.ZodLiteral<true>>; commands: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>>>; down: z.ZodArray<z.ZodString>; sticks: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; early: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodInt>>; away: z.ZodExactOptional<z.ZodLiteral<true>>; }, z.core.$strict>>; seen: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ turned: z.ZodExactOptional<z.ZodLiteral<true>>; commands: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>>>; down: z.ZodArray<z.ZodString>; sticks: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; early: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodInt>>; away: z.ZodExactOptional<z.ZodLiteral<true>>; }, z.core.$strict>>>; masked: z.ZodExactOptional<z.ZodArray<z.ZodArray<z.ZodString>>>; frozenPresses: z.ZodArray<z.ZodArray<z.ZodString>>; frozenCommands: z.ZodArray<z.ZodObject<{ player: z.ZodInt; command: z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>; }, z.core.$strict>>; loaded: z.ZodExactOptional<z.ZodLiteral<true>>; presses: z.ZodArray<z.ZodRecord<z.ZodString, z.ZodObject<{ age: z.ZodInt; taken: z.ZodBoolean; }, z.core.$strict>>>; }, z.core.$strict>; inputs: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ type: z.ZodLiteral<"inputs">; from: z.ZodInt; list: z.ZodArray<z.ZodObject<{ turned: z.ZodExactOptional<z.ZodLiteral<true>>; commands: z.ZodExactOptional<z.ZodArray<z.ZodObject<{ name: z.ZodString; params: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>; }, z.core.$strict>>>; down: z.ZodArray<z.ZodString>; sticks: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>; early: z.ZodExactOptional<z.ZodRecord<z.ZodString, z.ZodInt>>; }, z.core.$strict>>; at: z.ZodInt; place: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"idle">; place: z.ZodInt; from: z.ZodInt; to: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"gone">; place: z.ZodInt; tick: z.ZodInt; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"back">; place: z.ZodInt; tick: z.ZodInt; }, z.core.$strict>], "type">>; }, z.core.$strict>, z.ZodObject<{ type: z.ZodLiteral<"ended">; why: z.ZodEnum<{ onlineCannotKeep: "onlineCannotKeep"; onlineTooFew: "onlineTooFew"; }>; }, z.core.$strict>], "type">
```

## `@automataframework/rooms/logic`

### `createRooms`

```typescript
export declare function createRooms(clock: Clock): { connect: (wire: Wire) => { receive: (raw: unknown) => void; disconnect: () => void; } | undefined; update: () => void; };
```

## `@automataframework/rooms/same-browser`

### `hostSameBrowser`

```typescript
export declare function hostSameBrowser(name?: string): () => void; export declare function hostSameBrowser(clock: Clock): Host;
```

### `sameBrowser`

```typescript
export declare function sameBrowser(listener: RoomListener, name?: string | Host): RoomPort;
```
