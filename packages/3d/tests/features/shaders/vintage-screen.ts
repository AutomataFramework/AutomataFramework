import { clamp } from '@automataframework/core'
import { materialReference, fraction, mix, smooth } from './vintage-material.ts'

export const modes = [
  { scale: 1, bloom: 0, edges: 0, sharpen: 0.7 },
  { scale: 1, bloom: -1, edges: 1 },
  { scale: 2, bloom: 0, edges: 0 },
  { scale: 3, bloom: 0, edges: 1 },
  { scale: 8, bloom: 1, edges: 1 },
]
export const width = 5,
  height = 4
export const sky = [0.12, 0.23, 0.41],
  horizon = [0.8, 0.61, 0.4]
export const pixels = Array.from({ length: width * height }, (_, i) => ({
  colour: [(i * 57) % 256, (i * 17) % 256, (i * 3) % 256, i % 3 ? 255 : 0],
  owner: i < width ? 0 : i % 4 ? 1 : 257,
  depth: i % 4 === 2 ? 0.8 : 0.3,
}))

const pixel = (x: number, y: number) => pixels[clamp(y, 0, height - 1) * width + clamp(x, 0, width - 1)]!
function finished(x: number, y: number, edges: number) {
  x = clamp(x, 0, width - 1)
  y = clamp(y, 0, height - 1)
  const { colour, depth, owner } = pixel(x, y)
  const ink =
    edges &&
    [pixel(x + 1, y), pixel(x - 1, y), pixel(x, y + 1), pixel(x, y - 1)].some(
      (next) => next.owner !== owner && next.depth - depth > Math.max(depth * 0.05, 0.02),
    )
  return ink ? [16, 15, 32, colour[3]!] : colour
}
function native(x: number, y: number, edges: number) {
  const colour = finished(x, y, edges)
  const { owner } = pixel(x, y)
  const alpha = colour[3]! / 255
  y = clamp(y, 0, height - 1)
  const background = smooth(-0.025, 0.42, (y - 0.5) / height)
  return sky.map((c, i) => colour[i]! / 255 + (owner ? 0 : mix(c, horizon[i]!, background) * alpha))
}
function halo(x: number, y: number, edges: number) {
  const sum = [0, 0, 0]
  for (let i = 0; i < 24; i++) {
    const ring = Math.floor(i / 6),
      angle = i * 1.04719755 + ring * 0.4,
      distance = 1.65 + ring * 2.85
    const u = x + distance * Math.cos(angle) - 0.5,
      v = y + distance * Math.sin(angle) - 0.5
    const colour = sum.map((_, channel) => {
      const at = (a: number, b: number) => finished(Math.floor(u) + a, Math.floor(v) + b, edges)[channel]! / 255
      const row = (dy: number) => mix(at(0, dy), at(1, dy), fraction(u))
      return mix(row(0), row(1), fraction(v))
    })
    const weight =
      (1 - ring * 0.21) * smooth(0.58, 0.89, Math.max(...colour)) * smooth(0.16, 0.42, colour[0]! - colour[2]!)
    colour.forEach((value, index) => {
      sum[index]! += value * weight * 0.051
    })
  }
  return sum
}

export function screenReference({ scale, edges, bloom, sharpen = 0 }: (typeof modes)[number]) {
  function composite(x: number, y: number) {
    const u = Math.floor(x - 0.5),
      v = Math.floor(y - 0.5)
    const across = fraction(x - 0.5),
      down = fraction(y - 0.5)
    return sky.map((_, i) => {
      const row = (j: number) => mix(native(u, j, edges)[i]!, native(u + 1, j, edges)[i]!, across)
      return mix(row(v), row(v + 1), down)
    })
  }
  return Array.from({ length: width * height * scale * scale }, (_, index) => {
    const x = ((index % (width * scale)) + 0.5) / scale,
      y = (Math.floor(index / (width * scale)) + 0.5) / scale
    const base = bloom < 0 ? native(Math.floor(x), Math.floor(y), edges) : composite(x, y)
    if (bloom > 0)
      halo(x, y, edges).forEach((value, i) => {
        base[i]! += value * (1 - base[i]!)
      })
    if (sharpen) {
      const sample = (dx: number, dy: number) => pixel(Math.floor(x) + dx, Math.floor(y) + dy).colour
      base.forEach((original, channel) => {
        const centre = sample(0, 0)[channel]! / 255
        const taps = [sample(1, 0), sample(-1, 0), sample(0, 1), sample(0, -1)].map((c) => c[channel]! / 255)
        const weight = -0.18 * sharpen * Math.sqrt(Math.min(centre, ...taps) / Math.max(0.0001, centre, ...taps))
        const sum = taps.reduce((total, tap) => total + tap, 0)
        base[channel] = original + Math.max(0, (centre + weight * sum) / (1 + 4 * weight)) - centre
      })
    }
    const colour = base.map((value) => clamp(value, 0, 1))
    return [...colour.map((c) => Math.round(c * 255)), 255]
  }).flat()
}

// At the centre of this map the nine taps cover columns 1..3 and rows 0..2.
export function finishReference() {
  const visible =
    pixels.filter((point, i) => i % width >= 1 && i % width <= 3 && i < width * 3 && point.depth > 0.5).length / 9
  const power = [0.6, 0.4, 0.3],
    tint = [0.8, 0.7, 0.6]
  const point = power.map((value) => value * 0.9 * 0.75 ** 2)
  const ratio = 0.3 / Math.max(0.3, ...point)
  const lit = point.map(
    (lamp, i) => ([0.08, 0.12, 0.16][i]! * 1.4 + tint[i]! * 0.17 * 0.7 * visible + lamp * ratio * (2 - ratio)) * 0.8,
  )
  const window = lit.map((value, i) => {
    const glint = tint[i]! * 0.17 * visible * 2 + power[i]! * 0.9 * 3 * 0.5 ** 2
    const streak = 0.25 * horizon[i]! * (1 - smooth(0.02, 0.18, 0.15))
    return (mix(value, sky[i]! * 0.85, 0.48) + glint + streak) * [0.74, 0.93, 1][i]!
  })
  const puddle = materialReference([0, 0, 0.01, 0, 0, 0, 0, 0])[5]!
  const wet = lit.map((c, i) => c * (0.65 + 0.35 * smooth(1, 2, 1.4) - 0.18 * puddle) + sky[i]! * 0.36 * puddle)
  return [...window, 0.68, ...wet, 0.68].map((value) => Math.round(255 * Math.min(1, value)))
}
