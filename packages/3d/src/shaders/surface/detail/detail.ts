import type { ShaderContext } from '@automataframework/core/render'
import { cross, dFdx, dFdy, dot, length, mix, step, vec3 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { mapRows } from '../../shared/layout.ts'
import type { Pair, Rows, Scalar, Triple } from '../../shared/records.ts'
import { bandLimit } from '../band-limit.ts'
import { mappedSurface } from '../tint.ts'
import { parallaxOffset } from './parallax.ts'
import { sampleMap } from './tiling.ts'
import { triplanar } from './triplanar.ts'

type Face = { point: Triple; axis: Triple; tangent: Triple; uv: Pair }

export function detailBlend(base: Triple, detail: Triple, point: Triple, size: Scalar) {
  const footprint = length(dFdx(point)).max(length(dFdy(point)))
  return base.mul(mix(vec3(1), detail.mul(2), bandLimit(footprint, size.max(0.00001))))
}

// Shell floors use +Z for increasing V, opposite cross(+Y, +X).
export const shellSign = (shell: Scalar, axis: Triple) => step(0.5, shell).mul(2).mul(step(0.001, axis.y)).oneMinus()

const unit = (vector: Triple) => vector.div(length(vector).max(0.00001))

export function surfaceMapping(
  { input, choice }: ShaderContext,
  draw: Rows,
  { uv, axis, tangent, point }: Face,
  view: () => Triple,
  bitangentSign: Scalar,
) {
  const physical = choice.features.includes('PHYSICAL') ? { point, bitangentSign } : undefined
  const projected = choice.features.includes('TRIPLANAR')
  const broken = choice.features.includes('BROKEN_TILING')
  const relief = choice.features.includes('PARALLAX')
  const fine = choice.features.includes('DETAIL_MAP')
  if (!projected && !broken && !relief && !fine) return mappedSurface(input, draw, uv, axis, tangent, physical)

  const repeat = draw(mapRows.surface.index).xy
  const normal = unit(axis)
  const across = unit(tangent.sub(normal.mul(dot(tangent, normal))))
  const up = cross(normal, across).mul(bitangentSign)
  const world = (delta: Pair) => point.add(across.mul(delta.x)).add(up.mul(delta.y))
  function read(map: TextureNode, metres: Pair, frequency: Pair | Scalar, normalMap = false) {
    function plane(pair: Pair) {
      return sampleMap(map, pair.mul(frequency), broken, normalMap)
    }
    return projected ? triplanar(world(metres.sub(uv)), normal, plane, normalMap) : plane(metres)
  }
  function march() {
    const settings = input('relief') as Pair
    const direction = unit(view())
    const viewTS = vec3(dot(direction, across), dot(direction, up), dot(direction, normal))
    const map = input('heightMap') as TextureNode
    return parallaxOffset(viewTS, settings.x, settings.y, (delta) => read(map, uv.add(delta), repeat).r)
  }
  const shifted = relief ? uv.add(march()) : uv
  function mappedNormal(map: TextureNode, strength: Scalar) {
    const bump = read(map, shifted, repeat, true)
    const slope = projected ? bump.xyz : across.mul(bump.x).add(up.mul(bump.y))
    return unit(normal.mul(projected ? bump.w : bump.z).add(slope.mul(strength)))
  }
  const maps = mappedSurface(
    input,
    draw,
    shifted,
    axis,
    tangent,
    physical,
    projected || broken ? (map, metres) => read(map, metres, repeat) : undefined,
    projected || broken ? mappedNormal : undefined,
  )
  if (!fine) return maps
  const size = (input('detailSize') as Scalar).max(0.00001)
  const detail = read(input('detailMap') as TextureNode, shifted, size.reciprocal())
  return { ...maps, colour: (base: Triple) => detailBlend(maps.colour(base), detail.rgb, point, size) }
}
