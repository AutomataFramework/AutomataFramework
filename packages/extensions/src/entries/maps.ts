import { type Extension, field } from '@automataframework/core'
import { mapKind } from '../maps/schema.ts'
import { actions } from '../maps/actions.ts'
import { z } from 'zod'
import { tab, id } from '../lib/tab.ts'
import { check } from '../maps/check.ts'
export * from '../maps/schema.ts'
export * from '../maps/maps.ts'
export type { MapBounds, MapArea, MapSegment, MapDoor, MapFloor, MapGeometry } from '../map-geometry/geometry.ts'
export { simplify as simplifyMapGeometry } from '../map-geometry/geometry.ts'
export { geometryOfTilemap } from '../map-geometry/tilemap.ts'
export { geometryOfPaths } from '../map-geometry/paths.ts'
export { geometryOfScene } from '../map-geometry/scene.ts'
export { floorAt, sliceFloors, type FloorBand } from '../map-geometry/floors.ts'
export { geometryOfSectors } from '../map-geometry/sectors.ts'
export { geometryOfNavigation } from '../map-geometry/navigation.ts'
/** Adds map discovery and travel actions. */
export const maps: Extension = {
  check,
  name: 'maps',
  shows: { on: ['discover'] },
  prefixes: ['map.'],
  needs: ['levels', 'life'],
  facts: ['map.'],
  kinds: { map: mapKind },
  actions,
  tabs: { map: tab('map') },
  hudItems: {
    minimap: z.looseObject({
      type: field(z.literal('minimap'), { label: 'Type' }),
      map: field(id, { label: 'Map', reference: 'map' }),
    }),
  },
}
