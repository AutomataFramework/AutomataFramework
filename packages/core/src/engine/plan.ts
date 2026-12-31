import { table } from '../lib/table.ts'
import { moduleKinds } from '../pipelines/module-kinds.ts'
import { createAssetServer } from '../assets/server.ts'
import type { GameDefinition } from './definition.ts'
import type { ContentKind } from '../kinds/kind.ts'
import { contentSet, loadGame } from '../content/load-game-content.ts'
import { createSimulationHost } from '../world/host.ts'
import { snapshotOf, validateContentSet } from '../content-set/snapshot.ts'
import { stopAll } from '../lib/stop-all.ts'
import { compile, scheduleEntries } from '../schedule/compile.ts'
import { orderedModules } from '../schedule/modules.ts'
import { synchronous } from '../schedule/system-groups.ts'
import { type NamedTrait, engineTraits } from '../world/traits.ts'
import { requiredTraits } from '../world/required-traits.ts'
import { Events } from './keys.ts'
import type {
  GameAction,
  Engine,
  EnginePlan,
  EventKey,
  Module,
  Observer,
  PlayerSubject,
  Registration,
  SharedKey,
  Renderer,
  SubjectFinder,
  Systems,
  VersionStep,
} from './types.ts'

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
export const feelEvents = Symbol('feel events')
type Feeling = {
  hear(name: string, payload: unknown): void
  finish(): void
  rewind(): void
  prepare(renderer: Renderer): void
}
type FeelModule = Module & { [feelEvents]?: SharedKey<Feeling> }
const details = Symbol('engine plan')
const presentation = Symbol('presentation ports')
export function presentationOf(owner: object) {
  return (owner as { [presentation]?: Map<symbol, unknown> })[presentation]
}
type Lifetime = { destroy(): void }
type Registrations = {
  ports?: Map<symbol, unknown>
  actions: GameAction[]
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
    version: game.version ?? Math.max(1, ...versions.filter(({ part }) => part === 'game').map(({ from }) => from + 1)),
    moduleNames: names,
    presentationFlags: [
      ...table(
        modules.flatMap((module) => module.presentationFlags ?? []),
        (flag) => flag.id,
        'presentation flag',
      ).values(),
    ],
    hasStore(name: string): boolean {
      const key = plan[details].keys.get(name)
      return !!key && 'scope' in key && key.scope === 'saved'
    },
    actions: table([...new Set(entries.actions)], (entry) => entry.name, 'game action'),
    audioQuality: modules.find((item) => item.audioQuality)?.audioQuality,
    requestMusic: modules.find((item) => item.requestMusic)?.requestMusic,
    camera2D: modules.find((item) => item.camera2D)?.camera2D,
    camera3D: modules.find((item) => item.camera3D)?.camera3D,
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
    kinds: table(moduleKinds(modules, entries.kinds), (kind) => kind.name, 'content kind'),
    [details]: {
      ticking: 0,
      game,
      modules,
      schedule,
      keys: table([...new Set(entries.keys)], (key) => key.name, 'shared name'),
      feeling: (modules as FeelModule[]).find((module) => module[feelEvents])?.[feelEvents],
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
  Object.defineProperty(plan, presentation, { value: entries.ports })
  return Object.freeze(plan)
}

export const planOf = (plan: EnginePlan) => (plan as ReturnType<typeof makePlan>)[details]

export function builder(game: PlanOptions = {}) {
  const modules: Module[] = []
  const callers = new Map<string, string>()
  const entries: Registrations = {
    ports: new Map(),
    actions: [],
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
    get components2D() {
      const components = modules.flatMap((module) => Object.entries(module.offers?.components2D ?? {}))
      return Object.fromEntries(table(components, ([name]) => name, '2D component').values())
    },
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
    actions: (...actions) => register(entries.actions, actions),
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
            extensions: sorted.flatMap((item) => (item.extensionPackage ? [{ name: item.extensionPackage }] : [])),
            kinds: Object.fromEntries(plan.kinds),
          })
          signal.throwIfAborted()
          if (!loaded.ok) throw Error(loaded.problems.map((problem) => problem.message + ' ' + problem.fix).join(' '))
          content = contentSet(target)
        }
        if (content) validateContentSet(content, plan.kinds.values(), plan.actions)
        return Object.freeze({ plan, content: content ?? snapshotOf([], {}, 0) })
      } catch (error) {
        plan.destroy()
        throw error
      }
    },
  }
  Object.defineProperty(engine, presentation, { value: entries.ports })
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
