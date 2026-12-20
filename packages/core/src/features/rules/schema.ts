import { z } from 'zod'

const name = z.string().min(1)
const quality = z.union([z.number(), z.boolean()])
const count = z.int().nonnegative().optional()
const params = z.record(z.string(), z.unknown()).optional()
const order = z.number().optional()

export const condition = z
  .discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('quality'),
      name,
      is: z.enum(['==', '!=', '>=', '>', '<=', '<']),
      value: quality,
    }),
    z.strictObject({ type: z.literal('flag'), name, value: z.boolean() }),
    z.strictObject({ type: z.literal('item'), name, atLeast: count, atMost: count }),
    z.strictObject({ type: z.literal('custom'), name, params }),
  ])
  .superRefine((test, check) => {
    const issue = (path: string[], message: string, fix: string): void =>
      check.addIssue({ code: 'custom', path, message, params: { fix } })
    if (test.type === 'quality' && typeof test.value === 'boolean' && test.is !== '==' && test.is !== '!=')
      issue(['is'], 'treats true or false as a number', 'Use "==" or "!=" for true or false.')
    if (test.type !== 'item') return
    if (test.atLeast === undefined && test.atMost === undefined)
      issue([], 'has no item count to check', 'Give the item an "atLeast" or "atMost" count.')
    if (test.atLeast !== undefined && test.atMost !== undefined && test.atLeast > test.atMost)
      issue(['atLeast'], 'exceeds the maximum count', 'Make "atLeast" no greater than "atMost".')
  })

export const ruleAction = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('notice'),
    words: name,
    icon: name.optional(),
    count: z.int().min(1).optional(),
    fills: z.record(z.string(), name).optional(),
    order,
  }),
  z.strictObject({
    type: z.literal('rumble'),
    strength: z.number().min(0).max(1),
    milliseconds: z.int().min(1).max(1000).optional(),
    order,
  }),
  z.strictObject({ type: z.literal('setQuality'), name, value: quality, order }),
  z.strictObject({ type: z.literal('addQuality'), name, by: z.number(), order }),
  z.strictObject({ type: z.literal('setFlag'), name, value: z.boolean(), order }),
  z.strictObject({ type: z.literal('addItem'), name, count, order }),
  z.strictObject({ type: z.literal('removeItem'), name, count, order }),
  z.strictObject({ type: z.literal('custom'), name, params, order }),
])

export const ruleSchema = z
  .strictObject({
    id: name,
    trigger: name,
    when: z.array(condition),
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    then: z.array(ruleAction),
    priority: z.number().optional(),
    repeat: z.enum(['once', 'always', 'cooldown']).optional(),
    cooldownTicks: z.int().positive().optional(),
  })
  .superRefine((rule, check) => {
    const issue = (path: (string | number)[], message: string, fix: string): void =>
      check.addIssue({ code: 'custom', path, message, params: { fix } })
    if (rule.repeat === 'cooldown' && rule.cooldownTicks === undefined)
      issue(['repeat'], 'needs a wait in ticks', 'Add "cooldownTicks" with the number of ticks to wait.')
    if (rule.repeat !== 'cooldown' && rule.cooldownTicks !== undefined)
      issue(['cooldownTicks'], 'only applies to a cooldown', 'Remove "cooldownTicks" or set "repeat" to "cooldown".')
    if (rule.then.length === 0) issue(['then'], 'has no actions', 'Add at least one action to "then".')
  })

export const rulesSchema = z
  .strictObject({
    format: z.literal(1),
    id: name,
    kind: z.literal('rules'),
    rules: z.array(ruleSchema),
  })
  .superRefine((file, check) => {
    const seen = new Set<string>()
    for (const [index, rule] of file.rules.entries()) {
      if (seen.has(rule.id))
        check.addIssue({
          code: 'custom',
          path: ['rules', index, 'id'],
          message: `repeats the rule id "${rule.id}"`,
          params: { fix: 'Give each rule its own id.' },
        })
      seen.add(rule.id)
    }
  })

export type RuleCondition = z.infer<typeof condition>
export type RuleAction = z.infer<typeof ruleAction>
export type Rule = z.infer<typeof ruleSchema>
export type RulesFile = z.infer<typeof rulesSchema>
