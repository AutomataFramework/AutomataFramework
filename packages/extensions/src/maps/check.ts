import type { Extension } from '@automataframework/core'
import { resolveMap } from '../map-geometry/resolve.ts'
import { fileIssues } from '../lib/file-issues.ts'
import { values, placed, parameter, hasId } from '../lib/check.ts'
import { type MapFile, type MapReferences, mapKind, upgradeInput, mapsProblems } from './schema.ts'
function current(file: MapFile) {
  if (file.format === 3) return file
  return mapKind.schema.safeParse(upgradeInput(file)).data
}
export const check: NonNullable<Extension['check']> = {
  warnings(files, warn) {
    const content = { files: Object.fromEntries(files.map(({ value }) => [(value as { id: string }).id, value])) }
    const maps = values<MapFile>(files, 'map').flatMap((file) => current(file) ?? [])
    for (const map of maps) content.files[map.id] = map
    const requests = maps.map(({ id, level }) => ({ item: { map: id }, level }))
    const automatic = values<{ items: { type: string; map?: string }[] }>(files, 'hud').some((hud) =>
      hud.items.some((item) => item.type === 'minimap' && !item.map),
    )
    const levels = values<{ id: string }>(files, 'places').map((file) => file.id)
    const defaults = automatic ? (levels.length ? levels : [undefined]).map((level) => ({ item: {}, level })) : []
    const reported = new Set<string>()
    for (const { item, level } of [...requests, ...defaults]) {
      const { geometry, diagnostic, source, map } = resolveMap(content, item, level)
      const key = diagnostic ?? source?.id ?? map.id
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
    const references: MapReferences = {
      paths: values(files, 'paths'),
      places: values(files, 'places'),
      mapGeometry: values(files, 'mapGeometry'),
      sectors3D: values(files, 'sectors3D'),
      scene2D: values(files, 'scene2D'),
      tilemap2D: values(files, 'tilemap2D'),
    }
    return files.flatMap((file) => {
      if (file.kind !== 'map') return []
      const map = current(file.value as MapFile)
      return placed(file, map ? mapsProblems(map, references) : fileIssues(mapKind, file.value))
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
