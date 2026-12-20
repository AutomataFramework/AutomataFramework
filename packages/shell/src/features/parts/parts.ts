import { atom } from 'nanostores'
import type { Marker } from '@automataframework/core'
import { createModals } from '../modals/modals.ts'
import type { Clock } from '../notices/clock.ts'
import { createNotices } from '../notices/notices.ts'

export type { Dialog, Words } from '../modals/modals.ts'

export function createParts(clock?: Clock) {
  return { markers: atom<readonly Marker[]>([]), ...createNotices(clock), ...createModals() }
}
export type Parts = ReturnType<typeof createParts>
