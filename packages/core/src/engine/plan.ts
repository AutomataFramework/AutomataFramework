import { createAssetServer } from '../assets/server.ts'
import type { GameDefinition } from './definition.ts'
import type { ContentKind } from '../kinds/kind.ts'
import { contentSet, loadGame } from '../content/load-game-content.ts'
import { createSimulationHost } from '../world/host.ts'
import { snapshotOf } from '../content-set/snapshot.ts'
import { stopAll } from '../lib/stop-all.ts'
import { compile, scheduleEntries } from '../schedule/compile.ts'
import { ordered, synchronous } from '../schedule/system-groups.ts'
import { type NamedTrait, engineTraits } from '../world/traits.ts'
import { requiredTraits } from '../world/required-traits.ts'
import { Events } from './keys.ts'
import type {
  Engine,
  EnginePlan,
  EventKey,
  Module,
  Observer,
  PlayerSubject,
  Registration,
  SubjectFinder,
  Systems,
  VersionStep,
  GroupOptions,
  SystemGroup,
} from './types.ts'

export function group<System>(
  name: string,
  systems: readonly System[],
  options: GroupOptions = {},
): SystemGroup<System> {
  return { ...options, name, systems }
}

// Freezing a Map would still leave set, delete and clear available.
function table<Value>(
  entries: readonly Value[],
  nameOf: (entry: Value) => string,
  label: string,
): ReadonlyMap<string, Value> {
  const map = new Map<string, Value>()
  for (const entry of entries) {
    const name = nameOf(entry)
    if (map.has(name)) throw Error(`Duplicate ${label} "${name}". Give one another name.`)
    map.set(name, entry)
  }
  const result: ReadonlyMap<string, Value> = {
    size: map.size,
    get: map.get.bind(map),
    has: map.has.bind(map),
    keys: map.keys.bind(map),
    values: map.values.bind(map),
    entries: map.entries.bind(map),
    [Symbol.iterator]: map[Symbol.iterator].bind(map),
    forEach(callback, receiver) {
      map.forEach((value, key) => callback.call(receiver, value, key, result))
    },
  }
  return Object.freeze(result)
}

function scheduleGroups(lists: Systems[]) {
  return {
    onStart: scheduleEntries(
      'onStart',
      lists.flatMap((list) => list.onStart ?? []),
    ),
    onTick: scheduleEntries(
      'onTick',
      lists.flatMap((list) => list.onTick ?? []),
    ),
    onPrepare: scheduleEntries(
      'onPrepare',
      lists.flatMap((list) => list.onPrepare ?? []),
    ),
    onDraw: scheduleEntries(
      'onDraw',
      lists.flatMap((list) => list.onDraw ?? []),
    ),
  }
}

type PlanOptions = Pick<GameDefinition, 'id' | 'version' | 'shared' | 'scenes' | 'holds' | 'command' | 'systems'>
const details = Symbol('engine plan')
type Lifetime = { destroy(): void }
type Registrations = {
  systems: Systems[]
  traits: NamedTrait[]
  keys: Registration[]
  observers: Observer<unknown>[]
  player?: PlayerSubject
  subjects: SubjectFinder[]
  kinds: ContentKind[]
  versions: VersionStep[]
}
export function makePlan(modules: Module[], entries: Registrations, game: PlanOptions = {}) {
  const names = Object.freeze(modules.map((module) => module.name))
  const groups = scheduleGroups(entries.systems)
  const schedule = {
    onStart: compile('onStart', groups.onStart),
    onTick: compile('onTick', groups.onTick),
    onPrepare: compile('onPrepare', groups.onPrepare),
    onDraw: compile('onDraw', groups.onDraw),
  }
  const order = Object.freeze({
    onStart: schedule.onStart.order,
    onTick: schedule.onTick.order,
    onPrepare: schedule.onPrepare.order,
    onDraw: schedule.onDraw.order,
  })
  const live = new Set<Lifetime>()
  let destroyed = false
  const traits = table(
    [...engineTraits, ...entries.traits.filter((trait) => !engineTraits.includes(trait))],
    (trait) => trait.traitName,
    'trait',
  )
  const observers = Map.groupBy(entries.observers, (observer) => observer.event)
  const versions = Object.freeze(entries.versions.map((step) => Object.freeze({ ...step })))
  const plan = {
    id: game.id ?? (names.join('+') || 'game'),
    version:
      game.version ?? Math.max(1, ...versions.filter((step) => step.part === 'game').map((step) => step.from + 1)),
    moduleNames: names,
    order,
    versions,
    traits,
    requiredTraits: requiredTraits(traits),
    events: table(
      [...new Set<EventKey<unknown>>([...Object.values(Events), ...observers.keys()])],
      (key) => key.name,
      'event',
    ),
    ...(entries.player !== undefined && { player: entries.player }),
    subjects: Object.freeze([...entries.subjects]),
    scenes: table(game.scenes ?? [], (scene) => scene.name, 'scene'),
    kinds: table(entries.kinds, (kind) => kind.name, 'content kind'),
    [details]: {
      game,
      schedule,
      keys: table(entries.keys, (key) => key.name, 'shared name'),
      observers: observers as ReadonlyMap<EventKey<unknown>, readonly Observer<unknown>[]>,
      open: modules.flatMap((module) => (module.openRenderer ? [module.openRenderer.bind(module)] : [])),
      own(item: Lifetime) {
        if (destroyed) throw Error(`Engine plan "${plan.id}" is destroyed.`)
        live.add(item)
        return () => live.delete(item)
      },
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      stopAll([...live].toReversed().map((item) => () => item.destroy()))
    },
  } satisfies EnginePlan & { [details]: unknown }
  return Object.freeze(plan)
}

export const planOf = (plan: EnginePlan) => (plan as ReturnType<typeof makePlan>)[details]

function orderedModules(modules: Module[]) {
  const names = new Set(modules.map((module) => module.name))
  const nodes = modules.map((module) => {
    for (const dependency of module.needs ?? [])
      if (!names.has(dependency))
        throw Error(`Module "${module.name}" needs "${dependency}". Add "${dependency}" with engine.add().`)
    return { module, name: module.name, before: [], after: module.needs ?? [] }
  })
  return ordered('modules', nodes).map((node) => node.module)
}

export function createEngine(): Engine {
  return builder().engine
}

export function builder(game: PlanOptions = {}) {
  const modules: Module[] = []
  const callers = new Map<string, string>()
  const entries: Registrations = {
    systems: [],
    keys: [],
    traits: [],
    observers: [],
    subjects: [],
    versions: [],
    kinds: [],
  }
  let stage: 'adding' | 'building' | 'frozen' = 'adding'
  function open() {
    if (stage === 'frozen') throw Error('This engine is built. Create another engine to add more.')
  }
  function register<Value>(list: Value[], values: readonly Value[]) {
    open()
    list.push(...values)
    return engine
  }
  const engine: Engine = {
    add(...added) {
      if (stage !== 'adding') throw Error('Add modules before building the engine.')
      for (const module of added) {
        const caller = module.build.name + ' ' + (new Error().stack?.split('\n')[2]?.trim() ?? 'engine.add')
        if (callers.has(module.name))
          throw Error(`Duplicate module "${module.name}" from ${callers.get(module.name)} and ${caller}.`)
        callers.set(module.name, caller)
        modules.push(module)
      }
      return engine
    },
    traits: (...traits) => register(entries.traits, traits),
    shared: (...keys) => register(entries.keys, keys),
    observers: (...observers) => register(entries.observers, observers),
    player(subject) {
      open()
      if (entries.player !== undefined) throw Error('The engine already has a player. Give one `player` line.')
      entries.player = subject
      return engine
    },
    subjects: (...finders) => register(entries.subjects, finders),
    systems: (list) => register(entries.systems, [list as Systems]),
    kinds: (...kinds) => register(entries.kinds, kinds),
    versions: (...steps) => register(entries.versions, steps),
    async build({ signal = new AbortController().signal, read, content } = {}) {
      const { sorted, plan } = prepare(signal)
      const readFile =
        read ??
        (async (path: string) => {
          throw Error(`Provide read to load "${path}".`)
        })
      const assets = createAssetServer({ read: readFile })
      plan[details].own(assets)
      const context = { signal, read: readFile, assets }
      try {
        for (const module of sorted) {
          // oxlint-disable-next-line no-await-in-loop -- a module can use what its prerequisites loaded
          if (module.load) await module.load(context)
          signal.throwIfAborted()
        }
        if (content === undefined && read && plan.kinds.size) {
          const target = createSimulationHost()
          const loaded = await loadGame(async (path) => new TextDecoder().decode(await read(path)), target, {
            kinds: Object.fromEntries(plan.kinds),
          })
          signal.throwIfAborted()
          if (!loaded.ok) throw Error(loaded.problems.map((problem) => problem.message + ' ' + problem.fix).join(' '))
          content = contentSet(target)
        }
        return Object.freeze({ plan, content: content ?? snapshotOf([], {}, 0) })
      } catch (error) {
        plan.destroy()
        throw error
      }
    },
  }
  function registerModules(signal?: AbortSignal) {
    if (stage !== 'adding') throw Error('This engine has already been built.')
    stage = 'building'
    let sorted: Module[]
    try {
      sorted = orderedModules(modules)
      signal?.throwIfAborted()
      for (const module of sorted) synchronous(module.build(engine), module.name)
    } finally {
      stage = 'frozen'
      Object.freeze(engine)
    }
    return sorted
  }
  function prepare(signal?: AbortSignal) {
    const sorted = registerModules(signal)
    const plan = makePlan(sorted, entries, game)
    return { sorted, plan }
  }
  function groups() {
    registerModules()
    return scheduleGroups(entries.systems)
  }
  return { engine, prepare, groups }
}
