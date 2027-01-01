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

function skyRay() {
  const clip = vec4(screenUV.mul(vec2(2, -2)).add(vec2(-1, 1)), 1, 1)
  const view = cameraProjectionMatrixInverse.mul(clip)
  return cameraWorldMatrix.mul(vec4(view.xyz, 0)).xyz
}

export function backdrop(cube: Texture, hdr: boolean, outputs: string[]) {
  const ray = skyRay()
  const encoded = cubeTexture(cube as CubeTexture, vec3(ray.x.negate(), ray.yz)).level(float(0)).rgb
  const light = encoded.mul(encoded).mul(4)
  const colour = hdr ? light : light.div(light.add(1)).pow(1 / 2.2)
  return skyOutputs(colour, outputs)
}

export type SkyEncoding = 'screen' | 'display' | 'linear'
export type CloudShade = (ray: Triple, sky: Row) => Row

export function gradientSky(
  top: Row,
  horizon: Triple,
  ground: Triple,
  encoding: SkyEncoding,
  outputs: string[],
  shade?: CloudShade,
) {
  const sky = skyRamp(top, horizon, screenUV.y)
  const colour = mix(sky, ground, smoothstep(0.5, 1, screenUV.y))
  const base = encoding === 'screen' ? sky : encoding === 'linear' ? colour : colour.sqrt()
  return skyOutputs(shade ? shade(skyRay().normalize(), vec4(base, 1)).rgb : base, outputs)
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
