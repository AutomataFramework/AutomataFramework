import type { InputValue, RenderOwner, ShaderContext } from '@automataframework/core/render'
import type { TextureNode } from 'three/webgpu'
import { dot, float, int, Loop, smoothstep, vec3 } from 'three/tsl'
import type { LightField } from '../../light/field.ts'
import type { PassSettings } from '../../appearance/types.ts'
import { recordAt, type Scalar, type Triple } from '../../shaders/shared/records.ts'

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
      for (let band = 0; band < count && band * 3 < stride; band++) {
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

export function probeLight(context: ShaderContext, point: Triple, normal: Triple, sky: Scalar) {
  const read = recordAt(context.input('indirect') as TextureNode)
  const { x, y, z } = normal
  const basis = [float(0.2820947918), y.mul(0.4886025119), z.mul(0.4886025119), x.mul(0.4886025119)]
  if (context.choice.features.includes('QUADRATIC_PROBES'))
    basis.push(
      x.mul(y).mul(1.0925484306),
      y.mul(z).mul(1.0925484306),
      z.mul(z).mul(3).sub(1).mul(0.3153915653),
      x.mul(z).mul(1.0925484306),
      x.mul(x).sub(y.mul(y)).mul(0.5462742153),
    )
  const sum = vec3(0).toVar()
  const total = float(0).toVar()
  Loop(int(read(int(0)).w), ({ i }) => {
    const start = i.mul(basis.length + 1)
    const delta = read(start).xyz.sub(point).toVar()
    const squared = dot(delta, delta).toVar()
    const weight = float(1).div(squared.max(0.0001)).toVar()
    // Keep rejected weight in the denominator. A lone probe behind a wall
    // must never regain full strength when the remaining weights are tiny.
    const facing = dot(delta, normal).div(squared.max(1e-8).sqrt())
    const visible = squared.lessThan(1e-8).select(1, smoothstep(0, 0.35, facing))
    const light = vec3(0).toVar()
    for (const [index, term] of basis.entries()) light.addAssign(read(start.add(index + 1)).rgb.mul(term))
    sum.addAssign(light.max(0).mul(weight).mul(visible))
    total.addAssign(weight)
  })
  // Ease the byte stream at both ends so a nearly closed surface stays dark.
  return sum.mul(smoothstep(0, 1, sky)).div(total.max(1e-8).mul(Math.PI))
}
