import type { core } from 'zod'
import type { Problem } from '../lib/result.ts'
import type { Path, PlacedProblem } from './extensions.ts'
import type { Explanation } from './kind.ts'
import { atLine, problem } from './problems.ts'

/** A kind's shape as plain JSON Schema, read only for its `properties`, `items` and `examples`. */
export type Shape = {
  properties?: Record<string, Shape>
  items?: Shape
  examples?: unknown[]
}

type Issue = core.$ZodIssue

/** Where a check looked: the file, what kind of file it is, its value and shape, and the kind's own words. */
type Where = {
  file: string
  kind: string
  value: unknown
  shape?: Shape | undefined
  explain?(issue: Issue): Explanation | readonly Explanation[] | undefined
}

const quoted = (name: string | number): string => (typeof name === 'number' ? `Thing ${name + 1}` : `"${name}"`)
const show = (value: unknown): string => {
  if (Array.isArray(value)) return 'a list'
  if (value !== null && typeof value === 'object') return 'a group'
  return JSON.stringify(value) ?? 'nothing'
}
const valueAt = (value: unknown, path: Path): unknown =>
  path.reduce<unknown>((at, part) => (at !== null && typeof at === 'object' ? (at as never)[part] : undefined), value)
const shapeAt = (shape: Shape | undefined, path: Path): Shape | undefined =>
  path.reduce<Shape | undefined>((at, part) => (typeof part === 'number' ? at?.items : at?.properties?.[part]), shape)
const orList = (values: readonly unknown[]): string =>
  values.length <= 1
    ? values.map(show).join('')
    : `${values.slice(0, -1).map(show).join(', ')} or ${show(values.at(-1))}`

/** The plain name of each kind of value a check can ask for. */
const kindWords: Record<string, string> = {
  number: 'a number',
  int: 'a whole number',
  string: 'text',
  boolean: 'true or false',
  array: 'a list',
  tuple: 'a list',
  object: 'a group',
  null: 'empty (null)',
}

/** How to write an example value, for the fix of a wrong kind of value. */
function writeLike(example: unknown): string {
  if (typeof example === 'string') return `Write it like ${JSON.stringify(example)}, in quotes.`
  if (typeof example === 'number' || typeof example === 'boolean') return `Write it like ${example}, with no quotes.`
  return `Write it like ${JSON.stringify(example)}.`
}

/** "is" and "but" halves for a value that is too small or too big. */
function sizeSentence(
  name: string,
  issue: Issue & { code: 'too_small' | 'too_big' },
  value: unknown,
): [string, string] {
  const small = issue.code === 'too_small'
  const limit = Number(small ? (issue as { minimum: unknown }).minimum : (issue as { maximum: unknown }).maximum)
  const inclusive = issue.inclusive !== false
  if (issue.origin === 'string' || issue.origin === 'array') {
    const count = issue.origin === 'string' ? String(value).length : Array.isArray(value) ? value.length : 0
    const unit = issue.origin === 'string' ? (count === 1 ? 'letter' : 'letters') : count === 1 ? 'thing' : 'things'
    const needs = small ? `needs at least ${limit}` : `can have at most ${limit}`
    const fix =
      issue.origin === 'string'
        ? small
          ? 'Make it longer.'
          : 'Make it shorter.'
        : small
          ? 'Add more.'
          : 'Take some out.'
    return [`${name} has ${count} ${unit}, but ${needs}.`, fix]
  }
  const bound = small
    ? inclusive
      ? `the least it can be is ${limit}`
      : `it must be more than ${limit}`
    : inclusive
      ? `the most it can be is ${limit}`
      : `it must be less than ${limit}`
  const fix = small
    ? `Make it ${limit}${inclusive ? ' or more' : ' or a little more'}.`
    : `Make it ${limit}${inclusive ? ' or less' : ' or a little less'}.`
  return [`${name} is ${show(value)}, but ${bound}.`, fix]
}

/** How many letters must change to turn `a` into `b` (Levenshtein). */
export function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, n) => n)
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0] ?? 0
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const above = row[j] ?? 0
      row[j] = Math.min(above + 1, (row[j - 1] ?? 0) + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1))
      diagonal = above
    }
  }
  return row[b.length] ?? 0
}

/** One known name within two letters of `name`, if there is exactly one. */
export function closeName(name: string, known: readonly string[]): string | undefined {
  const close = known.filter((one) => distance(name, one) <= 2)
  return close.length === 1 ? close[0] : undefined
}

/** The end of an error about an unknown name: a space and `Closest names: "coin".`, or nothing when none is known. */
export function closestNames(name: string, known: readonly string[]): string {
  const ranked = known.map((candidate) => ({ candidate, edits: distance(name, candidate) }))
  const least = ranked.reduce((best, { edits }) => Math.min(best, edits), Infinity)
  const closest = ranked.filter(({ edits }) => edits === least).map(({ candidate }) => `"${candidate}"`)
  return closest.length ? ` Closest names: ${closest.join(', ')}.` : ''
}

const placeOf = (path: readonly PropertyKey[]): Path => path.filter((part) => typeof part !== 'symbol')

/** One check's finding, in one plain sentence and one fix (the table every mistake in a content file goes through). */
function sayOne(issue: Issue, where: Where): PlacedProblem {
  const path = placeOf(issue.path)
  const said = (message: string, fix = ''): PlacedProblem => ({ file: where.file, path, message, fix })
  const last = path.at(-1)
  // The list a numbered thing is in, by its nearest name: in a list of lists, the line says which.
  const list = path.findLast((part) => typeof part === 'string')
  const name =
    last === undefined
      ? 'The file'
      : typeof last === 'number' && typeof list === 'string'
        ? `${quoted(last)} in ${quoted(list)}`
        : quoted(last)
  const parent = path.length >= 2 ? quoted(path.at(-2) ?? '') : undefined
  const value = valueAt(where.value, path)
  const shape = shapeAt(where.shape, path)
  const example = shape?.examples?.[0]
  if (value === undefined && path.length > 0 && issue.code !== 'unrecognized_keys' && issue.code !== 'custom')
    return parent
      ? said(`${name} is missing from ${parent}.`, `Add ${name} to ${parent}.`)
      : said(`${name} is missing.`, `Add ${name} to ${where.file}.`)
  switch (issue.code) {
    case 'invalid_type': {
      const wanted = kindWords[issue.expected] ?? 'something else'
      return said(`${name} should be ${wanted}, not ${show(value)}.`, example === undefined ? '' : writeLike(example))
    }
    case 'too_small':
    case 'too_big': {
      const [message, fix] = sizeSentence(name, issue, value)
      return said(message, fix)
    }
    case 'invalid_value':
      if (where.kind === 'controls' && last === 'axis')
        return said(`${name} cannot be ${show(value)}.`, `Use ${orList(issue.values)} or remove "axis".`)
      return said(`${name} should be ${orList(issue.values)}, not ${show(value)}.`)
    case 'invalid_format': {
      if (example !== undefined) return said(`${name} should look like ${show(example)}, not ${show(value)}.`)
      const own = issue.message.startsWith('Invalid')
        ? ''
        : `${issue.message.charAt(0).toUpperCase()}${issue.message.slice(1)}.`
      return said(`${name} is not written the right way.`, own)
    }
    case 'not_multiple_of':
      return said(`${name} should be a multiple of ${String(issue.divisor)}, not ${show(value)}.`)
    case 'unrecognized_keys': {
      const known = Object.keys(shapeAt(where.shape, path)?.properties ?? {})
      const whole = path.length === 0 ? `a ${where.kind} file` : name
      const key = issue.keys[0] ?? ''
      const near = closeName(key, known)
      return {
        file: where.file,
        path: [...path, key],
        message: `"${key}" is not something ${whole} has.`,
        fix: near === undefined ? 'Take it out.' : `Did you mean "${near}"?`,
      }
    }
    case 'invalid_union': {
      // Of the forms it could take, say what is wrong with the closest: the one with the fewest mistakes, deepest first.
      const closest = issue.errors
        .filter((branch) => branch.length > 0)
        .toSorted((a, b) => a.length - b.length || (b[0]?.path.length ?? 0) - (a[0]?.path.length ?? 0))[0]?.[0]
      if (closest) return sayOne({ ...closest, path: [...issue.path, ...closest.path] } as Issue, where)
      return said(`${name} cannot be ${show(value)} here.`, 'Write it like the others in this file, or take it out.')
    }
    case 'custom': {
      // The framework's own refinements (episodes, flow, controls) keep the sentences they write today.
      const at = path.length === 0 ? 'the file' : `"${path.join('.')}"`
      const fix = issue.params?.['fix']
      if (issue.params?.sentence && typeof fix === 'string') return said(issue.message, fix)
      if (typeof fix === 'string') return said(`${at} ${issue.message}.`, fix)
      return said(`${at} is not right: ${issue.message}.`, `Change ${at} in ${where.file}.`)
    }
    default:
      return said(`${name} is not right.`, `Change ${name} in ${where.file}.`)
  }
}

/** Every finding of a check, in the kind's own words where it has them and in the shared words where it has none. */
export function placedProblems(issues: readonly Issue[], where: Where): PlacedProblem[] {
  return issues.flatMap((issue) => {
    const own = where.explain?.(issue)
    if (!own) return [sayOne(issue, where)]
    return [own]
      .flat()
      .map(({ message, fix, path = issue.path }) =>
        fix === undefined
          ? sayOne({ code: 'custom', path: [...path], message, input: undefined }, where)
          : { file: where.file, path: placeOf(path), message, fix },
      )
  })
}

/** Every finding of a check, in plain words, each with its file and line. */
export const sayAll = (issues: readonly Issue[], where: Where & { lineOf(path: Path): number }): Problem[] =>
  placedProblems(issues, where).map((found) => atLine(found, where.lineOf))

/** A file the parser could not read. */
export const notReadable = (file: string, line: number): Problem =>
  problem(
    file,
    line,
    'This is not a file the game can read yet.',
    `Look for a missing comma, quote or bracket near line ${line}.`,
  )
