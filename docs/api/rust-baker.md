# rust-baker

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/rust-baker`

### `RustBakerOptions`

```typescript
export type RustBakerOptions = { binary?: string; threads?: number; bounces?: number; albedoBounce?: boolean; };
```

### `createRustBaker`

```typescript
export declare function createRustBaker(options?: RustBakerOptions): LightBaker;
```

### `resolveRustBakerBinary`

```typescript
export declare function resolveRustBakerBinary(binary?: string): string;
```

### `rustBaker`

```typescript
rustBaker: LightBaker
```
