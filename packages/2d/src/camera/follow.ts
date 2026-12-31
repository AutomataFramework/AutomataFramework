import type { DeepReadonly, FoundSubject, SecondOrderState2D, Vector2D } from '@automataframework/core'
import * as core from '@automataframework/core'
import type { Camera2D, Cameras2D } from '../scene/cameras.ts'

const seconds = core.secondsFromTicks(1)
const ceiling = core.secondOrderCeiling(1, seconds)

export function followSettings(smoothTicks: number) {
  const frequency = Math.min(ceiling, core.ticksPerSecond / (Math.PI * smoothTicks))
  return { frequency, dampingRatio: 1, initialResponse: 0.5 }
}

type Follow = Omit<SecondOrderState2D, 'value2D'> & { target: string; horizontal: boolean; vertical: boolean }

function aim(from: number, target: number, moving = false, size = 0) {
  if (!size) return target
  const half = size / 2
  const inner = half * 0.9
  if (Math.abs(target - from) > (moving ? inner : half)) return core.clamp(from, target - inner, target + inner)
}

export type Viewport = { width: number; height: number }
export type Frame = Camera2D & { viewport?: Viewport }

export function viewportSize(size = 0) {
  return Number.isFinite(size) && size > 0 ? size : 0
}

export function withinLimits({ x, y }: Vector2D, limits: Cameras2D['limits'], viewport?: Viewport, zoom = 1) {
  if (!limits) return { x, y }
  const { left, top, width, height } = limits
  const padX = Math.min(width, viewportSize(viewport?.width) / zoom) / 2
  const padY = Math.min(height, viewportSize(viewport?.height) / zoom) / 2
  return { x: core.clamp(x, left + padX, left + width - padX), y: core.clamp(y, top + padY, top + height - padY) }
}

export type Tracking = { follow?: Follow; viewport?: Viewport }
export function follow(settings: DeepReadonly<Cameras2D>, target: FoundSubject, rig?: Tracking, previous?: Camera2D) {
  const { zoom, limits } = settings
  const { stillArea, smoothTicks } = settings.follow
  const { key, place } = target
  const bound = (point: Vector2D) => withinLimits(point, limits, rig?.viewport, zoom)
  const last = rig?.follow
  const origin = previous && (!last || last.target === key) ? previous.position2D : undefined
  const x = origin && aim(origin.x, place.x, last?.horizontal, stillArea?.width)
  const y = origin && aim(origin.y, place.y, last?.vertical, stillArea?.height)
  const goal = bound(origin ? { x: x ?? origin.x, y: y ?? origin.y } : place)
  let motion: SecondOrderState2D
  if (origin && smoothTicks > 1) {
    const state = last ? { ...last, value2D: origin } : core.secondOrderState2D(origin)
    motion = core.stepSecondOrder2D(state, goal, followSettings(smoothTicks), seconds)
  } else motion = core.secondOrderState2D(goal)
  const { value2D, velocity2D, previousTarget2D } = motion
  const horizontal = x !== undefined
  const vertical = y !== undefined
  const position2D = bound({ x: horizontal ? value2D.x : goal.x, y: vertical ? value2D.y : goal.y })
  if (!horizontal || position2D.x !== value2D.x) velocity2D.x = 0
  if (!vertical || position2D.y !== value2D.y) velocity2D.y = 0
  if (rig) rig.follow = { target: key, horizontal, vertical, velocity2D, previousTarget2D }
  return { position2D, zoom }
}
