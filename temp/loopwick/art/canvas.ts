// Pictures drawn by code: each pixel asks a function for its colour, and the edges are smoothed from distances.
import { deflateSync, crc32 } from 'node:zlib'

/** Red, green, blue and alpha, each from 0 to 1. */
export type Paint = readonly [number, number, number, number]
export const clear: Paint = [0, 0, 0, 0]

const clamp = (value: number, least = 0, most = 1) => Math.min(most, Math.max(least, value))
const mix = (from: number, to: number, share: number) => from + (to - from) * share
export const smooth = (from: number, to: number, value: number) => {
  const share = clamp((value - from) / (to - from))
  return share * share * (3 - 2 * share)
}

export function colour(hex: string, alpha = 1): Paint {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, alpha]
}

export const blend = (from: Paint, to: Paint, share: number): Paint => [
  mix(from[0], to[0], share),
  mix(from[1], to[1], share),
  mix(from[2], to[2], share),
  mix(from[3], to[3], share),
]

/** Lays `top` over `under`, covering `share` of it. */
export function over(under: Paint, top: Paint, share = 1): Paint {
  const alpha = top[3] * clamp(share)
  const total = alpha + under[3] * (1 - alpha)
  if (total <= 0) return clear
  const part = (index: 0 | 1 | 2) => (top[index] * alpha + under[index] * under[3] * (1 - alpha)) / total
  return [part(0), part(1), part(2), total]
}

/** How much of a pixel a shape covers, from its distance to the edge. Inside is negative. */
export const cover = (distance: number, softness: number) => smooth(softness, -softness, distance)

export const circle = (x: number, y: number, radius: number) => Math.hypot(x, y) - radius
export const oval = (x: number, y: number, across: number, down: number) =>
  (Math.hypot(x / across, y / down) - 1) * Math.min(across, down)

/** A smooth union, so shapes run into one another like wax. */
export function join(first: number, second: number, softness: number) {
  const share = clamp(0.5 + (second - first) / (2 * softness))
  return mix(second, first, share) - softness * share * (1 - share)
}

function hash(x: number, y: number) {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}

/** Smooth noise from 0 to 1. */
export function noise(x: number, y: number) {
  const left = Math.floor(x)
  const top = Math.floor(y)
  const across = smooth(0, 1, x - left)
  const down = smooth(0, 1, y - top)
  return mix(
    mix(hash(left, top), hash(left + 1, top), across),
    mix(hash(left, top + 1), hash(left + 1, top + 1), across),
    down,
  )
}

/** Paints a picture. `x` and `y` run from -1 to 1 across a square, with the middle at 0. */
export function picture(size: number, paint: (x: number, y: number) => Paint): Uint8Array {
  const stride = size * 4 + 1
  const rows = Buffer.alloc(stride * size)
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const pixel = paint(((column + 0.5) / size) * 2 - 1, ((row + 0.5) / size) * 2 - 1)
      for (const [index, part] of pixel.entries())
        rows[row * stride + 1 + column * 4 + index] = Math.round(clamp(part) * 255)
    }
  }
  return png(size, rows)
}

const chunk = (name: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), data])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const check = Buffer.alloc(4)
  check.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, check])
}

function png(size: number, rows: Buffer): Uint8Array {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
