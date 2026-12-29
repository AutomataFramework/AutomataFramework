import { expect, test } from 'bun:test'
import { hash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { create } from '../src/index.ts'

for (const template of ['template', 'template-3d']) {
  test(template + ' generates the same paths and file bytes', () => {
    const root = mkdtempSync(join(tmpdir(), 'starter-tree-'))
    const game = join(root, 'my-game')
    try {
      create(game, join(import.meta.dir, '..', template), '1.0.0')
      const files = readdirSync(game, { recursive: true, encoding: 'utf8' })
        .filter((file) => statSync(join(game, file)).isFile())
        .map((file) => file.split(sep).join('/'))
        .toSorted()
      const tree = Object.fromEntries(files.map((file) => [file, hash('sha256', readFileSync(join(game, file)))]))
      expect(tree).toMatchSnapshot()
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}
