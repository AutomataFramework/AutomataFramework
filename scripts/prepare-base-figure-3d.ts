import { readFileSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { crc32, deflateSync, inflateSync } from 'node:zlib'
import type { Mesh3D, Model3D, Skin3D } from '@automataframework/3d/scene'

const hook = registerHooks({
  resolve(name, context, next) {
    // Mirror the workspace aliases for plain Node before the first package build.
    if (name === '@automataframework/3d/scene' || name === '@automataframework/3d/bake')
      return next(new URL('../packages/3d/src/' + name.split('/').at(-1) + '.ts', import.meta.url).href, context)
    if (name === '@automataframework/core')
      return next(new URL('../packages/core/src/index.ts', import.meta.url).href, context)
    return next(name, context)
  },
})
const { readGlb3D, readSkin3D, readClips3D, readRig3D, bindClip3D, boneNames3D } =
  await import('@automataframework/3d/scene')
hook.deregister()

function checked<Value>(result: { ok: true; value: Value } | { ok: false; problems: { message: string }[] }) {
  if (!result.ok) throw new Error(result.problems[0]!.message)
  return result.value
}
const distance = (value: number) => (value < 0 ? -value : value)
function predictor(filter: number, left: number, above: number, corner: number) {
  if (filter === 0) return 0
  if (filter === 1) return left
  if (filter === 2) return above
  if (filter === 3) return Math.floor((left + above) / 2)
  if (filter !== 4) throw new Error('has an invalid PNG filter')
  const a = distance(above - corner),
    b = distance(left - corner),
    c = distance(left + above - 2 * corner)
  return a <= b && a <= c ? left : b <= c ? above : corner
}

function readPng(bytes: Uint8Array) {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)
  if (data[0] === 255 && data[1] === 216) throw new Error('is a JPEG')
  const invalid = new Error('is not a valid PNG')
  if (
    data.length < 33 ||
    data.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
    data.toString('ascii', 12, 16) !== 'IHDR' ||
    data.readUInt32BE(8) !== 13
  )
    throw invalid
  const width = data.readUInt32BE(16),
    height = data.readUInt32BE(20)
  if (data[24] !== 8) throw new Error('needs 8 bits per channel')
  if (data[28]) throw new Error('is interlaced')
  const type = data[25]!
  const channels = [1, 0, 3, 1, 2, 0, 4][type]
  if (!width || !height || !channels || data[26] || data[27]) throw invalid
  const pieces: Buffer[] = []
  let palette: Buffer | undefined
  for (let offset = 8; ;) {
    if (offset + 12 > data.length) throw invalid
    const end = offset + 8 + data.readUInt32BE(offset)
    if (end + 4 > data.length || crc32(data.subarray(offset + 4, end)) !== data.readUInt32BE(end)) throw invalid
    const name = data.toString('ascii', offset + 4, offset + 8)
    const part = data.subarray(offset + 8, end)
    if (name === 'IEND') break
    if (name === 'PLTE') palette = part
    if (name === 'IDAT') pieces.push(part)
    offset = end + 4
  }
  const stride = width * channels + 1
  let rows: Buffer
  try {
    rows = inflateSync(Buffer.concat(pieces), { maxOutputLength: stride * height })
  } catch {
    throw invalid
  }
  if (rows.length !== stride * height) throw invalid
  const pixels = Buffer.alloc(width * height * 4)
  let output = 0
  for (let row = 0; row < rows.length; row += stride) {
    for (let index = row + 1; index < row + stride; index++) {
      const previous = index - channels > row
      rows[index] =
        rows[index]! +
        predictor(
          rows[row]!,
          previous ? rows[index - channels]! : 0,
          rows[index - stride] ?? 0,
          previous ? (rows[index - stride - channels] ?? 0) : 0,
        )
    }
    for (let index = row + 1; index < row + stride; index += channels) {
      for (let channel = 0; channel < 3; channel++) {
        const value = type === 3 ? palette?.[3 * rows[index]! + channel] : rows[index + (channels >= 3 ? channel : 0)]
        if (value === undefined) throw invalid
        pixels[output++] = value
      }
      pixels[output++] = channels === 4 || channels === 2 ? rows[index + channels - 1]! : 255
    }
  }
  return { width, height, pixels }
}

type Picture = ReturnType<typeof readPng>
function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(value)
  return bytes
}
function chunk(name: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(name), data])
  return Buffer.concat([word(data.length), body, word(crc32(body))])
}
function writePng({ width, height, pixels }: Picture) {
  const stride = width * 4
  const rows = Buffer.alloc((stride + 1) * height)
  for (let row = 0; row < height; row++) pixels.copy(rows, row * (stride + 1) + 1, row * stride, (row + 1) * stride)
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([word(width), word(height), Buffer.from([8, 6, 0, 0, 0])])),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function resize(image: Picture) {
  const factor = Math.ceil(Math.max(image.width, image.height) / 2048)
  if (factor === 1) return image
  const width = Math.ceil(image.width / factor),
    height = Math.ceil(image.height / factor)
  const pixels = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      for (let channel = 0; channel < 4; channel++) {
        let sum = 0,
          count = 0
        for (let row = y * factor; row < Math.min(image.height, (y + 1) * factor); row++)
          for (let column = x * factor; column < Math.min(image.width, (x + 1) * factor); column++) {
            sum += image.pixels[4 * (row * image.width + column) + channel]!
            count++
          }
        pixels[4 * (y * width + x) + channel] = Math.round(sum / count)
      }
    }
  return { width, height, pixels }
}

function coverage({ width, height }: Picture, meshes: Mesh3D[]) {
  const mask = new Uint8Array(width * height)
  for (const { indices, coordinates } of meshes) {
    for (let start = 0; start < indices.length; start += 3) {
      const triangle = indices.slice(start, start + 3).map((index) => ({
        x: coordinates[2 * index]! * width,
        y: coordinates[2 * index + 1]! * height,
      }))
      const xs = triangle.map((point) => point.x),
        ys = triangle.map((point) => point.y)
      const left = Math.max(0, Math.floor(Math.min(...xs))),
        right = Math.min(width - 1, Math.floor(Math.max(...xs)))
      const top = Math.max(0, Math.floor(Math.min(...ys))),
        bottom = Math.min(height - 1, Math.floor(Math.max(...ys)))
      const edges = triangle.map((point, index) => {
        const next = triangle[(index + 1) % 3]!
        return (x: number, y: number) => (next.x - point.x) * (y - point.y) - (next.y - point.y) * (x - point.x)
      })
      for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++) {
          if (edges.every((edge) => edge(x + 0.5, y + 0.5) >= 0) || edges.every((edge) => edge(x + 0.5, y + 0.5) <= 0))
            mask[y * width + x] = 1
        }
      // Some faces sample a single texel.
      for (const point of triangle) {
        const x = Math.min(width - 1, Math.max(0, Math.floor(point.x)))
        const y = Math.min(height - 1, Math.max(0, Math.floor(point.y)))
        mask[y * width + x] = 1
      }
    }
  }
  return mask
}

function gutter(image: Picture, meshes: Mesh3D[], inspect: boolean) {
  const { width, pixels } = image
  const mask = coverage(image, meshes)
  const neighbors = (index: number, visit: (other: number) => void) => {
    const x = index % width
    for (let row = index - width; row <= index + width; row += width) {
      if (row < 0 || row >= mask.length) continue
      if (x > 0) visit(row - 1)
      if (row !== index) visit(row)
      if (x < width - 1) visit(row + 1)
    }
  }
  let frontier: number[] = []
  function enqueue(index: number) {
    if (!mask[index]) {
      mask[index] = 2
      frontier.push(index)
    }
  }
  for (let index = 0; index < mask.length; index++) if (mask[index] === 1) neighbors(index, enqueue)
  for (let pass = 0; pass < 8; pass++) {
    const layer = frontier
    frontier = []
    for (const index of layer) {
      const offset = index * 4
      if (inspect) {
        if (!pixels[offset + 3] || pixels.readUIntBE(offset, 3) === 0) return false
        continue
      }
      const sums = [0, 0, 0, 0]
      let count = 0
      neighbors(index, (other) => {
        if (mask[other] !== 1) return
        count++
        for (let channel = 0; channel < 4; channel++) sums[channel] = sums[channel]! + pixels[other * 4 + channel]!
      })
      for (let channel = 0; channel < 4; channel++) pixels[offset + channel] = Math.round(sums[channel]! / count)
    }
    for (const index of layer) {
      mask[index] = 1
      neighbors(index, enqueue)
    }
  }
  return true
}

function textures(model: Model3D, inspect: boolean) {
  const groups = new Map<number, Mesh3D[]>()
  for (const mesh of model.meshes) {
    const texture = mesh.material.texture
    if (!texture) continue
    const image = model.source.textures[texture.index]!.source
    if (!groups.has(image)) groups.set(image, [])
    groups.get(image)!.push(mesh)
  }
  const images = new Map<number, Buffer>()
  for (const [index, meshes] of groups) {
    const original = readPng(meshes[0]!.material.texture!.bytes)
    const size = Math.max(original.width, original.height)
    if (inspect && (size < 1024 || size > 2048))
      console.log('Texture ' + (index + 1) + ' is ' + size + ' pixels on its longer side and needs 1024 to 2048.')
    const image = inspect ? original : resize(original)
    if (!gutter(image, meshes, inspect))
      console.log('Texture ' + (index + 1) + ' has an unpainted texel within 8 texels of a UV edge.')
    if (!inspect) images.set(index, writePng(image))
  }
  return images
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

  // Let the scene reader fold removed nodes as plain ancestors. Keep the outer armature
  // separate so its scale is applied only once, including when binding animated keys.
  const outer = new Set<number>()
  for (const joint of skin.joints) if (joint.parent === -1) for (const ancestor of joint.ancestors) outer.add(ancestor)
  const nodes = source.nodes.map((node, index) => (outer.has(index) ? { children: node.children } : node))
  const jointSlots = new Set(model.meshes.map((mesh) => mesh.attributes.JOINTS_0))
  const reduced = {
    ...model,
    source: { ...source, nodes, animations: [], skins: source.skins.map(() => ({ joints: [...retained] })) },
    accessor: (slot: number) =>
      jointSlots.has(slot) ? model.accessor(slot).map((index) => remap[index]!) : model.accessor(slot),
  }
  const names = boneNames3D('own')
  const rig = checked(readRig3D(reduced, 'Figure', names))
  const animations = clips.map((clip) => checked(bindClip3D(clip, rig, reduced, 'Figure', names)))
  return { rig, animations, remap, kept, outer }
}

function prepare(model: Model3D) {
  const skin = checked(readSkin3D(model, 'Figure'))
  const { rig, animations, remap, kept, outer } = skeleton(model, skin)
  const pieces: Buffer[] = []
  let length = 0
  const bufferViews: { buffer: number; byteOffset: number; byteLength: number }[] = []
  function append(bytes: Buffer) {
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
  const pictures = textures(model, false)
  const images = Array.from(pictures.values(), (bytes) => ({ mimeType: 'image/png', bufferView: append(bytes) }))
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
      pbrMetallicRoughness: { baseColorFactor: factor, baseColorTexture: index === undefined ? undefined : { index } },
    }
  })
  const primitives = model.meshes.map(({ positions, normals, colours, indices, coordinates }, index) => {
    const { weights, joints } = skin.primitives[index]!
    return {
      material: index,
      indices: attribute(1, indices, 5125),
      attributes: {
        POSITION: attribute(3, positions, 5126, true),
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
  const nodes: object[] = [{ mesh: 0, skin: 0 }]
  const slots = new Map<number, number>()
  for (const index of outer) slots.set(index, slots.size + 1)
  const jointNode = (index: number) => outer.size + 1 + index
  const parents = rig.joints.map(({ name, parent }) => {
    if (parent !== -1) return jointNode(parent)
    let joint = kept.find((entry) => entry.name === name)!
    while (joint.parent !== -1) joint = skin.joints[joint.parent]!
    return slots.get(joint.ancestors[0]!)
  })
  const children = (parent: number | undefined) =>
    parents.flatMap((value, index) => (value === parent ? [jointNode(index)] : []))
  const roots = [0, ...children(undefined)]
  for (const [index, slot] of slots) {
    const { name, translation, rotation, scale, matrix, children: original } = model.source.nodes[index]!
    if (![...outer].some((other) => model.source.nodes[other]!.children.includes(index))) roots.push(slot)
    nodes.push({
      name,
      translation,
      rotation,
      scale,
      matrix,
      children: [...original.filter((child) => outer.has(child)).map((child) => slots.get(child)!), ...children(slot)],
    })
  }
  for (const [index, { name, position3D, rotation3D, scale3D }] of rig.joints.entries()) {
    nodes.push({
      name,
      translation: Object.values(position3D),
      rotation: Object.values(rotation3D),
      scale: Object.values(scale3D),
      children: children(jointNode(index)),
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
    samplers: tracks.map(({ times, values, step }) => ({
      input: attribute(1, times, 5126, true),
      output: attribute(values.length / times.length, values),
      interpolation: step ? 'STEP' : 'LINEAR',
    })),
  }))
  const skins = [
    {
      joints: kept.map(({ name }) => jointNode(rig.joints.findIndex((joint) => joint.name === name))),
      inverseBindMatrices: attribute(
        16,
        kept.flatMap((joint) => Array.from(joint.inverseBind)),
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
    meshes: [{ primitives }],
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
  const [source, destination] = process.argv.slice(2)
  if (source === '--inspect-textures') textures(checked(readGlb3D('Figure', readFileSync(0))), true)
  else {
    if (!source || !destination) throw new Error('Give a source and output GLB.')
    const output = prepare(sourceModel(readFileSync(source)))
    writeFileSync(destination, output)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
