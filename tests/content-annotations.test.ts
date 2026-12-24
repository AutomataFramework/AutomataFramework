// What a tool may rely on in the framework's own content kinds: open shapes, and notes that hold their rules.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { parseSync, Visitor } from 'rolldown/utils'
import { firstUid } from '@automataframework/core'
import { fieldMetaSchema, fieldKey } from '../packages/core/src/fields/field.ts'
import { type Place, type Schema, all, definitionOf, formsOf, schemas, whole } from './lib/schema-places.ts'

const pathsOf = (found: Place[]) => [...new Set(found.map(({ path }) => path))]
const typed = (...types: string[]) => all.filter(({ schema }) => types.includes(schema.def.type))

/** Every object that can stand at one place. */
function objectsAt(schema: Schema): Schema[] {
  const definition = definitionOf(schema)
  return definition.shape ? [schema] : formsOf(definition).flatMap(objectsAt)
}

test('every kind has an open shape, and reading it runs no code on a value', () => {
  const closed = typed('transform', 'custom', 'any', 'unknown').filter(
    ({ path, schema }) => !(schema.def.type === 'unknown' && path.endsWith('.params[]')),
  )
  expect(pathsOf(closed)).toEqual([])
})

test('every value has a label, and every number says its unit or why it has none', () => {
  const values = typed('string', 'number', 'boolean', 'enum', 'literal', 'template_literal')
  expect(values.length).toBeGreaterThan(1000)
  expect(pathsOf(values.filter(({ note }) => !note?.label))).toEqual([])
  expect(pathsOf(typed('number').filter(({ note }) => !note?.unit && !note?.unitless))).toEqual([])
})

test('every record in a list has an id, unless one control edits the whole list', () => {
  const nameless = typed('array').filter(({ schema, note }) => {
    if (whole.has(note?.control ?? '')) return false
    return objectsAt(definitionOf(schema).element!).some((record) => {
      const id = definitionOf(record).shape!.id
      return !id || id.safeParse(undefined).success
    })
  })
  expect(pathsOf(nameless)).toEqual([])
})

test('every kind of file may hold a uid, except the messages, whose bytes belong to their compiler', () => {
  const without = schemas.filter(([, schema]) => {
    const [file] = objectsAt(schema)
    const uid = file && definitionOf(file).shape!.uid
    return !uid?.safeParse(undefined).success || !uid.safeParse(firstUid('scene3D', 'yard')).success
  })
  expect(without.map(([name]) => name)).toEqual(['messages'])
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
  if (!text.includes('field')) return []
  const names = new Set<string>()
  const calls: { name: string; start: number }[] = []
  new Visitor({
    ImportDeclaration({ source, specifiers }) {
      if (source.value !== '@automataframework/core' && !source.value.endsWith('/field.ts')) return
      for (const one of specifiers)
        if (one.type === 'ImportSpecifier' && one.imported.type === 'Identifier' && one.imported.name === 'field')
          names.add(one.local.name)
    },
    MemberExpression({ object, start }) {
      if (object.type === 'CallExpression' && object.callee.type === 'Identifier')
        calls.push({ name: object.callee.name, start })
    },
  }).visit(parseSync(file, text).program)
  return calls
    .filter(({ name }) => names.has(name))
    .map(({ start }) => file + ':' + text.slice(0, start).split('\n').length)
}
test('S6 no source file calls a method on what field returned, which would lose the note', () => {
  const use = "\nconst speed = field(z.number(), { label: 'Speed' })"
  for (const source of ['@automataframework/core', './field.ts', '../fields/field.ts']) {
    const start = `import { field } from '${source}'`
    expect(callsOnNotes('lost.ts', start + use + '.optional()')).toEqual(['lost.ts:2'])
    expect(callsOnNotes('kept.ts', start + use)).toEqual([])
  }
  const renamed = "import { field as note } from './field.ts'\nnote(z.number(), { label: 'Speed' }).optional()"
  expect(callsOnNotes('renamed.ts', renamed)).toEqual(['renamed.ts:2'])
  expect(callsOnNotes('other.ts', "import { field } from './crops.ts'" + use + '.optional()')).toEqual([])
  const files = [...new Bun.Glob('packages/*/src/**/*.ts').scanSync('.')]
  expect(files.flatMap((file) => callsOnNotes(file, readFileSync(file, 'utf8')))).toEqual([])
})
