import { cross, normalize3D, scale3D, sine } from '@automataframework/core'
import type { RenderOwner, GpuTexture } from '@automataframework/core/render'
import { RectAreaLightTexturesLib } from 'three/addons/lights/RectAreaLightTexturesLib.js'
import type { PassSettings } from '../../../appearance/types.ts'
import type { AreaLight } from '../../../light/lamps.ts'
import { spotPictures } from '../../../light/spots/pictures.ts'
import type { PhysicalSettings } from '../../../look-engine/surface/settings.ts'
import { rectangleRows } from '../../../uniform-layout/lighting.ts'
import { floatsPerRow } from '../../../uniform-layout/shared.ts'
import { lightColour } from '../../../materials/light.ts'

let tables: ReturnType<typeof RectAreaLightTexturesLib.init> | undefined

function lookup(owner: RenderOwner, name: string, data: ArrayBufferView | null) {
  if (!(data instanceof Uint16Array)) throw Error('Missing half-float LTC table')
  const texture = owner.texture(name, { width: 64, height: 64, format: 'rgba16float', filter: 'linear', use: ['read'] })
  texture.write(data.slice())
  return texture
}

function pack(rows: Float32Array, lights: readonly AreaLight[], count: number, film: PhysicalSettings['film']) {
  for (let index = 0; index < count; index++) {
    const light = lights[index]!
    const { position3D, direction3D, range, lamp, flicker } = light
    const { width, height } = 'size' in light ? light.size : light
    const normal = normalize3D(direction3D)
    const reference = Math.abs(normal.y) > 0.999 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 }
    const right = normalize3D(cross(normal, reference))
    const across = scale3D(right, width / 2)
    const up = scale3D(cross(right, normal), height / 2)
    const gain = lamp ? (film?.lighting?.[lamp] ?? 1) : 1
    const pulse =
      flicker && !film?.lessMotion
        ? Math.max(0, 1 + flicker.amount * sine((film?.time ?? 0) * flicker.speed * 2 * Math.PI + (flicker.seed ?? 0)))
        : 1
    const radiance = (light.lumens * gain * pulse) / (100 * Math.PI * width * height)
    const start = index * rectangleRows.stride * floatsPerRow
    rows.set([position3D.x, position3D.y, position3D.z, range], start + rectangleRows.position.x)
    rows.set([across.x, across.y, across.z, count], start + rectangleRows.across.x)
    rows.set([up.x, up.y, up.z, 0], start + rectangleRows.up.x)
    rows.set([...lightColour(light, 'modern'), radiance], start + rectangleRows.emission.x)
  }
}

export function lampBindings(owner: RenderOwner, passes: PassSettings, settings: PhysicalSettings) {
  const spots = spotPictures(owner, passes, true)
  let matrix: GpuTexture | undefined
  let amplitude: GpuTexture | undefined
  let rows: Float32Array | undefined
  function release() {
    matrix?.destroy()
    amplitude?.destroy()
    matrix = amplitude = rows = undefined
  }
  return {
    dropped: spots.dropped,
    update() {
      const changed = spots.update(settings.points)
      const lights = settings.areas
      const count = Math.min(rectangleRows.capacity, passes.areaLights, lights?.length ?? 0)
      if (!count || !lights) {
        if (!rows) return changed
        release()
        return true
      }
      const created = !rows
      if (!rows) {
        tables ??= RectAreaLightTexturesLib.init()
        matrix = lookup(owner, 'LTC matrix', tables.LTC_HALF_1.image.data)
        amplitude = lookup(owner, 'LTC amplitude', tables.LTC_HALF_2.image.data)
        rows = new Float32Array(rectangleRows.capacity * rectangleRows.stride * floatsPerRow)
      }
      pack(rows, lights, count, settings.film)
      return changed || created
    },
    bind(...args: Parameters<typeof spots.bind>) {
      spots.bind(...args)
      const [supported, features, inputs] = args
      if (!rows || !supported.includes('AREA_LIGHTS') || features.includes('UNLIT')) return
      features.push('AREA_LIGHTS')
      Object.assign(inputs, { rectangles: rows, ltcMatrix: matrix, ltcAmplitude: amplitude })
    },
    destroy() {
      release()
      spots.destroy()
    },
  }
}
