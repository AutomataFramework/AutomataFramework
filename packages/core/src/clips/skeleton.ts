import type { DeepReadonly } from '../content-set/snapshot.ts'
import { kind } from '../kinds/kind.ts'
import { check, id, parameters, layer3D } from './animation.ts'
import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'

const name = z.string().min(1)
const coordinate = (label: string) => ({ label, unitless: 'In parameter units' })
const point = z.strictObject({
  id: recordId,
  clip: field(name, { label: 'Clip', reference: 'clip3D' }),
  x: field(z.number(), coordinate('X')),
  y: field(z.number().optional(), coordinate('Y')),
})
const space = z.strictObject({
  id: recordId,
  x: field(name, { label: 'X parameter' }),
  y: field(name.optional(), { label: 'Y parameter' }),
  points: z.array(point).min(1).superRefine(uniqueIds),
  sync: field(z.boolean().optional(), { label: 'Synchronize phase' }),
})
/** Places animation samples in a space for weighted blending. */
export type BlendSpace = Omit<z.infer<typeof space>, 'points'> & { points: readonly z.infer<typeof point>[] }

const vector = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const target = z.union([
  z.strictObject({ subject: field(name, { label: 'Subject' }) }),
  z.strictObject({ socket: field(name, { label: 'Socket' }) }),
  z.strictObject({ position3D: field(vector, { label: 'Position', control: 'vector3D', unit: 'metre' }) }),
])
/** Identifies the target of a skeleton modifier. */
export type ModifierTarget = z.infer<typeof target>
const share = z.union([z.number().min(0).max(1), name])
const joint = field(name, { label: 'Joint' })
const chain = { root: field(name, { label: 'Root' }), tip: field(name, { label: 'Tip' }) }
const joints = field(z.array(name).min(1).readonly(), { label: 'Joints' })
const base = { id: recordId, weight: field(share.optional(), { label: 'Weight or parameter', unit: 'share' }) }
const type = <Name extends string>(value: Name) => field(z.literal(value), { label: 'Type' })
const maxDegrees = field(z.number().nonnegative().optional(), { label: 'Maximum turn', unit: 'degree' })
const modifier = z.discriminatedUnion('type', [
  z.strictObject({
    ...base,
    type: type('lookAt'),
    joint,
    target,
    maxDegrees,
  }),
  z.strictObject({
    ...base,
    type: type('aim'),
    joint,
    target,
    maxDegrees,
    axis3D: field(vector.optional(), { label: 'Axis', control: 'vector3D', unitless: 'Direction' }),
  }),
  z.strictObject({
    ...base,
    type: type('twoBoneIK'),
    ...chain,
    middle: field(name, { label: 'Middle' }),
    target,
    pole: target.optional(),
  }),
  z.strictObject({
    ...base,
    type: type('fabrikIK'),
    ...chain,
    target,
    iterations: field(z.int().positive().optional(), { label: 'Iterations', unit: 'count' }),
  }),
  z.strictObject({
    ...base,
    type: type('splineIK'),
    ...chain,
    path: field(name, { label: 'Path', reference: 'path3D' }),
  }),
  z.strictObject({
    ...base,
    type: type('springBone'),
    joints,
    stiffness: field(z.number().nonnegative(), { label: 'Stiffness', unitless: 'Spring strength' }),
    damping: field(z.number().nonnegative(), { label: 'Damping', unitless: 'Resistance' }),
    gravity: field(z.number().optional(), { label: 'Gravity', unitless: 'Gravity multiplier' }),
  }),
  z.strictObject({
    ...base,
    type: type('boneConstraint'),
    joint,
    source: field(name, { label: 'Source joint' }),
    copy: field(
      z
        .array(z.enum(['position', 'rotation', 'scale']))
        .min(1)
        .readonly(),
      { label: 'Copy' },
    ),
  }),
  z.strictObject({ ...base, type: type('retarget'), from: field(name, { label: 'Source figure or model' }) }),
  z.strictObject({
    ...base,
    type: type('physicalBone'),
    joints,
    blend: field(share, { label: 'Blend or parameter', unit: 'share' }),
  }),
])
/** Describes a procedural adjustment to a skeletal pose. */
export type SkeletonModifier = z.infer<typeof modifier>
const skeleton = {
  blendSpaces: z.array(space).superRefine(uniqueIds).optional(),
  modifiers: z.array(modifier).superRefine(uniqueIds).optional(),
}
const schema3D = z
  .strictObject({
    ...envelope('animation3D', 1, id),
    ...skeleton,
    parameters,
    layers: z.array(layer3D()).min(1).superRefine(uniqueIds),
  })
  .superRefine(check)
/** Defines a state machine for skeletal animation. */
export type AnimationFile3D = DeepReadonly<z.infer<typeof schema3D>>
/** Validates 3D animation state machines. */
export const animation3D = kind<AnimationFile3D>({
  name: 'animation3D',
  format: 1,
  path: 'content/{id}.json',
  schema: schema3D.superRefine(({ parameters: declared, blendSpaces, modifiers }, context) => {
    function number(value: unknown, path: (string | number)[]) {
      if (typeof value === 'string' && declared[value] !== 'number')
        context.addIssue({ code: 'custom', path, message: 'Choose a number parameter.' })
    }
    blendSpaces?.forEach(({ x, y }, index) => {
      number(x, ['blendSpaces', index, 'x'])
      number(y, ['blendSpaces', index, 'y'])
    })
    modifiers?.forEach((item, index) => {
      number(item.weight, ['modifiers', index, 'weight'])
      if (item.type === 'physicalBone') number(item.blend, ['modifiers', index, 'blend'])
    })
  }),
  moreReferences({ layers, blendSpaces }) {
    const reserved = blendSpaces?.map((entry) => entry.id) ?? []
    return layers.flatMap((one, index) =>
      one.states.flatMap(({ clip }, row) =>
        reserved.includes(clip)
          ? []
          : [
              {
                kind: 'clip3D',
                id: clip,
                path: ['layers', index, 'states', row, 'clip'],
                reserved,
              },
            ],
      ),
    )
  },
})
