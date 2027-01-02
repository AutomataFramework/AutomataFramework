// A moving mesh in the Modern look only has plain, dull light. Polished metal and mirrors are worked out here instead:
// each corner of the mesh looks along its reflection into a simple picture of the room it stands in.
import { type Vector3D, normalize3D } from '@automataframework/core'
import type { Matrix4 } from '@automataframework/3d/scene'
import { roomAt } from '../rules/floor.ts'

export type Shade = readonly [number, number, number]
export type Polish = { tint: Shade; blur: number }

export const brass: Polish = { tint: [1, 0.66, 0.27], blur: 0.3 }
export const bronze: Polish = { tint: [0.62, 0.38, 0.19], blur: 0.55 }
export const iron: Polish = { tint: [0.2, 0.2, 0.22], blur: 0.6 }
export const glass: Polish = { tint: [0.93, 0.96, 1], blur: 0.14 }
export const crystal: Polish = { tint: [0.85, 0.95, 1], blur: 0 }

const mix = (one: number, two: number, share: number) => one + (two - one) * share
const step = (from: number, to: number, value: number) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return share * share * (3 - 2 * share)
}
const sun = normalize3D({ x: -0.65, y: 1, z: -0.25 })

type Sky = {
  floor: Shade
  low: Shade
  high: Shade
  top: Shade
  lamps: readonly { way: Vector3D; wide: number; light: Shade }[]
}
const skies: Record<'hall' | 'court' | 'dome', Sky> = {
  hall: {
    floor: [0.1, 0.075, 0.05],
    low: [0.42, 0.33, 0.22],
    high: [0.6, 0.48, 0.33],
    top: [0.14, 0.1, 0.07],
    lamps: [
      {
        way: normalize3D({ x: -1, y: 0.42, z: -0.35 }),
        wide: 0.95,
        light: [2.2, 2, 1.7],
      },
      {
        way: normalize3D({ x: -1, y: 0.42, z: 0.5 }),
        wide: 0.95,
        light: [2.2, 2, 1.7],
      },
      {
        way: normalize3D({ x: 1, y: 0.05, z: 0.1 }),
        wide: 0.97,
        light: [1.1, 0.8, 0.4],
      },
    ],
  },
  court: {
    floor: [0.2, 0.16, 0.11],
    low: [0.3, 0.27, 0.2],
    high: [0.5, 0.45, 0.36],
    top: [0.62, 0.8, 1.05],
    lamps: [{ way: sun, wide: 0.96, light: [3, 2.7, 2.2] }],
  },
  dome: {
    floor: [0.09, 0.07, 0.05],
    low: [0.2, 0.15, 0.1],
    high: [0.24, 0.19, 0.15],
    top: [0.05, 0.07, 0.14],
    lamps: [
      {
        way: normalize3D({ x: 0, y: 0.15, z: 1 }),
        wide: 0.95,
        light: [0.7, 0.56, 0.36],
      },
    ],
  },
}
const noonLamp = {
  way: { x: 0, y: 1, z: 0 },
  wide: 0.82,
  light: [3, 2.6, 1.9] as Shade,
}

function seen(sky: Sky, x: number, y: number, z: number, blur: number, noon: number): Shade {
  const soft = 0.12 + blur * 0.5
  const up = step(0.02 - soft, 0.02 + soft, y)
  const over = step(0.55 - soft, 0.55 + soft, y)
  const colour: [number, number, number] = [0, 0, 0]
  for (const channel of [0, 1, 2] as const)
    colour[channel] = mix(
      mix(sky.floor[channel], mix(sky.low[channel], sky.high[channel], step(0, 0.5, y)), up),
      sky.top[channel],
      over,
    )
  const shine = (way: Vector3D, wide: number, light: Shade, share: number) => {
    const near = x * way.x + y * way.y + z * way.z
    const amount = step(wide - 0.03 - blur * 0.45, wide + 0.02, near) * share * (1 - blur * 0.55)
    if (amount > 0) for (const channel of [0, 1, 2] as const) colour[channel] += light[channel] * amount
  }
  for (const { way, wide, light } of sky.lamps) shine(way, wide, light, 1)
  if (noon > 0) shine(noonLamp.way, noonLamp.wide, noonLamp.light, noon)
  return colour
}

export type Corners = {
  positions: Float32Array
  normals: Float32Array
  colors: Uint8Array
}

/** Paints every corner with what it reflects from where the eye stands. `noon` goes from 0 to 1 as the dome fills with light. */
export function reflect(
  { positions, normals, colors }: Corners,
  matrix: Matrix4,
  eye: Vector3D,
  polish: Polish,
  noon: number,
  glow = 0,
) {
  const { tint, blur } = polish
  const centre = { x: matrix[12]!, y: matrix[13]!, z: matrix[14]! }
  const room = roomAt(centre)
  const sky = skies[room]
  const lit = room === 'dome' ? noon : 0
  for (let index = 0; index < positions.length; index += 3) {
    const [px, py, pz] = [positions[index]!, positions[index + 1]!, positions[index + 2]!]
    const [a, b, c] = [normals[index]!, normals[index + 1]!, normals[index + 2]!]
    const nx = matrix[0]! * a + matrix[4]! * b + matrix[8]! * c
    const ny = matrix[1]! * a + matrix[5]! * b + matrix[9]! * c
    const nz = matrix[2]! * a + matrix[6]! * b + matrix[10]! * c
    let vx = matrix[0]! * px + matrix[4]! * py + matrix[8]! * pz + centre.x - eye.x
    let vy = matrix[1]! * px + matrix[5]! * py + matrix[9]! * pz + centre.y - eye.y
    let vz = matrix[2]! * px + matrix[6]! * py + matrix[10]! * pz + centre.z - eye.z
    const long = Math.hypot(vx, vy, vz) || 1
    vx /= long
    vy /= long
    vz /= long
    const twice = 2 * (vx * nx + vy * ny + vz * nz)
    const light = seen(sky, vx - twice * nx, vy - twice * ny, vz - twice * nz, blur, lit)
    // Edges that turn away from the eye lose their colour, as real metal does.
    const edge = (1 - Math.min(1, Math.abs(twice / 2))) ** 5
    const at = (index / 3) * 4
    for (const channel of [0, 1, 2] as const)
      colors[at + channel] = Math.min(255, light[channel] * mix(tint[channel], 1, edge * 0.6) * 255 + glow * 255)
    colors[at + 3] = 255
  }
}
