import { Discard, Fn, attribute, varying, vec2, vec4 } from 'three/tsl'
import { LinearFilter, type Node, type TextureNode } from 'three/webgpu'
import type { DrawState, ShaderSource, ShaderContext } from '../contract/types.ts'

/** Sets premultiplied blending and disables depth operations for quads. */
export const quadState: DrawState = { blend: 'premultiplied', depth: { test: false, write: false } }

/** Defines the shader for a textured card. */
export const quadCard: ShaderSource = {
  name: 'quadCard',
  features: ['LINEAR', 'CUTOUT', 'HAZE', 'DEPTH'],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'picture', type: 'texture' },
    { name: 'planeHaze', type: 'vec4', feature: 'HAZE' },
  ],
  build: quadNodes,
}

/**
 * Adapts a material shader for drawing quads.
 * @param source - Shader supplying the material inputs.
 */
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

/** Defines a quad shader for writing picking IDs. */
export const quadOwners: ShaderSource = {
  ...quadCard,
  name: 'quad owners',
  features: ['LINEAR', 'CUTOUT', 'DEPTH'],
  build: (context) => quadNodes(context, undefined, true),
}

function quadNodes(context: ShaderContext, source?: ShaderSource, owners = false) {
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
  const region = attribute<'vec2'>('region', 'vec2')
  const tint = varying(attribute<'vec4'>('tint', 'vec4'))
  const point = centre.xy.add(axes.xy.mul(corner.x)).add(axes.zw.mul(corner.y))
  const local = corner.add(1).mul(0.5)
  const uv = varying(vec2(region.x.add(local.x.mul(region.y)), local.y))
  const sample = picture.sample(uv).mul(tint)
  const material = source?.build(context)
  const colour = material ? sample.mul(material.colour as Node<'vec4'>) : sample
  const threshold =
    owners || choice.features.includes('CUTOUT') ? varying(attribute<'float'>('cutout', 'float')) : undefined
  if (owners)
    return {
      position: (input('transform') as Node<'mat4'>).mul(vec4(point, centre.z, 1)),
      colour: Fn(() => {
        Discard(colour.a.lessThan(threshold!))
        return vec4(tint.rg, 0, 1)
      })(),
    }
  let ink = threshold ? solid(colour, threshold) : colour
  if (choice.features.includes('HAZE')) ink = hazed(ink, input('planeHaze') as Node<'vec4'>)
  if (choice.features.includes('DEPTH')) ink = covered(ink)
  return {
    position: material?.position ?? (input('transform') as Node<'mat4'>).mul(vec4(point, centre.z, 1)),
    colour: ink,
  }
}

function solid(colour: Node<'vec4'>, threshold: Node<'float'>) {
  return Fn(() => {
    Discard(colour.a.lessThan(threshold))
    return vec4(colour.rgb.div(colour.a), 1)
  })()
}

// Mix display bytes, keeping transparent texels transparent and the result premultiplied.
function hazed(ink: Node<'vec4'>, haze: Node<'vec4'>) {
  const rgb = ink.rgb.mul(haze.a.oneMinus()).add(haze.rgb.mul(ink.a).mul(haze.a))
  return vec4(rgb.mul(255).add(0.5).floor().div(255), ink.a)
}

function covered(ink: Node<'vec4'>) {
  return Fn(() => {
    Discard(ink.a.lessThanEqual(0))
    return ink
  })()
}
