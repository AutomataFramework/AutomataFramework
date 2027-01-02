import { Vector2, Vector3, type Node, type TextureNode, type StorageTexture } from 'three/webgpu'
import {
  Fn,
  Loop,
  float,
  instanceIndex,
  mix,
  storageTexture,
  texture,
  textureStore,
  uint,
  uniform,
  uvec2,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { RenderOwner } from '@automataframework/core/render'

// Stereographic projection puts the zenith at the centre and the horizon on the unit circle.
function cloudDirection(uv: Node<'vec2'>) {
  const point = uv.mul(2).sub(1)
  const radiusSquared = point.dot(point)
  return vec3(point.x.mul(2), radiusSquared.oneMinus(), point.y.mul(2)).div(radiusSquared.add(1))
}

export function sampleCloud(view: TextureNode, ray: Node<'vec3'>) {
  const uv = ray.xz.div(ray.y.max(0).add(1)).mul(0.5).add(0.5).clamp(0, 1)
  return texture(view, uv).level(float(0))
}

export function volume({ targets }: RenderOwner, noise: TextureNode, origin: ReturnType<typeof cloudOrigin>) {
  for (const name of ['cloud-volume', 'cloud-history'])
    targets.add(name, { format: 'rgba16float', scale: 0.25, storage: true, filter: 'linear' })
  const get = (flip: boolean) => targets.get(flip ? 'cloud-history' : 'cloud-volume').texture as StorageTexture
  const output = storageTexture(get(false))
  const view = texture(get(false))
  const history = texture(get(true))
  const delta = uniform(new Vector3()),
    size = uniform(new Vector2())
  const weight = uniform(0),
    count = uniform(32, 'int'),
    depth = uniform(0)
  let flip = false,
    previous = ''
  const step = Fn(() => {
    const index = uint(instanceIndex),
      width = uint(size.x)
    const pixel = uvec2(index.mod(width), index.div(width))
    const ray = cloudDirection(vec2(pixel).add(0.5).div(size)).toVar()
    const slope = ray.xz.div(ray.y.max(0.02))
    const through = float(1).toVar(),
      light = float(0).toVar()
    Loop(count, ({ i }) => {
      const height = float(i).add(0.5).div(float(count))
      const uv = origin.xz.add(slope.mul(origin.y.add(height.mul(depth))))
      const coverage = texture(noise, uv).level(float(0)).b
      const detail = texture(noise, uv.mul(3).add(height.mul(0.15))).level(float(0)).r
      const profile = height.mul(height.oneMinus()).mul(4)
      const absorption = coverage.mul(profile).mul(detail).mul(9).div(float(count))
      light.addAssign(through.mul(absorption).mul(height.add(0.55)))
      through.mulAssign(absorption.oneMinus())
    })
    const current = vec4(vec3(light), through.oneMinus())
    // The cube is world aligned. Reproject the mid-plane intersection into the last eye's sky.
    const distance = origin.y.add(depth.mul(0.5)).div(ray.y.max(0.02))
    const offset = ray.mul(distance).add(delta)
    const prior = sampleCloud(history, offset.div(offset.length().max(0.0001)))
    textureStore(output, pixel, mix(current, prior, weight))
  })()
    .compute(1)
    .setName('cloud-volume')
  function update(position: Vector3, thickness: number, ultra: boolean, key: string, fieldChanged: boolean) {
    const target = get(flip),
      prior = get(!flip)
    const valid = prior === view.value && previous === key
    const refresh = fieldChanged || !position.equals(origin.value)
    if (valid && !refresh && !weight.value) return false
    previous = key
    flip = !flip
    output.value = view.value = target
    history.value = prior
    size.value.set(target.width, target.height)
    step.count = target.width * target.height
    count.value = ultra ? 64 : 32
    depth.value = thickness
    delta.value.subVectors(position, origin.value)
    delta.value.y *= -1
    weight.value = valid && refresh && delta.value.lengthSq() < 0.01 ? 0.8 : 0
    return true
  }
  return { step, view, update }
}
export const cloudOrigin = () => uniform(new Vector3())
