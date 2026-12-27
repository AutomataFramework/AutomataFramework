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

/**
 * Read embedded pictures without loading a renderer. Keep unknown glTF fields intact on write.
 * @param bytes - GLB containing embedded images.
 */
export function glbPictures(bytes: Uint8Array) {
  if (bytes.length < 20) throw Error('Use a binary glTF 2 model.')
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const end = 20 + header.getUint32(12, true)
  if (
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== bytes.length ||
    header.getUint32(16, true) !== 0x4e4f534a ||
    end > bytes.length ||
    end % 4
  )
    throw Error('Use a binary glTF 2 model.')
  const model: Model = JSON.parse(new TextDecoder().decode(bytes.subarray(20, end)))
  if (
    end !== bytes.length &&
    (end + 8 > bytes.length ||
      header.getUint32(end + 4, true) !== 0x004e4942 ||
      header.getUint32(end, true) + end + 8 !== bytes.length)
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
      parts.push(binary.subarray(offset, start - delta), png, new Uint8Array((view.byteLength - png.length) & 3))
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
    const length = binary.length + delta
    model.buffers[0]!.byteLength = length
    const json = new TextEncoder().encode(JSON.stringify(model))
    const chunk = 20 + json.length + (-json.length & 3)
    const output = new Uint8Array(chunk + 8 + length)
    const view = new DataView(output.buffer)
    output.set(bytes.subarray(0, 20))
    view.setUint32(8, output.length, true)
    view.setUint32(12, chunk - 20, true)
    output.set(json, 20)
    output.fill(32, 20 + json.length, chunk)
    view.setUint32(chunk, length, true)
    view.setUint32(chunk + 4, 0x004e4942, true)
    let position = chunk + 8
    for (const part of parts) {
      output.set(part, position)
      position += part.length
    }
    return output
  }
  return { model, images, joints, replace }
}
