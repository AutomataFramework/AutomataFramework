import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { counts, status } from '../../scripts/check-line-budgets.ts'

test('workspace sources fit their budgets', () => {
  const rows = counts(process.cwd())
  expect(rows.filter((row) => row.status === 'fail')).toEqual([])
  for (const name of [
    'characters-3d',
    'build-3d',
    '3d',
    'examples-3d/seams',
    'create-automata/template',
    'tools',
    'art',
    'shell',
    'worlds',
    'physics',
  ])
    expect(
      rows.some((row) => row.name === name || row.name.startsWith(name + '/')),
      name,
    ).toBe(true)
})

test('warn after 500, fail after 700, except the runtime split in A-05c', () => {
  expect([1, 400, 500, 501, 700, 701].map((lines) => status('worlds/play', lines))).toEqual([
    'ok',
    'ok',
    'ok',
    'warn',
    'warn',
    'fail',
  ])
  expect(status('core/runtime', 840)).toBe('warn')
  expect(status('other/runtime', 701)).toBe('fail')
})

test('count the entire domain, separating styles and generated files', () => {
  const root = mkdtempSync(join(tmpdir(), 'modules-'))
  const folder = join(root, 'packages/game/src/play')
  try {
    mkdirSync(join(folder, 'nested'), { recursive: true })
    writeFileSync(join(folder, '../../modules.json'), '["play"]')
    for (const file of ['style.css', 'words.generated.ts', 'main.ts', 'nested/input.ts'])
      writeFileSync(join(folder, file), 'x\n'.repeat(350) + 'x')
    expect(counts(root)).toEqual(
      [
        { name: 'game/play', lines: 702, status: 'fail' },
        { name: 'game/play (CSS)', lines: 351, status: 'separate' },
        { name: 'game/play (generated)', lines: 351, status: 'separate' },
      ].toSorted((a, b) => a.name.localeCompare(b.name)),
    )
    writeFileSync(join(folder, '../../modules.json'), '["other"]')
    expect(() => counts(root)).toThrow('Unlisted module')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
