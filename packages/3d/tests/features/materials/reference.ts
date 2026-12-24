import { directionalEnergy3D } from '../../../src/modern/sky/energy.ts'
const rough = 0.7,
  metal = 0.1
const table = directionalEnergy3D(rough)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function energy(view: number, channel: number) {
  const index = Math.min(19, view * 19)
  const start = Math.floor(index) * 2 + channel
  return mix(table[start]!, table[Math.min(start + 2, 38 + channel)]!, index % 1)
}

/** Unit sphere at the origin. The eye is at (0,0,2) and the sun points along (0.6,0,0.8). */
function sample(x: number, y: number, physical: boolean) {
  const z = Math.sqrt(1 - x * x - y * y)
  const distance = Math.hypot(x, y, 2 - z)
  const nl = Math.max(0, 0.6 * x + 0.8 * z)
  const nv = Math.max(0.001, (2 * z - 1) / distance)
  const hx = 0.6 - x / distance,
    hy = -y / distance,
    hz = 0.8 + (2 - z) / distance
  const half = Math.hypot(hx, hy, hz)
  const nh = Math.max(0, (x * hx + y * hy + z * hz) / half)
  const vh = (-x * hx - y * hy + (2 - z) * hz) / (distance * half)
  const alpha = rough ** 4
  const mask = (c: number) => Math.sqrt(c * c * (1 - alpha) + alpha)
  const visibility = 0.5 / Math.max(0.00001, nl * mask(nv) + nv * mask(nl))
  const k = nh * nh * (alpha - 1) + 1
  return [64 / 255, 128 / 255, 1].map((base) => {
    const f0 = mix(0.04, base, metal)
    const loss = 1 - energy(nv, 0)
    const multiple = (f0 * f0 * loss) / (1 - (1 - f0) * loss)
    const reflected = f0 * (1 - loss) + (1 - f0) * energy(nv, 1) + multiple
    const diffuse = Math.max(0, 1 - reflected) * (1 - metal) * base
    const single = ((f0 + (1 - f0) * (1 - vh) ** 5) * alpha * visibility) / (k * k)
    const shade = physical ? diffuse + single + multiple : base
    return Math.round(255 * Math.min(1, base * 0.12 + shade * nl * 0.65))
  })
}
export function sphereError(pixels: number[], physical: boolean) {
  const size = Math.sqrt(pixels.length / 4)
  let maximum = 0,
    count = 0
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      const x = ((column + 0.5) * 2) / size - 1,
        y = 1 - ((row + 0.5) * 2) / size
      const radius = Math.hypot(x, y)
      const offset = (row * size + column) * 4
      if (radius > 1) {
        if (pixels[offset + 3] !== 0) throw Error('Outside the sphere')
        continue
      }
      count++
      const expected = sample(x, y, physical)
      for (const [index, byte] of [...expected, 255].entries())
        maximum = Math.max(maximum, Math.abs(pixels[offset + index]! - byte))
    }
  return { maximum, count }
}
