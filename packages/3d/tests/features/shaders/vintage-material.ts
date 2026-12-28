export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function smooth(a: number, b: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const fraction = (x: number) => x - Math.floor(x)
function hash(x: number, y: number) {
  let value = Math.imul(Math.floor(x), 1597334677) + Math.imul(Math.floor(y), 3812015801)
  value = Math.imul(value ^ (value >>> 16), 2246822519)
  return ((value ^ (value >>> 13)) & 65535) / 65535
}
function noise(x: number, y: number) {
  const row = (v: number) => mix(hash(x, v), hash(x + 1, v), smooth(0, 1, fraction(x)))
  return mix(row(y), row(y + 1), smooth(0, 1, fraction(y)))
}

export const materialCases = Array.from({ length: 80 }, (_, index) => {
  return [index * 0.0471 - 0.85, index * 0.0834 - 1.21, [0.003, 0.017, 0.045, 0.14][index % 4]!, index % 3]
})

export function materialReference(values: number[]) {
  const [u, v, pixel, wear] = values as [number, number, number, number]
  const limit = (period: number) => smooth(0, 1, 1.6 - (3.2 * pixel) / period)
  const octave = (scale: number) => mix(0.5, noise(u * scale, v * scale), limit(1 / scale))
  const grime = 0.65 * octave(1.65) + 0.35 * octave(6)
  const dirt = wear * (0.52 - grime) * 0.47
  const worn = [0.7, 0.5, 0.2].map((value, i) => value * (1 - dirt) - [0.03, 0.01, 0][i]! * wear)
  const x = 0.8 * u - 0.6 * v,
    y = 0.6 * u + 0.8 * v
  const puddle = smooth(
    0.49,
    0.555,
    0.58 * noise(0.42 * u + 3.1, 0.42 * v - 1.7) +
      0.28 * noise(0.95 * x + 11.3, 0.95 * y + 5.9) * limit(1.1) +
      0.14 * noise(2.1 * y - 7.4, -2.1 * x + 13.2) * limit(0.5),
  )
  const step = Math.max(0.008, 0.65 * pixel),
    gain = 0.52 * limit(0.18)
  const slope = (across: number, down: number) =>
    0.38 * gain * (noise((u + across) * 11, (v + down) * 11) - noise((u - across) * 11, (v - down) * 11))
  const normal = [-slope(step, 0), 1, slope(0, step)]
  return [hash(u, v), noise(u, v), limit(0.18), puddle, ...normal.map((n) => n / Math.hypot(...normal)), ...worn]
}
