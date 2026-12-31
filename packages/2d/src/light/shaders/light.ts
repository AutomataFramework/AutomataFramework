import { cone } from './edges.ts'
import { sampledRadialShadow, type ShaderSource } from '@automataframework/core/render'
import { Break, Fn, If, Loop, float, int, ivec2, screenCoordinate, textureLoad, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import { capacity } from '../model/projection.ts'

export function fade(distance: Node<'float'>, falloff: Node<'float'>, bands: Node<'float'>) {
  const smooth = distance.mul(distance).oneMinus()
  const value = falloff.equal(0).select(smooth.mul(smooth), falloff.equal(1).select(distance.oneMinus(), float(1)))
  return quantize(value, bands)
}
function quantize(value: Node<'float'>, bands: Node<'float'>) {
  return bands.greaterThan(0).select(value.mul(bands).ceil().div(bands.max(1)), value)
}

/**
 * Multiply the stage picture by the sum of ambient, sun, point and spot lighting.
 * Positions and radii are in output pixels. A negative row disables shadows.
 * Choose PIXEL_ART for one crisp sample per pixel, or omit it for two edge samples.
 * SPOT reads the beam direction, outer cosine and reciprocal cosine span from cones.
 * SOFT reads lamp radius from radial.w and the half-sample count and width cap from filter.
 */
export const lightShader2D: ShaderSource = {
  name: 'lightShader2D',
  features: ['PIXEL_ART', 'SPOT', 'SOFT'],
  parameters: [{ name: 'lights', type: 'u32', default: 16 }],
  inputs: [
    { name: 'picture', type: 'texture' },
    { name: 'strip', type: 'depth' },
    { name: 'faceWidth', type: 'f32' },
    { name: 'base', type: 'vec3' },
    { name: 'count', type: 'f32' },
    { name: 'lamps', type: 'vec4', length: capacity },
    { name: 'colours', type: 'vec4', length: capacity },
    { name: 'receivers', type: 'texture' },
    { name: 'unlit', type: 'texture' },
    { name: 'cones', type: 'vec4', length: capacity, feature: 'SPOT' },
    { name: 'filter', type: 'vec2', feature: 'SOFT' },
    { name: 'radial', type: 'vec4', length: capacity },
  ],
  build({ input, choice }) {
    const lamps = input('lamps') as UniformArrayNode<'vec4'>
    const colours = input('colours') as UniformArrayNode<'vec4'>
    const radial = input('radial') as UniformArrayNode<'vec4'>
    const strip = input('strip') as TextureNode
    const width = input('faceWidth') as Node<'float'>
    const count = input('count') as Node<'float'>
    const beams = choice.features.includes('SPOT') ? (input('cones') as UniformArrayNode<'vec4'>) : undefined
    const filter = choice.features.includes('SOFT') ? (input('filter') as Node<'vec2'>) : undefined
    const pixel = screenCoordinate.xy
    const receiver = textureLoad(input('receivers') as TextureNode, ivec2(pixel))
    const unlit = textureLoad(input('unlit') as TextureNode, ivec2(pixel)).rgb
    const picture = textureLoad(input('picture') as TextureNode, ivec2(pixel))
    return {
      colour: Fn(() => {
        const plane = receiver.g.mul(255).round().toVar()
        const sum = (input('base') as Node<'vec3'>).toVar()
        Loop(Number(choice.parameters.lights), ({ i }) => {
          If(i.greaterThanEqual(int(count)), () => {
            Break()
          })
          const lamp = lamps.element(i).toVar()
          const { z: radius, w: row } = lamp
          const offset = pixel.sub(lamp.xy).toVar()
          const distance = offset.length().toVar()
          const { x: bands, y: layer, z: scene } = radial.element(i)
          const same = layer.equal(plane)
          If(distance.lessThan(radius).and(same.or(scene.equal(1))), () => {
            const colour = colours.element(i)
            const visibility = sampledRadialShadow({
              strip,
              offset,
              distance,
              radius,
              row,
              width,
              same,
              pixelArt: choice.features.includes('PIXEL_ART'),
              ...(filter && { filter, softness: radial.element(i).w, bands }),
            })
            if (beams) visibility.mulAssign(cone(beams.element(i), offset, distance))
            const attenuation = distance.lessThan(0.5).select(float(1), fade(distance.div(radius), colour.w, bands))
            sum.addAssign(colour.rgb.mul(attenuation).mul(visibility))
          })
        })
        const lit = picture.rgb.sub(unlit).max(0).mul(sum).add(unlit)
        return receiver.r.greaterThan(0).select(vec4(lit, picture.a), picture)
      })(),
    }
  },
}
