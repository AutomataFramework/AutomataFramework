import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { beginnerExports } from '../scripts/beginner-exports.ts'

test('the beginner surface includes named types, aliased imports and package subpaths', () => {
  const names = beginnerExports()
  expect(names).toContain('@automataframework/core SimulationView')
  expect(names).toContain('@automataframework/core sharedDeepMap')
  expect(names).toContain('@automataframework/3d camera')
  expect(names).toContain('@automataframework/3d/scene createShoulderCamera')
  expect(names).toContain('@automataframework/physics/2d worldQuery2D')
  expect(names).not.toContain('@automataframework/3d drawCamera')
  expect(names).not.toContain('@automataframework/3d/scene scene3D')
})

test('every public export documents its purpose and parameters and beginner calls have examples', () => {
  const run = spawnSync('node', ['scripts/audit-tsdoc.ts'], { encoding: 'utf8' })
  expect(run.status, run.stderr + run.stdout).toBe(0)
  expect(run.stdout.trim().split('\n').at(-1)).toMatch(
    /^[1-9]\d* first-party export entries checked, 0 with documentation gaps/,
  )
}, 30000)

test('the audit rejects undocumented exports and missing parameter descriptions outside the starters', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'audit-'))
  try {
    const write = (path: string, text: string) => {
      mkdirSync(join(cwd, path, '..'), { recursive: true })
      writeFileSync(join(cwd, path), text)
    }
    for (const page of ['README.md', 'docs/cheatsheet.md'])
      write(page, "```ts\nimport { start } from '@automataframework/fixture'\n```")
    for (const template of ['template', 'template-3d'])
      write('packages/create-automata/' + template + '/src/game.ts', '')
    write('tsconfig.json', '{}')
    write(
      'packages/create-automata/package.json',
      '{"name":"@automataframework/fixture","exports":{".":{"types":"./dist/index.d.ts"}}}',
    )
    write(
      'packages/create-automata/src/index.ts',
      [
        'export const score = 0',
        '/** Adds points. */',
        'export function add(points: number) {}',
        '/** Starts the game. */',
        'export function start() {}',
        '/** Reports gains and losses. */',
        'export const { gain, lose } = { gain: 1, lose: -1 }',
      ].join('\n'),
    )
    const run = spawnSync('node', [resolve('scripts/audit-tsdoc.ts')], { cwd, encoding: 'utf8' })
    expect(run.status, run.stderr).toBe(1)
    expect(run.stdout).toContain('fixture score — summary')
    expect(run.stdout).toContain('fixture add — parameters points')
    expect(run.stdout).toContain('fixture start — beginner example')
    expect(run.stdout).toContain('5 first-party export entries checked, 3 with documentation gaps')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 30000)
