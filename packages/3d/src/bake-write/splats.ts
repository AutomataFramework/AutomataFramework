import { outfitSlot, samplePoint, type Border } from '../bake/visibility.ts'
import { clamp, dot, subtract3D, normalize3D } from '@automataframework/core'
import type { Model } from '../models/model.ts'
import type { Skin } from '../models/skins.ts'
import { readPng } from '../bake/read.ts'
import { eyeTexels, pixel, clothTexel } from '../bake/texels.ts'
import { authoredRegions, samples, triangles, type BakeOptions } from '../bake/sample.ts'
import { ModelError } from '../glb/read.ts'

function rotation(x: number, y: number, z: number) {
  if (z < -0.999999) return [1, 0, 0, 0]
  const w = 1 + z
  const length = Math.sqrt(y * y + x * x + w * w)
  return [-y / length, x / length, 0, w / length]
}
type Point = ReturnType<typeof samplePoint>
function footprint(border: Border, centre: Point, orientation: number[], size: number, overlap: number) {
  const minimum = size < 0.0014 ? size : 0.0014
  let width = size,
    length = size,
    sine = 0,
    cosine = 1
  const [x, y, z, w] = orientation as [number, number, number, number]
  for (const { start, tangent, length: span } of border) {
    const delta = subtract3D(centre, start)
    const along = dot(delta, tangent)
    const distance = Math.sqrt(clamp(dot(delta, delta) - along * along, 0, size * size))
    if (distance + overlap >= width) continue
    width = clamp(distance + overlap, minimum, size)
    if (border.length > 1) length = clamp((along < span - along ? along : span - along) + overlap, minimum, length)
    const horizontal = dot(tangent, { x: 1 - 2 * (y * y + z * z), y: 2 * (x * y + w * z), z: 2 * (x * z - w * y) })
    const vertical = dot(tangent, { x: 2 * (x * y - w * z), y: 1 - 2 * (x * x + z * z), z: 2 * (y * z + w * x) })
    // Half-angle rotation about the normal, with the same sign for either edge direction.
    const magnitude = Math.sqrt(horizontal * horizontal + vertical * vertical)
    const projection = magnitude ? clamp(horizontal / magnitude, -1, 1) : 1
    cosine = Math.sqrt((1 + projection) / 2)
    sine = (vertical < 0 ? -1 : 1) * Math.sqrt((1 - projection) / 2)
  }
  return {
    rotation: [x * cosine + y * sine, y * cosine - x * sine, z * cosine + w * sine, w * cosine - z * sine],
    scales: [length, width, size / 10],
  }
}
export function influence(primitive: Skin['primitives'][number], corners: number[], shares: number[]) {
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
const eyeRegion = 8
const coefficient = 0.28209479177387814
export type SplatData = ReturnType<typeof splats> & { atlasUV?: Float32Array; covered?: Uint8Array }
export function splats(model: Model, skin: Skin | undefined, options: BakeOptions) {
  const { count } = options
  const authored = authoredRegions(model)
  const positions = new Float32Array(count * 3),
    rotations = new Float32Array(count * 4),
    scales = new Float32Array(count * 3),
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
  for (const mesh of model.meshes) {
    const { texture } = mesh.material
    if (!texture || images.has(texture.index)) continue
    if (texture.mimeType === 'image/jpeg') throw new ModelError('is a JPEG')
    images.set(texture.index, readPng(texture.bytes))
  }
  const surface = triangles(model, skin, options)
  type Sample = (typeof surface.result)[number] & { shares: number[]; size: number }
  const eyes = new Map<boolean, Sample & { brightness: number }>()
  if (authored && options.interpolateBindings && count >= 2)
    for (const face of surface.result) {
      const mesh = model.meshes[face.part]!
      if (!face.corners.some((i) => mesh.regions![i] === eyeRegion)) continue
      const image = images.get(mesh.material.texture?.index ?? -1)
      if (!image) continue
      const side = mesh.positions[face.corners[0]! * 3]! > 0
      for (const { shares, offset } of eyeTexels(mesh, face.corners, image.width, image.height)) {
        // A specular peak is brighter than its iris neighbourhood. White sclera alone is not a peak.
        const col = (offset / 3) % image.width
        if (col < 2 || col + 2 >= image.width) continue
        const stride = 6 * image.width
        const surround = [-6, 6, -stride, stride].reduce((sum, d) => sum + (image.rgb[offset + d + 1] ?? 255), 0)
        const brightness = image.rgb[offset]! + image.rgb[offset + 1]! + image.rgb[offset + 2]! - 0.6 * surround
        if (brightness > (eyes.get(side)?.brightness ?? 400))
          eyes.set(side, { ...face, shares, size: 0.00195, brightness })
      }
    }
  const coat = authored && model.meshes.find((mesh) => outfitSlot(mesh) === 'coat')
  const hem = coat && coat.positions.reduce((low, v, i) => (i % 3 === 1 && v < low ? v : low), Infinity)
  let index = 0
  for (const point of samples(model, skin, options, surface)) {
    const sampled = model.meshes[point.part]!
    const side = sampled.positions[3 * point.corners[0]!]! > 0
    const highlight = sampled.regions?.[point.corners[0]!] === eyeRegion ? eyes.get(side) : undefined
    if (highlight) eyes.delete(side)
    const { part, triangle, corners, shares, size: radius, normal, border } = highlight ?? point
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
    const garment = authored && outfitSlot(mesh)
    const centre = samplePoint(mesh.positions, corners, shares)
    const height = typeof hem === 'number' ? centre.y - hem : 0
    const rear = mesh === coat && direction && direction.z < 0.68
    const waist = rear ? clamp(height / 0.035) * clamp((0.25 - height) / 0.055) : 0
    const sleeve =
      mesh === coat &&
      skin &&
      corners.some((i) => skin.joints[skin.primitives[part]!.joints[i * 4]!]!.name.includes('arm_'))
    const rearStrap = garment === 'strap' && centre.z < 0.06
    let size = radius
    if (authored && regions?.[index] === eyeRegion && !highlight) size *= 0.94
    else if (garment === 'shirt') size *= 1.29
    else if (garment === 'strap') size *= rearStrap ? 1.35 : 0.95
    else if (border.length) size *= sleeve ? 1.14 : 1.08
    else if (sleeve) size *= 1.82
    else if (mesh === coat) size *= rear ? 1.15 + 0.67 * waist : 1.04
    else if (garment === 'legs') size *= height > -0.15 ? 0.9 : 1.02
    else if (point.coverage === 'cuff') size *= 1.22
    const edge = sleeve ? 0.004 : 0.002 + 0.008 * waist
    const overlap = mesh === coat ? edge : rearStrap ? 0.0035 : garment === 'shirt' ? 0.0026 : 0.0016
    const aligned = border.length ? footprint(border, centre, orientation, size, overlap) : undefined
    rotations.set(highlight ? rotation(0, 0, 1) : (aligned?.rotation ?? orientation), index * 4)
    const depth = rearStrap ? 0.4 : sleeve ? 0.68 : 0.1 + 0.78 * waist
    scales.set(aligned?.scales ?? [size, size, size * (point.coverage === 'cuff' ? 0.32 : depth)], index * 3)
    const { texture, factor } = mesh.material
    const image = texture && images.get(texture.index)
    let offset = 0
    if (texture && image) {
      const x = pixel(blend(mesh.coordinates, 2, 0), image.width, texture.wrapS)
      const y = pixel(blend(mesh.coordinates, 2, 1), image.height, texture.wrapT)
      offset = 3 * (y * image.width + x)
    }
    for (let axis = 0; axis < 3; axis++) {
      positions[index * 3 + axis] = [centre.x, centre.y, centre.z][axis]!
      if (highlight && direction)
        positions[index * 3 + axis]! += 0.0012 * [direction.x, direction.y, direction.z][axis]!
      const vertex = mesh.colours.length
        ? blend(mesh.colours, (mesh.colours.length * 3) / mesh.positions.length, axis)
        : 1
      let texel = image?.rgb[offset + axis] ?? 255
      if (image && authored && regions![index]! >= 16) texel = clothTexel(image, offset, axis)
      const value = (texel / 255) * factor[axis]! * vertex
      const byte = Math.floor(value * 255 + 0.5)
      colours[index * 3 + axis] = ((highlight ? 1 : byte / 255) - 0.5) / coefficient
    }
    if (skin)
      for (const [slot, entry] of influence(skin.primitives[part]!, corners, shares).entries()) {
        joints[index * 4 + slot] = entry.joint
        weights[index * 4 + slot] = entry.weight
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
