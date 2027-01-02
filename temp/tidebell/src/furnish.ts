// Builds a level: its rock, and everything that stands in it.
import { type Vector2D, gameTick, playMusic, position2D, ticksFromSeconds } from '@automataframework/core'
import { type PlacesFile, addPlaces, door, savePoint } from '@automataframework/extensions/levels'
import { addBody2D, addTilemapColliders2D, removeBody2D } from '@automataframework/physics/2d'
import { type Level, levels, stand, tile } from './levels.ts'
import { addKeeper, bodyId } from './keeper.ts'
import { cellsOf, crabRange, floorUnder, raftRange } from './map.ts'
import { type Play, crab, gate, jelly, lastBell, lowSea, page, pearl, placed, raft, tip, urchin } from './things.ts'
import { deck, raftHeight, raftThickness, raftWidth } from './tide.ts'

/** What the tips `1` to `6` in a map teach. */
const tips = ['ring', 'swim', 'bounce', 'crabs', 'raft', 'jellies']

const middle = (column: number, row: number): Vector2D => ({ x: (column + 0.5) * tile, y: (row + 0.5) * tile })
const standing = (column: number, row: number): Vector2D => ({ x: (column + 0.5) * tile, y: (row + 1) * tile - stand })

function startOf(level: Level): Vector2D {
  for (const { column, row, letter } of cellsOf(level)) if (letter === 'S') return standing(column, row)
  throw Error(`Level "${level.id}" has no start.`)
}

/** The rows of a gate, once, from its top cell. */
function gateRows(level: Level, column: number, row: number, letter: string) {
  if (level.rows[row - 1]?.[column] === letter) return 0
  let rows = 1
  while (level.rows[row + rows]?.[column] === letter) rows += 1
  return rows
}

function furnish(simulation: Play, level: Level) {
  const sea = simulation.game.sea.y
  for (const { column, row, letter } of cellsOf(level)) {
    const at = middle(column, row)
    const id = `${level.id}-${column}-${row}`
    if (letter === 'c')
      simulation.spawn(crab(crabRange(level, column, row)), position2D({ x: at.x, y: at.y + 2 }), placed())
    else if (letter === 'j') {
      const floor = floorUnder(level, column, row) - 7
      simulation.spawn(jelly({ home: at.y, floor, dry: false }), position2D({ x: at.x, y: at.y }), placed())
    } else if (letter === '^') simulation.spawn(urchin(), position2D(at), placed())
    else if (letter === '*') simulation.spawn(page({ id: level.id }), position2D(at), placed())
    else if (letter === 'o') {
      if (!simulation.game.pearls.includes(id)) simulation.spawn(pearl({ id }), position2D(at), placed())
    } else if (letter === 'E' && level === levels.at(-1))
      simulation.spawn(lastBell(), position2D(standing(column, row)), placed())
    else if (tips[Number(letter) - 1])
      simulation.spawn(tip({ id: tips[Number(letter) - 1]! }), position2D(at), placed())
    else if (letter === 'R') {
      const { top, bottom } = raftRange(level, column, row)
      const own = { id, least: top * tile + deck, most: (bottom + 1) * tile - raftThickness }
      const place = { x: at.x + tile, y: raftHeight(sea, own) }
      const size2D = { x: raftWidth, y: raftThickness }
      addBody2D(
        simulation,
        id,
        {
          type: 'kinematic',
          movedBy: 'position',
          shapes: [{ shape: 'box', size2D, oneWay: true, position2D: { x: 0, y: raftThickness / 2 } }],
        },
        place,
      )
      simulation.spawn(raft(own), position2D(place), placed())
    } else if (letter === 'H' || letter === 'L') {
      const rows = gateRows(level, column, row, letter)
      if (!rows) continue
      const place = { x: at.x, y: (row + rows / 2) * tile }
      const size2D = { x: tile, y: rows * tile }
      addBody2D(simulation, id, { type: 'static', shapes: [{ shape: 'box', size2D }] }, place)
      simulation.spawn(gate({ id, high: letter === 'H', rows }), position2D(place), placed())
    }
  }
}

/** Clears the level left behind and builds this one, with the keeper at its start. */
export function enterLevel(simulation: Play, level: Level) {
  const { game } = simulation
  for (const entity of simulation.query(raft)) removeBody2D(simulation, entity.get(raft)!.id)
  for (const entity of simulation.query(gate)) removeBody2D(simulation, entity.get(gate)!.id)
  if (game.built) for (const id of [`tilemap:map-${game.built}`, bodyId]) removeBody2D(simulation, id)
  for (const kind of [placed, door, savePoint]) for (const entity of simulation.query(kind)) entity.destroy()

  const start = startOf(level)
  game.built = level.id
  game.sea = { y: lowSea(level), speed: 0, high: false, rungAt: -100 }
  game.dark = { x: start.x - 300, from: gameTick(simulation) + ticksFromSeconds(4) }
  game.life.respawn = { level: level.id, position2D: { ...start } }
  addTilemapColliders2D(simulation, `map-${level.id}`)
  addPlaces(simulation.entities, simulation.content<PlacesFile>('places', level.id))
  furnish(simulation, level)
  addKeeper(simulation, start)
  playMusic(
    simulation,
    level.mood === 'dawn' || level.mood === 'noon' || level.mood === 'dusk' ? 'music-day' : 'music-deep',
  )
}
