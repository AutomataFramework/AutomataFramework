import { materialSlots, materialLength } from './slots.ts'
import { attribute, dot, normalize, positionWorld, normalWorld, varying, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { rows } from '../shared/records.ts'
import { directLight } from '../modern/lighting/brdf.ts'

/** Direct light without atmosphere. The same draw rows feed the Modern forward pass. */
export const litSurface: ShaderSource = {
  name: 'lit surface',
  features: ['PHYSICAL', 'PICTURE', 'UNLIT', 'RAW'],
  parameters: [],
  inputs: [
    { name: 'draw', type: 'vec4', length: materialLength },
    { name: 'picture', type: 'texture', feature: 'PICTURE' },
  ],
  build({ choice, input }) {
    const draw = rows(input, 'draw')
    const material = materialSlots(draw)
    const physical = choice.features.includes('PHYSICAL')
    const normal = normalize(normalWorld)
    const light = material.sunDirection
    const albedo = material.albedo
    const coordinates = varying(attribute<'vec2'>('coordinates', 'vec2'))
    const base = choice.features.includes('PICTURE')
      ? albedo.mul((input('picture') as TextureNode).sample(coordinates.mul(material.repeat)).rgb)
      : albedo
    if (choice.features.includes('UNLIT') || choice.features.includes('RAW'))
      return { colour: vec4(base, material.opacity) }
    const reflected = physical
      ? directLight(
          draw,
          { point: positionWorld, normal, base, rough: material.roughness, metal: material.metallic },
          light,
        )
      : base.mul(dot(normal, light).max(0))
    const lit = base.mul(material.ambient.add(material.emission)).add(reflected.mul(material.sunRadiance))
    return { colour: vec4(lit, physical ? 1 : material.baseOpacity) }
  },
}
