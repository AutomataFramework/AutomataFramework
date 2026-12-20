import type { Extension } from '@automataframework/core'
import { placed, parameter, hasId } from '../../lib/check.ts'
import { type StatsFile, statsProblems } from './stats.ts'
import { itemIds } from '../items/check.ts'
export const check: NonNullable<Extension['check']> = {
  files(files) {
    const ids = itemIds(files)
    return files.flatMap((file) => {
      if (file.kind !== 'stats') return []
      const data = file.value as StatsFile
      return placed(file, statsProblems(data, ids))
    })
  },
  *words(file) {
    if (file.kind !== 'stats') return
    const data = file.value as StatsFile
    for (const row of data.counts) yield row.label
    for (const row of data.achievements) {
      yield row.name
      if (row.says) yield row.says
    }
  },
  action(name, params, files) {
    if (name === 'stats.earn' && 'id' in params) {
      const { id } = params
      if (!files.some((one) => one.kind === 'stats' && hasId(one, 'achievements', id)))
        return parameter(
          'id',
          `No achievement named "${id}" is listed.`,
          'Use an achievement id from a listed stats file.',
        )
    }

    return []
  },
}
