import type { Extension } from '../kinds/extensions.ts'
import { z } from 'zod'
import { distance } from '../kinds/close-names.ts'

/**
 * Indexes action schemas and names for lookup and suggestions.
 * @param extensions - Extensions contributing actions.
 */
export function actionCatalog(extensions: readonly Extension[]): {
  shapes: Readonly<Record<string, z.ZodType>>
  prefixes: readonly string[]
  nearest(name: string): string | undefined
} {
  const shapes = Object.fromEntries(extensions.flatMap((one) => Object.entries(one.actions ?? {})))
  const prefixes = extensions.flatMap((one) => one.prefixes ?? [])
  return { shapes, prefixes, nearest: (name: string) => nearest(name, prefixes, shapes) }
}

function nearest(name: string, prefixes: readonly string[], shapes: object): string | undefined {
  const prefix = prefixes.find((part) => name.startsWith(part))
  if (!prefix) return undefined
  return Object.keys(shapes)
    .filter((action) => action.startsWith(prefix))
    .toSorted((one, two) => distance(name, one) - distance(name, two))[0]
}
