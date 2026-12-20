import { drawMode3D } from '../../src/features/backend/backend.ts'
import { dot3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { transform3D } from '../../src/scene.ts'

export function retroLit(level: number, sun: number, cosine: number, glow = 0) {
  return Math.max(glow, level + (1 - level) * sun * Math.max(0, cosine))
}

export function shade(uniforms: Float32Array<ArrayBuffer>, normal: Vector3D, local: Vector3D) {
  const vector = (offset: number) => ({ x: uniforms[offset]!, y: uniforms[offset + 1]!, z: uniforms[offset + 2]! })
  const cosine = dot3D(normal, vector(36))
  const glow = uniforms[29]!
  if (uniforms.length < 60 || drawMode3D(uniforms)[0] !== 1)
    return { lit: retroLit(uniforms[39]!, uniforms[28]!, cosine, glow), color: [1, 1, 1] }
  const point = transform3D(uniforms.subarray(40), local)
  const view = normalize3D(subtract3D(vector(60), point))
  const light = [0, 1, 2].map(
    (channel) => uniforms[39]! + uniforms[56 + channel]! * uniforms[28]! * Math.max(0, cosine),
  )
  for (let offset = 64; offset < 112; offset += 12) {
    const strength = uniforms[offset + 7]!
    if (!strength) continue
    const delta = subtract3D(vector(offset), point)
    const direction = normalize3D(delta)
    const reach = Math.max(1 - dot3D(delta, delta) / uniforms[offset + 3]! ** 2, 0) ** 2
    const cone = Math.min(1, Math.max(0, (-dot3D(direction, vector(offset + 8)) - uniforms[offset + 11]!) / 0.1))
    const halfway = normalize3D({ x: view.x + direction.x, y: view.y + direction.y, z: view.z + direction.z })
    const highlight = Math.max(dot3D(normal, halfway), 0) ** 8
    const amount = strength * reach * cone * (Math.max(dot3D(normal, direction), 0) + uniforms[63]! * highlight)
    for (const [channel, value] of light.entries()) light[channel] = value + amount * uniforms[offset + 4 + channel]!
  }
  const most = Math.max(...light)
  if (!Number.isFinite(most)) throw new Error('Non-finite light')
  return {
    lit: Math.max(glow, Math.min(1, Math.sqrt(most))),
    color: most > 0 ? light.map((value) => Math.sqrt(value / most)) : [1, 1, 1],
  }
}
