import { ticksFromSeconds } from '@automataframework/core'
/** Tracks fade values by obstructing wall ID. */
export type WallFades = Record<string, number>
type FadeState3D = { fades: WallFades; holds: WallFades }

export function updateWallFades3D(camera: FadeState3D, blockers: readonly string[]) {
  camera.fades ??= {}
  camera.holds ??= {}
  if (blockers.length || Object.keys(camera.fades).length)
    Object.assign(camera, wallFade(camera.fades, blockers, camera))
}

/**
 * Updates opacity as walls enter and leave the camera's line of sight.
 * @param fades - Fade values to update.
 * @param blockers - Owners currently blocking the shot.
 */
export function wallFade(
  fades: WallFades,
  blockers: readonly string[],
  { holds = {}, fadeSeconds = 0.2, fadeHold = 6 }: { holds?: WallFades; fadeSeconds?: number; fadeHold?: number } = {},
) {
  const steps = Math.max(1, ticksFromSeconds(fadeSeconds))
  const weights: [string, number][] = []
  const remaining: [string, number][] = []
  for (const path of [...new Set([...Object.keys(fades), ...blockers])].toSorted()) {
    const blocked = blockers.includes(path)
    const hold = Object.hasOwn(holds, path) ? holds[path]! : 0
    const before = Object.hasOwn(fades, path) ? Math.round(fades[path]! * steps) : steps
    const next = blocked ? Math.max(0, before - 1) : hold ? before : before + 1
    if (next < steps) {
      weights.push([path, next / steps])
      remaining.push([path, blocked ? fadeHold : Math.max(0, hold - 1)])
    }
  }
  return { fades: Object.fromEntries(weights), holds: Object.fromEntries(remaining) }
}
