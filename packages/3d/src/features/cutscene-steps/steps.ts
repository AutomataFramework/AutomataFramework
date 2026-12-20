import { add3D, normalize3D, ticksFromSeconds, type Vector3D } from '@automataframework/core'
import { forward3D } from '../camera-angles/angles.ts'
import { sceneCameras3D, sceneRails3D } from '../camera-scene/targets.ts'
import { railPoint3D } from '../rail/rail.ts'
import type { Cameras3D } from '../camera-director/director.ts'
import {
  cutsceneView3D,
  settleCameras3D,
  type CutsceneCamera3D,
  type CutsceneScene3D,
  type CutsceneShot3D,
} from '../cutscene-camera/camera.ts'

export type CutsceneStepEvent3D<Subject = undefined> = { tick: number; player?: number; subject?: Subject }
export type CutsceneStepData3D = Record<string, number | boolean | string>
type Values = Record<string, unknown>
export type CutsceneStep3D<Subject = undefined> = {
  run(event: CutsceneStepEvent3D<Subject>, params: Values, own: CutsceneStepData3D): 'running' | 'done'
  finish(event: CutsceneStepEvent3D<Subject>, params: Values, own: CutsceneStepData3D): void
}
export const cutsceneStepNames3D = [
  'camera.cut',
  'camera.move',
  'camera.orbit',
  'camera.rail',
  'camera.blend',
  'camera.reset',
] as const
type Name = (typeof cutsceneStepNames3D)[number]
type State = { cutscene: CutsceneCamera3D; cameras: Cameras3D; scene: CutsceneScene3D }

function startShot({ cutscene, cameras, scene }: State, own: CutsceneStepData3D): CutsceneShot3D {
  if (own.elapsed === undefined) {
    const { position3D, target3D, fieldOfView } = cutsceneView3D(cutscene, cameras, scene.settings)
    Object.assign(own, {
      startPositionX: position3D.x,
      startPositionY: position3D.y,
      startPositionZ: position3D.z,
      startTargetX: target3D.x,
      startTargetY: target3D.y,
      startTargetZ: target3D.z,
      startFieldOfView: fieldOfView,
      elapsed: 0,
    })
  }
  return {
    position3D: { x: Number(own.startPositionX), y: Number(own.startPositionY), z: Number(own.startPositionZ) },
    target3D: { x: Number(own.startTargetX), y: Number(own.startTargetY), z: Number(own.startTargetZ) },
    fieldOfView: Number(own.startFieldOfView),
  }
}

function destination(start: CutsceneShot3D, params: Values, scene: CutsceneScene3D) {
  const fieldOfView = (params.fieldOfView as number | undefined) ?? start.fieldOfView
  if (params.object === undefined)
    return {
      position3D: { ...(params.position3D as Vector3D) },
      target3D: { ...(params.target3D as Vector3D) },
      fieldOfView,
    }
  const mark = scene.resolved.objects.find((item) => item.id === params.object)
  if (!mark) throw new Error(`The scene has no object named "${params.object}".`)
  const { world } = mark
  const position3D = { x: world[12]!, y: world[13]!, z: world[14]! }
  const direction = normalize3D({ x: -world[8]!, y: -world[9]!, z: -world[10]! })
  return { position3D, target3D: add3D(position3D, direction), fieldOfView }
}

// A share of one takes the endpoint directly, including when finish precedes the first tick.
function picture(
  name: Name,
  start: CutsceneShot3D,
  params: Values,
  scene: CutsceneScene3D,
  share: number,
): CutsceneShot3D | null {
  const mix = (from: number, to: number) => (share === 1 ? to : from + (to - from) * share)
  function point(from: Vector3D, to: Vector3D) {
    return { x: mix(from.x, to.x), y: mix(from.y, to.y), z: mix(from.z, to.z) }
  }
  const { position3D, target3D, fieldOfView } = start
  switch (name) {
    case 'camera.cut':
    case 'camera.move': {
      const end = destination(start, params, scene)
      return {
        position3D: point(position3D, end.position3D),
        target3D: point(target3D, end.target3D),
        fieldOfView: mix(fieldOfView, end.fieldOfView),
      }
    }
    case 'camera.orbit': {
      const around = params.around3D as Vector3D
      const facing = forward3D(Number(params.degrees) * share)
      const x = position3D.x - around.x
      const z = position3D.z - around.z
      return {
        position3D: {
          x: around.x - x * facing.z - z * facing.x,
          y: position3D.y,
          z: around.z + x * facing.x - z * facing.z,
        },
        target3D: point(target3D, around),
        fieldOfView,
      }
    }
    case 'camera.rail': {
      const rail = sceneRails3D(scene.resolved).find((item) => item.id === params.rail)
      if (!rail) throw new Error(`The scene has no rail named "${params.rail}".`)
      const from = Number(params.from ?? 0)
      const to = Number(params.to ?? rail.points3D.length - 1)
      if (Math.max(from, to) > rail.points3D.length - 1 || Math.min(from, to) < 0)
        throw new Error(`Use from and to between 0 and ${rail.points3D.length - 1} on rail "${rail.id}".`)
      return {
        position3D: railPoint3D(rail, mix(from, to)),
        target3D: { ...((params.target3D as Vector3D) ?? target3D) },
        fieldOfView,
      }
    }
    case 'camera.blend':
    case 'camera.reset':
      return share === 1 ? null : start
  }
}

export function cutsceneSteps3D<Subject = undefined>(
  read: (event: CutsceneStepEvent3D<Subject>) => State,
): Record<Name, CutsceneStep3D<Subject>> {
  function step(name: Name): CutsceneStep3D<Subject> {
    const handingBack = name === 'camera.blend' || name === 'camera.reset'
    function advance(event: CutsceneStepEvent3D<Subject>, params: Values, own: CutsceneStepData3D, finish: boolean) {
      const state = read(event)
      const { cutscene, cameras, scene } = state
      const start = startShot(state, own)
      const seconds = params.seconds ?? (scene.settings ?? cameras.settings).blend.seconds
      const ticks = name === 'camera.cut' ? 0 : ticksFromSeconds(Number(seconds))
      const elapsed = finish ? ticks : Number(own.elapsed) + 1
      const done = elapsed >= ticks
      const progress = done ? 1 : elapsed / ticks
      const share = params.ease === 'straight' ? progress : progress * progress * (3 - 2 * progress)
      const shot = picture(name, start, params, scene, share)
      if (handingBack && own.elapsed === 0) {
        const forced = name === 'camera.reset' ? null : (params.camera as string)
        if (forced !== null && !sceneCameras3D(scene.resolved).some((item) => item.mode && item.id === forced))
          throw new Error(`The scene has no camera named "${forced}".`)
        cameras.forced = forced
        settleCameras3D(cameras, scene)
      }
      cutscene.holder = event.player ?? 'all'
      cutscene.shot = shot
      // endCutscene3D counts this tick after the sequencer runs.
      cutscene.letGo = handingBack && !done ? { ticks, elapsed: elapsed - 1 } : null
      own.elapsed = elapsed
      return done ? 'done' : 'running'
    }
    return {
      run: (event, params, own) => advance(event, params, own, false),
      finish(event, params, own) {
        advance(event, params, own, true)
      },
    }
  }
  return {
    'camera.cut': step('camera.cut'),
    'camera.move': step('camera.move'),
    'camera.orbit': step('camera.orbit'),
    'camera.rail': step('camera.rail'),
    'camera.blend': step('camera.blend'),
    'camera.reset': step('camera.reset'),
  }
}
