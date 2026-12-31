import { type Extension, field } from '@automataframework/core'
import { mapKind, mapGeometryKind } from '../maps/schema.ts'
import { actions } from '../maps/actions.ts'
import { z } from 'zod'
import { tab, id } from '../lib/tab.ts'
import { check } from '../maps/check.ts'
export {
  mapKind,
  mapGeometryKind,
  mapSchema,
  mapGeometrySchema,
  mapsProblems,
  type MapFile,
  type MapGeometryFile,
  type MapReferences,
} from '../maps/schema.ts'
export * from '../maps/glyphs.ts'
export { resolveMap } from '../map-geometry/resolve.ts'
export { fogGrid, revealedRows, type FogGrid } from '../map-fog/grid.ts'
export { revealFog, revealedRooms, type FogMap } from '../map-fog/fog.ts'
export * from '../maps/maps.ts'
export { mapWaypoint, setWaypoint, clearWaypoint } from '../maps/waypoint.ts'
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
  kinds: { map: mapKind, mapGeometry: mapGeometryKind },
  actions,
  tabs: { map: tab('map') },
  hudItems: {
    minimap: z.looseObject({
      type: field(z.literal('minimap'), { label: 'Type' }),
      map: field(id.optional(), { label: 'Map', reference: 'map' }),
      level: field(z.string().min(1).optional(), { label: 'Level path in the save' }),
      heading: field(z.enum(['north', 'player']).optional(), { label: 'Heading' }),
      range: field(z.number().positive().optional(), { label: 'Range', unitless: 'In the map’s world units' }),
    }),
  },
}
