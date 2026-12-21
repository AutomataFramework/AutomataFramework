import { inflateSync } from 'node:zlib'
import { convertPicture3D, downscale, dilateGutter, uvCoverage, writePng } from '@automataframework/build-3d'
import type { Appearance3D } from '../appearance-schema/schema.ts'
import type { BodyMesh, surface } from '../garment-fit/garment-fit.ts'
import { garmentColour3D } from '../garment-pattern/garment-pattern.ts'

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

type Surface = ReturnType<typeof surface>
export function buildAtlas3D(
  body: BodyMesh,
  outfit: { layers: Surface[] },
  hair: Surface,
  recipe: Appearance3D,
  palette?: readonly string[],
) {
  const image = { width: size, height: size, pixels: new Uint8Array(size * size * 4) }
  const swatches = new Map<string, number[]>()
  function paint(x: number, y: number, colour: string) {
    let rgba = swatches.get(colour)
    if (!rgba) {
      const rgb = parseInt(colour.slice(1), 16)
      rgba = [rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255]
      swatches.set(colour, rgba)
    }
    image.pixels.set(rgba, 4 * (size * y + x))
  }
  const skin = recipe.skin === 'source' ? sourceSkin(body) : undefined
  const panels = recipe.outfit.flatMap((garment) =>
    garment.panels.map((panel) => {
      const prefix = panel.id + '.'
      const trim = (garment.seams ?? [])
        .flatMap((seam) => (seam.trim ? seam.join : []))
        .filter((edge) => edge.startsWith(prefix))
        .map((edge) => edge.slice(prefix.length))
      return { garment, panel, trim }
    }),
  )
  const across = Math.ceil(Math.sqrt(panels.length))
  const width = Math.floor(tile / across)
  const inset = Math.min(10, Math.floor(width / 6))
  const fabric: number[] = []
  for (const [index, { garment: item, panel, trim }] of panels.entries()) {
    const left = tile + (index % across) * width,
      top = Math.floor(index / across) * width
    const span = width - 2 * inset
    for (let y = 0; y < width; y++)
      for (let x = 0; x < width; x++)
        paint(left + x, top + y, garmentColour3D(item, (x - inset) / span, (y - inset) / span, trim))
    for (let row = 0; row < panel.nv; row++)
      for (let col = 0; col < panel.nu; col++)
        fabric.push(
          (left + inset + (span * col) / (panel.nu - 1)) / size,
          (top + inset + (span * row) / (panel.nv - 1)) / size,
        )
  }
  for (let y = 0; y < tile; y++) {
    if (skin) image.pixels.set(skin.pixels.subarray(y * tile * 4, (y + 1) * tile * 4), y * size * 4)
    for (let x = 0; x < tile; x++) {
      if (!skin) paint(x, y, recipe.skin)
      paint(x, tile + y, Math.abs(x - tile * 0.35 + y * 0.14) < 60 ? recipe.hair.highlight : recipe.hair.base)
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
    ...outfit.layers.map(({ indices, coordinates: local }) => {
      const start = offset
      offset += local.length
      return { indices, coordinates: fabric.slice(start, offset) }
    }),
    // Every lock and cubic piece spans the same UV square.
    {
      indices: hair.indices.slice(0, ((hair.pins[2] ?? hair.positions.length / 3) / 2 - 1) * 6),
      coordinates: coordinates.hair,
    },
  ])
  const atlas = dilateGutter(image, coverage)
  return { coordinates, png: writePng(palette ? convertPicture3D(atlas, palette, { dither: false }) : atlas) }
}
