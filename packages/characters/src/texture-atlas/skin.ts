import { smoothStep, clamp } from '@automataframework/core'
import type { BodyMesh } from '../garment-cut/garment-fit.ts'

// Classify before head tilt and scaling. The tags follow the same vertices through every pose.
export function bodyRegions3D(body: BodyMesh, reference: Float32Array) {
  const { centre, nose, eye, mouth } = body.landmarks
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
  return smoothStep(t)
}
function faceMask(body: BodyMesh, regions: Uint8Array, size: number, pixels: Uint8Array) {
  const values: number[] = []
  const { reference } = body.faceFrame
  const brow = new Float32Array(size * size)
  const { brow: arch, browHair, lid, lip } = body.skinPaint
  const lidCentre = 43
  const browCentre = (arch.centre + lidCentre) / 2
  const { centre, nose, mouth, eye } = body.landmarks
  const mask = new Float32Array(brow.length)
  for (let i = 0; i < body.indices.length; i += 3) {
    const vertices = body.indices.slice(i, i + 3)
    if (!vertices.some((vertex) => regions[vertex]! >= 4)) continue
    const uv = (axis: number) => vertices.map((vertex) => body.coordinates[2 * vertex + axis]! * size)
    const [xs, ys] = [uv(0), uv(1)]
    const u = xs[1]! - xs[0]!,
      v = ys[1]! - ys[0]!,
      w = xs[2]! - xs[0]!,
      h = ys[2]! - ys[0]!
    const determinant = u * h - v * w
    if (!determinant) continue
    const bounds = (a: number[]) =>
      [clamp(Math.floor(Math.min(...a)), 0, size - 1), clamp(Math.floor(Math.max(...a)), 0, size - 1)] as const
    const [left, right] = bounds(xs),
      [top, bottom] = bounds(ys)
    for (let row = top; row <= bottom; row++)
      for (let col = left; col <= right; col++) {
        const dx = col + 0.5 - xs[0]!,
          dy = row + 0.5 - ys[0]!
        const b = (dx * h - dy * w) / determinant,
          c = (dy * u - dx * v) / determinant
        if (b < 0 || c < 0 || b + c > 1) continue
        const axis = (k: number) =>
          1000 * vertices.reduce((sum, index, j) => sum + reference[index * 3 + k]! * [1 - b - c, b, c][j]!, 0)
        const x = Math.abs(axis(0) - centre),
          y = axis(1) - nose
        const index = row * size + col,
          at = index * 4
        const [red, green, blue] = [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!]
        const value = light(red, green, blue)
        if (vertices.every((vertex) => regions[vertex] === 4)) values.push(value)
        const height = arch.height - arch.curve * (x - arch.centre) ** 2
        const redness = browHair.redness - red + green
        const hair = browHair.softness ? smooth(redness / browHair.softness) : Number(redness > 0)
        const reach = arch.reach - Math.abs(x - browCentre)
        brow[index] = hair * smooth((arch.thickness - Math.abs(y - height)) / 5) * smooth(reach / 5)
        const distance = Math.abs(y - eye - 3) + lid.curve * (x - lidCentre) ** 2
        const paint =
          1 - smooth((red - blue - 39) / 5) * Math.max(smooth((value - 68) / 10), smooth((distance - 9) / 3))
        const opening = paint * smooth((lid.opening - distance) / 3)
        const bow = 2 * smooth(1 - Math.abs(x - 7) / 7)
        const lips = smooth((32 - x) / 12) * smooth((14 + bow - Math.abs(y - mouth + lip.offset)) / 8)
        mask[index] = Math.max(opening, lip.strength * lips)
      }
  }
  values.sort((a, b) => a - b)
  const skin = Math.max(1, values[values.length >> 1] ?? 180)
  return { mask, skin, brow }
}
export function dyeSkin3D(
  body: BodyMesh,
  regions: Uint8Array,
  pixels: Uint8Array,
  size: number,
  dye: number[],
  preservePaint = false,
) {
  const face = preservePaint ? undefined : faceMask(body, regions, size, pixels)
  const bright = body.skinPaint.lightSkinCorrection * clamp((light(dye[0]!, dye[1]!, dye[2]!) - 175) / 58)
  const tone = [dye[0]! * (1 - 0.045 * bright), dye[1]! * (1 - 0.18 * bright), dye[2]! * (1 - 0.31 * bright ** 0.7)]
  for (let i = 0; i < size * size; i++) {
    const at = i * 4
    if (preservePaint && pixels[at + 3]) continue
    const luma = light(pixels[at]!, pixels[at + 1]!, pixels[at + 2]!)
    const amount = face ? 1 - Math.max(face.mask[i]!, face.brow[i]! * smooth((0.75 - luma / face.skin) / 0.18)) : 1
    for (let channel = 0; channel < 3; channel++) {
      const source = pixels[at + channel]!
      const target = Math.min(255, Math.round((luma / 180) * tone[channel]!))
      pixels[at + channel] = Math.round(source + (target - source) * amount)
    }
  }
}
