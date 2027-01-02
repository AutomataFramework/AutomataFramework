// The evening sky, painted for each pixel: warm near the sun, blue overhead, with slow clouds lit from below.
import { type Renderer, type Vector3D } from '@automataframework/core'
import { drawBox, setGlobalUniform } from '@automataframework/3d'
import type { ShaderSource } from '@automataframework/core/render'
import {
  attribute,
  dot,
  float,
  mat4,
  mix,
  mx_fractal_noise_float,
  normalize,
  smoothstep,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { Node } from 'three/webgpu'
import { finish } from './finish.ts'
import { toSun } from './sun.ts'

type Number = Node<'float'>
export const clip = () =>
  mat4(
    attribute<'vec4'>('clip0', 'vec4'),
    attribute<'vec4'>('clip1', 'vec4'),
    attribute<'vec4'>('clip2', 'vec4'),
    attribute<'vec4'>('clip3', 'vec4'),
  )

function clearSky(ray: Node<'vec3'>) {
  const sun = vec3(toSun.x, toSun.y, toSun.z)
  const height = ray.y.max(0)
  const near = dot(normalize(vec3(ray.x, 0.0001, ray.z)), normalize(vec3(toSun.x, 0, toSun.z)))
    .mul(0.5)
    .add(0.5)
    .clamp(0.001, 1)
  const warm = near.pow(2.2)
  const low = mix(vec3(0.62, 0.36, 0.42), vec3(1.7, 0.7, 0.26), warm)
  const middle = mix(vec3(0.34, 0.3, 0.5), vec3(0.98, 0.5, 0.4), warm)
  const top = vec3(0.09, 0.17, 0.42)
  const plain = mix(mix(low, middle, smoothstep(0, 0.2, height)), top, smoothstep(0.1, 0.72, height))
  const toward = dot(ray, sun).clamp(0.02, 1)
  const halo = vec3(1.5, 0.72, 0.28)
    .mul(toward.pow(24))
    .mul(0.7)
    .add(vec3(2.4, 1.5, 0.8).mul(toward.pow(260)))
  return { toward, warm, height, open: plain.add(halo) }
}
/** The sky without its clouds, for anything that mirrors it. */
export const openSky = (ray: Node<'vec3'>) => clearSky(ray).open

export const eveningSky: ShaderSource = {
  name: 'evening sky',
  features: [],
  parameters: [],
  inputs: [],
  build: ({ globals }) => {
    const corner = attribute<'vec3'>('position', 'vec3')
    const place = clip().mul(vec4(corner, 1))
    const ray = normalize(varying(corner)) as unknown as Node<'vec3'>
    const { toward, warm, height, open } = clearSky(ray)
    const disc = vec3(26, 17, 9).mul(smoothstep(0.99925, 0.99955, toward))
    // Clouds lie on a flat ceiling, so they crowd together towards the horizon.
    const drift = (globals('skyTime') as Number).mul(0.004)
    const flat = ray.xz.div(height.add(0.16)).mul(vec2(0.62, 1.25))
    const heap = (at: typeof flat) =>
      mx_fractal_noise_float(vec3(at.add(vec2(drift, 0)), drift.mul(0.6)), 5, 2.1, 0.52) as unknown as Number
    const here = heap(flat)
    const ahead = heap(flat.add(vec2(toSun.x * 0.16, toSun.z * 0.3)))
    const cover = smoothstep(0.02, 0.42, here)
      .mul(smoothstep(0.015, 0.1, height))
      .mul(0.94)
    const lit = here.sub(ahead).mul(1.7).add(0.52).clamp(0, 1)
    const shade = mix(vec3(0.2, 0.17, 0.3), vec3(0.5, 0.26, 0.3), warm)
    const bright = mix(vec3(0.86, 0.46, 0.5), vec3(2.3, 1.05, 0.5), warm)
    const cloud = mix(shade, bright, lit).add(vec3(1.6, 0.8, 0.36).mul(toward.pow(10)).mul(cover.oneMinus()))
    const clear = open.add(disc.mul(cover.oneMinus()))
    return {
      position: vec4(place.xy, place.w.mul(0.999999), place.w),
      colour: vec4(finish(mix(clear, cloud, cover) as unknown as Node<'vec3'>), 1),
      outputs: { velocity: vec4(2, 2, 0, 1), normal: vec4(float(0)) },
    }
  },
}

export function drawSky(renderer: Renderer, eye: Vector3D, seconds: number) {
  setGlobalUniform(renderer, 'skyTime', seconds)
  drawBox(renderer, { position3D: eye, scale3D: { x: 400, y: 400, z: 400 }, material: 'sky-dome' })
}
