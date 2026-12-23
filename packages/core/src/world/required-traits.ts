import { type NamedTrait, addToTraits, isRelation } from './traits.ts'

/** Every trait that a trait needs, near ones first and then by name. */
export type RequiredTraits = Readonly<Record<string, readonly string[]>>

function needsOf(first: NamedTrait) {
  const found = new Set<string>()
  let level = [first]
  while (level.length) {
    const next = new Map(level.flatMap(({ requires }) => requires).map((need) => [need.traitName, need]))
    if (next.has(first.traitName))
      throw Error(`The trait "${first.traitName}" requires itself through others. Take one out of \`requires\`.`)
    level = [...next.values()]
      .filter(({ traitName }) => !found.has(traitName))
      .toSorted((a, b) => (a.traitName < b.traitName ? -1 : 1))
    for (const { traitName } of level) found.add(traitName)
  }
  return Object.freeze([...found])
}

export function requiredTraits(traits: ReadonlyMap<string, NamedTrait>): RequiredTraits {
  const table: Record<string, readonly string[]> = {}
  for (const [name, { requires }] of traits) {
    if (requires.length) table[name] = needsOf(traits.get(name)!)
    for (const need of requires) {
      const { traitName } = need
      if (isRelation(need))
        throw Error(
          `"${name}" requires the relation "${traitName}", which has no default target. Add it when you spawn.`,
        )
      if (traits.get(traitName) !== need) throw Error(`"${name}" requires "${traitName}". ${addToTraits(traitName)}`)
    }
  }
  return Object.freeze(table)
}
