import { z } from 'zod'
import { ruleCondition as condition } from '@automataframework/core'

const name = z.string().min(1)
const when = z.array(condition)
const action = z.strictObject({ type: z.literal('action'), name, params: z.record(z.string(), z.unknown()).optional() })
const wait = z.strictObject({ type: z.literal('wait'), ticks: z.int().positive() })
const test = z.strictObject({ type: z.literal('condition'), when })

export type BrainNode =
  | z.infer<typeof action>
  | z.infer<typeof wait>
  | z.infer<typeof test>
  | { type: 'sequence' | 'selector'; children: BrainNode[] }

// Bound the parser itself so even a malformed tree stops at the ninth node.
function tree(depth: number): z.ZodType<BrainNode> {
  if (depth > 8)
    return z.custom<BrainNode>(() => false, {
      message: 'is deeper than 8 nodes',
      params: { fix: 'Shorten this branch to at most 8 nodes.' },
    })
  const branch = z.strictObject({ type: z.enum(['sequence', 'selector']), children: z.array(tree(depth + 1)).min(1) })
  return z.discriminatedUnion('type', [branch, action, wait, test])
}

const want = z.strictObject({
  id: name,
  score: z.int(),
  adds: z.array(z.strictObject({ when, add: z.int() })).optional(),
  tree: tree(1),
})

export const brainSchema = z
  .strictObject({
    format: z.literal(1),
    kind: z.literal('brain'),
    id: name,
    near: z.strictObject({ steps: z.int().nonnegative(), stepSize: z.number().positive() }),
    dayTicks: z.int().positive(),
    scheduleScore: z.int().optional(),
    margin: z.int().nonnegative().optional(),
    schedule: z.array(z.strictObject({ from: z.int().min(0).max(23), want: name })).min(1),
    wants: z.array(want).min(1),
  })
  .superRefine(({ schedule, wants }, check) => {
    const issue = (path: (string | number)[], message: string, fix: string): void =>
      check.addIssue({ code: 'custom', path, message, params: { fix } })
    const names = new Set<string>()
    for (const [index, one] of wants.entries()) {
      if (names.has(one.id))
        issue(['wants', index, 'id'], `repeats the want id "${one.id}"`, 'Give each want its own id.')
      names.add(one.id)
    }
    const hours = new Set<number>()
    for (const [index, entry] of schedule.entries()) {
      if (hours.has(entry.from))
        issue(['schedule', index, 'from'], `repeats hour ${entry.from}`, 'Start only one want at each hour.')
      hours.add(entry.from)
      if (!names.has(entry.want))
        issue(['schedule', index, 'want'], `names an unknown want "${entry.want}"`, 'Use a want id from this file.')
    }
  })

export type BrainFile = z.infer<typeof brainSchema>
