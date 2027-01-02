// Pictures drawn by code, one pixel at a time, and written as PNG files.
import { deflateSync, crc32 } from 'node:zlib'

/** Red, green, blue and alpha, each from 0 to 1. */
export type Paint = readonly [number, number, number, number]
export const clear: Paint = [0, 0, 0, 0]

const mix = (from: number, to: number, share: number) => from + (to - from) * share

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

/** A steady random number from 0 to 1 for a pixel. */
export function speck(x: number, y: number, seed = 0) {
  let value = Math.imul(x + seed * 131, 374761393) + Math.imul(y - seed * 57, 668265263)
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}

const soft = (share: number) => share * share * (3 - 2 * share)

/** Smooth noise from 0 to 1. */
export function noise(x: number, y: number, seed = 0) {
  const left = Math.floor(x)
  const top = Math.floor(y)
  const across = soft(x - left)
  return mix(
    mix(speck(left, top, seed), speck(left + 1, top, seed), across),
    mix(speck(left, top + 1, seed), speck(left + 1, top + 1, seed), across),
    soft(y - top),
  )
}

/** Paints a picture, asking for the colour of each pixel from the top left. */
export function picture(width: number, height: number, paint: (x: number, y: number) => Paint): Uint8Array {
  const stride = width * 4 + 1
  const rows = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1)
      for (const [index, part] of paint(x, y).entries())
        rows[y * stride + 1 + x * 4 + index] = Math.round(Math.min(1, Math.max(0, part)) * 255)
  return png(width, height, rows)
}

/** Paints a row of square cells, which the game draws with `frame`. */
export const strip = (size: number, count: number, paint: (cell: number, x: number, y: number) => Paint) =>
  picture(size * count, size, (x, y) => paint(Math.floor(x / size), x % size, y))

/** A drawing in letters, each letter a colour. A dot is clear. */
export type Letters = { rows: readonly string[]; palette: Readonly<Record<string, string>> }
export function letterPaint({ rows, palette }: Letters, x: number, y: number): Paint {
  const hex = palette[rows[y]?.[x] ?? '.']
  return hex ? colour(hex) : clear
}

const chunk = (name: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), data])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const check = Buffer.alloc(4)
  check.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, check])
}

function png(width: number, height: number, rows: Buffer): Uint8Array {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
