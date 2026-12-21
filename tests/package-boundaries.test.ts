import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { isBuiltin } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { parseSync, Visitor } from 'rolldown/utils'

const packages = join(import.meta.dirname, '../packages')

function specifiers(file: string, text: string): string[] {
  if (file.endsWith('.css'))
    return Array.from(text.matchAll(/@import\s+(?:url\(\s*)?['"]([^'"]+)['"]/g), (match) => match[1]!)
  if (file.endsWith('.svelte'))
    return Array.from(text.matchAll(/<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/g)).flatMap((match) =>
      specifiers(file + (match[1] === 'style' ? '.css' : '.ts'), match[2]!),
    )
  if (!/\.[cm]?[jt]s$/.test(file)) return []
  const { program, errors } = parseSync(file, text)
  if (errors.length) throw Error(file + ': ' + errors[0]!.message)
  const found: string[] = []
  new Visitor({
    ImportDeclaration: ({ source }) => found.push(source.value),
    ExportAllDeclaration: ({ source }) => found.push(source.value),
    ExportNamedDeclaration: ({ source }) => {
      if (source) found.push(source.value)
    },
    TSImportType: ({ source }) => found.push(source.value),
    ImportExpression: ({ source }) => {
      if (source.type === 'TSAsExpression') source = source.expression
      if (source.type === 'Literal' && typeof source.value === 'string') found.push(source.value)
      if (source.type === 'TemplateLiteral' && !source.expressions.length) found.push(source.quasis[0]!.value.raw)
    },
  }).visit(program)
  return found
}

function violations(file: string, text: string) {
  const name = relative(packages, file).split(sep)[0]!
  const root = join(packages, name)
  return specifiers(file, text).filter((specifier) => {
    if (specifier.startsWith('.')) {
      const target = resolve(dirname(file), specifier)
      return relative(root, target).split(sep)[0] === '..'
    }
    return specifier.split('/').includes('src') && !specifier.startsWith(`@automataframework/${name}/`)
  })
}

test('examples can share source but cannot reach outside their package', () => {
  const file = join(packages, 'examples-3d/camera/src/stage.ts')
  expect(violations(file, "import { bothLooks } from '../../pose/src/looks.ts'")).toEqual([])
  expect(violations(file, "import('../../../worlds/index.ts' as string)")).toEqual(['../../../worlds/index.ts'])
  expect(violations(file, "export * from '../../../physics/index.ts'")).toEqual(['../../../physics/index.ts'])
})

test('imports and re-exports cannot name another package’s source', () => {
  const file = join(packages, 'create-automata/template-3d/src/main.ts')
  const source = `
    import type { Game } from '@automataframework/core/src/index.ts'
    export { paths } from '@automataframework/extensions/src/entries/paths.ts'
    const load = () => import('@automataframework/worlds/src/index.ts')
  `
  expect(violations(file, source)).toEqual([
    '@automataframework/core/src/index.ts',
    '@automataframework/extensions/src/entries/paths.ts',
    '@automataframework/worlds/src/index.ts',
  ])
})

test('Svelte scripts and styles both respect package boundaries, and data files are ignored', () => {
  const folder = join(packages, 'shell/src')
  const component = `
    <script lang="ts">import { game } from '../../core/src/index.ts'</script>
    <style>@import '@automataframework/other/src/theme.css';</style>
  `
  expect(violations(join(folder, 'Game.svelte'), component)).toEqual([
    '../../core/src/index.ts',
    '@automataframework/other/src/theme.css',
  ])
  expect(violations(join(folder, 'game.json'), '{"title": "Game"}')).toEqual([])
})

test('package source uses public entries across package boundaries', () => {
  const problems: string[] = []
  function walk(folder: string) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const file = join(folder, entry.name)
      if (entry.isDirectory()) {
        if (file === join(packages, 'sample-3d')) continue // R5-7 rebuilds sample-3d and brings it into this check.
        if (entry.name !== 'node_modules' && entry.name !== 'dist') walk(file)
      } else if (entry.isFile() && relative(packages, folder).split(sep).includes('src')) {
        for (const specifier of violations(file, readFileSync(file, 'utf8')))
          problems.push(`${relative(packages, file)} imports ${specifier}`)
      }
    }
  }
  walk(packages)
  expect(problems).toEqual([])
})

test('the public sectors kinds entry has no transitive Node imports', async () => {
  const entry = Bun.resolveSync('@automataframework/build-3d/kinds', import.meta.dirname)
  expect(entry).toBe(join(packages, 'build-3d/src/kinds.ts'))
  const files = new Set([entry])
  for (const file of files) {
    for (const specifier of specifiers(file, readFileSync(file, 'utf8'))) {
      expect(
        specifier.startsWith('node:') || isBuiltin(specifier),
        `${relative(packages, file)} imports ${specifier}`,
      ).toBe(false)
      files.add(Bun.resolveSync(specifier, dirname(file)))
    }
  }
  const { sectorsKinds3D } = await import('@automataframework/build-3d/kinds')
  expect(sectorsKinds3D.sectors3D).toBeDefined()
})
