import { crc32, inflateSync } from 'node:zlib'
import type { Mesh3D, Model3D } from '@automataframework/3d/scene'
import { pictures } from './figure.ts'

const { decodeJpeg, downscale, uvCoverage, dilateGutter, writePng } = pictures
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

function surfaces(model: Model3D) {
  const groups = new Map<number, Mesh3D[]>()
  for (const mesh of model.meshes) {
    const texture = mesh.material.texture
    if (!texture) continue
    const image = model.source.textures[texture.index]!.source
    if (!groups.has(image)) groups.set(image, [])
    groups.get(image)!.push(mesh)
  }
  return groups
}

export function prepareTextures(model: Model3D) {
  const images = new Map<number, Uint8Array>()
  for (const [index, meshes] of surfaces(model)) {
    const { mimeType, bytes } = meshes[0]!.material.texture!
    const image = downscale(mimeType === 'image/jpeg' ? decodeJpeg(bytes) : readPng(bytes))
    images.set(index, writePng(dilateGutter(image, uvCoverage(image, meshes))))
  }
  return images
}

export function checkTextures(model: Model3D, report: (message: string) => void) {
  for (const [index, meshes] of surfaces(model)) {
    const image = readPng(meshes[0]!.material.texture!.bytes)
    const size = Math.max(image.width, image.height)
    if (size < 1024 || size > 2048) {
      report('Texture ' + (index + 1) + ' is ' + size + ' pixels on its longer side and needs 1024 to 2048.')
      continue
    }
    const mask = uvCoverage(image, meshes)
    // Dilate a binary mask so inspection covers exactly the same eight rings as preparation.
    const pixels = new Uint8Array(image.pixels.length)
    mask.forEach((covered, slot) => {
      pixels[slot * 4] = covered
    })
    const rings = dilateGutter({ ...image, pixels }, mask)
    if (
      mask.some(
        (covered, slot) =>
          !covered && rings.pixels[slot * 4] && (!image.pixels[slot * 4 + 3] || !image.pixels.readUIntBE(slot * 4, 3)),
      )
    )
      report('Texture ' + (index + 1) + ' has an unpainted texel within 8 texels of a UV edge.')
  }
}
