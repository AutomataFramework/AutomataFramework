export type CapsuleSupport = {
  supported: boolean
  lastSupportTick: number
  steadyFrames: number
  grounded: boolean
  ignoreSupportUntil: number
}
type SavedSupport = Pick<CapsuleSupport, 'grounded' | 'steadyFrames'> & Partial<CapsuleSupport>

export function supportState(capsule: SavedSupport, tick: number): CapsuleSupport {
  return {
    supported: capsule.supported ?? capsule.grounded,
    lastSupportTick: capsule.lastSupportTick ?? (capsule.grounded ? tick : Number.MIN_SAFE_INTEGER),
    steadyFrames: capsule.steadyFrames,
    grounded: capsule.grounded,
    ignoreSupportUntil: capsule.ignoreSupportUntil ?? 0,
  }
}

export function stepSupport(
  support: CapsuleSupport,
  held: boolean,
  tick: number,
  groundedFrames: number,
): CapsuleSupport {
  const supported = held && tick >= support.ignoreSupportUntil
  const steadyFrames = supported ? support.steadyFrames + 1 : 0
  return {
    ...support,
    supported,
    steadyFrames,
    grounded: steadyFrames >= groundedFrames,
    lastSupportTick: supported ? tick : support.lastSupportTick,
  }
}

export function recentlySupported(support: CapsuleSupport, tick: number, supportGraceTicks: number) {
  return support.supported || tick - support.lastSupportTick <= supportGraceTicks
}

export function leaveSupport(
  support: CapsuleSupport,
  tick: number,
  ignoreTicks: number,
  supportGraceTicks: number,
): CapsuleSupport {
  return {
    ...support,
    supported: false,
    grounded: false,
    steadyFrames: 0,
    lastSupportTick: tick - supportGraceTicks - 1,
    ignoreSupportUntil: tick + ignoreTicks,
  }
}

type LandingRules = {
  landAirTicks: number
  landCooldownTicks: number
  appearTicks: number
  landDrop?: number | undefined
  landStepUp?: number | null | undefined
}
export function lands(
  rules: LandingRules,
  tick: number,
  appeared: number,
  lastLandTick: number | undefined,
  airTicks: number,
  drop: number,
  rise: number,
  unit: number,
) {
  return (
    airTicks > 0 &&
    airTicks >= rules.landAirTicks &&
    (lastLandTick === undefined || tick - lastLandTick >= rules.landCooldownTicks) &&
    tick - appeared >= rules.appearTicks &&
    (drop >= (rules.landDrop ?? 0.3 * unit) ||
      (rules.landStepUp != null && rise >= rules.landStepUp && drop >= 0.05 * unit))
  )
}

export function gravityScale(fallGravity: number | null | undefined, worldGravity: number) {
  if (fallGravity == null) return 1
  if (!worldGravity) throw new Error('Set nonzero world gravity before using fallGravity.')
  return fallGravity / Math.abs(worldGravity)
}
