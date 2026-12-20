import type { Extension } from '@automataframework/core'
import { values, placed, parameter, hasId } from '../../lib/check.ts'
import { type MapFile, mapsProblems } from '../maps/schema.ts'
import type { PathsFile } from '../paths-schema/schema.ts'
import type { PlacesFile } from '../levels/schema.ts'
export const check: NonNullable<Extension['check']> = {
  files(files) {
    return files.flatMap((file) => {
      if (file.kind !== 'map') return []
      const data = file.value as MapFile
      return placed(
        file,
        mapsProblems(data, { paths: values<PathsFile>(files, 'paths'), places: values<PlacesFile>(files, 'places') }),
      )
    })
  },
  *words(file) {
    if (file.kind !== 'map') return
    const data = file.value as MapFile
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
