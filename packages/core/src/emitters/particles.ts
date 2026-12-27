import { cosine, sine } from '../numbers/angles.ts'
import { lerp } from '../numbers/numbers.ts'
import { seededRandom } from '../numbers/random.ts'
import { secondsFromTicks, ticksPerSecond } from '../numbers/timers.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'
import { add3D, cross, normalize3D, scale3D, type Vector3D } from '../numbers/vector-3d.ts'
import type { Emitter } from './schema.ts'

/** Locates a particle sample relative to its emission tick. */
export type EmitterTime = { startTick: number; tick: number; tickProgress: number }
/** Age is in seconds, like life and repeat. */
export type ParticleLook = { size: number; colour: string; age: number }
type Particle3D = ParticleLook & { position3D: Vector3D }
type Effector = { effect: string; enabled: boolean; affects: readonly string[]; strength: number }
type Effector2D = Effector & { direction2D?: Vector2D }
type Effector3D = Effector & { direction3D?: Vector3D }

function forces(gravity: number, effectors: readonly (Effector2D & Effector3D)[]) {
  const acceleration = { x: 0, y: gravity, z: 0 }
  let drag = 0
  for (const field of effectors) {
    if (!field.enabled || !field.affects.includes('particles')) continue
    if (field.effect === 'drag') drag += Math.max(0, field.strength)
    if (field.effect !== 'wind') continue
    const direction = field.direction3D ?? (field.direction2D && { ...field.direction2D, z: 0 })
    if (direction) add3D(acceleration, scale3D(normalize3D(direction), field.strength), acceleration)
  }
  return { acceleration, drag }
}

function directions({ direction: [x, y, z], spread }: Emitter, plane: boolean) {
  if (plane && z !== 0) throw new RangeError('The third coordinate of a 2D direction must be 0.')
  const largest = Math.max(Math.abs(x), Math.abs(y), Math.abs(z))
  const forward = normalize3D({ x: x / largest, y: y / largest, z: z / largest })
  const reference = Math.abs(forward.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 }
  const side = normalize3D(cross(reference, forward))
  const up = cross(forward, side)
  const radians = (spread * Math.PI) / 180
  return (offset: number, turn: number) => {
    if (!spread) return forward
    const angle = (2 * offset - 1) * radians
    const around = plane ? side : add3D(scale3D(side, cosine(turn)), scale3D(up, sine(turn)))
    return add3D(scale3D(forward, cosine(angle)), scale3D(around, sine(angle)))
  }
}

function* liveBursts({ repeat, life }: Emitter, elapsed: number) {
  if (elapsed < 0 || !Number.isFinite(elapsed)) return
  const interval = repeat === undefined ? 0 : repeat * ticksPerSecond
  // Decimal periods can miss an exact tick by a rounding error, e.g. 5 × 0.13 seconds at tick 39.
  const tolerance = elapsed * Number.EPSILON * 2
  const latest = interval ? Math.floor((elapsed + tolerance) / interval) : 0
  if (!Number.isSafeInteger(latest)) return
  // Visit only live bursts, even after seeking hours into a repeating effect.
  for (let burst = latest; burst >= 0; burst--) {
    const ticks = elapsed - burst * interval
    if (ticks + tolerance >= life * ticksPerSecond) break
    yield { burst, age: secondsFromTicks(ticks <= tolerance ? 0 : ticks) }
  }
}

function particlesAt(
  emitter: Emitter,
  { startTick, tick, tickProgress }: EmitterTime,
  { plane, acceleration, drag }: ReturnType<typeof forces> & { plane: boolean },
) {
  const elapsed = tick - startTick + tickProgress
  const direction = directions(emitter, plane)
  const particles: Particle3D[] = []
  for (const { burst, age } of liveBursts(emitter, elapsed)) {
    const size = emitter.fade === 'shrink' ? emitter.size * (1 - age / emitter.life) : emitter.size
    const seed = emitter.seed ^ Math.imul(startTick, 0x9e3779b1) ^ Math.imul(burst, 0x85ebca77)
    const drift = scale3D(acceleration, (age * age) / 2)
    for (let index = 0; index < emitter.count; index++) {
      const random = seededRandom(seed ^ Math.imul(index, 0xc2b2ae3d))
      const speed = lerp(emitter.speed.least, emitter.speed.most, random())
      const heading = direction(random(), random() * 2 * Math.PI)
      const colour = emitter.colours[Math.floor(random() * emitter.colours.length)]!
      const travel = scale3D(heading, (speed * age) / (1 + drag * age))
      particles.push({ age, size, colour, position3D: add3D(travel, drift) })
    }
  }
  return particles
}

/**
 * Offsets in pixels. Pass only the effectors covering the emitter.
 * @param emitter - Particle source settings.
 * @param time - Emission and sampling ticks.
 * @param effectors - Forces covering the source.
 */
export function particlesAt2D(
  emitter: Emitter,
  time: EmitterTime,
  effectors: readonly Effector2D[] = [],
): readonly (ParticleLook & { position2D: Vector2D })[] {
  return particlesAt(emitter, time, { plane: true, ...forces(emitter.gravity, effectors) }).map(
    ({ position3D: { x, y }, age, size, colour }) => ({ age, size, colour, position2D: { x, y } }),
  )
}

/**
 * Offsets in metres. Pass only the effectors covering the emitter.
 * @param emitter - Particle source settings.
 * @param time - Emission and sampling ticks.
 * @param effectors - Forces covering the source.
 */
export function particlesAt3D(
  emitter: Emitter,
  time: EmitterTime,
  effectors: readonly Effector3D[] = [],
): readonly Particle3D[] {
  return particlesAt(emitter, time, { plane: false, ...forces(emitter.gravity, effectors) })
}
