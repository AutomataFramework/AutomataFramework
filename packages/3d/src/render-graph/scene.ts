import { attachment } from '../geometry/attachment.ts'
import { Color, Vector4, OrthographicCamera, PerspectiveCamera, type Camera, type RenderTarget } from 'three/webgpu'
import { texture } from 'three/tsl'
import type { RenderOwner } from '@automataframework/core/render'
import { renderBatches } from '../figure-draw/render/pass.ts'
import type { CameraView3D } from '../figure-draw/frame.ts'
import type { FrameView3D, ScenePass3D } from './types.ts'

function viewCamera() {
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

export const afterSolid = attachment<FrameView3D, () => void>()
function draw(owner: RenderOwner, pass: ScenePass3D, frame: FrameView3D, camera: Camera) {
  if (pass.scene) {
    const previous = owner.renderer.lighting
    try {
      if (pass.lighting) owner.renderer.lighting = pass.lighting
      owner.renderer.render(pass.scene, camera)
    } finally {
      owner.renderer.lighting = previous
    }
    return
  }
  const colour = pass.into?.texture ?? owner.targets.get(pass.colour ?? 'colour')
  const { solid, faded } = frame.draws
  if (pass.draws !== 'clear') renderBatches(owner, colour, solid, camera)
  if (pass.draws && pass.draws !== 'clear') return
  if (pass.draws === 'clear' && owner.renderer.autoClear) owner.renderer.clear()
  owner.renderer.autoClear = false
  for (const group of faded) renderBatches(owner, colour, { draws: group.draws, blend: true }, camera)
}

export function scenePass(owner: RenderOwner, pass: ScenePass3D) {
  const { renderer, targets } = owner
  const { outputs = [], into, clear, colour = 'colour', depth = 'depth' } = pass
  if (
    (colour === 'owner' || outputs.includes('owner') || into?.target.textures.some((part) => part.name === 'owner')) &&
    pass.draws !== 'solid'
  )
    throw Error(`"${pass.name}" can write owner only for solid draws.`)
  if (colour === null && (!pass.scene || into || outputs.length))
    throw Error(`"${pass.name}" needs a prepared scene and no colour outputs to draw depth alone.`)
  const attachments = colour === null ? [] : [colour, ...outputs]
  const target = (): RenderTarget =>
    into?.target ??
    owner.target(
      attachments.map((name) => targets.get(name)),
      targets.get(depth),
    )
  const initial = target()
  const pictures = Object.fromEntries(
    attachments.map((name, index) => {
      const part = initial.textures[index]
      if (!part || (index && part.name !== name)) throw Error(`"${pass.name}" has no output "${name}".`)
      return [name, texture(part)]
    }),
  )
  if (initial.depthTexture) pictures[depth] = texture(initial.depthTexture)
  const camera = viewCamera()
  const previous = new Color()
  const viewport = new Vector4()
  const background = clear && new Color().fromArray(clear)
  return {
    pictures,
    run(frame: FrameView3D) {
      // Bind the exact owner attachments, including a history pair that may have turned since build.
      const current = target()
      attachments.forEach((name, index) => {
        pictures[name]!.value = current.textures[index]!
      })
      if (current.depthTexture) pictures[depth]!.value = current.depthTexture
      const view = camera(
        pass.camera?.(frame) ?? frame.camera,
        pass.viewport ? pass.viewport[2] / pass.viewport[3] : current.width / current.height,
      )
      viewport.copy(current.viewport)
      const auto = renderer.autoClear
      const alpha = renderer.getClearAlpha()
      renderer.getClearColor(previous)
      try {
        if (clear) background?.fromArray(clear)
        if (pass.viewport) current.viewport.set(...pass.viewport)
        renderer.setRenderTarget(current)
        renderer.autoClear = !!background
        if (background) renderer.setClearColor(background, clear?.[3] ?? 1)
        draw(owner, pass, frame, view)
        if (pass.draws === 'solid' && outputs.includes('owner')) afterSolid.get(frame)?.()
      } finally {
        current.viewport.copy(viewport)
        renderer.autoClear = auto
        renderer.setClearColor(previous, alpha)
      }
    },
  }
}
