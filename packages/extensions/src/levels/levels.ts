import { gameTick } from '@automataframework/core'
import {
  Events,
  type Simulation,
  type World,
  checkpoint,
  fade,
  signpost,
  type Vector2D,
  distanceSquared2D,
  type RuleEvent,
  type RuleManager,
  type Ticking,
  ticksPerSecond,
  position2D,
  trait,
} from '@automataframework/core'
import { type Life, isDead } from './life.ts'
import { actions } from './actions.ts'
import type { PlacesFile, SignThing } from './schema.ts'

export type LevelChange = {
  to: string
  arrive?: string
  position2D?: Vector2D
  reason: 'door' | 'respawn' | 'rule' | 'game'
  urgent?: true
}
export type Levels = {
  now: string
  queue: LevelChange[]
  change: (LevelChange & { swapAt: number; doneAt: number }) | null
  doorReadyAt: number
}
export type LevelSettings = { outTicks: number; holdTicks: number; inTicks: number; doorWaitTicks: number }
export const levelSettings: LevelSettings = { outTicks: 18, holdTicks: 6, inTicks: 18, doorWaitTicks: ticksPerSecond }
export const createLevels = (first: string): Levels => ({ now: first, queue: [], change: null, doorReadyAt: 0 })
export const levelBusy = (levels: Levels): boolean => levels.change !== null

/** Keep request order for duplicate detection. Dispatch the oldest urgent request first. */
export function requestLevel(levels: Levels, change: LevelChange): void {
  const last = levels.queue.at(-1) ?? levels.change
  if (
    last &&
    last.to === change.to &&
    last.arrive === change.arrive &&
    last.reason === change.reason &&
    last.urgent === change.urgent &&
    last.position2D?.x === change.position2D?.x &&
    last.position2D?.y === change.position2D?.y
  )
    return
  levels.queue.push(structuredClone(change))
}

/** Check again at the end of the step and when hiding the page, even if a checkpoint was marked earlier. */
export function canAutosave(state: Ticking & { game?: unknown; outcome?: string | null }): boolean {
  const game = state.game as { life?: Life; levels?: Levels } | undefined
  return !state.outcome && game?.life?.health?.now !== 0 && game?.levels?.change?.doneAt === undefined
}

export function updateLevels(
  simulation: Simulation,
  state: Ticking & { game?: unknown },
  levels: Levels,
  settings = levelSettings,
): LevelChange | null {
  const tick = gameTick(state)
  if (!levels.change) {
    if (levels.queue.length === 0) return null
    for (const duration of Object.values(settings))
      if (!Number.isSafeInteger(duration) || duration < 0) throw new RangeError('Use whole, nonnegative tick counts.')
    const first = levels.queue.findIndex((one) => one.urgent)
    const next = levels.queue.splice(Math.max(0, first), 1)[0]!
    const { outTicks, holdTicks, inTicks, doorWaitTicks } = settings
    const doneAt = tick + outTicks + holdTicks + inTicks
    levels.change = { ...next, swapAt: tick + outTicks + Math.floor(holdTicks / 2), doneAt }
    if (next.reason === 'door') levels.doorReadyAt = doneAt + doorWaitTicks
    fade(simulation, tick, outTicks, holdTicks, inTicks)
  }
  const change = levels.change
  const swap = tick === change.swapAt
  if (swap) levels.now = change.to
  if (tick === change.doneAt) {
    levels.change = null
    if (canAutosave(state)) checkpoint(simulation)
  }
  if (!swap) return null
  simulation.trigger(Events.teleported, undefined)
  const { swapAt: _swap, doneAt: _done, ...destination } = change
  return destination
}

export const door = trait('door', { id: '', to: '', arrive: '' })
export const savePoint = trait('savePoint', { id: '' })
const signReach = 48
export const sign = trait('sign', { id: '', words: '', repeat: 'once' as SignThing['repeat'], reach: signReach })

export function useDoor(state: Ticking, levels: Levels, one: { to: string; arrive: string }): boolean {
  if (
    levelBusy(levels) ||
    gameTick(state) < levels.doorReadyAt ||
    levels.queue.some((change) => change.reason === 'door')
  )
    return false
  requestLevel(levels, { to: one.to, arrive: one.arrive, reason: 'door' })
  return true
}

export function reachCheckpoint(simulation: Simulation, life: Life, levels: Levels, here: Vector2D): boolean {
  if (isDead(life) || levelBusy(levels)) return false
  life.respawn = { level: levels.now, position2D: { ...here } }
  checkpoint(simulation)
  return true
}

export function addPlaces(world: World, file: PlacesFile): void {
  for (const { position2D: at, ...one } of file.doors) world.spawn(position2D(at), door(one))
  for (const { position2D: at, id } of file.checkpoints) world.spawn(position2D(at), savePoint({ id }))
  for (const { position2D: at, reach = signReach, ...one } of file.signs)
    world.spawn(position2D(at), sign({ ...one, reach }))
}

export type Signs = { seen: Record<string, true>; inside: string | null; overlaps?: string[] }
export const createSigns = (): Signs => ({ seen: {}, inside: null })
export function updateSigns(
  simulation: Simulation,
  state: Ticking,
  signs: Signs,
  from: Vector2D,
  things: readonly SignThing[],
): void {
  const inside: string[] = []
  for (const { id, position2D: at, words, repeat, reach = signReach } of things) {
    if (distanceSquared2D(from, at) > reach * reach) continue
    inside.push(id)
    if (signs.inside === id || signs.overlaps?.includes(id)) continue
    if (repeat === 'once') {
      if (Object.hasOwn(signs.seen, id)) continue
      signs.seen = { ...signs.seen, [id]: true }
    }
    signpost(simulation, words, gameTick(state))
  }
  signs.inside = inside[0] ?? null
  if (inside.length > 1) signs.overlaps = inside.slice(1)
  else delete signs.overlaps
}

export function registerLevelActions<Subject>(
  manager: RuleManager<Subject>,
  read: (event: RuleEvent<Subject>) => { levels: Levels; life: Life; position2D: Vector2D },
): void {
  manager.registerAction(
    'levels.change',
    (event, params) => {
      const { levels } = read(event)
      useDoor(event, levels, { to: params['to'] as string, arrive: params['arrive'] as string })
    },
    actions['levels.change'],
  )
  manager.registerAction(
    'levels.checkpoint',
    (event) => {
      const { levels, life, position2D: at } = read(event)
      reachCheckpoint(event.simulation, life, levels, at)
    },
    actions['levels.checkpoint'],
  )
  manager.registerAction(
    'signs.show',
    (event, params) => {
      signpost(event.simulation, params['words'] as string, event.tick, params['ticks'] as number | undefined)
    },
    actions['signs.show'],
  )
}
