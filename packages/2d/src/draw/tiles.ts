import { rendererShared, type Renderer, type RendererKey } from '@automataframework/core'
import { blockSide, tilemap2D } from '../scene/tilemap.ts'
import { drawOnPlane2D, nextSprite, started } from '../renderer/renderer.ts'
import type { Picture } from '../renderer/pictures.ts'

type Block = { sheet: Picture; cells: readonly number[]; picture: Picture; frame: number }
type Blocks = Map<string, Block>

function clear(blocks: Blocks) {
  for (const { picture } of blocks.values()) picture.atlas.destroy()
  blocks.clear()
}

/** @internal */
export const tileBlocks: RendererKey<Blocks> = rendererShared('tileBlocks2D', {
  create: () => new Map(),
  shutdown: clear,
  stop: clear,
})

/** @internal */
export function releaseOldBlocks(renderer: Renderer) {
  const frame = started(renderer).frame
  const blocks = renderer.shared(tileBlocks)
  for (const [key, block] of blocks) {
    if (block.frame === frame) continue
    block.picture.atlas.destroy()
    blocks.delete(key)
  }
}

// The sheet already holds premultiplied display bytes. Copy rows without another canvas conversion.
function bake(sheet: Picture, cells: readonly number[], size: number) {
  const columns = Math.floor(sheet.width / size)
  const count = columns * Math.floor(sheet.height / size)
  const source = (sheet.atlas.texture.image as { data: Uint8Array }).data
  const side = blockSide * size
  const pixels = new Uint8Array(side * side * 4)
  for (const [index, tile] of cells.entries()) {
    if (!tile) continue
    if (tile > count) throw RangeError('Tile ' + tile + ' is outside "' + sheet.atlas.name + '".')
    const left = ((tile - 1) % columns) * size
    const top = Math.floor((tile - 1) / columns) * size
    const x = (index % blockSide) * size
    const y = Math.floor(index / blockSide) * size
    for (let row = 0; row < size; row++) {
      const start = ((top + row) * sheet.width + left) * 4
      pixels.set(source.subarray(start, start + size * 4), ((y + row) * side + x) * 4)
    }
  }
  return pixels
}

type Source = { sheet: Picture; cells: readonly number[]; size: number }
function baked(renderer: Renderer, key: string, { sheet, cells, size }: Source) {
  const blocks = renderer.shared(tileBlocks)
  const { cards, frame } = started(renderer)
  const current = blocks.get(key)
  const side = blockSide * size
  if (
    current &&
    current.sheet === sheet &&
    current.picture.width === side &&
    (current.cells === cells || cells.every((tile, index) => tile === current.cells[index]))
  ) {
    current.cells = cells
    current.frame = frame
    return current.picture
  }
  if (side > cards.owner.gpu.limits.maxTextureSize || size > Math.min(sheet.width, sheet.height))
    throw RangeError('Choose a tile size that fits the sheet and a 32 by 32 block.')
  const pixels = bake(sheet, cells, size)
  const atlas = cards.owner.texture(key, {
    width: side,
    height: side,
    format: 'rgba8unorm',
    filter: 'nearest',
    use: ['read'],
  })
  atlas.write(pixels)
  current?.picture.atlas.destroy()
  const picture = { atlas, width: side, height: side, left: 0, share: 1 }
  blocks.set(key, { sheet, cells, picture, frame })
  return picture
}
/** Draw the tile layers of a map on their assigned planes.
 * @param renderer - Current frame renderer.
 * @param tilemap - Tilemap content id.
 * @example `drawTilemap2D(renderer, 'field')` */
export function drawTilemap2D(renderer: Renderer, tilemap: string): void {
  const { content, textures } = started(renderer)
  if (!content) throw Error('Draw a tilemap during a frame.')
  const { tiles, layers, tileSize: size } = content(tilemap2D, tilemap)
  const sheet = textures.get(tiles)
  if (!sheet) throw Error('Missing tile sheet "' + tiles + '".')
  const side = size * blockSide
  for (const layer of layers) {
    const draw = () => {
      for (const [key, cells] of Object.entries(layer.blocks)) {
        const [column, row] = key.split(',').map(Number)
        const picture = baked(renderer, tilemap + '/' + layer.id + '/' + key, { sheet, cells, size })
        nextSprite(renderer, picture, (column! + 0.5) * side, (row! + 0.5) * side, 1, 1, 0)
      }
    }
    if (layer.plane) drawOnPlane2D(renderer, layer.plane, draw)
    else draw()
  }
}
