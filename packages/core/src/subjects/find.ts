import type { Entity, Trait } from 'koota'
import { recipeOf } from '../shared/stores.ts'
import type { ReadableStore } from '../engine/stores.ts'
import { planOf } from '../engine/plan.ts'
import type { FoundSubject, SharedKey, Simulation, SimulationView, Subject } from '../engine/types.ts'
import { checking } from '../lib/development.ts'
import type { Place } from '../view/stage.ts'
import { hostOf } from '../world/host.ts'
import { entitiesOf } from '../snapshot/snapshot.ts'
import { subjectName, traitOf } from '../world/traits.ts'

type Thing = Omit<FoundSubject, 'player'> & { move(simulation: Simulation, place: Place): void }
type Point = { x: number; y: number; z?: number }

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const isPoint = (value: unknown): value is Point =>
  isObject(value) && typeof value.x === 'number' && typeof value.y === 'number'

const pointOf = ({ x, y, z }: Point): Place => (typeof z === 'number' ? { x, y, z } : { x, y })

function sameForm(name: string, point: Point, place: Place): Place {
  const next = pointOf(place)
  if ('z' in pointOf(point) !== 'z' in next)
    throw Error(`"${name}" stands at ${Object.keys(pointOf(point)).join(', ')}. Give its new place in the same form.`)
  return next
}

function entityThing(simulation: SimulationView, entity: Entity): Thing | undefined {
  const name = entity.get(subjectName)?.name
  // A save numbers entities in this order too. The number of an unnamed one changes when an older one goes.
  const key = name ? 'entity:name:' + name : 'entity:#' + entitiesOf(hostOf(simulation.state).world).indexOf(entity)
  for (const field of ['position2D', 'position3D']) {
    const listed = simulation.plan.traits.get(field)
    const position = listed && (traitOf(listed) as Trait<Point>)
    const point = position && entity.get(position)
    if (!position || !isPoint(point)) continue
    const move = (_simulation: Simulation, place: Place) =>
      entity.set(position, { ...point, ...sameForm(key, point, place) })
    return { key, place: pointOf(point), entity, move }
  }
  return undefined
}

function sharedValue(simulation: SimulationView, key: SharedKey<unknown>) {
  const thing = simulation.shared(key)
  return recipeOf(key) ? (thing as ReadableStore<unknown>).get() : thing
}

function sharedThing(simulation: SimulationView, path: string): Thing | undefined {
  const [first = '', ...parts] = path.split('.')
  const key = planOf(simulation.plan).keys.get(first)
  if (!key || !('scope' in key)) return undefined
  const root = sharedValue(simulation, key)
  let value: unknown = root
  for (const part of parts) {
    if (!isObject(value) || !Object.hasOwn(value, part)) return undefined
    value = value[part]
  }
  if (!isObject(value)) return undefined
  const point = [value, value.position2D, value.position3D].find(isPoint)
  if (!point) return undefined
  const fields = point === value ? parts : [...parts, point === value.position3D ? 'position3D' : 'position2D']
  const move = (running: Simulation, place: Place) => {
    const next = sameForm(path, point, place)
    const recipe = recipeOf(key)
    if (!recipe) {
      Object.assign(point, next)
      return
    }
    if (recipe.kind === 'computed') throw Error('Cannot place a computed subject "' + path + '".')
    const store = running.shared(key) as { set(value: unknown): void; setKey(key: string, value: unknown): void }
    const moved = { ...point, ...next }
    if (recipe.kind === 'nested') return store.setKey(fields.join('.'), moved)
    function copy(current: unknown, index: number): unknown {
      const field = fields[index]
      if (field === undefined) return moved
      const record = current as Record<string, unknown>
      const child = copy(record[field], index + 1)
      return Array.isArray(current) ? current.with(Number(field), child) : { ...record, [field]: child }
    }
    const firstField = fields[0]!
    if (recipe.kind === 'map') return store.setKey(firstField, copy((root as Record<string, unknown>)[firstField], 1))
    store.set(copy(root, 0))
  }
  return { key: path, place: pointOf(point), move }
}

function namedThing(simulation: SimulationView, name: string): Thing | undefined {
  if (name.includes('.')) return sharedThing(simulation, name)
  const named = simulation.query(subjectName).filter((entity) => entity.get(subjectName)!.name === name)
  if (checking && named.length > 1)
    throw Error(`${named.length} entities are called "${name}". Give each its own name.`)
  if (named[0] !== undefined) return entityThing(simulation, named[0])
  for (const finder of simulation.plan.subjects) {
    const found = finder.find(simulation, name)
    if (found) return { ...found, move: (running, place) => finder.place(running, name, place) }
  }
  return undefined
}

/** The shared things that have an object called `player`. */
function thingsWithPlayer(simulation: SimulationView): string[] {
  const saved = [...planOf(simulation.plan).keys.values()].filter(
    (key): key is SharedKey<unknown> => 'scope' in key && key.scope === 'saved',
  )
  return saved.flatMap((key) => {
    const value = sharedValue(simulation, key)
    return isObject(value) && Object.hasOwn(value, 'player') && isObject(value.player) ? [key.name] : []
  })
}

function thingOfPlayer(simulation: SimulationView, player: number): Thing | undefined {
  const line = simulation.plan.player
  if (typeof line === 'function') {
    const subject = line(simulation, player)
    if (subject === undefined) return undefined
    return typeof subject === 'string' ? namedThing(simulation, subject) : entityThing(simulation, subject)
  }
  if (player !== 0) return undefined
  if (line !== undefined) return namedThing(simulation, line)
  const names = thingsWithPlayer(simulation)
  if (names.length > 1)
    throw Error(
      `${names.map((name) => `"${name}"`).join(' and ')} each have a player. Say who is meant with a line such as \`player: '${names[0]}.player'\` in \`defineGame\`.`,
    )
  return namedThing(simulation, names[0] === undefined ? 'player' : names[0] + '.player')
}

function playerOf(simulation: SimulationView, key: string): number | undefined {
  if (simulation.plan.player === undefined && thingsWithPlayer(simulation).length > 1) return undefined
  return simulation.state.players.find(({ id }) => thingOfPlayer(simulation, id)?.key === key)?.id
}

function thingOf(
  simulation: SimulationView | Simulation,
  subject: Subject,
  player?: number,
): (Thing & { player?: number }) | undefined {
  const view = simulation as SimulationView
  if (typeof subject !== 'string') return entityThing(view, subject)
  if (subject !== 'player') return namedThing(view, subject)
  for (const id of player === undefined ? view.state.players.map((one) => one.id) : [player]) {
    const thing = thingOfPlayer(view, id)
    if (thing) return { ...thing, player: id }
  }
  return undefined
}

/** `player` says whose thing the word `player` means. Undefined when nobody has that name now. */
export function findSubject(
  simulation: SimulationView | Simulation,
  subject: Subject,
  player?: number,
): FoundSubject | undefined {
  const thing = thingOf(simulation, subject, player)
  if (!thing) return undefined
  const { key, place, entity } = thing
  return {
    key,
    place,
    ...(entity !== undefined && { entity }),
    // Read on demand, so that a game's own `player` function can look up other names.
    get player() {
      return thing.player ?? playerOf(simulation as SimulationView, key)
    },
  }
}

/** Puts it somewhere else. It changes the simulation, so only a tick or a command may call it. */
export function placeSubject(simulation: Simulation, subject: Subject, place: Place, player?: number): void {
  const thing = thingOf(simulation, subject, player)
  if (thing) return thing.move(simulation, place)
  if (typeof subject !== 'string') throw Error('That entity has no position2D or position3D.')
  const fix = subject === 'player' ? " Add a line such as `player: 'yard.player'` to `defineGame`." : ''
  throw Error(`Nothing with a place is called "${subject}".${fix}`)
}
