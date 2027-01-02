import { motionBlur } from 'three/addons/tsl/display/MotionBlur.js'
import { Fn, If, Loop, float, ivec2, screenCoordinate, screenUV, textureLoad, vec2 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import { ticksPerSecond } from '@automataframework/core'
import type { ShaderSource } from '@automataframework/core/render'
import { imageAt, pixelAt, sizeOf } from '../../shaders/shared/screen.ts'
import type { Screen } from '../../render-graph/passes/screen.ts'
import { bypass, currentPicture } from '../../render-graph/geometry/read.ts'
import type { RenderNode } from '../../render-graph/types.ts'
import type { PhysicalCamera } from '../../camera-physical/schema.ts'

// Before sky composition the cleared colour has no light to contribute. Fetch the exact texel
// tested for depth so linear filtering cannot mix that clear colour into the silhouette.
function foregroundBlur(image: TextureNode, depth: TextureNode, span: Node<'vec2'>) {
  return Fn(() => {
    const colour = pixelAt(image).toVar()
    const weight = float(1).toVar()
    const size = sizeOf(image)
    const step = span.mul(size).div(16).toVar()
    If(step.x.abs().max(step.y.abs()).greaterThan(0), () => {
      Loop(8, ({ i }) => {
        const offset = step.mul(float(i).add(1))
        for (const point of [screenCoordinate.xy.sub(offset), screenCoordinate.xy.add(offset)]) {
          const pixel = ivec2(point.clamp(0, size.sub(1)))
          If(textureLoad(depth, pixel).r.lessThan(1), () => {
            colour.addAssign(textureLoad(image, pixel))
            weight.addAssign(1)
          })
        }
      })
    })
    return colour.div(weight)
  })()
}

export const motionGather: ShaderSource = {
  name: 'motion-blur',
  features: ['DEFERRED_SKY'],
  parameters: [],
  inputs: [
    { name: 'image', type: 'texture' },
    { name: 'depth', type: 'depth' },
    { name: 'velocity', type: 'texture' },
    { name: 'exposureTime', type: 'f32' },
  ],
  build({ input, choice }) {
    const image = imageAt(input)
    const delta = imageAt(input, 'velocity').sample(screenUV).xy
    const depth = imageAt(input, 'depth')
    const valid = depth.sample(screenUV).r.lessThan(1).and(delta.x.abs().max(delta.y.abs()).lessThan(1))
    const span = valid.select(delta.mul(input('exposureTime') as Node<'float'>), vec2(0))
    if (choice.features.includes('DEFERRED_SKY')) return { colour: foregroundBlur(image, depth, span) }
    return { colour: motionBlur(image, span) }
  },
}

// Velocities are UV displacement per frame. A missing lens gives a half-frame exposure.
function shutterScale(lens: PhysicalCamera | undefined, elapsed: number) {
  if (!lens) return 0.5
  return Math.min(2, lens.shutter * (elapsed > 0 ? 1000 / elapsed : ticksPerSecond))
}

export function motionPass(
  add: (screen: Screen) => RenderNode,
  image: string,
  mode: 'off' | 'photo' | 'always',
  deferredSky: boolean,
) {
  if (mode === 'off') return image
  const inputs = { image, depth: 'depth', velocity: 'velocity', exposureTime: 0.5 }
  const choice = { features: deferredSky ? ['DEFERRED_SKY'] : [] }
  const node = add({ name: 'motion-blur', source: motionGather, inputs, choice, output: 'blurred' })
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
