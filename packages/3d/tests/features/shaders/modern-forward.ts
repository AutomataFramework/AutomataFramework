import { clamp, mix, smooth } from './modern-screen.ts'

const sun = [0.55, 0.4, 0.3]
const bulb = [0.18, 0.13, 0.09]
const haze = [0.18, 0.32, 0.24]
const pigment = [180, 160, 140]
const sky = [64, 80, 96].map((v) => 4 * (v / 255) ** 2)
const studio = 0.6 / Math.sqrt(1.25)
function material(channel: number, power: number, hdr: boolean) {
  const base = ([0.8, 0.6, 0.4][channel]! * pigment[channel]!) / 255
  const metal = 0.35,
    rough = 0.6
  const f0 = mix(0.04, base, metal)
  const multiple = (f0 * f0 * 0.2) / (1 - (1 - f0) * 0.2)
  const reflected = f0 * 0.8 + (1 - f0) * 0.05 + multiple
  const diffuse = (1 - reflected) * (1 - metal) * base
  // In this view the normal faces the eye. The half-vector cosine is sqrt((1+nl)/2).
  function direct(nl: number) {
    const nh = Math.sqrt((1 + nl) / 2)
    const fresnel = f0 + (1 - f0) * (1 - nh) ** 5
    const a = rough ** 4,
      k = nh * nh * (a - 1) + 1
    const visibility = 0.5 / (nl + Math.sqrt(nl * nl * (1 - a) + a))
    return nl * (diffuse + (fresnel * a * visibility) / (k * k) + multiple)
  }
  const ao = power === 0 ? 1 : 0.09 + 0.65 * (0.55 + 0.12 * 0.1)
  const ambient = power === 3 ? [0.65, 0, 0.1][channel]! : ((([20, 32, 40][channel]! / 255) * 128) / 255) * 8 * ao
  const crease = smooth(0.026, hdr ? 0.06 : 0.1, 0.05)
  const prior = 112 / 255
  const specular = sky[channel]! * reflected * (hdr ? clamp((1 + prior) ** (2 ** (-16 * rough - 1)) - 1 + prior) : 1)
  let lit = (ambient + 0.65 * sky[channel]!) * diffuse + specular * 0.65 * clamp(ao + rough)
  if (power === 0 || power === 3) {
    const bounce = ambient + Math.max(0, 0.12 - 0.5 * ambient)
    lit = (bounce * 0.8 + 0.3 * [0.81, 0.835, 0.895][channel]!) * diffuse + specular * metal * 0.65
  }
  if (power === 2) lit = base * (0.24 + 0.6 * studio) * 0.8 + specular * 0.4
  else lit += crease * sun[channel]! * 0.5 * direct(0.8)
  const lamp = mix(base * (1 - metal), direct(1), 0.72)
  lit += (bulb[channel]! * lamp * (1 - 1.2 ** 2 / 4) ** 2 * 0.72) / (0.48 + 1.2 ** 2)
  if (power === 4) lit = (ambient * mix(base, f0, metal) + direct(studio)) * 0.8
  lit *= 0.72 + 0.28 * crease
  if (power === 2) {
    const progress = Math.sqrt((rough - 0.05) / 0.95),
      width = 0.145 + 0.32 * progress
    lit += ((Math.exp((Math.sqrt((1 + studio) / 2) - 1) / width ** 2) * (0.04 - 0.024 * progress)) / width ** 2) * 0.8
  }
  return power === 3 ? lit * 0.05 + base * 0.7 : lit
}

function figure(channel: number, splat: boolean) {
  const base = [0.6, 0.35, 0.15][channel]! * (splat ? 1 : pigment[channel]! / 255)
  const ambient = 0.1 + 0.48 * 0.28209479 * [0.3, 0.2, 0.1][channel]!
  const hemi = 0.3 * (splat ? [0.74, 0.67, 0.61] : [0.81, 0.835, 0.895])[channel]!
  const rim = [0.02, 0.03, 0.04][channel]! * (splat ? 1.024 : 0.024)
  const sunlight = splat ? 0 : sun[channel]! * 0.5 * 0.8 * 0.45
  const transmission = splat ? 0.4 * 0.2 * 0.8 + 0.32 * 0.8 : 0
  const lamp = (bulb[channel]! * (splat ? 0.28 : 1) * 0.75 ** 2 * 0.72) / 1.48
  return base * (ambient * 0.8 + hemi + 0.024 * sky[channel]! + sunlight + transmission + lamp) + rim
}

const slope = (x: number, z: number, k: number, a: number) => {
  const phase = k * (-0.15 * x - 0.08 * z) * 0.32 - Math.sqrt(9.81 * k) * 0.32
  return (k * a * Math.cos(phase)) / (1 - k * a * Math.sin(phase))
}
function pond(channel: number) {
  const first = slope(0.8, 0.6, 6, 0.026),
    second = slope(-0.6, 0.8, 11, 0.014)
  const x = 0.8 * first - 0.6 * second,
    z = 0.6 * first + 0.8 * second
  const cosine = 1 / Math.hypot(x, 1, z)
  const fresnel = 0.04 + 0.8 * (1 - cosine) ** 5
  const water = mix([0.15, 0.53, 0.51][channel]!, [0.01, 0.13, 0.21][channel]!, 1 - Math.exp(-0.9))
  const glint = Math.max(0, 2 * (0.6 * x - 0.8 * z) * cosine ** 2) ** 108
  return (
    mix(water, [0.46, 0.71, 0.94][channel]!, fresnel) * [0.14, 0.2, 0.27][channel]! + sun[channel]! * 0.5 * glint * 3
  )
}

export function forwardReference(api: string) {
  const depth = (value: number) => Math.round(255 * (api === 'webgpu' ? value : 0.5 + 0.5 * value))
  const results: Record<string, number[]> = {}
  const labels = [1, 2, 0, 255]
  for (const name of ['scene', 'mesh', 'splat', 'pond']) {
    const person = name === 'mesh' || name === 'splat'
    const range = person ? 1.8 : 2
    const optical = name === 'pond' ? (0.21 * 2 * Math.exp(-0.9) * (1 - Math.exp(0.9))) / -0.9 : 0.21 * range
    const finish = (read: (i: number) => number) =>
      [0, 1, 2].map((i) => Math.round(255 * clamp(mix(haze[i]!, read(i), Math.exp(-optical)))))
    const colour = (hdr: boolean, power = 1) =>
      finish((i) => (person ? figure(i, name === 'splat') : name === 'pond' ? pond(i) : material(i, power, hdr)))
    const alpha = person ? 204 : 255
    const tail = [...labels, depth(person ? 0.6 : 0.4)]
    const key = 'forward ' + name
    results[key] = [...colour(false), alpha, ...tail]
    results[key + ' depth'] = [0, 0, 0, 0, ...labels, depth(person ? 0.45 : 0.25)]
    const normal = name === 'splat' ? [128, 0, 128, 0] : [128, 128, 255, person ? 133 : 153]
    if (name !== 'pond')
      results[key + ' hdr'] = [...colour(true), alpha, person ? 45 : 26, 38, 0, 255, ...normal, ...tail]
    if (name === 'scene')
      for (const power of [0, 2, 3, 4]) results['power ' + power] = [...colour(false, power), 255, ...tail]
  }
  return results
}
