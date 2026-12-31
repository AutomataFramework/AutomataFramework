// The soft pictures that always face the camera: dust and glow, a streak of air, and a glint.
import { clamp } from '@automataframework/core'

type Pixel = (x: number, y: number) => readonly [number, number, number, number]
const paint = (width: number, height: number, pixel: Pixel) => {
  const rgba = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      rgba.set(
        pixel((x + 0.5) / width, (y + 0.5) / height).map((value) => Math.round(clamp(value) * 255)),
        (y * width + x) * 4,
      )
  return { width, height, rgba }
}
const smooth = (from: number, to: number, value: number) => {
  const share = clamp((value - from) / (to - from))
  return share * share * (3 - 2 * share)
}

export const pictures = {
  puff: () => paint(64, 64, (x, y) => [1, 1, 1, smooth(1, 0, Math.hypot(x - 0.5, y - 0.5) * 2) ** 1.6]),
  // A cartoon puff: round lobes with a firm edge, shaded underneath.
  cloud: () =>
    paint(96, 96, (x, y) => {
      const lobes = [
        [0.5, 0.42, 0.25],
        [0.3, 0.54, 0.2],
        [0.7, 0.55, 0.2],
        [0.44, 0.64, 0.2],
        [0.6, 0.66, 0.18],
      ] as const
      const deep = Math.max(...lobes.map(([across, down, wide]) => 1 - Math.hypot(x - across, y - down) / wide))
      const light = 1 - smooth(0.45, 0.85, y) * 0.24
      return [light, light, light * 1.02, smooth(0, 0.22, deep)]
    }),
  // One bead of the band a ball leaves: solid to near its edge.
  band: () => paint(64, 64, (x, y) => [1, 1, 1, smooth(1, 0.7, Math.hypot(x - 0.5, y - 0.5) * 2)]),
  streak: () => paint(16, 128, (x, y) => [1, 1, 1, smooth(1, 0, Math.abs(x - 0.5) * 2) * Math.sin(y * Math.PI) ** 1.4]),
  // A tongue of fire: round at the foot, drawn out to a leaning tip.
  tongue: () =>
    paint(64, 128, (x, y) => {
      const up = 1 - y
      const wide = up < 0.25 ? Math.sqrt(Math.max(up / 0.25, 0)) * 0.42 : 0.42 * (1 - (up - 0.25) / 0.72) ** 1.25
      const across = Math.abs(x - 0.5 - Math.sin(up * 4.4) * 0.07) / Math.max(wide || 0, 0.001)
      const heat = smooth(1, 0.35, across) * smooth(0.98, 0.7, up)
      return [1, 0.45 + heat * 0.5 * (1 - up * 0.55), 0.08 + heat * 0.6 * (1 - up) ** 2, smooth(1, 0.72, across)]
    }),
  // A four-pointed glint.
  spark: () =>
    paint(64, 64, (x, y) => {
      const [across, up] = [Math.abs(x - 0.5) * 2, Math.abs(y - 0.5) * 2]
      return [
        1,
        1,
        1,
        clamp(smooth(1, 0, across ** 0.5 + up ** 0.5) * 2 + smooth(0.35, 0, Math.hypot(across, up)) * 0.6),
      ]
    }),
}
