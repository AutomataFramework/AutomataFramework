import { NodeMaterial, OrthographicCamera, QuadMesh } from 'three/webgpu'
import { texture, mix, uniform } from 'three/tsl'
import type { RenderOwner } from '@automataframework/core/render'
import { batchPass } from '../../figure-draw/render/pass.ts'
import type { FadedFrame } from '../../geometry/batches.ts'

/** A whole object is composited once. Its back faces never blend through its front. */
export function fadedObjects(owner: RenderOwner, figures?: import('../look.ts').FigureShaders) {
  const { renderer, targets } = owner
  const colour = targets.get('colour')
  const { width, height } = colour.description
  const size = { width, height, colour: 'rgba8unorm' as const }
  const original = owner.renderTexture('before fade', size)
  const scratch = owner.renderTexture('faded surface', { ...size, depth: true })
  const copy = new NodeMaterial()
  copy.fragmentNode = texture(colour.texture)
  const weight = uniform(1)
  const combine = new NodeMaterial()
  combine.fragmentNode = mix(texture(original.texture.texture), texture(scratch.texture.texture), weight)
  for (const material of [copy, combine]) material.depthTest = material.depthWrite = false
  const quad = new QuadMesh(copy)
  const camera = new OrthographicCamera()
  const batches = batchPass(owner, undefined, figures)
  return {
    draw(objects: FadedFrame) {
      const before = renderer.getRenderTarget()
      const auto = renderer.autoClear
      batches.begin()
      try {
        for (const group of objects) {
          renderer.autoClear = true
          quad.material = copy
          for (const target of [original, scratch]) {
            renderer.setRenderTarget(target.target)
            quad.render(renderer)
          }
          renderer.autoClear = false
          batches.draw(scratch.texture, { draws: group.draws, sceneDepth: targets.get('depth') }, camera)
          renderer.setRenderTarget(owner.target([colour]))
          weight.value = group.weight
          quad.material = combine
          quad.render(renderer)
        }
      } finally {
        batches.finish()
        renderer.setRenderTarget(before)
        renderer.autoClear = auto
      }
    },
    destroy() {
      batches.destroy()
      scratch.destroy()
      original.destroy()
      copy.dispose()
      combine.dispose()
    },
  }
}
