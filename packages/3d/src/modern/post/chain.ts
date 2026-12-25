export function bloomSizes3D(width: number, height: number, levels: number) {
  return Array.from(
    { length: levels },
    (_, index) => [Math.max(1, width >> (index + 1)), Math.max(1, height >> (index + 1))] as const,
  )
}
export const bloomLimit3D = 1.6
