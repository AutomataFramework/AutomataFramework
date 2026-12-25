import { OrthographicCamera, Scene } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import { renderBatches } from '../figure-draw/render/pass.ts'
import type { FrameView3D } from './types.ts'

export function displayPass(owner: RenderOwner) {
  const { targets, renderer } = owner
  const camera = new OrthographicCamera()
  const scene = new Scene()
  return ({ draws }: FrameView3D) => {
    const screen = targets.get('screen')
    const auto = renderer.autoClear
    try {
      renderer.setRenderTarget(owner.target([screen]))
      renderer.autoClear = false
      renderBatches(owner, screen, { draws: draws.raw!, sceneDepth: targets.get('depth') }, camera, scene)
    } finally {
      renderer.autoClear = auto
    }
  }
}
