import { quads, type GpuTexture, type RenderTexture, type ShaderSource } from '@automataframework/core/render'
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
  let targets: { mask: RenderTexture; unlit: GpuTexture } | undefined
  function release() {
    targets?.mask.destroy()
    targets?.unlit.destroy()
  }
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
    draw(view: PictureView, planes: number[], { width, height }: Stage['grid']) {
      if (targets?.mask.width !== width || targets.mask.height !== height) {
        release()
        const unlit = owner.texture('unlit', { width, height, format: 'rgba8unorm', use: ['read', 'target'] })
        const mask = owner.renderTexture('receivers', { width, height, colour: 'rgba8unorm' })
        mask.target.textures.push(unlit.texture)
        targets = { mask, unlit }
      }
      const { mask, unlit } = targets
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
      const attachments = renderer.getMRT()
      const alpha = renderer.getClearAlpha()
      renderer.getClearColor(colour)
      try {
        // Both attachments use the card's premultiplied blending, unlike the picking buffer.
        renderer.setMRT(null)
        renderer.setRenderTarget(mask.target)
        renderer.setClearColor(0, 1)
        renderer.clear()
        pictures.run(mask, cards, view)
        return { receivers: mask.texture, unlit }
      } finally {
        renderer.setMRT(attachments)
        renderer.setRenderTarget(previous)
        renderer.setClearColor(colour, alpha)
      }
    },
    destroy() {
      pictures.trim()
      batch.destroy()
      release()
    },
  }
}
