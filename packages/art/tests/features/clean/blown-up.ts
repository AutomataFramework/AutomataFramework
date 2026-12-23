import { encodePng } from '../../../src/lib/png.ts'

// A 16 by 16 picture in four colours, blown up 8 times with a little noise, the way an AI model draws pixel art.
export const COLOURS = [
  [32, 48, 64],
  [224, 64, 80],
  [240, 208, 128],
  [64, 160, 96],
]

export function blownUp(softEdge = false): { png: Uint8Array; cells: number[] } {
  const cells = Array.from({ length: 256 }, (_, i) => (i * 7 + (((i >> 4) * (i & 15)) % 3)) % 4)
  const amplitude = softEdge ? 5 : 2
  const rgba = new Uint8Array(128 * 128 * 4)
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const c = COLOURS[cells[(y >> 3) * 16 + (x >> 3)] ?? 0] ?? [0, 0, 0]
      const noise = ((x * 13 + y * 7) % (2 * amplitude + 1)) - amplitude
      rgba.set([c[0]! + noise, c[1]! - noise, c[2]! + noise, 255], (y * 128 + x) * 4)
    }
  if (softEdge) rgba.set([48, 104, 80, 128], 7 * 4)
  return { png: encodePng(128, 128, rgba), cells }
}
