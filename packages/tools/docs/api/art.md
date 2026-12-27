# art

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/art`

### `Brief`

```typescript
export type Brief = { name: string; prompt: string; seed?: number; folder?: string; maxColours?: number; palette?: string | readonly string[]; cell?: number; };
```

### `LedgerLine`

```typescript
export type LedgerLine = { at: string; model: string; name: string; cost: number; kept: boolean; };
```

### `MODELS`

```typescript
MODELS: { readonly sprite: { readonly id: 'blackforestlabs/flux-3/klein/text-to-image'; readonly cost: 0.008; }; readonly reimagine: { readonly id: 'blackforestlabs/flux-3/klein/edit-image'; readonly cost: 0.008; }; }
```

### `MONTH_CAP`

```typescript
MONTH_CAP = 50
```

### `Picture`

```typescript
export type Picture = { readonly width: number; readonly height: number; readonly rgba: Uint8Array; };
```

### `Sidecar`

```typescript
export type Sidecar = Partial<PixelArtMark> & { prompt: string; model: string; seed: number; madeAt: string; steps: string[]; cost: number; };
```

### `UNFAKE`

```typescript
UNFAKE: { repo: string; commit: string; }
```

### `clean`

```typescript
export declare function clean(png: Uint8Array, request?: PixelArtRequest): Promise<Cleaned>;
```

### `decodePng`

```typescript
export declare function decodePng(bytes: Uint8Array): Picture;
```

### `encodePng`

```typescript
export declare function encodePng(width: number, height: number, rgba: Uint8Array): Uint8Array;
```

### `glbPictures`

```typescript
export declare function glbPictures(bytes: Uint8Array): { model: Model; images: { index: number; name: string | undefined; mimeType: string; nearest: boolean; bytes: Uint8Array<ArrayBufferLike>; }[]; joints: Set<string>; replace: (pictures: ReadonlyMap<number, Uint8Array>) => Uint8Array<ArrayBufferLike>; };
```

### `loadPalette`

```typescript
export declare function loadPalette(input: string | readonly string[] | { readonly colours: readonly string[]; }, directory?: string): readonly string[];
```

### `makeArt`

```typescript
export declare function makeArt(briefPath: string, deps: Deps): Promise<string>;
```

### `monthSpend`

```typescript
export declare function monthSpend(lines: LedgerLine[], now: Date): number;
```

### `preparePixelPng`

```typescript
export declare function preparePixelPng(bytes: Uint8Array, settings: PixelArtRequest): Promise<Uint8Array<ArrayBufferLike>>;
```

### `readPalette`

```typescript
export declare function readPalette(input: unknown): readonly string[];
```

### `resurrect64`

```typescript
resurrect64: readonly string[]
```

### `reviewArt`

```typescript
export declare function reviewArt(picturePath: string, deps: Deps, prompt?: string): Promise<string>;
```

### `sidecarProblems`

```typescript
export declare function sidecarProblems(value: unknown): string[];
```

### `toPalette`

```typescript
export declare function toPalette(picture: Picture, palette: readonly string[]): Picture;
```

## `@automataframework/art/pixels`

### `Picture`

```typescript
export type Picture = { readonly width: number; readonly height: number; readonly rgba: Uint8Array; };
```

### `PixelArtMark`

```typescript
export type PixelArtMark = PixelArtRequest & { readonly cell: number; };
```

### `PixelArtProblem`

```typescript
export type PixelArtProblem = { readonly rule: 'colours' | 'palette' | 'alpha' | 'cell'; readonly message: string; readonly fix: string; };
```

### `PixelArtReport`

```typescript
export type PixelArtReport = { readonly cell: { readonly width: number; readonly height: number; }; readonly width: number; readonly height: number; readonly uniqueColours: number; readonly palette: readonly string[]; readonly partlyClearPixels: number; };
```

### `PixelArtRequest`

```typescript
export type PixelArtRequest = { readonly maxColours: number; readonly palette?: readonly string[]; readonly cell?: number; };
```

### `checkPixelArt`

```typescript
export declare function checkPixelArt(picture: Picture, request: PixelArtRequest): readonly PixelArtProblem[];
```

### `cleanPixelArt`

```typescript
export declare function cleanPixelArt(picture: Picture, request: PixelArtRequest): Promise<{ readonly picture: Picture; readonly report: PixelArtReport; }>;
```

### `glbPictures`

```typescript
export declare function glbPictures(bytes: Uint8Array): { model: Model; images: { index: number; name: string | undefined; mimeType: string; nearest: boolean; bytes: Uint8Array<ArrayBufferLike>; }[]; joints: Set<string>; replace: (pictures: ReadonlyMap<number, Uint8Array>) => Uint8Array<ArrayBufferLike>; };
```

### `resurrect64`

```typescript
resurrect64: readonly string[]
```
