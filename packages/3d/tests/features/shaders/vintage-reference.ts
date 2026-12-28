import { mix, smooth, fraction } from './vintage-material.ts'
export const lightCases = Array.from({ length: 32 }, (_, i) => [
  i / 12 - 0.6,
  (i % 7) * 0.18 - 0.1,
  i / 21 - 0.8,
  i % 2,
  0.03 + i * 0.043,
  0.6 - i * 0.037,
  0.05 + i * 0.023,
  (i % 11) * 0.1,
])
export function lightReference(values: number[]) {
  const [x, y, z, w, r, g, b, cosine] = values as [number, number, number, number, number, number, number, number]
  const distance = Math.hypot(x, y, z),
    up = Math.max(0, y / distance)
  const falloff = (1 - distance ** 2 / 9) * (w ? smooth(0.4, 0.8, up) : 1)
  const lamp = falloff ** 2 * (0.72 + 0.28 * up) * (1 + 0.33 * 2.1 * falloff) * (0.28 + 0.72 * up)
  const bias = x - 0.00015 - (0.0011 * Math.sqrt(Math.max(0, 1 - cosine ** 2))) / Math.max(cosine, 0.1)
  const contact = (0.5 * Math.max(0, 1 - x * x - (1.4 * z) ** 2) ** 2) / (1 + (y / 0.024) ** 2)
  const depth = 1 - Math.abs(g) - Math.abs(b)
  const bend = (v: number) => v - (v < 0 ? -1 : 1) * Math.max(0, -depth)
  const blend = (bend(b) / Math.hypot(bend(g), bend(b), depth)) * 0.5 + 0.5
  const sky = [0.7, 0.8, 0.9].map(
    (c, i) => c * ([0.27, 0.23, 0.21][i]! + mix([0.76, 0.56, 0.44][i]!, [0.78, 0.87, 1][i]!, blend) * (0.2 + 0.46 * r)),
  )
  const horizon = [0.72, 0.85, 0.98],
    light = [r, g, b]
  const haze = 1 - Math.exp(-0.17 * Math.max(0, distance - 1.5))
  const graded = light.map((value, i) => {
    const cold = value * [0.73, 0.86, 1.24][i]! + [0.012, 0.014, 0.06][i]!
    return mix(w ? mix(cold, value * [1.1, 1.045, 0.88][i]!, smooth(0.065, 0.39, r)) : value, horizon[i]!, haze)
  })
  const peak = Math.max(...graded),
    shoulder = Math.max(0, peak - 0.85)
  const grade = graded.map((c) => c * (1 - shoulder ** 2 / ((0.145 + shoulder) * Math.max(peak, 0.001))))
  const reflected = light.map((c, i) => mix(horizon[i]!, c, smooth(-0.09, 0.32, y)))
  const fresnel = 0.48 + 0.47 * (1 - cosine) ** 4
  const window = light.map((c, i) => {
    const reflection = mix(horizon[i]!, c * 0.85, smooth(-0.17, 0.08, 1.12 * y))
    const result =
      (mix(c, reflection, fresnel) + [0.04, 0.01, 0.03][i]!) *
      (1 - 0.2 * smooth(0.82, 1, Math.max(Math.abs(x), Math.abs(y))))
    const stripe = 1 - smooth(0.02, 0.18, Math.abs(x * Math.sign(cosine) - 0.57 * y + 0.6 * x - 0.15))
    return (result + 0.25 * horizon[i]! * stripe) * [0.74, 0.93, 1][i]!
  })
  return [
    lamp,
    bias,
    contact,
    ...sky,
    0.25 + 0.75 * r,
    ...grade,
    ...reflected,
    ...window,
    Math.min(1, 0.68 * (1 + 2.4 * (fresnel - 0.48))),
  ]
}

export const probes = Float32Array.from({ length: 17 * 4 }, (_, i) => i / 80)
export const figureCases = Array.from({ length: 32 }, (_, i) => [
  0.45 + i / 64,
  (i % 9) / 9,
  0.13 + i / 40,
  (i + 0.25) / 40,
  i / 20 - 0.8,
  0.1 + (i % 7) * 0.17,
  i / 7 - 0.5,
  i / 16,
  i % 2 ? -0.7 : 0.19,
  0.012,
  0.024,
  i % 2,
])
const ground = (place: number, seed: number) => place + 18 * (fraction(seed - place / 18) - 0.5)
const probe = (row: number, i: number) => probes[row * 4 + i]!
export function figureReference(values: number[]) {
  const [a, b, c, d, x, y, z, time, scale, width, height, tip] = values as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ]
  const drop = [
    ground(x, a),
    y + 10 * (fraction(b - y / 10 - time * (0.858 + 0.21 * d)) - 0.5) + 0.15 * tip,
    ground(z, c),
    (0.32 - 0.23 * tip) * smooth(0.45, 1.6, time),
  ]
  const ridge = x * 86 + z * 61 + 1.2 * Math.sin(y * 4 + x * 18)
  const grain = 1 + 0.095 * Math.sin(ridge) + 0.045 * Math.sin(ridge * 2.3 + y * 9)
  const bark = [a, b, c].map((v) => mix(0.25 * a + 0.65 * b + 0.1 * c, v, 0.3) * grain)
  const offset = [0, 1, 2].map((i) => a * probe(2, i) + b * probe(3, i) + c * probe(5, i) + d * probe(7, i))
  const ambient = [0, 1, 2].map(
    (i) =>
      probe(10, i) *
      (probe(x < 0 ? 12 : 11, i) * x * x + probe(y < 0 ? 14 : 13, i) * y * y + probe(z < 0 ? 16 : 15, i) * z * z),
  )
  const aspect = height / width
  const facing = (Math.abs(a * d - b * c) * aspect) / ((a * a + c * c) * aspect ** 2 + b * b + d * d)
  const radius = Math.abs(scale) * (scale < 0 ? mix(0.55, 1, smooth(0.06, 0.35, facing)) : 1)
  const xx = (a * a + c * c) * radius ** 2,
    yy = (b * b + d * d) * radius ** 2,
    xy = (a * b + c * d) * radius ** 2
  const largest = 0.5 * (xx + yy + Math.hypot(xx - yy, 2 * xy))
  const gain = Math.min(1, (0.45 ** 2 - Math.max(width, height) ** 2) / largest)
  const first = Math.sqrt(xx * gain + width ** 2),
    shear = (xy * gain) / first
  const filtered = (xx * gain + width ** 2) * (yy * gain + height ** 2) - (xy * gain) ** 2
  return [
    ...drop,
    ...bark,
    ...offset,
    ...ambient,
    radius,
    first,
    shear,
    Math.sqrt(yy * gain + height ** 2 - shear ** 2),
    (1 - smooth(0.5, 1, x * x + y * y)) * a,
    Math.sqrt(Math.max(0, ((xx * yy - xy * xy) * gain * gain) / filtered)),
  ]
}

// One cell, one roof, one closed door and a wall that slopes up along z.
export const environment = new Float32Array([
  0, 0, 1, 1, 1, 3, 1, 1, 7, 1, 0, 0, 0, 0, 1, 1, 1.5, 0, 0, 0, 2, 0, -1, 0, 2.2, 2, 0, 0, 8, 0, 0, 0, 1, 0, 1, 2, 0, 0,
  1, 3,
])
export const environmentCases = [0, 1].flatMap((enabled) =>
  [-0.5, 0.5, 1.5, 2.5].flatMap((y) => [-0.5, 0.25, 1.25, 3].map((z) => [0, y, z, enabled, 3, y, z, 0])),
)
export function environmentReference(values: number[]) {
  const [, y, z, enabled] = values as [number, number, number, number]
  const roof = z >= 0 && z <= 1 && y < 1.5
  const door = z >= -1 && z <= 0 && y >= 0 && y <= 2
  const wall = z >= 0 && z <= 2 && y >= 0 && y <= 1 + z
  return [Number(enabled && roof), Number(enabled && (door || wall))]
}
