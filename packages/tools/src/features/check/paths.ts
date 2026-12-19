import { type BrainFile, type BrainNode, type PathsFile, type Problem, parseJson } from '@automataframework/core'
import type { Loaded } from './words.ts'

export function walkProblems(files: Loaded[]): Problem[] {
  const places = new Set<string>()
  for (const file of files) {
    if (file.kind !== 'paths') continue
    const map = file.value as PathsFile
    for (const place of map.graph?.places ?? map.places ?? []) places.add(place.id)
  }
  const problems: Problem[] = []
  for (const file of files) {
    if (file.kind !== 'brain') continue
    const parsed = parseJson(file.text)
    if (!parsed.ok) continue
    const visit = (node: BrainNode, path: (string | number)[]): void => {
      if ('children' in node) node.children.forEach((child, index) => visit(child, [...path, 'children', index]))
      if (node.type !== 'action' || node.name !== 'walk-to') return
      const place = node.params?.['place']
      if (typeof place !== 'string' || !places.has(place))
        problems.push({
          file: file.path,
          line: parsed.lineOf([...path, 'params', 'place']),
          message: typeof place === 'string' ? `No place named "${place}" is listed.` : '"walk-to" needs a place.',
          fix: 'Set "place" to a place id in a listed paths file.',
        })
      for (const key of Object.keys(node.params ?? {}))
        if (key !== 'place')
          problems.push({
            file: file.path,
            line: parsed.lineOf([...path, 'params', key]),
            message: `"walk-to" has no parameter "${key}".`,
            fix: `Remove "${key}".`,
          })
    }
    for (const [index, want] of (file.value as BrainFile).wants.entries()) visit(want.tree, ['wants', index, 'tree'])
  }
  return problems
}
