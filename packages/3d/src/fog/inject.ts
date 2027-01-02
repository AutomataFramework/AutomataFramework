import { Fn, If, Loop, dot, float, instanceIndex, mix, storage, storageTexture3D, vec3, vec4 } from 'three/tsl'
import type { BufferAttribute, TextureNode } from 'three/webgpu'
import { recordAt } from '../shaders/shared/records.ts'
import { cellNoise } from '../shaders/shared/hash.ts'
import type { LocalFog } from '../fog-volumes/node.ts'
import { densityAt, blendFog, volumeAt, volumeMask } from '../shaders/fog/sample.ts'
import type { FogLighting } from './grid/lighting.ts'
import { sunVisibility } from '../shaders/shared/shadows/visibility.ts'
import { blend } from './grid/integrate.ts'
import type { Grid } from './grid/grid.ts'

export function inject(
  grid: Grid,
  records: BufferAttribute,
  limit: number,
  lighting: FogLighting,
  probes?: BufferAttribute,
  shadows?: TextureNode,
  clusters?: TextureNode,
  mode: 'off' | 'map' | 'cascades' = 'cascades',
  volumes?: LocalFog,
) {
  const buffer = storage(records, 'vec4').toReadOnly()
  const field = probes && storage(probes, 'vec4').toReadOnly()
  const { medium, light, forward, ambient, orthographic } = grid
  const lights = lighting(
    (index) => buffer.element(index),
    limit,
    orthographic,
    mode,
    shadows,
    clusters && recordAt(clusters),
  )
  return Fn(() => {
    const noise = cellNoise(float(instanceIndex), grid.frame)
    const { ray, point, pixel, centre } = grid.cell(noise.mul(0.5).add(0.25))
    const density = densityAt(medium.x, medium.y, medium.z, point.y).min(65000)
    const local = volumes && vec4(light.rgb, density).toVar()
    if (volumes && local) {
      const { count, read } = volumes
      Loop(count, ({ i }) => {
        const { transform, material, shape } = volumeAt(read, i)
        const mask = volumeMask(transform(point, 1), shape)
        local.assign(blendFog(local, light.rgb, material, shape, mask))
      })
    }
    const cosine = dot(ray, lights.direction).clamp(-1, 1)
    const square = forward.pow2()
    const phase = square.oneMinus().div(
      square
        .add(1)
        .sub(forward.mul(cosine).mul(2))
        .max(0.0001)
        .pow(1.5)
        .mul(4 * Math.PI),
    )
    const sun = sunVisibility(lights.shadow, point, lights.direction)
    const illumination = (field ? vec3(0) : ambient).toVar()
    if (field && probes) {
      const sum = float(0).toVar()
      Loop(probes.count / 2, ({ i }) => {
        const offset = i.mul(2)
        const delta = field.element(offset).xyz.sub(point)
        const weight = dot(delta, delta).max(1e-12).reciprocal()
        sum.addAssign(weight)
        illumination.addAssign(field.element(offset.add(1)).rgb.mul(weight))
      })
      illumination.divAssign(sum)
    }
    illumination.mulAssign(lights.ambientStrength)
    illumination.addAssign(lights.radiance.mul(phase).mul(sun))
    const skip = lights.mask?.(point)
    Loop(lights.count, ({ i }) => {
      skip?.(i)
      const lamp = lights.pointLight(i)
      const range = lamp.positionRange
      const delta = range.xyz.sub(point)
      const squared = dot(delta, delta)
      If(squared.lessThan(range.w.pow2()), () => {
        const colour = lamp.colourScale
        const gain = squared.div(range.w.pow2()).oneMinus().pow2().div(squared.add(0.48))
        illumination.addAssign(colour.rgb.mul(colour.w).mul(gain))
      })
    })
    const colour = (local?.rgb ?? light.rgb).mul(mix(vec3(1), illumination, light.w))
    const current = vec4(colour.min(65000), local?.w ?? density)
    storageTexture3D(grid.blended).store(pixel, blend(grid, centre, current))
  })()
    .compute(grid.count)
    .setName('fog inject')
}
