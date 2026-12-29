import { rendererShared, type Renderer, type SimulationView } from '@automataframework/core'
import { blendPose, progress } from '../../camera-rig/poses.ts'
import { camerasKind } from '../../camera-content/settings.ts'
import { cameraState3D } from '../../camera-rig/rig.ts'
import type { CameraRig } from '../../camera-content/requests.ts'
import { photoShot, type PhotoCamera } from '../photo/photo.ts'
import type { ResolvedScene } from '../../scene/resolve.ts'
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
  const { current: rig, blend } = simulation.shared(cameraState3D).state
  const drawing = renderer.shared(drawnRig)
  if (rig?.mode === 'photo' && photoCamera) {
    const camera = photoCamera(rig, renderer.now?.() ?? renderer.milliseconds)
    if (camera) {
      drawing.adapter.reset()
      drawing.photo = { pose: structuredClone(camera.pose), roll: camera.roll }
      return {
        saved: rig.pose,
        shot: photoShot(camera),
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
    return { saved: rig.pose, shot, fades: prepared?.fades ?? {} }
  }
  drawing.photo = undefined
  if (rig && (rig.mode === 'orbit' || rig.mode === 'shoulder')) {
    const shakeRoom = simulation.content(camerasKind, rig.id).shoulder.armRadius
    if (shakeRoom !== defaultShakeRoom) {
      const shot = { ...(prepared?.shot ?? rig.pose), shakeRoom }
      return { saved: rig.pose, shot, fades: prepared?.fades ?? {} }
    }
  }
  return prepared
}
