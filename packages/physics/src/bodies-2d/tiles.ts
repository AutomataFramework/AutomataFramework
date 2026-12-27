import type { Tilemap2D } from '@automataframework/2d'
import type { DeepReadonly } from '@automataframework/core'
import type { PhysicsSource } from '../shared/snapshot.ts'
import { liveWorld2D } from '../world-2d/world.ts'
import type { ShapeDescription2D } from '../world-2d/settings.ts'
import { addBody2D, removeBody2D } from './bodies.ts'

type Options = { layer?: string; ground?: string; tilemapLayers?: readonly string[] }
type Surface = NonNullable<Tilemap2D['solid']>[string]
type Cell = { x: number; y: number; surface: Surface }
type Run = Cell & { width: number; height: number }
const blockSide = 32

function cellsOf(map: DeepReadonly<Tilemap2D>, layer: Tilemap2D['layers'][number]) {
  const cells: Cell[] = []
  for (const [key, block] of Object.entries(layer.blocks)) {
    const [column, row] = key.split(',').map(Number)
    for (const [index, tile] of block.entries()) {
      const surface = map.solid?.[tile]
      if (surface)
        cells.push({
          x: column! * blockSide + (index % blockSide),
          y: row! * blockSide + Math.floor(index / blockSide),
          surface,
        })
    }
  }
  return cells.toSorted((a, b) => a.y - b.y || a.x - b.x)
}

function merge(cells: Cell[]) {
  const runs: Run[] = []
  const ends = new Map<string, Run>()
  for (let index = 0; index < cells.length;) {
    const cell = cells[index++]!
    const { surface, x, y } = cell
    const slope = surface === 'slope-up' || surface === 'slope-down'
    const direction = surface === 'slope-up' ? -1 : 1
    let width = 1
    if (!slope) {
      while (cells[index]?.surface === surface && cells[index]!.y === y && cells[index]!.x === x + width) {
        width++
        index++
      }
    }
    const previous = ends.get(`${y}:${surface}:${x}:${width}`)
    let run: Run
    if (previous) {
      run = previous
      run.height++
      if (slope) {
        run.width++
        run.x = Math.min(x, run.x)
      }
    } else {
      run = { ...cell, width, height: 1 }
      runs.push(run)
    }
    if (surface !== 'one-way') ends.set(`${y + 1}:${surface}:${slope ? x + direction : x}:${width}`, run)
  }
  return runs
}
function shapeOf(run: Run, size: number, options: Options): ShapeDescription2D {
  const left = run.x * size,
    top = run.y * size,
    width = run.width * size,
    height = run.height * size
  const { layer, ground } = options
  if (run.surface === 'slope-up' || run.surface === 'slope-down') {
    const right = left + width,
      bottom = top + height
    return {
      shape: 'hull',
      layer,
      ground,
      points2D: [
        { x: left, y: bottom },
        { x: right, y: bottom },
        { x: run.surface === 'slope-up' ? right : left, y: top },
      ],
    }
  }
  const oneWay = run.surface === 'one-way'
  const thickness = oneWay ? 1 : height
  return {
    shape: 'box',
    layer,
    ground,
    oneWay,
    size2D: { x: width, y: thickness },
    position2D: { x: left + width / 2, y: top + thickness / 2 },
  }
}

/**
 * Creates collision geometry from a tilemap.
 * @param source - Physics world owner.
 * @param tilemap - Map ID or tilemap data.
 * @param options - Collider generation settings.
 */
export function addTilemapColliders2D(
  source: PhysicsSource,
  tilemap: string | DeepReadonly<Tilemap2D>,
  options: Options = {},
) {
  const live = liveWorld2D(source)
  const map = typeof tilemap === 'string' ? live.content<Tilemap2D>('tilemap2D', tilemap) : tilemap
  const id = 'tilemap:' + map.id
  const shapes: ShapeDescription2D[] = []
  const selected = options.tilemapLayers
  for (const name of selected ?? [])
    if (!map.layers.some((layer) => layer.id === name)) throw Error(`No layer "${name}" in "${map.id}".`)
  for (const layer of map.layers) {
    if (!map.solid || (selected && !selected.includes(layer.id))) continue
    if (layer.plane && live.planes && live.planes.find((plane) => plane.id === layer.plane)?.parallax !== 1) {
      if (selected) throw Error(`Layer "${layer.id}" needs a plane with parallax 1 to collide.`)
      continue
    }
    for (const run of merge(cellsOf(map, layer))) shapes.push(shapeOf(run, map.tileSize, options))
  }
  if (live.bodies.has(id)) removeBody2D(source, id)
  if (shapes.length) addBody2D(source, id, { type: 'static', shapes }, { x: 0, y: 0 })
}
