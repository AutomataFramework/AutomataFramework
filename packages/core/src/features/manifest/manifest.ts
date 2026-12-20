import { z } from 'zod'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')

const kind = z.string().regex(/^[a-z][a-z0-9-]*(?:[23]D)?$/, 'use a lowercase name with an optional 2D or 3D ending')

/** `automata.json`: what a game is and which files it loads. Formats may change. */
export const manifestSchema = z.object({
  format: z.literal(1),
  id,
  name: z.string().min(1),
  /** The part of the world always seen, whole on every screen, in the game's own pixels. */
  size: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  /** Which ways a screen of another shape shows more of the world: `both` when left out; `none` keeps one screen. */
  look3D: z.string().min(1).optional(),
  grows: z.enum(['both', 'wider', 'taller', 'none']).optional(),
  /** Which ways a touch device may be held. */
  orientations: z.enum(['landscape', 'portrait', 'both']).default('both'),
  /** Whether the game asks to enter full screen before play. */
  fullscreen: z.enum(['required', 'optional']).default('optional'),
  extensions: z
    .array(id)
    .superRefine((names, context) => {
      for (const [index, name] of names.entries())
        if (names.indexOf(name) !== index)
          context.addIssue({
            code: 'custom',
            path: [index],
            message: `"${name}" is listed twice.`,
            params: { fix: 'List each extension once.', sentence: true },
          })
    })
    .default([]),
  languages: z.array(z.string().min(2)).min(1),
  start: z.enum(['menu', 'play']),
  /** The game's own kinds of file, each with its shape as a JSON Schema file under `content/kinds/`. */
  kinds: z.array(z.object({ kind, path: z.string().min(1) })).optional(),
  /** `episode`: the file is read when that episode is played, for a game loaded with `later`. */
  content: z.array(z.object({ id, kind, path: z.string().min(1), episode: id.optional() })),
  assets: z.array(
    z.object({
      id,
      kind: z.enum(['image', 'sound', 'font', 'model3D']),
      surface: z.enum(['mesh', 'splat']).optional(),
      role: z.enum(['figure', 'piece']).optional(),
      path: z.string().min(1),
    }),
  ),
})
// Games may leave the screen settings out. A loaded game always has both values.
export type Manifest = z.input<typeof manifestSchema>
export type LoadedManifest = z.output<typeof manifestSchema>

/** What every content file starts with. */
export const envelopeSchema = z.looseObject({ format: z.number().int().positive(), id, kind })
