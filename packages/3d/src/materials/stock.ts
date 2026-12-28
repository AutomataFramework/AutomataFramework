export const wearLevels = { pristine: 0, weathered: 1, worn: 2 } as const
/** Stable vertex identifiers for stock surfaces. */
export const surfaceMaterials = {
  brick: 0,
  plaster: 1,
  cobble: 2,
  wood: 3,
  iron: 4,
  brass: 5,
  glass: 6,
  slate: 7,
  stone: 8,
  glow: 9,
  concrete: 10,
  asphalt: 11,
  stucco: 12,
  tile: 13,
  steel: 14,
  shutter: 15,
  canvas: 16,
  fabric: 17,
  chrome: 18,
  copper: 19,
  rubber: 20,
  enamel: 21,
} as const

/**
 * Returns the stock vertex identifier and wear level.
 * @param name - Material name.
 * @param condition - Wear state to apply.
 */
export function surfaceMaterial(name?: string, condition: keyof typeof wearLevels = 'weathered') {
  const key = name && Object.hasOwn(surfaceMaterials, name) ? (name as keyof typeof surfaceMaterials) : 'stone'
  return { id: surfaceMaterials[key], wear: wearLevels[condition] }
}
