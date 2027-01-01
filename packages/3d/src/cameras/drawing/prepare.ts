import {
  entitiesOf,
  gameTick,
  hostOf,
  motionLevel,
  rendererShared,
  type Renderer,
  type SimulationView,
} from '@automataframework/core'
import { blendPose, progress } from '../../camera-rig/poses.ts'
import { camerasKind, type CameraSettings } from '../../camera-content/settings.ts'
import { presentation } from '../../camera-physical/schema.ts'
import { cameraState3D } from '../../camera-rig/rig.ts'
import type { CameraRig } from '../../camera-content/requests.ts'
import { photoShot, type PhotoCamera } from '../photo/photo.ts'
import type { ResolvedScene } from '../../scene/resolve.ts'
import { headMask } from '../../follow-look/first-person/index.ts'
import { followLookShot } from '../../camera-modes/index.ts'
import type { Shot } from '../camera.ts'
import { prepareSway } from '../sway/state.ts'
import { defaultShakeRoom } from '../shake.ts'
import { cameraDrawing } from './adapter.ts'
import { frameOf, type CameraQuery } from './frame.ts'

export type PhotoCameraProvider = (rig: CameraRig, milliseconds: number) => PhotoCamera | undefined

export const drawnRig = rendererShared('drawn camera rig', {
  create: () => ({ adapter: cameraDrawing(), photo: undefined as Pick<PhotoCamera, 'pose' | 'roll'> | undefined }),
  shutdown(drawing) {
    drawing.adapter.reset()
    drawing.photo = undefined
  },
})
export function prepareRig(
  simulation: SimulationView,
  renderer: Renderer,
  scene?: ResolvedScene,
  query?: CameraQuery,
  photoCamera?: PhotoCameraProvider,
) {
  const { current: rig, blend, active, drives, runs } = simulation.shared(cameraState3D).state
  prepareSway(renderer, gameTick(simulation), active ?? '', !!blend)
  const drawing = renderer.shared(drawnRig)
  if (rig?.mode === 'photo' && photoCamera) {
    const camera = photoCamera(rig, renderer.now?.() ?? renderer.milliseconds)
    if (camera) {
      drawing.adapter.reset()
      drawing.photo = { pose: structuredClone(camera.pose), roll: camera.roll }
      return {
        saved: rig.pose,
        shot: {
          ...photoShot(camera),
          ...presentation(rig),
          focusDistance: camera.focusDistance,
          focusStrength: camera.focusStrength,
        },
        fades: {},
        photo: { filter: camera.filter, exposure: camera.exposure },
      }
    }
  }
  const prepared = drawing.adapter.prepare(frameOf(simulation, renderer, scene, query))
  // The saved blend starts at the held pose. Only this renderer knows where the flight ended.
  if (drawing.photo && rig && blend) {
    const share = progress(blend.elapsed, blend.ticks, blend.straight)
    const pose = blendPose(drawing.photo.pose, prepared?.shot ?? rig.pose, share, false)
    const shot = photoShot({ pose, roll: drawing.photo.roll * (1 - share) })
    return { saved: rig.pose, shot: { ...shot, ...presentation(rig) }, fades: prepared?.fades ?? {} }
  }
  drawing.photo = undefined
  if (!rig) return prepared
  const drive = drives[active ?? '']
  const camera = drive?.camera
  const head = drive?.head ?? blend?.head
  let shot: Shot = prepared?.shot ?? rig.pose
  if (camera) {
    const settings = simulation.content(camerasKind, rig.id) as CameraSettings
    const motion = motionLevel(renderer)
    const config = drive?.firstPerson ? { ...settings, firstPerson: drive.firstPerson } : settings
    if (camera.mode === 'firstPerson' || motion) {
      const view = followLookShot(camera, config, motion)
      if (camera.mode === 'firstPerson') {
        delete view.mask
        shot = { ...view, ...shot }
      }
      if (motion) {
        const full = followLookShot(camera, config)
        const share = blend ? progress(blend.elapsed, blend.ticks, blend.straight) : 1
        const rise = (view.position3D.y - full.position3D.y) * share
        const aim = (view.target3D.y - full.target3D.y) * share
        shot = {
          ...shot,
          position3D: { ...shot.position3D, y: shot.position3D.y + rise },
          target3D: { ...shot.target3D, y: shot.target3D.y + aim },
        }
        if (shot.projection?.type === 'perspective') {
          const widening = full.fieldOfView! - view.fieldOfView!
          shot.projection = { type: 'perspective', fieldOfView: shot.projection.fieldOfView - widening * share }
        }
      }
    }
    if (camera.mode !== 'firstPerson' && settings.shoulder.armRadius !== defaultShakeRoom)
      shot = { ...shot, shakeRoom: settings.shoulder.armRadius }
  }
  if (head) {
    const subject = entitiesOf(hostOf(simulation.state).world)[head.subject]
    if (subject !== undefined) shot = { ...shot, mask: headMask(subject, head.pivot3D, head.within) }
  }
  if (active && runs && Object.values(runs).includes(active)) shot = { ...shot, cutscene: true }
  if (rig.atmosphere || rig.physical) shot = { ...shot, ...presentation(rig) }
  if (shot !== (prepared?.shot ?? rig.pose)) return { saved: rig.pose, shot, fades: prepared?.fades ?? {} }
  return prepared
}
