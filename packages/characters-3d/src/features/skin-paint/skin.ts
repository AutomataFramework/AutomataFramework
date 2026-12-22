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

function smooth(value: number) {
  const t = clamp(value)
  return t * t * (3 - 2 * t)
}
function lipMask(body: BodyMesh, indices: number[], size: number) {
  const { centre, nose, mouth } = landmarks[body.base]
  const mask = new Float32Array(size * size)
  const { reference } = body.faceFrame
  for (let i = 0; i < indices.length; i += 3) {
    const vertices = indices.slice(i, i + 3)
    const uv = (axis: number) => vertices.map((v) => body.coordinates[2 * v + axis]! * size)
    const [xs, ys] = [uv(0), uv(1)]
    const u = xs[1]! - xs[0]!,
      v = ys[1]! - ys[0]!,
      w = xs[2]! - xs[0]!,
      h = ys[2]! - ys[0]!
    const determinant = u * h - v * w
    if (!determinant) continue
    for (let row = Math.floor(Math.min(...ys)); row <= Math.max(...ys); row++)
      for (let col = Math.floor(Math.min(...xs)); col <= Math.max(...xs); col++) {
        const dx = col + 0.5 - xs[0]!,
          dy = row + 0.5 - ys[0]!
        const b = (dx * h - dy * w) / determinant,
          c = (dy * u - dx * v) / determinant
        if (b < 0 || c < 0 || b + c > 1) continue
        const axis = (k: number) =>
          1000 * vertices.reduce((sum, index, j) => sum + reference[index * 3 + k]! * [1 - b - c, b, c][j]!, 0)
        const x = Math.abs(axis(0) - centre),
          y = axis(1) - nose - mouth + (body.base === 'automata-boy' ? 5 : 0)
        const bow = 2 * smooth(1 - Math.abs(x - 7) / 7)
        mask[row * size + col] = smooth((29 - x) / 10) * smooth((9 + bow - Math.abs(y)) / 5)
      }
  }
  return mask
}
export function dyeSkin3D(body: BodyMesh, regions: Uint8Array, pixels: Uint8Array, size: number, dye: number[]) {
  const mask = new Uint8Array(size * size)
  let lips = new Float32Array(size * size)
  for (const region of [4, 10, 8, 9]) {
    const indices: number[] = []
    for (let i = 0; i < body.indices.length; i += 3) {
      const triangle = body.indices.slice(i, i + 3)
      if (triangle.some((vertex) => regions[vertex] === region)) indices.push(...triangle)
    }
    if (region === 9) lips = lipMask(body, indices, size)
    const coverage = uvCoverage({ width: size, height: size }, [{ indices, coordinates: body.coordinates }])
    for (let i = 0; i < mask.length; i++) if (coverage[i]) mask[i] = region
  }
  const values: number[] = []
  for (const [i, region] of mask.entries())
    if (region === 4) values.push(light(pixels[4 * i]!, pixels[4 * i + 1]!, pixels[4 * i + 2]!))
  values.sort((a, b) => a - b)
  const skin = values[values.length >> 1] ?? 180
  const bright = body.base === 'automata-girl' ? clamp((light(dye[0]!, dye[1]!, dye[2]!) - 175) / 58) : 0
  const tone = [dye[0]! * (1 - 0.045 * bright), dye[1]! * (1 - 0.18 * bright), dye[2]! * (1 - 0.31 * bright ** 0.7)]
  for (let i = 0; i < mask.length; i++) {
    const at = i * 4
    const [red, green, blue] = [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!]
    const [region, luma] = [mask[i], light(red, green, blue)]
    let amount = 1
    if (region === 8) amount = smooth((luma - 48) / 40) * smooth((red - blue - 15) / 22)
    if (region === 10) amount = smooth((luma / skin - 0.54) / 0.17)
    if (region === 9) {
      const chroma = smooth((red - green - 28) / 16) * smooth((24 - green + blue) / 10)
      amount = 1 - Math.max(lips[i]!, chroma * smooth((skin - luma) / 65))
    }
    for (let channel = 0; channel < 3; channel++) {
      const source = pixels[at + channel]!
      const target = Math.min(255, Math.round((luma / 180) * tone[channel]!))
      pixels[at + channel] = Math.round(source + (target - source) * amount)
    }
  }
}
