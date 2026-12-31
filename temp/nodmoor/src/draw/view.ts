// Where the camera stands round Oti. Everything that is flat turns with it.
import type { Quaternion } from '@automataframework/core'

let frame = 0
const shown = new WeakMap<object, { frame: number; value: number }>()
/** Goes to `goal` over a few frames: out of the way quickly, and back slowly. One answer for each thing in each frame. */
export function eased(thing: object, goal: number) {
  const last = shown.get(thing)
  if (last?.frame === frame) return last.value
  const fresh = !last || frame - last.frame > 1
  const value = fresh ? goal : goal < last.value ? Math.max(goal, last.value - 0.09) : Math.min(goal, last.value + 0.03)
  shown.set(thing, { frame, value })
  return value
}
/** Radians round the upright axis. At 0 the camera looks along -z. */
export const view = { yaw: 0, sin: 0, cos: 1 }
export function turnView(yaw: number) {
  frame += 1
  Object.assign(view, { yaw, sin: Math.sin(yaw), cos: Math.cos(yaw) })
}
/** The same step as the screen sees it: to the right, and towards us. */
export const seen = (x: number, z: number) => ({
  side: x * view.cos - z * view.sin,
  front: x * view.sin + z * view.cos,
})
/** A turn made for a camera at 0, for where the camera is now. */
export function facingUs({ x, y, z, w }: Quaternion): Quaternion {
  const [s, c] = [Math.sin(view.yaw / 2), Math.cos(view.yaw / 2)]
  return { x: c * x + s * z, y: c * y + s * w, z: c * z - s * x, w: c * w - s * y }
}
/** 0 when nearer than `from`, 1 when `over` further than that. */
const ease = (far: number, from: number, over: number) => Math.min(1, Math.max(0, (far - from) / over))
/**
 * How much shows of something that stands `front` nearer to us than Oti and `side` beside her: 1 for all of it, and
 * `least` when it would cover her. `wide` is half its width and `tall` how far off it still reaches up to her.
 */
export function thins(side: number, front: number, wide: number, tall: number, least: number) {
  const clear = Math.max(ease(Math.abs(side), wide, 0.45), 1 - ease(front, 0, 0.35), ease(front, tall, 0.8))
  return least + (1 - least) * clear
}
