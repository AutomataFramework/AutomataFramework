import type { ShaderSource } from '@automataframework/core/render'
import { Fn, attribute, mix, vec4 } from 'three/tsl'
import { WebGLCoordinateSystem, type Node, type NodeBuilder } from 'three/webgpu'

/**
 * Draw clipped edges into a depth-only radial map. Each sprite instance carries the
 * horizontal clip bounds and end distances in axes, and its row and radius in region.
 * The target has one row per shadow light and four equal faces across each row.
 */
export const radialShadowShader2D: ShaderSource = {
  name: 'radialShadowShader2D',
  features: [],
  parameters: [],
  inputs: [{ name: 'rows', type: 'f32' }],
  build({ input }) {
    const rows = input('rows') as Node<'float'>
    const corner = attribute<'vec3'>('position', 'vec3').xy.add(1).mul(0.5)
    const ends = attribute<'vec4'>('axes', 'vec4')
    const { x: row, y: radius } = attribute<'vec2'>('region', 'vec2')
    const position = Fn((builder: NodeBuilder) => {
      const x = mix(ends.x, ends.y, corner.x)
      const y = row.add(corner.y).mul(2).div(rows).oneMinus()
      const distance = mix(ends.z, ends.w, corner.x)
      const depth = distance.sub(1).mul(radius).div(radius.sub(1))
      const z = builder.renderer.coordinateSystem === WebGLCoordinateSystem ? depth.mul(2).sub(distance) : depth
      return vec4(x.mul(distance), y.mul(distance), z, distance)
    })()
    return { position, colour: vec4(0) }
  },
}
