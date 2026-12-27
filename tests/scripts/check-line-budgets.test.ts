import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { counts, status } from '../../scripts/check-line-budgets.ts'

test('workspace sources fit their budgets', () => {
  const rows = counts(process.cwd())
  expect(rows.filter((row) => row.status === 'fail')).toEqual([])
  for (const name of [
    'characters',
    'world-builder',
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

test('warn after 500, fail after 700 for every module', () => {
  expect([1, 400, 500, 501, 700, 701].map((lines) => status('worlds/play', lines))).toEqual([
    'ok',
    'ok',
    'ok',
    'warn',
    'warn',
    'fail',
  ])
  expect(status('core/runtime', 840)).toBe('fail')
  expect(status('other/runtime', 701)).toBe('fail')
})

test("a starter's code and its content files each have a budget", () => {
  const root = mkdtempSync(join(tmpdir(), 'modules-'))
  const folder = join(root, 'packages/create-automata/template')
  try {
    for (const [path, lines] of [
      ['src/main.ts', 300],
      ['vite.config.ts', 100],
      ['public/content/yard.json', 701],
    ] as const) {
      mkdirSync(join(folder, path, '..'), { recursive: true })
      writeFileSync(join(folder, path), 'x\n'.repeat(lines))
    }
    expect(counts(root)).toEqual([
      { name: 'create-automata/template', lines: 400, status: 'ok' },
      { name: 'create-automata/template/public', lines: 701, status: 'fail' },
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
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
    writeFileSync(join(folder, '../../modules.json'), '["play","play/nested","play/nested/inputs"]')
    mkdirSync(join(folder, 'nested/inputs'))
    writeFileSync(join(folder, 'nested/inputs/keys.ts'), 'x\n'.repeat(701))
    expect(counts(root)).toContainEqual({ name: 'game/play/nested/inputs', lines: 701, status: 'fail' })
    writeFileSync(join(folder, '../../modules.json'), '["other"]')
    expect(() => counts(root)).toThrow('Unlisted module')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
