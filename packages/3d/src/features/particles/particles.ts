import {
  add3D,
  cosine,
  cross3D,
  normalize3D,
  secondsFromTicks,
  seededRandom,
  sine,
  ticksPerSecond,
  type Vector3D,
} from '@automataframework/core'
import { effectQuality3D, type EffectSettings3D } from '../effect-settings/settings.ts'
import type { EffectCue3D } from './cues.ts'

export type ParticleSetting3D = EffectSettings3D['particles'][string]
export type Particle3D = { position3D: Vector3D; size: number; color: ParticleSetting3D['colors'][number] }
type Level = { quality: 1 | 2 | 3; motion: 0 | 1 | 2 }
const radians = (degrees: number) => degrees * 0.017453292519943295
const scale = ({ x, y, z }: Vector3D, factor: number) => ({ x: x * factor, y: y * factor, z: z * factor })

function place(cue: EffectCue3D, offset: Vector3D) {
  const rotation = cue.rotation3D
  if (rotation) {
    const twice = scale(cross3D(rotation, offset), 2)
    add3D(offset, add3D(scale(twice, rotation.w), cross3D(rotation, twice)), offset)
  }
  return add3D(cue.position3D, offset)
}

export function particlesAt3D(
  setting: ParticleSetting3D,
  cue: EffectCue3D,
  tick: number,
  level: Level,
  into: Particle3D[] = [],
) {
  into.length = 0
  const { repeat, life, speed, colors, direction3D } = setting
  const elapsed = tick - cue.tick
  const still = level.motion === 2
  if (elapsed < 0 || (still && setting.lessMotion === 'none')) return into
  const interval = repeat ? repeat * ticksPerSecond : 0
  const burst = interval ? Math.floor(elapsed / interval) : 0
  const age = secondsFromTicks(elapsed - burst * interval)
  if (age >= life) return into
  const time = still ? life * 0.35 : age
  const motion = level.motion === 1 ? 0.5 : 1
  const fall = (setting.gravity * motion * time * time) / 2
  const size = setting.size * (!still && setting.fade === 'shrink' ? 1 - age / life : 1)
  const count = Math.ceil(setting.count * effectQuality3D[level.quality].share)
  const seed = (cue.seed + Math.imul(burst, 0x9e3779b1)) | 0
  const axis = normalize3D(direction3D)
  const reference = Math.abs(axis.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }
  const first = normalize3D(cross3D(axis, reference))
  const second = cross3D(axis, first)
  for (let index = 0; index < count; index++) {
    const random = seededRandom((seed + Math.imul(index + 1, 0x85ebca6b)) | 0)
    const turn = radians(random() * 360)
    const lean = radians(random() * setting.spread)
    const velocity = (speed.least + random() * (speed.most - speed.least)) * motion
    const color = colors[Math.floor(random() * colors.length)]!
    const radial = add3D(scale(first, cosine(turn)), scale(second, sine(turn)))
    const direction = add3D(scale(axis, cosine(lean)), scale(radial, sine(lean)))
    const offset = scale(direction, velocity * time)
    offset.y += fall
    into.push({ position3D: place(cue, offset), size, color })
  }
  return into
}
