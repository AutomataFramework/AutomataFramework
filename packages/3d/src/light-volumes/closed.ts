import type { RenderOwner } from '@automataframework/core/render'
import { attachment } from '../geometry/attachment.ts'
import type { LightVolume } from '../scene/volumes/light.ts'

const closed = attachment<RenderOwner, ReadonlySet<string>>()

/** Replace the doors and partitions that block presentation volumes on this view.
 * @param owner - Render owner for this view.
 * @param ids - Box identifiers to close. Pass an empty collection to open all boxes.
 */
export function setClosedBoxes3D(owner: RenderOwner, ids: Iterable<string>): void {
  closed.set(owner, new Set(ids))
}

export function visibleVolume(owner: RenderOwner, volume?: LightVolume) {
  return volume &&
    volume.strength > 0 &&
    volume.length > 0 &&
    volume.radius > 0 &&
    !(volume.door && closed.get(owner)?.has(volume.door))
    ? volume
    : undefined
}
