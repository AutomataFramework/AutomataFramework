import { test } from 'bun:test'
import { globSync } from 'node:fs'
import { compileExamples } from './compile-examples.ts'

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
