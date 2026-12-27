import { conditionList, field, kind, envelope, recordId, uniqueIds } from '@automataframework/core'
import { z } from 'zod'
const name = z.string().min(1)
const row = z.strictObject({
  id: recordId,
  fromHour: field(z.int().min(0).max(23), { label: 'From', unit: 'hour' }),
  when: field(conditionList.min(1).optional(), { label: 'When', control: 'conditions' }),
  want: field(name, { label: 'Want' }),
  place: field(name.optional(), { label: 'Place' }),
})
/** Validates scheduled behaviour by time of day. */
export const scheduleSchema = z.strictObject({
  ...envelope('schedule', 1, name),
  rows: z.array(row).min(1).superRefine(uniqueIds),
})
/** Registers schedules as content. */
export const scheduleKind = kind({ name: 'schedule', format: 1, path: 'content/{id}.json', schema: scheduleSchema })
/** Stores a validated daily schedule. */
export type ScheduleFile = z.infer<typeof scheduleSchema>
