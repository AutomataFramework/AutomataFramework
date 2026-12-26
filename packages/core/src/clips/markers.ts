import { compareNames } from '../numbers/compare.ts'
import type { Entity } from 'koota'

import type { Json, Simulation, EventKey } from '../engine/types.ts'
import { Events } from '../engine/keys.ts'

import type { ClipMarker } from '../engine/keys.ts'
export type { ClipMarker }
export const { clipMarker2D, clipMarker3D } = Events

type Marker = { id: string; at: number; name: string; data?: unknown }
export function fireClipMarkers(
  simulation: Simulation,
  event: EventKey<ClipMarker>,
  entity: Entity,
  clip: string,
  markers: readonly Marker[],
  before: number,
  after: number,
  length: number,
  loop: boolean,
) {
  if (!markers.length || after <= before) return
  const ordered = markers.toSorted((first, second) => first.at - second.at || compareNames(first.id, second.id))
  const first = loop && length > 0 && before >= 0 ? Math.floor(before / length) : 0
  const last = loop && length > 0 ? Math.floor(after / length) : 0
  for (let cycle = first; cycle <= last; cycle++) {
    for (const { id, at, name, data } of ordered) {
      const time = cycle * length + at
      if (at <= length && before < time && time <= after)
        simulation.trigger(
          event,
          { entity, clip, marker: id, name, ...(data !== undefined && { data: structuredClone(data) as Json }) },
          entity,
        )
    }
  }
}
