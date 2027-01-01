import type { z } from 'zod'
import { field, type FieldMeta } from '../../fields/field.ts'

export function describe<Key extends string>(shape: Record<NoInfer<Key>, z.ZodType>, notes: Record<Key, FieldMeta>) {
  for (const key in notes) shape[key] = field(shape[key], notes[key])
}

const length = 'Pixels in 2D or metres in 3D'

export const pullFields = {
  position3D: { label: 'Position', unit: 'metre', control: 'vector3D' },
  strength: { label: 'Strength', unit: 'metrePerSecondSquared' },
  radius: { label: 'Radius', unit: 'metre' },
} satisfies Record<string, FieldMeta>

export const trailFields = {
  points: { label: 'Trail points', unit: 'count' },
  width: { label: 'Width', unit: 'metre' },
} satisfies Record<string, FieldMeta>

export const gpuFields = {
  count: { label: 'Count on the GPU', unit: 'count' },
  collide: { label: 'Collide with' },
  bounce: { label: 'Bounce', unit: 'share' },
  child: { label: 'Emitter started when one dies' },
  pulls: { label: 'Pull points', control: 'path3D' },
} satisfies Record<string, FieldMeta>

export const speedFields = {
  least: { label: 'Least speed', unitless: length + ' per second' },
  most: { label: 'Most speed', unitless: length + ' per second' },
} satisfies Record<string, FieldMeta>

export const emitterFields = {
  seed: { label: 'Seed', unitless: 'Initial random state' },
  count: { label: 'Count', unit: 'count' },
  life: { label: 'Life', unit: 'second' },
  size: { label: 'Size', unitless: length },
  spread: { label: 'Spread', unit: 'degree', control: 'angle' },
  direction: { label: 'Direction', unitless: 'Only the direction counts', control: 'vector3D' },
  gravity: { label: 'Gravity', unitless: length + ' per second squared' },
  material: { label: 'Picture in 2D or material in 3D' },
  fade: { label: 'Fade' },
  repeat: { label: 'Repeats every', unit: 'second' },
  lessMotion: { label: 'With less motion' },
} satisfies Record<string, FieldMeta>
