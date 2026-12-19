import {
  type Problem,
  type RuleAction,
  type RulesFile,
  frameworkActionParams,
  reservedActionPrefixes,
  nearestFrameworkAction,
  parseJson,
} from '@automataframework/core'
import { checkInventoryAction } from './inventory.ts'
import type { Loaded } from './words.ts'

/** The loader has checked each file. Rule ids also share one saved history across files. */
export function ruleProblems(files: Loaded[], warn: (message: string) => void): Problem[] {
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
      for (const [position, action] of rule.then.entries()) {
        if (
          (action.type === 'setFlag' || action.type === 'setQuality' || action.type === 'addQuality') &&
          /^(equip|stat|skill|shop|achievement|map)\./.test(action.name)
        ) {
          const line = parsed.lineOf(['rules', index, 'then', position, 'name'])
          warn(
            `${file.path}, line ${line}: The framework also writes "${action.name}". Use another name for an unrelated fact.`,
          )
        }
        if (action.type !== 'custom') continue
        const report = (path: string[], message: string, fix: string): void => {
          const line = parsed.lineOf(['rules', index, 'then', position, ...path])
          problems.push({ file: file.path, line, message, fix })
        }
        checkAction(action, files, report)
      }
    }
  }
  return problems
}

function hasId(file: Loaded, field: string, id: string): boolean {
  const entries = (file.value as Record<string, unknown>)[field]
  return Array.isArray(entries) && entries.some((entry) => entry?.id === id)
}

const expectedValues: Record<string, string> = {
  closed: 'true or false',
  ticks: 'a whole number of 1 or more',
  amount: 'a whole number of 1 or more',
  count: 'a whole number of 1 or more',
  x: 'a number',
  y: 'a number',
  from2D: 'a direction with numbers for "x" and "y"',
}

function checkAction(
  action: Extract<RuleAction, { type: 'custom' }>,
  files: Loaded[],
  report: (path: string[], message: string, fix: string) => void,
): void {
  const { name, params = {} } = action
  if (!Object.hasOwn(frameworkActionParams, name)) {
    if (!reservedActionPrefixes.some((prefix) => name.startsWith(prefix))) return
    const nearest = nearestFrameworkAction(name)
    report(
      ['name'],
      `Unknown framework action "${name}".`,
      nearest ? `Did you mean "${nearest}"?` : 'Use a registered action outside this reserved prefix.',
    )
    return
  }
  const schema = frameworkActionParams[name as keyof typeof frameworkActionParams]
  const checked = schema.safeParse(params)
  if (!checked.success) {
    for (const issue of checked.error.issues) {
      if (issue.code === 'unrecognized_keys') {
        for (const key of issue.keys)
          report(['params', ...issue.path.map(String), key], `"${name}" has no parameter "${key}".`, `Remove "${key}".`)
      } else {
        const field = String(issue.path[0])
        const expected =
          name === 'map.unpin' && field === 'slot'
            ? 'a whole number from 0 to 7'
            : (expectedValues[field] ?? 'nonempty text')
        const message =
          params[field] === undefined ? `"${name}" needs "${field}".` : `"${name}" has an invalid "${field}".`
        report(['params', field], message, `Set "${field}" to ${expected}.`)
      }
    }
    return
  }
  checkInventoryAction(name, checked.data, files, report)
  if (name === 'levels.change' && 'to' in checked.data) {
    const { to, arrive } = checked.data
    const room = files.find((one) => one.kind === 'places' && (one.value as { id: string }).id === to)
    if (!room)
      report(['params', 'to'], `No places file named "${to}" is listed.`, 'Set "to" to the id of a listed places file.')
    else if (!hasId(room, 'doors', arrive))
      report(['params', 'arrive'], `"${to}" has no door "${arrive}".`, `Set "arrive" to a door id in ${room.path}.`)
  }
  if (name === 'paths.block' && 'id' in checked.data) {
    const { id } = checked.data
    if (!files.some((one) => one.kind === 'paths' && hasId(one, 'blockers', id)))
      report(['params', 'id'], `No blocker named "${id}" is listed.`, 'Set "id" to a blocker in a listed paths file.')
  }
  if (name === 'goals.complete' && 'id' in checked.data) {
    const { id } = checked.data
    if (!files.some((one) => one.kind === 'goals' && hasId(one, 'goals', id)))
      report(['params', 'id'], `No goal named "${id}" is listed.`, 'Set "id" to a goal in a listed goals file.')
  }

  if (name === 'stats.earn' && 'id' in checked.data) {
    const { id } = checked.data
    if (!files.some((one) => one.kind === 'stats' && hasId(one, 'achievements', id)))
      report(
        ['params', 'id'],
        `No achievement named "${id}" is listed.`,
        'Use an achievement id from a listed stats file.',
      )
  }
  if ('map' in checked.data) {
    const { map } = checked.data
    const target = files.find((one) => one.kind === 'map' && (one.value as { id: string }).id === map)
    if (!target) report(['params', 'map'], `No map named "${map}" is listed.`, 'Use a listed map id.')
    else if ('place' in checked.data && !hasId(target, 'places', checked.data.place))
      report(
        ['params', 'place'],
        `"${map}" has no place "${checked.data.place}".`,
        `Use a place id from ${target.path}.`,
      )
  }
}
