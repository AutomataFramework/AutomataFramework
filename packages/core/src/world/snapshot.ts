import { $internal, type Entity, IsExcluded, type World } from 'koota'
import { type NamedTrait, nameOf, namedTraits } from './traits.ts'
import { creationOrder } from './world.ts'

/** A world's entities as plain JSON: one object per entity, its trait values keyed by the trait's name. */
export type Entities = Record<string, unknown>[]

type Table = ReadonlyMap<string, NamedTrait>
function unnamed(world: World, table?: Table): void {
  for (const made of world.traits) {
    const name = nameOf(made)
    if (made === IsExcluded || (name !== undefined && (!table || table.has(name)))) continue
    if (name !== undefined)
      throw new Error(
        `The game uses the trait "${name}" but does not list it, so saves and replays cannot keep it. Add it to \`traits\` in the game or its module.`,
      )
    throw new Error(
      "The game's world has a trait made without a name, so saves and replays cannot keep it. Make it with `trait('name', { ... })` from @automataframework/core.",
    )
  }
  const own = world[$internal].worldEntity
  if (own !== null && namedTraits(table?.values() ?? world.traits).some((named) => own.has(named.trait)))
    throw new Error('A trait was added to the world itself, which saves cannot keep. Add it to an entity instead.')
}

/** The game's surviving entities in creation order, which is also the order restore spawns them in. */
export function entitiesOf(world: World): Entity[] {
  const own = world[$internal].worldEntity
  return creationOrder(world).filter((entity) => entity !== own)
}

/**
 * The world as plain JSON (Memento): the same world always gives the same text, in any world slot, whatever order the
 * game defined its traits in. Raw Koota ids are never written; references use the 0, 1, 2 numbering.
 */
export function snapshot(world: World, table?: Table): Entities {
  unnamed(world, table)
  const list = entitiesOf(world)
  const number = new Map(list.map((entity, index) => [entity, index]))
  const named = namedTraits(table?.values() ?? world.traits)
  return list.map((entity) => {
    const record: Record<string, unknown> = {}
    for (const { name, trait, relation } of named) {
      if (relation) {
        const targets = entity.targetsFor(relation).map((target) => number.get(target) ?? -1)
        if (targets.length > 0) record[name] = targets.toSorted((a, b) => a - b)
      } else if (entity.has(trait)) {
        const value = entity.get(trait)
        record[name] = value === undefined ? true : structuredClone(value)
      }
    }
    return record
  })
}

/**
 * The framework's trait names from before every 2D name said 2D (owner, 2026-12-02 13:06 UTC), and what they are now.
 * A save written before then still loads; a game's own trait that still has one of the old names keeps it.
 */
const renamedTraits: Record<string, string> = {
  position: 'position2D',
  shape: 'shape2D',
  sprite: 'sprite2D',
  label: 'label2D',
}

function withNewNames(record: Record<string, unknown>, named: Map<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(record).map(([name, value]) => {
      const now = renamedTraits[name]
      return [now !== undefined && !named.has(name) && named.has(now) ? now : name, value]
    }),
  )
}

/**
 * Empties `world` and rebuilds it from `saved`, so its snapshot is the same bytes again. A trait name the game no
 * longer has is a problem with the file, given back as a sentence.
 */
export function restore(world: World, saved: Entities, table?: Table): { ok: true } | { ok: false; missing: string } {
  const named = new Map(namedTraits(table?.values() ?? world.traits).map((entry) => [entry.name, entry]))
  const entities = saved.map((record) => withNewNames(record, named))
  for (const record of entities) {
    const missing = Object.keys(record).find((name) => !named.has(name))
    if (missing !== undefined) return { ok: false, missing }
  }
  world.reset()
  const made = entities.map(() => world.spawn())
  entities.forEach((record, index) => {
    const entity = made[index] as Entity
    for (const [name, value] of Object.entries(record)) {
      const entry = named.get(name)
      if (!entry) continue
      if (entry.relation) {
        for (const target of value as number[]) {
          const other = made[target]
          if (other !== undefined) entity.add(entry.relation(other))
        }
      } else if (value === true && entry.schema === '{}') entity.add(entry.trait)
      else entity.add(entry.trait(structuredClone(value) as never))
    }
  })
  return { ok: true }
}

/** How many entities the world has, and how many have each named trait, by name (`?debug`). */
export function entityCounts(world: World): { entities: number; traits: [name: string, count: number][] } {
  const list = entitiesOf(world)
  const traits = namedTraits(world.traits)
    .map(({ name, trait, relation }): [string, number] => [
      name,
      relation
        ? list.filter((entity) => entity.targetsFor(relation).length > 0).length
        : list.filter((entity) => entity.has(trait)).length,
    ])
    .filter(([, count]) => count > 0)
  return { entities: list.length, traits }
}
