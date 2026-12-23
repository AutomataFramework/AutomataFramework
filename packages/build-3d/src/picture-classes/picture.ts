import { readRgba3D } from '@automataframework/3d/bake'
import { decodeJpeg } from '../codecs/decode.ts'
import { platformPicture, type OpenBrowser } from './decode.ts'

const named = (bytes: Buffer) => /\bsRGB\b/i.test(bytes.toString('latin1').replaceAll('\0', ''))
function profile(data: Buffer) {
  // ICC v2 and v4 store the profile name in a description or a multilingual tag.
  if (data.toString('ascii', 36, 40) !== 'acsp') return named(data) ? 'srgb' : 'other'
  for (let index = 0; index < data.readUInt32BE(128); index++) {
    const entry = 132 + 12 * index
    if (data.toString('ascii', entry, entry + 4) !== 'desc') continue
    const start = data.readUInt32BE(entry + 4)
    const description = data.subarray(start, start + data.readUInt32BE(entry + 8))
    const format = description.toString('ascii', 0, 4)
    if (format === 'desc' && named(description.subarray(12, 12 + description.readUInt32BE(8)))) return 'srgb'
    if (format === 'mluc') {
      for (let record = 0; record < description.readUInt32BE(8); record++) {
        const offset = 16 + record * 12
        const position = description.readUInt32BE(offset + 8)
        if (named(description.subarray(position, position + description.readUInt32BE(offset + 4)))) return 'srgb'
      }
    }
  }
  return 'other'
}

export async function decodePicture(data: Buffer, browser?: OpenBrowser) {
  let alpha = false,
    progressive = false
  let key: Buffer | undefined
  const spaces = new Set<string>()
  const webp = data.toString('ascii', 8, 12) === 'WEBP'
  const png = data.toString('hex', 0, 8) === '89504e470d0a1a0a'
  if (png) {
    let compressed: Buffer | undefined
    alpha = data[25] === 4 || data[25] === 6
    for (let start = 8; start + 12 <= data.length;) {
      const name = data.toString('ascii', start + 4, start + 8)
      const part = data.subarray(start + 8, start + 8 + data.readUInt32BE(start))
      start += 12 + part.length
      if (name === 'IEND') break
      if (name === 'tRNS') {
        alpha = true
        if (data[25] === 0 || data[25] === 2) key = part
      }
      if (name === 'sRGB') spaces.add('srgb')
      if (name === 'gAMA') spaces.add(part.readUInt32BE() === 45455 ? 'srgb' : 'other')
      if (name === 'cHRM') {
        const standard = [31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000]
        spaces.add(standard.every((value, index) => part.readUInt32BE(index * 4) === value) ? 'primaries' : 'other')
      }
      if (name === 'iCCP') {
        compressed = part.subarray(part.indexOf(0) + 2)
      }
    }
    if (compressed) {
      const stream = new Blob([Uint8Array.from(compressed)]).stream().pipeThrough(new DecompressionStream('deflate'))
      spaces.add(profile(Buffer.from(await new Response(stream).arrayBuffer())))
    }
    if (spaces.has('primaries') && !spaces.has('other')) spaces.add('srgb')
  } else if (webp) {
    for (let start = 12; start + 8 <= data.length;) {
      const name = data.toString('ascii', start, start + 4)
      const size = data.readUInt32LE(start + 4)
      if (name === 'VP8X') alpha = !!(data[start + 8]! & 16)
      if (name === 'VP8L') alpha = !!(data[start + 12]! & 16)
      if (name === 'ICCP') spaces.add(profile(data.subarray(start + 8, start + 8 + size)))
      start += 8 + size + (size % 2)
    }
  } else {
    const pieces: Buffer[] = []
    for (let start = 2; start + 4 <= data.length && data[start] === 255;) {
      if (data[start + 1] === 255) {
        start++
        continue
      }
      const marker = data[start + 1]
      if (marker === 218 || marker === 217) break
      if (marker === 194) progressive = true
      const end = start + 2 + data.readUInt16BE(start + 2)
      if (marker === 226 && data.toString('ascii', start + 4, start + 16) === 'ICC_PROFILE\0')
        pieces[data[start + 16]! - 1] = data.subarray(start + 18, end)
      start = end
    }
    if (pieces.length) spaces.add(profile(Buffer.concat(pieces)))
  }
  const image = webp || progressive ? await platformPicture(data, browser) : png ? readRgba3D(data) : decodeJpeg(data)
  if (key) {
    const { pixels } = image
    const red = key.readUInt16BE()
    const green = key.length === 2 ? red : key.readUInt16BE(2)
    const blue = key.length === 2 ? red : key.readUInt16BE(4)
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i] === red && pixels[i + 1] === green && pixels[i + 2] === blue) pixels[i + 3] = 0
  }
  return { image, alpha, spaces, platformDecode: 'platformDecode' in image ? image.platformDecode : undefined }
}
