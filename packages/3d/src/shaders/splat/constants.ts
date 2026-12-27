/** Depth radius in standard deviations. */
export const splatExtent = 1.18
export const splatNearCull = 0.12
export const splatClamp = 1
export const splatFootprintCap = 0.45
export const splatFootprintFloor = 0.75
export const splatReach = splatClamp + splatFootprintCap
export const splatSolidOpacity = 0.9
export const splatPixel = (size: number) => (2 * splatFootprintFloor) / size
