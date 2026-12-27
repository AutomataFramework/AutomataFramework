import { readPalette } from './read.ts'
import type { Picture } from '../lib/picture.ts'
export type { Picture }

/** Below this alpha a pixel is see-through; at or above it, solid. Pixel art has no half-clear pixels. */
const SOLID = 128

const rgb = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
]

// "Redmean" distance: close to how people see colour, and cheap.
function distance(a: readonly number[], b: readonly number[]): number {
  const r = ((a[0] ?? 0) + (b[0] ?? 0)) / 2
  const dr = (a[0] ?? 0) - (b[0] ?? 0)
  const dg = (a[1] ?? 0) - (b[1] ?? 0)
  const db = (a[2] ?? 0) - (b[2] ?? 0)
  return (2 + r / 256) * dr * dr + 4 * dg * dg + (2 + (255 - r) / 256) * db * db
}

/**
 * Each pixel becomes the nearest palette colour, fully solid, or fully clear (all zeros).
 * @param picture - Source pixels.
 * @param palette - Allowed colours.
 */
export function toPalette(picture: Picture, palette: readonly string[]): Picture {
  const colours = readPalette(palette).map(rgb)
  const nearest = new Map<number, [number, number, number]>()
  const out = new Uint8Array(picture.rgba.length)
  for (let i = 0; i < picture.rgba.length; i += 4) {
    if ((picture.rgba[i + 3] ?? 0) < SOLID) continue
    const px = [picture.rgba[i] ?? 0, picture.rgba[i + 1] ?? 0, picture.rgba[i + 2] ?? 0]
    const key = (px[0]! << 16) | (px[1]! << 8) | px[2]!
    let best = nearest.get(key)
    if (!best) {
      best = colours.reduce((a, b) => (distance(px, b) < distance(px, a) ? b : a))
      nearest.set(key, best)
    }
    out.set([...best, 255], i)
  }
  return { width: picture.width, height: picture.height, rgba: out }
}
