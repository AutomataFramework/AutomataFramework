import { clamp, normalize3D } from '@automataframework/core'
import type { Model3D } from '../gltf-meshes/model.ts'
import type { Skin3D } from '../gltf-skins/read.ts'
import { readPng } from '../png/read.ts'
import { authoredRegions, samples, type BakeOptions3D } from '../bake-sample/sample.ts'
import { ModelError } from '../glb/read.ts'

function pixel(value: number, size: number, mode: number) {
  const tile = Math.floor(value)
  const fraction = value - tile
  const wrapped = mode === 33071 ? value : mode === 33648 && tile % 2 !== 0 ? 1 - fraction : fraction
  return wrapped < 0 ? 0 : wrapped >= 1 ? size - 1 : Math.floor(wrapped * size)
}
function rotation(x: number, y: number, z: number) {
  if (z < -0.999999) return [1, 0, 0, 0]
  const w = 1 + z
  const length = Math.sqrt(y * y + x * x + w * w)
  return [-y / length, x / length, 0, w / length]
}
export function influence(primitive: Skin3D['primitives'][number], corners: number[], shares: number[]) {
  const sums = new Map<number, number>()
  for (const [index, corner] of corners.entries()) {
    for (let slot = 4 * corner; slot < 4 * corner + 4; slot++) {
      const joint = primitive.joints[slot]!
      const weight = shares[index]! * primitive.weights[slot]!
      if (weight) sums.set(joint, (sums.get(joint) ?? 0) + weight)
    }
  }
  const top = [...sums].toSorted(([a, left], [b, right]) => right - left || a - b).slice(0, 4)
  const sum = top.reduce((total, [, weight]) => total + weight, 0)
  return top.map(([joint, weight]) => ({ joint, weight: weight / sum }))
}
const coefficient = 0.28209479177387814
function paintContrast(colours: Float32Array, regions: Uint8Array) {
  const channel = (i: number) => colours[i]! * coefficient + 0.5
  const luma = (i: number) => 0.3 * channel(i) + 0.6 * channel(i + 1) + 0.1 * channel(i + 2)
  const sums = new Float64Array(256)
  const counts = new Uint32Array(256)
  for (const [i, region] of regions.entries()) {
    sums[region] = sums[region]! + luma(i * 3)
    counts[region] = counts[region]! + 1
  }
  const skin = sums[4]! / (counts[4]! || 1)
  for (const [i, region] of regions.entries()) {
    if (region >= 16) {
      // Resolve woven highlights against each layer's own dye, independent of complexion.
      const at = i * 3
      const mean = sums[region]! / counts[region]!
      const gain = luma(at) > mean ? 1.22 : 0.92
      for (let j = at; j < at + 3; j++) colours[j] = (clamp(channel(j) * gain) - 0.5) / coefficient
      continue
    }
    if (region < 8 || region > 10 || !skin) continue
    const at = i * 3,
      red = channel(at),
      green = channel(at + 1),
      blue = channel(at + 2)
    const channels = [red, green, blue].toSorted((left, right) => left - right)
    const low = channels[0]!,
      high = channels[2]!
    const value = luma(at)
    const white = low > 0.56 && (high - low) / high < 0.22 && value > skin * 1.08
    const lip = region === 9 && red - blue > 0.25 && value < skin * 0.93
    const gain = white ? 1.26 : lip ? 1.22 : value < skin * 0.81 ? 0.92 : 1
    if (gain !== 1) for (let j = at; j < at + 3; j++) colours[j] = (clamp(channel(j) * gain) - 0.5) / coefficient
  }
}

export function splats(model: Model3D, skin: Skin3D | undefined, options: BakeOptions3D) {
  const { count } = options
  const authored = authoredRegions(model)
  const positions = new Float32Array(count * 3),
    rotations = new Float32Array(count * 4)
  const scales = new Float32Array(count * 3),
    colours = new Float32Array(count * 3)
  const joints = new Uint8Array(skin ? count * 4 : 0),
    weights = new Float32Array(joints.length)
  const regions = model.meshes.some((mesh) => mesh.regions) ? new Uint8Array(count) : undefined
  const cloth = skin?.primitives.some((part) => part.cloth)
    ? {
        particles: new Uint8Array(count * 4),
        weights: new Float32Array(count * 4),
        triangles: new Float32Array(count * 4),
      }
    : undefined
  const images = new Map<number, ReturnType<typeof readPng>>()
  for (const {
    material: { texture },
  } of model.meshes) {
    if (!texture || images.has(texture.index)) continue
    if (texture.mimeType === 'image/jpeg') throw new ModelError('is a JPEG')
    images.set(texture.index, readPng(texture.bytes))
  }
  let index = 0
  for (const { part, triangle, corners, shares, size, normal } of samples(model, skin, options)) {
    const mesh = model.meshes[part]!
    if (regions && mesh.regions) {
      const heaviest = shares.reduce((best, share, i) => (share > shares[best]! ? i : best), 0)
      regions[index] = mesh.regions[corners[heaviest]!]!
    }
    const blend = (values: number[], stride: number, axis: number) =>
      corners.reduce((sum, corner, i) => sum + values[corner * stride + axis]! * shares[i]!, 0)
    const direction =
      authored && mesh.normals.length
        ? normalize3D({ x: blend(mesh.normals, 3, 0), y: blend(mesh.normals, 3, 1), z: blend(mesh.normals, 3, 2) })
        : undefined
    const orientation =
      direction && (direction.x || direction.y || direction.z)
        ? rotation(direction.x, direction.y, direction.z)
        : rotation(normal[0]!, normal[1]!, normal[2]!)
    rotations.set(orientation, index * 4)
    scales.set([size, size, size / 10], index * 3)
    const { texture, factor } = mesh.material
    const image = texture && images.get(texture.index)
    let offset = 0
    if (texture && image) {
      const x = pixel(blend(mesh.coordinates, 2, 0), image.width, texture.wrapS)
      const y = pixel(blend(mesh.coordinates, 2, 1), image.height, texture.wrapT)
      offset = 3 * (y * image.width + x)
    }
    for (let axis = 0; axis < 3; axis++) {
      positions[index * 3 + axis] = blend(mesh.positions, 3, axis)
      const vertex = mesh.colours.length
        ? blend(mesh.colours, (mesh.colours.length * 3) / mesh.positions.length, axis)
        : 1
      const value = ((image?.rgb[offset + axis] ?? 255) / 255) * factor[axis]! * vertex
      const byte = Math.floor(value * 255 + 0.5)
      colours[index * 3 + axis] = (byte / 255 - 0.5) / coefficient
    }
    if (skin) {
      for (const [slot, entry] of influence(skin.primitives[part]!, corners, shares).entries()) {
        joints[index * 4 + slot] = entry.joint
        weights[index * 4 + slot] = entry.weight
      }
    }
    if (cloth) {
      cloth.triangles.set([triangle, ...shares], index * 4)
      const source = skin!.primitives[part]!.cloth
      if (source)
        for (const [slot, entry] of influence(source, corners, shares).entries()) {
          cloth.particles[index * 4 + slot] = entry.joint
          cloth.weights[index * 4 + slot] = entry.weight
        }
    }
    index++
  }
  if (authored && regions) paintContrast(colours, regions)
  return {
    positions,
    rotations,
    scales,
    opacity: new Float32Array(count).fill(authored ? 0.88 : 1),
    colours,
    joints,
    weights,
    ...(cloth && { cloth }),
    ...(regions && { regions }),
  }
}
