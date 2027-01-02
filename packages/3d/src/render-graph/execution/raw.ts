import { OrthographicCamera } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import { batchPass } from '../../figure-draw/render/pass.ts'
import type { FrameView3D } from '../types.ts'

export function displayPass(owner: RenderOwner, figures?: import('../look.ts').FigureShaders) {
  const { targets, renderer } = owner
  const camera = new OrthographicCamera()
  const batches = batchPass(owner, undefined, figures)
  function run({ draws }: FrameView3D) {
    const screen = targets.get('screen')
    const auto = renderer.autoClear
    batches.begin()
    try {
      renderer.setRenderTarget(owner.target([screen]))
      renderer.autoClear = false
      batches.draw(screen, { draws: draws.raw!, sceneDepth: targets.get('depth') }, camera)
    } finally {
      batches.finish()
      renderer.autoClear = auto
    }
  }
  return { run, destroy: batches.destroy }
}
