import { z } from 'zod'

const index = z.int().nonnegative()
const length = z.int().positive()
const document = z.looseObject({
  asset: z.looseObject({ version: z.literal('2.0') }),
  buffers: z.array(z.object({ uri: z.string(), byteLength: length })).default([]),
  bufferViews: z.array(z.looseObject({ buffer: index, byteOffset: index.default(0), byteLength: length })).default([]),
  images: z.array(z.looseObject({ uri: z.string().optional(), bufferView: index.optional() })).optional(),
})

export function packGlb(gltfJson: unknown, files: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const { buffers, bufferViews, images, ...model } = document.parse(gltfJson)
  const parts = new Map<number, Uint8Array>()
  let size = 0
  function append(uri: string, expected?: number) {
    const bytes = files.get(uri)
    if (!bytes?.length || (expected !== undefined && bytes.length !== expected))
      throw Error('Missing or incomplete glTF file.')
    const byteOffset = size
    parts.set(byteOffset, bytes)
    size += bytes.length + (-bytes.length & 3)
    if (size > 512 * 1024 * 1024) throw Error('Model exceeds 512 MB.')
    return { buffer: 0, byteOffset, byteLength: bytes.length }
  }

  const offsets = buffers.map(({ uri, byteLength }) => append(uri, byteLength))
  for (const view of bufferViews) {
    const source = offsets[view.buffer]
    if (!source || view.byteOffset + view.byteLength > source.byteLength) throw Error('Invalid glTF buffer view.')
    view.byteOffset += source.byteOffset
    view.buffer = 0
  }
  const originalViews = bufferViews.length
  for (const image of images ?? []) {
    const { uri } = image
    if (uri === undefined) {
      if (image.bufferView === undefined || image.bufferView >= originalViews) throw Error('Missing glTF image.')
      continue
    }
    if (!/\.(png|jpe?g)$/i.test(uri)) throw Error('Use JPEG or PNG textures.')
    const mimeType = /\.png$/i.test(uri) ? 'image/png' : 'image/jpeg'
    image.bufferView = bufferViews.push(append(uri)) - 1
    image.mimeType = mimeType
    delete image.uri
  }
  const packed = { ...model, buffers: [{ byteLength: size }], bufferViews, images }
  const json = Buffer.from(JSON.stringify(packed))
  const chunk = 20 + json.length + (-json.length & 3)
  const output = Buffer.alloc(chunk + 8 + size)
  output.writeUInt32LE(0x46546c67, 0)
  output.writeUInt32LE(2, 4)
  output.writeUInt32LE(output.length, 8)
  output.writeUInt32LE(chunk - 20, 12)
  output.writeUInt32LE(0x4e4f534a, 16)
  output.set(json, 20)
  output.fill(32, 20 + json.length, chunk)
  output.writeUInt32LE(size, chunk)
  output.writeUInt32LE(0x004e4942, chunk + 4)
  for (const [offset, bytes] of parts) output.set(bytes, chunk + 8 + offset)
  return output
}
