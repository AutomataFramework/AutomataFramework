import { motionBlur } from 'three/addons/tsl/display/MotionBlur.js'
import { screenUV, vec2 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { bypass, currentPicture } from '../../render-graph/geometry/read.ts'
import type { RenderNode } from '../../render-graph/types.ts'
import type { PhysicalCamera } from '../../camera-physical/schema.ts'

export const motionGather: ShaderSource = {
  name: 'motion-blur',
  features: [],
  parameters: [],
  inputs: [
    { name: 'image', type: 'texture' },
    { name: 'depth', type: 'texture' },
    { name: 'velocity', type: 'texture' },
    { name: 'exposureTime', type: 'f32' },
  ],
  build({ input }) {
    const image = input('image') as TextureNode
    const delta = (input('velocity') as TextureNode).sample(screenUV).xy
    const depth = (input('depth') as TextureNode).sample(screenUV).r
    const valid = depth.lessThan(1).and(delta.x.abs().max(delta.y.abs()).lessThan(1))
    const span = valid.select(delta.mul(input('exposureTime') as Node<'float'>), vec2(0))
    return { colour: motionBlur(image, span) }
  },
}

// Velocities are UV displacement per frame. A missing lens gives a half-frame exposure.
function shutterScale(lens: PhysicalCamera | undefined, elapsed: number) {
  if (!lens) return 0.5
  return Math.min(2, lens.shutter * (elapsed > 0 ? 1000 / elapsed : 60))
}

type Gather = { name: string; source: ShaderSource; output: string; inputs: Record<string, string | number> }
export function motionPass(add: (screen: Gather) => RenderNode, image: string, mode: 'off' | 'photo' | 'always') {
  if (mode === 'off') return image
  const inputs = { image, depth: 'depth', velocity: 'velocity', exposureTime: 0.5 }
  const node = add({ name: 'motion-blur', source: motionGather, inputs, output: 'blurred' })
  const { build } = node
  let route: (active: boolean) => void
  let last: number | undefined
  node.build = (context) => {
    const output = context.read('blurred') as TextureNode
    const skipped = { output: 'blurred', source: image }
    route = (active) => {
      if (active) bypass.delete(context.owner)
      else bypass.set(context.owner, skipped)
      output.value = currentPicture(context.owner, 'blurred').texture
    }
    node.destroy = () => bypass.delete(context.owner)
    return build(context)
  }
  node.when = ({ photo, camera, milliseconds }) => {
    const active = mode === 'always' || photo || !!camera.cutscene
    inputs.exposureTime = shutterScale(camera.physical, milliseconds - (last ?? milliseconds))
    last = milliseconds
    // Rebind the consumer to the original target while the gather is skipped.
    route(active)
    return active
  }
  return 'blurred'
}
