import { radialVisibility, type ShaderSource } from '@automataframework/core/render'
import { Break, Fn, If, Loop, float, int, ivec2, screenCoordinate, textureLoad, vec2, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import { capacity } from './projection.ts'

function fade(distance: Node<'float'>, falloff: Node<'float'>, bands: Node<'float'>) {
  const smooth = distance.mul(distance).oneMinus()
  const value = falloff.equal(0).select(smooth.mul(smooth), falloff.equal(1).select(distance.oneMinus(), float(1)))
  return bands.greaterThan(0).select(value.mul(bands).ceil().div(bands.max(1)), value)
}

/**
 * Multiply the stage picture by the sum of ambient, sun and point lighting.
 * Positions and radii are in output pixels. A negative row disables shadows.
 * Choose PIXEL_ART for one crisp sample per pixel, or omit it for two edge samples.
 */
export const lightShader2D: ShaderSource = {
  name: 'lightShader2D',
  features: ['PIXEL_ART'],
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
    { name: 'radial', type: 'vec4', length: capacity },
  ],
  build({ input, choice }) {
    const lamps = input('lamps') as UniformArrayNode<'vec4'>
    const colours = input('colours') as UniformArrayNode<'vec4'>
    const radial = input('radial') as UniformArrayNode<'vec4'>
    const strip = input('strip') as TextureNode
    const width = input('faceWidth') as Node<'float'>
    const count = input('count') as Node<'float'>
    const pixel = screenCoordinate.xy
    const receiver = textureLoad(input('receivers') as TextureNode, ivec2(pixel))
    const picture = textureLoad(input('picture') as TextureNode, ivec2(pixel))
    return {
      colour: Fn(() => {
        const plane = receiver.g.mul(255).round().toVar()
        const sum = (input('base') as Node<'vec3'>).toVar()
        Loop(Number(choice.parameters.lights), ({ i }) => {
          If(i.greaterThanEqual(int(count)), () => Break())
          const lamp = lamps.element(i).toVar()
          const { z: radius, w: row } = lamp
          const read = (at: Node<'vec2'>) => radialVisibility(strip, at, radius, row, width)
          const offset = pixel.sub(lamp.xy).toVar()
          const distance = offset.length().toVar()
          const { x: bands, y: layer, z: scene } = radial.element(i)
          const same = layer.equal(plane)
          If(distance.lessThan(radius).and(same.or(scene.equal(1))), () => {
            const colour = colours.element(i)
            const visibility = float(1).toVar()
            If(same.and(row.greaterThanEqual(0)).and(distance.greaterThanEqual(0.5)), () => {
              if (choice.features.includes('PIXEL_ART')) visibility.assign(read(offset))
              else {
                const side = vec2(offset.y.negate(), offset.x).div(distance.max(0.0001)).mul(0.5)
                visibility.assign(
                  read(offset.sub(side))
                    .add(read(offset.add(side)))
                    .mul(0.5),
                )
              }
            })
            const attenuation = distance.lessThan(0.5).select(float(1), fade(distance.div(radius), colour.w, bands))
            sum.addAssign(colour.rgb.mul(attenuation).mul(visibility))
          })
        })
        return receiver.r.greaterThan(0).select(vec4(picture.rgb.mul(sum), picture.a), picture)
      })(),
    }
  },
}
