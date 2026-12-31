// Run with Node from the framework checkout, passing game files or directories.
import { globSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseSync, Visitor } from 'rolldown/utils'

const names: Record<string, string> = {
  VintageControls: 'LookControls',
  ModernControls: 'LookControls',
  ModernLookOptions: 'LookOptions',
  VintageSettings: 'LookOptions',
  ModernSettings: 'LookOptions',
  Material: 'PhysicalMaterial',
  modernMaterial: 'physicalMaterial',
  modernTier: 'tierFor',
  modernTiers: 'tierBudgets',
  renderGraph: 'graphOutline',
  vintageMaterial: 'surfaceMaterial',
  vintageMaterials: 'surfaceMaterials',
}
const keys: Record<string, string> = { pointLights: 'lamps', points: 'lamps', now: 'time' }

const declaration = (items: Set<string>, path: string) => {
  if (!items.size) return ''
  const types = [...items].every((name) => name.startsWith('type '))
  const bindings = [...items].map((name) => (types ? name.slice(5) : name))
  return (types ? 'import type' : 'import') + ' { ' + bindings.join(', ') + " } from '" + path + "'\n"
}

export function migrateLookEntry(file: string, source: string) {
  if (!/(?:@automataframework\/3d|\/src)\/(?:modern|vintage)\b/.test(source)) return source
  const { program, errors } = parseSync(file, source)
  if (errors.length) throw Error(file + ': ' + errors[0]!.message)
  const imports = new Set<string>()
  const materials = new Set<string>()
  const calls = new Map<string, string>()
  const namespaces = new Map<string, string>()
  const controls = new Set(['controls'])
  const identifiers = new Map<string, string>()
  const edits: { start: number; end: number; text: string }[] = []
  const replace = ({ start, end }: { start: number; end: number }, text: string) => edits.push({ start, end, text })
  const occupied = new Set<string>()
  new Visitor({
    Identifier(node) {
      occupied.add(node.name)
    },
  }).visit(program)
  let entry = ''
  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration') continue
    const match = /^(.*(?:@automataframework\/3d|\/src))\/(modern|vintage)(\.ts)?$/.exec(statement.source.value)
    if (!match) continue
    entry = match[1] + '/look' + (match[3] ?? '')
    const preset = match[2]!
    const namespace = statement.specifiers.find((item) => item.type === 'ImportNamespaceSpecifier')
    if (namespace) {
      namespaces.set(namespace.local.name, preset)
      replace(statement.source, "'" + entry + "'")
      continue
    }
    for (const item of statement.specifiers) {
      if (item.type !== 'ImportSpecifier' || item.imported.type !== 'Identifier') throw Error('Check import in ' + file)
      const old = item.imported.name
      if (old === preset + 'Look') {
        const local = occupied.has(preset) ? preset + 'Preset' : preset
        imports.add('createLook')
        imports.add(local === preset ? preset : preset + ' as ' + local)
        calls.set(item.local.name, local)
        continue
      }
      if (old === 'ModernTier') {
        imports.add('type tierBudgets')
        identifiers.set(item.local.name, '(keyof typeof tierBudgets)')
        continue
      }
      if (old === 'vintageDefaults') throw Error('Move appearance overrides to the preset in ' + file)
      const name = names[old] ?? old
      const alias = item.local.name === old ? '' : ' as ' + item.local.name
      if (!alias && name !== old) identifiers.set(old, name)
      const type = statement.importKind === 'type' || item.importKind === 'type' ? 'type ' : ''
      const target = name === 'surfaceMaterial' || name === 'surfaceMaterials' ? materials : imports
      target.add(type + name + alias)
    }
    replace(statement, '')
  }
  if (!entry) return source
  const first = edits.find((edit) => !edit.text)
  if (first) first.text = (declaration(imports, entry) + declaration(materials, '@automataframework/3d')).trimEnd()
  new Visitor({
    CallExpression(node) {
      const fn = node.callee
      const namespace = fn.type === 'MemberExpression' && fn.object.type === 'Identifier' ? fn.object.name : ''
      const mode = namespaces.get(namespace)
      const factory =
        mode &&
        fn.type === 'MemberExpression' &&
        fn.property.type === 'Identifier' &&
        fn.property.name === mode + 'Look'
      const preset = factory ? namespace + '.' + mode : fn.type === 'Identifier' && calls.get(fn.name)
      if (preset) {
        const at = source.indexOf('(', fn.end) + 1
        replace(
          { start: fn.start, end: at },
          (factory ? namespace + '.' : '') + 'createLook(' + preset + (node.arguments.length ? ', ' : ''),
        )
      } else if (
        fn.type !== 'MemberExpression' ||
        fn.property.type !== 'Identifier' ||
        fn.property.name !== 'update' ||
        !controls.has(namespace)
      )
        return
      const options = node.arguments[0]
      if (options?.type !== 'ObjectExpression') return
      for (const property of options.properties) {
        if (property.type !== 'Property' || property.computed || property.key.type !== 'Identifier') continue
        const key = property.key.name
        if (
          key === 'ready' &&
          (property.value.type === 'ArrowFunctionExpression' || property.value.type === 'FunctionExpression')
        ) {
          const parameter = property.value.params[0]
          if (parameter?.type === 'Identifier') controls.add(parameter.name)
        }
        if (Object.hasOwn(keys, key)) replace(property.key, keys[key] + (property.shorthand ? ': ' + key : ''))
      }
    },
    MemberExpression(node) {
      if (
        node.object.type === 'Identifier' &&
        namespaces.has(node.object.name) &&
        node.property.type === 'Identifier'
      ) {
        const name = names[node.property.name]
        if (name) replace(node.property, name)
      }
    },
    TSQualifiedName(node) {
      if (node.left.type === 'Identifier' && namespaces.has(node.left.name)) {
        if (node.right.name === 'ModernTier') {
          replace(node, '(keyof typeof ' + node.left.name + '.tierBudgets)')
          return
        }
        const name = names[node.right.name]
        if (name) replace(node.right, name)
      }
    },
    Identifier(node) {
      const name = identifiers.get(node.name)
      if (name && !edits.some((edit) => edit.start <= node.start && node.end <= edit.end)) replace(node, name)
    },
  }).visit(program)
  for (const { start, end, text } of edits.toSorted((a, b) => b.start - a.start))
    source = source.slice(0, start) + text + source.slice(end)
  return source
}

if (import.meta.main) {
  const paths = process.argv.slice(2)
  if (!paths.length) throw Error('Usage: node scripts/migrate-look-entry.ts <files or directories...>')
  for (const path of paths) {
    const files = statSync(path).isDirectory()
      ? globSync('**/*.{ts,js,mts,mjs,tsx,jsx}', { cwd: path, exclude: ['**/node_modules/**', '**/dist/**'] }).map(
          (file) => join(path, file),
        )
      : [path]
    for (const file of files) {
      const before = readFileSync(file, 'utf8')
      const after = migrateLookEntry(file, before)
      if (after !== before) writeFileSync(file, after)
    }
  }
}
