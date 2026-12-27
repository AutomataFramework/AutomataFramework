import { resolve } from '../objects/resolve.ts'
import type { Scene2D } from '../objects/types.ts'
import type { Tilemap2D } from '../scene/tilemap.ts'
import type { Light2D, TilemapOccluder2D } from './types.ts'
import { solidCell } from './geometry/tiles.ts'

/** Find radial lights that leave a solid cell through its open sides.
 * @param scene - Scene with lamps and tilemap occluders.
 * @param maps - Tilemaps available to the scene.
 */
export function tilemapNotes2D(scene: Scene2D, maps: readonly Tilemap2D[]): string[] {
  const objects = resolve(scene).filter((item) => item.visible)
  const notes: string[] = []
  const player = scene.planes?.find((plane) => plane.parallax === 1)?.id
  for (const object of objects) {
    const walls = object.components?.tilemapOccluder2D as TilemapOccluder2D | undefined
    if (!walls) continue
    const map = maps.find((value) => value.id === walls.tilemap)
    if (!map) continue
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
  return notes
}
