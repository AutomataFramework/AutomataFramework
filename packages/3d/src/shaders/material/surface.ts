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
    { name: 'draw', type: 'vec4', length: 20 },
    { name: 'picture', type: 'texture', feature: 'PICTURE' },
  ],
  build({ choice, input }) {
    const draw = rows(input, 'draw')
    const physical = choice.features.includes('PHYSICAL')
    const normal = normalize(normalWorld)
    const light = draw(0).xyz
    const albedo = draw(4).rgb
    const coordinates = varying(attribute<'vec2'>('coordinates', 'vec2'))
    const base = choice.features.includes('PICTURE')
      ? albedo.mul((input('picture') as TextureNode).sample(coordinates.mul(draw(6).yz)).rgb)
      : albedo
    if (choice.features.includes('UNLIT') || choice.features.includes('RAW')) return { colour: vec4(base, draw(5).w) }
    const reflected = physical
      ? directLight(draw, { point: positionWorld, normal, base, rough: draw(5).x, metal: draw(4).w }, light)
      : base.mul(dot(normal, light).max(0))
    const lit = base.mul(draw(0).w.add(draw(5).z)).add(reflected.mul(draw(1).rgb))
    return { colour: vec4(lit, physical ? 1 : draw(4).a) }
  },
}
