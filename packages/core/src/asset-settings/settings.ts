import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope } from '../fields/shapes.ts'
import { kind } from '../kinds/kind.ts'

const count = (label: string) => field(z.int().nonnegative().optional(), { label, unit: 'count' })
const distance = (label: string) => field(z.number().positive().optional(), { label, unit: 'metre' })

/** Only authoring tools instantiate this schema. Games never register it. */
export function assetSettingsKind() {
  const name = z.string().min(1)
  const digest = z.string().regex(/^[a-f0-9]{64}$/)
  const pixels = z.strictObject({
    maxColours: field(z.int().positive(), { label: 'Maximum colours', unit: 'count' }),
    palette: field(name.optional(), { label: 'Palette', reference: 'palette' }),
    cell: field(z.number().min(1).optional(), { label: 'Original cell size', unit: 'pixel' }),
    origin: field(z.enum(['hand', 'ai', 'photo', 'unknown']), { label: 'Origin' }),
    rawSha256: field(digest.optional(), { label: 'Original SHA-256' }),
    originSign: field(name.optional(), { label: 'Origin evidence' }),
  })
  const mesh = z.strictObject({
    hidden: field(z.boolean().optional(), { label: 'Hidden' }),
    collider: field(z.enum(['none', 'box', 'hull', 'mesh']).optional(), { label: 'Collider' }),
    tags: field(z.array(name).optional(), { label: 'Tags' }),
  })
  const schema = z.strictObject({
    ...envelope('assetSettings', 1, z.string().regex(/^[\w-]+$/)),
    sha256: field(digest.optional(), { label: 'First source SHA-256' }),
    class: field(name.optional(), { label: 'Asset class' }),
    pixelArt: pixels.optional(),
    images: z.record(name, z.strictObject({ pixelArt: pixels.optional() })).optional(),
    up: field(z.enum(['y', 'z']).optional(), { label: 'Up axis' }),
    units: field(z.enum(['cm', 'm']).optional(), { label: 'Source units' }),
    height: distance('Height'),
    longest: distance('Longest side'),
    scale: field(z.number().positive().optional(), { label: 'Scale', unitless: 'Source multiplier' }),
    pivot3D: field(z.strictObject({ x: z.number(), y: z.number(), z: z.number() }).optional(), {
      label: 'Pivot',
      control: 'vector3D',
      unit: 'metre',
    }),
    camera: field(z.enum(['world', 'props']).optional(), { label: 'Camera layer' }),
    materials: z
      .record(name, z.strictObject({ material: field(name, { label: 'Material', reference: 'material3D' }) }))
      .optional(),
    meshes: z.record(name, mesh).optional(),
    clips: z.record(name, z.strictObject({ clip: field(name, { label: 'Clip', reference: 'clip3D' }) })).optional(),
    boneMap: z.record(name, field(name, { label: 'Joint' })).optional(),
    levels: z.strictObject({ near: count('Near triangles'), middle: count('Middle triangles') }).optional(),
    budget: z
      .strictObject({
        triangles: count('Triangles'),
        splats: count('Splats'),
        textureMegabytes: field(z.number().nonnegative().optional(), { label: 'Texture memory', unit: 'megabyte' }),
        gpuMegabytes: field(z.number().nonnegative().optional(), { label: 'GPU memory', unit: 'megabyte' }),
        bytes: count('File bytes'),
      })
      .optional(),
    compression: field(z.json().optional(), { label: 'Compression' }),
    overrides: field(z.record(name, z.json()).optional(), { label: 'Overrides' }),
    import: field(z.record(name, z.json()).optional(), { label: 'Import options' }),
  })
  return kind({ name: 'assetSettings', format: 1, path: 'content/assets/{id}.meta.json', schema })
}
export type AssetSettings = z.output<ReturnType<typeof assetSettingsKind>['schema']>
export type PixelArtSettings = NonNullable<AssetSettings['pixelArt']>
