import {
  fieldActionSchema,
  inspectorFields,
  type Problem,
  type ProjectKinds,
  type FieldAction,
} from '@automataframework/core'
import type { Io } from '../lib/command-types.ts'
import type { Enabled } from '../extensions/index-source.ts'

export function inspectorProblems(io: Io, on: Enabled, kinds: ProjectKinds) {
  const problems: Problem[] = []
  const targets = new Set(kinds.keys())
  const buttons: { file: string; button: FieldAction }[] = []
  for (const [name, kind] of kinds) {
    const { actions, components } = inspectorFields(kind.schema)
    for (const component of components) targets.add(component)
    for (const button of actions) {
      if (fieldActionSchema.safeParse(button).success) buttons.push({ file: kind.path || name, button })
      else
        problems.push({
          file: kind.path || name,
          line: 1,
          message: 'Invalid field button on ' + name + '.',
          fix: 'Give an id, label and exactly one of "tool" or "set".',
        })
    }
  }
  for (const entry of on.values()) for (const name of entry.offers.components ?? []) targets.add(name)
  for (const [key, entry] of on) {
    const file = (key.startsWith('./') ? 'extensions/' + key.slice(2) : key) + '/extension.json'
    for (const button of entry.inspectorActions ?? []) {
      if (!targets.has(button.on))
        problems.push({
          file,
          line: 1,
          message: 'Button "' + button.id + '" names unknown target "' + button.on + '".',
          fix: 'Set "on" to a registered kind or component.',
        })
      buttons.push({ file, button })
    }
  }
  for (const { file, button } of buttons)
    if (button.tool && !io.command?.(button.tool))
      problems.push({
        file,
        line: 1,
        message: 'Button "' + button.id + '" names unknown or recursive command "' + button.tool + '".',
        fix: 'Set "tool" to another command from automata --help.',
      })
  return problems
}
