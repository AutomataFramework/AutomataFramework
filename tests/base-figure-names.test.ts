import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { automataBase } from '../packages/base-figures/src/index.ts'

test('only base-figures, content and fixtures name a supplied base figure', () => {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter((path) => /\.(?:[cm]?[jt]sx?|svelte|html|css|ps1|sh|ya?ml)$|(?:^|\/)\.?gitignore$/.test(path))
    .filter((path) => !path.startsWith('packages/base-figures/') && !path.includes('/fixtures/'))
  for (const name of ['figure.js', 'gitignore']) expect(files).toContain('packages/create-automata/template-3d/' + name)
  expect(
    files.filter((path) => {
      const text = readFileSync(path, 'utf8')
      return automataBase.some(({ id }) => text.includes(id))
    }),
  ).toEqual([])
})
