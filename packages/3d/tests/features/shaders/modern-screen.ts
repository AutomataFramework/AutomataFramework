export const width = 4,
  height = 4
export const shades = [40, 48, 192, 200, 48, 64, 200, 216, 56, 64, 208, 224, 72, 80, 120, 232]
export const depths = [0.8, 0.86, 0.81, 0.8, 0.89, 0.62, 0.73, 0.8, 0.8, 0.85, 0.86, 1, 0.8, 0.8, 0.8, 0.8]
export const distances = depths.map((depth) => (depth === 1 ? 0 : depth))
export const roughness = shades.map((_, i) => (i === 0 ? 0 : 0.7))
export const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
export const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function filmData() {
  const film = new Float32Array(64)
  film.set([
    1,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    0,
    0,
    -1,
    0.32,
    0.7,
    0,
    0.18,
    0.32,
    0.24,
    0.21,
    0.45,
    1,
    width,
    height,
    0,
    1,
    0,
    0.28,
  ])
  film.set([4, 0, 0, 0, 0, 0, -1, 0, 0, -4, 0, 0, 0, 0, 1, 1], 32)
  film.set([-0.6, -0.6, 0.6, 0.6, 0.15, 0.08, 0.3, 1, 0.01, -0.02, 1, 0.32, 0.3], 48)
  return film
}
export const at = (x: number, y: number, values = shades) => values[clamp(x, 0, 3) + 4 * clamp(y, 0, 3)]!
export function sample(x: number, y: number, values = shades) {
  const a = Math.floor(x),
    b = Math.floor(y)
  const row = (j: number) => mix(at(a, j, values), at(a + 1, j, values), x - a)
  return mix(row(b), row(b + 1), y - b)
}
function edge(x: number, y: number) {
  const centre = at(x, y)
  const nw = at(x - 1, y - 1),
    ne = at(x + 1, y - 1),
    sw = at(x - 1, y + 1),
    se = at(x + 1, y + 1)
  const low = Math.min(centre, nw, ne, sw, se),
    high = Math.max(centre, nw, ne, sw, se)
  if (high - low < Math.max(0.04 * 255, 0.12 * high)) return centre
  const dx = sw + se - nw - ne,
    dy = nw + sw - ne - se
  const scale = Math.min(Math.abs(dx), Math.abs(dy)) + Math.max(0.008 * 255, (nw + ne + sw + se) * 0.03)
  const read = (t: number) => sample(x + clamp(dx / scale, -8, 8) * t, y + clamp(dy / scale, -8, 8) * t)
  const inner = (read(-1 / 6) + read(1 / 6)) * 0.5
  const outer = inner * 0.5 + (read(-0.5) + read(0.5)) * 0.25
  return (centre + (outer < low || outer > high ? inner : outer)) * 0.5
}
function temporal(x: number, y: number) {
  const centre = at(x, y)
  if (!x) return centre
  const grid = Array.from({ length: 9 }, (_, i) => at(x + (i % 3) - 1, y + Math.floor(i / 3) - 1))
  const mean = grid.reduce((a, b) => a + b) / 9
  const spread = 1.25 * Math.sqrt(Math.max(0, grid.reduce((a, b) => a + b * b, 0) / 9 - mean * mean))
  const last = clamp(180, Math.min(centre, mean - spread), Math.max(centre, mean + spread))
  return mix(centre, last, 0.87 * Math.exp(-3))
}
export function down(x: number, y: number) {
  const corners = sample(x - 1, y - 1) + sample(x - 1, y + 1) + sample(x + 1, y - 1) + sample(x + 1, y + 1)
  return (sample(x, y) * 4 + corners) / 8
}
function up(x: number, y: number) {
  const corners =
    sample(x - 0.5, y - 0.5) + sample(x - 0.5, y + 0.5) + sample(x + 0.5, y - 0.5) + sample(x + 0.5, y + 0.5)
  const sides = at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)
  return mix(60, (at(x, y) * 4 + corners * 2 + sides) / 16, 0.84)
}
function composite(x: number, y: number, manual: boolean) {
  const neighbours = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)],
    centre = at(x, y)
  const weight = -0.7 * 0.18 * Math.sqrt(Math.min(centre, ...neighbours) / Math.max(centre, ...neighbours))
  const detail = (centre + weight * neighbours.reduce((a, b) => a + b)) / (1 + weight * 4)
  return (Math.max(0, detail) + 60 * 0.32) * (manual ? 1 : 128 / 255)
}
function blur(x: number, y: number, vertical: boolean) {
  let sum = 0,
    mass = 0
  for (let i = -3; i <= 3; i++) {
    const a = x + (vertical ? 0 : i),
      b = y + (vertical ? i : 0)
    const delta = Math.abs(at(a, b, distances) - at(x, y, distances))
    if (delta >= 0.68) continue
    const weight = Math.exp(-0.24 * i * i - delta * 18)
    sum += weight * at(a, b)
    mass += weight
  }
  return [sum / mass, 255, at(x, y, distances) * 255, 255]
}
export const grey = (v: number) => [v, v, v, 255]
function reduction() {
  let sum = 0
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) sum += Math.log2(sample((x + 0.5) / 4 - 0.5, (y + 0.5) / 4 - 0.5) / 255)
  return 255 * clamp(0.18 / 2 ** (sum / 256), 0.25, 4)
}
const pixels = (read: (x: number, y: number) => number[]) =>
  shades.flatMap((_, i) => read(i % 4, Math.floor(i / 4))).map((v) => Math.round(clamp(v, 0, 255)))
export function screenReference() {
  return {
    copy: pixels((x, y) => grey(at(x, y))),
    occluded: pixels((x, y) =>
      grey(at(x, y, distances) > 0 && at(x, y, roughness) > 0 ? at(x, y) ** 2 / 255 : at(x, y)),
    ),
    temporal: pixels((x, y) => grey(temporal(x, y))),
    present: pixels((x, y) => grey(edge(x, y))),
    horizontal: pixels((x, y) => blur(x, y, false)),
    vertical: pixels((x, y) => blur(x, y, true)),
    down: pixels((x, y) => grey(down(x, y))),
    prefilter: pixels((x, y) => {
      const rgb = (down(x, y) * 2) / 255
      return grey((255 * rgb * smooth(0.8, 1.65, rgb)) / (1 + rgb / 1.6))
    }),
    up: pixels((x, y) => grey(up(x, y))),
    composite: pixels((x, y) => grey(composite(x, y, false))),
    manual: pixels((x, y) => grey(composite(x, y, true))),
    histogram: pixels((x, y) => grey(composite(x, y, true) * 0.75)),
    exposure: Array(4).fill(Math.round(reduction())) as number[],
  }
}
