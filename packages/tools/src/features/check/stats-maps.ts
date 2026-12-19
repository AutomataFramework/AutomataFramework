import {
  type ItemsFile,
  type StatsFile,
  type MapFile,
  type PathsFile,
  type PlacesFile,
  type Problem,
  parseJson,
  statsProblems,
  mapsProblems,
} from '@automataframework/core'
import type { Loaded } from './words.ts'

export function statsAndMapProblems(files: Loaded[]): Problem[] {
  const items = new Set<string>()
  const paths: PathsFile[] = []
  const places: PlacesFile[] = []
  for (const file of files) {
    if (file.kind === 'items') for (const item of (file.value as ItemsFile).items) items.add(item.id)
    if (file.kind === 'paths') paths.push(file.value as PathsFile)
    if (file.kind === 'places') places.push(file.value as PlacesFile)
  }
  const problems: Problem[] = []
  for (const file of files) {
    if (file.kind !== 'map' && file.kind !== 'stats') continue
    const parsed = parseJson(file.text)
    if (!parsed.ok) continue
    const issues =
      file.kind === 'map'
        ? mapsProblems(file.value as MapFile, { paths, places })
        : statsProblems(file.value as StatsFile, items)
    for (const { path, message, fix } of issues)
      problems.push({ file: file.path, line: parsed.lineOf(path), message: `"${path.join('.')}" ${message}.`, fix })
  }
  return problems
}
