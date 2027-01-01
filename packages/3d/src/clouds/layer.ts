import { Vector3, type Node, type CubeTexture, type StorageTextureNode } from 'three/webgpu'
import { cubeTexture, float, mix, texture, vec3, vec4 } from 'three/tsl'
import type { RenderOwner, GpuTexture } from '@automataframework/core/render'
import type { FrameView3D, RenderNode } from '../render-graph/types.ts'
import type { SkyInput } from '../sky/tables.ts'
import { dispatch } from '../shaders/sky/dispatch.ts'
import { faces } from '../shaders/sky/projection.ts'
import { cloudMap } from './shadow.ts'
import { cloudOrigin, sampleCloud, volume } from './march.ts'
import { tile } from './noise.ts'

const index = (value: number) => Math.floor(value * tile) & (tile - 1)
export function cloudLayer(owner: RenderOwner, mode: 'layer' | 'volume') {
  const field = cloudMap(owner)
  const noise = texture(field.map.texture)
  const origin = cloudOrigin()
  const march = mode === 'volume' && owner.gpu.api === 'webgpu' ? volume(owner, noise, origin) : undefined
  const position = new Vector3()
  let previous = ''
  function update(frame: FrameView3D, { look, sun }: SkyInput) {
    const { x, z, scale, base, thickness, cover, density, changed } = field.update(
      look?.air,
      sun,
      frame.photo || look?.lessMotion ? 0 : look?.seconds,
    )
    const eye = frame.camera.position3D
    position.set(x + eye.x * scale, (base - eye.y) * scale, z + eye.z * scale)
    const key = [base, thickness, cover, density, frame.quality, frame.photo].join()
    const dirty = march
      ? march.update(position, thickness * scale, frame.quality === 'ultra', key, changed)
      : previous !== key || !origin.value.equals(position)
    origin.value.copy(position)
    previous = key
    return dirty
  }
  function shade(ray: Node<'vec3'>, sky: Node<'vec4'>) {
    const uv = origin.xz.add(ray.xz.mul(origin.y.div(ray.y.max(0.02))))
    const cloud = march ? sampleCloud(march.view, ray) : vec4(vec3(1), texture(noise, uv).level(float(0)).b)
    const light = march ? cloud.rgb.div(cloud.a.max(0.001)) : vec3(1)
    return vec4(mix(sky.rgb, light, cloud.a.mul(ray.y.smoothstep(0.02, 0.15))), 1)
  }
  function gradient(x: number, y: number, z: number) {
    if (y <= 0.02) return 0
    const point = origin.value
    const u = index(point.x + (x * point.y) / y),
      v = index(point.z + (z * point.y) / y)
    return (field.bytes[4 * (v * tile + u) + 2]! / 255) * Math.min(1, (y - 0.02) / 0.13)
  }
  function project(cube: GpuTexture, output: StorageTextureNode) {
    return dispatch(output, (uv) =>
      faces(uv, (ray) => {
        const rgb = cubeTexture(cube.texture as CubeTexture, vec3(ray.x.negate(), ray.yz)).level(float(0)).rgb
        return shade(ray, vec4(rgb.mul(rgb).mul(4), 1))
      }),
    )
  }
  return { update, shade, gradient, project, step: march?.step, destroy: field.destroy }
}

export function cloudNode(
  clouds: ReturnType<typeof cloudLayer>,
  current: () => SkyInput['look'],
  readSun: () => SkyInput['sun'],
): RenderNode {
  const { step } = clouds
  return {
    name: 'atmosphere',
    before: ['forward'],
    reads: [],
    writes: [],
    ...(step && { compute: 'optional' }),
    when: (frame) => clouds.update(frame, { look: current(), sun: readSun(), scattering: undefined }),
    build(context) {
      if (step) context.compute(step)
      return {}
    },
    destroy() {
      step?.dispose()
      clouds.destroy()
    },
  }
}
