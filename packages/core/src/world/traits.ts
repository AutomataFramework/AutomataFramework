import {
  $internal,
  type Relation,
  type Schema,
  type Trait,
  relation as kootaRelation,
  trait as kootaTrait,
} from 'koota'

// Koota numbers traits by a module-wide counter, so a trait's number depends on the order a game defines them. A
// snapshot keys each value by the name given here instead, which stays the same however the code is ordered.
type Named = { name: string; trait: Trait; relation: Relation<Trait> | null; schema: string }

const byName = new Map<string, Named>()
const byTrait = new Map<Trait, Named>()

const describe = (schema: unknown): string =>
  typeof schema === 'function' ? `factory:${schema.toString()}` : JSON.stringify(schema ?? {})

function register(name: string, made: Omit<Named, 'name'>): void {
  const entry = { name, ...made }
  byName.set(name, entry)
  byTrait.set(made.trait, entry)
}

function existing(name: string, schema: string): Named | undefined {
  const found = byName.get(name)
  if (found && found.schema !== schema)
    throw new Error(
      `There are two traits named "${name}" with different fields. Give one of them another name, or use the same fields in both.`,
    )
  return found
}

/**
 * A named Koota trait: `trait('speed', { x: 0, y: 0 })`. The name is what a save and the hash call it, so it must
 * be unique; asking again for the same name with the same fields gives back the same trait.
 */
export function trait<TraitSchema extends Schema>(name: string, schema?: TraitSchema): Trait<TraitSchema> {
  const key = describe(schema)
  const found = existing(name, key)
  if (found) return found.trait as Trait<TraitSchema>
  const made = (schema === undefined ? kootaTrait() : kootaTrait(schema)) as Trait<TraitSchema>
  register(name, { trait: made, relation: null, schema: key })
  return made
}

/** A named Koota relation between entities, such as `relation('childOf')`. A snapshot writes its targets by number. */
export function relation(name: string, options: { exclusive?: boolean } = {}): Relation<Trait> {
  const key = `relation:${options.exclusive === true}`
  const found = existing(name, key)
  if (found?.relation) return found.relation
  const made = kootaRelation(options.exclusive === true ? { exclusive: true } : {}) as unknown as Relation<Trait>
  const inner = (made as unknown as Record<symbol, { trait: Trait } | undefined>)[$internal]
  register(name, { trait: inner?.trait ?? (made as unknown as Trait), relation: made, schema: key })
  return made
}

/** Every named trait and relation, sorted by name, so a snapshot lists them in one order. */
export const namedTraits = (): Named[] => [...byName.values()].toSorted((a, b) => (a.name < b.name ? -1 : 1))
export const nameOf = (made: Trait): string | undefined => byTrait.get(made)?.name

/** Where a thing is, in the game's own pixels. Every 2D game's `position2D` is this one, so saves restore it by name. */
export const position2D = trait('position2D', { x: 0, y: 0 })
