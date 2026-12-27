import { stencilTest, type StencilTest, envelope, field, kind, type Json } from '@automataframework/core'
import { surfaceMaterials } from './stock.ts'
import { z } from 'zod'
import { channels, checkSwatch, colourFields, hex, id, linear, type LinearColour } from './colour.ts'

const share = z.number().min(0).max(1)
const amount = z.number().nonnegative()
const roughness = { label: 'Roughness', unit: 'share' } as const
const normal = { label: 'Normal strength', unitless: 'Normal map scale' }
const emission = { label: 'Emission', unitless: 'Glow multiplier' }
const retroSchema = z.strictObject({
  texture: field(z.enum(Object.keys(surfaceMaterials)), { label: 'Texture' }),
  shine: field(amount, { label: 'Shine', unitless: 'Specular scale' }),
  tint: field(hex, { label: 'Tint', control: 'colour' }),
  linearTint: field(linear.optional(), { label: 'Exact tint', unitless: 'Linear RGB', control: 'vector3D' }),
})
const physicalSchema = z.strictObject({
  directOnly: field(z.boolean(), { label: 'Direct light only' }),
  calibration: field(z.boolean(), { label: 'Calibration' }),
  baked: field(z.string().min(1), { label: 'Baked light', reference: 'image' }),
  albedo: field(linear.optional(), { label: 'Albedo', unitless: 'Linear RGB', control: 'vector3D' }),
  emission: field(amount.optional(), emission),
  roughness: field(share.optional(), roughness),
  normalStrength: field(amount.optional(), normal),
  tile: field(z.enum(['brick', 'plaster', 'cobble', 'wood', 'iron', 'brass', 'slate', 'stone']).optional(), {
    label: 'Tile',
  }),
  referenceRoughness: field(share.optional(), { label: 'Tile roughness', unit: 'share' }),
})
const image = (label: string) => field(z.string().min(1).optional(), { label, control: 'asset', reference: 'image' })
const repeat = z.number().positive()
const shading = field(z.enum(['lit', 'unlit', 'raw']).optional(), { label: 'Shading' })
export const materialComponent = z.strictObject({
  material: field(id, { label: 'Material' }),
  shading,
  instanceUniforms: z
    .record(
      z.string(),
      field(z.union([z.number(), z.array(z.number())]), {
        label: 'Instance value',
        unitless: 'Defined by the shader',
      }),
    )
    .optional(),
})
/** Configures stencil tests and writes. */
export type StencilState = StencilTest & { readonly order?: number | undefined }
const stencil = stencilTest.extend({
  order: field(z.number().optional(), { label: 'Draw order', unitless: 'Lower draws first' }),
})
const schema = z.strictObject({
  stencil: stencil.optional(),
  shading,
  ...envelope('material3D', 1, id),
  ...colourFields,
  roughness: field(share, roughness),
  metallic: field(share, { label: 'Metallic', unit: 'share' }),
  emissive: field(hex, { label: 'Glow', control: 'colour' }),
  emissiveStrength: field(amount.optional(), emission),
  normalStrength: field(amount, normal),
  opacity: field(share, { label: 'Opacity', unit: 'share' }),
  repeat: field(z.tuple([repeat, repeat]), { label: 'Repeat', unitless: 'Tiles per metre', control: 'vector2D' }),
  tintMask: field(z.boolean().optional(), { label: 'Tint mask' }),
  maps: z.strictObject({
    colour: image('Colour'),
    normal: image('Normals'),
    roughness: image('Roughness'),
    metallic: image('Metallic'),
    emissive: image('Emission'),
    occlusion: image('Occlusion'),
  }),
  shader: field(id.optional(), { label: 'Shader', reference: 'shader' }),
  params: z.record(z.string(), field(z.json(), { label: 'Parameter', unitless: 'Defined by the shader' })).optional(),
  retro: retroSchema.partial().optional(),
  physical: physicalSchema.partial().optional(),
})

/** Controls the surface response under retro lighting. */
export type RetroMaterial = Omit<z.infer<typeof retroSchema>, 'linearTint'> & {
  linearTint?: LinearColour | undefined
}
/** Describes a surface for physically based shading. */
export type PhysicalMaterial = Omit<z.infer<typeof physicalSchema>, 'albedo'> & {
  albedo?: LinearColour | undefined
}
type Overrides<Value> = { [Key in keyof Value]?: Value[Key] | undefined }
/** Specifies how a surface is shaded. */
export type Material = Omit<
  z.infer<typeof schema>,
  'format' | 'kind' | 'uid' | 'id' | 'repeat' | 'linearColour' | 'params' | 'retro' | 'physical'
> & {
  readonly id: string
  linearColour?: LinearColour | undefined
  repeat: readonly [number, number]
  params?: Readonly<Record<string, Json>> | undefined
  /** @deprecated Preserves approved Vintage pictures until M4A.0. */
  retro?: Overrides<RetroMaterial> | undefined
  /** @deprecated Preserves approved Modern pictures until M4A.0. */
  physical?: Overrides<PhysicalMaterial> | undefined
}

/** Defines the material content kind. */
export const material = kind({
  name: 'material3D',
  format: 1,
  path: 'content/{id}.json',
  schema,
  check(value, project) {
    const file = project.find('material3D', value.id) ?? 'content/' + value.id + '.json'
    return [
      ...checkSwatch(file, ['colour'], value.colour, value.linearColour),
      ...checkSwatch(file, ['retro', 'tint'], value.retro?.tint, value.retro?.linearTint),
    ]
  },
})

export function baseColour(surface: Material, look: 'vintage' | 'modern') {
  const { retro, physical, colour, linearColour } = surface
  const common = linearColour ?? channels(colour)
  if (surface.maps.colour || surface.maps.normal || surface.maps.roughness) return common
  if (look === 'modern') return physical?.albedo ?? common
  return retro?.linearTint ?? (retro?.tint ? channels(retro.tint) : common)
}

export function glow(surface: Material) {
  return surface.emissive === '#000000' ? 0 : (surface.emissiveStrength ?? 1)
}
