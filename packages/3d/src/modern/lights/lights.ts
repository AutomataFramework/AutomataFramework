import { lightLength, pointLimit, lightOffset, pointOffset, cascadeOffset } from '../../shaders/modern/frame/layout.ts'
import { floatsPerRow } from '../../shaders/shared/layout.ts'
import { packContacts } from '../occlusion/contact.ts'
import type { Vector3D } from '@automataframework/core'
import type { ModernSettings3D } from '../materials/settings.ts'
import { sunlight3D } from '../sky/sky.ts'
import { cascade3D } from './matrices.ts'
import type { PassSettings3D } from '../../appearance/types.ts'
export function lights3D(passes: PassSettings3D, settings: Partial<ModernSettings3D>) {
  const caps = {
    ...passes,
    contactShadows: true,
    atlases: Math.ceil(passes.localShadows / 4),
    cascades: Math.min(
      passes.shadowCascades,
      typeof settings.shadowCascades === 'number' ? settings.shadowCascades : 4,
    ),
    cubeSize: passes.skyCubeSize,
    pcf: passes.shadowTaps,
  }
  const snapshot = () => settings.sun && { ...settings.sun, direction: { ...settings.sun.direction } }
  let previous = snapshot()
  const sun = sunlight3D(previous)
  const slots: NonNullable<ModernSettings3D['points']> = []
  const splits = Array.from({ length: caps.cascades }, (_, i) => passes.shadowReach * 2 ** i)
  // TSL declares a fixed uniform array. Only the active prefix goes into cluster storage.
  const uniform = new Float32Array(lightLength(pointLimit) * floatsPerRow)
  const data = uniform.subarray(0, lightLength(passes.lights) * floatsPerRow)
  function writeSun() {
    data.set([sun.x, sun.y, sun.z, 0, ...sun.colour.map((c) => c * sun.power)])
    data[lightOffset.ambientStrength] = sun.ambient
  }
  writeSun()
  data.set([Math.log2(caps.cubeSize), ...splits], lightOffset.skyMaxLevel)
  data.set([caps.cascades, caps.shadowSize, Math.sqrt(caps.pcf), slots.length], lightOffset.cascadeCount)
  function bindPoints() {
    const points = settings.points ?? []
    slots.length = 0
    const count = Math.min(caps.lights, points.length)
    for (let i = 0; i < count && slots.length < caps.localShadows; i++) if (points[i]!.shadow) slots.push(points[i]!)
    data[lightOffset.pointCount] = count
    data[lightOffset.shadowCount] = slots.length
    return points
  }
  bindPoints()
  function update(eye: Vector3D, uploadSky?: (sun: ReturnType<typeof sunlight3D>) => void) {
    const source = settings.sun
    if (
      source?.lux !== previous?.lux ||
      source?.ambient !== previous?.ambient ||
      source?.kelvin !== previous?.kelvin ||
      source?.direction.x !== previous?.direction.x ||
      source?.direction.y !== previous?.direction.y ||
      source?.direction.z !== previous?.direction.z
    ) {
      previous = snapshot()
      Object.assign(sun, sunlight3D(previous))
      writeSun()
      uploadSky?.(sun)
    }
    const points = bindPoints()
    packContacts(data, settings.contactPools)
    data.set([eye.x, eye.y, eye.z], lightOffset.eye)
    for (let i = 0; i < data[lightOffset.pointCount]!; i++) {
      const point = points[i]!
      const { x, y, z } = point.position3D
      const gain = point.lamp ? (settings.film?.lighting?.[point.lamp] ?? 1) : 1
      const power = (point.lumens * gain) / (400 * Math.PI)
      const colour = point.colour.map((channel) => channel * power)
      data.set([x, y, z, point.range, ...colour, slots.indexOf(point)], pointOffset(i))
    }
    return splits.map((radius, i) => {
      const matrix = cascade3D(eye, sun, radius, caps.shadowSize)
      data.set(matrix, cascadeOffset(i))
      return matrix
    })
  }
  return { sun, uniform, data, slots, caps, update, splits }
}
