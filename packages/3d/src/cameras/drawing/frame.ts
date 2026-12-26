import {
  add3D,
  findSubject,
  length3D,
  gameTick,
  scale3D,
  secondsFromTicks,
  subtract3D,
  type Subject,
  type Renderer,
  type SimulationView,
  type Vector3D,
  type WorldQuery3D,
} from '@automataframework/core'
import { camerasKind3D } from '../../camera-content/settings.ts'
import { path3D } from '../../camera-content/path.ts'
import { cameraState3D } from '../../camera-rig/rig.ts'
import { progress } from '../../camera-rig/poses.ts'
import type { ResolvedScene3D } from '../../scene/resolve.ts'
import { fadeable3D } from '../targets.ts'
import { cameraSweep3D } from '../collision.ts'
import { fadeSweep3D } from '../sweep.ts'
import { wallFade3D } from '../fade.ts'

export type CameraQuery = (simulation: SimulationView) => WorldQuery3D | null
export function frameOf(simulation: SimulationView, renderer: Renderer, scene?: ResolvedScene3D, query?: CameraQuery) {
  const { state } = simulation.shared(cameraState3D)
  const rig = state.current
  if (!rig) return
  const settings = simulation.content(camerasKind3D, rig.id)
  if (
    settings.body !== 'OrbitFollowBody' &&
    settings.body !== 'SplineDollyBody' &&
    settings.aim !== 'PanTiltAim' &&
    settings.aim !== 'HardLookAtAim' &&
    !settings.extensions?.some((name) => name === 'ConfinerExtension' || name === 'FollowZoomExtension')
  )
    return
  const active = state.active ?? ''
  const request = state.shots.find((shot) => shot.id === active)?.request
  const name = request?.camera ?? (active.startsWith('area:') ? active.slice(5) : undefined)
  const camera = scene?.objects.find((item) =>
    name ? item.id === name : (item.components?.camera3D as { default?: boolean })?.default,
  )
  const rail = request?.rail?.id ?? (camera?.components?.camera3D as { rail?: string })?.rail ?? settings.rail?.id
  const subject = (request?.target ?? settings.target) as Subject | undefined
  const place = subject === undefined || subject === -1 ? undefined : findSubject(simulation, subject)?.place
  const target = {
    body: String(subject ?? ''),
    position3D:
      place && 'z' in place
        ? { ...place, z: Number(place.z) }
        : subtract3D(rig.pose.target3D, { x: 0, y: settings.shoulder.headHeight, z: 0 }),
  }
  const tick = gameTick(simulation)
  const blend = state.blend
  return {
    rig,
    settings,
    active,
    priority: request?.priority ?? 0,
    tick,
    time: secondsFromTicks(tick + renderer.tickProgress),
    blend: blend && { from: blend.from, share: progress(blend.elapsed, blend.ticks, blend.straight) },
    path: rig.mode === 'rail' && rail ? simulation.content(path3D, rail) : undefined,
    at: state.drives[active]?.value ?? 0,
    volume: camera?.region ? camera : scene?.objects.find((item) => item.id === rig.id),
    query: query?.(simulation) ?? null,
    target,
    fadeable: scene ? fadeable3D(scene) : [],
  }
}
export type CameraFrame = NonNullable<ReturnType<typeof frameOf>>

export function shorten(frame: CameraFrame, eye: Vector3D) {
  const {
    query,
    target,
    fadeable,
    settings: { shoulder },
  } = frame
  const pivot = add3D(target.position3D, { x: 0, y: shoulder.headHeight, z: 0 })
  const result = cameraSweep3D(
    query,
    pivot,
    eye,
    shoulder.armRadius,
    { mask: shoulder.armMask, skip: [target.body, ...fadeable] },
    shoulder.armLeast,
  )
  if (!result.hit) return eye
  const offset = subtract3D(eye, pivot)
  const length = length3D(offset)
  return length ? add3D(pivot, scale3D(offset, result.distance / length)) : eye
}

export function wallOpacity() {
  let tick = -1
  let walls = { fades: {} as Record<string, number>, holds: {} as Record<string, number> }
  let before = walls
  return (frame: CameraFrame, eye: Vector3D) => {
    const blockers = fadeSweep3D(frame.query, frame, eye, frame.settings.shoulder)
    if (tick !== frame.tick) before = walls
    tick = frame.tick
    walls = wallFade3D(before.fades, blockers, before)
    return walls.fades
  }
}
