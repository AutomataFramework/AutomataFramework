import type { ScreenSettings } from './slots.ts'
import { Fn, If, dot, float, int, ivec2, mix, smoothstep, textureLoad, textureSize, vec2, vec3 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import { unpackOwnerNode } from '@automataframework/core/render'
import type { Pair, Row, Scalar, Triple } from '../light/inputs.ts'

const transition = Fn(([fraction, pitch]: [Pair, Scalar]) => {
  const edge = vec2(0.15, 0.19)
  return mix(fraction, smoothstep(edge, edge.oneMinus(), fraction), smoothstep(0.76, 2.55, pitch))
})
export const aperture = Fn(([base, grid, screen, pitch]: [Triple, Pair, Pair, Scalar]) => {
  const phase = pitch.lessThan(3).select(screen.div(3), grid).sub(0.5).fract().mul(6.2831853).toVar()
  const wave = phase.cos().toVar(),
    square = wave.mul(wave)
  const fine = smoothstep(4.35, 7.4, pitch)
  const opening = wave.sub(square.mul(2).sub(1).mul(0.47).mul(fine)).add(
    wave
      .mul(square.mul(4).sub(3))
      .mul(0.17)
      .mul(smoothstep(6.4, 9.1, pitch)),
  )
  const luma = dot(base, vec3(0.25, 0.65, 0.1))
  const mask = dot(opening, vec2(0.09, smoothstep(0.08, 0.93, luma).mul(-1.21).add(1.52).mul(0.14)))
  const wing = phase.x.sin().mul(fine.mul(0.45).mul(wave.x).oneMinus()).mul(0.866)
  const side = wave.x.mul(-0.5)
  const stripes = vec3(side.sub(wing), wave.x, side.add(wing))
  const modulation = stripes
    .mul(0.13)
    .mul(smoothstep(2.8, 6.1, pitch))
    .add(mask)
  const low = dot(wave, vec2(0.065, 0.17))
  return base.add(
    mix(vec3(low), modulation, smoothstep(2.15, 3.6, pitch))
      .mul(base)
      .mul(base.oneMinus()),
  )
})

const weather = Fn(([colour, row, height, id, sky, horizon]: [Row, Scalar, Scalar, Scalar, Row, Triple]) => {
  const top = sky.w.lessThan(0).select(0.165, 0.42)
  const background = mix(sky.rgb, horizon, smoothstep(-0.025, top, row.add(0.5).div(height)))
  return colour.rgb.add(id.equal(0).select(background.mul(colour.a), vec3(0)))
})

type Pixel = Node<'ivec2'>
const neighbours = (point: Pixel, edge: (at: Pixel) => Node<'bool'>) =>
  edge(point.add(ivec2(1, 0)))
    .or(edge(point.sub(ivec2(1, 0))))
    .or(edge(point.add(ivec2(0, 1))))
    .or(edge(point.sub(ivec2(0, 1))))

export function reconstruction(
  image: TextureNode,
  owners: TextureNode,
  depth: TextureNode,
  settings: ScreenSettings,
  hybrid: boolean,
) {
  const size = ivec2(textureSize(image, int(0))).toVar()
  const clamp = (point: Pixel) => ivec2(vec2(point).max(vec2(0)).min(vec2(size).sub(1)))
  const labelAt = (point: Pixel) => unpackOwnerNode(textureLoad(owners, clamp(point)))
  const depthAt = (point: Pixel) => textureLoad(depth, clamp(point)).r
  const outline = (point: Pixel, id: Scalar, alpha: Scalar) =>
    Fn(() => {
      const shade = float(1).toVar()
      If(settings.edges.greaterThan(0).and(id.notEqual(0)), () => {
        If(alpha.greaterThan(0), () => {
          const here = depthAt(point).toVar(),
            limit = here.add(here.oneMinus().mul(0.12).max(0.0002))
          If(
            neighbours(point, (at) => depthAt(at).greaterThan(limit)),
            () => {
              shade.assign(0.65)
            },
          )
        }).Else(() => {
          If(
            neighbours(point, (at) => labelAt(at).notEqual(id)),
            () => {
              shade.assign(0.65)
            },
          )
        })
      })
      return shade
    })()

  const nativeAt = (position: Pixel) =>
    Fn(() => {
      const point = clamp(position).toVar(),
        id = labelAt(point).toVar(),
        colour = textureLoad(image, point).toVar()
      const row = float(point.y.sub(int(settings.verticalOffset)))
      return weather(colour, row, float(size.y), id, settings.skyWeather, settings.horizon).mul(
        outline(point, id, colour.a),
      )
    })()
  const composite = (grid: Pair, pitch: Scalar) =>
    Fn(() => {
      const point = ivec2(grid.sub(0.5).floor()).toVar()
      const fraction = grid.sub(0.5).fract()
      const blend = (hybrid ? transition(fraction, pitch) : fraction).toVar()
      const row = (y: number) => mix(nativeAt(point.add(ivec2(0, y))), nativeAt(point.add(ivec2(1, y))), blend.x)
      return mix(row(0), row(1), blend.y)
    })()
  return { nativeAt, composite, size: vec2(size) }
}
