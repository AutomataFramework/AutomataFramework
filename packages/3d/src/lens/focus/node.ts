import { clamp, distance3D } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { uniform, uv } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js'
import type { RenderNode } from '../../render-graph/types.ts'

export function depthOfField(owner: RenderOwner, mode: 'photo' | 'always') {
  const { targets } = owner
  const { width, height } = targets.get('screen').description
  const name = 'depth-of-field'
  targets.add(name, { size: { width, height }, format: 'rgba8unorm' })
  const near = uniform(0.1),
    far = uniform(400),
    orthographic = uniform(false)
  const distance = uniform(1),
    range = uniform(1),
    radius = uniform(1)
  let effect: ReturnType<typeof dof> | undefined
  let active = false
  const node: RenderNode = {
    name,
    reads: ['screen', 'depth'],
    writes: [name],
    when({ photo, camera }) {
      active = (mode === 'always' || photo || !!camera.cutscene) && camera.focusStrength !== 0
      return active
    },
    build(context) {
      const image = context.read('screen') as TextureNode
      const depth = (context.read('depth') as TextureNode).sample(uv()).r
      const span = far.sub(near).mul(depth)
      const viewZ = orthographic.select(near.add(span), near.mul(far).div(far.sub(span))).negate()
      effect = dof(image, viewZ, distance, range, radius)
      return { [name]: effect }
    },
    update({ camera }) {
      near.value = camera.near
      far.value = camera.far
      orthographic.value = camera.projection.type === 'orthographic'
      distance.value = camera.focusDistance ?? distance3D(camera.position3D, camera.target3D)
      range.value = Math.max(0.5, distance.value / 2)
      const aperture = camera.physical?.aperture ?? 2.8
      // Limit the distance between kernel taps on tall displays to avoid repeated silhouettes.
      radius.value = Math.min(10, height / (36 * aperture)) * clamp(camera.focusStrength ?? 1)
    },
    destroy() {
      effect?.dispose()
    },
  }
  return { node, active: () => active }
}
