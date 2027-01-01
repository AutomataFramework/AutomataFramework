import type { ShaderContext } from '@automataframework/core/render'
import { cross, dFdx, dFdy, dot, length, mix, vec3 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { mapRows } from '../../shared/layout.ts'
import type { Pair, Rows, Scalar, Triple } from '../../shared/records.ts'
import { bandLimit } from '../band-limit.ts'
import { mappedSurface } from '../tint.ts'
import { parallaxOffset } from './parallax.ts'
import { brokenTiling } from './tiling.ts'
import { triplanar } from './triplanar.ts'

type Face = { point: Triple; axis: Triple; tangent: Triple; uv: Pair }

export function detailBlend(base: Triple, detail: Triple, point: Triple, size: Scalar) {
  const footprint = length(dFdx(point)).max(length(dFdy(point)))
  return base.mul(mix(vec3(1), detail.mul(2), bandLimit(footprint, size)))
}

const unit = (vector: Triple) => vector.div(length(vector).max(0.00001))

export function surfaceMapping(
  { input, choice }: ShaderContext,
  draw: Rows,
  { uv, axis, tangent, point }: Face,
  view: () => Triple,
  bitangentSign?: Scalar,
) {
  const physical = bitangentSign ? { point, bitangentSign } : undefined
  const projected = choice.features.includes('TRIPLANAR')
  const broken = choice.features.includes('BROKEN_TILING')
  const relief = choice.features.includes('PARALLAX')
  const fine = choice.features.includes('DETAIL_MAP')
  if (!projected && !broken && !relief && !fine) return mappedSurface(input, draw, uv, axis, tangent, physical)

  const repeat = draw(mapRows.surface.index).xy
  const normal = unit(axis)
  const across = unit(tangent.sub(normal.mul(dot(tangent, normal))))
  const up = cross(normal, across).mul(bitangentSign ?? 1)
  const world = (delta: Pair) => point.add(across.mul(delta.x)).add(up.mul(delta.y))
  function read(map: TextureNode, metres: Pair, frequency: Pair | Scalar) {
    const sample = (at: Pair) => map.sample(at)
    const plane = (pair: Pair) => (broken ? brokenTiling(pair.mul(frequency), sample) : sample(pair.mul(frequency)))
    return projected ? triplanar(world(metres.sub(uv)), normal, plane) : plane(metres)
  }
  function march() {
    const settings = input('relief') as Pair
    const direction = unit(view())
    const viewTS = vec3(dot(direction, across), dot(direction, up), dot(direction, normal))
    const map = input('heightMap') as TextureNode
    return parallaxOffset(viewTS, settings.x, settings.y, (delta) => read(map, uv.add(delta), repeat).r)
  }
  const shifted = relief ? uv.add(march()) : uv
  const maps = mappedSurface(
    input,
    draw,
    shifted,
    axis,
    tangent,
    physical,
    projected || broken ? (map, metres) => read(map, metres, repeat) : undefined,
  )
  if (!fine) return maps
  const size = (input('detailSize') as Scalar).max(0.00001)
  const detail = read(input('detailMap') as TextureNode, shifted, size.reciprocal())
  return { ...maps, colour: (base: Triple) => detailBlend(maps.colour(base), detail.rgb, point, size) }
}
