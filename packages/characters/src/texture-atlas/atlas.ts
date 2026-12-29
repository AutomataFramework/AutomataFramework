import { bodyRegions3D, dyeSkin3D } from './skin.ts'
import { skinForAtlas } from '../hair-cards/lashes.ts'
import { convertPicture, dilateGutter, uvCoverage, writePng } from '@automataframework/world-builder/pictures'
import type { Appearance } from '../recipe/schema.ts'
import type { BodyMesh, surface } from '../garment-cut/garment-fit.ts'
import { clamp } from '@automataframework/core'
import type { Patch3D } from '../garment-detail/patch.ts'
import { dyes3D, patchLight3D } from '../garment-detail/weave.ts'
import { cardAlpha3D, hairTone3D, lashTuft, scalpBand, solidTufts, tufts, wispTuft } from '../hair/texture.ts'
import { margin, packPatches3D } from './pack.ts'

const size = 2048
const tile = 1024
const cardSize = 64

function cardTexture(tuft: number, base: number[], palette?: readonly string[]) {
  const light = hairTone3D(tuft / tufts, 0)[1]
  const rgb = base.map((value) => Math.round(value * light))
  const pixels = new Uint8Array(cardSize * cardSize * 4)
  for (let y = 0; y < cardSize; y++)
    for (let x = 0; x < cardSize; x++) {
      const at = 4 * (y * cardSize + x)
      pixels.set(rgb, at)
      pixels[at + 3] = Math.round(255 * cardAlpha3D(tuft, (x + 0.5) / cardSize, (y + 0.5) / cardSize))
    }
  const image = { width: cardSize, height: cardSize, pixels }
  return writePng(palette ? convertPicture(image, palette, { dither: false }) : image, true)
}

function sourceSkin(body: BodyMesh) {
  const texture = body.material.texture
  if (!texture) throw new Error('The base needs a skin texture.')
  const { width, height, pixels: rows } = skinForAtlas(texture.bytes)
  const alpha = texture.bytes[25] === 6
  if (width !== size || height !== size || (!alpha && texture.bytes[25] !== 2))
    throw new Error('Expected a 2048 by 2048 RGB or RGBA skin.')
  const stride = size * 4
  const pixels = new Uint8Array(tile * tile * 4).fill(255)
  for (let y = 0; y < tile; y++)
    for (let x = 0; x < tile; x++) {
      const first = 2 * y * stride + 8 * x
      const target = 4 * (y * tile + x)
      const a = rows[first + 3]!,
        b = rows[first + 7]!
      const c = rows[first + stride + 3]!,
        d = rows[first + stride + 7]!
      const total = a + b + c + d
      // RGB skins supply shading. In RGBA skins, transparent texels reserve
      // space for dye and must not darken the painted edge beside them.
      for (let channel = 0; channel < 3; channel++) {
        const at = first + channel
        const sum = a * rows[at]! + b * rows[at + 4]! + c * rows[at + stride]! + d * rows[at + stride + 4]!
        pixels[target + channel] = total ? Math.round(sum / total) : 180
      }
      if (!total) pixels[target + 3] = 0
    }
  return { pixels, alpha }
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
  outfit: {
    layers: (Pick<Surface, 'indices'> & { patches: Patch3D[]; joints: number[]; extraUVs?: [number, number][] })[]
  },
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
  const { pixels: skin, alpha } = sourceSkin(body)
  if (recipe.skin !== 'source') dyeSkin3D(body, regions, skin, tile, channels(recipe.skin), alpha)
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
  let cursor = 0
  for (const { patches: tiles, extraUVs = [] } of outfit.layers) {
    const count = tiles.reduce((sum, p) => sum + p.nu * p.nv, 0)
    const start = cursor
    cursor += 2 * count
    const added: number[] = []
    const uv = (index: number) => (index < count * 2 ? fabric[start + index]! : added[index - 2 * count]!)
    for (const [a, b] of extraUVs)
      for (let axis = 0; axis < 2; axis++) added.push((uv(2 * a + axis) + uv(2 * b + axis)) / 2)
    fabric.splice(cursor, 0, ...added)
    cursor += added.length
  }
  const bright = channels(recipe.hair.highlight)
  const under = scalpColour(body, skin)
  const base = channels(recipe.hair.base)
  for (let y = 0; y < tile; y++) {
    pixels.set(skin.subarray(y * tile * 4, (y + 1) * tile * 4), y * size * 4)
    for (let x = 0; x < tile; x++) {
      const u = (x - 10) / (tile - 20),
        v = clamp((y - 10) / (tile - 20))
      const tone = hairTone3D(v > scalpBand ? u : (clamp(u, 0, 0.99999) * solidTufts) / tufts, v)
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
  const hairUv: number[] = []
  const cardUv: number[] = []
  for (let i = 0; i < hair.coordinates.length; i += 2) {
    const u = hair.coordinates[i]!,
      v = hair.coordinates[i + 1]!
    const place = u * tufts
    const across = v > scalpBand ? u : clamp(place / solidTufts)
    hairUv.push((10 + across * (tile - 20)) / size, (tile + 10 + v * (tile - 20)) / size)
    cardUv.push(clamp(place - Math.floor(place)), clamp(v / scalpBand))
  }
  const coordinates = {
    body: body.coordinates.map((value) => value / 2),
    garment: fabric,
    hair: hairUv,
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
  if (alpha)
    for (let y = 0; y < tile; y++)
      for (let x = 0; x < tile; x++) if (skin[4 * (y * tile + x) + 3]) coverage[y * size + x] = 1
  // A packed patch already owns its painted margin. Do not blend it
  // with a neighbouring patch when filling unpainted atlas texels.
  for (const slot of slots)
    for (let y = slot.y - margin; y < slot.y + slot.height + margin; y++) {
      const start = y * size + tile + slot.x - margin
      coverage.fill(1, start, start + slot.width + 2 * margin)
    }
  const atlas = dilateGutter(image, coverage)
  return {
    coordinates,
    png: writePng(palette ? convertPicture(atlas, palette, { dither: false }) : atlas),
    cards: { uv: cardUv, wisp: cardTexture(wispTuft, base, palette), lash: cardTexture(lashTuft, base, palette) },
  }
}
