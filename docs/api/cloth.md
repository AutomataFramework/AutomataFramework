# cloth

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/cloth`

### `ClothSheet`

```typescript
export type ClothSheet = { panel: string; columns: number; rows: number; stiffness: number; damping: number; wind: number; pinned: 'top' | 'bottom' | 'left' | 'right'; };
```

### `cloth`

```typescript
export declare function cloth(options?: { wind?: (tick: number) => number | Vector3D; now?: () => number; }): Module & { reset(): void; };
```

### `clothCollider`

```typescript
clothCollider: import("@automataframework/core").TraitDefinition<() => ClothCollider>
```

### `clothSheet`

```typescript
clothSheet: import("@automataframework/core").TraitDefinition<() => ClothSheet>
```

### `default`

```typescript
_default: Module & { reset(): void; }
```
