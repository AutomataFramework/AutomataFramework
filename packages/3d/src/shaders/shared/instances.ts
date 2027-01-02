import { attribute, dot, mat3, mat4, varying, vec4 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'

const column = (name: string) => attribute<'vec4'>(name, 'vec4')
export function instance(choice: ShaderContext['choice']) {
  if (!choice.features.includes('INSTANCES')) return
  const x = column('columnX'),
    y = column('columnY'),
    z = column('columnZ')
  const pigment = column('pigment')
  const normal = (axis: typeof x) => axis.xyz.div(dot(axis.xyz, axis.xyz).max(0.000001))
  const id = varying(pigment.w).round()
  return {
    model: mat4(vec4(x.xyz, 0), vec4(y.xyz, 0), vec4(z.xyz, 0), vec4(x.w, y.w, z.w, 1)),
    normals: mat3(normal(x), normal(y), normal(z)),
    wind: pigment.rgb,
    tint: choice.features.includes('WIND') ? attribute<'vec3'>('tint', 'vec3').mul(pigment.z) : pigment.rgb,
    outputs: { owner: vec4(id.mod(256), id.div(256).floor(), 0, 255).div(255) },
  }
}
