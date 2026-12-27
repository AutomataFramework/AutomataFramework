import type { BuiltMesh } from './types.ts'

import { surfaceMaterials } from '../materials/stock.ts'
export { surfaceMaterials }
/**
 * Selects a surface finish for a vintage mesh.
 * @param name - Material name.
 * @param condition - Wear state to apply.
 */
export function surfaceMaterial(name?: string, condition: BuiltMesh['condition'] = 'weathered') {
  const key = name && Object.hasOwn(surfaceMaterials, name) ? (name as keyof typeof surfaceMaterials) : 'stone'
  return { ...surfaceMaterials[key], wear: { pristine: 0, weathered: 1, worn: 2 }[condition] }
}
