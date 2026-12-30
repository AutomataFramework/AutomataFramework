import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { type ESTree, parseSync, Visitor } from 'rolldown/utils'
import { scriptRanges } from '../scripts/check-line-budgets.ts'

const legacy = ['springToward', 'updateOrbitCamera', 'updateShoulderCamera']

function production(file: string) {
  if (!/\.(?:[cm]?[jt]sx?|svelte)$/.test(file) || /\.(?:test|spec|d)\.[^.]+$/.test(file)) return false
  if (/\/(?:tests?|__tests__|fixtures?|__fixtures__)\//.test(file)) return false
  if (file.includes('/src/')) return true
  if (/\/(?:compiled|scripts)\/|\.config\.[^.]+$/.test(file)) return false
  if (file === 'packages/sample-3d/make-assets.ts') return false
  return !/^packages\/examples-3d\/camera\/(?:browser|pace|start)\.ts$/.test(file)
}

function legacyImports(file: string, text: string) {
  if (!legacy.some((name) => text.includes(name)) && !/\\[ux]/.test(text)) return []
  const found = new Set<string>()
  const namespaces = new Set<string>()
  function check(key: ESTree.Node, computed = false) {
    const name = key.type === 'Literal' ? key.value : !computed && key.type === 'Identifier' && key.name
    if (typeof name === 'string' && legacy.includes(name)) found.add(file + ': ' + name)
  }
  function namespace(node: ESTree.Node | null) {
    if (node?.type === 'AwaitExpression') return node.argument.type === 'ImportExpression'
    return node?.type === 'Identifier' && namespaces.has(node.name)
  }
  for (const { start, end } of scriptRanges(file, text)) {
    const { program, errors } = parseSync(file.endsWith('.svelte') ? file + '.ts' : file, text.slice(start, end))
    if (errors.length) throw Error(file + ': ' + errors[0]!.message)
    for (const statement of program.body) {
      if (statement.type !== 'ImportDeclaration') continue
      for (const binding of statement.specifiers) {
        if (binding.type === 'ImportNamespaceSpecifier') namespaces.add(binding.local.name)
        if (binding.type === 'ImportSpecifier') check(binding.imported)
      }
    }
    new Visitor({
      MemberExpression({ object, property, computed }) {
        if (namespace(object)) check(property, computed)
      },
      VariableDeclarator({ id, init }) {
        if (!namespace(init)) return
        if (id.type === 'Identifier') namespaces.add(id.name)
        if (id.type !== 'ObjectPattern') return
        for (const entry of id.properties) if (entry.type === 'Property') check(entry.key, entry.computed)
      },
    }).visit(program)
  }
  return [...found]
}

test('production sources do not import the legacy spring or in-place cameras', () => {
  const files = execFileSync('git', ['ls-files', '-z', '--', 'packages/'], { encoding: 'utf8' }).split('\0')
  const problems = files.filter(production).flatMap((file) => legacyImports(file, readFileSync(file, 'utf8')))
  expect(problems).toEqual([])
})

test('the guard includes nested examples and starters but excludes tests and fixtures', () => {
  for (const file of [
    'packages/core/src/index.ts',
    'packages/cloth/tools.ts',
    'packages/examples/game/src/start.ts',
    'packages/3d/examples/hd2d/src/play.js',
    'packages/examples-3d/camera/src/play.ts',
    'packages/create-automata/template/src/App.svelte',
  ])
    expect(production(file), file).toBe(true)
  for (const file of [
    'packages/shell/tests/fixtures/game/src/main.ts',
    'packages/examples-3d/camera/browser.ts',
    'packages/core/src/fixtures/play.ts',
    'packages/core/src/spring.test.ts',
    'packages/core/src/index.d.ts',
  ])
    expect(production(file), file).toBe(false)
})

for (const name of legacy) {
  test('detects imports of ' + name + ' under any local name', () => {
    const direct = 'import { ' + name + ' } from "library"'
    const alias = 'import { ' + name + ' as step } from "library"'
    const namespace = 'import * as scene from "library"; '
    for (const code of [
      direct,
      'const { ' + name + ' } = await import("library")',
      alias,
      namespace + 'scene.' + name,
      namespace + 'scene["' + name + '"]',
      namespace + 'const { ' + name + ': step } = scene',
    ])
      expect(legacyImports('play.ts', code), code).toEqual(['play.ts: ' + name])
    const component = '<script module>' + namespace + '</script><script>scene.' + name + '()</script>'
    expect(legacyImports('Play.svelte', component)).toEqual(['Play.svelte: ' + name])
    for (const tag of ['<script lang="ts">', '<script module>'])
      expect(legacyImports('Play.svelte', tag + alias + '</script>')).toEqual(['Play.svelte: ' + name])
  })

  test('allows definitions, re-exports and text mentioning ' + name, () => {
    const statement = 'import { ' + name + ' } from "library"'
    expect(legacyImports('play.js', 'const local = {}; local.' + name)).toEqual([])
    expect(legacyImports('index.ts', 'export { ' + name + ' } from "library"')).toEqual([])
    expect(legacyImports('spring.ts', 'export function ' + name + '() {}')).toEqual([])
    expect(legacyImports('play.js', '// ' + statement + '\nconst text = ' + JSON.stringify(statement))).toEqual([])
    expect(legacyImports('Play.svelte', '<!-- <script>' + statement + '</script> -->')).toEqual([])
    expect(legacyImports('play.ts', 'import { step as ' + name + ' } from "library"')).toEqual([])
  })
}
