import type { RenderOwner, GpuTexture } from '@automataframework/core/render'
import { type Storage3DTexture, Matrix4, Vector3, Vector4 } from 'three/webgpu'
import { float, instanceIndex, uint, uniform, uvec3, vec2, normalize } from 'three/tsl'
import { worldPosition, parallelEye } from '../../shaders/shared/view-position.ts'
import { sliceDepth } from '../../shaders/fog/sample.ts'
import type { Scalar } from '../../shaders/shared/records.ts'
import type { QualityLevel } from '@automataframework/core'

export function gridSize(tier: QualityLevel) {
  const scale = tier === 'high' || tier === 'ultra' ? 2 : 1
  return { width: 80 * scale, height: 45 * scale, depth: 32 * scale }
}
export function fogGrid(owner: RenderOwner, tier: QualityLevel, orthographic: boolean) {
  const { width, height, depth } = gridSize(tier)
  const textures: GpuTexture[] = []
  function volume(name: string) {
    const picture = owner.texture(name, {
      width,
      height,
      layers: depth,
      format: 'rgba16float',
      filter: 'linear',
      use: ['read', 'storage'],
    })
    textures.push(picture)
    return picture.texture as Storage3DTexture
  }
  const lens = { projection: uniform(new Matrix4()), eye: uniform(new Vector3()) }
  const previous = { projection: uniform(new Matrix4()), eye: uniform(new Vector3()) }
  const medium = uniform(new Vector4()),
    light = uniform(new Vector4()),
    ambient = uniform(new Vector3())
  const reach = medium.w
  const history = uniform(0),
    frame = uniform(0),
    forward = uniform(0)
  function cell(offset: Scalar) {
    const index = uint(instanceIndex)
    const pixel = uvec3(index.mod(width), index.div(width).mod(height), index.div(width * height))
    const uv = vec2(pixel.xy).add(0.5).div(vec2(width, height))
    const far = worldPosition(lens, uv, float(0.5))
    const eye = orthographic ? parallelEye(lens, far) : lens.eye
    const ray = normalize(far.sub(eye)).toVar()
    const distance = sliceDepth(float(pixel.z).add(offset).div(depth), reach)
    return { pixel, ray, point: eye.add(ray.mul(distance)).toVar() }
  }
  const injected = volume('fog injection'),
    blended = volume('fog blend'),
    prior = volume('fog history'),
    integrated = volume('fog integral')
  return {
    width,
    height,
    depth,
    count: width * height * depth,
    lens,
    previous,
    orthographic,
    medium,
    light,
    ambient,
    reach,
    history,
    frame,
    forward,
    cell,
    injected,
    blended,
    prior,
    integrated,
    destroy() {
      for (const texture of textures) texture.destroy()
    },
  }
}
export type Grid = ReturnType<typeof fogGrid>
