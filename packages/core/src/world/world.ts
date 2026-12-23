import { $internal, type ConfigurableTrait, type Entity, type Trait, type World, createWorld } from 'koota'
import type { RequiredTraits } from './required-traits.ts'
import { type NamedTrait, checkListed, nameOf, traitGiven, traitOf } from './traits.ts'

/** What an engine plan asks of a world. Entities that a load or a reset makes or takes away are not announced. */
export type WorldRules = {
  readonly traits: ReadonlyMap<string, NamedTrait>
  readonly requiredTraits: RequiredTraits
  added?(entity: Entity): void
  removed?(entity: Entity): void
}
type Control = {
  use(rules: WorldRules | undefined): void
  quietly(work: () => void): void
  checkTraits(): void
}
const control = Symbol('world control')
const controlOf = (world: World) => (world as World & { [control]?: Control })[control]

/** Reading a plan's rules again replaces the last ones. */
export const useWorldRules = (world: World, rules: WorldRules | undefined) => controlOf(world)?.use(rules)
/** The check that throws on the first trait that the plan does not list. */
export const traitCheckOf = (world: World) => controlOf(world)?.checkTraits
export function quietly(world: World, work: () => void): void {
  const own = controlOf(world)
  if (own) own.quietly(work)
  else work()
}

// Koota adds a map key at spawn and deletes it at destruction, even when it reuses an entity number.
export function creationOrder(world: World): Entity[] {
  return Array.from(world[$internal].entityTraits.keys()) as Entity[]
}

export const heldIn = (world: World) => (made: Trait) => creationOrder(world).some((entity) => entity.has(made))

/** A game can pick a query result by index, so its order must agree with the snapshot after a removal. */
export function createGameWorld(): World {
  const world = createWorld()
  const { query, spawn, reset, destroy } = world
  const { entityTraits } = world[$internal]
  const forget = entityTraits.delete.bind(entityTraits)
  const order = new Map<number, number>()
  const leaving = new Set<number>()
  let rules: WorldRules | undefined
  let quiet = false
  let lastCheckedWorldTraitCount = 0
  let hooks: (() => void)[] = []

  function addHooks() {
    for (const remove of hooks) remove()
    hooks = []
    if (!rules) return
    const { traits, requiredTraits } = rules
    for (const [name, needs] of Object.entries(requiredTraits)) {
      const missing = needs.map((need) => traitOf(traits.get(need)!))
      const add = (entity: Entity) => {
        if (!quiet) entity.add(...missing)
      }
      hooks.push(world.onAdd(traitOf(traits.get(name)!), add))
    }
  }

  // The hook gives a missing trait its defaults, and Koota ignores a value for a trait that is already there.
  function requiredFirst(traits: ConfigurableTrait[]) {
    const required = rules?.requiredTraits ?? {}
    const needs = (item: ConfigurableTrait) => required[nameOf(traitGiven(item)) ?? '']?.length ?? 0
    return hooks.length ? traits.toSorted((a, b) => needs(a) - needs(b)) : traits
  }

  // Koota wipes the slot of a destroyed entity after `removed` ran, so a new entity must not take that slot yet.
  function spawnElsewhere(traits: ConfigurableTrait[]) {
    const held: Entity[] = []
    let entity = spawn()
    while (leaving.has(entity.id())) {
      held.push(entity)
      entity = spawn()
    }
    own.quietly(() => held.forEach((blank) => blank.destroy()))
    entity.add(...traits)
    return entity
  }

  const own: Control = {
    use(next) {
      rules = next
      lastCheckedWorldTraitCount = 0
      addHooks()
    },
    quietly(work) {
      const before = quiet
      quiet = true
      try {
        work()
      } finally {
        quiet = before
      }
    },
    checkTraits() {
      if (!rules || world.traits.size === lastCheckedWorldTraitCount) return
      if (!checkListed(world.traits as Iterable<Trait>, heldIn(world), rules.traits)) return
      lastCheckedWorldTraitCount = world.traits.size
    },
  }

  entityTraits.delete = (entity) => {
    const known = forget(entity)
    if (!known || quiet || !rules?.removed) return known
    const slot = (entity as Entity).id()
    leaving.add(slot)
    try {
      rules.removed(entity as Entity)
    } finally {
      leaving.delete(slot)
    }
    return known
  }
  world.spawn = (...traits) => {
    order.clear() // Removing entities alone never changes the relative order of survivors.
    const sorted = requiredFirst(traits)
    const entity = leaving.size ? spawnElsewhere(sorted) : spawn(...sorted)
    if (!quiet) rules?.added?.(entity)
    return entity
  }
  world.reset = () => {
    own.quietly(reset)
    lastCheckedWorldTraitCount = 0
    addHooks()
  }
  world.destroy = () => {
    own.use(undefined)
    destroy()
  }
  world.query = ((...parameters: Parameters<World['query']>) => {
    const matches = query(...parameters)
    if (matches.length < 2) return matches
    if (order.size === 0) {
      for (const entity of world[$internal].entityTraits.keys()) order.set(entity, order.size)
    }
    matches.sort((first, second) => (order.get(first) ?? -1) - (order.get(second) ?? -1))
    return matches
  }) as World['query']

  // Koota defines entities as a non-configurable getter.
  return new Proxy(Object.assign(world, { [control]: own }), {
    get(target, key) {
      return key === 'entities' ? creationOrder(target) : Reflect.get(target, key)
    },
  })
}
