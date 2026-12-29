import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { counts, sourceLines, status } from '../../scripts/check-line-budgets.ts'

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

test('warn after 500, fail after 700 by default', () => {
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

test('only lines wholly inside TSDoc escape the budget', () => {
  const examples: [string, number][] = [
    ['  /** A summary. */ /** Another. */  ', 0],
    ['/**\n\n */', 0],
    ['/**\r\n * Details.\r\n\r\n */\r\n', 0],
    ['// /** Still a line comment. */', 1],
    ['/*\n * Still a block comment.\n */', 3],
    ['/**/\nconst x = 1', 2],
    ['const s = "/**\\n...\\n*/"', 1],
    ['const s = `start\n/**\n...\n*/\n${`/** nested */`}`', 5],
    ['const pattern = /[/** ... */]/', 1],
    ['const x = 1 /** trailing */', 1],
    ['/** leading */ const x = 1', 1],
    ['/** one */ /* ordinary */ /** two */', 1],
    ['const x = 1 /** start\n * middle\n */', 1],
    ['const s = "🎲"\n/** Unicode prefix. */', 1],
    ['const x = 1 /** trailing\n * details\n */ + 2', 2],
    ['\n/** docs */\n\n// keep', 3],
  ]
  for (const [source, expected] of examples) {
    for (const file of ['a.ts', 'a.js']) expect(sourceLines(file, source), source).toBe(expected)
    expect(
      sourceLines('a.svelte', '<script>\n' + source + (source.endsWith('\n') ? '' : '\n') + '</script>'),
      source,
    ).toBe(expected + 2)
  }
  const component =
    '<script module>\n/** module */\n</script>\n<script lang="ts">\n/** local */\nlet x: number\n</script>'
  expect(sourceLines('a.svelte', component)).toBe(5)
  expect(sourceLines('a.css', '/** style */')).toBe(1)
  expect(sourceLines('a.svelte', '<p>\n/** text */\n</p>')).toBe(3)
})

test('cloth warns above 350 and fails above 400', () => {
  expect([350, 351, 400, 401].map((lines) => status('cloth/sheet', lines))).toEqual(['ok', 'warn', 'warn', 'fail'])
})

test('vendor libraries have separate totals even when a local module shares the name', () => {
  const root = mkdtempSync(join(tmpdir(), 'modules-'))
  const folder = join(root, 'packages/game/src')
  try {
    for (const file of [
      'weave/main.ts',
      'vendor/weave/code.js',
      'vendor/weave/lib/more.js',
      'vendor/thread/index.js',
    ]) {
      mkdirSync(join(folder, file, '..'), { recursive: true })
      writeFileSync(join(folder, file), 'x\n'.repeat(701))
    }
    expect(counts(root)).toEqual([
      { name: 'game/thread (vendor)', lines: 701, status: 'separate' },
      { name: 'game/weave', lines: 701, status: 'fail' },
      { name: 'game/weave (vendor)', lines: 1402, status: 'separate' },
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
