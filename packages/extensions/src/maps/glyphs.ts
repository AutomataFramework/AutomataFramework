import { z } from 'zod'

/** Built-in symbols that a map legend can name. */
export const glyphNames = [
  'pin',
  'door',
  'checkpoint',
  'sign',
  'shop',
  'quest',
  'person',
  'enemy',
  'item',
  'chest',
  'key',
  'stairs-up',
  'stairs-down',
  'save',
  'danger',
  'star',
  'home',
  'exit',
] as const
/** Validates a built-in map symbol. */
export const glyphName = z.enum(glyphNames)
/** A built-in map symbol. */
export type GlyphName = z.infer<typeof glyphName>
