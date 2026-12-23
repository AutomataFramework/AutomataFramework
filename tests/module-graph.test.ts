import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { posix as path } from 'node:path'
import { modules } from '../scripts/check-line-budgets.ts'
import { references, rewrite } from '../scripts/module-paths.ts'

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
  const order = modules('.', name)
  const files = [...new Bun.Glob(root + '**/*.{ts,js,svelte,css}').scanSync('.')].map((file) =>
    file.replaceAll('\\', '/'),
  )
  const owner = (file: string) => file.slice(root.length).split('/')[0]!
  if (
    ['characters-3d', 'physics', 'worlds'].includes(name) &&
    !files.some((file) => file.startsWith(root + 'features/'))
  )
    expect(order, name).toBeDefined()
  if (order)
    expect([...new Set(files.filter((file) => file.slice(root.length).includes('/')).map(owner))].toSorted()).toEqual(
      order.toSorted(),
    )
  for (const file of files) {
    const imports: string[] = []
    edges.set(file, imports)
    for (const { value } of references(file, read(file))) {
      if (value.startsWith('@automataframework/') && !exported(value)) problems.push(file + ' imports ' + value)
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
}

test('source imports follow module order and use exported package entries', () => {
  const problems: string[] = []
  const edges = new Map<string, string[]>()
  for (const name of packages) sourceEdges(name, edges, problems)
  expect(problems).toEqual([])
  // Only the existing back edges survive until each package's cycle-cut commit.
  const legacy = [
    // A-03
    'art/pixels/index -> request -> index',
    ...['parts', 'players', 'systems'].map((file) => 'core/game/game -> ' + file + ' -> game'),
    // A-04
    'build-3d/surfaces/spans -> write -> spans',
    'modern-3d/material-settings/settings -> tiles -> settings',
    // A-05
    'shell/host/host -> extensions -> host',
    'tools/check/bake -> models -> bake',
    ...['bake -> check', 'bake', 'content', 'link', 'play', 'record', 'replay', 'shot', 'smooth', 'mcp'].map(
      (file) => 'tools/commands/registry -> ' + file + ' -> registry',
    ),
  ]
  const actual = cycles(edges).map((cycle) => {
    const [first, ...rest] = cycle.split(' -> ')
    const directory = path.dirname(first!)
    return [
      first!.replace(/^packages\//, '').replace(/\/src\/(?:features\/)?/, '/'),
      ...rest.map((file) => path.relative(directory, file)),
    ]
      .join(' -> ')
      .replaceAll('.ts', '')
  })
  expect([...new Set(actual)].toSorted()).toEqual(legacy.toSorted())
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
test('Tailwind sources resolve and generate the same classes across moves', () => {
  const shell = 'packages/shell'
  const styles = [...new Bun.Glob('src/**/shell.css').scanSync(shell)].map((file) => file.replaceAll('\\', '/'))
  expect(styles).toHaveLength(1)
  const stylesheet = styles[0]!
  const sources = [...read(shell + '/' + stylesheet).matchAll(/@source\s+['"]([^'"]+)['"]/g)]
  expect(sources.length).toBeGreaterThan(0)
  for (const [, source] of sources) {
    const pattern = path.join(path.dirname(stylesheet), source!)
    expect([...new Bun.Glob(pattern).scanSync(shell)].length, pattern).toBeGreaterThan(0)
  }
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
    'fa9bcbaa70bea6447614476a3800fdbf4751339d6935c05c63d1b722b11aa503',
  )
}, 30000)

test('source globs follow their files when the stylesheet moves', () => {
  const moves = new Map([
    ['features/page/style.css', 'theme/style.css'],
    ['features/panel/View.svelte', 'menu/View.svelte'],
  ])
  expect(rewrite('features/page/style.css', "@source '../panel/*.svelte';", moves)).toBe("@source '../menu/*.svelte';")
})
