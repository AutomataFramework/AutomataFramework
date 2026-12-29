import {
  type Simulation,
  clamp,
  playSound,
  Events,
  registerFeelDefaults,
  ticksFromSeconds,
  ticksPerSecond,
  type Vector3D,
} from '@automataframework/core'
import {
  footsteps,
  bodyPosition3D,
  bodyVelocity3D,
  capsuleFeet,
  type FloatingCapsule3D,
} from '@automataframework/physics'

import { landingFeelEntries } from './landing.ts'

/** Tracks timed dust puffs for movement feedback. */
export type LandingFeel = { puffs: { position3D: Vector3D; tick: number }[] }
/** Creates initial movement feedback state. */
export function createLandingFeel(): LandingFeel {
  return { puffs: [] }
}

/**
 * Updates landing and stride feedback from capsule motion. Add createFeel to enable camera and haptic feedback.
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
  {
    stride,
    speed = 5,
    sprint = 1.5,
    hardLanding = 9,
  }: {
    stride?: number | undefined
    speed?: number | undefined
    sprint?: number | undefined
    hardLanding?: number | undefined
  } = {},
): void {
  feel.puffs = feel.puffs.filter((puff) => tick - puff.tick < ticksFromSeconds(0.4))
  const { landed, ground, grounded } = capsule
  if (appearedAt === tick) {
    capsule.stepPhase = 0
    feel.puffs.push({ position3D: capsuleFeet(simulation, capsule), tick })
  }
  if (landed?.tick === tick) {
    const { position3D, drop } = landed
    feel.puffs.push({ position3D: { ...position3D }, tick })
    playSound(simulation, 'land-' + landed.ground, { position3D, volume: clamp(drop / 4, 0.3, 1) })
    registerFeelDefaults(simulation, landingFeelEntries)
    simulation.trigger(Events.land, {
      position3D,
      direction3D: { x: 0, y: -1, z: 0 },
      strength: hardLanding > 0 ? clamp(landed.speed / (2 * hardLanding)) : 1,
    })
  }
  if (feel.puffs.length > 8) feel.puffs.splice(0, feel.puffs.length - 8)
  if (!grounded || (stride !== undefined && stride <= 0)) return
  const { x, z } = bodyVelocity3D(simulation, capsule.id)
  const pace = Math.sqrt(x * x + z * z)
  if (!pace) return
  const position3D = bodyPosition3D(simulation, capsule.id)
  const steps = footsteps(simulation, capsule, pace / ticksPerSecond, { speed }, { position3D }, stride)
  if (!ground) return
  for (let index = 0; index < Math.min(steps, 256); index++) {
    playSound(simulation, 'step-' + ground, {
      position3D,
      volume: clamp(pace / (speed * sprint), 0.3, 1),
    })
  }
}
