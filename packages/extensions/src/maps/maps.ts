import type { Simulation, Vector2D, RuleEvent, RuleManager, RuleOptions, RuleMemory } from '@automataframework/core'
import { hudEvent, distanceSquared2D, flagOf, setFlag } from '@automataframework/core'
import { readPoint, writePoint, setWaypoint, clearWaypoint } from './waypoint.ts'
import type { z } from 'zod'
import { type Levels, levelBusy, requestLevel } from '../levels/levels.ts'
import { type Life, isDead } from '../levels/life.ts'
import type { MapGeometry } from '../map-geometry/geometry.ts'
import { revealFog } from '../map-fog/fog.ts'
import { actions } from './actions.ts'
import { type MapFile, type MapReferences, mapsProblems } from './schema.ts'

const foundKey = (file: MapFile, id: string) => `map.${file.id}.found.${id}`
function discovered(file: MapFile, memory: RuleMemory, place: string) {
  return file.places.find((one) => one.id === place && (one.found || flagOf(memory, foundKey(file, place))))
}
/**
 * Checks whether a map location has been discovered.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 * @param place - Location ID.
 */
export function placeFound(file: MapFile, memory: RuleMemory, place: string): boolean {
  return discovered(file, memory, place) !== undefined
}
/**
 * Records discovery of a map location.
 * @param simulation - Simulation that owns the state.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 * @param place - Location ID.
 */
export function findPlace(simulation: Simulation, file: MapFile, memory: RuleMemory, place: string): void {
  if (!file.places.some((one) => one.id === place)) return
  if (!placeFound(file, memory, place)) hudEvent(simulation, 'discover')
  setFlag(memory, foundKey(file, place), true)
}
/**
 * Discovers map locations within reach of the player.
 * @param simulation - Simulation that owns the state.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 * @param from - Player position with optional floor height.
 * @param geometry - Supply the map geometry to reveal fog as the player moves.
 */
export function updateMap(
  simulation: Simulation,
  file: MapFile,
  memory: RuleMemory,
  from: Vector2D & { height?: number },
  geometry?: MapGeometry,
): void {
  if (geometry && file.fog && file.fog.mode !== 'off') revealFog(file, memory, geometry, from)
  for (const { id, found, reach, position2D } of file.places) {
    if (found || reach === undefined || flagOf(memory, foundKey(file, id))) continue
    if (distanceSquared2D(from, position2D) <= reach * reach) {
      setFlag(memory, foundKey(file, id), true)
      hudEvent(simulation, 'discover')
    }
  }
}
/** Identifies a marker placed on the map. */
export type MapPin = { slot: number; position2D: Vector2D }
const slots = 8
const pinKey = (file: MapFile, slot: number) => `map.${file.id}.pin.${slot}`
/**
 * Reads the player's map markers.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 */
export function mapPins(file: MapFile, memory: RuleMemory): MapPin[] {
  const pins: MapPin[] = []
  for (let slot = 0; slot < slots; slot++) {
    const position2D = readPoint(memory, pinKey(file, slot))
    if (position2D) pins.push({ slot, position2D })
  }
  return pins
}
/**
 * Places a marker at a map position.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 * @param position2D - Marker location.
 */
export function pinMap(file: MapFile, memory: RuleMemory, position2D: Vector2D): number | null {
  for (let slot = 0; slot < slots; slot++) {
    const key = pinKey(file, slot)
    if (!flagOf(memory, key)) return writePoint(memory, key, position2D) ? slot : null
  }
  return null
}
/**
 * Clears one map marker slot.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 * @param slot - Slot to clear.
 */
export function unpinMap(file: MapFile, memory: RuleMemory, slot: number): boolean {
  const key = pinKey(file, slot)
  if (!Number.isInteger(slot) || slot < 0 || slot >= slots || !flagOf(memory, key)) return false
  setFlag(memory, key, false)
  return true
}

function destination<Subject>(
  file: MapFile,
  memory: RuleMemory,
  place: string,
  manager: RuleManager<Subject>,
  options: RuleOptions<Subject>,
) {
  const travel = discovered(file, memory, place)?.travel
  return travel && manager.test(memory, travel.when ?? [], options) ? travel : undefined
}
/**
 * Checks discovery and rule requirements for travel.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 * @param place - Destination ID.
 * @param manager - Rule evaluator.
 * @param options - Context for travel conditions.
 */
export function canTravel<Subject>(
  file: MapFile,
  memory: RuleMemory,
  place: string,
  manager: RuleManager<Subject>,
  options: RuleOptions<Subject>,
): boolean {
  return destination(file, memory, place, manager, options) !== undefined
}
/**
 * Registers map and travel actions.
 * @param manager - Rule manager receiving the actions.
 * @param files - Map resources.
 * @param read - Reads level and life state.
 * @param references - Related level, drawing and route files.
 */
export function registerMapActions<Subject>(
  manager: RuleManager<Subject>,
  files: readonly MapFile[],
  read: (event: RuleEvent<Subject>) => { levels: Levels; life: Life },
  references?: MapReferences,
): void {
  const maps = new Map<string, MapFile>()
  for (const file of files) {
    const [problem] = mapsProblems(file, references)
    if (problem) throw new Error(`${file.id} ${problem.message}. ${problem.fix}`)
    if (maps.has(file.id)) throw new Error(`Give each map its own id. "${file.id}" is repeated.`)
    maps.set(file.id, file)
  }
  type Event = RuleEvent<Subject> & { simulation: Simulation }
  function register<Name extends keyof typeof actions>(
    name: Name,
    run: (file: MapFile, event: Event, params: z.infer<(typeof actions)[Name]>) => void,
  ) {
    manager.registerAction(
      name,
      (event, params) => {
        const file = maps.get(params['map'] as string)
        if (file) run(file, event, params as z.infer<(typeof actions)[Name]>)
      },
      actions[name],
      name === 'map.find' ? {} : { player: true },
    )
  }
  register('map.find', (file, { simulation, memory }, { place }) => findPlace(simulation, file, memory, place))
  register('map.pin', (file, { memory }, { x, y }) => pinMap(file, memory, { x, y }))
  register('map.unpin', (file, { memory }, { slot }) => unpinMap(file, memory, slot))
  register('map.waypoint', (file, { memory }, { x, y }) => setWaypoint(file, memory, { x, y }))
  register('map.unwaypoint', (file, { memory }) => clearWaypoint(file, memory))
  register('map.travel', (file, event, { place }) => {
    const travel = destination(file, event.memory, place, manager, event)
    if (!travel) return
    const { life, levels } = read(event)
    if (isDead(life) || levelBusy(levels) || levels.queue.length > 0) return
    const { to, arrive } = travel
    requestLevel(levels, { to, arrive, reason: 'rule' })
  })
}
