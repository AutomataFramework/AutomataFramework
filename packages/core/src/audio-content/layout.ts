import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, recordId, slugId, unitShare, uniqueIds } from '../fields/shapes.ts'
import { kind } from '../kinds/kind.ts'
import type { ContentProblem } from '../kinds/problems.ts'

const band = (label: string) => field(z.number().min(-24).max(24), { label, unit: 'decibel' })
const seconds = (label: string) => field(z.number().min(0).max(10), { label, unit: 'second' })
const effect = z.discriminatedUnion('type', [
  z.strictObject({
    id: recordId,
    type: field(z.literal('equaliser'), { label: 'Effect' }),
    low: band('Low'),
    mid: band('Mid'),
    high: band('High'),
  }),
  z.strictObject({
    id: recordId,
    type: field(z.literal('lowPass'), { label: 'Effect' }),
    frequency: field(z.number().min(20).max(20000), { label: 'Cutoff', unit: 'hertz' }),
  }),
  z.strictObject({
    id: recordId,
    type: field(z.literal('reverb'), { label: 'Effect' }),
    impulse: field(slugId, { label: 'Impulse' }),
    wet: field(unitShare(), { label: 'Wet mix', unit: 'share' }),
  }),
  z.strictObject({
    id: recordId,
    type: field(z.literal('duck'), { label: 'Effect' }),
    by: field(slugId, { label: 'Trigger bus' }),
    amount: field(unitShare(), { label: 'Reduction', unit: 'share' }),
    attack: seconds('Attack'),
    release: seconds('Release'),
  }),
])
/** One stage of a bus, in signal order. */
export type AudioBusEffect = z.infer<typeof effect>

const bus = z.strictObject({
  id: recordId,
  effects: z.array(effect).max(4).superRefine(uniqueIds).optional(),
  label: field(z.string().min(1), { label: 'Label' }),
  to: field(z.string().min(1).optional(), { label: 'Output bus' }),
  gain: field(z.number().min(0).max(1).default(1), { label: 'Gain', unit: 'share' }),
  setting: field(z.string().min(1).optional(), { label: 'Volume setting' }),
})
const schema = z
  .strictObject({
    ...envelope('audioBusLayout', 1, z.string().min(1)),
    buses: z.array(bus).superRefine(uniqueIds),
  })
  .superRefine(({ buses }, context) => {
    for (const { path, message } of triggerProblems(buses)) context.addIssue({ code: 'custom', path, message })
  })
type Bus = Omit<z.infer<typeof bus>, 'gain' | 'effects'> & {
  gain?: number
  effects?: readonly AudioBusEffect[] | undefined
}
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
function triggerProblems(buses: readonly Bus[]) {
  const problems = []
  const routes = new Map(buses.map(({ id, to }) => [id, to]))
  for (const [index, row] of buses.entries()) {
    if (!row.effects?.length) continue
    const downstream = new Set<string>()
    let next: string | undefined = row.id
    while (next && !downstream.has(next)) {
      downstream.add(next)
      next = routes.get(next)
    }
    for (const [stage, item] of row.effects.entries()) {
      if (item.type === 'duck' && (!routes.has(item.by) || downstream.has(item.by)))
        problems.push({
          file,
          path: ['buses', index, 'effects', stage, 'by'],
          message: 'Invalid duck trigger bus.',
          fix: 'Choose an existing bus outside this output path.',
        })
    }
  }
  return problems
}
export function checkBusRoutes({ buses }: AudioBusLayout) {
  const problems: ContentProblem[] = triggerProblems(buses)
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
