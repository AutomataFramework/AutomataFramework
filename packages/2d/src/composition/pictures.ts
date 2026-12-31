import type { Card } from './order.ts'
import type { Rectangle } from '@automataframework/core'
import type { Quad, RenderOwner, RenderTexture, GpuTexture, quads } from '@automataframework/core/render'
import { Color } from 'three/webgpu'
import { flatView, type PictureView } from '../camera/projection.ts'

function sheet(atlas: GpuTexture, area: Rectangle, alpha = 1): Quad {
  const { left, top, width, height } = area
  return {
    picture: { atlas, width, height, left: 0, share: 1 },
    x: left + width / 2,
    y: top + height / 2,
    scaleX: 1,
    scaleY: 1,
    order: 0,
    rotation: 0,
    cutout: 0,
    tint: 0xffffff,
    alpha,
    shader: undefined,
  }
}

function padded(view: PictureView, margin: number): PictureView {
  if (!margin) return view
  const { area, matrix } = view
  const width = area.width + 2 * margin,
    height = area.height + 2 * margin
  return {
    area: { left: area.left - margin, top: area.top - margin, width, height },
    matrix(layer) {
      const values = typeof matrix === 'function' ? matrix(layer) : matrix
      return values.map((value, index) => {
        if (index % 4 === 0) return (value * area.width) / width
        if (index % 4 === 1) return (value * area.height) / height
        return value
      })
    },
  }
}

export function composition(owner: RenderOwner, batch: ReturnType<typeof quads>, render: () => void) {
  const { renderer } = owner
  const pool: GpuTexture[] = []
  let used = 0
  function take(width: number, height: number) {
    const index = used++
    const held = pool[index]
    if (held?.description.width === width && held.description.height === height) return held
    held?.destroy()
    return (pool[index] = owner.texture('stage picture', {
      width,
      height,
      format: 'rgba8unorm',
      use: ['read', 'target'],
    }))
  }
  function trim(count = 0) {
    while (pool.length > count) pool.pop()!.destroy()
  }
  type Target = GpuTexture | RenderTexture
  function paint(target: Target, sprites: Quad[], view: PictureView, clear: boolean) {
    renderer.setRenderTarget('target' in target ? target.target : owner.target([target]))
    renderer.autoClear = clear
    batch.prepare(sprites, sprites.length, view.matrix)
    render()
  }
  function scaledTarget(target: GpuTexture, area: Rectangle, crop: Rectangle) {
    const { width, height } = target.description
    return take(
      Math.max(1, Math.round((width * crop.width) / area.width)),
      Math.max(1, Math.round((height * crop.height) / area.height)),
    )
  }
  function copy(target: GpuTexture, area: Rectangle, crop = area) {
    const result = scaledTarget(target, area, crop)
    paint(result, [sheet(target, area)], flatView(crop), true)
    return result
  }
  function draw(output: Target, cards: Card[], view: PictureView, clear: boolean, prior?: GpuTexture) {
    const target = 'target' in output ? output.texture : output
    const pending: Quad[] = []
    let back = prior
    function flush() {
      if (pending.length || clear) paint(output, pending, view, clear)
      clear = false
      pending.length = 0
    }
    for (const card of cards) {
      const { effect, shader } = card
      if (effect && !('children' in effect)) {
        flush()
        back = copy(target, { ...view.area, left: 0, top: 0 }, effect.area)
        continue
      }
      let next: Quad = card
      const inputs = { ...shader?.inputs }
      const reads = (name: string) => shader?.source.inputs.some((input) => input.name === name)
      if (effect) {
        flush()
        const inside = padded(view, effect.margin)
        const image = scaledTarget(target, view.area, inside.area)
        renderer.setClearColor(0, 0)
        draw(image, effect.children, inside, true, back)
        if (reads('image')) inputs.image = image
        next = sheet(inputs.image ? card.picture.atlas : image, inside.area, card.alpha)
      }
      if (reads('backBuffer')) {
        if (!back) throw Error('Call copyBackBuffer2D before drawing a shader that reads backBuffer.')
        inputs.backBuffer = back
      }
      pending.push(shader ? { ...next, shader: { ...shader, inputs } } : next)
      if (effect) flush()
    }
    flush()
  }
  return {
    trim,
    run(target: Target, cards: Card[], view: PictureView) {
      const before = renderer.getRenderTarget(),
        clear = renderer.autoClear
      const colour = renderer.getClearColor(new Color()),
        alpha = renderer.getClearAlpha()
      used = 0
      try {
        draw(target, cards, view, false)
      } finally {
        renderer.setRenderTarget(before)
        renderer.setClearColor(colour, alpha)
        renderer.autoClear = clear
        trim(used)
      }
    },
  }
}
