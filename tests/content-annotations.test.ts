// What a tool may rely on in the framework's own content kinds: open shapes, and notes that hold their rules.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { parseSync, Visitor } from 'rolldown/utils'
import { type ContentKind, coreKinds, kindsOf } from '@automataframework/core'
import { appearanceKinds3D } from '../packages/characters-3d/src/author.ts'
import { sectorsKinds3D } from '../packages/build-3d/src/plan/schema.ts'
import { camerasKind3D, effectKinds3D, figureKinds3D, sceneKinds3D } from '../packages/3d/src/scene.ts'
import { fieldMetaSchema, fieldKey } from '../packages/core/src/kinds/field.ts'
import { catalog } from '../packages/extensions/src/entries/catalog.ts'
import { physicsKinds3D } from '../packages/physics/src/kinds.ts'
import { scene2D } from '../packages/2d/src/index.ts'
import { shellKindsWith } from '../packages/shell/src/kinds.ts'
import { worldKinds3D } from '../packages/worlds/src/index.ts'

type Schema = ContentKind['schema']
const kinds: Record<string, Schema | ContentKind> = {
  ...coreKinds,
  ...shellKindsWith(catalog),
  ...kindsOf(catalog),
  ...sceneKinds3D,
  ...effectKinds3D,
  ...figureKinds3D,
  cameras3D: camerasKind3D,
  ...physicsKinds3D,
  ...worldKinds3D,
  ...sectorsKinds3D,
  ...appearanceKinds3D,
  scene2D,
}
type Definition = {
  type: string
  shape?: Record<string, Schema>
  options?: Schema[]
  items?: Schema[]
} & Partial<Record<'element' | 'valueType' | 'innerType' | 'in' | 'out' | 'left' | 'right' | 'catchall', Schema>>
type Place = { path: string; schema: Schema }

function* places(schema: Schema, path: string, seen = new Set<Schema>()): Generator<Place> {
  if (seen.has(schema)) return
  seen.add(schema)
  yield { path, schema }
  const def = schema.def as unknown as Definition
  for (const [name, inner] of Object.entries(def.shape ?? {})) yield* places(inner, path + '.' + name, seen)
  for (const inner of [...(def.options ?? []), ...(def.items ?? [])]) yield* places(inner, path, seen)
  for (const inner of [def.element, def.valueType]) if (inner) yield* places(inner, path + '[]', seen)
  for (const inner of [def.innerType, def.in, def.out, def.left, def.right]) if (inner) yield* places(inner, path, seen)
}
const all = Object.entries(kinds).flatMap(([name, kind]) =>
  Array.from(places('safeParse' in kind ? kind : kind.schema, name)),
)

/** Places with no shape a tool can read, or with code that runs on the value, and why each may stay. */
const closed: Record<string, string> = {
  'sequence.steps[].steps[] transform': 'It words a "together" inside a "together" and hands the value on unchanged.',
  'brain.wants[].tree custom': 'It refuses every value, to stop a tree at eight nodes.',
}

test('every kind has an open shape, and reading it runs no code on a value', () => {
  const found = all
    .filter(({ schema }) => ['transform', 'custom', 'any', 'unknown'].includes(schema.def.type))
    .map(({ path, schema }) => path.replace(/(\.children\[\])+/, '') + ' ' + schema.def.type)
    .filter((place) => !place.endsWith('.params[] unknown'))
  expect(new Set(found)).toEqual(new Set(Object.keys(closed)))
})

test('S7 and S26 every note holds its rules, and its limits only narrow those of the schema', () => {
  const noted = all.flatMap(({ path, schema }) => {
    const note = schema.meta()?.[fieldKey]
    return note === undefined ? [] : [{ path, schema, note }]
  })
  expect(noted.map(({ path }) => path)).toContain('cameras3D.orbit.turnSpeed')
  for (const { path, schema, note } of noted) {
    const { data, error } = fieldMetaSchema.safeParse(note)
    expect(error?.issues, path).toBeUndefined()
    const { min, max } = data!
    for (const limit of [min, max]) if (limit !== undefined) expect(schema.safeParse(limit).success, path).toBe(true)
  }
})

/** The places in a file that call a method on what `field(...)` returned. */
function callsOnNotes(file: string, text: string) {
  if (!/\bfield\b[^;]*?from '@automataframework\/core'/.test(text)) return []
  const found: string[] = []
  new Visitor({
    MemberExpression({ object, start }) {
      if (object.type === 'CallExpression' && object.callee.type === 'Identifier' && object.callee.name === 'field')
        found.push(file + ':' + text.slice(0, start).split('\n').length)
    },
  }).visit(parseSync(file, text).program)
  return found
}
test('S6 no source file calls a method on what field returned, which would lose the note', () => {
  const start = "import { field } from '@automataframework/core'\nconst speed = field(z.number(), { label: 'Speed' })"
  expect(callsOnNotes('lost.ts', start + '.optional()')).toEqual(['lost.ts:2'])
  expect(callsOnNotes('kept.ts', start)).toEqual([])
  const files = [...new Bun.Glob('packages/*/src/**/*.ts').scanSync('.')]
  expect(files.flatMap((file) => callsOnNotes(file, readFileSync(file, 'utf8')))).toEqual([])
})
