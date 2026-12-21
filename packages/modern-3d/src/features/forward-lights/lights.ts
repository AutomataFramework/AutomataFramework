import type { Vector3D } from '@automataframework/core'
import type { ModernSettings3D } from '../material-settings/settings.ts'
import { sunlight3D } from '../sun-sky/sky.ts'
import { cascade3D } from '../shadow-filter/matrices.ts'
import { modernTiers3D } from '../tier-table/table.ts'
import type { ModernTier3D } from '../render-graph/graph.ts'
export function lights3D(tier: ModernTier3D, settings: Partial<ModernSettings3D>) {
  const caps = modernTiers3D[tier]
  const snapshot = () => settings.sun && { ...settings.sun, direction: { ...settings.sun.direction } }
  let previous = snapshot()
  const sun = sunlight3D(previous)
  const points = (settings.points ?? []).slice(0, caps.lights)
  const slots = points.filter((point) => point.shadow).slice(0, caps.localShadows)
  const splits = Array.from({ length: caps.cascades }, (_, i) => (tier === 'low' ? 16 : 8) * 2 ** i)
  const data = new Float32Array((21 + 2 * caps.lights) * 4)
  function writeSun() {
    data.set([sun.x, sun.y, sun.z, points.length, ...sun.colour.map((c) => c * sun.power)])
    // The camera vector's spare component scales baked daylight, including the probe's ambient floor.
    data[83] = sun.ambient
  }
  writeSun()
  data.set([Math.log2(caps.cubeSize), ...splits], 7)
  data.set([caps.cascades, caps.shadowSize, Math.sqrt(caps.pcf), slots.length], 12)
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
    data.set([eye.x, eye.y, eye.z], 80)
    for (const [i, point] of points.entries()) {
      const { x, y, z } = point.position3D
      data.set(
        [x, y, z, point.range, ...point.colour.map((c) => (c * point.lumens) / (400 * Math.PI)), slots.indexOf(point)],
        84 + i * 8,
      )
    }
    return splits.map((radius, i) => {
      const matrix = cascade3D(eye, sun, radius, caps.shadowSize)
      data.set(matrix, 16 + i * 16)
      return matrix
    })
  }
  return { sun, data, slots, caps, update, splits }
}
