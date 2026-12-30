import type { BuiltScene, Scene3D } from '@automataframework/3d/scene'
import { clamp } from '@automataframework/core'
import { vertex3D } from '../occlusion.ts'

type Strokes = NonNullable<Scene3D['paintedLight']>
type Owners = {
  sectors: readonly { id: string; floorOwner: number; ceilingOwner: number | undefined }[]
  walls: readonly { sector: string; owner: number }[]
}

function paint(strokes: Strokes, positions: Float32Array, offset: number, bytes: Uint8Array, start: number) {
  const { x, y, z } = vertex3D(positions, offset)
  const light = [0.25, 0.25, 0.25]
  for (const {
    position3D: [a, b, c],
    radius,
    colour,
    strength,
    mode,
  } of strokes) {
    const distance = Math.sqrt((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2)
    const weight = strength * Math.max(0, 1 - distance / radius)
    if (!weight) continue
    for (const [channel, value] of colour.entries()) {
      const before = light[channel]!
      if (mode === 'add') light[channel] = before + value * weight
      else {
        const target = mode === 'multiply' ? before * value : value
        light[channel] = before + (target - before) * weight
      }
    }
  }
  for (const [channel, value] of light.entries()) bytes[start + channel] = Math.round(clamp(value * 128, 0, 255))
}

export function paintStream(scene: BuiltScene, world: Owners, strokes: Strokes | undefined, count: number) {
  if (!strokes?.length) return
  const sectors = new Map<number, string>()
  for (const { id, floorOwner, ceilingOwner } of world.sectors) {
    sectors.set(floorOwner, id)
    if (ceilingOwner !== undefined) sectors.set(ceilingOwner, id)
  }
  for (const wall of world.walls) sectors.set(wall.owner, wall.sector)
  const bytes = new Uint8Array(count * 3)
  let start = 0
  for (const { positions, owner } of scene.meshes) {
    const here = strokes.filter(({ sector }) => !sector || sector === sectors.get(owner))
    for (let offset = 0; offset < positions.length; offset += 3) {
      paint(here, positions, offset, bytes, start)
      start += 3
    }
  }
  return bytes
}
