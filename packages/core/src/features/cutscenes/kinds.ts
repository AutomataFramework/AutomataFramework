import { z } from 'zod'
import { defineKind } from '../content/kinds.ts'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')
const point = z.tuple([z.number(), z.number(), z.number()])

/** Where the view is during a cutscene: still, looking from `from` at `to`, or running along a rail. */
const shotSchema = z.object({ from: point, to: point, rail: z.array(point).min(2).optional() })

/**
 * One line of a cutscene, on its tick: exactly one of `shot`, `say` (a caption), `describe` (described audio),
 * `sound`, `set` (a change to the game) or `wait`.
 */
const stepSchema = z
  .object({
    at: z.number().int().nonnegative(),
    shot: shotSchema.optional(),
    say: z.string().min(1).optional(),
    describe: z.string().min(1).optional(),
    sound: id.optional(),
    set: z.object({ path: z.string().regex(/^(objective|game(\.[A-Za-z0-9_-]+)+)$/), value: z.unknown() }).optional(),
    wait: z.literal(true).optional(),
  })
  .refine((step) => ['shot', 'say', 'describe', 'sound', 'set', 'wait'].filter((k) => k in step).length === 1, {
    message: 'give each step one of shot, say, describe, sound, set or wait',
  })

/** The `cutscene` content kind. `length` is in ticks (60 a second); every step's `at` is before it. */
export const cutsceneSchema = z
  .looseObject({ format: z.literal(1), id, kind: z.literal('cutscene'), length: z.number().int().positive() })
  .extend({ steps: z.array(stepSchema).min(1) })
  .superRefine((file, context) => {
    for (const [index, step] of file.steps.entries())
      if (step.at >= file.length)
        context.addIssue({ code: 'custom', path: ['steps', index, 'at'], message: 'must be before the length' })
  })
export type Cutscene = z.infer<typeof cutsceneSchema>
export type Shot = z.infer<typeof shotSchema>

defineKind('cutscene', cutsceneSchema)
