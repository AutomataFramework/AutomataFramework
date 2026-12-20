import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import { parted } from '../../../scripts/check-line-budgets.ts'

const root = resolve(import.meta.dirname, '..')
const source = join(root, 'src')
const layers = parted['3d']!.flatMap((part) => part.features)
const read = (path: string) => readFileSync(path, 'utf8')
function files(directory: string) {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.(ts|svelte|js)$/.test(path))
    .map((path) => join(directory, path))
}
function imports(path: string) {
  return [...read(path).matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/g)].map(
    (match) => match[1]!,
  )
}
test('3D-1 and 3D-2 each part uses only earlier features', () => {
  expect(parted['3d']).toHaveLength(37)
  expect(layerProblems(source, layers)).toEqual([])
})
test('3D-4 no dependency on the 2D renderer', () => {
  const manifest = JSON.parse(read(join(root, 'package.json')))
  expect(manifest.devDependencies ?? {}).toEqual({})
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual(['@automataframework/core', 'zod'])
  for (const file of [...files(source), ...files(import.meta.dirname)]) {
    expect(
      imports(file).filter(
        (name) => /^(?:@automataframework\/2d|pixi\.js)(?:\/|$)/.test(name) || name.includes('/2d/src/'),
      ),
    ).toEqual([])
  }
})
test('3D-5 no cost to games using other packages', () => {
  for (const folder of ['core', '2d', 'shell', 'extensions', 'rooms', 'art']) {
    for (const file of files(join(root, '..', folder, 'src'))) {
      expect(
        imports(file).filter((name) => name.startsWith('@automataframework/3d') || name.includes('/3d/src/')),
      ).toEqual([])
    }
  }
})
const feature = (file: string) => relative(source, file).split(sep)[1] ?? ''

test('3D-6 the scene entry and every pure feature stay within the pure layers through light-areas', () => {
  const pure = layers.slice(0, 21)
  expect(pure.slice(-8)).toEqual([
    'look-input',
    'camera-collision',
    'spring-arm',
    'effect-schema',
    'effect-settings',
    'effect-scene',
    'effect-check',
    'light-areas',
  ])
  for (const file of files(source)) {
    if (file !== join(source, 'scene.ts') && !pure.includes(feature(file))) continue
    expect(read(file)).not.toMatch(/\b(?:document|window|navigator)\b|GPU|WebGL/)
    for (const name of imports(file)) {
      if (name.startsWith('.')) expect(pure).toContain(feature(resolve(dirname(file), name)))
      else expect(['@automataframework/core', 'zod']).toContain(name)
    }
  }
})

test('PHY-28 and PHY-83 two-bone uses only core and maths and avoids native transcendental functions', () => {
  expect(layers.slice(0, 2)).toEqual(['maths', 'two-bone'])
  for (const file of files(join(source, 'features', 'two-bone'))) {
    for (const name of imports(file)) {
      if (name.startsWith('.')) expect(['maths', 'two-bone']).toContain(feature(resolve(dirname(file), name)))
      else expect(name).toBe('@automataframework/core')
    }
    read(file)
      .split('\n')
      .forEach((line, index) => {
        expect(line, `${relative(source, file)}:${index + 1}`).not.toMatch(/\bMath\.(sin|cos|tan|atan2|acos|exp|pow)\b/)
      })
  }
})

test('CAM-2 no workspace package depends on klipp', () => {
  for (const path of new Bun.Glob('**/package.json').scanSync({ cwd: resolve(root, '../..'), onlyFiles: true })) {
    if (path.split('/').some((folder) => ['node_modules', 'dist', '.git'].includes(folder))) continue
    expect(read(resolve(root, '../..', path))).not.toContain('@pmndrs/klipp')
  }
})
const cameraParts = new Set([
  'camera-settings',
  'controls',
  'camera-angles',
  'look-input',
  'camera-collision',
  'spring-arm',
  'aim-help',
  'camera-feel',
  'shoulder-camera',
  'wall-fade',
  'orbit-camera',
  'rail',
  'rail-camera',
  'camera-blend',
  'camera-scene',
  'camera-director',
  'photo-filters',
  'photo-camera',
])
test('CAM-3 and BFY-16 light areas and camera calculations have no platform trig or shared mutable state', () => {
  const problems: string[] = []
  for (const file of files(source).filter(
    (path) => cameraParts.has(feature(path)) || feature(path) === 'light-areas',
  )) {
    const code = read(file)
    if (feature(file) !== 'camera-angles')
      expect(
        imports(file).includes('@automataframework/core') && /\b(?:sine|cosine|angleOf|arcCosine)\b/.test(code),
      ).toBe(false)
    const collections = Array.from(
      code.matchAll(/^(?:export )?const (\w+)[^=\n]*= (?:new (?:Map|Set|Array)\b|\[|\{)/gm),
      (match) => match[1]!,
    )
    for (const [index, line] of code.split('\n').entries()) {
      const writes = collections.some((name) =>
        new RegExp(
          `\\b${name}(?:\\.(?:set|add|delete|clear|push|pop|shift|unshift|splice|sort|reverse|fill)\\(|(?:\\[.+?\\]|\\.\\w+)\\s*=(?!=))`,
        ).test(line),
      )
      if (
        writes ||
        (feature(file) === 'light-areas' && /\b(?:Date|performance|Math\.random)\b/.test(line)) ||
        /^(?:export )?(?:let|var)\b|\bMath\.(?:sin|cos|tan|atan2|acos|asin|exp|pow|hypot)\s*\(/.test(line)
      )
        problems.push(`${relative(source, file)}:${index + 1} ${line}`)
    }
  }
  expect(problems).toEqual([])
})
