import { z } from 'zod'
import { defineKind } from '../content/kinds.ts'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')
const point = z.tuple([z.number(), z.number(), z.number()])
const flat = z.tuple([z.number(), z.number()])

const box = z.object({
  id,
  at: point,
  size: point,
  color: z.string().default('#9aa5b1'),
  cutaway: z.boolean().default(false),
})
const area = z.object({
  id,
  mode: z.enum(['shoulder', 'orbit', 'fixed']),
  from: flat,
  to: flat,
  /** Degrees: where the camera faces when the player walks in (shoulder, orbit). */
  yaw: z.number().optional(),
  /** Degrees above level: orbit looks down from 50 by default. */
  pitch: z.number().optional(),
  distance: z.number().positive().optional(),
  /** A fixed area's rail: the camera runs along it and looks at the player. */
  rail: z.array(point).min(2).optional(),
})

/**
 * The `level3d` content kind: a blockout made of boxes and ramps, glTF props, the camera areas (one mode each), the
 * tight spots where the orbit camera steps in, the start, the objective and where a cutscene plays. (`level` stays
 * free for a game's own level files.)
 */
export const levelSchema = z
  .looseObject({ format: z.literal(1), id, kind: z.literal('level3d'), start: point, objective: z.string().min(1) })
  .extend({
    boxes: z.array(box).default([]),
    ramps: z.array(box.extend({ rise: z.number() })).default([]),
    props: z
      .array(
        z.object({
          id,
          model: z.string().regex(/\.glb$/, 'must be a .glb file'),
          at: point,
          scale: z.number().positive().default(1),
        }),
      )
      .default([]),
    areas: z.array(area).min(1),
    tight: z.array(z.object({ from: flat, to: flat })).default([]),
    cutscenes: z.array(z.object({ id, from: flat, to: flat })).default([]),
  })
  .superRefine((level, context) => {
    for (const [index, one] of level.areas.entries())
      if (one.mode === 'fixed' && !one.rail)
        context.addIssue({ code: 'custom', path: ['areas', index, 'rail'], message: 'a fixed area needs a rail' })
  })
export type Level = z.infer<typeof levelSchema>
export type Area = Level['areas'][number]

defineKind('level3d', levelSchema)
