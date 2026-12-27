import { z } from 'zod'
import {
  byType,
  changeEach,
  changeFields,
  conditionList,
  envelope,
  field,
  kind,
  nameConditions,
  recordId,
  uniqueIds,
  withIds,
} from '@automataframework/core'

const name = z.string().min(1)
const when = field(conditionList, { label: 'When', control: 'conditions' })
const type = <const Types extends readonly string[]>(types: Types) => field(z.enum(types), { label: 'Type' })
const action = z.strictObject({
  id: recordId,
  type: type(['action']),
  name: field(name, { label: 'Action' }),
  params: field(z.record(z.string(), z.unknown()).optional(), { label: 'Settings' }),
})
const wait = z.strictObject({
  id: recordId,
  type: type(['wait']),
  ticks: field(z.int().positive(), { label: 'Length', unit: 'tick' }),
})
const test = z.strictObject({ id: recordId, type: type(['condition']), when })

/** A node as code may write it, with or without its id. */
export type BrainNode =
  | z.input<typeof action>
  | z.input<typeof wait>
  | z.input<typeof test>
  | { id?: string | undefined; type: 'sequence' | 'selector'; children: BrainNode[] }
type NamedNode = BrainNode & { id: string }

// Bound the parser itself so even a malformed tree stops at the ninth node.
function tree(depth: number): z.ZodType<NamedNode, BrainNode> {
  if (depth > 8) return z.never()
  const branch = z.strictObject({
    id: recordId,
    type: type(['sequence', 'selector']),
    children: z
      .array(tree(depth + 1))
      .min(1)
      .superRefine(uniqueIds),
  })
  return z.discriminatedUnion('type', [branch, action, wait, test])
}

const points = (label: string) => ({ label, unitless: 'Points that wants compare' })
const want = z.strictObject({
  id: field(name, { label: 'Id' }),
  score: field(z.int(), points('Score')),
  adds: z
    .array(z.strictObject({ id: recordId, when, add: field(z.int(), points('Adds')) }))
    .superRefine(uniqueIds)
    .optional(),
  tree: tree(1),
})

/** Validates behaviour definitions. */
export const brainSchema = z
  .strictObject({
    ...envelope('brain', 2, name),
    near: z.strictObject({
      steps: field(z.int().nonnegative(), { label: 'Steps', unit: 'count' }),
      stepSize: field(z.number().positive(), { label: 'Step size', unit: 'pixel' }),
    }),
    dayTicks: field(z.int().positive(), { label: 'Length of a day', unit: 'tick' }),
    scheduleScore: field(z.int().optional(), points('Score of the timetable')),
    margin: field(z.int().nonnegative().optional(), points('Lead a new want needs')),
    schedule: z.union([
      field(name, { label: 'Schedule', reference: 'schedule' }),
      z
        .array(
          z.strictObject({
            id: recordId,
            from: field(z.int().min(0).max(23), { label: 'From', unit: 'hour' }),
            want: field(name, { label: 'Want' }),
          }),
        )
        .min(1)
        .superRefine(uniqueIds),
    ]),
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
    if (typeof schedule === 'string') return
    const hours = new Set<number>()
    for (const [index, entry] of schedule.entries()) {
      if (hours.has(entry.from))
        issue(['schedule', index, 'from'], `repeats hour ${entry.from}`, 'Start only one want at each hour.')
      hours.add(entry.from)
      if (!names.has(entry.want))
        issue(['schedule', index, 'want'], `names an unknown want "${entry.want}"`, 'Use a want id from this file.')
    }
  })

const nameNode = (node: unknown): unknown =>
  changeFields({ when: nameConditions, children: withIds(byType, nameNode) })(node)
/** The first node of a tree is in no list, so it is named as a list of one. */
const nameTree = (node: unknown) => (withIds('root', nameNode)([node]) as unknown[])[0]
const nameWant = changeFields({ adds: withIds('add', changeFields({ when: nameConditions })), tree: nameTree })
/** Registers brain definitions as content. */
export const brainKind = kind({
  name: 'brain',
  format: 2,
  path: 'content/{id}.json',
  schema: brainSchema,
  upgrades: { 1: changeFields({ schedule: withIds('entry'), wants: changeEach(nameWant) }) },
  explain(issue) {
    if (issue.code !== 'invalid_type' || issue.expected !== 'never') return undefined
    return {
      message: `"${issue.path.join('.')}" is deeper than 8 nodes.`,
      fix: 'Shorten this branch to at most 8 nodes.',
    }
  },
})
/** A brain as code may write it, with or without the ids of its lists. */
export type BrainFile = z.input<typeof brainSchema>
