import { writtenPath } from './location.ts'
import {
  type Problem,
  type RulesFile,
  type Extension,
  type Path,
  actionCatalog,
  parseJson,
} from '@automataframework/core'
import type { Loaded } from '../check-words/words.ts'

/** The loader has checked each file. Rule ids also share one saved history across files. */
export function ruleProblems(
  files: Loaded[],
  extensions: readonly Extension[],
  warn: (message: string) => void,
): Problem[] {
  for (const extension of extensions) extension.check?.warnings?.(files, warn)
  const catalog = actionCatalog(extensions)
  const first = new Map<string, string>()
  const problems: Problem[] = []
  for (const file of files) {
    if (file.kind !== 'rules') {
      let parsed: ReturnType<typeof parseJson> | undefined
      for (const extension of extensions)
        for (const { path, action } of extension.check?.customActions?.(file) ?? []) {
          parsed ??= parseJson(file.text)
          if (!parsed.ok) continue
          const { lineOf, value } = parsed
          checkAction(action, files, extensions, catalog, (field, message, fix) => {
            problems.push({ file: file.path, line: lineOf(writtenPath(value, [...path, ...field])), message, fix })
          })
        }
      continue
    }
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
      for (const [position, action] of rule.then.entries()) {
        if (
          (action.type === 'setFlag' || action.type === 'setQuality' || action.type === 'addQuality') &&
          extensions.some((one) => one.facts?.some((prefix) => action.name.startsWith(prefix)))
        ) {
          const line = parsed.lineOf(['rules', index, 'then', position, 'name'])
          warn(
            `${file.path}, line ${line}: The framework also writes "${action.name}". Use another name for an unrelated fact.`,
          )
        }
        if (action.type !== 'custom') continue
        const report = (path: Path, message: string, fix: string): void => {
          const line = parsed.lineOf(['rules', index, 'then', position, ...path])
          problems.push({ file: file.path, line, message, fix })
        }
        checkAction(action, files, extensions, catalog, report)
      }
    }
  }
  return problems
}

function checkAction(
  action: { name: string; params?: unknown },
  files: Loaded[],
  extensions: readonly Extension[],
  catalog: ReturnType<typeof actionCatalog>,
  report: (path: Path, message: string, fix: string) => void,
): void {
  const { name, params = {} } = action
  const { shapes, prefixes, nearest: suggestion } = catalog
  if (!Object.hasOwn(shapes, name)) {
    if (!prefixes.some((prefix) => name.startsWith(prefix))) return
    const nearest = suggestion(name)
    report(
      ['name'],
      `Unknown framework action "${name}".`,
      nearest ? `Did you mean "${nearest}"?` : 'Use a registered action outside this reserved prefix.',
    )
    return
  }
  const schema = shapes[name]!
  const checked = schema.safeParse(params)
  const fields =
    params && typeof params === 'object' && !Array.isArray(params) ? (params as Record<string, unknown>) : {}
  if (!checked.success) {
    for (const issue of checked.error.issues) {
      if (issue.code === 'unrecognized_keys') {
        for (const key of issue.keys)
          report(['params', ...issue.path.map(String), key], `"${name}" has no parameter "${key}".`, `Remove "${key}".`)
      } else {
        const field = String(issue.path[0])
        const expected =
          ('shape' in schema
            ? (schema.shape as Record<string, { description?: string }>)[field]?.description
            : undefined) ?? 'nonempty text'
        const message =
          fields[field] === undefined ? `"${name}" needs "${field}".` : `"${name}" has an invalid "${field}".`
        report(['params', field], message, `Set "${field}" to ${expected}.`)
      }
    }
    return
  }
  for (const extension of extensions)
    for (const issue of extension.check?.action?.(name, fields, files) ?? [])
      report(issue.path, issue.message, issue.fix)
}
