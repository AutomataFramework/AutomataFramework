import {
  type Extension,
  type Problem,
  type RulesFile,
  Events,
  closeName,
  parseJson,
  type EnginePlan,
} from '@automataframework/core'
import type { Loaded } from '../check-words/words.ts'
import { type CodeFile, placeOfName } from '../check-game-state/code.ts'

/** Rules that wait for a name that nothing fires. The code may register a trigger by hand, so its texts count too. */
export function triggerProblems(
  files: readonly Loaded[],
  extensions: readonly Extension[],
  events: EnginePlan['events'] | undefined,
  code: readonly CodeFile[],
): Problem[] {
  const rules = files.filter((file) => file.kind === 'rules')
  const fired = extensions.flatMap(({ check }) => files.flatMap((file) => [...(check?.triggers?.(file) ?? [])]))
  const known = [...new Set([...Object.keys(Events), ...(events?.keys() ?? []), ...fired])]
  return rules.flatMap((file) => {
    const parsed = parseJson(file.text)
    if (!parsed.ok) return []
    return (file.value as RulesFile).rules.flatMap(({ trigger }, index) => {
      if (known.includes(trigger) || placeOfName(code, trigger)) return []
      const near = closeName(trigger, known)
      return {
        file: file.path,
        line: parsed.lineOf(['rules', index, 'trigger']),
        message: `Nothing fires the trigger "${trigger}".`,
        fix: near ? `Did you mean "${near}"?` : `Use a built-in event, or register "${trigger}" in the game's code.`,
      }
    })
  })
}
