import { vintageSceneOffset } from '../../shaders/vintage/scene/layout.ts'
import { vintageRain as shader } from '../../shaders/vintage/scene/rain.ts'
import type { Vector3D } from '@automataframework/core'
import { uniforms3D, type Command3D } from './scene.ts'

function seeds() {
  let state = 12851
  return Float32Array.from({ length: 3100 * 4 }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  })
}
const particles = seeds()
export function rain3D(projection: Float32Array, eye: Vector3D, time: number): Command3D {
  const data = uniforms3D()
  data.set(projection)
  data.set([eye.x, eye.y, eye.z, time], vintageSceneOffset.rainEyeTime)
  return { shader, vertices: particles, data, blend: true, unlit: true }
}
