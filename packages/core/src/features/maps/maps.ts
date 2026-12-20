import { hudEvent } from '../hints/hints.ts'
import { type Levels, levelBusy, requestLevel } from '../levels/levels.ts'
import { type Life, isDead } from '../life/life.ts'
import { type Vector2D, distanceSquared2D } from '../maths/vector-2d.ts'
import type { RuleEvent, RuleManager, RuleOptions } from '../rules/manager.ts'
import { type RuleMemory, flagOf, qualityOf, setFlag, setQuality } from '../rules/memory.ts'
import { frameworkActionParams } from '../rule-parameters/parameters.ts'
import { type MapFile, type MapReferences, mapsProblems } from './schema.ts'

const foundKey = (file: MapFile, id: string) => `map.${file.id}.found.${id}`
function discovered(file: MapFile, memory: RuleMemory, place: string) {
  const entry = file.places.find((one) => one.id === place)
  return entry?.found || flagOf(memory, foundKey(file, place)) ? entry : undefined
}

export function placeFound(file: MapFile, memory: RuleMemory, place: string): boolean {
  return discovered(file, memory, place) !== undefined
}

export function findPlace(file: MapFile, memory: RuleMemory, place: string): void {
  if (!file.places.some((one) => one.id === place)) return
  if (!placeFound(file, memory, place)) hudEvent('discover')
  setFlag(memory, foundKey(file, place), true)
}

export function updateMap(file: MapFile, memory: RuleMemory, from: Vector2D): void {
  for (const { id, found, reach, position2D } of file.places) {
    if (found || reach === undefined || flagOf(memory, foundKey(file, id))) continue
    if (distanceSquared2D(from, position2D) <= reach * reach) {
      setFlag(memory, foundKey(file, id), true)
      hudEvent('discover')
    }
  }
}

export type MapPin = { slot: number; position2D: Vector2D }
const slots = 8
const pinKey = (file: MapFile, slot: number) => `map.${file.id}.pin.${slot}`

export function mapPins(file: MapFile, memory: RuleMemory): MapPin[] {
  const pins: MapPin[] = []
  for (let slot = 0; slot < slots; slot++) {
    const key = pinKey(file, slot)
    if (flagOf(memory, key))
      pins.push({
        slot,
        position2D: { x: Number(qualityOf(memory, key + '.x')), y: Number(qualityOf(memory, key + '.y')) },
      })
  }
  return pins
}

export function pinMap(file: MapFile, memory: RuleMemory, position2D: Vector2D): number | null {
  if (!Number.isFinite(position2D.x) || !Number.isFinite(position2D.y)) return null
  const x = Math.round(position2D.x) || 0
  const y = Math.round(position2D.y) || 0
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null
  for (let slot = 0; slot < slots; slot++) {
    const key = pinKey(file, slot)
    if (flagOf(memory, key)) continue
    setQuality(memory, key + '.x', x)
    setQuality(memory, key + '.y', y)
    setFlag(memory, key, true)
    return slot
  }
  return null
}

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

export function canTravel<Subject>(
  file: MapFile,
  memory: RuleMemory,
  place: string,
  manager: RuleManager<Subject>,
  options: RuleOptions<Subject>,
): boolean {
  return destination(file, memory, place, manager, options) !== undefined
}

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
  const player = { player: true } as const
  manager.registerAction(
    'map.find',
    ({ memory }, params) => {
      const file = maps.get(params['map'] as string)
      if (file) findPlace(file, memory, params['place'] as string)
    },
    frameworkActionParams['map.find'],
  )
  manager.registerAction(
    'map.pin',
    ({ memory }, params) => {
      const file = maps.get(params['map'] as string)
      if (file) pinMap(file, memory, { x: params['x'] as number, y: params['y'] as number })
    },
    frameworkActionParams['map.pin'],
    player,
  )
  manager.registerAction(
    'map.unpin',
    ({ memory }, params) => {
      const file = maps.get(params['map'] as string)
      if (file) unpinMap(file, memory, params['slot'] as number)
    },
    frameworkActionParams['map.unpin'],
    player,
  )
  manager.registerAction(
    'map.travel',
    (event, params) => {
      const file = maps.get(params['map'] as string)
      const place = params['place'] as string
      const travel = file && destination(file, event.memory, place, manager, event)
      if (!travel) return
      const { life, levels } = read(event)
      if (isDead(life) || levelBusy(levels) || levels.queue.length > 0) return
      const { to, arrive } = travel
      requestLevel(levels, { to, arrive, reason: 'rule' })
    },
    frameworkActionParams['map.travel'],
    player,
  )
}
