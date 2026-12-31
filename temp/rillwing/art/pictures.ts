// The soft pictures that always face the camera: cloud, spray, wind, thistledown and a loose feather.
import { clamp, seededRandom } from '@automataframework/core'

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

function cloud(seed: number) {
  const random = seededRandom(seed)
  const puffs = Array.from({ length: 46 }, () => {
    const x = 0.12 + random() * 0.76
    const heap = Math.sin(((x - 0.05) / 0.9) * Math.PI)
    return { x, y: 0.72 - random() ** 1.5 * 0.5 * heap, size: (0.05 + random() * 0.085) * (0.5 + heap * 0.6) }
  })
  return paint(512, 256, (x, y) => {
    let thick = 0
    let light = 0
    for (const puff of puffs) {
      const [across, down] = [(x - puff.x) / puff.size, ((y - puff.y) / puff.size) * 0.5]
      const near = 1 - across * across - down * down
      if (near <= 0) continue
      const weight = near * near
      thick += weight
      // The sun is up and to the left.
      light += weight * (0.86 - across * 0.16 - down * 0.26 - (puff.y - 0.4) * 0.35)
    }
    const alpha = smooth(0.05, 0.9, thick) * smooth(0.84, 0.7, y)
    const shade = thick > 0 ? light / thick : 1
    return [0.72 + shade * 0.32, 0.74 + shade * 0.29, 0.84 + shade * 0.17, alpha]
  })
}

export const pictures = {
  'cloud-a': () => cloud(3),
  'cloud-b': () => cloud(17),
  puff: () => paint(64, 64, (x, y) => [1, 1, 1, smooth(1, 0, Math.hypot(x - 0.5, y - 0.5) * 2) ** 1.6]),
  streak: () => paint(16, 128, (x, y) => [1, 1, 1, smooth(1, 0, Math.abs(x - 0.5) * 2) * Math.sin(y * Math.PI) ** 1.4]),
  // Falling water: broken threads that fade out at both ends.
  fall: () => {
    const random = seededRandom(31)
    const threads = Array.from({ length: 22 }, () => ({
      x: random(),
      wide: 0.02 + random() * 0.05,
      from: random(),
      light: 0.4 + random() * 0.6,
    }))
    return paint(64, 128, (x, y) => {
      let alpha = 0
      for (const { x: at, wide, from, light } of threads)
        alpha = Math.max(alpha, smooth(wide, 0, Math.abs(x - at)) * light * (0.6 + 0.4 * Math.sin((y + from) * 19)))
      return [0.93, 0.98, 1, alpha * Math.sin(y * Math.PI) ** 0.7 * Math.sin(x * Math.PI) ** 0.5]
    })
  },
  // One seed under its parachute of hairs.
  down: () => {
    const hairs = Array.from({ length: 26 }, (_, index) => (index / 26) * Math.PI * 2)
    return paint(128, 128, (x, y) => {
      const [across, up] = [x - 0.5, y - 0.5]
      const far = Math.hypot(across, up) * 2
      const angle = Math.atan2(up, across)
      const nearest = Math.min(...hairs.map((hair) => Math.abs(Math.sin((angle - hair) / 2)) * 2)) * far
      const hair = smooth(0.035, 0, nearest) * smooth(0.94, 0.75, far)
      const tuft = smooth(0.16, 0, Math.abs(far - 0.8)) * 0.5 * Math.abs(Math.sin(angle * 13)) ** 3
      const heart = smooth(0.2, 0.04, far)
      const halo = smooth(1, 0, far) ** 2 * 0.42
      return [1, 0.97 - halo * 0.06, 0.86 + hair * 0.1, Math.max(hair * 0.9, tuft, heart, halo)]
    })
  },
  feather: () =>
    paint(32, 96, (x, y) => {
      const wide = 0.42 * Math.sin(clamp(y * 1.05) * Math.PI) ** 0.6
      const out = Math.abs(x - 0.5)
      const barb = 0.85 + 0.15 * Math.sin((y - out * 0.6) * 90)
      const alpha = y > 0.88 ? smooth(0.05, 0.02, out) : smooth(wide, wide - 0.06, out)
      return out < 0.035 ? [0.92, 0.95, 1, alpha] : [0.22 * barb, (0.62 - y * 0.2) * barb, 0.95 * barb, alpha]
    }),
}
