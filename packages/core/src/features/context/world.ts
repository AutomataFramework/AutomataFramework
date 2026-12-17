import { $internal, type Entity, type World, createWorld } from 'koota'

// Koota adds a map key at spawn and deletes it at destruction, even when it reuses an entity number.
export function creationOrder(world: World): Entity[] {
  return Array.from(world[$internal].entityTraits.keys()) as Entity[]
}

/** A game can pick a query result by index, so its order must agree with the snapshot after a removal. */
export function createGameWorld(): World {
  const world = createWorld()
  const { query, spawn } = world
  const order = new Map<number, number>()
  world.spawn = (...traits) => {
    order.clear() // Removing entities alone never changes the relative order of survivors.
    return spawn(...traits)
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
  return new Proxy(world, {
    get(target, key) {
      return key === 'entities' ? creationOrder(target) : Reflect.get(target, key)
    },
  })
}
