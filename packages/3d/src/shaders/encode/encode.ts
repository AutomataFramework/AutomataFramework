import { vec2, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { ShaderContext } from '@automataframework/core/render'
import type { Scalar, Triple } from '../shared/records.ts'

// Keep the display curve out of linear targets so the film pass sees unclipped highlights.
export function display(light: Triple, alpha: Scalar, transform: (light: Triple) => Triple) {
  return vec4(transform(light), alpha)
}
export function linear(light: Triple, alpha: Scalar) {
  return vec4(light, alpha)
}

export function retroVelocity(context: ShaderContext, world: Triple, prior = world) {
  const project = (name: string, point: Triple) => {
    const clip = (context.input(name) as Node<'mat4'>).mul(vec4(point, 1))
    return clip.xy.div(clip.w.max(0.0001))
  }
  const delta = project('currentView', world).sub(project('priorView', prior))
  return vec4(delta.mul(vec2(0.5, -0.5)), 0, 1)
}
