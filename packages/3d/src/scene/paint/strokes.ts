import { field, kind, recordId, sceneFields, uniqueIds, type AtomicOp, type ContentKind } from '@automataframework/core'
import { z } from 'zod'

/** Describes one ordered brush stroke in metres and linear RGB. */
export const paintedLightStroke = z.strictObject({
  id: recordId,
  position3D: field(z.tuple([z.number(), z.number(), z.number()]), {
    label: 'Centre',
    unit: 'metre',
    control: 'vector3D',
  }),
  radius: field(z.number().positive().max(64), { label: 'Radius', unit: 'metre' }),
  colour: field(sceneFields.linear, { label: 'Light', unitless: 'Linear RGB', control: 'vector3D' }),
  strength: field(z.number().min(0).max(1), { label: 'Strength', unit: 'share' }),
  mode: field(z.enum(['add', 'multiply', 'replace']), { label: 'Mode' }),
  sector: field(sceneFields.id.optional(), { label: 'Only in sector' }),
})
export const paintedLight = field(z.array(paintedLightStroke).max(4096).superRefine(uniqueIds).optional(), {
  label: 'Painted light',
})

type Strokes = z.input<typeof paintedLight>
const path = Object.freeze(['paintedLight'])
const ops = Object.freeze({
  addPaintedLight(file: string, current: Strokes, stroke: z.output<typeof paintedLightStroke>): AtomicOp {
    const value = z.json().parse(paintedLightStroke.parse(stroke))
    if (!current) return { op: 'set', file, path, to: [value] }
    return { op: 'insert', file, path, value, after: current.at(-1)?.id ?? null }
  },
  removePaintedLight(file: string, current: Strokes, id: string): AtomicOp {
    const index = current?.findIndex((stroke) => stroke.id === id) ?? -1
    if (!current || index < 0) throw Error('Unknown painted light stroke "' + id + '".')
    const value = z.json().parse(paintedLightStroke.parse(current[index]))
    return { op: 'remove', file, path: [...path, { id }], value, after: current[index - 1]?.id ?? null }
  },
})

export type PaintedSceneOps = typeof ops

export function paintedScene<Value>(definition: ContentKind<Value>) {
  return Object.freeze({ ...kind(definition), ops })
}
