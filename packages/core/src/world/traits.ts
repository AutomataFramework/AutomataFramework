import {
  $internal,
  IsExcluded,
  type ConfigurableTrait,
  type Relation,
  type Schema,
  type Trait as KootaTrait,
  relation as kootaRelation,
  trait as kootaTrait,
} from 'koota'

/** A component definition. The default is the widest schema, never `any`. */
export type Trait<Fields extends Schema = Schema> = KootaTrait<Fields>

// Koota numbers traits by a module-wide counter, so a trait's number depends on the order a game defines them. A
// snapshot keys each value by the name given here instead, which stays the same however the code is ordered.
/** Identifies a trait by its registered name and prerequisites. */
export type NamedTrait = { readonly traitName: string; readonly requires: readonly NamedTrait[] }
/** Defines the data attached to an entity by a named trait. */
export type TraitDefinition<Fields extends Schema> = Trait<Fields> & NamedTrait
/** Defines a named relationship between entities. */
export type RelationDefinition = Relation<Trait> & NamedTrait
type Named<Fields extends Schema = Schema> = {
  name: string
  trait: Trait<Fields>
  relation: Relation<Trait> | null
  schema: string
}

const descriptor = Symbol('snapshot trait')

function nameTrait<Fields extends Schema>(entry: Named<Fields>, requires: readonly NamedTrait[] = []) {
  Object.defineProperties(entry.relation ?? entry.trait, {
    traitName: { value: entry.name },
    requires: { value: Object.freeze([...requires]) },
    [descriptor]: { value: entry },
  })
  if (entry.relation && !Object.is(entry.relation, entry.trait))
    Object.defineProperty(entry.trait, descriptor, { value: entry })
}

/** Define a named set of fields that entities can share and saves can restore.
 * @param name - Unique trait name in this game.
 * @param schema - Default fields or a factory for them.
 * @param options - Other traits required on the same entity.
 * @example `trait('enemy', { health: 3 })`
 */
export function trait<TraitSchema extends Schema>(
  name: string,
  schema?: TraitSchema,
  options?: { requires?: readonly NamedTrait[] },
): TraitDefinition<TraitSchema> {
  const made = (schema === undefined ? kootaTrait() : kootaTrait(schema)) as Trait<TraitSchema>
  nameTrait({ name, trait: made, relation: null, schema: schema === undefined ? '{}' : 'data' }, options?.requires)
  return made as TraitDefinition<TraitSchema>
}

/** Define a named link between entities whose targets survive saves.
 * @param name - Unique relation name in this game.
 * @param options - Set exclusive to allow only one target.
 * @example `relation('follows')`
 */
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
export const isRelation = (made: NamedTrait) => !!described(made)?.relation
/** Koota's own trait, which for a relation is the one inside it. */
export const traitOf = (made: NamedTrait) => described(made)!.trait

type TraitTable = ReadonlyMap<string, NamedTrait>
export const addToTraits = (name: string) => `Add \`${name}\` to \`traits\` in \`defineGame\`.`

function unlisted(made: Trait) {
  const name = nameOf(made)
  return new Error(
    name === undefined
      ? "The game's world has a trait made without a name, so saves and replays cannot keep it. Make it with `trait('name', { ... })` from @automataframework/core."
      : `The game uses the trait "${name}" but does not list it, so saves and replays cannot keep it. ${addToTraits(name)}`,
  )
}

/**
 * Throws on a trait that a save could not name. Without a table, any named trait will do. Koota also lists a trait that
 * was only asked for, so another game's trait with a listed name throws once an entity holds it. False means there is
 * one that nothing holds yet.
 */
export function checkListed(traits: Iterable<Trait>, isHeld: (made: Trait) => boolean, table?: TraitTable): boolean {
  let settled = true
  for (const made of traits) {
    if (made === IsExcluded) continue
    const name = nameOf(made)
    const listed = table?.get(name ?? '')
    if (name !== undefined && (!table || (listed && traitOf(listed) === made))) continue
    if (!listed || isHeld(made)) throw unlisted(made)
    settled = false
  }
  return settled
}

/** The trait of an argument to `spawn`: `enemy`, `enemy({ hp: 2 })` or `childOf(parent)`. */
export function traitGiven(item: ConfigurableTrait): Trait {
  const made = Array.isArray(item) ? item[0] : 'relation' in item ? item.relation : item
  return described(made)?.trait ?? (made as Trait)
}

/** At a spawn the entity will hold it, so this refuses at once another game's trait that has a listed name. */
export function checkGiven(items: readonly ConfigurableTrait[], table: TraitTable): void {
  for (const made of items.map(traitGiven)) {
    const listed = table.get(nameOf(made) ?? '')
    if (!listed || traitOf(listed) !== made) throw unlisted(made)
  }
}

/** Give an entity a saved position in game pixels.
 * @param params - Initial x and y coordinates.
 * @example `position2D({ x: 10, y: 12 })`
 */
export const position2D = trait('position2D', { x: 0, y: 0 })

/**
 * A name for an entity that code makes: `simulation.spawn(enemy(), subjectName({ name: 'east-guard' }))`.
 * @param params - Initial subject name fields.
 */
export const subjectName = trait('subjectName', { name: '' })

/**
 * The scene that spawned an entity and takes it away again when it stops.
 * @param target - Scene entity to relate to.
 * @param params - Relationship field values.
 * @param targetQuery - Query selecting the target.
 */
export const inScene = relation('inScene', { exclusive: true })

/** Marks the entity that `inScene` points to, so that a load finds the entities of a scene again. */
export const runningScene = trait('runningScene', { id: '' })

export const playingClip2D = trait('playingClip2D', { id: '', since: 0 })

export type AnimationPosition = {
  state: string
  clip: string
  at: number
  tick: number
  speed: number
  length: number
  loop: boolean
}
/**
 * Stores an entity's current animation playback state.
 * @param params - Initial field overrides for this trait.
 * @example `actor.has(animationPlayback)`
 */
export const animationPlayback = trait('animationPlayback', () => ({
  kind: 'animation2D' as 'animation2D' | 'animation3D',
  id: '',
  values: {} as Record<string, number | boolean>,
  layers: [] as AnimationPosition[],
}))

export const engineTraits: readonly NamedTrait[] = Object.freeze([
  position2D,
  subjectName,
  inScene,
  runningScene,
  playingClip2D,
  animationPlayback,
])
