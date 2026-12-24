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
  const id = index % 20
  return [
    index * 0.0471 - 0.85,
    index * 0.0834 - 1.21,
    [0.003, 0.017, 0.045, 0.14][index % 4]!,
    id,
    0.37,
    0.52,
    id === 5 ? 0.41 : 0,
    id === 9 ? 1 : 0,
  ]
})

function cobble(x: number, y: number, pixel: number, colour: number[]) {
  const cells = []
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const u = Math.floor(x) + i,
        v = Math.floor(y) + j,
        seed = hash(u, v)
      cells.push({ seed, gap: Math.hypot(x - u - 0.22 - 0.56 * seed, y - v - 0.22 - 0.56 * fraction(seed * 31)) })
    }
  cells.sort((a, b) => a.gap - b.gap)
  const nearest = cells[0]!,
    second = cells[1]!.gap,
    third = cells[2]!.gap
  const edge = second - nearest.gap - 0.1 * Math.max(0, 1 - 3 * (third - second)) ** 2
  const crown = smooth(0.012, 0.135 + Math.min(0.07, pixel * 1.5), edge)
  return colour.map((value, i) =>
    mix(i === 1 ? 0.205 : 0.2, value * (0.96 + 0.27 * nearest.seed - 0.32 * nearest.gap), crown),
  )
}

export function materialReference(values: number[]) {
  const [u, v, pixel, id, rough, bump, emission, texture] = values as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ]
  const limit = (period: number) => smooth(0, 1, 1.6 - (3.2 * pixel) / period)
  function stripe(x: number, period: number) {
    const width = 0.012 / period,
      span = Math.max(0.0001, pixel / period)
    const integral = (t: number) => Math.floor(t) * width + Math.min(fraction(t), width)
    const end = x + 0.5 * (width + span)
    return (integral(end) - integral(end - span)) / span
  }
  let pattern = 1
  if (id === 10 || id === 13) {
    const size = id === 10 ? 1.4 : 0.36
    pattern -= 0.28 * Math.max(stripe(u / size, size), stripe(v / size, size)) * limit(size)
  }
  if (id === 15) pattern += 0.11 * Math.cos(v * 62.83185) * limit(0.1)
  if (id === 16 || id === 17) pattern += 0.09 * Math.sin(u * 180) * Math.sin(v * 180) * limit(0.034)
  if (id === 11 || id === 12) pattern += 0.22 * (noise(u * 11, v * 11) - 0.5) * limit(0.09)
  const light = [0.82, 0.53, 1.23],
    pigment = [0.7, 0.5, 0.2]
  function surface() {
    if (emission) {
      const core = 1 - smooth(0, 1.6, u * u + v * v)
      const lit = pigment.map((c, i) => c * (light[i]! * bump + emission) * mix(1, [1, 1.12, 1.18][i]!, core))
      return lit.map((c) => (c / Math.max(1, ...lit)) * mix(0.89, 1, core))
    }
    if (texture) return pigment.map((c, i) => c * light[i]!)
    const grime = 0.65 * noise(u * 1.65, v * 1.65) + 0.35 * noise(u * 6, v * 6)
    const grain = (noise(u * 62, v * 62) - 0.5) * limit(1 / 62)
    let colour = pigment.map((c) => c * pattern)
    if (id === 2) colour = cobble((u + grime * 0.012) / 0.265, (v + grain * 0.012) / 0.215, pixel, colour)
    let relief = 0.25 * grain
    if ([0, 3, 7, 8].includes(id)) {
      const width = id === 0 ? 0.44 : id === 3 ? 0.18 : 0.65,
        height = id === 0 ? 0.14 : id === 3 ? 1.9 : 0.34
      const y = (v + grain * 0.004) / height,
        x = (u + grime * 0.014) / width + 0.5 * fraction(Math.floor(y) * 0.5)
      const seam = Math.min((0.5 - Math.abs(fraction(x) - 0.5)) * width, (0.5 - Math.abs(fraction(y) - 0.5)) * height)
      const detail = limit(Math.min(width, height)),
        joint = Math.max(stripe(x, width), stripe(y, height)) * detail
      relief += 0.55 * detail * (smooth(0, 0.023, seam) - 0.82)
      colour = colour.map((c, i) => {
        const block = c * (1 + (hash(x, y) - 0.5) * 0.26 * detail)
        return mix(block, id === 0 ? [0.64, 0.56, 0.45][i]! : block * 0.62, joint * 0.76)
      })
    }
    if (id === 3)
      colour = colour.map((c) => c * (0.96 + limit(1 / 73) * 0.42 * (noise(u * 73 + grime * 4, v * 3) - 0.5)))
    let shine = (1 - rough) * smooth(0.6, 1, grime) * 0.16
    if ([4, 7, 14, 18, 19].includes(id)) shine += (1 - rough) * (0.04 + 0.26 * 0.2 + 0.065 * noise(4 * u, 24 * v))
    return colour.map(
      (c, i) =>
        (c * (1 + 0.16 * grain + relief * bump - 0.3 * (0.52 - grime) * 0.47) - [0.03, 0.01, 0][i]! * 0.3 + shine) *
        light[i]!,
    )
  }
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
    gain = emission || texture ? 0 : bump * limit(0.18)
  const slope = (across: number, down: number) =>
    0.38 * gain * (noise((u + across) * 11, (v + down) * 11) - noise((u - across) * 11, (v - down) * 11))
  const normal = [-slope(step, 0), 1, slope(0, step)]
  return [
    hash(u, v),
    noise(u, v),
    limit(0.18),
    stripe(u, 0.36),
    pattern,
    puddle,
    ...normal.map((n) => n / Math.hypot(...normal)),
    ...surface(),
  ]
}
