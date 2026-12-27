import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { palette } from '@automataframework/core'
import automata from '@automataframework/core/presets/palettes/automata56.json' with { type: 'json' }
import stock from '@automataframework/core/presets/palettes/resurrect64.json' with { type: 'json' }
import { resurrect64 } from '../../../../art/src/palette/resurrect64.ts'

test('the stock palette files preserve all swatches, order and credit', () => {
  expect(palette.schema.parse(automata).colours).toHaveLength(56)
  expect(palette.schema.parse(stock).colours).toEqual([...resurrect64])
  expect(stock.colours).toHaveLength(64)
  const notice = readFileSync('THIRD_PARTY_NOTICES.md', 'utf8')
  expect(notice).toContain('Kerrie Lake')
  expect(notice).toContain('https://lospec.com/palette-list/resurrect-64')
})

test('rendering code keeps lists of more than eight swatches in palette files', () => {
  for (const folder of ['packages/3d/src', 'packages/core/src/render']) {
    for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: folder, absolute: true })) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/(?:['"]?#[0-9a-f]{6}['"]?[,\s]+){8}['"]?#[0-9a-f]{6}/i)
    }
  }
})

const programs = (name: string) => {
  const lines: string[] = JSON.parse(readFileSync('tests/characterization/shaders-' + name + '.snap', 'utf8'))
  return lines.filter((line) => / \| (grade \||palette snap \| blend)/.test(line))
}

test('grade and exact palette programs retain the original hashes on both backends', () => {
  const original = programs('a-24d')
  expect(original).toHaveLength(10)
  expect(programs('m4a-0')).toEqual(original)
})
