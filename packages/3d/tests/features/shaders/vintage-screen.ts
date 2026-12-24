import { materialReference, fraction, mix, smooth } from './vintage-material.ts'

export const modes = [
  { scale: 1, hybrid: false, bloom: 0, edges: 0, sharpen: 0.7 },
  { scale: 1, hybrid: false, bloom: -1, edges: 1 },
  { scale: 2, hybrid: false, bloom: 0, edges: 0 },
  { scale: 3, hybrid: true, bloom: 0, edges: 1 },
  { scale: 8, hybrid: true, bloom: 1, edges: 1 },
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

function modulation(base: number[], x: number, y: number, pitch: number) {
  const phase = (value: number) => 6.2831853 * fraction(value / Math.max(3, pitch) - 0.5)
  const a = Math.cos(phase(x)),
    b = Math.cos(phase(y)),
    fine = smooth(4.35, 7.4, pitch)
  const opening = (c: number) =>
    c - 0.47 * fine * (2 * c * c - 1) + 0.17 * smooth(6.4, 9.1, pitch) * c * (4 * c * c - 3)
  const luma = 0.25 * base[0]! + 0.65 * base[1]! + 0.1 * base[2]!
  const mask = 0.09 * opening(a) + 0.14 * (1.52 - 1.21 * smooth(0.08, 0.93, luma)) * opening(b)
  const wing = 0.866 * Math.sin(phase(x)) * (1 - 0.45 * fine * a)
  return base.map((value, i) => {
    const stripes = [-0.5 * a - wing, a, -0.5 * a + wing]
    const high = mask + 0.13 * stripes[i]! * smooth(2.8, 6.1, pitch)
    return value + mix(0.065 * a + 0.17 * b, high, smooth(2.15, 3.6, pitch)) * value * (1 - value)
  })
}
const pixel = (x: number, y: number) =>
  pixels[Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))]!
function native(x: number, y: number, edges: number) {
  x = Math.min(width - 1, Math.max(0, x))
  y = Math.min(height - 1, Math.max(0, y))
  const { colour, depth, owner } = pixel(x, y)
  const alpha = colour[3]! / 255
  const outline =
    edges &&
    owner &&
    [pixel(x + 1, y), pixel(x - 1, y), pixel(x, y + 1), pixel(x, y - 1)].some((next) =>
      alpha ? next.depth > depth + Math.max(0.0002, 0.12 * (1 - depth)) : next.owner !== owner,
    )
  const background = smooth(-0.025, 0.42, (y - 0.5) / height)
  return sky.map(
    (c, i) => (colour[i]! / 255 + (owner ? 0 : mix(c, horizon[i]!, background) * alpha)) * (outline ? 0.65 : 1),
  )
}
function halo(x: number, y: number) {
  const sum = [0, 0, 0]
  for (let i = 0; i < 24; i++) {
    const ring = Math.floor(i / 6),
      angle = i * 1.04719755 + ring * 0.4,
      distance = 1.65 + ring * 2.85
    const u = x + distance * Math.cos(angle) - 0.5,
      v = y + distance * Math.sin(angle) - 0.5
    const colour = sum.map((_, channel) => {
      const at = (a: number, b: number) => pixel(Math.floor(u) + a, Math.floor(v) + b).colour[channel]! / 255
      const row = (dy: number) => mix(at(0, dy), at(1, dy), fraction(u))
      return mix(row(0), row(1), fraction(v))
    })
    const weight = (1 - ring * 0.21) * smooth(0.58, 0.89, colour[0]!) * smooth(0.16, 0.42, colour[0]! - colour[2]!)
    colour.forEach((value, index) => {
      sum[index]! += value * weight * 0.051
    })
  }
  return sum
}

export function screenReference({ scale, edges, bloom, hybrid, sharpen = 0 }: (typeof modes)[number]) {
  const transition = (t: number, edge: number) =>
    hybrid ? mix(t, smooth(edge, 1 - edge, t), smooth(0.76, 2.55, scale)) : t
  function composite(x: number, y: number) {
    const u = Math.floor(x - 0.5),
      v = Math.floor(y - 0.5)
    const across = transition(fraction(x - 0.5), 0.15),
      down = transition(fraction(y - 0.5), 0.19)
    return sky.map((_, i) => {
      const row = (j: number) => mix(native(u, j, edges)[i]!, native(u + 1, j, edges)[i]!, across)
      return mix(row(v), row(v + 1), down)
    })
  }
  return Array.from({ length: width * height * scale * scale }, (_, index) => {
    const x = ((index % (width * scale)) + 0.5) / scale,
      y = (Math.floor(index / (width * scale)) + 0.5) / scale
    const base = bloom < 0 ? native(Math.floor(x), Math.floor(y), edges) : composite(x, y)
    if (hybrid) {
      const field = Math.max(Math.abs((x * 2) / width - 1), Math.abs((y * 2) / height - 1))
      const rim = 0.16 * smooth(0.51, 1, field) * smooth(1.9, 4.5, scale)
      base[0] = mix(base[0]!, composite(x - 0.3, y)[0]!, rim)
      base[2] = mix(base[2]!, composite(x + 0.3, y)[2]!, rim)
    }
    if (bloom > 0)
      halo(x, y).forEach((value, i) => {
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
    const toned = base.map((value) => Math.min(1, Math.max(0, value)))
    const colour = hybrid ? modulation(toned, x * scale, y * scale, scale) : toned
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
