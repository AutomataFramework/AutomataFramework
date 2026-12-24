import { mix, smooth } from './modern-screen.ts'
export const samples = [
  [0, 0.5, 0.2, 0.5, 0, 1, 0],
  [0.04, 0.6, 0, 0.77, 1, 2, -1],
  [0.4, 0.3, 0.85, 0.4, -0.2, 0.4, 1],
  [0.5, 0.5, 0.35, 0.8, 1, -1, 2],
  [0.97, 0.55, 1, 0.93, 0.1, 0.4, 0.8],
]
export function numericReference(values: number[]) {
  const [u, v, metal, rough, a, b, c] = values as [number, number, number, number, number, number, number]
  const px = 2 * u - 1,
    pz = 2 * v - 1
  const fade = smooth(0, 0.22, 2 * Math.min(u, v, 1 - u, 1 - v))
  const position = [px, 0, pz]
  for (const [dx, dz, k, amplitude] of [
    [0.8, 0.6, 6, 0.026],
    [-0.6, 0.8, 11, 0.014],
  ] as const) {
    const phase = k * ((px - 0.15 * 0.32) * dx + (pz - 0.08 * 0.32) * dz) - Math.sqrt(9.81 * k) * 0.32
    const wave = [dx * Math.cos(phase), Math.sin(phase), dz * Math.cos(phase)]
    for (const [index, value] of wave.entries()) position[index]! += value * amplitude * fade
  }
  const length = Math.hypot(a, b, c),
    x = a / length,
    y = b / length,
    z = c / length
  const ambient = [0.04, 0.02, 0.03].map((scale, i) => {
    const first = 0.28209479 * 11 + 0.48860251 * (12 * y + 13 * z + 14 * x)
    const second = 1.09254843 * (15 * x * y + 16 * y * z + 19 * x * z) + 0.31539156 * 18 * (3 * z * z - 1)
    const equator = 0.54627422 * [0.3, 2, 2][i]! * (x * x - y * y)
    return 0.1 + 0.48 * Math.max(0, (first + second) * scale + equator)
  })
  const hz = 0.6 + Math.sqrt(1.25)
  const cosine = (-0.5 * x + 0.8 * y + hz * z) / Math.hypot(0.5, 0.8, hz)
  const progress = Math.sqrt((rough - 0.05) / 0.95),
    width = 0.145 + 0.32 * progress
  const lobe = (Math.exp((cosine - 1) / (width * width)) * (0.04 - 0.024 * progress)) / width ** 2
  const fog = ambient.map((light, i) => {
    const base = light * mix([0.6, 0.4, 0.3][i]!, 0.04, metal)
    return mix([0.18, 0.32, 0.24][i]!, base, Math.exp(-0.21 * Math.SQRT2 * Math.exp(-0.45)))
  })
  return [...position, ...ambient, lobe, ...fog]
}
