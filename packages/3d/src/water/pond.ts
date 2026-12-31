/** Defines a water surface and its bounds. */
export type Water = {
  bounds: [number, number, number, number]
  height: number
  flow?: [number, number]
  depth?: number
}
export function pond3D(water: Water) {
  const [left, near, right, far] = water.bounds
  const grid = 48
  const vertices = new Float32Array(grid * grid * 6 * 17)
  let offset = 0
  for (let y = 0; y < grid; y++)
    for (let x = 0; x < grid; x++) {
      for (const corner of [0, 1, 2, 2, 1, 3]) {
        const u = (x + (corner & 1)) / grid,
          v = (y + (corner >> 1)) / grid
        vertices.set(
          [left + (right - left) * u, water.height, near + (far - near) * v, 0, 1, 0, 1, 0, 0, u, v, 0, 0, 1, 0, 0, 0],
          offset,
        )
        offset += 17
      }
    }
  return vertices
}
