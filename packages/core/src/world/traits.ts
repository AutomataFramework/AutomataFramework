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
export type NamedTrait = { readonly traitName: string; readonly requires: readonly NamedTrait[] }
export type TraitDefinition<Fields extends Schema> = Trait<Fields> & NamedTrait
export type RelationDefinition = Relation<Trait> & NamedTrait
type Named = { name: string; trait: Trait; relation: Relation<Trait> | null; schema: string }

const descriptor = Symbol('snapshot trait')

function nameTrait(entry: Named, requires: readonly NamedTrait[] = []) {
  Object.defineProperties(entry.relation ?? entry.trait, {
    traitName: { value: entry.name },
    requires: { value: Object.freeze([...requires]) },
    [descriptor]: { value: entry },
  })
  if (entry.relation && !Object.is(entry.relation, entry.trait))
    Object.defineProperty(entry.trait, descriptor, { value: entry })
}

/** Names are unique within an engine plan. Independent games may choose different fields for the same name. */
export function trait<TraitSchema extends Schema>(
  name: string,
  schema?: TraitSchema,
  options?: { requires?: readonly NamedTrait[] },
): TraitDefinition<TraitSchema> {
  const made = (schema === undefined ? kootaTrait() : kootaTrait(schema)) as Trait<TraitSchema>
  nameTrait({ name, trait: made, relation: null, schema: schema === undefined ? '{}' : 'data' }, options?.requires)
  return made as TraitDefinition<TraitSchema>
}

/** A named Koota relation between entities, such as `relation('childOf')`. A snapshot writes its targets by number. */
export function relation(name: string, options: { exclusive?: boolean } = {}): RelationDefinition {
  const made = kootaRelation(options.exclusive === true ? { exclusive: true } : {}) as unknown as Relation<Trait>
  const inner = (made as unknown as Record<symbol, { trait: Trait } | undefined>)[$internal]
  nameTrait({ name, trait: inner?.trait ?? (made as unknown as Trait), relation: made, schema: 'relation' })
  return made as RelationDefinition
}

/** Every named trait and relation, sorted by name, so a snapshot lists them in one order. */
const described = (value: object) => (value as { [descriptor]?: Named })[descriptor]
export const namedTraits = (values: Iterable<NamedTrait | Trait>): Named[] =>
  [...values]
    .map(described)
    .filter((item): item is Named => !!item)
    .toSorted((a, b) => (a.name < b.name ? -1 : 1))
export const nameOf = (made: Trait) => described(made)?.name

/** Where a thing is, in the game's own pixels. Every 2D game's `position2D` is this one, so saves restore it by name. */
export const position2D = trait('position2D', { x: 0, y: 0 })
