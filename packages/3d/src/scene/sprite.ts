import { field } from '@automataframework/core'
import { z } from 'zod'
import { hex, id } from '../materials/colour.ts'

const share = z.number().min(0).max(1)
const layer = field(id, { label: 'Sorting layer' })
export const sortingLayers = z.array(layer).optional()
export const spriteComponent = z.strictObject({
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
  billboard: field(z.enum(['free', 'y', 'camera']).optional(), { label: 'Facing' }),
  sortingLayer: layer.optional(),
})
