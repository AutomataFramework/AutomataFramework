import { z } from 'zod'
import { actionList, conditionList, envelope, field, kind, recordId, uniqueIds } from '@automataframework/core'
const name = z.string().min(1)
const rowLabel = field(name, { label: 'Label' })
const ticks = (label: string) => field(z.int().positive().optional(), { label, unit: 'tick' })
const conditions = (label: string) => field(conditionList.min(1).optional(), { label, control: 'conditions' })
const actions = (label: string) => field(actionList.optional(), { label, control: 'actions' })
const phase = z.strictObject({
  id: recordId,
  parent: field(name.optional(), { label: 'Parent' }),
  when: conditions('When'),
  enter: actions('On entry'),
  leave: actions('On exit'),
  music: field(name.optional(), { label: 'Music' }),
})
const pacing = z.strictObject({
  quality: field(name, { label: 'Quality' }),
  raise: z
    .array(
      z.strictObject({
        id: recordId,
        event: field(name, { label: 'Event' }),
        amount: field(z.number().nonnegative(), { label: 'Increase', unit: 'share' }),
      }),
    )
    .superRefine(uniqueIds),
  fallPerSecond: field(z.number().nonnegative(), { label: 'Fall per second', unit: 'perSecond' }),
  bands: z
    .array(
      z.strictObject({
        id: recordId,
        label: rowLabel,
        from: field(z.number().min(0).max(1), { label: 'From', unit: 'share' }),
        stayTicks: ticks('Minimum stay'),
        // oxlint-disable-next-line no-thenable -- action list
        then: actions('Then'),
      }),
    )
    .min(1)
    .superRefine(uniqueIds)
    .superRefine((bands, check) => {
      for (const [index, band] of bands.entries()) {
        if (index ? band.from > bands[index - 1]!.from : band.from === 0) continue
        check.addIssue({
          code: 'custom',
          path: [index, 'from'],
          message: 'Start the first band at zero and give each later band a higher threshold.',
        })
      }
    }),
  restTicks: ticks('Rest'),
})
/** Validates the game director's configuration. */
export const directorSchema = z
  .strictObject({
    ...envelope('director', 1, name),
    phases: z.array(phase).min(1).superRefine(uniqueIds),
    dayTicks: ticks('Length of a day'),
    pacing: pacing.optional(),
  })
  .superRefine(({ phases }, check) => {
    const parents = new Map(phases.map((row) => [row.id, row.parent]))
    for (const [index, row] of phases.entries()) {
      const seen = new Set([row.id])
      for (let parent = row.parent; parent; parent = parents.get(parent)) {
        if (!parents.has(parent) || seen.has(parent)) {
          check.addIssue({
            code: 'custom',
            path: ['phases', index, 'parent'],
            message: parents.has(parent) ? 'forms a parent cycle' : 'names an unknown parent "' + parent + '"',
            params: { fix: 'Choose a parent in this file outside this branch.' },
          })
          break
        }
        seen.add(parent)
      }
    }
  })
/** Defines the game director's phases and behaviour. */
export type DirectorFile = z.infer<typeof directorSchema>
/** Registers game director configurations. */
export const directorKind = kind({
  name: 'director',
  format: 1,
  path: 'content/{id}.json',
  schema: directorSchema,
  moreReferences(file) {
    return file.phases.flatMap((row, index) =>
      row.parent
        ? [
            {
              kind: 'phase',
              id: row.parent,
              path: ['phases', index, 'parent'],
              within: { kind: 'director', id: file.id, list: 'phases' },
            },
          ]
        : [],
    )
  },
})
const beat = z.strictObject({
  id: recordId,
  label: rowLabel,
  goal: field(name.optional(), { label: 'Goal' }),
  sequence: field(name.optional(), { label: 'Sequence', reference: 'sequence' }),
  doneWhen: conditions('Done when'),
  // oxlint-disable-next-line no-thenable -- action list
  then: actions('Then'),
  checkpoint: field(z.boolean().optional(), { label: 'Checkpoint' }),
})
/** Validates mission start conditions, beats and failure actions. */
export const missionSchema = z.strictObject({
  ...envelope('mission', 1, name),
  label: rowLabel,
  startWhen: conditions('Start when'),
  beats: z.array(beat).min(1).superRefine(uniqueIds),
  failWhen: conditions('Fail when'),
  onFail: field(z.enum(['checkpoint', 'restart', 'end']).default('end'), { label: 'On failure' }),
})
/** Describes a mission managed by the director. */
export type MissionFile = z.input<typeof missionSchema>
/** Registers missions as content. */
export const missionKind = kind({ name: 'mission', format: 1, path: 'content/{id}.json', schema: missionSchema })
/** Validates a request to change phase. */
export const phaseParams = z.strictObject({ phase: field(name, { label: 'Phase' }) })
