// Keep the historical spec intact. Compile its 3D sample through the same migration as a game.
// The 2D starter is outside the repo's own type check, so it compiles here too.
import { migrateLookEntry } from '../scripts/migrate-look-entry.ts'
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')
const spec = 'docs/superpowers/specs/2026-12-22-framework-architectural-refactor-design.md'
const section = readFileSync(join(root, spec), 'utf8').split('**The whole 2D starter.**')[1]!
const samples = [...section.matchAll(/```ts example\r?\n([^]*?)```/g)].slice(0, 2).map((match) => match[1]!)

// Inside the repo, so that the samples find the packages.
let folder: string
beforeAll(() => {
  const cache = join(root, 'node_modules/.cache')
  mkdirSync(cache, { recursive: true })
  folder = mkdtempSync(join(cache, 'spec-samples-'))
  const packages = '../../../packages/'
  const include = ['*.ts', packages + 'create-automata/template/src', packages + 'shell/src/**/*.d.ts']
  const settings = { extends: '../../../tsconfig.json', include, exclude: [] }
  writeFileSync(join(folder, 'tsconfig.json'), JSON.stringify(settings))
})
afterAll(() => rmSync(folder, { recursive: true, force: true }))

function compile(files: Record<string, string>) {
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text)
  const { status, stdout, stderr } = spawnSync(process.execPath, ['check', '-p', folder, '--no-pretty'], {
    cwd: root,
    encoding: 'utf8',
  })
  return { status, said: stdout + stderr }
}

test('the first two samples of the spec are the 2D starter and the same game in 3D', () => {
  for (const sample of samples) {
    expect(sample).toContain("sharedDeepMap('yard'")
    expect(sample).toContain('simulation.shared(yard).get()')
    expect(sample).toContain("store.setKey('player")
  }
  expect(samples[0]).toContain('module2D()')
  expect(samples[1]).toContain('module3D(')
})

test('both samples and the 2D starter compile, and a call that is not there does not', () => {
  const [flat, original] = samples as [string, string]
  const deep = migrateLookEntry('3d.ts', original)
  expect(deep).toContain('createLook(vintage')
  expect(compile({ '2d.ts': flat, '3d.ts': deep })).toMatchObject({ status: 0 })
  const broken = compile({ '3d.ts': deep.replaceAll('placeOf3D', 'placeOf4D') })
  expect(broken.status).not.toBe(0)
  expect(broken.said).toContain('placeOf4D')
}, 60_000)

const functions = (text: string) => [...text.matchAll(/^function (\w+)/gm)].map((match) => match[1]!)
test('both samples share one shape', () => {
  const [flat, deep] = samples.map(functions) as [string[], string[]]
  expect(deep).toEqual(['placeThings', 'placeThingsAgain', 'movePlayer', 'collectCoin'])
  expect(flat).toEqual([...deep, 'drawYard'])
})
