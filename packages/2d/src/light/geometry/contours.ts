import { blockSide, type Tilemap2D } from '../../scene/tilemap.ts'
import type { Edge } from '../shaders/projection.ts'

export type Layer = Tilemap2D['layers'][number]
type Surfaces = Tilemap2D['solid']
type Cells = readonly number[]
const sides = {
  solid: [
    [0, 0, 1, 0],
    [1, 0, 1, 1],
    [1, 1, 0, 1],
    [0, 1, 0, 0],
  ],
  'slope-up': [
    [0, 1, 1, 0],
    [1, 0, 1, 1],
    [1, 1, 0, 1],
  ],
  'slope-down': [
    [0, 0, 1, 1],
    [1, 1, 0, 1],
    [0, 1, 0, 0],
  ],
  'one-way': [],
} as const

export function cell(layer: Layer, x: number, y: number) {
  const column = Math.floor(x / blockSide)
  const row = Math.floor(y / blockSide)
  const index = (y - row * blockSide) * blockSide + x - column * blockSide
  return layer.blocks[column + ',' + row]?.[index] ?? 0
}

// Clockwise runs keep the solid side on the right, including around holes.
export function joinRuns(edges: Iterable<Edge>) {
  const starts = new Map<string, Edge>()
  const ends = new Map<string, Edge>()
  for (const [x, y, u, v] of edges) {
    const direction = Math.sign(u - x) + ',' + Math.sign(v - y) + ':'
    const start = direction + x + ',' + y
    const end = direction + u + ',' + v
    const before = ends.get(start)
    const after = starts.get(end)
    const run: Edge = [before?.[0] ?? x, before?.[1] ?? y, after?.[2] ?? u, after?.[3] ?? v]
    ends.delete(start)
    starts.delete(end)
    starts.set(direction + run[0] + ',' + run[1], run)
    ends.set(direction + run[2] + ',' + run[3], run)
  }
  return [...starts.values()]
}

function outline(key: string, cells: Cells, solid: Surfaces) {
  const [column, row] = key.split(',').map(Number)
  const left = column! * blockSide
  const top = row! * blockSide
  const edges = new Map<string, Edge>()
  for (const [index, tile] of cells.entries()) {
    const surface = solid?.[tile]
    if (!surface || surface === 'one-way') continue
    const x = left + (index % blockSide)
    const y = top + Math.floor(index / blockSide)
    for (const [a, b, c, d] of sides[surface]) {
      const start = x + a + ',' + (y + b)
      const end = x + c + ',' + (y + d)
      if (!edges.delete(end + ':' + start)) edges.set(start + ':' + end, [x + a, y + b, x + c, y + d])
    }
  }
  const border: Edge[] = []
  const inside: Edge[] = []
  for (const edge of edges.values()) {
    const [x, y, u, v] = edge
    if ((x === u && !(x % blockSide)) || (y === v && !(y % blockSide))) border.push(edge)
    else inside.push(edge)
  }
  return { left, top, cells, solid, inside: joinRuns(inside), border }
}

type Block = ReturnType<typeof outline>
type Runs = { block: Block; exposed: Edge[]; edges: Edge[] }
function visible(block: Block, layer: Layer, solid: Surfaces, old?: Runs): Runs {
  const exposed = block.border.filter(([x, y, u, v]) => {
    // Step half a cell left from the midpoint of this clockwise unit edge.
    const column = (x + u + v - y - 1) / 2
    const row = (y + v + x - u - 1) / 2
    const surface = solid?.[cell(layer, column, row)]
    return (
      !surface ||
      !sides[surface].some(([a, b, c, d]) => column + a === u && row + b === v && column + c === x && row + d === y)
    )
  })
  if (
    old?.block === block &&
    exposed.length === old.exposed.length &&
    exposed.every((edge, i) => edge === old.exposed[i])
  )
    return old
  return { block, exposed, edges: [...block.inside, ...joinRuns(exposed)] }
}

export function contours() {
  const cache = new Map<string, { layer: Layer; solid: Surfaces; blocks: Map<string, Runs>; runs: Runs[] }>()
  return (map: Tilemap2D, layer: Layer) => {
    const name = map.id + '/' + layer.id
    const previous = cache.get(name)
    const { solid } = map
    if (previous?.layer === layer && previous.solid === solid) return previous.runs
    const blocks = new Map<string, Runs>()
    const keys = Object.keys(layer.blocks).toSorted((a, b) => {
      const [x, y] = a.split(',').map(Number)
      const [u, v] = b.split(',').map(Number)
      return y! - v! || x! - u!
    })
    for (const key of keys) {
      const cells = layer.blocks[key]!
      const old = previous?.blocks.get(key)
      const block = old?.block
      const same = block && cells.every((tile, index) => solid?.[tile] === block.solid?.[block.cells[index]!])
      // A border edit can uncover a neighbouring face without retracing that block.
      blocks.set(key, visible(same ? block : outline(key, cells, solid), layer, solid, old))
    }
    const runs = [...blocks.values()]
    cache.set(name, { layer, solid, blocks, runs })
    return runs
  }
}
