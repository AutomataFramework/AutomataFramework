export const wearLevels = { pristine: 0, weathered: 1, worn: 2 } as const
function finish(id: number, colour: number[], roughness: number, bump: number, glow = 0, transparent = false) {
  return { id, colour, roughness, bump, glow, transparent }
}
/** Maps vintage surface names to their finishes. */
export const surfaceMaterials = {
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
  concrete: finish(10, [0.61, 0.59, 0.55], 0.86, 0.32),
  asphalt: finish(11, [0.24, 0.25, 0.265], 0.92, 0.46),
  stucco: finish(12, [0.84, 0.79, 0.67], 0.94, 0.38),
  tile: finish(13, [0.69, 0.77, 0.76], 0.31, 0.12),
  steel: finish(14, [0.47, 0.51, 0.55], 0.32, 0.13),
  shutter: finish(15, [0.33, 0.37, 0.39], 0.54, 0.36),
  canvas: finish(16, [0.76, 0.69, 0.56], 0.87, 0.22),
  fabric: finish(17, [0.4, 0.46, 0.55], 0.95, 0.29),
  chrome: finish(18, [0.73, 0.76, 0.8], 0.08, 0.03),
  copper: finish(19, [0.77, 0.43, 0.26], 0.34, 0.15),
  rubber: finish(20, [0.14, 0.15, 0.16], 0.88, 0.17),
  enamel: finish(21, [0.76, 0.8, 0.81], 0.22, 0.06),
}

/**
 * Selects a surface finish for a vintage mesh.
 * @param name - Material name.
 * @param condition - Wear state to apply.
 */
export function surfaceMaterial(name?: string, condition: keyof typeof wearLevels = 'weathered') {
  const key = name && Object.hasOwn(surfaceMaterials, name) ? (name as keyof typeof surfaceMaterials) : 'stone'
  return { ...surfaceMaterials[key], wear: wearLevels[condition] }
}
