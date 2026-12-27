import { expect, test } from 'bun:test'
import { globSync } from 'node:fs'
import { typescriptBlocks } from '../scripts/typescript-blocks.ts'
import { compileExamples } from './compile-examples.ts'

test('both TypeScript fence labels include code and skip other languages', () => {
  const page = ['ts', 'js', 'typescript'].map((label) => '```' + label + '\n' + label + '\n```').join('\n')
  expect(typescriptBlocks(page)).toEqual(['ts\n', 'typescript\n'])
})

test('TypeScript examples compile against the public declarations', () => {
  const files = [
    'README.md',
    'CONTRIBUTING.md',
    'docs/cheatsheet.md',
    ...globSync('docs/guides/*.md'),
    ...globSync('packages/*/README.md'),
  ]
  compileExamples(files)
}, 60000)
