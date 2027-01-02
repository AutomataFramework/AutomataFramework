import type { Batch } from '@automataframework/3d'
import { batchFloats } from '../../3d/src/shaders/shared/layout.ts'
import { place3D } from '../../3d/src/surfaces/surfaces.ts'

function direction(latitude: number, longitude: number) {
  return [
    Math.cos(latitude) * Math.cos(longitude),
    Math.sin(latitude),
    Math.cos(latitude) * Math.sin(longitude),
  ] as const
}

function sculpture() {
  const vertices: number[] = []
  const sides = 32
  function vertex(row: number, column: number) {
    const normal = direction((row / 16 - 0.5) * Math.PI, (column * 2 * Math.PI) / sides)
    vertices.push(...normal.map((value) => value * 0.76), ...normal, 0, 0, 0.87, 0.87, 0.87)
  }
  for (let row = 0; row < 16; row++)
    for (let column = 0; column < sides; column++) {
      vertex(row, column)
      vertex(row + 1, column)
      vertex(row + 1, column + 1)
      vertex(row, column)
      vertex(row + 1, column + 1)
      vertex(row, column + 1)
    }
  return vertices
}

function robot() {
  const vertices: number[] = []
  const porcelain = [0.87, 0.87, 0.87],
    rubber = [0.032, 0.045, 0.061],
    copper = [0.84, 0.39, 0.09]
  function shell(x: number, y: number, z: number, width: number, height: number, depth: number, colour = porcelain) {
    const rows = Math.ceil((Math.PI * Math.max(width, height, depth)) / 0.028)
    for (let row = 0; row <= rows; row++) {
      const latitude = (row / rows - 0.5) * Math.PI
      const count = Math.max(1, Math.ceil(2 * rows * Math.cos(latitude)))
      for (let column = 0; column < count; column++) {
        const longitude = (column * 2 * Math.PI) / count
        const [a, b, c] = direction(latitude, longitude)
        const length = Math.hypot(a / width, b / height, c / depth)
        const nx = a / width / length,
          ny = b / height / length,
          nz = c / depth / length
        const tangent = Math.atan2(nz, nx)
        const radius = 0.022
        vertices.push(
          x + a * width,
          y + b * height,
          z + c * depth,
          nx * 0.004,
          ny * 0.004,
          nz * 0.004,
          -Math.sin(tangent) * radius,
          0,
          Math.cos(tangent) * radius,
          ny * Math.cos(tangent) * radius,
          -Math.hypot(nx, nz) * radius,
          ny * Math.sin(tangent) * radius,
          ...colour,
          1,
        )
      }
    }
  }
  shell(0, 0.85, 0, 0.41, 0.48, 0.31)
  shell(0, 1.33, 0, 0.17, 0.18, 0.17, rubber)
  shell(0, 1.65, 0, 0.56, 0.42, 0.42)
  shell(0, 1.65, 0.27, 0.47, 0.285, 0.18, rubber)
  shell(0, 2.09, 0, 0.035, 0.15, 0.035, rubber)
  shell(0, 2.24, 0, 0.09, 0.09, 0.09, copper)
  shell(0, 0.91, 0.29, 0.12, 0.12, 0.04, copper)
  for (const side of [-1, 1]) {
    shell(side * 0.19, 1.68, 0.435, 0.055, 0.105, 0.028, porcelain)
    shell(side * 0.54, 1.63, 0, 0.09, 0.17, 0.15, copper)
    shell(side * 0.2, 0.34, 0, 0.135, 0.24, 0.14, rubber)
    shell(side * 0.22, 0.14, 0.05, 0.2, 0.145, 0.25)
    shell(side * 0.44, 1.04, 0, 0.135, 0.15, 0.16, rubber)
    shell(side * 0.53, 0.8, 0, 0.13, 0.25, 0.15)
    shell(side * 0.54, 0.55, 0, 0.12, 0.13, 0.13, rubber)
  }
  return vertices
}

export function subjects(matrix: Float32Array<ArrayBuffer>) {
  function draw(pass: 'mesh' | 'splat', vertices: number[], x: number, y: number, owner: number) {
    const batch: Batch = {
      geometry: { program: { pass }, vertices: Float32Array.from(vertices) },
      uniforms: new Float32Array(batchFloats),
    }
    place3D(
      batch,
      { position3D: { x, y, z: 0.42 } },
      matrix,
      { ambient: 1, sunDirection3D: { x: 0, y: 1, z: 0 } },
      owner,
    )
    return batch
  }
  return [draw('mesh', sculpture(), -1.48, 0.76, 81), draw('splat', robot(), 1.48, 0, 82)]
}
