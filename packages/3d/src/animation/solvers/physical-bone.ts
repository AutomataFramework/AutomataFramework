import type { Quaternion, SimulationHost, Vector3D } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { attachment } from '../../geometry/attachment.ts'

/** A joint's world position and orientation at one tick. */
export type BonePose3D = { readonly bone: string; readonly position3D: Vector3D; readonly rotation: Quaternion }
type Physical = { pose: readonly BonePose3D[]; release?: number | null; weight: number }
const poses = attachment<RenderOwner | SimulationHost, Map<string, Physical>>()
export const physicalOwners = attachment<SimulationHost, RenderOwner>()

/**
 * Supplies physical joints to a figure. Pass null to return to animation over six ticks.
 * @param owner - Renderer or headless simulation host.
 * @param figure - Figure name.
 * @param pose - Physical world transforms, or null to release them.
 */
export function setPhysicalPose3D(owner: RenderOwner, figure: string, pose: readonly BonePose3D[] | null): void
export function setPhysicalPose3D(owner: SimulationHost, figure: string, pose: readonly BonePose3D[] | null): void
export function setPhysicalPose3D(
  owner: RenderOwner | SimulationHost,
  figure: string,
  pose: readonly BonePose3D[] | null,
): void {
  if ('parts' in owner) owner = physicalOwners.get(owner) ?? owner
  const figures = poses.get(owner) ?? new Map<string, Physical>()
  const previous = figures.get(figure)
  if (pose) {
    figures.set(figure, { pose, weight: 0 })
    poses.set(owner, figures)
  } else if (previous && previous.release === undefined) previous.release = null
}

export function physicalPose(host: SimulationHost, figure: string, tick: number, weight: number) {
  const figures = poses.get(physicalOwners.get(host) ?? host) ?? poses.get(host)
  const state = figures?.get(figure)
  if (!state) return
  if (state.release === undefined) state.weight = weight
  else {
    state.release ??= tick
    weight = state.weight * (1 - (tick - state.release + 1) / 6)
    if (weight <= 0) return void figures!.delete(figure)
  }
  return weight ? { pose: state.pose, weight } : undefined
}
