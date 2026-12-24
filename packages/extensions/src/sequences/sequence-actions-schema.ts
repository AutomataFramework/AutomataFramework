import { ruleAction, ruleCondition, type Path } from '@automataframework/core'
import { z } from 'zod'
import { id } from '../lib/tab.ts'
import { cameraStepParams3D, cameraStepProblem } from './steps.ts'
const name = z.string().min(1)
export const reservedStepPrefixes = ['camera.'] as const
export const frameworkStepParams: Readonly<Record<string, z.ZodType>> = cameraStepParams3D
export const actions = { 'sequences.start': z.strictObject({ id }), 'sequences.skip': z.strictObject({}) }
const leafSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('move'), who: id, to: id }),
  z.strictObject({
    type: z.literal('say'),
    speaker: name.optional(),
    words: name.optional(),
    ticks: z.int().positive().optional(),
    talk: id.optional(),
    card: id.optional(),
  }),
  z.strictObject({ type: z.literal('wait'), ticks: z.int().positive() }),
  z.strictObject({
    type: z.literal('waitFor'),
    when: z.array(ruleCondition).min(1),
    ticks: z.int().positive().optional(),
  }),
  z.strictObject({ type: z.literal('give'), item: name, count: z.int().positive().optional() }),
  z.strictObject({
    type: z.literal('run'),
    // oxlint-disable-next-line no-thenable -- rule action list
    then: z.array(ruleAction).min(1),
  }),
  z.strictObject({ type: z.literal('call'), name, params: z.record(z.string(), z.unknown()).optional() }),
])
const branchSchema = z.preprocess((value, check) => {
  if (typeof value === 'object' && value && 'type' in value && value.type === 'together')
    check.addIssue({
      code: 'custom',
      path: ['type'],
      message: 'A "together" is inside a "together".',
      params: { sentence: true, fix: 'Put the inner steps in the outer one, or start a second sequence with "run".' },
    })
  return value
}, leafSchema)
const together = z.strictObject({ type: z.literal('together'), steps: z.array(branchSchema).min(2).max(4) })
export const sequenceSchema = z
  .strictObject({
    format: z.literal(1),
    id,
    kind: z.literal('sequence'),
    skippable: z.literal(true).optional(),
    paths: id.optional(),
    steps: z.array(z.discriminatedUnion('type', [leafSchema, together])).min(1),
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
export type SequenceFile = z.infer<typeof sequenceSchema>
export type Leaf = z.infer<typeof leafSchema>
export function* leaves(file: {
  steps: z.infer<typeof leafSchema | typeof together>[]
}): Generator<{ step: Leaf; path: Path }> {
  for (const [index, row] of file.steps.entries()) {
    if (row.type === 'together') {
      for (const [branch, step] of row.steps.entries()) yield { step, path: ['steps', index, 'steps', branch] }
    } else yield { step: row, path: ['steps', index] }
  }
}
