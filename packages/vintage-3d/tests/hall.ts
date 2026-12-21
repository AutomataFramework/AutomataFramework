import type { BuiltMesh3D } from '@automataframework/3d'

// A shopfront on the south side of the compiled courtyard.
export function shop3D(pane: boolean, gradient: boolean) {
  const meshes: BuiltMesh3D[] = []
  function panel(
    material: string,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    owner = 200 + meshes.length,
  ) {
    const corners = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ] as const
    meshes.push({
      owner,
      material,
      condition: 'weathered',
      positions: new Float32Array(corners.flatMap(([u, v]) => [x + u * width, y + v * height, z])),
      normals: new Float32Array(corners.flatMap(() => [0, 0, 1])),
      tangents: new Float32Array(corners.flatMap(() => [1, 0, 0])),
      uv: new Float32Array(corners.flatMap(([u, v]) => [u * width, v * height])),
      sky: new Uint8Array(6).fill(175),
      bentNormals: new Int8Array(corners.flatMap(() => [0, 127])),
      lightmapUV: new Float32Array(12),
    })
  }
  panel('plaster', 2.5, 0.34, 0.015, 3, 2.8, 100)
  panel('stone', 0, 0, 0.04, 8, 0.36)
  panel('slate', 0, 0.33, 0.065, 8, 0.09)
  panel('wood', 2.42, 0, 0.08, 0.13, 3)
  panel('wood', 5.45, 0, 0.08, 0.13, 3)
  panel('wood', 2.42, 2.06, 0.085, 3.16, 0.16)
  for (const x of [1.58, 5.76]) {
    panel('wood', x - 0.09, 0.55, 0.07, 0.84, 1.55)
    panel('glow', x, 0.64, 0.08, 0.66, 1.37, 105)
    // Overlap the rebate so the inset light cannot peek around the glass at an angle.
    panel('glass', x - 0.01, 0.63, 0.09, 0.68, 1.39)
    for (const offset of [0.2, 0.43]) panel('iron', x + offset, 0.64, 0.12, 0.036, 1.37)
    for (const offset of [0.4, 0.96]) panel('iron', x, 0.64 + offset, 0.13, 0.66, 0.04)
    panel('stone', x - 0.15, 0.5, 0.15, 0.96, 0.12)
  }
  panel('wood', 3.46, 0, 0.06, 1.08, 2.06)
  panel('iron', 3.54, 0, 0.08, 0.92, 1.98)
  panel('wood', 3.57, 0, 0.09, 0.86, 1.95)
  for (const y of [0.15, 0.9]) panel('iron', 3.65, y, 0.11, 0.7, 0.64)
  panel('brass', 4.23, 0.77, 0.13, 0.075, 0.075)
  panel('iron', 3.82, 1.63, 0.14, 0.36, 0.48)
  panel('glow', 3.87, 1.68, 0.15, 0.26, 0.34, 106)
  panel('brass', 3.79, 2.02, 0.17, 0.42, 0.05)
  if (pane) panel('glass', 1, 0, 1.6, 6, 2.2)
  if (gradient) panel('print', 3.5, 0.86, 2.65, 1, 0.3, 107)
  return meshes
}

export function slab3D(
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  material: string,
  owner: number,
): BuiltMesh3D {
  const positions: number[] = [],
    normals: number[] = [],
    uv: number[] = []
  function face(axis: number, sign: number) {
    const across = (axis + 1) % 3,
      down = (axis + 2) % 3
    const size = [width, height, depth]
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      const corner = [x, y, z]
      corner[axis] = corner[axis]! + (sign > 0 ? size[axis]! : 0)
      corner[across] = corner[across]! + u * size[across]!
      corner[down] = corner[down]! + v * size[down]!
      positions.push(...corner)
      normals.push(...size.map((_, i) => (i === axis ? sign : 0)))
      uv.push(u * size[across]!, v * size[down]!)
    }
  }
  for (const axis of [0, 1, 2]) for (const sign of [-1, 1]) face(axis, sign)
  return {
    owner,
    material,
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uv: new Float32Array(uv),
    sky: new Uint8Array(36).fill(255),
    bentNormals: new Int8Array(72).map((_, i) => (i % 2 ? 127 : 0)),
    tangents: new Float32Array(108),
    lightmapUV: new Float32Array(72),
  }
}
