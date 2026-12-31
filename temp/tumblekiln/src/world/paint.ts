// Tools for painting surfaces: noise that joins up with itself, colours, and relief.
import type { TextureSource } from '@automataframework/3d'
import { clamp, seededRandom } from '@automataframework/core'

export type Field = Float32Array
const ease = (t: number) => t * t * (3 - 2 * t)
export const smooth = (from: number, to: number, value: number) => ease(clamp((value - from) / (to - from)))

/** Smooth noise from 0 to 1 that joins up with itself, `across` by `down` lumps to the picture. */
export function lumps(size: number, across: number, down: number, seed: number): Field {
  const random = seededRandom(seed)
  const lattice = Float32Array.from({ length: across * down }, () => random())
  const field = new Float32Array(size * size)
  const columns = Array.from({ length: size }, (_, x) => {
    const place = (x / size) * across
    const left = Math.floor(place)
    return { left, right: (left + 1) % across, share: ease(place - left) }
  })
  for (let y = 0; y < size; y++) {
    const place = (y / size) * down
    const low = Math.floor(place)
    const share = ease(place - low)
    const from = low * across
    const to = ((low + 1) % down) * across
    for (let x = 0; x < size; x++) {
      const one = columns[x]!
      const bottom = lattice[from + one.left]! + (lattice[from + one.right]! - lattice[from + one.left]!) * one.share
      const top = lattice[to + one.left]! + (lattice[to + one.right]! - lattice[to + one.left]!) * one.share
      field[y * size + x] = bottom + (top - bottom) * share
    }
  }
  return field
}
/** Several sizes of lump together. */
export function rough(size: number, across: number, down: number, seed: number, layers: number): Field {
  const field = new Float32Array(size * size)
  let weight = 0.5
  let whole = 0
  for (let layer = 0; layer < layers; layer++) {
    const one = lumps(size, across << layer, down << layer, seed + layer)
    for (let index = 0; index < field.length; index++) field[index]! += one[index]! * weight
    whole += weight
    weight *= 0.52
  }
  for (let index = 0; index < field.length; index++) field[index]! /= whole
  return field
}

export type Colour = readonly [number, number, number]
export const colour = (hex: string): Colour =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as never
export const mixed = (from: Colour, to: Colour, share: number): Colour => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
]
export const picture = (size: number): TextureSource => ({
  width: size,
  height: size,
  bytes: new Uint8Array(size * size * 4),
})
export function put({ bytes }: TextureSource, index: number, [red, green, blue]: Colour, alpha = 255) {
  const at = index * 4
  bytes[at] = Math.min(red, 255)
  bytes[at + 1] = Math.min(green, 255)
  bytes[at + 2] = Math.min(blue, 255)
  bytes[at + 3] = alpha
}
/** Turns heights into the directions a surface faces. */
export function relief(size: number, height: Field, strength: number, joins: boolean): TextureSource {
  const made = picture(size)
  for (let y = 0; y < size; y++) {
    const up = joins ? (y + 1) % size : Math.min(y + 1, size - 1)
    const down = joins ? (y + size - 1) % size : Math.max(y - 1, 0)
    for (let x = 0; x < size; x++) {
      const across = (height[y * size + ((x + size - 1) % size)]! - height[y * size + ((x + 1) % size)]!) * strength
      const along = (height[down * size + x]! - height[up * size + x]!) * strength
      const far = Math.sqrt(across * across + along * along + 1)
      put(made, y * size + x, [128 + (across / far) * 127, 128 + (along / far) * 127, 128 + 127 / far])
    }
  }
  return made
}
