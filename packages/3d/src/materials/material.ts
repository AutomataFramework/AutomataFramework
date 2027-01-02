import { stencilTest, type StencilTest, envelope, field, kind, type Json } from '@automataframework/core'
import { z } from 'zod'
import { channels, checkSwatch, colourFields, hex, id, type LinearColour } from './colour.ts'

const share = z.number().min(0).max(1)
const amount = z.number().nonnegative()
const roughness = { label: 'Roughness', unit: 'share' } as const
const normal = { label: 'Normal strength', unitless: 'Normal map scale' }
const emission = { label: 'Emission', unitless: 'Glow multiplier' }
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
const parallax = z.strictObject({
  scale: field(z.number().positive().max(1), { label: 'Height scale', unit: 'metre' }),
  steps: field(z.int().min(1).max(64), { label: 'Steps', unitless: 'Height samples' }),
})
export const lobeNames = ['coat', 'sheen', 'anisotropy', 'iridescence', 'subsurface', 'transmission'] as const
const weight = (label: string) => field(share.optional(), { label, unit: 'share' })
const layer = z.strictObject({
  id: field(id, { label: 'Layer ID' }),
  material: field(id, { label: 'Layer material', reference: 'material3D', control: 'reference' }),
  mask: field(
    z.union([
      z.enum(['vertex', 'height', 'slope']),
      z.strictObject({ map: field(id, { label: 'Mask map', control: 'asset', reference: 'image' }) }),
    ]),
    { label: 'Layer mask' },
  ),
})
const fields = z.strictObject({
  nextPass: field(id.optional(), { label: 'Draw again with', reference: 'material3D', control: 'reference' }),
  grow: field(z.number().min(0).max(0.25).default(0), { label: 'Grow', unit: 'metre' }),
  depth: field(
    z
      .strictObject({
        test: field(z.enum(['nearer', 'farther', 'always']).default('nearer'), { label: 'Depth test' }),
        write: field(z.boolean().default(true), { label: 'Write depth' }),
      })
      .optional(),
    { label: 'Depth' },
  ),
  faces: field(z.enum(['front', 'back', 'both']).default('front'), { label: 'Faces' }),
  stencil: stencil.optional(),
  overlay: field(
    z
      .strictObject({
        blend: field(z.enum(['none', 'add']).default('none'), { label: 'Blend' }),
        strengthSlot: field(z.int().min(0).max(15).optional(), {
          label: 'Strength slot',
          unitless: 'Instance uniform index',
        }),
        fresnel: field(z.boolean().default(false), { label: 'Fresnel rim' }),
      })
      .optional(),
    { label: 'Flat colour overlay' },
  ),
  afterFinish: field(z.boolean().optional(), { label: 'Draw after the finish' }),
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
  vertexColour: field(z.enum(['off', 'tint', 'light']).optional(), { label: 'Vertex colour' }),
  tintMask: field(z.boolean().optional(), { label: 'Tint mask' }),
  layers: z.array(layer).max(3).optional(),
  weather: z.strictObject({ wear: weight('Wear'), dirt: weight('Dirt'), growth: weight('Growth') }).optional(),
  coat: weight('Clear coat'),
  sheen: weight('Sheen'),
  anisotropy: weight('Anisotropy'),
  iridescence: weight('Iridescence'),
  subsurface: weight('Subsurface scattering'),
  transmission: weight('Transmission'),
  parallax: parallax.optional(),
  detailSize: field(repeat.optional(), { label: 'Detail size', unit: 'metre' }),
  projection: field(z.enum(['uv', 'triplanar']).default('uv'), { label: 'Projection' }),
  tiling: field(z.enum(['plain', 'broken']).default('plain'), { label: 'Tiling' }),
  maps: z.strictObject({
    height: image('Height'),
    detail: image('Detail'),
    colour: image('Colour'),
    normal: image('Normals'),
    roughness: image('Roughness'),
    metallic: image('Metallic'),
    emissive: image('Emission'),
    occlusion: image('Occlusion'),
  }),
  shader: field(id.optional(), { label: 'Shader', reference: 'shader' }),
  params: z.record(z.string(), field(z.json(), { label: 'Parameter', unitless: 'Defined by the shader' })).optional(),
})
const schema = fields.refine((value) => !value.parallax || value.maps.height !== undefined, {
  path: ['maps', 'height'],
  message: 'Parallax requires a height map.',
})

/** Specifies how a surface is shaded. */
export type Material = Omit<
  z.infer<typeof schema>,
  'format' | 'kind' | 'uid' | 'id' | 'repeat' | 'linearColour' | 'params' | 'grow' | 'faces' | 'projection' | 'tiling'
> & {
  projection?: 'uv' | 'triplanar' | undefined
  tiling?: 'plain' | 'broken' | undefined
  grow?: number | undefined
  faces?: 'front' | 'back' | 'both' | undefined
  readonly id: string
  linearColour?: LinearColour | undefined
  repeat: readonly [number, number]
  params?: Readonly<Record<string, Json>> | undefined
}

export function hasPass(file: Material) {
  return !!(file.grow || file.depth || file.overlay || (file.faces && file.faces !== 'front'))
}

/** Defines the material content kind. */
export const material = kind({
  name: 'material3D',
  format: 1,
  path: 'content/{id}.json',
  schema,
  check(value, project) {
    const file = project.find('material3D', value.id) ?? 'content/' + value.id + '.json'
    return checkSwatch(file, ['colour'], value.colour, value.linearColour)
  },
})

export function baseColour(surface: Material) {
  return surface.linearColour ?? channels(surface.colour)
}

export function glow(surface: Material) {
  return surface.emissive === '#000000' ? 0 : (surface.emissiveStrength ?? 1)
}
