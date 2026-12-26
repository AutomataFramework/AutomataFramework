import { writtenPath } from './location.ts'
import {
  type Problem,
  type WorldStateFile,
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
  const qualities = files
    .filter((file) => file.kind === 'worldState')
    .flatMap((file) => (file.value as WorldStateFile).qualities)
  for (const file of files) {
    let source: ReturnType<typeof parseJson> | undefined
    for (const { path, name, is } of namedConditions(file.value, [])) {
      const quality = qualities.find((row) => row.id === name)
      const known = quality?.type === 'number'
      if (known && quality.names?.some((range) => range.id === is)) continue
      source ??= parseJson(file.text)
      if (!source.ok) continue
      problems.push({
        file: file.path,
        line: source.lineOf(writtenPath(source.value, [...path, known ? 'is' : 'name'])),
        message: known ? 'Unknown range "' + is + '" of "' + name + '".' : 'Unknown numeric quality "' + name + '".',
        fix: 'Choose a named range in a worldState file.',
      })
    }
    if (file.kind !== 'rules') {
      for (const extension of extensions)
        for (const { path, action } of extension.check?.customActions?.(file) ?? []) {
          source ??= parseJson(file.text)
          if (!source.ok) continue
          const { lineOf, value } = source
          checkAction(action, files, extensions, catalog, (field, message, fix) => {
            problems.push({ file: file.path, line: lineOf(writtenPath(value, [...path, ...field])), message, fix })
          })
        }
      continue
    }
    const parsed = source ?? parseJson(file.text)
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
      for (const branch of ['then', 'else'] as const)
        for (const [position, action] of (rule[branch] ?? []).entries()) {
          if (
            (action.type === 'setFlag' || action.type === 'setQuality' || action.type === 'addQuality') &&
            extensions.some((one) => one.facts?.some((prefix) => action.name.startsWith(prefix)))
          ) {
            const line = parsed.lineOf(['rules', index, branch, position, 'name'])
            warn(
              `${file.path}, line ${line}: The framework also writes "${action.name}". Use another name for an unrelated fact.`,
            )
          }
          if (action.type !== 'custom') continue
          const report = (path: Path, message: string, fix: string): void => {
            const line = parsed.lineOf(['rules', index, branch, position, ...path])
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

function* namedConditions(value: unknown, path: Path): Generator<{ path: Path; name: string; is: string }> {
  if (!value || typeof value !== 'object') return
  if (Array.isArray(value)) {
    for (const [index, row] of value.entries()) yield* namedConditions(row, [...path, index])
    return
  }
  const row = value as Record<string, unknown>
  if (row.type === 'named' && typeof row.name === 'string' && typeof row.is === 'string')
    yield { path, name: row.name, is: row.is }
  for (const [key, child] of Object.entries(row)) if (key !== 'params') yield* namedConditions(child, [...path, key])
}
