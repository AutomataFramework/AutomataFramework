import type { ShaderContext } from '@automataframework/core/render'
import type { TextureNode } from 'three/webgpu'
import { attribute, dot, float, int, mix, smoothstep, uint, varying, vec3 } from 'three/tsl'
import { cornerOcclusion } from '../../shared/corners.ts'
import { cellNoise } from '../../shared/hash.ts'
import { rows, type Pair, type Row, type Scalar, type Triple } from '../../shared/records.ts'

type Finish = { base: Triple; rough: Scalar; metal: Scalar }
type Location = { point: Triple; axis: Triple; uv: Pair; sky: Scalar }

function grain(point: Triple) {
  const position = point.xz.add(point.y.mul(0.73)).mul(6)
  const cell = position.floor()
  const weight = smoothstep(0, 1, position.fract())
  const value = (x: number, y: number) => cellNoise(uint(int(cell.x.add(x))), uint(int(cell.y.add(y))))
  return mix(mix(value(0, 0), value(1, 0), weight.x), mix(value(0, 1), value(1, 1), weight.x), weight.y)
}

function weathering(finish: Finish, at: Location, amounts: Triple, visibility: Scalar) {
  const noise = grain(at.point).mul(0.7).add(0.3)
  const exposed = visibility.mul(at.sky).clamp(0, 1)
  const wear = amounts.x.mul(noise).mul(exposed)
  const dirt = amounts.y.mul(noise).mul(exposed.mul(0.85).oneMinus())
  const growth = amounts.z.mul(noise).mul(at.sky.mul(0.6).oneMinus()).mul(at.axis.y.max(0).mul(0.6).add(0.4))
  const worn = mix(finish.base, vec3(0.85, 0.79, 0.68), wear)
  const dusty = mix(worn, vec3(0.095, 0.046, 0.019), dirt)
  const cover = dirt.add(growth).min(1)
  return {
    base: mix(dusty, vec3(0.055, 0.21, 0.035), growth),
    rough: mix(mix(finish.rough, 0.32, wear), 0.94, cover),
    metal: finish.metal.mul(cover.oneMinus()),
  }
}

export function layerBlend(context: ShaderContext, at: Location, finish: Finish, readLayer?: (index: number) => Row) {
  const {
    choice: { features },
    input,
  } = context
  if (features.includes('SURFACE_LAYERS')) {
    const read = readLayer ?? rows(input, 'layerValues')
    const vertex = features.includes('VERTEX_MASK') ? varying(attribute<'float'>('layerWeight', 'float')) : float(0)
    const weights = vec3(vertex, smoothstep(0, 1, at.point.y), at.axis.y.abs().oneMinus().clamp(0, 1))
    for (let slot = 0; slot < 3; slot++) {
      const pigment = read(slot * 2)
      const properties = read(slot * 2 + 1)
      const weight = features.includes('LAYER_MAP_' + slot)
        ? (input('layerMask' + slot) as TextureNode).sample(at.uv).r
        : dot(weights, properties.yzw)
      finish = {
        base: mix(finish.base, pigment.rgb, weight),
        rough: mix(finish.rough, pigment.w, weight),
        metal: mix(finish.metal, properties.x, weight),
      }
    }
  }
  if (!features.includes('WEATHERING')) return finish
  return weathering(finish, at, input('weatherAmounts') as Triple, cornerOcclusion(features) ?? float(1))
}
