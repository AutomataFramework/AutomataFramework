import { clamp } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import type { Atmosphere } from '../appearance/types.ts'
import { cloudShadow } from '../shaders/shared/cloud.ts'
import { cloudNoise, tile } from './noise.ts'

const fair = { cover: 0.46, base: 40, thickness: 12, density: 0.85, shadow: 0.65 }
export function cloudMap(owner: RenderOwner) {
  const bytes = cloudNoise()
  const map = owner.texture('cloudShadow', {
    width: tile,
    height: tile,
    format: 'rgba8unorm',
    use: ['read'],
    wrap: 'repeat',
    filter: 'linear',
  })
  const { mask, matrix } = cloudShadow(owner.globalUniforms.node)
  let previous = ''
  function update(air: Atmosphere | undefined, sun: { x: number; y: number; z: number }, seconds = 0) {
    const { cover, base, thickness, density, shadow } = air?.clouds ?? fair
    const key = [cover, density, shadow].join()
    const changed = key !== previous
    if (changed) {
      previous = key
      for (let i = 0; i < bytes.length; i += 4) {
        const fraction = clamp((bytes[i]! / 255 + cover - 0.87) * 4)
        bytes[i + 2] = Math.round(255 * fraction * density)
        bytes[i + 1] = 255 - Math.round(bytes[i + 2]! * shadow)
      }
      map.write(bytes)
    }
    mask.value = map.texture
    const scale = 1 / (base * 4)
    const angle = ((air?.wind.direction ?? 0) * Math.PI) / 180
    const drift = seconds * (air?.wind.speed ?? 0) * scale
    const x = -drift * Math.cos(angle),
      z = -drift * Math.sin(angle)
    const dx = (scale * sun.x) / Math.max(0.05, sun.y),
      dz = (scale * sun.z) / Math.max(0.05, sun.y)
    matrix.value.set(scale, -dx, 0, x + base * dx, 0, -dz, scale, z + base * dz, 0, 0, 1, 0, 0, 0, 0, 1)
    return { x, z, scale, base, thickness, cover, density, changed }
  }
  return { map, bytes, update, destroy: () => map.destroy() }
}
