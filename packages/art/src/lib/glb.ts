type View = { byteOffset?: number; byteLength: number; buffer: number }
type Named = { name?: string }
type Primitive = {
  attributes: Record<string, number>
  indices?: number
  mode?: number
  extensions?: Record<string, unknown>
}
type Model = {
  buffers: { byteLength: number }[]
  bufferViews?: View[]
  images?: (Named & { bufferView: number; mimeType: string })[]
  textures?: { source: number; sampler?: number }[]
  samplers?: { magFilter?: number; minFilter?: number }[]
  nodes?: Named[]
  skins?: { joints: number[] }[]
  meshes?: (Named & { primitives: Primitive[] })[]
  accessors?: { count: number; type: string; componentType: number }[]
  materials?: Named[]
  animations?: Named[]
}

/** Read embedded pictures without loading a renderer. Keep unknown glTF fields intact on write. */
export function glbPictures(source: Uint8Array) {
  const bytes = Buffer.from(source.buffer, source.byteOffset, source.length)
  const end = 20 + bytes.readUInt32LE(12)
  if (
    bytes.toString('ascii', 0, 4) !== 'glTF' ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length ||
    bytes.readUInt32LE(16) !== 0x4e4f534a ||
    end > bytes.length ||
    end % 4
  )
    throw Error('Use a binary glTF 2 model.')
  const model: Model = JSON.parse(bytes.toString('utf8', 20, end))
  if (
    end !== bytes.length &&
    (bytes.readUInt32LE(end + 4) !== 0x004e4942 || bytes.readUInt32LE(end) + end + 8 !== bytes.length)
  )
    throw Error('Check the binary chunk of the model.')
  const binary = bytes.subarray(end + 8)
  const nearest = new Set<number>()
  for (const texture of model.textures ?? []) {
    const sampler = texture.sampler === undefined ? undefined : model.samplers?.[texture.sampler]
    if (sampler?.magFilter === 9728 || [9728, 9984, 9986].includes(sampler?.minFilter ?? 0)) nearest.add(texture.source)
  }
  const images = (model.images ?? []).map(({ name, bufferView, mimeType }, index) => {
    const view = model.bufferViews?.[bufferView]
    const start = view?.byteOffset ?? 0
    if (
      !view ||
      view.buffer !== 0 ||
      !Number.isSafeInteger(start) ||
      start < 0 ||
      !Number.isSafeInteger(view.byteLength) ||
      view.byteLength < 1 ||
      start + view.byteLength > binary.length
    )
      throw Error('Embed the texture in the model.')
    return {
      index,
      name,
      mimeType,
      nearest: nearest.has(index),
      bytes: binary.subarray(start, start + view.byteLength),
    }
  })
  const joints = new Set(
    (model.skins ?? []).flatMap((skin) => skin.joints.flatMap((index) => model.nodes?.[index]?.name ?? [])),
  )
  function replace(pictures: ReadonlyMap<number, Uint8Array>) {
    if (!pictures.size) return bytes
    const parts: Uint8Array[] = []
    let offset = 0,
      delta = 0
    const startOf = (index: number) => model.bufferViews![model.images![index]!.bufferView]!.byteOffset ?? 0
    for (const [index, png] of [...pictures].toSorted(([a], [b]) => startOf(a) - startOf(b))) {
      const image = model.images![index]!
      const view = model.bufferViews![image.bufferView]!
      const start = view.byteOffset ?? 0
      const stop = start + view.byteLength
      if (start - delta < offset) throw Error('Use separate, ordered buffer views for the pictures.')
      parts.push(binary.subarray(offset, start - delta), png, Buffer.alloc((view.byteLength - png.length) & 3))
      const change = png.length + ((view.byteLength - png.length) & 3) - view.byteLength
      for (const other of model.bufferViews!) {
        if (other === view) continue
        const at = other.byteOffset ?? 0
        if (at < stop && at + other.byteLength > start) throw Error('Use separate buffer views for pictures.')
        if (at >= stop) other.byteOffset = at + change
      }
      view.byteLength = png.length
      image.mimeType = 'image/png'
      offset = stop - delta
      delta += change
    }
    parts.push(binary.subarray(offset))
    const data = Buffer.concat(parts)
    model.buffers[0]!.byteLength = data.length
    const json = Buffer.from(JSON.stringify(model))
    const padding = Buffer.alloc(-json.length & 3, 32)
    const header = Buffer.from(bytes.subarray(0, 20))
    header.writeUInt32LE(28 + json.length + padding.length + data.length, 8)
    header.writeUInt32LE(json.length + padding.length, 12)
    const chunk = Buffer.from(bytes.subarray(end, end + 8))
    chunk.writeUInt32LE(data.length)
    return Buffer.concat([header, json, padding, chunk, data])
  }
  return { model, images, joints, replace }
}
