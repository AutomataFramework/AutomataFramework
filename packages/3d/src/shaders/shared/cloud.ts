import { Matrix4, DataTexture } from 'three/webgpu'
import { float, texture, uniform, vec4 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import { attachment } from '../../geometry/attachment.ts'
import type { Triple, Scalar } from './records.ts'

function bindings() {
  return { matrix: uniform(new Matrix4()), mask: texture(new DataTexture()) }
}
// Program variants outlive individual graphs. Share the nodes, and bind the active view before drawing.
const shadows = attachment<ShaderContext['globals'], ReturnType<typeof bindings>>()
export function cloudShadow(globals: ShaderContext['globals']) {
  const held = shadows.get(globals)
  if (held) return held
  const nodes = bindings()
  shadows.set(globals, nodes)
  return nodes
}

export function cloudLight({ choice, globals }: ShaderContext) {
  if (!choice.features.includes('CLOUD_SHADOW')) return (_point: Triple, light: Scalar) => light
  const { matrix, mask } = cloudShadow(globals)
  return (point: Triple, light: Scalar) => {
    const uv = matrix.mul(vec4(point, 1)).xy
    return light.mul(texture(mask, uv).level(float(0)).g)
  }
}
