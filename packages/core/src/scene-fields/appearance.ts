import { z } from 'zod'
import { field } from '../fields/field.ts'
import { recordId } from '../fields/shapes.ts'

export const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
export const hex = z.string().regex(/^#[\da-fA-F]{6}$/)
const channel = z.number().nonnegative()
export const linear = z.tuple([channel, channel, channel])
export const colourFields = {
  colour: field(hex, { label: 'Colour', control: 'colour' }),
  linearColour: field(linear.optional(), { label: 'Exact colour', unitless: 'Linear RGB', control: 'vector3D' }),
}

const positive = z.number().positive()
const strength = field(z.number().nonnegative(), { label: 'Strength', unitless: 'Retro light gain' })
const common = {
  id: recordId,
  ...colourFields,
  shadow: field(z.boolean().optional(), { label: 'Cast shadows' }),
  flicker: z
    .strictObject({
      amount: field(z.number().nonnegative(), { label: 'Amount', unit: 'share' }),
      speed: field(z.number().nonnegative(), { label: 'Speed', unit: 'hertz' }),
      seed: field(z.number().optional(), { label: 'Phase', unitless: 'Radians' }),
    })
    .optional(),
  lamp: field(z.enum(['exterior', 'interior']).optional(), { label: 'Lamp gain' }),
}
const vector = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const direction3D = field(vector, { label: 'Direction', control: 'vector3D', unitless: 'Light axis' })
const lamp = {
  ...common,
  position3D: field(vector, { label: 'Position', control: 'vector3D', unit: 'metre' }),
  lumens: field(z.number().nonnegative(), { label: 'Flux', unit: 'lumen' }),
  range: field(positive, { label: 'Range', unit: 'metre' }),
  retro: z.strictObject({ strength, radius: field(positive, { label: 'Radius', unit: 'metre' }) }).optional(),
}
const cosine = z.number().min(-1).max(1)
const type = <Name extends string>(name: Name) => field(z.literal(name), { label: 'Light type' })
export const lightSchema3D = z.discriminatedUnion('type', [
  z.strictObject({ type: type('point'), ...lamp }),
  z.strictObject({
    type: type('spot'),
    ...lamp,
    direction3D,
    cone: z
      .strictObject({
        inner: field(cosine, { label: 'Inner cone', unitless: 'Half-angle cosine' }),
        outer: field(cosine, { label: 'Outer cone', unitless: 'Half-angle cosine' }),
      })
      .refine(({ inner, outer }) => inner >= outer, 'The inner cosine must be at least the outer cosine.'),
  }),
  z.strictObject({
    type: type('area'),
    ...lamp,
    direction3D,
    size: z.strictObject({
      width: field(positive, { label: 'Width', unit: 'metre' }),
      height: field(positive, { label: 'Height', unit: 'metre' }),
    }),
  }),
  z.strictObject({
    type: type('sun'),
    ...common,
    direction3D,
    lux: field(z.number().nonnegative(), { label: 'Illuminance', unit: 'lux' }),
    kelvin: field(positive.optional(), { label: 'Temperature', unit: 'kelvin' }),
    ambient: field(z.number().min(0).max(1).optional(), { label: 'Sky', unit: 'share' }),
    sunKey: field(z.string().min(1).optional(), { label: 'Baked sun key' }),
    shadowRadius: field(positive.optional(), { label: 'Shadow radius', unit: 'metre' }),
    retro: z.strictObject({ strength }).optional(),
  }),
])

const share = z.number().min(0).max(1)
export const sprite = z.strictObject({
  picture: field(id, { label: 'Picture', reference: 'image', control: 'asset' }),
  frame: field(z.number().int().optional(), { label: 'Atlas frame', unitless: 'Frame index starting at zero' }),
  pivot: field(z.tuple([share, share]).optional(), { label: 'Pivot', unit: 'share', control: 'vector2D' }),
  flipX: field(z.boolean().optional(), { label: 'Flip horizontally' }),
  flipY: field(z.boolean().optional(), { label: 'Flip vertically' }),
  colour: field(hex.optional(), { label: 'Tint', control: 'colour' }),
  alpha: field(share.optional(), { label: 'Opacity', unit: 'share' }),
  pixelsPerUnit: field(z.number().positive().optional(), {
    label: 'Picture density',
    unitless: 'Picture pixels per metre',
  }),
  filter: field(z.enum(['nearest', 'linear']).optional(), { label: 'Texture filter' }),
  cutout: field(share.optional(), { label: 'Cutout threshold', unit: 'share' }),
  order: field(z.number().optional(), { label: 'Draw order', unitless: 'Lower values draw first' }),
  shading: field(z.enum(['lit', 'unlit', 'raw']).optional(), { label: 'Shading' }),
  material: field(id.optional(), { label: 'Material', reference: 'material3D' }),
  shader: field(id.optional(), { label: 'Shader', reference: 'shader' }),
  params: z
    .record(z.string(), field(z.json(), { label: 'Shader parameter', unitless: 'Defined by the shader' }))
    .optional(),
  normalMap: field(id.optional(), { label: 'Normals', reference: 'image', control: 'asset' }),
  castsShadow: field(z.boolean().optional(), { label: 'Cast a shadow' }),
  owner: field(z.number().int().min(0).max(65535).optional(), { label: 'Owner', unitless: 'Picking identifier' }),
  scale: field(z.number().optional(), { label: 'Scale', unitless: 'Multiplier of the picture size' }),
})
