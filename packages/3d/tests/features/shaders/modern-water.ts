import { at, clamp, depths, grey, mix, sample, smooth } from './modern-screen.ts'

type Vector = [number, number, number]
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = ([x, y, z]: Vector, [a, b, c]: Vector): Vector => [y * c - z * b, z * a - x * c, x * b - y * a]
const unit = (v: Vector): Vector => [v[0] / Math.hypot(...v), v[1] / Math.hypot(...v), v[2] / Math.hypot(...v)]
const point = (x: number, y: number, depth: number): Vector => [(x - 1.5) / 8, 1 - depth, (y - 1.5) / 8]
const bytes = (values: number[]) => values.map((v) => Math.round(255 * clamp(v)))

function visibility(x: number, y: number) {
  const depth = at(x, y, depths)
  if (depth === 1) return [255, 255, 0, 255]
  const [px, , pz] = point(x, y, depth)
  const eye: Vector = [-px, depth, -pz]
  const distance = Math.hypot(...eye)
  if (x === 0 && y === 0) return bytes([1, 1, distance, 1])
  const view = unit(eye)
  let sum = 0
  for (let slice = 0; slice < 3; slice++) {
    const angle = (slice + ((x * 0.75487767 + y * 0.56984029) % 1)) * 1.04719755
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const axis = unit(cross(view, [dx, 0, dy])),
      tangent = cross(axis, view)
    const projected: Vector = [-axis[0] * axis[1], 1 - axis[1] ** 2, -axis[2] * axis[1]]
    const length = Math.max(0.0001, Math.hypot(...projected))
    const cosine = clamp(dot(projected, view) / length, -1, 1)
    const tilt = Math.sign(dot(projected, tangent)) * Math.acos(cosine)
    for (const side of [-1, 1]) {
      let horizon = -1
      for (let tap = 1; tap <= 4; tap++) {
        const u = x + 0.5 + (side * dx * tap * tap) / 4,
          v = y + 0.5 + (side * dy * tap * tap) / 4
        if (u <= 0 || u >= 4 || v <= 0 || v >= 4) continue
        const a = Math.floor(u),
          b = Math.floor(v)
        const delta: Vector = [(a - x) / 8, depth - at(a, b, depths), (b - y) / 8]
        const range = Math.hypot(...delta),
          rise = dot(delta, view)
        if (range > 0.002 && Math.abs(rise) < 0.68) {
          const fade = Math.max(smooth(0.16, 0.68, range), smooth(0.42, 1.1, (tap * tap) / 16))
          horizon = Math.max(horizon, mix(rise / range, -1, fade))
        }
      }
      const h = side * Math.min(Math.acos(clamp(horizon, -1, 1)), side * tilt + 1.570796)
      sum += (length * (cosine + 2 * h * Math.sin(tilt) - Math.cos(2 * h - tilt))) / 4
    }
  }
  return bytes([sum / 3, 1, distance, 1])
}
const time = 0.32
function waves(x: number, z: number, count: number): Vector {
  let a = 0,
    b = 0,
    c = 0
  for (let i = 0; i < count; i++) {
    const dx = Math.cos(0.64 + i * 1.73),
      dz = Math.sin(0.64 + i * 1.73),
      k = 6 + 5 * i
    const phase = k * (dx * (x - 0.15 * time) + dz * (z - 0.08 * time)) - Math.sqrt(9.81 * k) * time
    a += (0.155 * dx * Math.cos(phase)) / k
    b += (0.155 * Math.sin(phase)) / k
    c += (0.155 * dz * Math.cos(phase)) / k
  }
  return [a, b, c]
}
function aces(light: number) {
  return Math.sqrt(clamp((light * (2.51 * light + 0.03)) / (light * (2.43 * light + 0.59) + 0.14)))
}

// Invert the reference curve numerically, independently of the shader's quadratic solution.
function sceneLight(value: number) {
  let low = 0,
    high = 8
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2
    if (aces(middle) < value) low = middle
    else high = middle
  }
  return high
}

function water(x: number, y: number, caustics: boolean, exposure?: number) {
  const count = caustics ? 6 : 4
  const depth = at(x, y, depths)
  const [dx, , dz] = point(x, y, depth)
  const flatX = dx * 1.44,
    flatZ = dz * 1.44
  const shift = waves(flatX, flatZ, count)
  const sx = flatX - shift[0],
    sz = flatZ - shift[2]
  const wave = waves(sx, sz, count)
  const level = 0.28 + wave[1]
  if (1 - depth > level) return grey(at(x, y))
  const px = dx * 2 * (1 - level),
    pz = dz * 2 * (1 - level)
  const n = unit([wave[1] - waves(sx + 0.012, sz, count)[1], 0.012, wave[1] - waves(sx, sz + 0.012, count)[1]])
  const range = Math.hypot(px, level - 1, pz)
  const thickness = Math.min(Math.hypot(dx, depth, dz) - range, 0.3)
  const offset = Math.min(0.06, thickness * 0.22)
  const u = clamp(x + 0.5 + n[0] * offset * 4, 0, 4),
    v = clamp(y + 0.5 + n[2] * offset * 4, 0, 4)
  const behind = 1 - at(Math.floor(u), Math.floor(v), depths)
  const sampleValue = (behind < level ? sample(u - 0.5, v - 0.5) : at(x, y)) / 255
  const bottom = exposure ? sceneLight(sampleValue) / exposure : sampleValue
  const a = ((u - 2) / 8) * 17 + wave[0] * 28 + time,
    b = ((v - 2) / 8) * 17 + wave[2] * 28 + time
  const focus = Math.abs(Math.sin(a + Math.sin(b)) + Math.cos(b + 0.4 * Math.sin(a)))
  const foam = 1 - smooth(0.025, 0.12, thickness + 0.016 * Math.sin(54 * px + 40 * pz + time))
  const view = unit([-dx, 0.5, -dz])
  const fresnel = 0.025 + 0.85 * (1 - clamp(dot(n, view))) ** 5
  const absorb = 1 - Math.exp(-5 * thickness)
  const gleam = Math.max(0, -view[1] + 2 * dot(n, view) * n[1]) ** 68
  const h = (level - 1) * 0.45
  const fog = Math.exp((-0.21 * range * Math.exp(-0.45) * (1 - Math.exp(-h))) / h)
  return bytes([
    ...[0.7, 0.5, 0.3].map((sun, i) => {
      const diffuse = [0.14, 0.2, 0.27][i]! + sun
      const tint = mix([0.09, 0.57, 0.53][i]!, [0.005, 0.09, 0.18][i]!, absorb)
      const light = caustics ? sun * [0.36, 0.94, 0.83][i]! * Math.exp(-12 * focus - 2 * thickness) : 0
      const colour = mix(bottom + light, tint * diffuse, absorb)
      const reflected = mix(colour, [0.46, 0.71, 0.94][i]! * diffuse, fresnel) + sun * gleam * 5
      const fogged = mix([0.18, 0.32, 0.24][i]!, mix(reflected, 0.92 * diffuse, foam), fog)
      return exposure ? aces(fogged * exposure) : fogged
    }),
    1,
  ])
}
const pixels = (read: (x: number, y: number) => number[]) => depths.flatMap((_, i) => read(i % 4, Math.floor(i / 4)))
export function surfaceReference() {
  return {
    ao: pixels(visibility),
    water: pixels((x, y) => water(x, y, false)),
    caustics: pixels((x, y) => water(x, y, true)),
  }
}

export const screenWaterReference = (exposure: number) => pixels((x, y) => water(x, y, false, exposure))
