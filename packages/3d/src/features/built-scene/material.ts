import type { BuiltMesh3D } from './types.ts'

function finish(id: number, colour: number[], roughness: number, bump: number, glow = 0, transparent = false) {
  return { id, colour, roughness, bump, glow, transparent }
}
export const surfaceMaterials3D = {
  brick: finish(0, [0.65, 0.335, 0.225], 0.89, 0.42),
  plaster: finish(1, [0.84, 0.76, 0.62], 0.91, 0.12),
  cobble: finish(2, [0.45, 0.46, 0.465], 0.76, 0.58),
  wood: finish(3, [0.44, 0.26, 0.145], 0.72, 0.25),
  iron: finish(4, [0.245, 0.24, 0.225], 0.39, 0.21),
  brass: finish(5, [0.85, 0.61, 0.285], 0.25, 0.12),
  glass: finish(6, [0.4, 0.48, 0.51], 0.1, 0.02, 0, true),
  slate: finish(7, [0.31, 0.325, 0.345], 0.62, 0.28),
  stone: finish(8, [0.63, 0.6, 0.535], 0.85, 0.36),
  glow: finish(9, [1, 0.635, 0.2], 0.4, 0, 1.22),
}
export function surfaceMaterial3D(name?: string, condition: BuiltMesh3D['condition'] = 'weathered') {
  const key = name && Object.hasOwn(surfaceMaterials3D, name) ? (name as keyof typeof surfaceMaterials3D) : 'stone'
  return { ...surfaceMaterials3D[key], wear: { pristine: 0, weathered: 1, worn: 2 }[condition] }
}
