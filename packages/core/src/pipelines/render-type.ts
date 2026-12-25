import type { RenderTypes } from './shader.ts'
export type RenderType<Key extends string> = Key extends keyof RenderTypes ? RenderTypes[Key] : object
