import type { Targets } from '../../src/index.ts'
import automataPalette from '@automataframework/core/presets/palettes/automata56.json' with { type: 'json' }

export const palette = automataPalette.colours.map((hex) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)),
)
export const level = (lit: number) => [92, 140, 186, 224, 255][(lit * 5) >> 8]!
function nearest(red: number, green: number, blue: number) {
  let best = Infinity,
    winner = 0
  for (const [index, colour] of palette.entries()) {
    const mean = (red + colour[0]!) >> 1
    const score =
      (((512 + mean) * (red - colour[0]!) ** 2) >> 8) +
      4 * (green - colour[1]!) ** 2 +
      (((767 - mean) * (blue - colour[2]!) ** 2) >> 8)
    if (score < best) {
      best = score
      winner = index
    }
  }
  return palette[winner]!
}
export function referenceLook(targets: Targets, plain: boolean, near: number, far: number) {
  const { width, colour, owner, depth } = targets
  const distance = (pixel: number) => (near * far) / (far - depth[pixel]! * (far - near))
  const step = (a: number, b: number) => distance(a) - distance(b) > 0.05 * distance(b) + 0.02
  function ink(pixel: number) {
    const column = pixel % width
    return [pixel - width, pixel + width, column ? pixel - 1 : pixel, column === width - 1 ? pixel : pixel + 1].some(
      (other) =>
        other >= 0 &&
        other < depth.length &&
        (step(pixel, other) || (!step(other, pixel) && owner[other] !== 0 && owner[pixel]! > owner[other]!)),
    )
  }
  const result = new Uint8Array(colour.length)
  for (let pixel = 0; pixel < depth.length; pixel++) {
    const start = pixel * 4
    const lit = colour[start + 3]!
    const shade = (offset: number) => Math.floor((colour[start + offset]! * (plain ? lit : level(lit)) + 127) / 255)
    const rgb = [shade(0), shade(1), shade(2)] as const
    result.set(plain ? rgb : ink(pixel) ? palette[0]! : nearest(...rgb), start)
    result[start + 3] = 255
  }
  return result
}
export function samples() {
  const width = 32,
    height = 8
  return {
    width,
    height,
    colour: Uint8Array.from({ length: 1024 }, (_, index) => (index % 4 === 3 ? index >> 2 : index * 37)),
    owner: Uint16Array.from({ length: 256 }, (_, i) => (i % 13 === 0 ? 65535 : 1)),
    depth: Float32Array.from({ length: 256 }, (_, i) => (i % 9 === 0 ? 0.25 : 0.75)),
  }
}
