import { Discard, Fn, attribute, varying, vec2, vec4 } from 'three/tsl'
import { LinearFilter, type Node, type TextureNode } from 'three/webgpu'
import type { DrawState, ShaderSource, ShaderContext } from '../contract/types.ts'

export const quadState: DrawState = { blend: 'premultiplied', depth: { test: false, write: false } }

export const quadCard: ShaderSource = {
  name: 'quadCard',
  features: ['LINEAR', 'CUTOUT'],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'picture', type: 'texture' },
  ],
  build: quadNodes,
}

export function quadMaterial(source: ShaderSource): ShaderSource {
  const extra = source.inputs.filter((input) => !quadCard.inputs.some((base) => base.name === input.name))
  return {
    ...source,
    name: 'quadCard / ' + source.name,
    features: [...new Set([...quadCard.features, ...source.features])],
    inputs: [...quadCard.inputs, ...extra],
    build: (context) => quadNodes(context, source),
  }
}

function quadNodes(context: ShaderContext, source?: ShaderSource) {
  const { input, choice } = context
  // On WebGPU a nearest texture compiles to a texel load without a sampler. Warm the same variant a draw uses.
  const picture = input('picture') as TextureNode
  if (choice.features.includes('LINEAR')) {
    picture.value.magFilter = LinearFilter
    picture.value.minFilter = LinearFilter
  }
  const corner = attribute<'vec3'>('position', 'vec3').xy
  const centre = attribute<'vec3'>('centre', 'vec3')
  const axes = attribute<'vec4'>('axes', 'vec4')
  const tint = varying(attribute<'vec4'>('tint', 'vec4'))
  const point = centre.xy.add(axes.xy.mul(corner.x)).add(axes.zw.mul(corner.y))
  const uv = quadCoordinates(corner)
  const sample = picture.sample(uv).mul(tint)
  const material = source?.build(context)
  const colour = material ? sample.mul(material.colour as Node<'vec4'>) : sample
  const threshold = choice.features.includes('CUTOUT') ? varying(attribute<'float'>('cutout', 'float')) : undefined
  return {
    position: material?.position ?? (input('transform') as Node<'mat4'>).mul(vec4(point, centre.z, 1)),
    colour: threshold ? solid(colour, threshold) : colour,
  }
}

export function quadCoordinates(corner: Node<'vec2'>) {
  const region = attribute<'vec2'>('region', 'vec2')
  const local = corner.add(1).mul(0.5)
  return varying(vec2(region.x.add(local.x.mul(region.y)), local.y))
}

function solid(colour: Node<'vec4'>, threshold: Node<'float'>) {
  return Fn(() => {
    Discard(colour.a.lessThan(threshold))
    return vec4(colour.rgb.div(colour.a), 1)
  })()
}
