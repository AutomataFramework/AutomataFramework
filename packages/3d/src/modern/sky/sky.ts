import { physicalSun } from '../../materials/light.ts'
import { brightness, clamp, type Vector3D } from '@automataframework/core'
export type Sun3D = { direction: Vector3D; kelvin: number; lux: number; ambient?: number }
export function sunlight3D(sun: Sun3D = { direction: { x: -0.5, y: 0.8, z: 0.6 }, kelvin: 6500, lux: 100000 }) {
  return physicalSun({ ...sun, type: 'sun', id: 'sun', direction3D: sun.direction, colour: '#ffffff' })
}
// Broaden the solar aureole with the reflection cone, preserving its integrated power.
export function sky3D(sun: ReturnType<typeof sunlight3D>, x: number, y: number, z: number, roughness: number) {
  const spread = roughness ** 4
  const height = y / (1 + 4 * spread)
  const horizon = Math.exp(-Math.abs(height) * 5) / (1 + 2 * spread)
  const above = 0.5 + 0.5 * Math.tanh(height / (0.04 + roughness * roughness))
  const width = 0.003 + spread
  const glow = (0.008 / width) * Math.exp((x * sun.x + y * sun.y + z * sun.z - 1) / width) * sun.power
  const zenith = sun.power < 0.1 ? [0.19, 0.38, 0.76] : [0.34, 0.4, 0.5]
  return [0.08, 0.065, 0.052].map(
    (ground, i) => (ground + above * (zenith[i]! - ground) + horizon * 0.42) * sun.ambient + glow * sun.colour[i]!,
  )
}

function light(x: number, y: number, z: number, kelvin: number, lux: number, ambient: number): Sun3D {
  return { direction: { x, y, z }, kelvin, lux, ambient }
}
// Diffuse skylight relative to the Day bake can stay bright under a veiled sun.
export const moodSun3D = {
  day: light(-0.65, 1, -0.25, 5900, 95000, 1),
  dusk: light(-0.86, 0.38, -0.52, 3300, 54000, 0.45),
  night: light(0.6, 0.72, -0.45, 14000, 6400, 0.26),
  rain: light(-0.4, 1, 0.18, 9200, 11500, 0.46),
  fog: light(0.18, 1, -0.2, 7900, 8400, 0.45),
}

// HDR goes through the composite shader. Low clears straight to the display target.
export function skyClear3D(data: Float32Array, hdr: boolean): [number, number, number, number] {
  const fog = data[23]! > 0
  const exposure = data[0]!,
    temperature = data[7]!,
    tint = data[8]!,
    saturation = data[10]!
  const red = fog ? data[20]! : 0.44
  const green = fog ? data[21]! : 0.65
  const blue = fog ? data[22]! : 0.98
  if (hdr) return [red, green, blue, 1]
  if (!fog && exposure === 1 && !temperature && !tint && !saturation) return [0.84, 0.9, 0.95, 1]

  const r = red * exposure * (1 + 0.36 * temperature)
  const g = green * exposure * (1 - 0.28 * tint)
  const b = blue * exposure * (1 - 0.36 * temperature)
  const luminance = brightness(r, g, b)
  const mid = luminance / (luminance + 0.18)
  const gain = 2 ** (data[1]! * (0.68 - mid) * 1.8 + data[4]! * (1 - mid) + data[3]! * mid)
  function tone(value: number) {
    const x = value * gain
    const aces = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
    return (Math.pow(clamp(aces), 1 / 2.2) - 0.5) * (1 + data[2]!) + 0.5
  }
  const redTone = tone(r),
    greenTone = tone(g),
    blueTone = tone(b)
  const grey = brightness(redTone, greenTone, blueTone)
  const saturate = (value: number) => clamp(value + (value - grey) * saturation)
  return [saturate(redTone), saturate(greenTone), saturate(blueTone), 1]
}
