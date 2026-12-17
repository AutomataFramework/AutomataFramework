import { type Problem, type RulesFile, parseJson } from '@automataframework/core'
import type { Loaded } from './words.ts'

/** The loader has checked each file. Rule ids also share one saved history across files. */
export function ruleProblems(files: Loaded[]): Problem[] {
  const first = new Map<string, string>()
  const problems: Problem[] = []
  for (const file of files) {
    if (file.kind !== 'rules') continue
    const parsed = parseJson(file.text)
    if (!parsed.ok) continue
    for (const [index, rule] of (file.value as RulesFile).rules.entries()) {
      const previous = first.get(rule.id)
      if (previous)
        problems.push({
          file: file.path,
          line: parsed.lineOf(['rules', index, 'id']),
          message: `The rule id "${rule.id}" is already used in ${previous}.`,
          fix: 'Give each rule its own id.',
        })
      else first.set(rule.id, file.path)
    }
  }
  return problems
}
