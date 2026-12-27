import { typescriptBlocks } from '../scripts/typescript-blocks.ts'
import { expect, test } from 'bun:test'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

test('A-29 every example on the cheatsheet compiles against the public entries', () => {
  const page = readFileSync('docs/cheatsheet.md', 'utf8')
  expect(page.trim().split('\n').length).toBeLessThanOrEqual(120)
  const examples = typescriptBlocks(page)
  expect(examples.length).toBeGreaterThan(0)
  const folder = mkdtempSync('node_modules/cheatsheet-')
  try {
    writeFileSync(join(folder, 'examples.mts'), examples.join('\n'))
    writeFileSync(
      join(folder, 'tsconfig.json'),
      JSON.stringify({
        extends: resolve('tsconfig.json'),
        files: [
          'examples.mts',
          resolve('packages/shell/src/lib/css.d.ts'),
          resolve('packages/shell/src/words/shipped.d.ts'),
        ],
        include: [],
        exclude: [],
      }),
    )
    execFileSync('node', ['node_modules/typescript/bin/tsc', '-p', folder], { stdio: 'inherit' })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}, 30000)
