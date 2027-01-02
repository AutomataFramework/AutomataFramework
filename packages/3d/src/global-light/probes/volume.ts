import { clamp, normalize3D } from '@automataframework/core'
import { measuredSky } from '../../built-scene/sky.ts'
import type { BuiltScene } from '../../built-scene/types.ts'
import type { InputValue, RenderOwner } from '@automataframework/core/render'
import type { LightField } from '../../light/field.ts'
import type { PassSettings } from '../../appearance/types.ts'

function probeSky(positions3D: LightField['positions3D'], scene?: BuiltScene | null) {
  const result = new Float32Array(positions3D.length).fill(1)
  const shell = scene?.meshes.filter((mesh) => !mesh.probePivot3D && measuredSky.get(mesh.sky))
  if (!shell?.length) return result
  const triangles = []
  for (const { positions, normals, sky } of shell) {
    for (let vertex = 0; vertex < sky.length; vertex += 3) {
      function average(values: Float32Array, axis: number) {
        const offset = vertex * 3 + axis
        return (values[offset]! + values[offset + 3]! + values[offset + 6]!) / 3
      }
      triangles.push({
        x: average(positions, 0),
        y: average(positions, 1),
        z: average(positions, 2),
        normal: normalize3D({ x: average(normals, 0), y: average(normals, 1), z: average(normals, 2) }),
        sky: (sky[vertex]! + sky[vertex + 1]! + sky[vertex + 2]!) / (3 * 255),
      })
    }
  }
  for (const [index, point] of positions3D.entries()) {
    let skySum = 0,
      weightSum = 0
    for (const { x, y, z, normal, sky } of triangles) {
      const dx = point.x - x,
        dy = point.y - y,
        dz = point.z - z
      const squared = dx * dx + dy * dy + dz * dz
      const facing = (dx * normal.x + dy * normal.y + dz * normal.z) / Math.sqrt(Math.max(squared, 1e-8))
      const t = clamp(facing / 0.35)
      const visible = squared < 1e-8 ? 1 : t * t * (3 - 2 * t)
      if (visible > 0) {
        const weight = visible / Math.max(squared, 0.01)
        skySum += sky * weight
        weightSum += weight
      }
    }
    if (weightSum > 0) result[index] = skySum / weightSum
  }
  return result
}

// Band zero pairs its RGB coefficients with the probe's sky exposure in alpha.
export function probeVolume(
  owner: RenderOwner,
  passes: PassSettings | undefined,
  field?: LightField,
  scene?: BuiltScene | null,
) {
  if (passes?.globalLight !== 'probes' || !field?.positions3D.length || !field.sunKeys.length) return
  const { positions3D, sunKeys } = field
  const count = passes.lightFieldCoefficients
  const source = field.indirectCoefficients ?? field.coefficients
  const stride = source.length / (positions3D.length * sunKeys.length)
  const records = positions3D.length * (count + 1)
  const width = Math.min(owner.gpu.limits.maxTextureSize, records)
  const height = Math.ceil(records / width)
  if (stride < 3 || !Number.isInteger(stride) || height > owner.gpu.limits.maxTextureSize) return
  const sky = probeSky(positions3D, scene)
  const data = new Float32Array(width * height * 4)
  const volume = owner.texture('indirect light', {
    width,
    height,
    format: 'rgba32float',
    filter: 'nearest',
    use: ['read'],
  })
  let previous = -1
  function update(name?: string) {
    const key = Math.max(0, sunKeys.indexOf(name ?? 'day'))
    if (previous === key) return
    previous = key
    for (const [index, { x, y, z }] of positions3D.entries()) {
      const start = (index * sunKeys.length + key) * stride
      const offset = index * (count + 1) * 4
      data.set([x, y, z, positions3D.length], offset)
      data[offset + 7] = sky[index]!
      for (let band = 0; band < count && (band + 1) * 3 <= stride; band++) {
        const channel = start + band * 3
        data.set(source.subarray(channel, channel + 3), offset + 4 * (band + 1))
      }
    }
    volume.write(data)
  }
  return {
    update,
    bind(features: string[], inputs: Record<string, InputValue>) {
      features.push('GLOBAL_PROBES')
      if (count === 9) features.push('QUADRATIC_PROBES')
      inputs.indirect = volume
    },
    destroy: () => volume.destroy(),
  }
}
