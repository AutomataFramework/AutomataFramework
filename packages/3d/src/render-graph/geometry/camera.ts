import { OrthographicCamera, PerspectiveCamera } from 'three/webgpu'
import type { CameraView3D } from '../../figure-draw/frame.ts'
export function viewCamera() {
  const perspective = new PerspectiveCamera()
  const orthographic = new OrthographicCamera()
  return (view: CameraView3D, aspect: number) => {
    const { projection, position3D, target3D, up3D = { x: 0, y: 1, z: 0 }, near, far } = view
    const camera = projection.type === 'perspective' ? perspective : orthographic
    if (projection.type === 'perspective') Object.assign(perspective, { aspect, fov: projection.fieldOfView })
    else {
      const half = projection.height / 2
      Object.assign(orthographic, { top: half, bottom: -half, left: -aspect * half, right: aspect * half })
    }
    camera.near = near
    camera.far = far
    camera.position.copy(position3D)
    camera.up.copy(up3D)
    camera.lookAt(target3D.x, target3D.y, target3D.z)
    camera.updateProjectionMatrix()
    return camera
  }
}

export { cameraAxes, type CameraView3D } from '../../cameras/camera.ts'
