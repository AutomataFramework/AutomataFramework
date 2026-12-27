import { quads, type RenderTexture, type ShaderSource } from '@automataframework/core/render'
import { Color, OrthographicCamera, Scene } from 'three/webgpu'
import type { PictureView } from '../../camera/projection.ts'
import { orderCards, type Card } from '../../composition/order.ts'
import { composition } from '../../composition/pictures.ts'
import type { started } from '../../renderer/renderer.ts'
import { lightReceiverShader2D, receiverShader } from '../shaders/receiver.ts'

type Stage = ReturnType<typeof started>

function lit(stage: Stage, card: Card) {
  if (card.effect && !('children' in card.effect)) return false
  return card.layer?.receivesLight !== false && (card.options?.shading ?? stage.shading) === 'lit'
}

export function hasReceiver(stage: Stage) {
  for (let index = 0; index < stage.used; index++) if (lit(stage, stage.pool[index]!)) return true
  return false
}

export function receiver(stage: Stage) {
  const { owner } = stage.cards
  const { renderer } = owner
  const scene = new Scene()
  const camera = new OrthographicCamera()
  const batch = quads(owner, scene)
  const pictures = composition(owner, batch, () => renderer.render(scene, camera))
  let target: RenderTexture | undefined
  const colour = new Color()
  const masks = new WeakMap<ShaderSource, ShaderSource>()
  function shader(source?: ShaderSource) {
    if (!source) return lightReceiverShader2D
    let mask = masks.get(source)
    if (!mask) {
      mask = receiverShader(source)
      masks.set(source, mask)
    }
    return mask
  }
  return {
    draw(view: PictureView, planes: number[]) {
      const { width, height } = stage.grid
      if (target?.width !== width || target.height !== height) {
        target?.destroy()
        target = owner.renderTexture('receivers', { width, height, colour: 'rgba8unorm' })
      }
      const cards = stage.pool.slice(0, stage.used)
      cards.sort(orderCards)
      for (const [index, card] of cards.entries()) {
        if (card.effect && !('children' in card.effect)) continue
        // Only planes with a radial light need distinct codes. Zero means no lamp on this plane.
        const plane = planes.indexOf(card.layer?.order ?? 0) + 1
        const inputs = { ...card.shader?.inputs, receiver: [Number(lit(stage, card)), plane / 255] }
        cards[index] = { ...card, shader: { source: shader(card.shader?.source), inputs } }
      }
      const previous = renderer.getRenderTarget()
      const alpha = renderer.getClearAlpha()
      renderer.getClearColor(colour)
      try {
        renderer.setRenderTarget(target.target)
        renderer.setClearColor(0, 1)
        renderer.clear()
        pictures.run(target.texture, cards, view)
        return target.texture
      } finally {
        renderer.setRenderTarget(previous)
        renderer.setClearColor(colour, alpha)
      }
    },
    destroy() {
      pictures.trim()
      batch.destroy()
      target?.destroy()
    },
  }
}
