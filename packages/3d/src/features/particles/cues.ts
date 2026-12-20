import { secondsFromTicks, type Vector3D } from '@automataframework/core'
import type { EffectSettings3D } from '../effect-settings/settings.ts'
import type { Quaternion3D } from '../maths/matrix.ts'

type Placement = { position3D: Vector3D; rotation3D?: Quaternion3D }
export type EffectCue3D = Placement & { id: number; effect: string; tick: number; seed: number }
export type Effects3D = { count: number; cues: EffectCue3D[] }

export function createEffects3D(): Effects3D {
  return { count: 0, cues: [] }
}

export function playEffect3D(
  effects: Effects3D,
  settings: EffectSettings3D,
  tick: number,
  effect: string,
  placement: Placement,
) {
  if (!Object.hasOwn(settings.particles, effect)) throw new Error(`No particle effect named "${effect}".`)
  const id = effects.count + 1
  const seed = (settings.particles[effect]!.seed + Math.imul(id, 0x9e3779b1)) | 0
  const { position3D, rotation3D } = placement
  const cue: EffectCue3D = { id, effect, tick, seed, position3D: { ...position3D } }
  if (rotation3D) cue.rotation3D = { ...rotation3D }
  const { cues } = effects
  cues.push(cue)
  if (cues.length > 64) {
    const oldest = cues.findIndex((item) => !settings.particles[item.effect]?.repeat)
    if (oldest < 0) {
      cues.pop()
      throw new Error('Stop a repeating effect before playing another.')
    }
    cues.splice(oldest, 1)
  }
  effects.count = id
  return id
}

export function stopEffect3D(effects: Effects3D, id: number) {
  const index = effects.cues.findIndex((cue) => cue.id === id)
  if (index >= 0) effects.cues.splice(index, 1)
}

export function stepEffects3D(effects: Effects3D, settings: EffectSettings3D, tick: number) {
  effects.cues = effects.cues.filter((cue) => {
    const setting = settings.particles[cue.effect]!
    return setting.repeat !== undefined || secondsFromTicks(tick - cue.tick) < setting.life
  })
}
