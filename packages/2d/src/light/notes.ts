import { resolve } from '../objects/resolve.ts'
import type { Scene2D } from '../objects/types.ts'
import type { Tilemap2D } from '../scene/tilemap.ts'
import type { Light2D, TilemapOccluder2D } from './types.ts'
import { lightQualityPresets2D } from './quality.ts'
import { contours } from './geometry/contours.ts'
import type { Occluder2D } from '../composition/types.ts'
import { solidCell } from './geometry/tiles.ts'

/** Report low limits exceeded by a scene before view culling and lamps inside solid cells.
 * @param scene - Scene with lamps and tilemap occluders.
 * @param maps - Tilemaps available to the scene.
 * @param look - Report fields that the mounted look ignores.
 */
export function tilemapNotes2D(scene: Scene2D, maps: readonly Tilemap2D[], look = false): string[] {
  const objects = resolve(scene).filter((item) => item.visible)
  const notes: string[] = []
  const read = contours()
  const counts = { maximumLights: 0, maximumShadowLights: 0, maximumSegments: 0, maximumGroundShadows: 0 }
  const player = scene.planes?.find((plane) => plane.parallax === 1)?.id
  for (const object of objects) {
    const fields = object.components
    const lamp = fields?.light2D as Light2D | undefined
    if (look && lamp?.type === 'ambient')
      notes.push(lamp.id + ': the look ignores ambient light2D. Set ambientStrength in atmosphere3D instead.')
    if (lamp && 'radius' in lamp) {
      if (look && lamp.bands !== undefined)
        notes.push(lamp.id + ': the look ignores bands. Use the palette snap filter for steps.')
      if (look && (lamp.falloff === 'linear' || lamp.falloff === 'none'))
        notes.push(lamp.id + ': the look ignores falloff ' + lamp.falloff + '. Remove falloff to use the look’s curve.')
      counts.maximumLights++
      if (lamp.castsShadow !== false) counts.maximumShadowLights++
    }
    if (fields?.groundShadow2D) counts.maximumGroundShadows++
    if (fields?.occluder2D) counts.maximumSegments += (fields.occluder2D as Occluder2D).polygon.length
    const walls = fields?.tilemapOccluder2D as TilemapOccluder2D | undefined
    if (!walls) continue
    const map = maps.find((value) => value.id === walls.tilemap)
    if (!map) continue
    for (const layer of map.layers)
      if (!walls.layers || walls.layers.includes(layer.id))
        for (const block of read(map, layer)) counts.maximumSegments += block.edges.length
    for (const item of objects) {
      const light = item.components?.light2D as Light2D | undefined
      if (!light || !('radius' in light) || light.castsShadow === false) continue
      const x = Math.floor(item.position2D.x / map.tileSize)
      const y = Math.floor(item.position2D.y / map.tileSize)
      const inside = map.layers.some(
        (layer) =>
          (layer.plane ?? player) === (item.plane ?? player) &&
          (!walls.layers || walls.layers.includes(layer.id)) &&
          solidCell(map, layer, x, y),
      )
      if (inside)
        notes.push(
          light.id +
            ' is inside a solid tile of ' +
            map.id +
            '. That tile does not block this light. Move the light out of the tile if it should.',
        )
    }
  }
  for (const name of Object.keys(counts) as (keyof typeof counts)[]) {
    const limit = lightQualityPresets2D.low[name]
    const excess = counts[name] - limit
    if (excess > 0) notes.push('Before culling, this scene exceeds low ' + name + ' (' + limit + ') by ' + excess + '.')
  }
  return notes
}
