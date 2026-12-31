import type { Extension } from '@automataframework/core'
import { resolveMap } from '../map-geometry/resolve.ts'
import { values, placed, parameter, hasId } from '../lib/check.ts'
import { type MapFile, mapSchema, mapsProblems } from './schema.ts'
import type { PathsFile } from '../paths/schema.ts'
import type { PlacesFile } from '../levels/schema.ts'
const current = (file: MapFile) => (file.format === 3 ? file : mapSchema.parse(file))
export const check: NonNullable<Extension['check']> = {
  warnings(files, warn) {
    const content = { files: Object.fromEntries(files.map(({ value }) => [(value as { id: string }).id, value])) }
    const maps = values<MapFile>(files, 'map').map(current)
    for (const map of maps) content.files[map.id] = map
    const requests = maps.map(({ id, level }) => ({ item: { map: id }, level }))
    const automatic = values<{ items: { type: string; map?: string }[] }>(files, 'hud').some((hud) =>
      hud.items.some((item) => item.type === 'minimap' && !item.map),
    )
    const levels = values<PlacesFile>(files, 'places').map((file) => file.id)
    const defaults = automatic ? (levels.length ? levels : [undefined]).map((level) => ({ item: {}, level })) : []
    const reported = new Set<string>()
    for (const { item, level } of [...requests, ...defaults]) {
      const { geometry, diagnostic, source, map } = resolveMap(content, item, level)
      const key = diagnostic ?? map.id ?? source?.id
      if (!key || reported.has(key)) continue
      reported.add(key)
      if (diagnostic) warn(diagnostic)
      for (const floor of geometry?.floors ?? []) {
        let points = 2 * (floor.walls2D.length + floor.doors2D.length + floor.lines2D.length)
        for (const area of floor.areas) for (const loop of area.loops2D) points += loop.length
        if (points > 8192) warn(`This level's map has ${points} points. Bake it to a picture or a geometry file.`)
      }
    }
  },
  files(files) {
    const references = {
      paths: values<PathsFile>(files, 'paths'),
      places: values<PlacesFile>(files, 'places'),
      ...Object.fromEntries(
        ['mapGeometry', 'sectors3D', 'scene2D', 'tilemap2D'].map((kind) => [kind, values(files, kind)]),
      ),
    }
    return files.flatMap((file) => {
      if (file.kind !== 'map') return []
      return placed(file, mapsProblems(current(file.value as MapFile), references))
    })
  },
  *words(file) {
    if (file.kind !== 'map') return
    const data = file.value as MapFile
    for (const floor of data.floors ?? []) if (floor.label) yield floor.label
    for (const row of data.legend) yield row.label
    for (const row of data.places) yield row.name
  },
  action(name, params, files) {
    if ('map' in params) {
      const { map } = params
      const target = files.find((one) => one.kind === 'map' && (one.value as { id: string }).id === map)
      if (!target) return parameter('map', `No map named "${map}" is listed.`, 'Use a listed map id.')
      else if ('place' in params && !hasId(target, 'places', params.place))
        return parameter('place', `"${map}" has no place "${params.place}".`, `Use a place id from ${target.path}.`)
    }

    return []
  },
}
