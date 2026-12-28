import {
  Discard,
  Fn,
  If,
  Loop,
  cross,
  dot,
  float,
  ivec2,
  mix,
  normalize,
  screenCoordinate,
  screenUV,
  smoothstep,
  step,
  textureLoad,
  textureSize,
  vec2,
  vec4,
} from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderSource } from '@automataframework/core/render'
import { bayerThreshold } from '../shared/bayer.ts'
import type { Pair, Row, Triple } from '../shared/records.ts'
import { parallelBack, worldPosition } from '../shared/view-position.ts'
type Film = Parameters<typeof worldPosition>[0]

type Surface = { film: Film; depth: TextureNode; size: Pair; centre: Pair; point: Triple }

export function depthNormal({ film, depth, size, centre, point }: Surface, coord?: Pair) {
  const back = parallelBack(film.projection)
  function neighbour(offset: Pair) {
    const pixel = centre.mul(size).add(offset).floor()
    const bounded = pixel.clamp(vec2(0), size.sub(1))
    return worldPosition(film, bounded.add(0.5).div(size), textureLoad(depth, ivec2(bounded)).r)
  }
  function difference(dimension: 'x' | 'y') {
    const axis = dimension === 'x' ? vec2(1, 0) : vec2(0, -1)
    const plus = neighbour(axis).sub(point)
    const minus = point.sub(neighbour(axis.negate()))
    const nearer = dot(plus, back).abs().lessThan(dot(minus, back).abs())
    // On Metal, reconstructing the same clamped texel can leave a nonzero tangent.
    if (coord) {
      const first = coord[dimension].lessThanEqual(0)
      const last = coord[dimension].greaterThanEqual(size[dimension].sub(1))
      const [missingMinus, missingPlus] = dimension === 'x' ? [first, last] : [last, first]
      return missingMinus.or(nearer.and(missingPlus.not())).select(plus, minus)
    }
    return dot(minus, minus)
      .equal(0)
      .or(nearer.and(dot(plus, plus).greaterThan(0)))
      .select(plus, minus)
  }
  // Screen y grows down, so the upward tangent uses the preceding row.
  const normal = cross(difference('x'), difference('y'))
  return dot(normal, normal).greaterThan(0).select(normalize(normal), back)
}

export function contactShadow({ film, depth, size, centre, point }: Surface, sun: Triple, steps: number) {
  const forward = parallelBack(film.projection).negate()
  const bias = dot(point.sub(film.eye), forward).abs().mul(0.002).add(0.01)
  const jitter = bayerThreshold(screenCoordinate.xy).sub(0.5)
  const blocked = float(0).toVar()
  Loop(steps, ({ i }) => {
    // Transform the sun and sample together. Only their depth difference needs the view axis.
    const sample = point.add(
      sun.mul(
        float(i)
          .add(0.5)
          .add(jitter)
          .mul(0.3 / steps),
      ),
    )
    const clip = film.projection.mul(vec4(sample, 1))
    const uv = clip.xy.div(clip.w).mul(vec2(0.5, -0.5)).add(0.5)
    If(clip.w.greaterThan(0).and(uv.x.min(uv.y).greaterThanEqual(0)).and(uv.x.max(uv.y).lessThan(1)), () => {
      const z = textureLoad(depth, ivec2(uv.mul(size))).r
      const delta = dot(sample.sub(worldPosition(film, uv, z)), forward)
      const hit = step(bias, delta).mul(step(delta, 0.08))
      blocked.assign(blocked.max(hit.mul(float(i).div(steps).oneMinus())))
    })
  })
  const edge = centre.min(centre.oneMinus())
  return blocked.mul(smoothstep(0, 0.05, edge.x.min(edge.y))).oneMinus()
}

export const gridInput = { name: 'grid', type: 'vec4', feature: 'LINE_DISTANCE' } as const

export function activeGrid({ input, choice }: ShaderContext, output: 'depth' | 'occlusion') {
  if (!choice.features.includes('LINE_DISTANCE')) return
  const grid = input('grid') as Row
  const sizes = { depth: grid.xy, occlusion: grid.zw }
  // Linear filtering can round past the last texel centre. Repeat that texel in the first padding row and column.
  const size = output === 'occlusion' ? sizes.occlusion.add(1) : sizes.depth
  Discard(screenCoordinate.x.greaterThan(size.x).or(screenCoordinate.y.greaterThan(size.y)))
  return sizes
}

export const retroFinish: ShaderSource = {
  name: 'retro finish',
  features: ['LINE_DISTANCE'],
  parameters: [],
  inputs: [
    gridInput,
    { name: 'image', type: 'texture' },
    { name: 'occlusion', type: 'texture' },
    { name: 'depth', type: 'depth' },
  ],
  build: (context) => ({
    colour: Fn(() => {
      const { input } = context
      const grid = activeGrid(context, 'depth')
      const occlusion = input('occlusion') as TextureNode
      const pixel = ivec2(screenCoordinate.xy)
      const original = textureLoad(input('image') as TextureNode, pixel)
      const uv = grid
        ? screenCoordinate.xy
            .div(grid.depth)
            .mul(grid.occlusion)
            .clamp(vec2(0.5), grid.occlusion.sub(0.5))
            .div(vec2(textureSize(occlusion, 0)))
        : screenUV
      const red = occlusion.sample(uv).level(float(0)).r
      const factor = textureLoad(input('depth') as TextureNode, pixel)
        .r.lessThan(1)
        .select(mix(1, red, 0.6), 1)
      return vec4(original.rgb.mul(factor), original.a)
    })(),
  }),
}
