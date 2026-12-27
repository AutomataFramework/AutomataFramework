import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'
import { kind } from '../kinds/kind.ts'
import type { ContentProblem } from '../kinds/problems.ts'

const bus = z.strictObject({
  id: recordId,
  label: field(z.string().min(1), { label: 'Label' }),
  to: field(z.string().min(1).optional(), { label: 'Output bus' }),
  gain: field(z.number().min(0).max(1).default(1), { label: 'Gain', unit: 'share' }),
  setting: field(z.string().min(1).optional(), { label: 'Volume setting' }),
})
const schema = z.strictObject({
  ...envelope('audioBusLayout', 1, z.string().min(1)),
  buses: z.array(bus).superRefine(uniqueIds),
})
type Bus = Omit<z.infer<typeof bus>, 'gain'> & { gain?: number }
/** Describes audio buses and their routing. */
export type AudioBusLayout = Omit<z.infer<typeof schema>, 'buses'> & { buses: readonly Bus[] }

export const originalBuses = [
  { id: 'master', label: 'Master', setting: 'master' },
  { id: 'music', label: 'Music', to: 'master', setting: 'music' },
  { id: 'effects', label: 'Effects', to: 'master', setting: 'effects' },
  { id: 'background', label: 'Background', to: 'master', setting: 'background' },
] as const

/** Creates an audio layout with the default buses. */
export function newAudioBusLayout(): AudioBusLayout {
  return {
    format: 1,
    id: 'audio',
    kind: 'audioBusLayout',
    buses: [
      ...structuredClone(originalBuses.slice(0, 3)),
      { id: 'voice', label: 'Voice', to: 'master', setting: 'effects' },
      { id: 'ambience', label: 'Ambience', to: 'master', setting: 'background' },
    ],
  }
}

const file = 'config/audio.json'
export function checkBusRoutes({ buses }: AudioBusLayout) {
  const problems: ContentProblem[] = []
  const routes = new Map(buses.map(({ id, to }) => [id, to]))
  if (!routes.has('master'))
    problems.push({ file, path: ['buses'], message: 'Missing master bus.', fix: 'Add a master bus.' })
  for (const [index, { id, to }] of buses.entries()) {
    const path = ['buses', index, 'to']
    if (id === 'master') {
      if (to)
        problems.push({ file, path, message: 'The master bus has an output bus.', fix: 'Remove "to" from master.' })
    } else if (!to || !routes.has(to)) {
      problems.push({
        file,
        path,
        message: to ? 'Unknown audio bus "' + to + '".' : 'No output bus for "' + id + '".',
        fix: 'Route the bus to master or another listed bus.',
      })
    } else {
      const seen = new Set<string>()
      let next: string | undefined = id
      while (next && next !== 'master' && !seen.has(next)) {
        seen.add(next)
        next = routes.get(next)
      }
      if (next === id)
        problems.push({
          file,
          path,
          message: 'Audio bus cycle: ' + [...seen, id].join(' -> '),
          fix: 'Route the bus to master.',
        })
    }
  }
  return problems
}

/** Validates audio bus definitions and routing. */
export const audioBusLayout = kind<AudioBusLayout>({
  name: 'audioBusLayout',
  format: 1,
  path: file,
  schema,
  check: checkBusRoutes,
})
