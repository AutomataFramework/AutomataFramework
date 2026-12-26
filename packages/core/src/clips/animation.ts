import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'
import { kind } from '../kinds/kind.ts'
import type { DeepReadonly } from '../content-set/snapshot.ts'

const name = z.string().min(1)
const parameter = field(name, { label: 'Parameter' })
const comparison = z.strictObject({
  parameter,
  is: field(z.enum(['==', '!=', '>', '>=', '<', '<=']), { label: 'Comparison' }),
  value: field(z.union([z.number(), z.boolean()]), { label: 'Value', unitless: 'In the units of the parameter' }),
})
const transition = z.strictObject({
  id: recordId,
  from: field(name, { label: 'From' }),
  to: field(name, { label: 'To' }),
  when: field(z.array(comparison), { label: 'Parameter comparisons', control: 'comparisons' }),
  afterEnd: field(z.boolean().optional(), { label: 'Wait for end' }),
})
const state = z.strictObject({
  id: recordId,
  speed: field(z.number().nonnegative().optional(), { label: 'Speed', unitless: 'Playback multiplier' }),
  speedFrom: field(name.optional(), { label: 'Speed parameter' }),
  loop: field(z.boolean().optional(), { label: 'Loop' }),
})
const layer = z.strictObject({
  id: recordId,
  start: field(name, { label: 'Initial state' }),
  states: z
    .array(state.extend({ clip: field(name, { label: 'Clip', reference: 'clip2D' }) }))
    .min(1)
    .superRefine(uniqueIds),
  transitions: z.array(transition).superRefine(uniqueIds),
})
const layer3D = layer.extend({
  states: z
    .array(state.extend({ clip: field(name, { label: 'Clip', reference: 'clip3D' }) }))
    .min(1)
    .superRefine(uniqueIds),
  joints: field(z.array(name).optional(), { label: 'Joints' }),
  transitions: z
    .array(
      transition.extend({
        blendTicks: field(z.int().nonnegative().optional(), { label: 'Blend duration', unit: 'tick' }),
      }),
    )
    .superRefine(uniqueIds),
})
const parameters = z.record(name, field(z.enum(['number', 'boolean', 'trigger']), { label: 'Parameter type' }))
export type AnimationParameters = Readonly<z.infer<typeof parameters>>
export type AnimationLayer = DeepReadonly<Omit<z.infer<typeof layer3D>, 'joints'>>

function check(file: { parameters: AnimationParameters; layers: readonly AnimationLayer[] }, context: z.RefinementCtx) {
  for (const [index, one] of file.layers.entries()) {
    const ids = new Set(one.states.map((item) => item.id))
    const problem = (path: (string | number)[], message: string) =>
      context.addIssue({ code: 'custom', path: ['layers', index, ...path], message })
    if (!ids.has(one.start)) problem(['start'], 'Choose a state in this layer.')
    one.states.forEach(({ speedFrom }, at) => {
      if (speedFrom && file.parameters[speedFrom] !== 'number')
        problem(['states', at, 'speedFrom'], 'Choose a number parameter.')
    })
    one.transitions.forEach(({ from, to, when }, at) => {
      const path = ['transitions', at]
      if (from !== '*' && !ids.has(from)) problem([...path, 'from'], 'Choose a state or *.')
      if (!ids.has(to)) problem([...path, 'to'], 'Choose a state in this layer.')
      when.forEach((test, row) => {
        const type = file.parameters[test.parameter]
        if (
          !Object.hasOwn(file.parameters, test.parameter) ||
          (type === 'number'
            ? typeof test.value !== 'number'
            : typeof test.value !== 'boolean' || !['==', '!='].includes(test.is))
        )
          problem([...path, 'when', row], 'Compare a declared parameter with a value of the same type.')
      })
    })
  }
}
const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const schema2D = z
  .strictObject({ ...envelope('animation2D', 1, id), parameters, layers: z.array(layer).min(1).superRefine(uniqueIds) })
  .superRefine(check)
const schema3D = z
  .strictObject({
    ...envelope('animation3D', 1, id),
    parameters,
    layers: z.array(layer3D).min(1).superRefine(uniqueIds),
  })
  .superRefine(check)
export type AnimationFile2D = DeepReadonly<z.infer<typeof schema2D>>
export type AnimationFile3D = DeepReadonly<z.infer<typeof schema3D>>
export const animation2D = kind<AnimationFile2D>({
  name: 'animation2D',
  format: 1,
  path: 'content/{id}.json',
  schema: schema2D,
})
export const animation3D = kind<AnimationFile3D>({
  name: 'animation3D',
  format: 1,
  path: 'content/{id}.json',
  schema: schema3D,
})
