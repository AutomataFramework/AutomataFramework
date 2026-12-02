import { stick } from '../game/game.ts'
import type { Camera, State } from '../game/game.ts'
import { atan2, cos, sin } from '../../lib/trig.ts'
import type { Area, Level } from './level.ts'

type Point = readonly [number, number, number]
const degrees = Math.PI / 180
// How far the camera turns in one tick with the stick all the way over: about 140 degrees a second.
const turnSpeed = 0.04
const zoomSpeed = 0.02

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))
const inside = (from: readonly number[], to: readonly number[], x: number, z: number): boolean =>
  x >= Math.min(from[0] ?? 0, to[0] ?? 0) &&
  x <= Math.max(from[0] ?? 0, to[0] ?? 0) &&
  z >= Math.min(from[1] ?? 0, to[1] ?? 0) &&
  z <= Math.max(from[1] ?? 0, to[1] ?? 0)

/** The area of the level the point is in, if any. */
export const areaAt = (level: Level, at: Point): Area | undefined =>
  level.areas.find((area) => inside(area.from, area.to, at[0], at[2]))

/** True when the point is in one of the level's tight spots, where the orbit camera comes in close. */
export const isTight = (level: Level, at: Point): boolean =>
  level.tight.some((spot) => inside(spot.from, spot.to, at[0], at[2]))

/** The point of a rail nearest `at`, on the ground plane: where a fixed camera stands. */
export function railPoint(rail: readonly Point[], at: Point): [number, number, number] {
  let best: [number, number, number] = [...(rail[0] ?? [0, 0, 0])]
  let bestDistance = Infinity
  for (let i = 0; i + 1 < rail.length; i += 1) {
    const [a, b] = [rail[i] as Point, rail[i + 1] as Point]
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const length = dx * dx + dz * dz
    const t = length === 0 ? 0 : clamp(((at[0] - a[0]) * dx + (at[2] - a[2]) * dz) / length, 0, 1)
    const point: [number, number, number] = [a[0] + dx * t, a[1] + dy * t, a[2] + dz * t]
    const distance = (point[0] - at[0]) ** 2 + (point[2] - at[2]) ** 2
    if (distance < bestDistance) [best, bestDistance] = [point, distance]
  }
  return best
}

function enter(area: Area, last: Camera | undefined, at: Point): Camera {
  const yaw = area.yaw === undefined ? (last?.yaw ?? 0) : area.yaw * degrees
  const pitch = (area.pitch ?? (area.mode === 'orbit' ? 50 : 15)) * degrees
  return { mode: area.mode, yaw: facing(area, at) ?? yaw, pitch, zoom: 1, area: area.id }
}

// A fixed camera faces the player from its rail, so its turn comes from where the player is.
function facing(area: Area, at: Point): number | undefined {
  if (area.mode !== 'fixed' || !area.rail) return undefined
  const from = railPoint(area.rail, at)
  return atan2(at[2] - from[2], at[0] - from[0])
}

/**
 * The camera's turn for this tick, from the `camera` and `zoom` sticks and the area the player (`at`) is in. Call it
 * from `update`: it is part of the state, so movement can follow it and a replay sees the same. Crossing into
 * another area is a cut: the new area's mode and numbers take over at once.
 */
export function updateCamera(state: State<unknown>, level: Level, at: Point): Camera {
  const area = areaAt(level, at)
  let camera = state.camera
  if (!camera) camera = enter(area ?? (level.areas[0] as Area), undefined, at)
  else if (area && area.id !== camera.area) camera = enter(area, camera, at)
  const own = level.areas.find((one) => one.id === camera.area)
  if (camera.mode === 'fixed') camera.yaw = (own && facing(own, at)) ?? camera.yaw
  else {
    const [turn, tilt] = stick('camera')
    camera.yaw = camera.yaw + turn * turnSpeed
    // Keep the turn between -π and π, so a long play does not grow the number without end.
    if (camera.yaw > Math.PI) camera.yaw -= 2 * Math.PI
    else if (camera.yaw < -Math.PI) camera.yaw += 2 * Math.PI
    const [low, high] = camera.mode === 'orbit' ? [20, 80] : [-20, 50]
    camera.pitch = clamp(camera.pitch + tilt * turnSpeed, low * degrees, high * degrees)
    camera.zoom = clamp(camera.zoom + stick('zoom')[1] * zoomSpeed, 0.5, 1.6)
  }
  state.camera = camera
  return camera
}

/**
 * Which way a stick walks on the ground, as [x, z], so that up on the stick always walks away from the camera and
 * right walks to the camera's right.
 */
export function moveFromCamera(push: readonly [number, number], yaw: number): [number, number] {
  const [forwardX, forwardZ] = [cos(yaw), sin(yaw)]
  const [ahead, side] = [-push[1], push[0]]
  return [forwardX * ahead - forwardZ * side, forwardZ * ahead + forwardX * side]
}

/** Where the camera looks from, ahead of the player by its turn: the forward way on the ground, as [x, z]. */
export const forwardOf = (yaw: number): [number, number] => [cos(yaw), sin(yaw)]
