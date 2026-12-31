import type { Quaternion, RenderType, SimulationHost, Vector3D } from '@automataframework/core'
import { attachment } from '../../geometry/attachment.ts'

/** A joint's world position and orientation at one tick. */
export type BonePose3D = { readonly bone: string; readonly position3D: Vector3D; readonly rotation: Quaternion }
type Physical = { pose: readonly BonePose3D[]; release?: number | null; weight: number }
const poses = attachment<RenderType<'owner'> | SimulationHost, Map<string, Physical>>()
export const physicalOwners = attachment<SimulationHost, RenderType<'owner'>>()
/**
 * Supplies physical joints to a figure. Pass null to return to animation over six ticks.
 * @param owner - Renderer or headless simulation host.
 * @param figure - Figure name.
 * @param pose - Physical world transforms, or null to release them.
 */
export function setPhysicalPose3D(
  owner: RenderType<'owner'> | SimulationHost,
  figure: string,
  pose: readonly BonePose3D[] | null,
): void {
  const target = 'parts' in owner ? (physicalOwners.get(owner) ?? owner) : owner
  const figures = poses.get(target) ?? new Map<string, Physical>()
  const pending = target === owner ? undefined : poses.get(owner)
  const transferred = pending?.get(figure)
  if (transferred) figures.set(figure, transferred)
  pending?.delete(figure)
  poses.set(target, figures)
  const previous = figures.get(figure)
  if (pose) figures.set(figure, { pose, weight: previous?.weight ?? 0 })
  else if (previous) previous.release ??= null
}

export function physicalPose(host: SimulationHost, figure: string, tick: number, weight: number) {
  const rendered = poses.get(physicalOwners.get(host) ?? host)
  const figures = rendered?.has(figure) ? rendered : poses.get(host)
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
