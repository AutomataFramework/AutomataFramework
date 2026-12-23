import { distance as editDistance } from './packages/extensions.ts'
import { parseJson, type Extension, type Problem } from '@automataframework/core'
import type { Loaded } from '../check-words/words.ts'

type Item = { type: string; of?: unknown; show?: { when?: string[]; on?: string[] } }

export function hudProblems(files: Loaded[], extensions: readonly Extension[] = []): Problem[] {
  const problems: Problem[] = []
  const names = {
    when: ['always', 'low', 'reach', 'combat'],
    on: ['change', 'move', 'resume', 'wheel', 'hud.peek'],
  }
  for (const kind of ['when', 'on'] as const) {
    for (const extension of extensions) names[kind].push(...(extension.shows?.[kind] ?? []))
    for (const file of files)
      if (file.kind === 'page') names[kind].push(...((file.value as { hudNames?: string[] }).hudNames ?? []))
  }
  for (const file of files) {
    if (file.kind !== 'hud') continue
    const source = parseJson(file.text)
    if (!source.ok) continue
    for (const [index, item] of (file.value as { items: Item[] }).items.entries()) {
      for (const kind of ['when', 'on'] as const) {
        for (const [at, name] of (item.show?.[kind] ?? []).entries()) {
          const line = source.lineOf(['items', index, 'show', kind, at])
          if (
            kind === 'when' &&
            name === 'low' &&
            item.type !== 'bar' &&
            (item.type !== 'count' || item.of === undefined)
          )
            problems.push({
              file: file.path,
              line,
              message: '"low" needs a total.',
              fix: 'Use a bar or a count with "of".',
            })
          else if (!names[kind].includes(name)) {
            const closest = names[kind].toSorted(
              (one, two) =>
                editDistance(name, one) - editDistance(name, two) ||
                Math.abs(name.length - one.length) - Math.abs(name.length - two.length),
            )[0]
            problems.push({
              file: file.path,
              line,
              message: `"show" has no ${kind === 'on' ? 'event' : 'condition'} named "${name}".`,
              fix: `Did you mean "${closest}"? List your own names in "hudNames" on the page.`,
            })
          }
        }
      }
    }
  }
  return problems
}
