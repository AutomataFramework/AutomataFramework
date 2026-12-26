import { type Extension, type ListedFile, type PlacedProblem } from '@automataframework/core'
import { parameter, hasId } from '../lib/check.ts'
import type { ScheduleFile } from './schedule.ts'
import type { BrainFile, BrainNode } from './schema.ts'
import type { PathsFile } from '../paths/schema.ts'
function walkProblems(files: readonly ListedFile[]): PlacedProblem[] {
  const places = new Set<string>()
  for (const file of files) {
    if (file.kind !== 'paths') continue
    const map = file.value as PathsFile
    for (const place of map.graph?.places ?? map.places ?? []) places.add(place.id)
  }
  const problems: PlacedProblem[] = []
  for (const file of files) {
    if (file.kind !== 'brain') continue
    const { schedule, wants } = file.value as BrainFile
    if (typeof schedule === 'string') {
      const found = files.find((one) => one.kind === 'schedule' && (one.value as ScheduleFile).id === schedule)
      if (!found)
        problems.push({
          file: file.path,
          path: ['schedule'],
          message: 'Unknown schedule "' + schedule + '".',
          fix: 'Choose a listed schedule.',
        })
      else
        for (const [index, row] of (found.value as ScheduleFile).rows.entries()) {
          if (!wants.some((want) => want.id === row.want))
            problems.push({
              file: found.path,
              path: ['rows', index, 'want'],
              message: 'Unknown want "' + row.want + '" in ' + file.path + '.',
              fix: 'Choose a want in every brain using this schedule.',
            })
        }
    }
    const visit = (node: BrainNode, path: (string | number)[]): void => {
      if ('children' in node) node.children.forEach((child, index) => visit(child, [...path, 'children', index]))
      if (node.type !== 'action' || node.name !== 'walk-to') return
      const place = node.params?.['place']
      if (typeof place !== 'string' || !places.has(place))
        problems.push({
          file: file.path,
          path: [...path, 'params', 'place'],
          message: typeof place === 'string' ? `No place named "${place}" is listed.` : '"walk-to" needs a place.',
          fix: 'Set "place" to a place id in a listed paths file.',
        })
      for (const key of Object.keys(node.params ?? {}))
        if (key !== 'place')
          problems.push({
            file: file.path,
            path: [...path, 'params', key],
            message: `"walk-to" has no parameter "${key}".`,
            fix: `Remove "${key}".`,
          })
    }
    for (const [index, want] of (file.value as BrainFile).wants.entries()) visit(want.tree, ['wants', index, 'tree'])
  }
  return problems
}
export const check: NonNullable<Extension['check']> = {
  files: walkProblems,
  action(name, params, files) {
    if (name === 'paths.block' && 'id' in params) {
      const { id } = params
      if (!files.some((one) => one.kind === 'paths' && hasId(one, 'blockers', id)))
        return parameter('id', `No blocker named "${id}" is listed.`, 'Set "id" to a blocker in a listed paths file.')
    }

    return []
  },
}
