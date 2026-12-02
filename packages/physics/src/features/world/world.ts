import RAPIER from '@dimforge/rapier3d-deterministic-compat'
import { type State, addPart, atan2, context, cos, sin } from '@automataframework/core'
import { fromText, toText } from '../../lib/bytes.ts'

type Point = readonly [number, number, number]
type Live = { world: RAPIER.World; pieces: Map<number, string> }

let loaded: Promise<void> | undefined
let ready = false
/** Loads Rapier (its WebAssembly is inside the package). Wait for it once before a game that uses physics starts. */
export const loadPhysics = (): Promise<void> => (loaded ??= RAPIER.init().then(() => void (ready = true)))

// Each running game has its own world, kept in its context, so two games on one page never share one.
const key = Symbol('physics')
const live = (): Live => {
  const own = context().parts.get(key) as Live | undefined
  if (!own) throw new Error('Physics has not started. Call startPhysics() in the game\'s init.')
  return own
}

/**
 * Starts the running game's physics world (from `init`): gravity pulls down at 9.81 a second, and it steps 60 times a
 * second after each `update` (Update Method). The world is saved into `state.physics` whenever the state becomes
 * JSON (Memento), so the hash, saves, `play` and `replay` all see it.
 */
export function startPhysics(options: { gravity?: number } = {}): void {
  if (!ready) throw new Error('Physics is not loaded yet. Wait for loadPhysics() before the game starts.')
  const parts = context().parts
  ;(parts.get(key) as Live | undefined)?.world.free()
  parts.delete(key)
  const world = new RAPIER.World({ x: 0, y: -(options.gravity ?? 9.81), z: 0 })
  world.timestep = 1 / 60
  const own: Live = { world, pieces: new Map() }
  parts.set(key, own)
  addPart('physics', {
    step: () => own.world.step(),
    save: (state: State<unknown>) => void (state.physics = toText(own.world.takeSnapshot())),
    load(state: State<unknown>) {
      if (typeof state.physics !== 'string') return
      own.world.free()
      own.world = RAPIER.World.restoreSnapshot(fromText(state.physics))
    },
    stop() {
      own.world.free()
      if (parts.get(key) === own) parts.delete(key)
    },
  })
}

/** The running game's Rapier world, for anything the plain calls below do not cover. Never keep it past a load. */
export const physicsWorld = (): RAPIER.World => live().world

/** The level piece's id that a collider belongs to, when it is one. */
export const pieceOf = (collider: number): string | undefined => live().pieces.get(collider)

/**
 * A box: a level piece that never moves (`fixed`, with its `id` for the camera's questions), or a body that falls
 * and tumbles. `at` is its centre, `size` its full size, `rise` tips it into a ramp that climbs that far along x.
 * Gives back the body's number, which the game keeps in its state.
 */
export function addBox(options: {
  at: Point
  size: Point
  fixed?: boolean
  id?: string
  rise?: number
  velocity?: Point
}): number {
  const own = live()
  const [x, y, z] = options.at
  const desc = options.fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic()
  desc.setTranslation(x, y, z)
  if (options.rise) {
    const half = atan2(options.rise, options.size[0]) / 2
    // Turned about z, so the ramp climbs toward +x. Core's own sine keeps the turn the same in every engine.
    desc.setRotation({ x: 0, y: 0, z: sin(half), w: cos(half) })
  }
  const body = own.world.createRigidBody(desc)
  if (options.velocity) body.setLinvel({ x: options.velocity[0], y: options.velocity[1], z: options.velocity[2] }, true)
  const [w, h, d] = options.size
  const collider = own.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2), body)
  if (options.id !== undefined) own.pieces.set(collider.handle, options.id)
  return body.handle
}

/** Where a body's centre is now, as [x, y, z]. */
export function bodyAt(handle: number): [number, number, number] {
  const at = live().world.getRigidBody(handle).translation()
  return [at.x, at.y, at.z]
}

/** How fast a body moves now, as [x, y, z] a second. */
export function bodySpeed(handle: number): [number, number, number] {
  const speed = live().world.getRigidBody(handle).linvel()
  return [speed.x, speed.y, speed.z]
}
