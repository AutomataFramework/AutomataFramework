import { atom } from 'nanostores'
import type { Marker } from '@automataframework/core'
import { createModals } from '../dialogs/modals.ts'
import type { Clock } from '../dialogs/clock.ts'
import { createNotices } from '../dialogs/notices.ts'

export type { Dialog, Words } from '../dialogs/modals.ts'

export function createParts(clock?: Clock) {
  return { markers: atom<readonly Marker[]>([]), ...createNotices(clock), ...createModals() }
}
export type Parts = ReturnType<typeof createParts>
