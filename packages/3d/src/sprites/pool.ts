import { quadGeometry, type RenderOwner } from '@automataframework/core/render'
import { clamp, srgbToLinear } from '@automataframework/core'
import { compose3D } from '../geometry/matrix.ts'
import type { TextureSource3D } from '../geometry/batches.ts'
import type { Cards } from './batch.ts'

export function sizeOf({ sprite, size }: Cards['items'][number], atlas: TextureSource3D) {
  const density = sprite.pixelsPerUnit ?? 100
  if (!(density > 0)) throw Error('Give pixelsPerUnit a positive value.')
  const scale = (sprite.scale ?? 1) / density
  const { height } = atlas
  const width = sprite.frame === undefined ? atlas.width : height
  const count = Math.max(1, Math.floor(atlas.width / width))
  const frame = ((Math.trunc(sprite.frame ?? 0) % count) + count) % count
  const across = width * scale * (sprite.flipX ? -1 : 1) * (size?.[0] ?? 1)
  const down = height * scale * (sprite.flipY ? -1 : 1) * (size?.[1] ?? 1)
  return { across, down, left: (frame * width) / atlas.width, share: width / atlas.width }
}

function allocate(owner: RenderOwner, count: number) {
  const geometry = quadGeometry(count)
  const capacity = geometry.getAttribute('centre').count
  const width = Math.min(capacity * 2, owner.gpu.limits.maxTextureSize)
  const height = Math.ceil((capacity * 2) / width)
  const data = new Float32Array(width * height * 4)
  const facing = owner.texture('sprite axes', {
    width,
    height,
    filter: 'nearest',
    format: 'rgba32float',
    use: ['read'],
  })
  return {
    geometry,
    capacity,
    data,
    facing,
    destroy() {
      geometry.dispose()
      facing.destroy()
    },
  }
}

export function spritePool(owner: RenderOwner) {
  const slots: ReturnType<typeof allocate>[] = []
  let used = 0
  return {
    begin() {
      used = 0
    },
    geometry(cards: Cards, linear = false) {
      let slot = slots[used]
      if (!slot || slot.capacity < cards.items.length) {
        slot?.destroy()
        slots[used] = slot = allocate(owner, cards.items.length)
      }
      used++
      fill(slot, cards, linear)
      return slot.geometry
    },
    destroy() {
      for (const slot of slots) slot.destroy()
    },
  }
}

function fill({ geometry, data, facing }: ReturnType<typeof allocate>, cards: Cards, linear: boolean) {
  const { items, atlas } = cards
  geometry.instanceCount = items.length
  const { centre, axes, tint, region, cutout } = geometry.attributes
  for (const [index, card] of items.entries()) {
    const { sprite, owner } = card
    const { position3D, rotation3D, billboard, pivot = [0.5, 0.5] } = sprite
    const { x, y, z } = position3D
    const { across, down, left, share } = sizeOf(card, atlas)
    const model = compose3D(position3D, rotation3D)
    const colour = linear ? card.tint.map(srgbToLinear) : card.tint
    centre!.setXYZ(index, x, y, z)
    axes!.setXYZW(index, across / 2, -down / 2, across * (0.5 - pivot[0]), down * (pivot[1] - 0.5))
    tint!.setXYZW(index, colour[0]!, colour[1]!, colour[2]!, 1)
    region!.setXY(index, left, share)
    // Two exact low bits hold the facing mode beside the 16-bit owner in one float.
    const mode = billboard === 'camera' ? 2 : billboard === 'y' ? 1 : 0
    data.set(model.subarray(0, 3), index * 8)
    data[index * 8 + 3] = owner * 4 + mode
    data.set(model.subarray(4, 7), index * 8 + 4)
    data[index * 8 + 7] = clamp(sprite.alpha ?? 1)
    cutout!.setX(index, sprite.cutout ?? 0.5)
  }
  for (const part of [centre, axes, tint, region, cutout]) part!.needsUpdate = true
  facing.write(data)
  cards.facing = facing
}
