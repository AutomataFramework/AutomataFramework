# cloth

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/cloth`

### `cloth`

```typescript
export declare function cloth(options?: { wind?: (tick: number) => number; now?: () => number; }): Module & { reset(): void; };
```

### `clothCollider`

```typescript
clothCollider: import("@automataframework/core").TraitDefinition<() => ClothCollider>
```

### `default`

```typescript
_default: Module & { reset(): void; }
```
