import {
  type Path,
  actionList,
  changeFields,
  conditionList,
  envelope,
  field,
  kind,
  nameActions,
  nameConditions,
  recordId,
  uniqueIds,
  withIds,
} from '@automataframework/core'
import { z } from 'zod'
import { id } from '../lib/tab.ts'
import { cameraStepParams3D, cameraStepProblem } from './steps.ts'
const name = z.string().min(1)
export const reservedStepPrefixes = ['camera.'] as const
export const frameworkStepParams: Readonly<Record<string, z.ZodType>> = cameraStepParams3D
export const actions = { 'sequences.start': z.strictObject({ id }), 'sequences.skip': z.strictObject({}) }
const stepLines = <Type extends string>(type: Type) => ({
  id: recordId,
  type: field(z.literal(type), { label: 'Type' }),
})
const most = field(z.int().positive().optional(), { label: 'At most', unit: 'tick' })
const leafSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...stepLines('move'), who: field(id, { label: 'Who' }), to: field(id, { label: 'To place' }) }),
  z.strictObject({
    ...stepLines('say'),
    speaker: field(name.optional(), { label: 'Speaker', control: 'words' }),
    words: field(name.optional(), { label: 'Words', control: 'words' }),
    ticks: field(z.int().positive().optional(), { label: 'Length', unit: 'tick' }),
    talk: field(id.optional(), { label: 'Dialogue file', reference: 'dialogue' }),
    card: field(id.optional(), { label: 'Card' }),
  }),
  z.strictObject({ ...stepLines('wait'), ticks: field(z.int().positive(), { label: 'Length', unit: 'tick' }) }),
  z.strictObject({
    ...stepLines('waitFor'),
    when: field(conditionList.min(1), { label: 'Until', control: 'conditions' }),
    ticks: most,
  }),
  z.strictObject({
    ...stepLines('give'),
    item: field(name, { label: 'Item' }),
    count: field(z.int().positive().optional(), { label: 'Count', unit: 'count' }),
  }),
  z.strictObject({
    ...stepLines('run'),
    // oxlint-disable-next-line no-thenable -- rule action list
    then: field(actionList.min(1), { label: 'Then', control: 'actions' }),
  }),
  z.strictObject({
    ...stepLines('call'),
    name: field(name, { label: 'Step of the game' }),
    params: field(z.record(z.string(), z.unknown()).optional(), { label: 'Settings' }),
  }),
])
const together = z.strictObject({
  ...stepLines('together'),
  steps: z.array(leafSchema).min(2).max(4).superRefine(uniqueIds),
})
export const sequenceSchema = z
  .strictObject({
    ...envelope('sequence', 2, id),
    skippable: field(z.literal(true).optional(), { label: 'Can be skipped' }),
    paths: field(id.optional(), { label: 'Paths file', reference: 'paths' }),
    steps: z
      .array(z.discriminatedUnion('type', [leafSchema, together]))
      .min(1)
      .superRefine(uniqueIds),
  })
  .superRefine((file, check) => {
    for (const { step, path } of leaves(file)) {
      const issue = (key: string, message: string, fix: string) =>
        check.addIssue({ code: 'custom', path: [...path, key], message, params: { sentence: true, fix } })
      if (step.type === 'move' && !file.paths)
        issue('type', 'A "move" step needs the file to name its paths.', 'Add "paths" with the id of a paths file.')
      if (step.type === 'say') {
        if (step.words && step.card)
          issue(
            'card',
            'The step says both "words" and "card".',
            'Keep one: "words" for a spoken line, "card" for a talk in the box.',
          )
        else if (!step.words && !step.card)
          issue('type', 'The step has nothing to say.', 'Add "words" or a "card" and its "talk".')
        else if (step.card && !step.talk)
          issue('card', 'The card needs a dialogue file.', 'Add "talk" with its file id.')
        else if (step.card && file.skippable)
          issue(
            'card',
            'This sequence is "skippable" and opens a talk, which cannot be skipped for the player.',
            'Take "skippable" out, or say the line with "words".',
          )
      }
      if (step.type === 'call') {
        const prefix = reservedStepPrefixes.find((value) => step.name.startsWith(value))
        if (Object.hasOwn(frameworkStepParams, step.name)) {
          const found = cameraStepProblem(frameworkStepParams[step.name]!, step.params ?? {})
          if (found)
            check.addIssue({
              code: 'custom',
              path: [...path, 'params', ...found.path],
              message: found.message,
              params: { sentence: true, fix: found.fix },
            })
        } else if (prefix)
          issue(
            'name',
            `The step calls "${step.name}". Steps that start with "${prefix}" are the framework's, and it has none by that name.`,
            'Use a step the game registers, under a name of its own.',
          )
      }
    }
  })
// oxlint-disable-next-line no-thenable -- rule action list
const nameParts = changeFields({ when: nameConditions, then: nameActions })
const nameSteps = withIds('step', (one) => changeFields({ steps: withIds('step', nameParts) })(nameParts(one)))
export const sequenceKind = kind({
  name: 'sequence',
  format: 2,
  path: 'content/{id}.json',
  schema: sequenceSchema,
  upgrades: { 1: changeFields({ steps: nameSteps }) },
  explain({ path, input }) {
    const [, , inner, , last] = path
    if (inner !== 'steps' || last !== 'type' || (input as { type?: unknown } | undefined)?.type !== 'together')
      return undefined
    return {
      message: 'A "together" is inside a "together".',
      fix: 'Put the inner steps in the outer one, or start a second sequence with "run".',
    }
  },
})
/** A sequence as code may write it, with or without the ids of its steps. */
export type SequenceFile = z.input<typeof sequenceSchema>
export type Leaf = z.input<typeof leafSchema>
export function* leaves(file: {
  steps: z.input<typeof leafSchema | typeof together>[]
}): Generator<{ step: Leaf; path: Path }> {
  for (const [index, row] of file.steps.entries()) {
    if (row.type === 'together') {
      for (const [branch, step] of row.steps.entries()) yield { step, path: ['steps', index, 'steps', branch] }
    } else yield { step: row, path: ['steps', index] }
  }
}
