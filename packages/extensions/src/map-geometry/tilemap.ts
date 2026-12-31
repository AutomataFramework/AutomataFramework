import { extent, ground, rectangle, type MapArea, type MapBounds, type MapGeometry } from './geometry.ts'

export type TilemapSource = {
  tileSize: number
  solid?: Readonly<Record<string, string>>
  layers: readonly { id: string; blocks: Readonly<Record<string, readonly number[]>> }[]
}

export function cellRows() {
  const rows = new Map<number, Set<number>>()
  function add(column: number, row: number) {
    let columns = rows.get(row)
    if (!columns) {
      columns = new Set()
      rows.set(row, columns)
    }
    columns.add(column)
  }
  function areas(kind: MapArea['kind'], size: number): MapArea[] {
    const runs: MapBounds[] = []
    const last = new Map<string, MapBounds>()
    for (const row of [...rows.keys()].toSorted((first, second) => first - second)) {
      const columns = [...rows.get(row)!].toSorted((first, second) => first - second)
      for (let index = 0; index < columns.length;) {
        const start = columns[index]!
        let end = start
        while (columns[index] === end) {
          end++
          index++
        }
        const span = start + ':' + end
        const previous = last.get(span)
        if (previous && previous.y + previous.height === row) previous.height++
        else {
          const run = { x: start, y: row, width: end - start, height: 1 }
          runs.push(run)
          last.set(span, run)
        }
      }
    }
    return runs.map(({ x, y, width, height }, index) => ({
      id: `area-${index + 1}`,
      kind,
      loops2D: [rectangle(x * size, y * size, width * size, height * size)],
    }))
  }
  return { add, areas }
}

/**
 * Merges solid tiles across selected layers and bounds all painted tiles.
 * @param tilemap - Sparse tilemap with 32 by 32 blocks.
 * @param layers - Layer ids to include. Defaults to all layers.
 */
export function geometryOfTilemap(tilemap: TilemapSource, layers?: readonly string[]): MapGeometry {
  const { tileSize, solid } = tilemap
  const cells = cellRows()
  const bounds = extent()
  for (const layer of tilemap.layers) {
    if (layers && !layers.includes(layer.id)) continue
    for (const [key, block] of Object.entries(layer.blocks)) {
      const [column, row] = key.split(',').map(Number)
      for (const [index, tile] of block.entries()) {
        if (!tile) continue
        const x = column! * 32 + (index % 32),
          y = row! * 32 + Math.floor(index / 32)
        bounds.include(x * tileSize, y * tileSize, tileSize, tileSize)
        if (solid && Object.hasOwn(solid, String(tile))) cells.add(x, y)
      }
    }
  }
  return ground(bounds.bounds(), cells.areas('solid', tileSize))
}
