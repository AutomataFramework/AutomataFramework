import type { Content } from '@automataframework/core'
import type { MapGeometry } from './geometry.ts'
import { geometryOfPaths } from './paths.ts'
import { geometryOfScene } from './scene.ts'
import { geometryOfSectors } from './sectors.ts'
import { geometryOfTilemap, type TilemapSource } from './tilemap.ts'

export const priority = ['mapGeometry', 'sectors3D', 'scene2D', 'tilemap2D', 'paths'] as const
export const sourceKey = (type: string) => type.replace(/[23]D$/, '')
type Drawing =
  | ({ kind: 'mapGeometry' } & MapGeometry)
  | ({ kind: 'sectors3D' } & Parameters<typeof geometryOfSectors>[0])
  | ({ kind: 'scene2D' } & Parameters<typeof geometryOfScene>[0])
  | ({ kind: 'tilemap2D' } & TilemapSource)
  | ({ kind: 'paths' } & Parameters<typeof geometryOfPaths>[0])

/**
 * Selects the level's map and drawing. Ambiguous automatic choices leave the drawing empty.
 * @param content - Loaded files keyed by id.
 * @param item - Minimap settings, optionally naming a map.
 * @param level - Current level id, when known.
 */
export function resolveMap(content: Pick<Content, 'files'>, item: { map?: string }, level?: string) {
  const files = Object.values(content.files) as { kind: string; id: string; level?: string }[]
  const maps = files.filter((file) => file.kind === 'map')
  const selectedMap = maps.find((file) => (item.map ? file.id === item.map : level && file.level === level))
  const map = (selectedMap ?? { legend: [], places: [] }) as { id?: string; level?: string; picture?: string } & {
    source?: Record<string, unknown> & { type: string; layers?: string[] }
    legend: unknown[]
    places: unknown[]
  }
  const { picture, source } = map
  const draw = (selected?: { kind: string; id: string }, diagnostic?: string) => {
    const file = selected as Drawing | undefined
    let geometry: MapGeometry | undefined
    if (file?.kind === 'mapGeometry') geometry = file
    if (file?.kind === 'sectors3D') geometry = geometryOfSectors(file)
    if (file?.kind === 'scene2D') geometry = geometryOfScene(file, content.files as Record<string, TilemapSource>)
    if (file?.kind === 'tilemap2D') geometry = geometryOfTilemap(file, source?.layers)
    if (file?.kind === 'paths') geometry = geometryOfPaths(file)
    return { map, picture, source: selected, geometry, diagnostic }
  }
  if (picture) return draw()
  if (source) {
    const kind = source.type === 'geometry' ? 'mapGeometry' : source.type
    return draw(files.find((file) => file.kind === kind && file.id === source[sourceKey(source.type)]))
  }
  for (const kind of priority) {
    const candidates = files.filter((file) => file.kind === kind)
    if (!candidates.length) continue
    const match = candidates.find((file) => file.id === level)
    if (match || candidates.length === 1) return draw(match ?? candidates[0])
    const diagnostic = `The minimap cannot tell which of the ${candidates.length} ${kind} files is this level. Add a map file with "level" and "source".`
    return draw(undefined, diagnostic)
  }
  return draw()
}
