import { expression } from '../plan/expressions.ts'
import type { Mitres } from './trim.ts'
import { createKitBuilder } from './build.ts'
import { blueprintSchema, type BlueprintNode, type Blueprint } from './schema.ts'
import type { Point3D } from './geometry.ts'
type Values = Record<string, number>
type Expression = string | number
/**
 * Expands a blueprint into geometry for a measured span.
 * @param blueprint - Blueprint definition.
 * @param span - Available length.
 * @param parameters - Parameter overrides.
 * @param kits - Referenced kit definitions.
 * @param measured - Measurements used by expressions.
 */
export function compileBlueprint(
  blueprint: unknown,
  span: number,
  parameters: Values = {},
  kits: readonly unknown[] = [],
  measured: Values = {},
) {
  return compileKit(blueprint, span, parameters, kits, measured)
}

export function compileKit(
  blueprint: unknown,
  span: number,
  parameters: Values,
  kits: readonly unknown[],
  measured: Values,
  cuts?: Mitres,
) {
  if (!Number.isFinite(span) || span <= 0) throw Error('Measure a positive span.')
  const root = blueprintSchema.parse(blueprint)
  const library = new Map([[root.id, root]])
  for (const raw of kits) {
    const kit = blueprintSchema.parse(raw)
    if (library.has(kit.id)) throw Error('Duplicate kit: ' + kit.id)
    library.set(kit.id, kit)
  }
  const builder = createKitBuilder(cuts)
  const active = new Set<string>()
  const expressions = new Map<Expression, ReturnType<typeof expression>>()
  let remaining = 16384
  function use(kit: Blueprint, inputs: Values, origin: Point3D, depth: number) {
    if (active.has(kit.id)) throw Error('Recursive kit: ' + kit.id)
    active.add(kit.id)
    const scope: Values = { height: 2, ...measured, span }
    for (const key of Object.keys(inputs))
      if (!Object.hasOwn(kit.parameters, key)) throw Error('Unknown parameter: ' + key)
    for (const [key, limits] of Object.entries(kit.parameters)) {
      const value = Object.hasOwn(inputs, key) ? inputs[key]! : limits.neutral
      if (!Number.isFinite(value) || value < limits.min || value > limits.max)
        throw Error('Parameter outside limits: ' + key)
      scope[key] = value
    }
    visit(kit.body, scope, origin, depth)
    active.delete(kit.id)
  }
  function visit(nodes: BlueprintNode[], scope: Values, origin: Point3D, depth: number) {
    if (depth > 64 || --remaining < 0) throw Error('Blueprint expansion limit.')
    function read(source: Expression) {
      const term = expressions.get(source) ?? expression(source)
      expressions.set(source, term)
      return term(scope)
    }
    function vector([x, y, z]: [Expression, Expression, Expression]): Point3D {
      return [read(x), read(y), read(z)]
    }
    for (const node of nodes) {
      if (--remaining < 0) throw Error('Blueprint expansion limit.')
      if (node.kind === 'let') {
        scope[node.name] = read(node.value)
        continue
      }
      if (node.kind === 'if') {
        visit(read(node.condition) ? node.body : (node.else ?? []), { ...scope }, origin, depth + 1)
        continue
      }
      if (node.kind === 'repeat' || node.kind === 'forEach') {
        const count = node.kind === 'repeat' ? read(node.count) : node.values.length
        if (!Number.isInteger(count) || count < 0 || count > 1024) throw Error('Expected 0 to 1024 repetitions.')
        for (let i = 0; i < count; i++)
          visit(
            node.body,
            { ...scope, [node.name]: node.kind === 'repeat' ? i : read(node.values[i]!) },
            origin,
            depth + 1,
          )
        continue
      }
      const [x, y, z] = vector(node.position3D ?? [0, 0, 0])
      const position: Point3D = [x + origin[0], y + origin[1], z + origin[2]]
      if (node.kind === 'use') {
        const kit = library.get(node.kit)
        if (!kit) throw Error('Missing kit: ' + node.kit)
        const values = Object.fromEntries(
          Object.entries(node.parameters ?? {}).map(([key, value]) => [key, read(value)]),
        )
        use(kit, values, position, depth + 1)
        continue
      }
      builder.add(
        {
          shape: node.kind,
          size3D: vector(node.size3D),
          ...(node.profile ? { profile: node.profile.map(read) } : {}),
          count: read(node.count ?? 4),
          segments: read(node.segments ?? 16),
          ...(node.thickness === undefined ? {} : { thickness: read(node.thickness) }),
        },
        position,
        node.material,
        node.tag,
        node.axis,
      )
    }
  }
  use(root, parameters, [0, 0, 0], 0)
  return builder.finish()
}
