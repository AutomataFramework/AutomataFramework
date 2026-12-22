import { inflateSync } from 'node:zlib'
import { convertPicture3D, downscale, dilateGutter, uvCoverage, writePng } from '@automataframework/build-3d'
import type { Appearance3D } from '../appearance-schema/schema.ts'
import type { BodyMesh, surface } from '../garment-fit/garment-fit.ts'
import { clamp } from '@automataframework/core'
import type { Patch3D } from '../garment-patch/patch.ts'
import { litColour3D, patchLight3D } from '../garment-pattern/weave.ts'
import { hairTone3D } from '../hair-texture/texture.ts'
import { margin, packPatches3D } from './pack.ts'

const size = 2048
const tile = 1024
function sourceSkin(body: BodyMesh) {
  const texture = body.material.texture
  if (!texture) throw new Error('The base needs a skin texture.')
  const data = Buffer.from(texture.bytes)
  if (data.readUInt32BE(16) !== size || data.readUInt32BE(20) !== size || data[24] !== 8 || data[25] !== 2 || data[28])
    throw new Error('Expected the published RGB skin.')
  const chunks: Buffer[] = []
  for (let i = 8; i < data.length;) {
    const end = i + 8 + data.readUInt32BE(i)
    if (data.toString('ascii', i + 4, i + 8) === 'IDAT') chunks.push(data.subarray(i + 8, end))
    i = end + 4
  }
  const stride = 1 + size * 3
  const rows = inflateSync(Buffer.concat(chunks), { maxOutputLength: stride * size })
  const pixels = new Uint8Array(size * size * 4).fill(255)
  let target = 0
  for (let row = 0; row < rows.length; row += stride) {
    const filter = rows[row]!
    for (let i = row + 1; i < row + stride; i++) {
      const left = i > row + 3 ? rows[i - 3]! : 0,
        above = rows[i - stride] ?? 0,
        corner = i > row + 3 ? (rows[i - stride - 3] ?? 0) : 0
      const a = Math.abs(above - corner),
        b = Math.abs(left - corner),
        c = Math.abs(left + above - 2 * corner)
      const paeth = a <= b && a <= c ? left : b <= c ? above : corner
      const predict =
        filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? above : filter === 3 ? (left + above) >> 1 : paeth
      rows[i] = rows[i]! + predict
      pixels[target++] = rows[i]!
      if (target % 4 === 3) target++
    }
  }
  return downscale({ width: size, height: size, pixels }, tile)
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
export function buildAtlas3D(
  body: BodyMesh,
  outfit: { layers: (Pick<Surface, 'indices'> & { patches: Patch3D[]; joints: number[] })[] },
  hair: Surface,
  recipe: Appearance3D,
  palette?: readonly string[],
) {
  const image = { width: size, height: size, pixels: new Uint8Array(size * size * 4) }
  function paint(x: number, y: number, colour: string, light = 0) {
    const at = 4 * (size * y + x)
    image.pixels.set(litColour3D(parseInt(colour.slice(1), 16), light), at)
    image.pixels[at + 3] = 255
  }
  const skin = recipe.skin === 'source' ? sourceSkin(body) : undefined
  const patches = outfit.layers.flatMap((layer) => layer.patches)
  const slots = packPatches3D(patches, tile, size)
  const fabric: number[] = []
  for (const [index, patch] of patches.entries()) {
    const slot = slots[index]!
    const texel = patch.width / slot.width
    for (let y = -margin; y < slot.height + margin; y++)
      for (let x = -margin; x < slot.width + margin; x++) {
        const u = clamp((x + 0.5) / slot.width),
          v = clamp((y + 0.5) / slot.height)
        paint(tile + slot.x + x, slot.y + y, patch.paint.colour(u, v), patchLight3D(patch, u, v, texel, index))
      }
    for (let row = 0; row < patch.nv; row++)
      for (let column = 0; column < patch.nu; column++)
        fabric.push(
          (tile + slot.x + slot.width * (patch.columns?.[column] ?? column / (patch.nu - 1))) / size,
          (slot.y + slot.height * (patch.rows?.[row] ?? row / (patch.nv - 1))) / size,
        )
  }
  const bright = channels(recipe.hair.highlight)
  const under = skin ? scalpColour(body, skin.pixels) : channels(recipe.skin)
  const hairColour = channels(recipe.hair.base).map((base, i) => ({ base, shine: bright[i]!, skin: under[i]! }))
  for (let y = 0; y < tile; y++) {
    if (skin) image.pixels.set(skin.pixels.subarray(y * tile * 4, (y + 1) * tile * 4), y * size * 4)
    for (let x = 0; x < tile; x++) {
      if (!skin) paint(x, y, recipe.skin)
      const [shine, light, bare] = hairTone3D((x - 10) / (tile - 20), clamp((y - 10) / (tile - 20)))
      hairColour.forEach((channel, i) => {
        image.pixels[4 * (size * (tile + y) + x) + i] = Math.min(
          255,
          Math.round(
            (channel.base + (channel.shine - channel.base) * shine) * light * (1 - bare) + channel.skin * bare,
          ),
        )
      })
      image.pixels[4 * (size * (tile + y) + x) + 3] = 255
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
  return { coordinates, png: writePng(palette ? convertPicture3D(atlas, palette, { dither: false }) : atlas) }
}
