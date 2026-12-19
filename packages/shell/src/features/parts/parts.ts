import { createModals } from '../modals/modals.ts'
import type { Clock } from '../notices/clock.ts'
import { createNotices } from '../notices/notices.ts'

export type { Dialog, Words } from '../modals/modals.ts'

export function createParts(clock?: Clock) {
  return { ...createNotices(clock), ...createModals() }
}
export type Parts = ReturnType<typeof createParts>
