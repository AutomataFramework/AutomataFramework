import { bodyRegions3D, dyeSkin3D } from './skin.ts'
import { inflateSync } from 'node:zlib'
import { convertPicture, dilateGutter, uvCoverage, writePng } from '@automataframework/world-builder'
import type { Appearance } from '../recipe/schema.ts'
import type { BodyMesh, surface } from '../garment-cut/garment-fit.ts'
import { clamp } from '@automataframework/core'
import type { Patch3D } from '../garment-detail/patch.ts'
import { dyes3D, patchLight3D } from '../garment-detail/weave.ts'
import { hairTone3D } from '../hair/texture.ts'
import { margin, packPatches3D } from './pack.ts'

const pngOffset = { width: 16, height: 20, bitDepth: 24, colourType: 25, interlace: 28 }
const skinBitDepth = 8
const pngRgb = 2

const size = 2048
const tile = 1024
function sourceSkin(body: BodyMesh) {
  const texture = body.material.texture
  if (!texture) throw new Error('The base needs a skin texture.')
  const data = Buffer.from(texture.bytes)
  if (
    data.readUInt32BE(pngOffset.width) !== size ||
    data.readUInt32BE(pngOffset.height) !== size ||
    data[pngOffset.bitDepth] !== skinBitDepth ||
    data[pngOffset.colourType] !== pngRgb ||
    data[pngOffset.interlace]
  )
    throw new Error('Expected the published RGB skin.')
  const chunks: Buffer[] = []
  for (let i = 8; i < data.length;) {
    const end = i + 8 + data.readUInt32BE(i)
    if (data.toString('ascii', i + 4, i + 8) === 'IDAT') chunks.push(data.subarray(i + 8, end))
    i = end + 4
  }
  const width = size * 3
  const stride = 1 + width
  const rows = inflateSync(Buffer.concat(chunks), { maxOutputLength: stride * size })
  // Undo each row's filter in place. The first row has nothing above it, and the first pixel nothing beside it.
  let above = new Uint8Array(width)
  for (let start = 0; start < rows.length; start += stride) {
    const filter = rows[start]!
    const row = rows.subarray(start + 1, start + stride)
    if (filter === 2) for (let i = 0; i < width; i++) row[i] = row[i]! + above[i]!
    else if (filter)
      for (let i = 0; i < width; i++) {
        const left = i < 3 ? 0 : row[i - 3]!,
          up = above[i]!
        row[i] =
          row[i]! + (filter === 1 ? left : filter === 3 ? (left + up) >> 1 : paeth(left, up, i < 3 ? 0 : above[i - 3]!))
      }
    above = row
  }
  // Average each two-by-two box while it is still packed as RGB.
  const pixels = new Uint8Array(tile * tile * 4).fill(255)
  for (let y = 0; y < tile; y++)
    for (let x = 0; x < tile; x++)
      for (let channel = 0; channel < 3; channel++) {
        const at = 2 * y * stride + 1 + 6 * x + channel
        const sum = rows[at]! + rows[at + 3]! + rows[at + stride]! + rows[at + stride + 3]!
        pixels[4 * (y * tile + x) + channel] = Math.round(sum / 4)
      }
  return pixels
}
function paeth(left: number, up: number, corner: number) {
  const a = Math.abs(up - corner),
    b = Math.abs(left - corner),
    c = Math.abs(left + up - 2 * corner)
  return a <= b && a <= c ? left : b <= c ? up : corner
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))

/** Mean skin colour of the forehead and crown, which the hairline fades into. */
function scalpColour(body: BodyMesh, pixels: Uint8Array) {
  const head = body.rig.joints.findIndex(({ name }) => name === 'head')
  const chosen: number[] = []
  let crown = -Infinity
  for (let i = 1; i < body.positions.length; i += 3) crown = Math.max(crown, body.positions[i]!)
  for (let i = 0; i < body.positions.length / 3; i++)
    if (body.joints[4 * i] === head && body.positions[3 * i + 1]! > crown - 0.08) chosen.push(i)
  return [0, 1, 2].map((channel) => {
    const values = chosen.map((i) => {
      const [x, y] = [0, 1].map((axis) => Math.min(tile - 1, Math.floor(body.coordinates[2 * i + axis]! * tile)))
      return pixels[4 * (y! * tile + x!) + channel]!
    })
    return values.reduce((sum, value) => sum + value, 0) / values.length
  })
}

type Surface = ReturnType<typeof surface>
/**
 * Builds a character texture atlas from body and clothing surfaces.
 * @param body - Shaped body mesh.
 * @param outfit - Garment layers and patches.
 * @param hair - Hair surface.
 * @param recipe - Appearance and paint settings.
 * @param palette - Available colours.
 * @param regions - Body region assignments.
 */
export function buildAtlas(
  body: BodyMesh,
  outfit: { layers: (Pick<Surface, 'indices'> & { patches: Patch3D[]; joints: number[] })[] },
  hair: Surface,
  recipe: Appearance,
  palette?: readonly string[],
  regions = bodyRegions3D(body, body.faceFrame.reference),
) {
  const image = { width: size, height: size, pixels: new Uint8Array(size * size * 4) }
  const { pixels } = image
  const dye = dyes3D()
  function paint(x: number, y: number, colour: string, light = 0) {
    const at = 4 * (size * y + x)
    const { shades, from } = dye(colour, light)
    for (let channel = 0; channel < 3; channel++) pixels[at + channel] = shades[from + channel]!
    pixels[at + 3] = 255
  }
  const skin = sourceSkin(body)
  if (recipe.skin !== 'source') dyeSkin3D(body, regions, skin, tile, channels(recipe.skin))
  const patches = outfit.layers.flatMap((layer) => layer.patches)
  const slots = packPatches3D(patches, tile, size)
  const fabric: number[] = []
  for (const [index, patch] of patches.entries()) {
    const slot = slots[index]!
    const light = patchLight3D(patch, patch.width / slot.width, index)
    for (let y = -margin; y < slot.height + margin; y++)
      for (let x = -margin; x < slot.width + margin; x++) {
        const u = clamp((x + 0.5) / slot.width),
          v = clamp((y + 0.5) / slot.height)
        paint(tile + slot.x + x, slot.y + y, patch.paint.colour(u, v), light(u, v))
      }
    for (let row = 0; row < patch.nv; row++)
      for (let column = 0; column < patch.nu; column++)
        fabric.push(
          (tile + slot.x + slot.width * (patch.columns?.[column] ?? column / (patch.nu - 1))) / size,
          (slot.y + slot.height * (patch.rows?.[row] ?? row / (patch.nv - 1))) / size,
        )
  }
  const bright = channels(recipe.hair.highlight)
  const under = scalpColour(body, skin)
  const base = channels(recipe.hair.base)
  for (let y = 0; y < tile; y++) {
    pixels.set(skin.subarray(y * tile * 4, (y + 1) * tile * 4), y * size * 4)
    for (let x = 0; x < tile; x++) {
      const tone = hairTone3D((x - 10) / (tile - 20), clamp((y - 10) / (tile - 20)))
      const shine = tone[0],
        light = tone[1],
        bare = tone[2]
      const at = 4 * (size * (tile + y) + x)
      for (let i = 0; i < 3; i++)
        pixels[at + i] = Math.min(
          255,
          Math.round((base[i]! + (bright[i]! - base[i]!) * shine) * light * (1 - bare) + under[i]! * bare),
        )
      pixels[at + 3] = 255
    }
  }
  const remap = (mesh: Surface, x: number, y: number) =>
    mesh.coordinates.map((value, i) => ((i % 2 ? y : x) + 10 + value * (tile - 20)) / size)
  const coordinates = {
    body: body.coordinates.map((value) => value / 2),
    garment: fabric,
    hair: remap(hair, 0, tile),
  }
  let offset = 0
  const coverage = uvCoverage(image, [
    { indices: body.indices, coordinates: coordinates.body },
    ...outfit.layers.map(({ indices, joints }) => {
      const start = offset
      offset += joints.length / 2
      return { indices, coordinates: fabric.slice(start, offset) }
    }),
    { indices: [0, 1, 2, 0, 2, 3], coordinates: [0, 0.5, 0.5, 0.5, 0.5, 1, 0, 1] },
  ])
  const atlas = dilateGutter(image, coverage)
  return { coordinates, png: writePng(palette ? convertPicture(atlas, palette, { dither: false }) : atlas) }
}
