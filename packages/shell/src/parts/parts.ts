import { atom } from 'nanostores'
import type { Facing, Marker } from '@automataframework/core'
import { createModals } from '../dialogs/modals.ts'
import type { Clock } from '../dialogs/clock.ts'
import { createNotices } from '../dialogs/notices.ts'

export type { Dialog, Words } from '../dialogs/modals.ts'

export function createParts(clock?: Clock) {
  return {
    facing: atom<Facing | undefined>(),
    markers: atom<readonly Marker[]>([]),
    ...createNotices(clock),
    ...createModals(),
  }
}
export type Parts = ReturnType<typeof createParts>
