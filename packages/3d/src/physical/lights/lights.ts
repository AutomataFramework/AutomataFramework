import { packLamps } from '../../light/lamps.ts'
import { cameraAxes, type CameraView } from '../../render-graph/geometry/camera.ts'
import { add3D, length3D, scale3D } from '@automataframework/core'
import {
  lightRows,
  lightLength,
  pointLimit,
  lightOffset,
  pointOffset,
  cascadeOffset,
} from '../../shaders/physical/frame/layout.ts'
import { floatsPerRow } from '../../shaders/shared/layout.ts'
import { packContacts } from '../occlusion/contact.ts'
import type { Vector3D } from '@automataframework/core'
import type { PhysicalSettings } from '../../look-engine/surface/settings.ts'
import { sunlight3D } from '../../sky/gradient/sky.ts'
import { cascade3D } from './matrices.ts'
import type { PassSettings } from '../../appearance/types.ts'
export function lights3D(passes: PassSettings, settings: Partial<PhysicalSettings>) {
  const caps = {
    ...passes,
    atlases: Math.ceil(passes.localShadows / 4),
    cascades: Math.min(
      passes.sunShadow === 'cascades' ? passes.shadowCascades : 0,
      typeof settings.shadowCascades === 'number' ? settings.shadowCascades : 4,
    ),
    cubeSize: passes.skyCubeSize,
    pcf: passes.shadowTaps,
  }
  const snapshot = () => settings.sun && { ...settings.sun, direction: { ...settings.sun.direction } }
  let previous = snapshot()
  const sun = sunlight3D(previous)
  const slots: NonNullable<PhysicalSettings['points']>[number][] = []
  const splits = Array.from({ length: caps.cascades }, (_, i) => passes.shadowReach * 2 ** i)
  const data = new Float32Array(lightLength(passes.lights) * floatsPerRow)
  function writeSun() {
    data.set([sun.x, sun.y, sun.z, 0, ...sun.colour.map((c) => c * sun.power)])
    data[lightOffset.ambientStrength] = sun.ambient
  }
  writeSun()
  data.set([Math.log2(caps.cubeSize), ...splits], lightOffset.skyMaxLevel)
  const sunLayers = passes.sunShadow === 'map' ? passes.shadowCascades : caps.cascades
  data.set([sunLayers, caps.shadowSize, Math.sqrt(caps.pcf), slots.length], lightOffset.cascadeCount)
  function bindPoints() {
    const points = settings.points ?? []
    slots.length = 0
    const count = Math.min(caps.lights, pointLimit, points.length)
    for (let i = 0; i < count && slots.length < caps.localShadows; i++) if (points[i]!.shadow) slots.push(points[i]!)
    data[lightOffset.pointCount] = count
    data[lightOffset.shadowCount] = slots.length
    return points
  }
  bindPoints()
  function update(
    eye: Vector3D,
    uploadSky?: (sun: ReturnType<typeof sunlight3D>) => void,
    camera?: CameraView,
    aspect = 1,
  ) {
    const source = settings.sun
    if (
      source?.lux !== previous?.lux ||
      source?.colour !== previous?.colour ||
      source?.linearColour !== previous?.linearColour ||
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
    packLamps(
      points.slice(0, data[lightOffset.pointCount]),
      data.subarray(pointOffset(0)),
      (point) => {
        const gain = point.lamp === 'none' ? 1 : (settings.film?.lighting?.[point.lamp] ?? 1)
        return (point.power.physical * gain) / (400 * Math.PI)
      },
      slots,
    )
    if (camera?.projection.type === 'orthographic' && caps.cascades <= 1) {
      const { right, up, back } = cameraAxes(camera)
      const { height } = camera.projection
      const depth = camera.far - camera.near
      const width = aspect * height
      const centre = add3D(eye, scale3D(back, -(camera.near + camera.far) / 2))
      data.set([right.x, right.y, right.z, width / 16], lightRows.across.x)
      data.set([up.x, up.y, up.z, height / 16], lightRows.up.x)
      data.set([back.x, back.y, back.z, depth / 16], lightRows.back.x)
      data.set([centre.x, centre.y, centre.z], lightRows.centre.x)
      if (!caps.cascades) return []
      // Keep the cluster grid at full depth, but spend shadow texels near the subject.
      const extent = { x: width / 2, y: height / 2, z: passes.shadowReach }
      const radius = length3D(extent) * (1 + 2 / caps.shadowSize)
      data[lightOffset.cascadeRadius] = radius
      const matrix = cascade3D(camera.target3D, sun, radius, caps.shadowSize)
      data.set(matrix, cascadeOffset(0))
      return [matrix]
    }
    return splits.map((radius, i) => {
      const matrix = cascade3D(eye, sun, radius, caps.shadowSize)
      data.set(matrix, cascadeOffset(i))
      return matrix
    })
  }
  return { sun, data, slots, caps, update, splits }
}
