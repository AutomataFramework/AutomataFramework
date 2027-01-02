import { gradeFilter, type ShaderSource } from '@automataframework/core/render'
import type { Node, TextureNode } from 'three/webgpu'
import {
  attribute,
  Discard,
  Fn,
  float,
  instanceIndex,
  int,
  ivec2,
  screenCoordinate,
  screenUV,
  textureLoad,
  varying,
  vec3,
  vec4,
} from 'three/tsl'
import { shoulder } from '../shared/curves.ts'
import { filmInput, filmRows } from '../shared/screen.ts'
import { recordAt } from '../shared/records.ts'

export function decalFeatures(project: boolean, hdr: boolean) {
  if (project) return hdr ? ['PROJECT'] : ['PROJECT', 'DISPLAY']
  return hdr ? [] : ['RETRO']
}

export const decalShader: ShaderSource = {
  name: 'runtime decals',
  features: ['PROJECT', 'DISPLAY', 'RETRO'],
  parameters: [],
  inputs: [
    { ...filmInput, feature: 'DISPLAY' },
    { name: 'transform', type: 'mat4' },
    { name: 'ring', type: 'vec2' },
    { name: 'marks', type: 'texture' },
    { name: 'inverse', type: 'mat4', feature: 'PROJECT' },
    { name: 'sceneDepth', type: 'depth', feature: 'PROJECT' },
  ],
  build({ input, choice }) {
    const project = choice.features.includes('PROJECT')
    const ring = input('ring') as Node<'vec2'>
    const index = int(instanceIndex).add(int(ring.x)).mod(int(ring.y)).mul(4)
    const read = recordAt(input('marks') as TextureNode)
    const x = read(index),
      y = read(index.add(1)),
      z = read(index.add(2))
    const row = read(index.add(3))
    const packed = row.x
    const tint = vec3(packed.div(65536).floor(), packed.div(256).floor().mod(256), packed.mod(256))
    const data = varying(vec4(tint.div(255), row.y))
    const vertex = attribute<'vec3'>('position', 'vec3')
    // The inverse rows have equal length and orthogonal axes.
    const local = vec3(vertex.xy, project ? vertex.z.mul(0.25) : float(0.001))
    const delta = local.sub(vec3(x.w, y.w, z.w))
    const world = x.xyz.mul(delta.x).add(y.xyz.mul(delta.y)).add(z.xyz.mul(delta.z)).div(x.xyz.dot(x.xyz))
    const position = (input('transform') as Node<'mat4'>).mul(vec4(world, 1))
    const clip = varying(position)
    const colour = Fn(() => {
      Discard(data.a.lessThanEqual(0))
      if (project) {
        const depth = textureLoad(input('sceneDepth') as TextureNode, ivec2(screenCoordinate.xy)).r
        Discard(depth.greaterThanEqual(1))
        const point = (input('inverse') as Node<'mat4'>).mul(vec4(clip.xy.div(clip.w), depth, 1))
        const box = vec3(varying(x).dot(point), varying(y).dot(point), varying(z).dot(point)).div(point.w).abs()
        Discard(box.x.max(box.y).greaterThan(0.5).or(box.z.greaterThan(0.125)))
      }
      const rgb = choice.features.includes('DISPLAY')
        ? gradeFilter.tone(filmRows(input), data.rgb, screenUV)
        : choice.features.includes('RETRO')
          ? shoulder(data.rgb)
          : data.rgb
      return vec4(rgb.mul(data.a), data.a)
    })()
    return { position, colour }
  },
}

export const decalState = (project: boolean) => ({
  blend: 'premultiplied' as const,
  cull: project ? ('front' as const) : ('back' as const),
  depth: { test: !project, write: false },
})
