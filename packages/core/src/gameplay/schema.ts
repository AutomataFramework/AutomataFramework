import { z } from 'zod'
import { field } from '../fields/field.ts'
import { recordId, uniqueIds } from '../fields/shapes.ts'
import { actionList, conditionList } from '../rule-content/schema.ts'

const name = z.string().min(1)
const vector2D = z.strictObject({ x: z.number(), y: z.number() })
const vector3D = vector2D.extend({ z: z.number() })
const size = z.number().positive()
const base = {
  id: recordId,
  effect: field(name, { label: 'Effect' }),
  strength: field(z.number(), { label: 'Strength', unit: 'newton' }),
  affects: field(z.array(z.enum(['bodies', 'springs', 'particles'])).readonly(), { label: 'Affects' }),
  enabled: field(z.boolean(), { label: 'Enabled' }),
  params: field(z.json().optional(), { label: 'Settings' }),
}
export const effector2D = z.strictObject({
  ...base,
  shape: z.union([
    z.strictObject({
      box: field(z.strictObject({ x: size, y: size }), { label: 'Size', control: 'vector2D', unit: 'pixel' }),
    }),
    z.strictObject({ circle: field(size, { label: 'Radius', unit: 'pixel' }) }),
  ]),
  direction2D: field(vector2D.optional(), { label: 'Direction', control: 'vector2D', unitless: 'Unit vector' }),
})
export const effector3D = z.strictObject({
  ...base,
  shape: z.union([
    z.strictObject({
      box: field(z.strictObject({ x: size, y: size, z: size }), { label: 'Size', control: 'vector3D', unit: 'metre' }),
    }),
    z.strictObject({ sphere: field(size, { label: 'Radius', unit: 'metre' }) }),
  ]),
  direction3D: field(vector3D.optional(), { label: 'Direction', control: 'vector3D', unitless: 'Unit vector' }),
})
/** Describes an area of influence in two dimensions. */
export type Effector2D = z.infer<typeof effector2D>
/** Describes an area of influence in three dimensions. */
export type Effector3D = z.infer<typeof effector3D>
/** Defines the boundary of a 2D effector. */
export type EffectorShape2D = Effector2D['shape']
/** Defines the volume of a 3D effector. */
export type EffectorShape3D = Effector3D['shape']

const interact = z.strictObject({
  reach: field(z.number().nonnegative(), { label: 'Reach', unitless: 'Pixels in 2D, metres in 3D' }),
  options: z
    .array(
      z.strictObject({
        id: recordId,
        label: field(name, { label: 'Words' }),
        when: field(conditionList.readonly().optional(), { label: 'When', control: 'conditions' }),
        holdTicks: field(z.int().nonnegative().optional(), { label: 'Hold', unit: 'tick' }),
        // oxlint-disable-next-line no-thenable -- a list of rule actions
        then: field(actionList.readonly(), { label: 'Actions', control: 'actions' }),
      }),
    )
    .min(1)
    .superRefine(uniqueIds)
    .readonly(),
})
/** Configures how a subject can interact. */
export type Interact = z.infer<typeof interact>
/** Defines interaction options and reach in pixels. */
export type Interact2D = Interact
/** Defines interaction options and reach in metres. */
export type Interact3D = Interact
/** Validates walkability or a positive traversal cost. */
export const navigation3D = field(z.union([z.enum(['walkable', 'blocked']), z.number().positive()]), {
  label: 'Navigation',
  unitless: 'Travel cost',
})
/** Groups gameplay component schemas for 2D scenes. */
export const gameplay2D = { effector2D, interact2D: interact }
/** Groups gameplay component schemas for 3D scenes. */
export const gameplay3D = { navigation3D, effector3D, interact3D: interact }
