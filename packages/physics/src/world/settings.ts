import { type ContentKind, contentValue, field, kind, fileUid } from '@automataframework/core'
import { z } from 'zod'
import { layerNames } from './layers.ts'

const layerName = z.string().min(1, { abort: true })
export const physicsSchema3D = z.strictObject({
  format: field(z.literal(2).default(2), { label: 'Format', control: 'hidden' }),
  id: field(z.string().min(1).default('physics'), { label: 'Id' }),
  uid: fileUid,
  kind: field(z.literal('physics3D').default('physics3D'), { label: 'Kind', control: 'hidden' }),
  gravity3D: field(z.strictObject({ x: z.number(), y: z.number(), z: z.number() }).optional(), {
    label: 'Gravity',
    unit: 'metrePerSecondSquared',
    control: 'vector3D',
  }),
  layers: field(
    z
      .array(layerName)
      .default(['world', 'props'])
      .refine((names) => names.length <= 16, 'Use at most 16 physics layers including world.')
      .refine((names) => names.includes('world'), 'Add "world" to the physics layers.')
      .refine((names) => new Set(names).size === names.length, 'Name each physics layer once.'),
    { label: 'Layers' },
  ),
})

/** Format 1 listed only the layers a game added. The framework's own came after them. */
function withOwnLayers(file: unknown) {
  const listed = z.array(layerName).safeParse((file as { layers?: unknown }).layers)
  return listed.success ? { ...(file as object), layers: layerNames(listed.data) } : file
}

const physicsKind3D: ContentKind<z.output<typeof physicsSchema3D>> = kind({
  name: 'physics3D',
  format: 2,
  path: 'config/{id}.json',
  schema: physicsSchema3D,
  upgrades: { 1: withOwnLayers },
})

export type PhysicsSettings3D = Omit<z.input<typeof physicsSchema3D>, 'format'> & { format?: 1 | 2 }
/** Settings written in code. Without a `format` line they are format 1, so only the game's own layers are listed. */
export function physics3D(data: unknown) {
  return contentValue(physicsKind3D, data)
}

export const physicsKinds3D = Object.freeze({ physics3D: physicsKind3D })
