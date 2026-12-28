import { clamp, sine } from '@automataframework/core'
import { noise } from '../garment-detail/weave.ts'
import { smooth } from '../cloth/tube.ts'

/** Tufts painted side by side. The first two are the dark lining. */
export const solidTufts = 8
export const wispTuft = 8
export const lashTuft = wispTuft + 1
export const tufts = lashTuft + 1

export function cardAlpha3D(tuft: number, u: number, v: number) {
  if (tuft < solidTufts) return 1
  const span = 2 * Math.abs(u - 0.5)
  if (tuft === wispTuft) {
    const edge = smooth((0.88 - span - 0.73 * v) / 0.55)
    return 0.26 * edge * smooth((v - 0.03) / 0.23) * smooth((0.95 - v) / 0.55)
  }
  const strands = 0.5 + 0.5 * wave(14 * u - 0.32 * v)
  const line = 1 - smooth((v - 0.12) / 0.36)
  return 0.78 * smooth((0.91 - span) / 0.38) * smooth((0.93 - v) / 0.58) * (line + (1 - line) * strands ** 3)
}
const wave = (value: number) => sine((value - Math.floor(value)) * 2 * Math.PI)

/** Short hair that thins into the skin along the hairline. */
function stubble(u: number, v: number): [number, number, number] {
  const strand = noise(u * 210, v * 7)
  return [0.1 * strand, 0.62 + 0.25 * strand, smooth((v - 0.78 - 0.16 * strand) / 0.2)]
}

/** The texture below this height covers the scalp cap; the locks use the part above it. */
export const scalpBand = 0.86

/**
 * Share of the highlight colour, a brightness, then a share of skin for a point on the hair texture. Strands run from root to tip with
 * a dark root band, staggered streaks and one soft highlight across the bend.
 */
export function hairTone3D(u: number, height: number): [number, number, number] {
  if (height > scalpBand) return stubble(u, (height - scalpBand) / (1 - scalpBand))
  const v = height / scalpBand
  const place = clamp(u, 0, 0.99999) * tufts
  const tuft = Math.floor(place),
    w = place - tuft
  if (tuft === wispTuft) return [0, 0.62, 0]
  if (tuft === lashTuft) return [0, 0.35, 0]
  const drift = w + 0.05 * sine(v * 5 + tuft * 1.9) + 0.03 * noise(tuft * 3 + v * 4, 2)
  const strand =
    0.55 * wave((12 * drift) / (2 * Math.PI) + 0.31 * tuft) + 0.45 * wave((27 * drift) / (2 * Math.PI) + 0.57 * tuft)
  const fine = noise(drift * 62 + tuft * 31, v * 3.5) - 0.5
  const root = 1 - 0.18 * (1 - smooth(v / 0.2))
  const edge = 1 - 0.24 * smooth((Math.abs(w - 0.5) - 0.3) / 0.2)
  const shift = 0.07 * noise(w * 9 + tuft * 7, 1) + 0.03 * wave(2 * w)
  const away = (v - 0.36 - shift) / 0.12
  const shine = (1 / (1 + away * away * away * away)) * (0.55 + 0.45 * strand)
  const lining = tuft < 2 ? 0.72 : 1
  const tip = 0.1 * smooth((v - 0.55) / 0.45)
  return [
    clamp(0.12 + 0.2 * strand + 0.42 * shine + tip) * (tuft < 2 ? 0.35 : 1),
    root * edge * lining * (1 + 0.13 * strand + 0.16 * fine),
    0,
  ]
}
