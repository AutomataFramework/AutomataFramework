import type { InputValue, RenderOwner } from '@automataframework/core/render'
import type { LightField } from '../../light/field.ts'
import type { PassSettings } from '../../appearance/types.ts'

// One position followed by the RGB harmonic coefficients of the active sun key.
export function probeVolume(owner: RenderOwner, passes: PassSettings | undefined, field?: LightField) {
  if (passes?.globalLight !== 'probes' || !field?.positions3D.length || !field.sunKeys.length) return
  const { positions3D, sunKeys } = field
  const count = passes.lightFieldCoefficients
  const source = field.indirectCoefficients ?? field.coefficients
  const stride = source.length / (positions3D.length * sunKeys.length)
  const records = positions3D.length * (count + 1)
  const width = Math.min(owner.gpu.limits.maxTextureSize, records)
  const height = Math.ceil(records / width)
  if (stride < 3 || !Number.isInteger(stride) || height > owner.gpu.limits.maxTextureSize) return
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
