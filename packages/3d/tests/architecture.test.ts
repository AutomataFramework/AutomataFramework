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
  expect(parted['3d']).toHaveLength(27)
  expect(layers[layers.indexOf('stage') - 1]).toBe('frame-hooks')
  expect(layerProblems(source, layers)).toEqual([])
})
test('3D-4 no dependency on the 2D renderer', () => {
  expect(Object.keys(JSON.parse(read(join(root, 'package.json'))).dependencies).toSorted()).toEqual([
    '@automataframework/core',
    'zod',
  ])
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

test('3D-6 the scene entry and every pure feature stay within the pure layers through grid', () => {
  const pure = layers.slice(0, 10)
  expect(pure.at(-1)).toBe('grid')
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
