import {
  cameraProjectionMatrixInverse,
  cameraWorldMatrix,
  cubeTexture,
  float,
  mrt,
  positionGeometry,
  screenUV,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { CubeTexture, Texture } from 'three/webgpu'

export function backdrop(cube: Texture, hdr: boolean, extra: boolean) {
  const clip = vec4(screenUV.mul(vec2(2, -2)).add(vec2(-1, 1)), 1, 1)
  const view = cameraProjectionMatrixInverse.mul(clip)
  const ray = cameraWorldMatrix.mul(vec4(view.xyz, 0)).xyz
  const encoded = cubeTexture(cube as CubeTexture, vec3(ray.x.negate(), ray.yz)).level(float(0)).rgb
  const light = encoded.mul(encoded).mul(4)
  const colour = hdr ? light : light.div(light.add(1)).pow(1 / 2.2)
  return {
    vertexNode: vec4(positionGeometry.xy, float(1), 1),
    fragmentNode: mrt({
      output: vec4(colour, 1),
      owner: vec4(0),
      ...(extra && { velocity: vec4(2, 2, 0, 1), normal: vec4(0) }),
    }),
  }
}
