import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { tracked } from './lib/tracked-files.ts'
import { surfaceMaterials3D } from '../packages/3d/src/built-scene/material.ts'

const shims = ['Light3D.retro', 'LookSettings3D.hybridScreen', 'Material3D.physical', 'Material3D.retro']
function declarations(text: string) {
  const found: string[] = []
  for (const match of text.matchAll(/@deprecated\b[\s\S]*?\*\/\s*(?:readonly\s+)?(\w+)/g)) {
    const owner = [...text.slice(0, match.index).matchAll(/\b(?:type|interface)\s+(\w+)/g)].at(-1)?.[1]
    found.push((owner === 'Light' ? 'Light3D' : owner) + '.' + match[1])
  }
  return found
}
function guard(names: string[]) {
  if (JSON.stringify(names.toSorted()) !== JSON.stringify(shims)) throw Error('Unexpected shims ' + names.join(', '))
}
test('only four approved picture shims exist and a fifth fails the gate', () => {
  const files = new Bun.Glob('packages/*/src/**/*.ts').scanSync('.')
  const actual = [...files].flatMap((file) => declarations(readFileSync(file, 'utf8')))
  guard(actual)
  const fifth = declarations('type Light3D = { /** @deprecated */ fifth?: {gain:number} }')
  expect(() => guard([...actual, ...fifth])).toThrow('fifth')
})

const allowed = new Set([
  ...Object.keys(surfaceMaterials3D).map((name) => 'packages/3d/presets/materials/' + name + '.json'),
  ...['glow', 'stone', 'wood', 'slate'].map(
    (name) => 'packages/examples-3d/modern/presets/materials/' + name + '.json',
  ),
])
function usesShim(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  return Object.entries(value).some(
    ([name, child]) =>
      name === 'hybridScreen' ||
      ((name === 'retro' || name === 'physical') && typeof child === 'object' && child !== null) ||
      usesShim(child),
  )
}
test('content outside the A-01 presets cannot use a shim', () => {
  expect(usesShim({ objects: [{ components: { light3D: { retro: { strength: 1 } } } }] })).toBe(true)
  expect(usesShim({ look: { hybridScreen: true } })).toBe(true)
  expect(usesShim(JSON.parse(readFileSync('packages/3d/src/stage/pipelines/looks.json', 'utf8')))).toBe(false)
  expect(usesShim({ physical: { tile: 'stone' } })).toBe(true)
  const problems = tracked.filter((file) => !allowed.has(file) && usesShim(JSON.parse(readFileSync(file, 'utf8'))))
  expect(problems).toEqual([])
})
