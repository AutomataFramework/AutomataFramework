import {
  type Path,
  actionList,
  changeEach,
  changeFields,
  readContent,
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
import { shot2D, shot3D, upgradeStep } from './camera.ts'
const name = z.string().min(1)
export const reservedStepPrefixes = ['camera.'] as const
export const frameworkStepParams: Readonly<Record<string, z.ZodType>> = cameraStepParams3D
export const actions = { 'sequences.start': z.strictObject({ id }), 'sequences.skip': z.strictObject({}) }
const stepLines = <Type extends string>(type: Type) => ({
  id: recordId,
  holdControls: field(z.boolean().optional(), { label: 'Hold controls' }),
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
    // Legacy camera calls report the exact bad coordinate through their own schema.
    params: field(z.union([z.record(z.string(), z.unknown()), z.json()]).optional(), { label: 'Settings' }),
  }),

  z.strictObject({ ...stepLines('checkpoint') }),
  z.strictObject({
    ...stepLines('camera2D'),
    shot: shot2D,
    ticks: field(z.int().nonnegative().optional(), { label: 'Length', unit: 'tick' }),
  }),
  z.strictObject({
    ...stepLines('camera3D'),
    shot: shot3D,
    ticks: field(z.int().nonnegative().optional(), { label: 'Length', unit: 'tick' }),
  }),
])
export type Leaf = z.output<typeof leafSchema>
type Group = { holdControls?: boolean | undefined } & (
  | { type: 'sequence'; sequence: string }
  | { type: 'block'; label?: string | undefined; skippable?: boolean | undefined; steps: SequenceStep[] }
  | {
      type: 'parallel'
      skippable?: boolean | undefined
      until?: z.output<typeof conditionList> | undefined
      maxTicks?: number | undefined
      lanes: { id: string; steps: SequenceStep[] }[]
    }
  | { type: 'if'; when: z.output<typeof conditionList>; then: SequenceStep[]; else?: SequenceStep[] | undefined }
)
export type SequenceStep = Leaf | ({ id: string } & Group)
const skip = field(z.boolean().optional(), { label: 'Can be skipped' })
const children = z
  .array(z.lazy((): z.ZodType<SequenceStep> => stepSchema))
  .min(1)
  .superRefine(uniqueIds)
const stepSchema: z.ZodType<SequenceStep> = z.discriminatedUnion('type', [
  ...leafSchema.options,
  z.strictObject({ ...stepLines('sequence'), sequence: field(id, { label: 'Sequence', reference: 'sequence' }) }),
  z.strictObject({
    ...stepLines('block'),
    label: field(name.optional(), { label: 'Label' }),
    skippable: skip,
    steps: children,
  }),
  z.strictObject({
    ...stepLines('if'),
    when: field(conditionList, { label: 'When', control: 'conditions' }),
    // oxlint-disable-next-line no-thenable -- step list
    then: children,
    else: children.optional(),
  }),
  z.strictObject({
    ...stepLines('parallel'),
    skippable: skip,
    until: field(conditionList.min(1).optional(), { label: 'Until', control: 'conditions' }),
    maxTicks: most,
    lanes: z
      .array(z.strictObject({ id: recordId, steps: children }))
      .min(1)
      .max(8)
      .superRefine(uniqueIds),
  }),
])
const triggerSchema = z.strictObject({
  id: recordId,
  event: field(name, { label: 'Event' }),
  filter: z
    .strictObject({
      who: field(name.optional(), { label: 'Who' }),
      target: field(name.optional(), { label: 'Target' }),
      effector: field(name.optional(), { label: 'Effector' }),
    })
    .optional(),
  when: field(conditionList.optional(), { label: 'When', control: 'conditions' }),
  // oxlint-disable-next-line no-thenable -- rule actions
  then: field(actionList.min(1), { label: 'Then', control: 'actions' }),
})
export const sequenceSchema = z
  .strictObject({
    ...envelope('sequence', 3, id),
    holdControls: field(z.boolean().default(true), { label: 'Hold controls' }),
    skippable: field(z.literal(true).optional(), { label: 'Can be skipped' }),
    paths: field(id.optional(), { label: 'Paths file', reference: 'paths' }),
    steps: z.array(stepSchema).min(1).superRefine(uniqueIds),
    triggers: z.array(triggerSchema).superRefine(uniqueIds).optional(),
  })
  .superRefine((file, check) => {
    for (const [index, trigger] of (file.triggers ?? []).entries()) {
      const key =
        trigger.event === 'interacted'
          ? 'effector'
          : ['effectorEntered', 'effectorLeft'].includes(trigger.event)
            ? 'target'
            : undefined
      if (key && trigger.filter?.[key])
        check.addIssue({
          code: 'custom',
          path: ['triggers', index, 'filter', key],
          message: 'The event "' + trigger.event + '" has no "' + key + '" to filter.',
          params: { sentence: true, fix: 'Remove "' + key + '" from the filter.' },
        })
    }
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
      }
      if (step.type === 'call') {
        const prefix = reservedStepPrefixes.find((value) => step.name.startsWith(value))
        if (Object.hasOwn(frameworkStepParams, step.name)) {
          const found = cameraStepProblem(frameworkStepParams[step.name]!, step.params === undefined ? {} : step.params)
          if (!found) issue('name', 'Use a camera3D step in format 3.', 'Move the camera settings to shot.')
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
  format: 3,
  path: 'content/{id}.json',
  schema: sequenceSchema,
  upgrades: { 1: changeFields({ steps: nameSteps }), 2: changeFields({ steps: changeEach(upgradeStep) }) },
  validateSet(files, registered) {
    const all = files.map((file) => sequenceSchema.parse(file))
    validateSequences(all, registered)
  },
  check(file, project) {
    const filePath = project.find('sequence', file.id) ?? file.id
    return problemsIn(file, (nameOfFile) => {
      const path = project.find('sequence', nameOfFile)
      return path ? (project.file(path) as Sequence | undefined) : undefined
    }).map((issue) => Object.assign(issue, { file: filePath }))
  },
  explain({ path, input }) {
    const row = input as { type?: string; steps?: { type: string }[] } | undefined
    const index = row?.steps?.findIndex((step) => step.type === 'together') ?? -1
    if (row?.type !== 'together' || index < 0) return
    return {
      path: [...path.slice(0, -1), 'steps', index, 'type'],
      message: 'A "together" is inside a "together".',
      fix: 'Put the inner steps in the outer one, or start a second sequence with "run".',
    }
  },
})

export type Sequence = z.output<typeof sequenceSchema>
type OldLeaf = z.input<typeof leafSchema>
export type SequenceFile = Omit<z.input<typeof sequenceSchema>, 'steps'> & {
  steps: (SequenceStep | OldLeaf | { type: 'together'; id?: string; steps: OldLeaf[] })[]
}
export function readSequence(file: SequenceFile): Sequence {
  const result = readContent(sequenceKind, file)
  if (!result.ok) {
    const issue = result.problems[0]!
    throw Error(issue.message + ' ' + issue.fix)
  }
  return result.value
}
export function* leaves(file: Pick<Sequence, 'steps'>, base: Path = []): Generator<{ step: Leaf; path: Path }> {
  for (const [index, step] of file.steps.entries()) {
    const path = [...base, 'steps', index]
    switch (step.type) {
      case 'block':
        yield* leaves(step, path)
        break
      case 'parallel':
        for (const [lane, row] of step.lanes.entries()) yield* leaves(row, [...path, 'lanes', lane])
        break
      case 'if':
        for (const key of ['then', 'else'] as const)
          for (const item of leaves({ steps: step[key] ?? [] }))
            yield { ...item, path: [...path, key, ...item.path.slice(1)] }
        break
      case 'sequence':
        break
      default:
        yield { step, path }
    }
  }
}
export function problemsIn(file: Sequence, find: (id: string) => Sequence | undefined) {
  const issues: { path: Path; message: string; fix: string }[] = []
  function walk(steps: SequenceStep[], depth: number, early: boolean, stack: string[], path: Path) {
    for (const [index, step] of steps.entries()) {
      const at = [...path, index]
      function report(message: string, fix: string) {
        issues.push({ path: [...at, 'type'], message, fix })
      }
      if (early && 'skippable' in step && step.skippable === false)
        report('A protected step is inside a parallel that can end early.', 'Put it after the parallel.')
      if (!['if', 'block', 'parallel', 'sequence'].includes(step.type)) continue
      if (depth >= 4) {
        report('Steps may nest only four levels deep.', 'Move this group up a level.')
        continue
      }
      if (step.type === 'sequence') {
        const next = find(step.sequence)
        if (stack.includes(step.sequence))
          report('Sequences call one another in a circle.', 'Remove the repeated sequence.')
        else if (!next) report('No sequence is named "' + step.sequence + '".', 'Use a listed sequence.')
        else walk(next.steps, depth + 1, early, [...stack, step.sequence], at)
      }
      if (step.type === 'block') walk(step.steps, depth + 1, early, stack, [...at, 'steps'])
      if (step.type === 'if')
        for (const side of ['then', 'else'] as const) walk(step[side] ?? [], depth + 1, early, stack, [...at, side])
      if (step.type === 'parallel')
        for (const [lane, row] of step.lanes.entries())
          walk(row.steps, depth + 1, early || !!(step.until || step.maxTicks), stack, [...at, 'lanes', lane, 'steps'])
    }
  }
  walk(file.steps, 0, false, [file.id], ['steps'])
  return issues
}
export function validateSequences(files: Sequence[], registered?: ReadonlyMap<string, { params: z.ZodType }>) {
  for (const file of files) {
    const issue = problemsIn(file, (key) => files.find((other) => other.id === key))[0]
    if (issue) throw Error(file.id + ': ' + issue.message + ' ' + issue.fix)
    if (registered)
      for (const { step } of leaves(file))
        if (step.type === 'call') {
          const definition = registered.get(step.name)
          if (!definition) throw Error('Unknown action "' + step.name + '".')
          definition.params.parse(step.params === undefined ? {} : step.params)
        }
  }
}
