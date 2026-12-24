import type { BuiltMesh3D } from './types.ts'

import { surfaceMaterials3D } from '../materials/stock.ts'
export { surfaceMaterials3D }
export function surfaceMaterial3D(name?: string, condition: BuiltMesh3D['condition'] = 'weathered') {
  const key = name && Object.hasOwn(surfaceMaterials3D, name) ? (name as keyof typeof surfaceMaterials3D) : 'stone'
  return { ...surfaceMaterials3D[key], wear: { pristine: 0, weathered: 1, worn: 2 }[condition] }
}
