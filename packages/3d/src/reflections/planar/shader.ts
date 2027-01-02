import type { DrawState, ShaderSource } from '@automataframework/core/render'
import { attribute, float, Fn, If, int, Loop, mix, screenUV, vec2, vec3, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'

/** Reserve one stencil bit while shading the visible side of the rectangle. */
export const maskState = {
  blend: 'over',
  depth: { test: true, write: true },
  stencil: { pass: 'replace', writeMask: 128 },
} satisfies DrawState
export const displayMask = { ...maskState, blend: 'none', depth: { test: true, write: false } } satisfies DrawState
/** Test and clear the mirror bit, keeping all other stencil users intact. */
export const sampleState = {
  blend: 'over',
  stencil: { compare: 'equal', pass: 'zero', readMask: 128, writeMask: 128 },
} satisfies DrawState
export const displaySample = { ...sampleState, blend: 'premultiplied' } satisfies DrawState
/** Screen coordinates of the reflected camera reverse the horizontal axis. */
export const mirrorShader: ShaderSource = {
  name: 'planar mirror',
  features: ['PICTURE', 'DISPLAY'],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'finish', type: 'vec4' },
    { name: 'picture', type: 'texture', feature: 'PICTURE' },
  ],
  build({ choice, input }) {
    const position = (input('transform') as Node<'mat4'>).mul(vec4(attribute<'vec3'>('position', 'vec3'), 1))
    const finish = input('finish') as Node<'vec4'>
    if (!choice.features.includes('PICTURE')) return { position, colour: finish }
    const image = input('picture') as TextureNode
    const point = vec2(screenUV.x.oneMinus(), screenUV.y)
    const colour = Fn(() => {
      const sharp = image.sample(point).level(int(0)).rgb
      const result = sharp.toVar()
      If(finish.z.greaterThan(0), () => {
        const size = finish.xy
        const pos = point.mul(size).sub(0.5)
        const base = pos.floor()
        const fraction = pos.sub(base)
        const sigma = finish.z.mul(2).max(0.35)
        const inverse = float(-0.5).div(sigma.mul(sigma))
        const sum = vec3(0).toVar()
        const weight = float(0).toVar()
        const rows = { name: 'i', start: -4, end: 5, type: 'int' } as const
        const columns = { ...rows, name: 'j' }
        Loop(rows, columns, ({ i: dy, j: dx }) => {
          const offset = vec2(dx, dy)
          const delta = offset.sub(fraction)
          const w = delta.dot(delta).mul(inverse).exp()
          const uv = base.add(offset).add(0.5).div(size).clamp(vec2(0.5).div(size), size.sub(0.5).div(size))
          sum.addAssign(image.sample(uv).level(int(0)).rgb.mul(w))
          weight.addAssign(w)
        })
        result.assign(mix(sharp, sum.div(weight), finish.z.mul(6).clamp(0, 1)))
      })
      return result
    })()
    const alpha = choice.features.includes('DISPLAY') ? finish.w : float(1)
    return { position, colour: vec4(colour.mul(alpha), finish.w) }
  },
}
