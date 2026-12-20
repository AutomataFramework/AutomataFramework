import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import type { Model3D, Skin3D } from '@automataframework/3d/scene'
import { scene, restHeight } from './base-figure/figure.ts'
import { prepareTextures } from './base-figure/textures.ts'

const { readGlb3D, readSkin3D, readClips3D, readRig3D, bindClip3D, boneNames3D } = scene

function checked<Value>(result: { ok: true; value: Value } | { ok: false; problems: { message: string }[] }) {
  if (!result.ok) throw new Error(result.problems[0]!.message)
  return result.value
}

function skeleton(model: Model3D, skin: Skin3D) {
  const weighted = new Set<number>()
  for (const { joints, weights } of skin.primitives)
    joints.forEach((joint, index) => {
      if (weights[index]! > 0) weighted.add(joint)
    })
  const kept = skin.joints.filter((_, index) => weighted.has(index))
  const remap = skin.joints.map((joint) => Math.max(0, kept.indexOf(joint)))
  const descendant = new Map<number, string>()
  for (const joint of kept) {
    let parent = joint.parent
    while (parent !== -1 && !weighted.has(parent)) {
      const ancestor = skin.joints[parent]!
      descendant.set(ancestor.node, joint.name)
      parent = ancestor.parent
    }
  }
  const { source } = model
  const retained = new Set(kept.map((joint) => joint.node))
  const clips = checked(readClips3D(model, 'Figure'))
    .map((clip) => ({
      name: clip.name,
      channels: clip.channels.filter(({ node, path, values }) => {
        if (retained.has(node)) return true
        const child = descendant.get(node)
        if (!child) return false
        const joint = source.nodes[node]!
        const rest = joint[path] ?? { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] }[path]
        if (values.some((value, index) => Math.abs(value - rest[index % rest.length]!) > 1 / 65536))
          throw new Error(
            clip.name +
              ' moves ' +
              joint.name +
              ', which no point weighs, and ' +
              child +
              ' sits under it. Key that motion on ' +
              child +
              ' and export again.',
          )
        return false
      }),
    }))
    .filter((clip) => clip.channels.length)

  const jointSlots = new Set(model.meshes.map((mesh) => mesh.attributes.JOINTS_0))
  const reduced = {
    ...model,
    source: { ...source, animations: [], skins: source.skins.map(() => ({ joints: [...retained] })) },
    accessor: (slot: number) =>
      jointSlots.has(slot) ? model.accessor(slot).map((index) => remap[index]!) : model.accessor(slot),
  }
  const names = boneNames3D('own')
  const rig = checked(readRig3D(reduced, 'Figure', names))
  const animations = clips.map((clip) => checked(bindClip3D(clip, rig, reduced, 'Figure', names)))
  return { rig, animations, remap, kept }
}

const jointNode = (index: number) => index + 1

function prepare(model: Model3D, height?: number) {
  const skin = checked(readSkin3D(model, 'Figure'))
  const { rig, animations, remap, kept } = skeleton(model, skin)
  const scale = height === undefined ? 1 : height / restHeight(model, skin, rig)
  if (!Number.isFinite(scale) || scale <= 0) throw new Error('Give a figure with a positive rest height.')
  const metres = (value: number) => value * scale
  const pieces: Uint8Array[] = []
  let length = 0
  const bufferViews: { buffer: number; byteOffset: number; byteLength: number }[] = []
  function append(bytes: Uint8Array) {
    const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4)
    pieces.push(bytes, padding)
    const byteOffset = length
    length += bytes.length + padding.length
    return bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.length }) - 1
  }
  const accessors: object[] = []
  function attribute(size: number, values: ArrayLike<number>, componentType = 5126, bounds = false) {
    const array =
      componentType === 5121
        ? new Uint8Array(values)
        : componentType === 5125
          ? new Uint32Array(values)
          : new Float32Array(values)
    const type = size === 16 ? 'MAT4' : size === 1 ? 'SCALAR' : 'VEC' + size
    const min = Array<number>(size).fill(Infinity),
      max = Array<number>(size).fill(-Infinity)
    if (bounds)
      array.forEach((value, index) => {
        min[index % size] = Math.min(min[index % size]!, value)
        max[index % size] = Math.max(max[index % size]!, value)
      })
    return (
      accessors.push({
        bufferView: append(Buffer.from(array.buffer)),
        componentType,
        count: array.length / size,
        type,
        ...(bounds ? { min, max } : {}),
      }) - 1
    )
  }
  const pictures = prepareTextures(model)
  const images = Array.from(pictures.values(), (bytes) => ({
    name: 'skin',
    mimeType: 'image/png',
    bufferView: append(bytes),
  }))
  const samplers: { wrapS: number; wrapT: number }[] = []
  const texturesUsed: { source: number; sampler: number }[] = []
  const materials = model.meshes.map(({ material: { factor, texture } }) => {
    let index: number | undefined
    if (texture) {
      const source = [...pictures.keys()].indexOf(model.source.textures[texture.index]!.source)
      const sampler = samplers.push({ wrapS: texture.wrapS, wrapT: texture.wrapT }) - 1
      index = texturesUsed.push({ source, sampler }) - 1
    }
    return {
      name: 'skin',
      pbrMetallicRoughness: { baseColorFactor: factor, baseColorTexture: index === undefined ? undefined : { index } },
    }
  })
  const primitives = model.meshes.map(({ positions, normals, colours, indices, coordinates }, index) => {
    const { weights, joints } = skin.primitives[index]!
    return {
      material: index,
      indices: attribute(1, indices, 5125),
      attributes: {
        POSITION: attribute(3, positions.map(metres), 5126, true),
        NORMAL: normals.length ? attribute(3, normals) : undefined,
        COLOR_0: colours.length ? attribute((colours.length * 3) / positions.length, colours) : undefined,
        TEXCOORD_0: coordinates.length ? attribute(2, coordinates) : undefined,
        JOINTS_0: attribute(
          4,
          joints.map((joint) => remap[joint]!),
          5121,
        ),
        WEIGHTS_0: attribute(4, weights),
      },
    }
  })
  const nodes: object[] = [{ name: 'body', mesh: 0, skin: 0 }]
  const children = (parent: number) =>
    rig.joints.flatMap((joint, index) => (joint.parent === parent ? [jointNode(index)] : []))
  const roots = [0, ...children(-1)]
  for (const [index, { name, position3D, rotation3D, scale3D }] of rig.joints.entries()) {
    nodes.push({
      name,
      translation: Object.values(position3D).map(metres),
      rotation: Object.values(rotation3D),
      scale: Object.values(scale3D),
      children: children(index),
    })
  }
  const clips = animations.map(({ name, tracks }) => ({
    name,
    channels: tracks.map(({ joint, path }, sampler) => ({
      sampler,
      target: {
        node: jointNode(joint),
        path: { position3D: 'translation', rotation3D: 'rotation', scale3D: 'scale' }[path],
      },
    })),
    samplers: tracks.map(({ times, values, step, path }) => ({
      input: attribute(1, times, 5126, true),
      output: attribute(values.length / times.length, path === 'position3D' ? values.map(metres) : values),
      interpolation: step ? 'STEP' : 'LINEAR',
    })),
  }))
  const skins = [
    {
      joints: kept.map(({ name }) => jointNode(rig.joints.findIndex((joint) => joint.name === name))),
      inverseBindMatrices: attribute(
        16,
        kept.flatMap((joint) =>
          Array.from(joint.inverseBind, (value, index) => (index >= 12 && index < 15 ? metres(value) : value)),
        ),
      ),
    },
  ]
  const document = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: roots }],
    nodes,
    skins,
    animations: clips,
    meshes: [{ name: 'body', primitives }],
    materials,
    images,
    textures: texturesUsed,
    samplers,
    accessors,
    bufferViews,
    buffers: [{ byteLength: length }],
  }
  const json = Buffer.from(
    JSON.stringify(document, (_, value) => (Array.isArray(value) && !value.length ? undefined : value)),
  )
  const padded = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)])
  const header = Buffer.alloc(20)
  header.write('glTF')
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(28 + padded.length + length, 8)
  header.writeUInt32LE(padded.length, 12)
  header.write('JSON', 16)
  const binary = Buffer.alloc(8)
  binary.writeUInt32LE(length)
  binary.write('BIN', 4)
  return Buffer.concat([header, padded, binary, ...pieces])
}

// The scene reader rejects extra buffers even when no view references them.
function sourceModel(bytes: Buffer) {
  const end = 20 + bytes.readUInt32LE(12)
  const document = JSON.parse(bytes.toString('utf8', 20, end))
  if (document.buffers?.length > 1 && document.bufferViews?.every((view: { buffer: number }) => view.buffer === 0)) {
    document.buffers.length = 1
    const json = Buffer.from(JSON.stringify(document))
    if (json.length > end - 20) throw new Error('The figure has invalid buffer data.')
    bytes.fill(32, 20, end)
    json.copy(bytes, 20)
  }
  return checked(readGlb3D('Figure', bytes))
}

try {
  const { positionals, values } = parseArgs({ options: { height: { type: 'string' } }, allowPositionals: true })
  const [source, destination] = positionals
  if (!source || !destination || positionals.length !== 2) throw new Error('Give a source and output GLB.')
  const height = values.height === undefined ? undefined : Number(values.height)
  if (height !== undefined && (!Number.isFinite(height) || height <= 0))
    throw new Error('Give a positive height in metres.')
  const output = prepare(sourceModel(readFileSync(source)), height)
  writeFileSync(destination, output)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
