import { levelChain } from './levels.ts'
import { modelBudgets } from '@automataframework/core'
import { jointLimit, readGlb, readSkin, type Model, type Skin } from '@automataframework/3d/scene'
import { bounds, packGlb, skeleton, multiply } from '@automataframework/3d/bake'
import { materialPictures } from '../pictures/material.ts'
import { unsignedByte, unsignedInt, float32 } from '../codecs/gltf.ts'
export const sizes = modelBudgets().sides
type Options = {
  detailLevels?: number | undefined
  class: keyof typeof sizes
  pivot3D?: { x: number; y: number; z: number } | undefined
  up?: string | undefined
  units?: string | undefined
  scale?: number | undefined
  height?: number | undefined
  longest?: number | undefined
}
function normalise(model: Model, options: Options) {
  const rotate = (values: number[]) => {
    if (options.up === 'z')
      for (let i = 0; i < values.length; i += 3) {
        const y = values[i + 1]!
        values[i + 1] = values[i + 2]!
        values[i + 2] = -y
      }
  }
  for (const mesh of model.meshes) {
    rotate(mesh.positions)
    rotate(mesh.normals)
  }
  const { min, max } = bounds(new Float32Array(model.meshes.flatMap((mesh) => mesh.positions)))
  const size = max.map((value, i) => value - min[i]!)
  const longest = Math.max(...size)
  const scale = options.height
    ? options.height / size[1]!
    : options.longest
      ? options.longest / longest
      : (options.scale ?? 1) * (options.units === 'cm' ? 0.01 : 1)
  if (
    !Number.isFinite(scale) ||
    !longest ||
    (!options.scale && !options.height && !options.longest && (longest * scale < 0.05 || longest * scale > 50))
  )
    throw Error('Set --height, --longest or --scale for this model.')
  const point = options.pivot3D
  const pivot = point ? [point.x, point.y, point.z] : min.map((value, i) => (i === 1 ? value : value + size[i]! / 2))
  for (const mesh of model.meshes)
    mesh.positions = mesh.positions.map((v, i) => Math.fround((v - pivot[i % 3]!) * scale))
  const [x, y, z] = pivot as [number, number, number]
  const axis = options.up === 'z' ? [0, 0, -1, 0, 0, 1, 0, 0] : [0, 1, 0, 0, 0, 0, 1, 0]
  const matrix = [scale, 0, 0, 0, ...axis.map((v) => v * scale), -x * scale, -y * scale, -z * scale, 1]
  const inverse = new Float32Array([
    1 / scale,
    0,
    0,
    0,
    ...axis.map((v, i) => (options.up !== 'z' || (i !== 2 && i !== 5) ? v / scale : -v / scale)),
    x,
    ...(options.up === 'z' ? [-z, y] : [y, z]),
    1,
  ])
  return { matrix, inverse }
}

export function prepareModel(bytes: Uint8Array, options: Options) {
  const result = readGlb('Model', bytes)
  if (!result.ok) throw Error('Export a triangle GLB with embedded PNG or baseline JPEG textures.')
  const model = result.value
  let skin: Skin | undefined
  if (options.class === 'figure') {
    const checked = readSkin(model, 'Figure')
    if (!checked.ok) throw Error('Export one skin with named joints and four weights per vertex.')
    if (checked.value.joints.length > jointLimit)
      throw Error(`The figure has ${checked.value.joints.length} joints and can have ${jointLimit}.`)
    skin = checked.value
  }
  const transform = normalise(model, options)
  return encode(model, sizes[options.class], transform, skin, options.detailLevels)
}
export function encode(model: Model, limit: number, transform?: ReturnType<typeof normalise>, skin?: Skin, count = 0) {
  const pieces: Buffer[] = [],
    bufferViews: object[] = [],
    accessors: object[] = [],
    images: object[] = []
  let byteOffset = 0
  function view(data: Uint8Array) {
    const length = data.byteLength
    const index = bufferViews.push({ buffer: 0, byteOffset, byteLength: length }) - 1
    const pad = (4 - (length % 4)) % 4
    pieces.push(Buffer.from(data), Buffer.alloc(pad))
    byteOffset += length + pad
    return index
  }
  function add(values: number[], type: string, width: number, componentType = float32, position = false) {
    const data =
      componentType === unsignedByte
        ? new Uint8Array(values)
        : componentType === unsignedInt
          ? new Uint32Array(values)
          : new Float32Array(values)
    return (
      accessors.push({
        bufferView: view(new Uint8Array(data.buffer)),
        type,
        count: values.length / width,
        componentType,
        ...(position ? bounds(new Float32Array(values)) : {}),
      }) - 1
    )
  }
  const materials = materialPictures(
    model,
    limit,
    (bytes) => images.push({ bufferView: view(bytes), mimeType: 'image/png' }) - 1,
  )
  const chain = count && !skin ? levelChain(model.meshes, count) : []
  const primitives = model.meshes.map(({ positions, normals, coordinates, colours, indices }, i) => {
    const attributes: Record<string, number> = { POSITION: add(positions, 'VEC3', 3, float32, true) }
    if (normals.length) attributes.NORMAL = add(normals, 'VEC3', 3)
    if (coordinates.length) attributes.TEXCOORD_0 = add(coordinates, 'VEC2', 2)
    if (colours.length) {
      const width = (colours.length * 3) / positions.length
      attributes.COLOR_0 = add(colours, 'VEC' + width, width)
    }
    if (skin) {
      attributes.JOINTS_0 = add(skin.primitives[i]!.joints, 'VEC4', 4, unsignedByte)
      attributes.WEIGHTS_0 = add(skin.primitives[i]!.weights, 'VEC4', 4)
    }
    const index = (values: number[]) => add(values, 'SCALAR', 1, unsignedInt)
    const detailLevels = chain.map((level) => ({ error: level.error, indices: index(level.indices[i]!) }))
    return { attributes, indices: index(indices), material: i, ...(chain.length && { extras: { detailLevels } }) }
  })
  const rig = skin && skeleton(model, skin)
  const nodes: object[] = [{ mesh: 0, skin: skin ? 0 : undefined }]
  const roots = [0]
  let skins
  if (skin && rig && transform) {
    const named = rig.nodes.map((node, index) => ({
      ...node,
      name: rig.joints.includes(index + 1) ? node.name : undefined,
    }))
    nodes.push(...named, { matrix: transform.matrix, children: rig.roots })
    roots.push(nodes.length - 1)
    const matrices = skin.joints.flatMap((j) => [...multiply(j.inverseBind, transform.inverse)])
    skins = [{ joints: rig.joints, inverseBindMatrices: add(matrices, 'MAT4', 16) }]
  }
  return packGlb(
    {
      asset: { version: '2.0' },
      buffers: [{ byteLength: byteOffset }],
      bufferViews,
      accessors,
      meshes: [{ primitives }],
      nodes,
      skins,
      scenes: [{ nodes: roots }],
      scene: 0,
      materials,
      images,
      textures: images.map((_, source) => ({ source })),
    },
    Buffer.concat(pieces),
  )
}
