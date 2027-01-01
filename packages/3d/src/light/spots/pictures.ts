import type { PassSettings } from '../../appearance/types.ts'
import type { GpuTexture, InputValue, RenderOwner } from '@automataframework/core/render'
import { pictureLimit, tileColumns } from '../../shaders/spots/layout.ts'
import type { LookLamp } from '../lamps.ts'

type Picture = Pick<LookLamp, 'profile' | 'cookie'>
type Entry = { rank: number; lamp: LookLamp }

export function picturedLamps(lamps: readonly LookLamp[], limit: number) {
  const entries: Entry[] = []
  const dropped: string[] = []
  for (let rank = 0; rank < Math.min(lamps.length, limit); rank++) {
    const lamp = lamps[rank]!
    if (!lamp.cookie && !lamp.profile) continue
    if (entries.length < pictureLimit) entries.push({ rank, lamp })
    else dropped.push(lamp.id)
  }
  return { entries, dropped }
}

export function pictureRows(entries: readonly Entry[], data: Float32Array) {
  data.fill(0)
  for (const [slot, { rank, lamp }] of entries.entries()) {
    const { cookie, profile } = lamp
    // Three zero-based extents fit exactly in the 24 significant bits of a float.
    const width = (cookie?.[0]?.length ?? 1) - 1
    const height = (cookie?.length ?? 1) - 1
    const length = (profile?.length ?? 1) - 1
    data.set([rank + 1, cookie ? slot + 1 : 0, profile ? slot + 1 : 0, width + 256 * (height + 256 * length)], slot * 4)
  }
}

function atlas(owner: RenderOwner, entries: readonly Entry[]) {
  const across = Math.max(
    ...entries.map(({ lamp }) => Math.max(lamp.cookie?.[0]?.length ?? 1, lamp.profile?.length ?? 1)),
  )
  const down = Math.max(...entries.map(({ lamp }) => lamp.cookie?.length ?? 1))
  const width = across * tileColumns
  const height = down * tileColumns
  const bytes = new Uint8Array(width * height * 4)
  for (const [slot, { lamp }] of entries.entries()) {
    const left = (slot % tileColumns) * across
    const top = Math.floor(slot / tileColumns) * down
    for (const [y, row] of (lamp.cookie ?? []).entries())
      for (const [x, value] of row.entries()) bytes[((top + y) * width + left + x) * 4] = Math.round(value * 255)
    for (const [x, value] of (lamp.profile ?? []).entries())
      bytes[(top * width + left + x) * 4 + 1] = Math.round(value * 255)
  }
  const texture = owner.texture('spot pictures', {
    width,
    height,
    format: 'rgba8unorm',
    filter: 'linear',
    use: ['read'],
  })
  texture.write(bytes)
  return texture
}

function equalRow(left?: readonly number[], right?: readonly number[]) {
  return left === right || (left?.length === right?.length && left?.every((value, index) => value === right?.[index]))
}

function samePicture({ cookie, profile }: Picture, prior?: Picture) {
  return (
    prior &&
    equalRow(profile, prior.profile) &&
    (cookie === prior.cookie ||
      (cookie?.length === prior.cookie?.length && cookie?.every((row, index) => equalRow(row, prior.cookie?.[index]))))
  )
}

export function spotPictures(owner: RenderOwner, passes: PassSettings, physical: boolean) {
  const { lights: limit, lightCookies: enabled } = passes
  const direct = limit > 4 && (!passes.clusteredLights || owner.gpu.api !== 'webgpu')
  let texture: GpuTexture | undefined
  let previous: Picture[] = []
  let cones = false
  let dropped: string[] = []
  let rows: Float32Array | undefined
  function destroy() {
    texture?.destroy()
    texture = undefined
    previous = []
  }
  return {
    destroy,
    dropped: () => dropped,
    update(lamps: readonly LookLamp[] = []) {
      const spots = physical && lamps.some(({ axis3D: axis }, rank) => rank < limit && !!(axis.x || axis.y || axis.z))
      const changed = cones !== spots
      cones = spots
      if (!enabled) return changed
      const selected = picturedLamps(lamps, limit)
      dropped = selected.dropped
      const { entries } = selected
      if (entries.length) pictureRows(entries, (rows ??= new Float32Array(pictureLimit * 4)))
      if (entries.length === previous.length && entries.every(({ lamp }, index) => samePicture(lamp, previous[index])))
        return changed
      destroy()
      if (entries.length) {
        texture = atlas(owner, entries)
        previous = entries.map(({ lamp }) => lamp)
      }
      return true
    },
    bind(supported: readonly string[], features: string[], inputs: Record<string, InputValue>) {
      if (!supported.includes('SPOT_CONES') || features.includes('UNLIT')) return
      if (cones) {
        features.push('SPOT_CONES')
        if (direct) features.push('DIRECT_LAMPS')
      }
      if (!texture || !rows) return
      features.push('LAMP_PICTURES')
      inputs.lampPictures = rows
      inputs.lampAtlas = texture
    },
  }
}
