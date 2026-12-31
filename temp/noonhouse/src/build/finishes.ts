// The finishes the framework has no picture for, painted once when the game starts.
import type { Material } from '@automataframework/3d/modern'
import type { TextureSource } from '@automataframework/3d'

const hash = (x: number, y: number, seed: number) => {
  let value = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647)
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}

const ease = (value: number) => value * value * (3 - 2 * value)

/** Smooth noise from 0 to 1 that repeats every `period` cells. */
function noise(x: number, y: number, period: number, seed: number) {
  const [column, row] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [ease(x - column), ease(y - row)]
  const spot = (dx: number, dy: number) => hash((column + dx) % period, (row + dy) % period, seed)
  const low = spot(0, 0) + (spot(1, 0) - spot(0, 0)) * u
  return low + (spot(0, 1) + (spot(1, 1) - spot(0, 1)) * u - low) * v
}
function cloud(x: number, y: number, period: number, seed: number) {
  let sum = 0
  for (let octave = 0; octave < 4; octave += 1) {
    const scale = 2 ** octave
    sum += noise(x * scale, y * scale, period * scale, seed + octave) / 2 ** (octave + 1)
  }
  return sum
}

type Shade = readonly [number, number, number]
/** `paint` takes a place from 0 to 1 across the picture and gives light from 0 to 1. */
function picture(size: number, paint: (u: number, v: number) => Shade): TextureSource {
  const bytes = new Uint8Array(size * size * 4)
  for (let row = 0; row < size; row += 1)
    for (let column = 0; column < size; column += 1) {
      const shade = paint(column / size, row / size)
      bytes.set(
        [...shade.map((value) => Math.round(Math.min(1, Math.max(0, value)) * 255)), 255],
        (row * size + column) * 4,
      )
    }
  // 10497 repeats.
  return { width: size, height: size, bytes, wrapS: 10497, wrapT: 10497 }
}
const grey = (value: number): Shade => [value, value, value]

const veined = (seed: number, strength: number) =>
  picture(256, (u, v) => {
    const warp = cloud(u * 3, v * 3, 3, seed) * 1.6
    const vein = 1 - Math.abs(2 * noise(u * 4 + warp * 2, v * 4 + warp, 64, seed + 9) - 1)
    return grey(0.8 + 0.2 * cloud(u * 5, v * 5, 5, seed + 4) - strength * vein ** 9)
  })
const mottled = (seed: number, low: number) =>
  picture(256, (u, v) =>
    grey(low + (1 - low) * (0.75 * cloud(u * 4, v * 4, 4, seed) + 0.25 * noise(u * 64, v * 64, 64, seed)) * 1.15),
  )
const grained = picture(256, (u, v) => {
  const wave = cloud(u * 6, v * 1, 6, 31) * 5
  const line = noise(u * 48 + wave * 0.3, v * 2, 48, 32)
  return grey(0.62 + 0.38 * line)
})
const hammered = picture(128, (u, v) => grey(0.82 + 0.18 * noise(u * 16, v * 16, 16, 5)))

export const speckle = mottled(3, 0.7)
export const grain = grained
/** A picture that is all white and only fades. */
const veil = (width: number, height: number, alpha: (u: number, v: number) => number): TextureSource => {
  const bytes = new Uint8Array(width * height * 4).fill(255)
  for (let row = 0; row < height; row += 1)
    for (let column = 0; column < width; column += 1)
      bytes[(row * width + column) * 4 + 3] = Math.round(
        255 * Math.min(1, Math.max(0, alpha((column + 0.5) / width, (row + 0.5) / height))),
      )
  // 33071 keeps the edge.
  return { width, height, bytes, wrapS: 33071, wrapT: 33071 }
}
const bell = (value: number, narrow: number) =>
  Math.max(0, Math.exp(-((value * narrow) ** 2)) - Math.exp(-(narrow ** 2)))
export const softBand = veil(4, 64, (_, v) => 0.2 * bell(v * 2 - 1, 1.9) + 0.55 * bell(v * 2 - 1, 6))
export const softDisc = veil(64, 64, (u, v) => {
  const far = Math.min(1, Math.hypot(u * 2 - 1, v * 2 - 1))
  return 0.45 * bell(far, 2) + 0.55 * bell(far, 6)
})
/** Strong where the light enters and gone at the far end. */
export const softShaft = veil(64, 64, (u, v) => 0.42 * (1 - u) ** 1.2 * bell(v * 2 - 1, 1.5) * Math.min(1, u * 5))

const solid = (
  albedo: number[],
  roughness: number,
  texture: TextureSource,
  rest: Partial<Material> = {},
): Partial<Material> => ({
  albedo,
  roughness,
  metallic: 0,
  normalStrength: 0,
  emissive: 0,
  opacity: 1,
  texture,
  ...rest,
})

/** Finishes by the name a mesh gives. Colours are linear light. */
export function finishes(): Record<string, Partial<Material>> {
  const cream = veined(1, 0.4)
  const green = veined(7, -0.35)
  const rock = speckle
  const soft = mottled(12, 0.86)
  // Two courses of two blocks to the metre, with sunken joints.
  const ashlar = picture(256, (u, v) => {
    const row = Math.floor(v * 2)
    const along = (u * 2 + row * 0.5) % 1
    const edge = Math.min(along, 1 - along, (v * 2) % 1, 1 - ((v * 2) % 1))
    const block = hash(Math.floor((u * 2 + row * 0.5) % 2), row, 77)
    const joint = Math.min(1, edge / 0.022)
    return grey((0.42 + 0.58 * joint) * (0.8 + 0.12 * block + 0.12 * cloud(u * 6, v * 6, 6, 41)))
  })
  return {
    plaster: solid([0.74, 0.55, 0.33], 0.92, soft),
    stone: solid([0.55, 0.45, 0.32], 0.85, ashlar),
    slate: solid([0.3, 0.25, 0.19], 0.6, rock),
    stucco: solid([0.17, 0.2, 0.26], 0.9, soft),
    star: solid([1, 0.74, 0.36], 0.5, hammered, { emissive: 0.9 }),
    dado: solid([0.05, 0.13, 0.12], 0.55, soft),
    marble: solid([0.6, 0.5, 0.36], 0.28, cream),
    verdigris: solid([0.07, 0.2, 0.18], 0.24, green),
    limestone: solid([0.72, 0.6, 0.44], 0.82, rock),
    terracotta: solid([0.52, 0.2, 0.1], 0.85, rock),
    walnut: solid([0.2, 0.095, 0.045], 0.46, grained),
    gilt: solid([0.95, 0.62, 0.22], 0.26, hammered, { metallic: 1 }),
    bronze: solid([0.45, 0.27, 0.13], 0.42, hammered, { metallic: 1 }),
    blackened: solid([0.09, 0.09, 0.1], 0.5, hammered, { metallic: 0.8 }),
    night: solid([0.02, 0.05, 0.16], 0.7, rock),
    leaf: solid([0.1, 0.21, 0.05], 0.6, rock),
    'leaf-pale': solid([0.24, 0.32, 0.13], 0.62, rock),
    bark: solid([0.16, 0.1, 0.06], 0.9, grained),
    soil: solid([0.06, 0.035, 0.02], 0.95, rock),
    pool: solid([0.02, 0.09, 0.1], 0.06, hammered),
    cloth: solid([0.36, 0.05, 0.04], 0.95, rock),
    paper: solid([0.78, 0.7, 0.55], 0.9, rock),
    daylight: solid([1, 0.82, 0.55], 0.9, hammered, { emissive: 5 }),
  }
}
