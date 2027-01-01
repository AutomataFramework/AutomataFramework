import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, uniqueIds } from '../fields/shapes.ts'
import type { PipelineManifest } from './types.ts'
import { kind } from '../kinds/kind.ts'

const choice = z.object({
  features: z.array(field(z.string(), { label: 'Feature' })).optional(),
  parameters: z
    .record(
      z.string(),
      z.union([
        field(z.number(), { label: 'Value', unitless: 'Shader constant' }),
        field(z.boolean(), { label: 'Enabled' }),
      ]),
    )
    .optional(),
})

const stencilChange = z.enum(['keep', 'zero', 'replace', 'invert', 'increment', 'decrement'])
const stencilByte = z.int().min(0).max(255)
/** Validates stencil test settings. */
export const stencilTest = z.strictObject({
  reference: field(stencilByte, { label: 'Reference', unitless: 'Stencil byte' }),
  compare: field(
    z.enum(['always', 'never', 'equal', 'notEqual', 'less', 'lessEqual', 'greater', 'greaterEqual']).optional(),
    { label: 'Comparison' },
  ),
  pass: field(stencilChange.optional(), { label: 'On pass' }),
  fail: field(stencilChange.optional(), { label: 'On failure' }),
  depthFail: field(stencilChange.optional(), { label: 'On depth failure' }),
  readMask: field(stencilByte.optional(), { label: 'Read mask', unitless: 'Stencil bits' }),
  writeMask: field(stencilByte.optional(), { label: 'Write mask', unitless: 'Stencil bits' }),
})
const state = z.object({
  stencil: stencilTest.omit({ reference: true }).optional(),
  blend: field(z.enum(['none', 'over', 'premultiplied', 'add']).optional(), { label: 'Blend' }),
  cull: field(z.enum(['none', 'back', 'front']).optional(), { label: 'Hidden side' }),
  depth: z
    .object({
      test: field(z.union([z.boolean(), z.enum(['farther', 'always'])]), { label: 'Test depth' }),
      write: field(z.boolean(), { label: 'Write depth' }),
    })
    .optional(),
})

const target = z.enum([
  'rgba8unorm',
  'rgba16float',
  'rg16float',
  'rgba32float',
  'depth24plus',
  'depth32float',
  'depth24plus-stencil8',
])
const geometry = z.enum(['screen', 'sprite2D', 'card', 'mesh', 'skinned', 'splat', 'skinnedSplat', 'instances'])
const entry = z.object({
  id: field(z.string().min(1), { label: 'Pipeline key' }),
  source: field(z.string().min(1), { label: 'Shader' }),
  choice: choice.optional(),
  state: state.optional(),
  targets: z.array(field(target, { label: 'Target format' })),
  geometry: field(geometry, { label: 'Geometry' }),
})

export const pipelines = kind<PipelineManifest>({
  name: 'pipelines',
  format: 1,
  path: 'config/pipelines.json',
  schema: z.object({
    ...envelope('pipelines', 1, z.string().min(1)),
    entries: z.array(entry).superRefine(uniqueIds),
  }) as z.ZodType<PipelineManifest>,
})
