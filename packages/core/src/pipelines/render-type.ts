import type { RenderTypes } from './shader.ts'
/** Looks up a registered rendering type by key. */
export type RenderType<Key extends string> = Key extends keyof RenderTypes ? RenderTypes[Key] : object
