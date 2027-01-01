import {
  cameraProjectionMatrixInverse,
  cameraWorldMatrix,
  cubeTexture,
  float,
  mix,
  mrt,
  positionGeometry,
  screenUV,
  smoothstep,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { CubeTexture, Texture } from 'three/webgpu'
import type { Row, Triple } from '../shared/records.ts'
import { skyRamp } from '../screen/reconstruct.ts'

export function backdrop(cube: Texture, hdr: boolean, outputs: string[]) {
  const clip = vec4(screenUV.mul(vec2(2, -2)).add(vec2(-1, 1)), 1, 1)
  const view = cameraProjectionMatrixInverse.mul(clip)
  const ray = cameraWorldMatrix.mul(vec4(view.xyz, 0)).xyz
  const encoded = cubeTexture(cube as CubeTexture, vec3(ray.x.negate(), ray.yz)).level(float(0)).rgb
  const light = encoded.mul(encoded).mul(4)
  const colour = hdr ? light : light.div(light.add(1)).pow(1 / 2.2)
  return skyOutputs(colour, outputs)
}

export function gradientSky(top: Row, horizon: Triple, ground: Triple, hdr: boolean, outputs: string[]) {
  const sky = skyRamp(top, horizon, screenUV.y)
  const colour = mix(sky, ground, smoothstep(0.5, 1, screenUV.y))
  return skyOutputs(hdr ? colour : colour.sqrt(), outputs)
}

function skyOutputs(colour: Triple, outputs: string[]) {
  return {
    vertexNode: vec4(positionGeometry.xy, float(1), 1),
    fragmentNode: mrt({
      output: vec4(colour, 1),
      owner: vec4(0),
      ...(outputs.includes('velocity') && { velocity: vec4(2, 2, 0, 1) }),
      ...(outputs.includes('normal') && { normal: vec4(0) }),
    }),
  }
}
