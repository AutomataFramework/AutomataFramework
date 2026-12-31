import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { posix as path } from 'node:path'
import { modules, moduleName } from '../scripts/check-line-budgets.ts'
import { destinations, references, rewrite } from '../scripts/module-paths.ts'

test('renaming a module preserves the independent destination of its child module', () => {
  const root = 'packages/3d/src/'
  const parent = root + 'graph/nodes.ts'
  const child = root + 'graph/lighting/light.ts'
  const moves = destinations({ '3d:rename': { stages: ['graph'], 'light/shared': ['graph/lighting'] } }, [
    parent,
    child,
  ])
  expect(moves.get(parent)).toBe(root + 'stages/nodes.ts')
  expect(moves.get(child)).toBe(root + 'light/shared/light.ts')
  expect(rewrite(parent, "import './lighting/light.ts'", moves)).toBe("import '../light/shared/light.ts'")
})

function cycles(edges: Map<string, string[]>) {
  const seen = new Set<string>()
  const stack: string[] = []
  const found: string[] = []
  function visit(file: string) {
    const start = stack.indexOf(file)
    if (start >= 0) found.push([...stack.slice(start), file].join(' -> '))
    if (seen.has(file)) return
    seen.add(file)
    stack.push(file)
    for (const target of edges.get(file) ?? []) visit(target)
    stack.pop()
  }
  for (const file of [...edges.keys()].toSorted()) visit(file)
  return found
}

const read = (file: string) => readFileSync(file, 'utf8')
const packages = readdirSync('packages')
const entries = new Map(
  packages.map((name) => {
    const manifest = JSON.parse(read('packages/' + name + '/package.json'))
    return [name, Object.keys(manifest.exports ?? {})]
  }),
)

function exported(value: string) {
  const [, other, ...parts] = value.split('/')
  const entry = ['.', ...parts].join('/')
  return entries.get(other!)?.some((key) => new Bun.Glob(key).match(entry))
}

function sourceEdges(name: string, edges: Map<string, string[]>, problems: string[]) {
  const root = 'packages/' + name + '/src/'
  const dependencies = new Set<string>()
  const order = modules('.', name)
  const files = [...new Bun.Glob(root + '**/*.{ts,js,svelte,css}').scanSync('.')].map((file) =>
    file.replaceAll('\\', '/'),
  )
  const owner = (file: string) => moduleName(file.slice(root.length), order)
  if (
    [
      'characters',
      'physics',
      'worlds',
      'core',
      'extensions',
      '2d',
      'art',
      '3d',
      'world-builder',
      'shell',
      'tools',
    ].includes(name)
  )
    expect(order, name).toBeDefined()
  if (order)
    expect([...new Set(files.filter((file) => file.slice(root.length).includes('/')).map(owner))].toSorted()).toEqual(
      order.toSorted(),
    )
  // The looks consume the same two public entries that were previously package imports.
  if (name === '3d' && order) order.splice(order.indexOf('module') + 1, 0, 'scene.ts', 'index.ts')
  for (const file of files) {
    const imports: string[] = []
    edges.set(file, imports)
    for (const { value } of references(file, read(file))) {
      if (value.startsWith('@automataframework/')) {
        if (!exported(value)) problems.push(file + ' imports ' + value)
        const other = value.split('/')[1]!
        if (other !== name) dependencies.add(other)
      }
      if (!value.startsWith('.')) continue
      const target = path.join(path.dirname(file), value.split('?')[0]!)
      if (!target.startsWith('packages/' + name + '/')) problems.push(file + ' escapes to ' + target)
      if (!target.startsWith(root) || target.includes('*')) continue
      imports.push(target)
      if (!order || !order.includes(owner(file)) || owner(file) === owner(target)) continue
      if (order.indexOf(owner(target)) < 0 || order.indexOf(owner(target)) >= order.indexOf(owner(file)))
        problems.push(file + ' imports ' + target)
    }
  }
  return [...dependencies]
}

test('source imports follow module order and use exported package entries', () => {
  const problems: string[] = []
  const edges = new Map<string, string[]>()
  const packageEdges = new Map(packages.map((name) => [name, sourceEdges(name, edges, problems)]))
  expect(cycles(packageEdges)).toEqual([])
  expect(problems).toEqual([])
  expect(cycles(edges)).toEqual([])
})

test('a type-only back edge closes a file cycle', () => {
  const edges = new Map([
    ['a.ts', ['b.ts']],
    ['b.ts', references('b.ts', "import type { A } from './a.ts'").map((item) => path.normalize(item.value))],
  ])
  expect(cycles(edges)).toEqual(['a.ts -> b.ts -> a.ts'])
})

test('moving a file changes only module specifiers, including type and dynamic imports', () => {
  const moves = new Map([['a/item.ts', 'b/item.ts']])
  const source =
    "export * from './a/item.ts'\nconst text='./a/item.ts'\ntype Item=import('./a/item.ts').Item\nconst load=()=>import('./a/item.ts')"
  expect(rewrite('main.ts', source, moves)).toBe(source.replaceAll('./a/', './b/').replace("text='./b/", "text='./a/"))
})

test('folding a package keeps its public entry and resolves self imports without a previous build', () => {
  const entry = 'packages/lighting/src/index.ts'
  const file = 'packages/lighting/src/features/sun/light.ts'
  const plan = { 'lighting:3d/day': { sky: ['sun'] } }
  const moves = destinations(plan, [entry, file])
  expect(moves.get(entry)).toBe('packages/3d/src/day.ts')
  expect(moves.get(file)).toBe('packages/3d/src/day/sky/light.ts')
  expect(rewrite(entry, "export * from './features/sun/light.ts'", moves)).toBe("export * from './day/sky/light.ts'")
  const source = "import type { Light } from '@automataframework/3d/scene'\nconst name = '@automataframework/3d'"
  expect(rewrite(file, source, moves)).toBe(source.replace('@automataframework/3d/scene', '../../scene.ts'))
  expect(() => destinations(plan, [entry, file, 'packages/3d/src/day.ts'])).toThrow('Duplicate move')
})

const shell = 'packages/shell'
const stylesheet = 'src/screens/styles/shell.css'

test('all 39 Tailwind sources are distinct and each matches a file', () => {
  const styles = [...new Bun.Glob('src/**/shell.css').scanSync(shell)].map((file) => file.replaceAll('\\', '/'))
  expect(styles).toEqual([stylesheet])
  const sources = [...read(shell + '/' + stylesheet).matchAll(/@source\s+['"]([^'"]+)['"]/g)]
  expect(sources).toHaveLength(39)
  expect(new Set(sources.map((match) => match[1])).size).toBe(sources.length)
  for (const [, source] of sources) {
    const pattern = path.join(path.dirname(stylesheet), source!)
    expect([...new Bun.Glob(pattern).scanSync(shell)].length, pattern).toBeGreaterThan(0)
  }
})

test('Tailwind generates the same classes across moves', () => {
  const css = execFileSync(
    'node',
    [
      '--input-type=module',
      '-e',
      `
 import {build} from 'vite'
 import tailwind from '@tailwindcss/vite'
 const {output}=await build({configFile:false,logLevel:'silent',plugins:[tailwind()],build:{write:false,cssMinify:false,rolldownOptions:{input:process.argv[1]}}})
 process.stdout.write(output.find(item=>item.fileName.endsWith('.css')).source)
 `,
      stylesheet,
    ],
    { cwd: shell, encoding: 'utf8' },
  )
  const names = [...new Set([...css.matchAll(/\.((?:[\w-]|\\.)+)/g)].map((match) => match[1]))].toSorted()
  expect(names.length).toBeGreaterThan(20)
  expect(createHash('sha256').update(names.join('\n')).digest('hex')).toBe(
    '59646d8c355b9093a44b4de820e9c76c5b77a3b2b210d3760022a8fb61ffa8ea',
  )
}, 30000)

test('source globs follow their files when the stylesheet moves', () => {
  const moves = new Map([
    ['features/page/style.css', 'theme/style.css'],
    ['features/panel/View.svelte', 'menu/View.svelte'],
  ])
  expect(rewrite('features/page/style.css', "@source '../panel/*.svelte';", moves)).toBe("@source '../menu/*.svelte';")
})

test('A-29 only the renderer mesh adapter builds indirect trees, outside simulation and bakes', () => {
  const adapter = 'packages/3d/src/picking/tree.ts'
  const sources = new Bun.Glob('packages/*/src/**/*.{ts,js,svelte}').scanSync('.')
  const users: string[] = []
  for (const sourcePath of sources) {
    const file = sourcePath.replaceAll('\\', '/')
    const source = read(file)
    if (/three-mesh-bvh|\bMeshBVH\b/.test(source)) users.push(file)
    if (
      !file.startsWith('packages/3d/src/picking/') &&
      (/\bonTick\b/.test(source) || !file.startsWith('packages/3d/src/'))
    )
      expect(source, file).not.toMatch(/\b(?:meshHit|editorRay|meshRays)\b|picking\/tree/)
  }
  expect(users).toEqual([adapter])
  expect(read(adapter).match(/new MeshBVH\(/g)).toHaveLength(1)
  expect(read(adapter)).toMatch(/new MeshBVH\(geometry, \{ indirect: true \}\)/)
})
