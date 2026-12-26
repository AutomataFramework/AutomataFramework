import { vintagePointLimit, pointStride, coneRow } from '../../shaders/vintage/light/layout.ts'
import { floatsPerRow } from '../../shaders/shared/layout.ts'
import { dot3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { PointLight3D } from '../settings/settings.ts'

export function packLights3D(lights: readonly PointLight3D[], focus: Vector3D, time: number, lessMotion = false) {
  const active = lights.filter((light) => light.strength > 0 && light.radius > 0)
  const ranked = active.map((light, index) => {
    const delta = subtract3D(light.position3D, focus)
    return { light, index, id: light.id ?? '', distance: dot3D(delta, delta) }
  })
  ranked.sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.index - b.index))
  const data = new Float32Array(vintagePointLimit * pointStride)
  for (const [index, { light }] of ranked.slice(0, vintagePointLimit).entries()) {
    const { position3D, radius, colour, cone, flicker } = light
    const start = index * pointStride
    let strength = light.strength
    if (flicker && !lessMotion) {
      const phase = time * flicker.rate * 2 * Math.PI + flicker.seed
      strength *= Math.max(0, 1 + flicker.amplitude * Math.sin(phase))
    }
    data.set([position3D.x, position3D.y, position3D.z, radius, ...colour, strength], start)
    if (cone) {
      // Store the inner cosine in the axis length. A zero axis denotes a sphere.
      const { x, y, z } = normalize3D(cone.direction3D)
      const scale = 2 + cone.innerCos
      data.set([x * scale, y * scale, z * scale, cone.outerCos], start + coneRow * floatsPerRow)
    }
  }
  return data
}

// Scale RGB together. The peak stays linear up to the knee and approaches
// twice the knee smoothly, reserving headroom for sky and sun.
