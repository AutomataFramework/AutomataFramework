// The sky is a painted dome. The stock look has settings for clouds, but nothing draws them yet.
import type { BuiltMesh, TextureSource } from '@automataframework/3d'
import { clamp, seededRandom } from '@automataframework/core'
import { courseEnd, place3D } from '../course.ts'
import { smooth } from './paint.ts'
import { sheet } from './mesh.ts'

const [wide, high] = [2048, 512]
type Colour = readonly [number, number, number]
const mix = (from: Colour, to: Colour, share: number) =>
  from.map((value, index) => value + (to[index]! - value) * share) as unknown as Colour
const zenith: Colour = [38, 104, 196]
const blue: Colour = [70, 146, 226]
const haze: Colour = [226, 232, 236]

/** Heaps of soft puffs with flat feet, lit from the sun's side. `u` goes round the sky and `v` up it. */
function heaps() {
  const random = seededRandom(64)
  const cover = new Float32Array(wide * high)
  const light = new Float32Array(wide * high)
  for (let one = 0; one < 19; one++) {
    const u = (one + random() * 0.7) / 19
    const foot = 0.008 + random() ** 2 * 0.26
    const size = (0.4 + random() * 0.6) * (0.62 + foot * 1.2)
    for (let puff = 0; puff < 90; puff++) {
      const across = (random() + random() - 1) * 0.075 * size
      const heap = 1 - Math.min(1, Math.abs(across) / (0.075 * size))
      const up = random() ** 1.4 * 0.17 * size * heap
      const reach = (0.008 + random() * 0.013) * size * (0.6 + heap * 0.6)
      const [x, y] = [(u + across) * wide, (foot + up) * high]
      const [halfX, halfY] = [reach * wide, reach * wide * 0.82]
      for (let row = Math.floor(y - halfY); row <= y + halfY; row++) {
        if (row < 0 || row >= high) continue
        const base = smooth(foot - 0.012, foot + 0.018, row / high)
        for (let column = Math.floor(x - halfX); column <= x + halfX; column++) {
          const [dx, dy] = [(column - x) / halfX, (row - y) / halfY]
          const near = 1 - dx * dx - dy * dy
          if (near <= 0) continue
          const at = row * wide + (((column % wide) + wide) % wide)
          const weight = near * near * base
          cover[at]! += weight * 0.62
          light[at]! += weight * 0.62 * (0.62 + dy * 0.3 - dx * 0.12 + (up / (0.17 * size)) * 0.42)
        }
      }
    }
  }
  return { cover, light }
}
export function paintSky(): TextureSource {
  const { cover, light } = heaps()
  const bytes = new Uint8Array(wide * high * 4)
  for (let y = 0; y < high; y++) {
    const v = y / high
    let base = mix(blue, zenith, smooth(0.06, 0.6, v))
    base = mix(base, haze, (1 - smooth(-0.03, 0.16, v)) * 0.8)
    for (let x = 0; x < wide; x++) {
      const at = y * wide + x
      const thick = smooth(0.12, 0.85, cover[at]!)
      const lit = clamp(light[at]! / Math.max(cover[at]!, 0.001), 0, 1)
      const cloud = mix([176, 188, 214], [255, 252, 244], lit)
      const [red, green, all] = mix(base, cloud, thick * (0.55 + 0.45 * smooth(0, 0.08, v)))
      bytes.set([red, green, all, 255], at * 4)
    }
  }
  return { width: wide, height: high, bytes }
}

const middle = place3D(courseEnd / 2, 0, 0)
const radius = 5200
/** A name that starts with `decal-` is the only way to a mesh that casts no shadow. */
export function skyMesh(): BuiltMesh {
  return sheet('decal-sky', 64, 18, (column, row) => {
    const round = (column / 64) * Math.PI * 2
    const up = (row / 18) * 1.62 - 0.1
    return {
      at: {
        x: middle.x + Math.sin(round) * Math.cos(up) * radius,
        y: Math.sin(up) * radius,
        z: middle.z - Math.cos(round) * Math.cos(up) * radius,
      },
      u: column / 64,
      v: clamp(up / (Math.PI / 2), 0.004, 0.99),
      sky: 1,
      normal: {
        x: -Math.sin(round) * Math.cos(up),
        y: -Math.sin(up),
        z: Math.cos(round) * Math.cos(up),
      },
    }
  })
}
