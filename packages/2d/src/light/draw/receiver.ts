import { clamp } from '@automataframework/core'
import type { GpuTexture } from '@automataframework/core/render'
import { gameArea } from '../../camera/projection.ts'
import type { started } from '../../renderer/renderer.ts'
import type { Selection } from './frame.ts'

type Stage = ReturnType<typeof started>

// Until the receiver pass exists, require proof that opaque lit cards cover the picture.
export function receiver(stage: Stage) {
  const opacity = new WeakMap<GpuTexture, boolean>()
  let pixels = new Uint8Array(0)
  function opaque(atlas: GpuTexture) {
    if (!opacity.has(atlas)) {
      const data = (atlas.texture.image as { data?: Uint8Array } | undefined)?.data
      opacity.set(atlas, !!data && data.every((value, index) => index % 4 !== 3 || value === 255))
    }
    return opacity.get(atlas)
  }
  return (lights: Selection['drawn']) => {
    const { used, pool, planes, grid } = stage
    if (!used || planes.layers.size > 1) return false
    const layer = pool[0]!.layer
    if (
      layer?.receivesLight === false ||
      lights.some((light) => 'radius' in light && light.plane !== (layer?.order ?? 0))
    )
      return false
    const area = gameArea(stage, layer?.parallax)
    pixels.fill(0)
    let full = false
    const { width, height } = grid
    const column = (x: number) => clamp(Math.ceil(((x - area.left) * width) / area.width - 0.5), 0, width)
    const row = (y: number) => clamp(Math.ceil(((y - area.top) * height) / area.height - 0.5), 0, height)
    for (let index = 0; index < used; index++) {
      const card = pool[index]!
      if (card.layer !== layer || card.effect || (card.options?.shading ?? stage.shading) !== 'lit') return false
      if (full || card.shader || card.rotation || card.alpha < 1 || !opaque(card.picture.atlas)) continue
      const across = Math.abs(card.scaleX * card.picture.width) / 2
      const down = Math.abs(card.scaleY * card.picture.height) / 2
      const left = column(card.x - across),
        right = column(card.x + across)
      const top = row(card.y - down),
        bottom = row(card.y + down)
      full = !left && !top && right === width && bottom === height
      if (full) continue
      if (pixels.length !== width * height) pixels = new Uint8Array(width * height)
      for (let y = top; y < bottom; y++) pixels.fill(1, y * width + left, y * width + right)
    }
    return full || (pixels.length === width * height && !pixels.includes(0))
  }
}
