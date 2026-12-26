import type { PickView } from '@automataframework/core'
import { quads, quadOwners, unpackOwner, type Quad, type RenderOwner } from '@automataframework/core/render'
import { Color, OrthographicCamera, Scene } from 'three/webgpu'
import { orderCards } from '../composition/order.ts'
import type { PictureView } from '../camera/projection.ts'

function point(view: PictureView, card: Quad, x: number, y: number) {
  const matrix = typeof view.matrix === 'function' ? view.matrix(card.layer) : view.matrix
  const z = card.layer?.depth ?? 0
  return {
    x: (x * 2 - 1 - matrix[12]! - z * matrix[8]!) / matrix[0]!,
    y: (1 - y * 2 - matrix[13]! - z * matrix[9]!) / matrix[5]!,
  }
}
function contains(card: Quad, position: { x: number; y: number }) {
  const cosine = Math.cos(card.rotation),
    sine = Math.sin(card.rotation)
  const x = position.x - card.x,
    y = position.y - card.y
  return (
    Math.abs(x * cosine + y * sine) * 2 <= Math.abs(card.picture.width * card.scaleX) &&
    Math.abs(y * cosine - x * sine) * 2 <= Math.abs(card.picture.height * card.scaleY)
  )
}
const solid = (card: Quad) => card.cutout > 0 && card.options?.shading !== 'raw'
async function read(
  owner: RenderOwner,
  cards: Quad[],
  view: PictureView,
  width: number,
  height: number,
  x: number,
  y: number,
) {
  const solids: Quad[] = []
  for (const [index, card] of cards.entries()) {
    if (!solid(card) || card.alpha <= 0) continue
    const id = index + 1
    solids.push({
      ...card,
      tint: ((id & 255) << 16) | (id & 65280),
      alpha: 1,
      cutout: card.cutout / Math.min(1, card.alpha),
      shader: { source: quadOwners, inputs: {} },
      layer: card.layer && { order: card.layer.order, depth: card.layer.depth },
    })
  }
  if (!solids.length) return -1
  const { renderer } = owner
  const target = owner.renderTexture('owner', { width, height, colour: 'rgba8unorm', depth: view.depth ?? false })
  const scene = new Scene(),
    batch = quads(owner, scene)
  const previous = renderer.getRenderTarget()
  const alpha = renderer.getClearAlpha()
  const colour = renderer.getClearColor(new Color())
  try {
    batch.prepare(solids, solids.length, view.matrix, view.depth)
    let bytes: Promise<Uint8Array>
    try {
      renderer.setClearColor(0, 0)
      renderer.setRenderTarget(target.target)
      renderer.render(scene, new OrthographicCamera())
      bytes = owner.read(target.texture, { x: Math.floor(x * width), y: Math.floor(y * height) })
    } finally {
      renderer.setRenderTarget(previous)
      renderer.setClearColor(colour, alpha)
    }
    return unpackOwner(await bytes)[0]! - 1
  } finally {
    batch.destroy()
    target.destroy()
  }
}
export function cardPicking(
  owner: RenderOwner,
  pool: Quad[],
  used: number,
  view: PictureView,
  size: { width: number; height: number },
  retain = false,
): PickView {
  const snapshot = () =>
    pool
      .slice(0, used)
      .map((card) => Object.assign({}, card))
      .toSorted(orderCards)
  const held = retain ? snapshot() : undefined
  return {
    async object(x, y) {
      const cards = held ?? snapshot()
      const index = await read(owner, cards, view, size.width, size.height, x, y)
      let winnerIndex = index
      let winner = cards[index]
      for (const [order, card] of cards.entries()) {
        if (solid(card) || !contains(card, point(view, card, x, y))) continue
        if (view.depth && winner) {
          const depth = (card.layer?.depth ?? 0) - (winner.layer?.depth ?? 0)
          if (depth < 0 || (!depth && order < winnerIndex)) continue
        } else if (order < winnerIndex) continue
        winner = card
        winnerIndex = order
      }
      if (winner)
        return {
          layer: 'object',
          id: String(winner.options?.owner ?? winner.entity ?? winner.picture.atlas.name),
          entity: winner.entity,
          position2D: point(view, winner, x, y),
        }
    },
  }
}
