import { Events } from '../engine/keys.ts'
import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'
import { changeEach, changeFields, withIds } from '../fields/steps.ts'
import { kind } from '../kinds/kind.ts'

const name = z.string().min(1)
const quality = field(z.union([z.number(), z.boolean()]), {
  label: 'Value',
  unitless: 'What it counts is up to the game',
})
const flag = field(z.boolean(), { label: 'On' })
const count = z.int().nonnegative().optional()
const params = field(z.record(z.string(), z.unknown()).optional(), { label: 'Settings' })
const order = field(z.number().optional(), { label: 'Order', unitless: 'A place in a row' })
const named = field(name, { label: 'Name' })
const typed = <Type extends string>(type: Type) => field(z.literal(type), { label: 'Type' })

const leaf = z
  .discriminatedUnion('type', [
    z.strictObject({
      id: recordId,
      type: typed('quality'),
      name: named,
      is: field(z.enum(['==', '!=', '>=', '>', '<=', '<']), { label: 'Compared by' }),
      value: quality,
    }),
    z.strictObject({ id: recordId, type: typed('named'), name: named, is: field(name, { label: 'Range' }) }),
    z.strictObject({ id: recordId, type: typed('flag'), name: named, value: flag }),
    z.strictObject({
      id: recordId,
      type: typed('item'),
      name: field(name, { label: 'Item' }),
      atLeast: field(count, { label: 'At least', unit: 'count' }),
      atMost: field(count, { label: 'At most', unit: 'count' }),
    }),
    z.strictObject({
      id: recordId,
      type: typed('near'),
      who: field(name, { label: 'Who' }),
      target: field(name, { label: 'Target' }),
      within: field(z.number().nonnegative(), { label: 'Within', unitless: 'Pixels in 2D, metres in 3D' }),
    }),
    z.strictObject({
      id: recordId,
      type: typed('inside'),
      who: field(name, { label: 'Who' }),
      effector: field(name, { label: 'Effector' }),
    }),
    z.strictObject({ id: recordId, type: typed('custom'), name: named, params }),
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

/** Describes a condition evaluated by the rules engine. */
export type RuleCondition = z.infer<typeof leaf>
/** Specifies a test on game state. */
export type Condition<GameState = never> = [GameState] extends [never]
  ? RuleCondition | { id: string; type: 'any' | 'all'; of: readonly Condition[] }
  : import('../schedule/system-groups.ts').Condition<GameState>
/** Represents a condition in authored rule data. */
export type WrittenCondition =
  z.input<typeof leaf> | { id?: string | undefined; type: 'any' | 'all'; of: readonly WrittenCondition[] }
/** Validates a rule condition. */
export const condition: z.ZodType<Condition, WrittenCondition> = z.union([
  leaf,
  z.strictObject({
    id: recordId,
    type: field(z.enum(['any', 'all']), { label: 'Match' }),
    of: field(
      z
        .array(z.lazy(() => condition))
        .min(1)
        .superRefine(uniqueIds),
      { label: 'Conditions', control: 'conditions' },
    ),
  }),
])

/** Validates criteria for selecting triggering events. */
export const triggerFilter = z.strictObject({
  who: field(name.optional(), { label: 'Who' }),
  target: field(name.optional(), { label: 'Target' }),
  effector: field(name.optional(), { label: 'Effector' }),
})
/** Restricts which events may activate a rule. */
export type TriggerFilter = z.infer<typeof triggerFilter>

/**
 * Checks filter fields against the triggering event.
 * @param event - Trigger name.
 * @param filter - Criteria to validate.
 * @param check - Receives validation issues.
 * @param path - Location of the filter.
 */
export function checkFilter(
  event: string,
  filter: TriggerFilter | undefined,
  check: z.RefinementCtx,
  path: (string | number)[] = [],
) {
  if (!filter) return
  function carries(key: string) {
    if (event === 'effectorEntered' || event === 'effectorLeft') return key !== 'target'
    if (event === 'interacted') return key !== 'effector'
    if (!Object.hasOwn(Events, event)) return true
    if (['entityAdded', 'entityRemoved', 'clipMarker2D', 'clipMarker3D'].includes(event)) return key === 'target'
    return (
      ['jump', 'land', 'step', 'dash', 'hit', 'parry', 'hurt', 'defeat', 'pickup'].includes(event) && key !== 'effector'
    )
  }
  for (const key of Object.keys(filter))
    if (!carries(key))
      check.addIssue({
        code: 'custom',
        path: [...path, 'filter', key],
        message: 'The event "' + event + '" has no "' + key + '" to filter.',
        params: { sentence: true, fix: 'Remove "' + key + '" from the filter.' },
      })
}

const item = { name: field(name, { label: 'Item' }), count: field(count, { label: 'Count', unit: 'count' }) }
/** Validates an action in a rule. */
export const ruleAction = z.discriminatedUnion('type', [
  z.strictObject({
    id: recordId,
    type: typed('notice'),
    words: field(name, { label: 'Words', control: 'words' }),
    icon: field(name.optional(), { label: 'Picture', reference: 'image' }),
    count: field(z.int().min(1).optional(), { label: 'Count', unit: 'count' }),
    fills: field(z.record(z.string(), name).optional(), { label: 'Words for the gaps' }),
    order,
  }),
  z.strictObject({
    id: recordId,
    type: typed('rumble'),
    strength: field(z.number().min(0).max(1), { label: 'Strength', unit: 'share' }),
    milliseconds: field(z.int().min(1).max(1000).optional(), { label: 'Length', unit: 'millisecond' }),
    order,
  }),
  z.strictObject({ id: recordId, type: typed('setQuality'), name: named, value: quality, order }),
  z.strictObject({
    id: recordId,
    type: typed('addQuality'),
    name: named,
    by: field(z.number(), { label: 'Add', unitless: 'What it counts is up to the game' }),
    order,
  }),
  z.strictObject({ id: recordId, type: typed('setFlag'), name: named, value: flag, order }),
  z.strictObject({ id: recordId, type: typed('addItem'), ...item, order }),
  z.strictObject({ id: recordId, type: typed('removeItem'), ...item, order }),
  z.strictObject({ id: recordId, type: typed('custom'), name: named, params, order }),
])

/** Every condition of a list must hold. */
export const conditionList = z.array(condition).superRefine(uniqueIds)
/** Validates an ordered collection of actions. */
export const actionList = z.array(ruleAction).superRefine(uniqueIds)
/**
 * The step of a format that gives an id to each condition and each action of a list.
 * @param value - Condition data needing stable IDs.
 */
export const nameConditions = withIds('condition', (row): unknown => changeFields({ of: nameConditions })(row))
/**
 * Assigns missing identifiers to authored actions.
 * @param value - Action data needing stable IDs.
 */
export const nameActions = withIds('action')

export const ruleSchema = z
  .strictObject({
    id: field(name, { label: 'Id' }),
    trigger: field(name, { label: 'Trigger' }),
    filter: triggerFilter.optional(),
    when: field(conditionList, { label: 'When', control: 'conditions' }),
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    then: field(actionList, { label: 'Then', control: 'actions' }),
    else: field(actionList.optional(), { label: 'Otherwise', control: 'actions' }),
    priority: field(z.number().optional(), { label: 'Priority', unitless: 'A place in a row' }),
    repeat: field(z.enum(['once', 'always', 'cooldown']).optional(), { label: 'Repeat' }),
    cooldownTicks: field(z.int().positive().optional(), { label: 'Wait before the next time', unit: 'tick' }),
  })
  .superRefine((rule, check) => {
    const issue = (path: (string | number)[], message: string, fix: string): void =>
      check.addIssue({ code: 'custom', path, message, params: { fix } })
    checkFilter(rule.trigger, rule.filter, check)
    if (rule.repeat === 'cooldown' && rule.cooldownTicks === undefined)
      issue(['repeat'], 'needs a wait in ticks', 'Add "cooldownTicks" with the number of ticks to wait.')
    if (rule.repeat !== 'cooldown' && rule.cooldownTicks !== undefined)
      issue(['cooldownTicks'], 'only applies to a cooldown', 'Remove "cooldownTicks" or set "repeat" to "cooldown".')
    if (rule.then.length === 0) issue(['then'], 'has no actions', 'Add at least one action to "then".')
  })

/** Validates a rules resource. */
export const rulesSchema = z
  .strictObject({
    ...envelope('rules', 2, name),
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

// oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
export const nameParts = changeFields({ when: nameConditions, then: nameActions, else: nameActions })
export const rulesKind = kind({
  name: 'rules',
  format: 2,
  path: 'content/{id}.json',
  schema: rulesSchema,
  upgrades: { 1: changeFields({ rules: changeEach(nameParts) }) },
})

/** Describes an action invoked by a rule. */
export type RuleAction = z.infer<typeof ruleAction>
/** Pairs a trigger and conditions with actions. */
export type Rule = z.infer<typeof ruleSchema>
/** Stores a versioned collection of rules. */
export type RulesFile = z.infer<typeof rulesSchema>
/** What code may write: a condition and an action may leave their id out. */
export type WrittenRule = z.input<typeof ruleSchema>
export type WrittenAction = WrittenRule['then'][number]
