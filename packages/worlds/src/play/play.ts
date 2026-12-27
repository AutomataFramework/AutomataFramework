import { gameTick } from '@automataframework/core'
import type { ResolvedScene } from '@automataframework/3d/scene'
import {
  Events,
  type Simulation,
  normalize3D,
  playSound,
  ticksPerSecond,
  ticksFromSeconds,
  type Ticking,
  type Vector3D,
  type WorldQuery3D,
  type RuleMemory,
} from '@automataframework/core'
import { hurt, kill, type Life } from '@automataframework/extensions/life'
import { reachCheckpoint, useDoor, type Levels } from '@automataframework/extensions/levels'
import { completeGoal, type GoalsFile } from '@automataframework/extensions/goals'
import {
  bodyPosition3D,
  placeBody3D,
  setBodyVelocity3D,
  touches3D,
  type FloatingCapsule3D,
} from '@automataframework/physics'
import { toMap2D, type MapPlane } from '../agents/plane.ts'
import type { Area } from './area.ts'

type Capsule = FloatingCapsule3D & { gravityScale?: number; motion?: unknown }
type Pieces = {
  capsule: Capsule
  life: Life
  levels: Levels
  goals: GoalsFile
  memory: RuleMemory
  scene: ResolvedScene
}
/** Tracks checkpoints, respawn position and fall timing. */
export type WorldPlay = {
  respawn3D: Vector3D | null
  checkpoint: string | null
  fallAt: number | null
  appearedAt: number
}
const origin = { x: 0, y: 0, z: 0 }
/** Creates initial checkpoint and respawn state. */
export function createWorldPlay(): WorldPlay {
  return { respawn3D: null, checkpoint: null, fallAt: null, appearedAt: -ticksPerSecond }
}

function appear(simulation: Simulation, play: WorldPlay, capsule: Capsule, position: Vector3D, tick: number) {
  placeBody3D(simulation, capsule.id, position)
  setBodyVelocity3D(simulation, capsule.id, origin)
  delete capsule.motion
  capsule.grounded = false
  capsule.steadyFrames = 0
  capsule.ground = null
  capsule.landed = null
  capsule.gravityScale = 1
  play.fallAt = null
  play.appearedAt = tick
}

/**
 * Places a character at a named scene location.
 * @param simulation - Simulation that owns the state.
 * @param play - World progress to update.
 * @param capsule - Character controller.
 * @param scene - Scene containing the destination.
 * @param name - Destination name.
 * @param query - Collision and ground queries.
 * @param tick - Current simulation tick.
 * @param cameraPosition3D - Camera position for placement.
 */
export function appearAt(
  simulation: Simulation,
  play: WorldPlay,
  capsule: Capsule,
  scene: ResolvedScene,
  name: string,
  query: WorldQuery3D,
  tick: number,
  cameraPosition3D?: Vector3D,
): boolean {
  const start = scene.objects.find((item) => {
    const marker = item.components?.start3D as { name?: string } | undefined
    return marker && (marker.name ?? item.id) === name
  })
  if (!start) return false
  const { world } = start
  const x = world[12]!,
    z = world[14]!
  const { height, hoverHeight, groundMask } = capsule.floating
  const hit = query.ground({ x, y: world[13]!, z }, 1e6, { skip: [capsule.id], mask: groundMask })
  if (!hit) return false
  const position = { x, y: hit.position3D.y + height / 2 + hoverHeight, z }
  appear(simulation, play, capsule, position, tick)
  play.respawn3D = position
  play.checkpoint = null
  const facing = cameraPosition3D
    ? { x: cameraPosition3D.x - x, y: 0, z: cameraPosition3D.z - z }
    : { x: world[8]!, y: 0, z: world[10]! }
  if (facing.x || facing.z) capsule.facing3D = normalize3D(facing)
  return true
}

/**
 * Advances world gameplay including checkpoint and fall handling.
 * @param simulation - Simulation that owns the state.
 * @param play - World progress to update.
 * @param state - Simulation clock.
 */
export function updateWorldPlay(
  simulation: Simulation,
  play: WorldPlay,
  state: Ticking,
  { capsule, life, levels, goals, memory, scene }: Pieces,
  { fallBelow = -10, mapPlane = { origin3D: origin, scale: 1 } }: { fallBelow?: number; mapPlane?: MapPlane } = {},
): void {
  const tick = gameTick(state)
  const position = bodyPosition3D(simulation, capsule.id)
  const first = !play.respawn3D
  play.respawn3D ??= { ...position }
  if (position.y < fallBelow) play.fallAt ??= tick
  else play.fallAt = null
  const fallen = play.fallAt !== null && tick - play.fallAt + 1 >= ticksFromSeconds(0.6)
  if (fallen) appear(simulation, play, capsule, play.respawn3D, tick)
  const safeUntil = play.appearedAt + ticksPerSecond
  if (tick < safeUntil) {
    life.health.safeUntil = Math.max(life.health.safeUntil, safeUntil)
    capsule.landed = null
  }
  if (first || tick === play.appearedAt)
    life.respawn = { level: levels.now, position2D: toMap2D(mapPlane, play.respawn3D) }
  if (tick === play.appearedAt) return simulation.trigger(Events.teleported, undefined)
  let gravity: number | undefined
  for (const { area, body, phase } of touches3D(simulation)) {
    if (body !== capsule.id || phase === 'leave') continue
    const object = scene.objects.find((item) => item.id === area)
    const data = object?.components?.area3D as Area | undefined
    if (!data || !object) continue
    if (data.kind === 'gravity') gravity = Math.min(gravity ?? data.scale, data.scale)
    if (data.kind === 'danger') hurt(simulation, state, life, data.amount)
    if (phase !== 'enter') continue
    switch (data.kind) {
      case 'death':
        if (tick >= safeUntil) kill(simulation, state, life)
        break
      case 'checkpoint': {
        if (play.checkpoint === area && life.respawn.level === levels.now) break
        const { world } = object
        const here = { x: world[12]!, y: world[13]!, z: world[14]! }
        if (reachCheckpoint(simulation, life, levels, toMap2D(mapPlane, here))) {
          play.checkpoint = area
          play.respawn3D = here
          playSound(simulation, data.sound, { position3D: here })
        }
        break
      }
      case 'door':
        useDoor(state, levels, data)
        break
      case 'win':
      case 'final':
        completeGoal(simulation, goals, memory, data.goal)
    }
  }
  capsule.gravityScale = gravity ?? 1
}
