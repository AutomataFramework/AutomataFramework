import {
  type Simulation,
  clamp,
  playSound,
  rumble,
  ticksFromSeconds,
  ticksPerSecond,
  type Vector3D,
} from '@automataframework/core'
import { bodyPosition3D, bodyVelocity3D, capsuleFeet, type FloatingCapsule3D } from '@automataframework/physics'

/** Tracks distance and timed dust puffs for movement feedback. */
export type LandingFeel = { distance: number; puffs: { position3D: Vector3D; tick: number }[] }
/** Creates initial movement feedback state. */
export function createLandingFeel(): LandingFeel {
  return { distance: 0, puffs: [] }
}

/**
 * Updates landing and stride feedback from capsule motion.
 * @param simulation - Simulation that owns the state.
 * @param feel - Feedback state to advance.
 * @param capsule - Controlled character.
 * @param tick - Current simulation tick.
 * @param appearedAt - Tick when the character appeared.
 */
export function updateLandingFeel(
  simulation: Simulation,
  feel: LandingFeel,
  capsule: FloatingCapsule3D,
  tick: number,
  appearedAt: number,
  { stride = 0.8, speed = 5, sprint = 1.5, hardLanding = 9 } = {},
): void {
  feel.puffs = feel.puffs.filter((puff) => tick - puff.tick < ticksFromSeconds(0.4))
  const { landed, ground, grounded } = capsule
  if (appearedAt === tick) {
    feel.distance = 0
    feel.puffs.push({ position3D: capsuleFeet(simulation, capsule), tick })
  }
  if (landed?.tick === tick) {
    const { position3D, drop } = landed
    feel.puffs.push({ position3D: { ...position3D }, tick })
    playSound(simulation, 'land-' + landed.ground, { position3D, volume: clamp(drop / 4, 0.3, 1) })
    if (landed.speed >= hardLanding) rumble(simulation, clamp((landed.speed - hardLanding) / hardLanding, 0.2, 1), 200)
  }
  if (feel.puffs.length > 8) feel.puffs.splice(0, feel.puffs.length - 8)
  if (!grounded || !ground || stride <= 0) return
  const { x, z } = bodyVelocity3D(simulation, capsule.id)
  const pace = Math.sqrt(x * x + z * z)
  if (pace <= 0.5) return
  feel.distance += pace / ticksPerSecond
  const steps = Math.floor(feel.distance / stride + 1e-12)
  feel.distance = Math.max(0, feel.distance - steps * stride)
  for (let index = 0; index < Math.min(steps, 256); index++) {
    playSound(simulation, 'step-' + ground, {
      position3D: bodyPosition3D(simulation, capsule.id),
      volume: clamp(pace / (speed * sprint), 0.3, 1),
    })
  }
}
