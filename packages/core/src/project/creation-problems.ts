import { clamp } from '../numbers/numbers.ts'
import { z } from 'zod'
import type { ContentKind } from '../kinds/kind.ts'
import type { ContentProblem } from '../kinds/problems.ts'
import { isObject, type Json } from '../lib/json.ts'

type Schema = z.core.JSONSchema.JSONSchema
type Shape = boolean | Schema

function nested(shape: Schema) {
  return (
    shape.type === 'array' ||
    shape.$ref !== undefined ||
    (shape.required ?? []).some((key) => {
      const child = shape.properties?.[key]
      return child && typeof child === 'object' && (child.type === 'array' || child.type === 'object' || child.$ref)
    })
  )
}

function sample(shape: Shape, root: Schema, parents: Schema[] = []): unknown {
  if (typeof shape === 'boolean') return shape ? 'example' : undefined
  if (parents.includes(shape)) return undefined
  const choice = shape.examples?.[0] ?? shape.const ?? shape.enum?.[0] ?? shape.default
  if (choice !== undefined) return choice
  const next = (child: Shape) => sample(child, root, [...parents, shape])
  if (shape.$ref) {
    const target = shape.$ref === '#' ? root : root.$defs?.[shape.$ref.replace(/^#\/\$defs\//, '')]
    return target && next(target)
  }
  const alternatives = shape.anyOf ?? shape.oneOf
  if (alternatives) {
    for (const branch of alternatives.toSorted((a, b) => Number(nested(a)) - Number(nested(b)))) {
      const value = next(branch)
      if (value !== undefined) return value
    }
    return undefined
  }
  if (shape.type === 'object') {
    const fields = (shape.required ?? []).map((key) => [key, next(shape.properties?.[key] ?? {})])
    return fields.some(([, value]) => value === undefined) ? undefined : Object.fromEntries(fields)
  }
  if (shape.type === 'array') {
    const tuple = shape.prefixItems ?? (Array.isArray(shape.items) ? shape.items : [])
    const item = Array.isArray(shape.items) ? shape.additionalItems : shape.items
    const length = clamp(shape.minItems ?? 0, tuple.length, Math.max(tuple.length, 10))
    const values = Array.from({ length }, (_, index) => {
      const value = next(tuple[index] ?? item ?? {})
      if (index && !tuple[index] && isObject(value) && 'id' in value)
        return { ...value, id: String(value.id) + '-' + (index + 1) }
      return value
    })
    return values.includes(undefined) ? undefined : values
  }
  if (shape.type === 'null') return null
  if (shape.type === 'boolean') return true
  if (shape.type === 'number' || shape.type === 'integer')
    return clamp(
      1,
      typeof shape.exclusiveMinimum === 'number' ? shape.exclusiveMinimum + 1 : (shape.minimum ?? -Infinity),
      typeof shape.exclusiveMaximum === 'number' ? shape.exclusiveMaximum - 1 : (shape.maximum ?? Infinity),
    )
  if (shape.pattern?.includes('#')) return '#ffffff'
  return 'example'
}

export function creationProblems(
  kind: ContentKind,
  file: string,
  id: string,
  values: Record<string, Json>,
  issues: readonly z.core.$ZodIssue[],
): ContentProblem[] {
  const example: Record<string, unknown> = { ...values }
  const shape = z.toJSONSchema(kind.schema, { io: 'input', unrepresentable: 'any', cycles: 'ref' })
  for (const issue of issues) {
    const key = issue.path[0]
    if (typeof key === 'string') example[key] = sample(shape.properties?.[key] ?? {}, shape)
  }
  const complete = shape.examples?.[0]
  if (isObject(complete) && !kind.schema.safeParse({ ...example, kind: kind.name, format: kind.format, id }).success) {
    for (const [key, value] of Object.entries(complete))
      if (!['kind', 'id', 'format', 'uid'].includes(key)) example[key] = value
  }
  const fix = `Try automata create ${kind.name} ${id} --values '${JSON.stringify(example)}'`
  return issues.map((issue) => ({
    file,
    path: issue.path.map((key) => (typeof key === 'symbol' ? String(key) : key)),
    message: (issue.path.join('.') || kind.name) + ': ' + issue.message,
    fix,
  }))
}
