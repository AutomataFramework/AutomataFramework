import type { Shape } from '../renderer/renderer.ts'

// The shapes every game can draw, made once: a box one unit each way, a flat square, and a capsule for the player.

function build(corners: { at: number[]; normal: number[] }[], triangles: number[]): Shape {
  return {
    positions: new Float32Array(corners.flatMap((c) => c.at)),
    normals: new Float32Array(corners.flatMap((c) => c.normal)),
    colors: new Float32Array(corners.flatMap(() => [1, 1, 1])),
    indices: new Uint32Array(triangles),
  }
}

/** A box from -0.5 to 0.5 each way, its faces lit apart. */
export const box: Shape = (() => {
  const corners: { at: number[]; normal: number[] }[] = []
  const triangles: number[] = []
  const faces: [number[], number[], number[]][] = [
    [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    [
      [-1, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 0],
    ],
    [
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ],
    [
      [0, 0, 1],
      [1, 0, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, -1],
      [0, 1, 0],
      [1, 0, 0],
    ],
  ]
  for (const [normal, u, v] of faces) {
    const first = corners.length
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      corners.push({ at: normal.map((n, i) => n * 0.5 + (u[i] ?? 0) * a * 0.5 + (v[i] ?? 0) * b * 0.5), normal })
    triangles.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  return build(corners, triangles)
})()

/** A flat square from -0.5 to 0.5 on x and z, facing up. */
export const plane: Shape = build(
  [
    [-0.5, 0, -0.5],
    [0.5, 0, -0.5],
    [0.5, 0, 0.5],
    [-0.5, 0, 0.5],
  ].map((at) => ({ at, normal: [0, 1, 0] })),
  [0, 2, 1, 0, 3, 2],
)

/** A capsule standing on the ground: 1 high and 1 across, its feet at 0, its round ends a quarter of its height. */
export const capsule: Shape = (() => {
  const around = 16
  const rings: [number, number][] = []
  for (let i = 0; i <= 4; i += 1)
    rings.push([0.75 + 0.25 * Math.sin((i / 4) * (Math.PI / 2)), Math.cos((i / 4) * (Math.PI / 2))])
  for (let i = 4; i >= 0; i -= 1)
    rings.unshift([0.25 - 0.25 * Math.sin((i / 4) * (Math.PI / 2)), Math.cos((i / 4) * (Math.PI / 2))])
  const corners: { at: number[]; normal: number[] }[] = []
  for (const [y, r] of rings)
    for (let j = 0; j < around; j += 1) {
      const a = (j / around) * Math.PI * 2
      const ny = y > 0.75 ? (y - 0.75) * 4 : y < 0.25 ? (y - 0.25) * 4 : 0
      corners.push({
        at: [Math.cos(a) * r * 0.5, y, Math.sin(a) * r * 0.5],
        normal: [Math.cos(a) * r, ny, Math.sin(a) * r],
      })
    }
  const triangles: number[] = []
  for (let i = 0; i + 1 < rings.length; i += 1)
    for (let j = 0; j < around; j += 1) {
      const [a, b] = [i * around + j, i * around + ((j + 1) % around)]
      triangles.push(a, a + around, b, b, a + around, b + around)
    }
  return build(corners, triangles)
})()
