import type { ScreenSettings } from './screen-slots.ts'
import { Fn, float, int, ivec2, mix, smoothstep, textureLoad, textureSize, vec2, vec3 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import { unpackOwnerNode } from '@automataframework/core/render'
import type { Pair, Row, Scalar, Triple } from '../shared/records.ts'

export const skyRamp = (sky: Row, horizon: Triple, y: Scalar) => {
  const top = sky.w.lessThan(0).select(0.165, 0.42)
  return mix(sky.rgb, horizon, smoothstep(-0.025, top, y))
}

const weather = Fn(([colour, row, height, id, sky, horizon]: [Row, Scalar, Scalar, Scalar, Row, Triple]) => {
  const background = skyRamp(sky, horizon, row.add(0.5).div(height))
  return colour.rgb.add(id.equal(0).select(background.mul(colour.a), vec3(0)))
})

type Pixel = Node<'ivec2'>
export function reconstruction(image: TextureNode, owners: TextureNode, settings: ScreenSettings) {
  const size = ivec2(settings.gridSize ?? textureSize(image, int(0))).toVar()
  const clamp = (point: Pixel) => ivec2(vec2(point).max(vec2(0)).min(vec2(size).sub(1)))
  const labelAt = (point: Pixel) => unpackOwnerNode(textureLoad(owners, clamp(point)))
  const nativeAt = (position: Pixel) =>
    Fn(() => {
      const point = clamp(position).toVar(),
        id = labelAt(point).toVar(),
        colour = textureLoad(image, point).toVar()
      const row = float(point.y.sub(int(settings.verticalOffset)))
      return weather(colour, row, float(size.y), id, settings.skyWeather, settings.horizon)
    })()
  const composite = (grid: Pair) =>
    Fn(() => {
      const point = ivec2(grid.sub(0.5).floor()).toVar()
      const blend = grid.sub(0.5).fract().toVar()
      const row = (y: number) => mix(nativeAt(point.add(ivec2(0, y))), nativeAt(point.add(ivec2(1, y))), blend.x)
      return mix(row(0), row(1), blend.y)
    })()
  return { nativeAt, composite, size: vec2(size) }
}
