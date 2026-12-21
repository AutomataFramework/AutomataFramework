import { clamp, length3D } from '@automataframework/core'
import type { Material3D } from './settings.ts'

const byte = (value: number) => Math.round(255 * clamp(value))
const size = 256
const smooth = (x: number) => x * x * (3 - 2 * x)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const wrap = (x: number, period: number) => ((x % period) + period) % period
function noise(u: number, v: number, columns: number, rows = columns) {
  const x = u * columns,
    y = v * rows
  const i = Math.floor(x),
    j = Math.floor(y)
  function value(a: number, b: number) {
    const seed = Math.sin(113 * wrap(a, columns) + 71 * wrap(b, rows) + 19) * 43758.5453
    return seed - Math.floor(seed) - 0.5
  }
  const t = smooth(x - i)
  return mix(mix(value(i, j), value(i + 1, j), t), mix(value(i, j + 1), value(i + 1, j + 1), t), smooth(y - j))
}
const layout = {
  brick: [4, 10, 0.44, 0.14],
  cobble: [6, 6, 0.265, 0.215],
  stone: [2, 4, 0.65, 0.34],
  slate: [4, 4, 0.36, 0.36],
  wood: [8, 1, 0.18, 1.9],
  plaster: [1, 1, 1, 1],
  iron: [1, 1, 1, 1],
  brass: [1, 1, 1, 1],
} as const
export function tile(name: keyof typeof layout, base: Material3D): Material3D {
  const [columns, rows, width, height] = layout[name]
  const texture = new Uint8Array(size * size * 4),
    normal = new Uint8Array(texture.length)
  const relief = new Float32Array(size * size)
  const brick = name === 'brick',
    wood = name === 'wood',
    cobble = name === 'cobble'
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size,
        v = (y + 0.5) / size
      const cloud = noise(u, v, 5) + 0.5 * noise(u, v, 12) + 0.25 * noise(u, v, 24)
      let grain = cloud
      if (wood) grain = 0.52 * cloud + 1.55 * noise(u + 0.039 * cloud, v, 23, 3)
      if (name === 'iron') grain = noise(u, v, 20) + 0.6 * noise(u, v, 48)
      if (name === 'brass') grain = noise(u, v, 4, 48) + 0.4 * noise(u, v, 14, 20)
      const fine =
        name === 'brass' || name === 'iron' || name === 'plaster' ? noise(u, v, name === 'brass' ? 8 : 36, 40) : 0
      let tone = 0.85 + grain * 0.22,
        joint = 0,
        depth = grain * (name === 'brass' ? 0.26 : 0.12) + fine * 0.09
      if (columns > 1) {
        const row = Math.floor(v * rows)
        const a = u * columns + (brick || name === 'stone' || cobble ? (row % 2) * 0.5 : 0),
          b = v * rows
        const dx = Math.abs((a % 1) - 0.5) * 2,
          dy = Math.abs((b % 1) - 0.5) * 2
        const edge = Math.min((1 - dx) * width, (1 - dy) * height)
        const crown = cobble ? 1 - Math.sqrt(dx ** 4 + dy ** 4) : 1
        joint = 1 - smooth(clamp(cobble ? crown / 0.34 : edge / (brick ? 0.032 : 0.024)))
        const block = noise(Math.floor(a) / columns, row / rows, columns, rows)
        tone += block * 0.22 + (name === 'slate' ? (((Math.floor(a) + row) % 2) - 0.5) * 0.08 : 0)
        if (cobble) tone += 0.15 * (crown - 0.5)
        depth = mix(depth + 0.3 * crown, -0.32, joint)
      }
      const i = y * size + x
      relief[i] = depth
      const grout = brick ? [0.64, 0.84, 0.93] : [0.28, 0.28, 0.28]
      for (let c = 0; c < 3; c++) texture[i * 4 + c] = byte(mix(tone, grout[c]!, joint))
      texture[i * 4 + 3] = 255
      normal[i * 4 + 3] = byte(base.roughness + grain * 0.13 + joint * 0.08)
    }
  const sample = (x: number, y: number) => relief[wrap(y, size) * size + wrap(x, size)]!
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4
      const dx = sample(x - 1, y) - sample(x + 1, y),
        dy = sample(x, y - 1) - sample(x, y + 1)
      const scale = 1 / length3D({ x: dx, y: dy, z: 1 })
      normal[index] = 128 + Math.round(127 * dx * scale)
      normal[index + 1] = 128 + Math.round(127 * dy * scale)
      normal[index + 2] = byte(0.5 + 0.5 * scale)
    }
  const map = (bytes: Uint8Array<ArrayBuffer>) => ({ width: size, height: size, bytes })
  return {
    ...base,
    texture: map(texture),
    normal: map(normal),
    repeat: [1 / (columns * width), 1 / (rows * height), base.roughness],
  }
}
