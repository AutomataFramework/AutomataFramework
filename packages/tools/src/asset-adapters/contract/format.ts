import { readPngChunks } from '@automataframework/core'
import type { AssetCapability } from './contract.ts'

export const limit = 512 * 1024 * 1024
export function extension(capability: AssetCapability, bytes: Uint8Array) {
  if (!(bytes instanceof Uint8Array) || bytes.length > limit) throw Error('Expected at most 512 MB of asset data.')
  const head = Buffer.from(bytes.subarray(0, 12)).toString('latin1')
  if (capability === 'model3D') {
    if (head.startsWith('glTF')) return 'glb'
  } else if (['image', 'pbr', 'hdri'].includes(capability)) {
    if (head.startsWith('\x89PNG\r\n\x1a\n') || /^(\xff\xd8\xff|RIFF.{4}WEBP)/s.test(head)) return 'png'
    if (
      capability === 'image' &&
      /^\s*(?:<\?xml[^>]*>\s*)?<svg(?:\s|\/?>)/.test(Buffer.from(bytes.subarray(0, 1024)).toString())
    )
      return 'svg'
  } else {
    if (head.length >= 12 && head.startsWith('RIFF') && head.slice(8, 12) === 'WAVE') return 'wav'
    if (head.startsWith('OggS')) return 'ogg'
    if (/^(ID3|\xff[\xe0-\xff])/.test(head)) return 'mp3'
  }
  throw Error('Unexpected file format for ' + capability + '.')
}

export function pngPixels(bytes: Uint8Array) {
  const chunks = readPngChunks(bytes)
  const header = chunks[0]
  if (
    header?.type !== 'IHDR' ||
    header.data.length !== 13 ||
    !chunks.some(({ type, data }) => type === 'IDAT' && data.length)
  )
    throw Error('Invalid PNG data.')
  const data = Buffer.from(header.data)
  const pixels = data.readUInt32BE() * data.readUInt32BE(4)
  if (!pixels || !Number.isSafeInteger(pixels)) throw Error('Invalid PNG size.')
  return pixels
}

export function checkFormat(capability: AssetCapability, bytes: Uint8Array, format: string) {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const invalid = Error('Invalid ' + format + ' output.')
  if (extension(capability, bytes) !== format) throw invalid
  if (format === 'png') pngPixels(bytes)
  if (format === 'svg') {
    const text = data.toString().trimEnd()
    if (!text.endsWith('</svg>') && !/<svg[^>]*\/>$/.test(text)) throw invalid
  }
  if (
    format === 'glb' &&
    (data.length < 20 ||
      data.readUInt32LE(4) !== 2 ||
      data.readUInt32LE(8) !== data.length ||
      data.toString('ascii', 16, 20) !== 'JSON' ||
      data.readUInt32LE(12) < 2 ||
      data.readUInt32LE(12) + 20 > data.length)
  )
    throw invalid
  if (
    format === 'wav' &&
    (data.length < 44 ||
      data.readUInt32LE(4) + 8 !== data.length ||
      data.indexOf('fmt ') < 12 ||
      data.indexOf('data') < 12)
  )
    throw invalid
}
