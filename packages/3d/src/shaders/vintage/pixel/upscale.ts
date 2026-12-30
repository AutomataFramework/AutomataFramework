import { Fn, ivec2, mix, screenCoordinate, textureLoad, vec2, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import type { Pair, Scalar } from '../../shared/records.ts'

export const pixelUpscale: ShaderSource = {
  name: 'vintage pixel',
  features: ['WHOLE', 'SHARP'],
  parameters: [],
  inputs: [
    { name: 'picture', type: 'texture' },
    { name: 'imageSize', type: 'vec2' },
    { name: 'gridSize', type: 'vec2' },
    { name: 'outputSize', type: 'vec2' },
    { name: 'factor', type: 'f32' },
  ],
  build({ input, choice }) {
    const picture = input('picture') as TextureNode
    const size = input('imageSize') as Pair
    const grid = input('gridSize') as Pair
    const output = input('outputSize') as Pair
    const factor = (input('factor') as Scalar).max(1)
    const colour = Fn(() => {
      const extent = grid.mul(factor)
      const read = (point: Pair) => {
        const cell = point.div(factor).floor().clamp(vec2(0), grid.sub(1))
        const texel = cell.add(0.5).mul(size).div(grid)
        return textureLoad(picture, ivec2(texel.clamp(vec2(0), size.sub(1))))
      }
      if (choice.features.includes('WHOLE')) {
        const point = screenCoordinate.xy.sub(output.sub(extent).mul(0.5).floor())
        const inside = point.greaterThanEqual(vec2(0)).all().and(point.lessThan(extent).all())
        return inside.select(read(point), vec4(0, 0, 0, 1))
      }
      if (!choice.features.includes('SHARP')) {
        const cell = screenCoordinate.xy.mul(grid).div(output.max(1)).floor().clamp(vec2(0), grid.sub(1))
        const texel = cell.add(0.5).mul(size).div(grid.max(1))
        return textureLoad(picture, ivec2(texel.clamp(vec2(0), size.sub(1))))
      }
      // Interpolate the four neighbouring pixels of a virtual nearest-neighbour enlargement.
      const point = screenCoordinate.xy.mul(extent).div(output).sub(0.5).toVar()
      const cell = point.floor()
      const weight = point.fract()
      const row = (y: number) => mix(read(cell.add(vec2(0, y))), read(cell.add(vec2(1, y))), weight.x)
      return mix(row(0), row(1), weight.y)
    })()
    return { colour }
  },
}
