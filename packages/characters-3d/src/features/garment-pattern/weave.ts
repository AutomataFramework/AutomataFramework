import { clamp, sine } from '@automataframework/core'
import { smooth } from '../cloth-tube/tube.ts'
import type { Mark3D, Patch3D, Weave3D } from '../garment-patch/patch.ts'

// An integer lattice hash gives the same grain in every runtime.
function grain(x: number, y: number) {
  let hash = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967295
}
export function noise(x: number, y: number) {
  const left = Math.floor(x),
    top = Math.floor(y)
  const a = smooth(x - left),
    b = smooth(y - top)
  return (
    (grain(left, top) * (1 - a) + grain(left + 1, top) * a) * (1 - b) +
    (grain(left, top + 1) * (1 - a) + grain(left + 1, top + 1) * a) * b
  )
}
const wave = (value: number) => sine((value - Math.floor(value)) * 2 * Math.PI)

/** Texture height from −1 to 1. `x` and `y` are metres and `texel` is the size of one pixel in metres. */
function weaveHeight(weave: Weave3D, x: number, y: number, texel: number) {
  const thread = (size: number) => Math.max(size, 3.4 * texel)
  switch (weave) {
    case 'canvas': {
      const size = thread(0.0028)
      const column = Math.floor(x / size),
        row = Math.floor(y / size)
      const over = (column + row) % 2 === 0 ? 1 : -1
      return (
        0.3 * over * (wave(x / size - 0.25) + 1) * 0.5 +
        0.28 * (noise(x / 0.004, y / 0.03) + noise(x / 0.03, y / 0.004) - 1)
      )
    }
    case 'twill':
      return 0.34 * wave((x + 0.62 * y) / thread(0.0042)) + 0.24 * (noise(x / 0.003, y / 0.02) - 0.5)
    case 'knit': {
      const rib = thread(0.0058),
        stitch = thread(0.0046)
      const half = Math.abs(x / rib - Math.floor(x / rib) - 0.5)
      return 0.55 * (1 - 4 * half) * 0.6 + 0.35 * wave(y / stitch + half * 1.1)
    }
    case 'leather': {
      const pores = noise(x / 0.0026, y / 0.0026) - 0.5,
        scuffs = noise(x / 0.017 + 40, y / 0.011) - 0.5
      return 0.42 * pores + 0.75 * scuffs
    }
    case 'metal':
      return 0.25 * (noise(x / 0.002, y / 0.002) - 0.5)
    case 'rubber':
      return 0.3 * (noise(x / 0.003, y / 0.003) - 0.5)
    default:
      return 0
  }
}

/** Shade a seam as a fine groove between two lit lips, with a dashed row of topstitching beside it. */
function seamHeight({ from, to, stitched }: Mark3D, u: number, v: number, { width, height }: Patch3D, texel: number) {
  const run = { x: (to[0] - from[0]) * width, y: (to[1] - from[1]) * height }
  const offset = { x: (u - from[0]) * width, y: (v - from[1]) * height }
  const length = Math.sqrt(run.x * run.x + run.y * run.y) || 1
  const along = (offset.x * run.x + offset.y * run.y) / length
  if (along < -texel || along > length + texel) return 0
  const away = Math.abs(offset.x * run.y - offset.y * run.x) / length
  const line = (at: number, wide: number) => clamp(1 - Math.abs(away - at) / Math.max(wide, 1.1 * texel))
  const groove = -1.5 * line(0, 0.0014) - 0.45 * clamp(1 - away / 0.012) + 0.4 * line(0.0034, 0.0016)
  if (!stitched) return groove
  const dash = clamp((wave(along / Math.max(0.0062, 5 * texel)) + 0.45) * 2)
  return groove + dash * 0.95 * line(0.0068, 0.0009) - 0.35 * line(0.0084, 0.0012)
}

/** The light on one texel of a patch, about −1 to 1, from its weave, seams, folds and soft wear. */
export function patchLight3D(patch: Patch3D, u: number, v: number, texel: number, seed: number) {
  const { paint, width, height } = patch
  if (paint.weave === 'plain') return 0
  const x = u * width,
    y = v * height
  let light = 0.24 * weaveHeight(paint.weave, x, y, texel)
  light += 0.32 * (noise(x / 0.055 + seed * 7, y / 0.075 + seed) - 0.5) + 0.2 * (noise(x / 0.02 + seed, y / 0.02) - 0.5)
  for (const mark of paint.marks ?? []) light += seamHeight(mark, u, v, patch, texel)
  return light + (paint.relief?.(clamp(u), clamp(v)) ?? 0)
}
/** Move a colour by a light amount. Dark dyes also gain a little neutral light so their folds stay readable. */
export function litColour3D(colour: number, light: number) {
  // Even steps repeat along a row of texels, so the texture compresses well.
  const push = clamp(Math.round(light * 24) / 24, -1.4, 1.4)
  const gain = push > 0 ? 1 + 0.42 * push : 1 / (1 - 0.62 * push)
  const lift = push > 0 ? 9 * push : 0
  return [colour >> 16, (colour >> 8) & 255, colour & 255].map((channel) =>
    clamp(Math.round(channel * gain + lift), 0, 255),
  )
}
