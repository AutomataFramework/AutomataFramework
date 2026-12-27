import { radialVisibility, type ShaderSource } from '@automataframework/core/render'
import { Discard, Fn, If, attribute, float, mix, screenCoordinate, varying, vec2, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import { cone } from './edges.ts'
import { fade } from './light.ts'

/** Project a cutout or contact ellipse onto the floor. Depth keeps the strongest alpha in a slot. */
export const groundShadowShader2D: ShaderSource = {
  name: 'groundShadowShader2D',
  features: [],
  parameters: [],
  inputs: [
    { name: 'picture', type: 'texture' },
    { name: 'strip', type: 'depth' },
    { name: 'top', type: 'vec4' },
    { name: 'bottom', type: 'vec4' },
    { name: 'region', type: 'vec4' },
    { name: 'lamp', type: 'vec4' },
    { name: 'beam', type: 'vec4' },
    { name: 'surface', type: 'vec4' },
    { name: 'strength', type: 'vec4' },
  ],
  build({ input }) {
    const vector = (name: string) => input(name) as Node<'vec4'>
    const top = vector('top'),
      bottom = vector('bottom'),
      region = vector('region')
    const { x: width, y: height, z: faceWidth, w: bands } = vector('surface')
    const { x: base, y: limit, z: threshold, w: falloff } = vector('strength')
    const lamp = vector('lamp'),
      radius = lamp.z,
      row = lamp.w
    const corner = attribute<'vec3'>('position', 'vec3').xy.add(1).mul(0.5)
    const edge = mix(top, bottom, corner.y)
    const point = mix(edge.xy, edge.zw, corner.x).div(vec2(width, height))
    const local = varying(corner)
    const alpha = Fn(() => {
      const ink = float(base).toVar()
      If(threshold.lessThan(0), () => {
        Discard(local.sub(0.5).length().greaterThan(0.5))
      }).Else(() => {
        const texel = (input('picture') as TextureNode).sample(region.xy.add(local.mul(region.zw)))
        Discard(texel.a.lessThan(threshold).or(texel.a.equal(0)))
        If(radius.greaterThan(0), () => {
          const offset = screenCoordinate.xy.sub(lamp.xy)
          const distance = offset.length()
          Discard(distance.greaterThanEqual(radius))
          const amount = distance
            .lessThan(0.5)
            .select(float(1), fade(distance.div(radius), falloff, bands))
            .mul(cone(vector('beam'), offset, distance))
          Discard(amount.lessThanEqual(0))
          ink.mulAssign(amount.min(limit))
          If(row.greaterThanEqual(0).and(distance.greaterThanEqual(0.5)), () => {
            ink.mulAssign(radialVisibility(input('strip') as TextureNode, offset, radius, row, faceWidth))
          })
        })
      })
      return ink
    })()
    return {
      position: vec4(point.x.mul(2).sub(1), point.y.mul(2).oneMinus(), 0, 1),
      colour: vec4(0, 0, 0, alpha),
      depth: alpha.oneMinus(),
    }
  },
}
