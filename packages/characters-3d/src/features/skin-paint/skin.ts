import { clamp } from '@automataframework/core'
import { uvCoverage } from '@automataframework/build-3d'
import type { BodyMesh } from '../garment-fit/garment-fit.ts'
import { landmarks } from '../face-shape/face.ts'

// Classify before head tilt and scaling. The tags follow the same vertices through every pose.
export function bodyRegions3D(body: BodyMesh, reference: Float32Array) {
  const { centre, nose, eye, mouth } = landmarks[body.base]
  const regions = new Uint8Array(reference.length / 3)
  for (let i = 0; i < regions.length; i++) {
    const joint = body.rig.joints[body.joints[i * 4]!]!.name
    if (/^(hand|thumb|index|middle|ring|pinky)_/.test(joint)) regions[i] = joint.endsWith('_l') ? 2 : 3
    if (joint !== 'head') continue
    const x = Math.abs(reference[3 * i]! * 1000 - centre)
    const y = reference[3 * i + 1]! * 1000 - nose
    regions[i] = 1
    if (reference[3 * i + 2]! < 0.035 || x > 82) continue
    if (x < 36 && Math.abs(y - mouth) < 12) regions[i] = 9
    else if (x > 14 && x < 72 && Math.abs(y - eye) < 16) regions[i] = 8
    else if (x > 14 && Math.abs(y - eye - 27) < 14) regions[i] = 10
    else regions[i] = 4
  }
  return regions
}

const light = (red: number, green: number, blue: number) => 0.3 * red + 0.6 * green + 0.1 * blue

function facialSkin(region: number, red: number, green: number, blue: number) {
  if (!region) return 1
  const low = Math.min(red, green, blue)
  if (region === 8 && low > 140 && Math.max(red, green, blue) - low < 60) return 0
  if (region === 9 && red - green > 35 && green - blue < 16) return 0
  const value = light(red, green, blue)
  return clamp((value - 74) / 50) * clamp((red - blue - 15) / 32)
}

export function dyeSkin3D(body: BodyMesh, regions: Uint8Array, pixels: Uint8Array, size: number, dye: number[]) {
  const mask = new Uint8Array(size * size)
  for (const region of [10, 8, 9]) {
    const indices: number[] = []
    for (let i = 0; i < body.indices.length; i += 3) {
      const triangle = body.indices.slice(i, i + 3)
      if (triangle.some((vertex) => regions[vertex] === region)) indices.push(...triangle)
    }
    const coverage = uvCoverage({ width: size, height: size }, [{ indices, coordinates: body.coordinates }])
    for (let i = 0; i < mask.length; i++) if (coverage[i]) mask[i] = region
  }
  const bright = body.base === 'automata-girl' ? clamp((light(dye[0]!, dye[1]!, dye[2]!) - 175) / 58) : 0
  const tone = [dye[0]! * (1 - 0.045 * bright), dye[1]! * (1 - 0.18 * bright), dye[2]! * (1 - 0.31 * bright ** 0.7)]
  for (let i = 0; i < mask.length; i++) {
    const at = i * 4
    const red = pixels[at]!,
      green = pixels[at + 1]!,
      blue = pixels[at + 2]!
    const amount = facialSkin(mask[i]!, red, green, blue)
    const value = light(red, green, blue) / 180
    for (let channel = 0; channel < 3; channel++) {
      const source = pixels[at + channel]!
      const target = Math.min(255, Math.round(value * tone[channel]!))
      pixels[at + channel] = Math.round(source + (target - source) * amount)
    }
  }
}
