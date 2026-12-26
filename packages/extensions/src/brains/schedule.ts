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
export const scheduleSchema = z.strictObject({
  ...envelope('schedule', 1, name),
  rows: z.array(row).min(1).superRefine(uniqueIds),
})
export const scheduleKind = kind({ name: 'schedule', format: 1, path: 'content/{id}.json', schema: scheduleSchema })
export type ScheduleFile = z.infer<typeof scheduleSchema>
