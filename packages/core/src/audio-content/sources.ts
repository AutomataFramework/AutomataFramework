import { checkTransitions, musicTempo, musicTransitions, type MusicTransition } from './tempo.ts'
import { z } from 'zod'
import { field } from '../fields/field.ts'
import { recordId, uniqueIds } from '../fields/shapes.ts'
import type { ProjectView } from '../kinds/kind.ts'
import type { ContentProblem } from '../kinds/problems.ts'
import { audioBusLayout, originalBuses } from './layout.ts'

const entry = {
  id: recordId,
  sound: field(z.string().min(1), { label: 'Sound', reference: 'sound' }),
}
const weighted = z.strictObject({
  ...entry,
  weight: field(z.number().positive().optional(), { label: 'Weight', unitless: 'Relative chance of selection' }),
})
const randomizer = z.strictObject({
  type: field(z.literal('randomizer'), { label: 'Source' }),
  pool: z.array(weighted).min(1, 'Give the pool at least one sound.').superRefine(uniqueIds),
  pitchSpread: field(z.number().nonnegative().max(0.5).optional(), { label: 'Pitch spread', unit: 'share' }),
  gainSpread: field(z.number().nonnegative().max(1).optional(), { label: 'Gain spread', unit: 'share' }),
})
const playlist = z.strictObject({
  type: field(z.literal('playlist'), { label: 'Source' }),
  order: field(z.enum(['sequence', 'shuffle']), { label: 'Order' }),
  fadeSeconds: field(z.number().nonnegative().optional(), { label: 'Crossfade', unit: 'second' }),
  loop: field(z.boolean().optional(), { label: 'Loop' }),
  sounds: z.array(z.strictObject(entry)).min(1, 'Give the playlist at least one sound.').superRefine(uniqueIds),
})
const bound = (label: string) => field(z.number().optional(), { label, unitless: 'Value of the stem quality' })
const stem = z
  .strictObject({
    ...entry,
    gain: field(z.number().nonnegative().default(1), {
      label: 'Stem gain',
      unitless: 'Multiplier of the recorded volume',
    }),
    quality: field(z.string().min(1).optional(), { label: 'Quality' }),
    from: bound('Silent at'),
    to: bound('Full volume at'),
  })
  .refine((row) => (row.from ?? 0) !== (row.to ?? 1), { path: ['to'], message: 'The stem range is empty.' })
const synchronized = z.strictObject({
  type: field(z.literal('synchronized'), { label: 'Source' }),
  stems: z.array(stem).min(1).superRefine(uniqueIds),
})
const interactive = z
  .strictObject({
    type: field(z.literal('interactive'), { label: 'Source' }),
    tempo: musicTempo,
    start: field(z.string().min(1), { label: 'Starting clip' }),
    clips: z.array(z.strictObject(entry)).min(1).superRefine(uniqueIds),
    transitions: musicTransitions,
  })
  .superRefine((source, context) => {
    if (!source.clips.some((clip) => clip.id === source.start))
      context.addIssue({ code: 'custom', path: ['start'], message: 'Unknown starting clip "' + source.start + '".' })
    checkTransitions(source.clips, source.transitions, source.tempo, context)
  })
/** Selects and combines clips, stems or pooled sounds for playback. */
export type SoundSource =
  | { type: 'synchronized'; stems: readonly (Omit<z.infer<typeof stem>, 'gain'> & { gain?: number })[] }
  | (Omit<z.infer<typeof interactive>, 'clips' | 'transitions'> & {
      clips: readonly z.infer<typeof interactive>['clips'][number][]
      transitions: readonly MusicTransition[]
    })
  | (Omit<z.infer<typeof randomizer>, 'pool'> & { pool: readonly z.infer<typeof weighted>[] })
  | (Omit<z.infer<typeof playlist>, 'sounds'> & { sounds: readonly z.infer<typeof playlist>['sounds'][number][] })
export const soundSource: z.ZodType<SoundSource> = z.discriminatedUnion('type', [
  randomizer,
  playlist,
  synchronized,
  interactive,
])

type Definition = { id: string; bus?: string | undefined; source?: SoundSource | undefined }
export function checkSound(value: Definition, project: ProjectView): ContentProblem[] {
  const file = project.find('sound', value.id) ?? 'content/' + value.id + '.json'
  const problems: ContentProblem[] = []
  if (value.bus) {
    const layout = audioBusLayout.schema.safeParse(project.file(audioBusLayout.path))
    const buses = layout.data?.buses ?? originalBuses
    if (!buses.some(({ id }) => id === value.bus))
      problems.push({
        file,
        path: ['bus'],
        message: 'Unknown audio bus "' + value.bus + '".',
        fix: 'Use an id from the audio bus layout.',
      })
  }
  const seen = new Set<string>()
  function visit(id: string, source: SoundSource, path: string[]): void {
    if (seen.has(id)) return
    seen.add(id)
    const entries =
      source.type === 'interactive'
        ? source.clips
        : source.type === 'synchronized'
          ? source.stems
          : source.type === 'playlist'
            ? source.sounds
            : source.pool
    const sounds = entries.map(({ sound }) => sound)
    if (source.type === 'interactive') for (const row of source.transitions) if (row.stinger) sounds.push(row.stinger)
    for (const sound of sounds) {
      if (sound === value.id) {
        problems.push({
          file,
          path: ['source'],
          message: 'Sound source cycle: ' + [...path, sound].join(' -> '),
          fix: 'Remove the circular sound reference.',
        })
        return
      }
      const target = project.find('sound', sound)
      if (!target || target === 'automata.json') continue
      const child = project.file(target)
      const parsed = soundSource.safeParse(child && typeof child === 'object' && 'source' in child && child.source)
      if (parsed.success) visit(sound, parsed.data, [...path, sound])
    }
  }
  if (value.source) visit(value.id, value.source, [value.id])
  return problems
}
