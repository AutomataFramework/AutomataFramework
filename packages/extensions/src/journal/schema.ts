import { z } from 'zod'
import { envelope, field } from '@automataframework/core'

const name = z.string().min(1)
const references = z.array(name).optional()
const goalSchema = z.strictObject({
  id: field(name, { label: 'Id' }),
  words: field(name, { label: 'Words', control: 'words' }),
  needs: field(references, { label: 'Needs all of' }),
  needsAny: field(references, { label: 'Needs one of' }),
  closes: field(references, { label: 'Closes' }),
  optional: field(z.boolean().optional(), { label: 'Optional' }),
  final: field(z.boolean().optional(), { label: 'Ends the game' }),
})

/** Defines one objective and its completion settings. */
export type Goal = z.infer<typeof goalSchema>
/** Lists the game's objectives. */
export type GoalsFile = z.infer<typeof goalsSchema>

function* links(goal: Goal) {
  for (const list of ['needs', 'needsAny', 'closes'] as const)
    for (const [at, id] of (goal[list] ?? []).entries()) yield { list, at, id }
}

/** Validates goal definitions. */
export const goalsSchema = z
  .strictObject({
    ...envelope('goals', 1, name),
    goals: z.array(goalSchema),
  })
  .superRefine(({ goals }, check) => {
    const issue = (path: (string | number)[], message: string, fix: string): void =>
      check.addIssue({ code: 'custom', path: ['goals', ...path], message, params: { fix } })
    const indexed = new Map<string, { index: number; goal: Goal }>()
    let final: string | undefined
    for (const [index, one] of goals.entries()) {
      if (indexed.has(one.id)) issue([index, 'id'], `repeats the goal id "${one.id}"`, 'Give each goal its own id.')
      indexed.set(one.id, { index, goal: one })
      if (one.final) {
        if (final)
          issue([index, 'final'], `marks a second final goal after "${final}"`, 'Keep "final" on only one goal.')
        final = one.id
      }
    }

    // Keep the chain on an explicit stack so a long dependency list cannot overflow the parser.
    const visiting = new Set<string>()
    const checked = new Set<string>()
    for (const [index, goal] of goals.entries()) {
      if (checked.has(goal.id)) continue
      const chain = [{ index, goal, links: links(goal) }]
      visiting.add(goal.id)
      while (true) {
        const current = chain.at(-1)
        if (!current) break
        const next = current.links.next()
        if (next.done) {
          visiting.delete(current.goal.id)
          checked.add(current.goal.id)
          chain.pop()
          continue
        }
        const { id, list, at } = next.value
        const path = [current.index, list, at]
        const target = indexed.get(id)
        if (target === undefined) {
          issue(path, `names an unknown goal "${id}"`, 'Use the id of a goal in this file.')
          continue
        }
        if (list === 'closes' || checked.has(id)) continue
        if (visiting.has(id)) {
          issue(
            path,
            `makes "${id}" need itself through "${current.goal.id}"`,
            `Remove "${id}" from "${list}" on "${current.goal.id}".`,
          )
          continue
        }
        visiting.add(id)
        chain.push({ ...target, links: links(target.goal) })
      }
    }
  })
