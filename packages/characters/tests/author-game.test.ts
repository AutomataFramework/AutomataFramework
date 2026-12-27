import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { authorGame3D } from '../src/authoring/commands.ts'

const figures = fileURLToPath(new URL('../../examples-3d/figure/public/', import.meta.url))

test('a manifest with a mistake elsewhere is still saved in lines that a person can read', { timeout: 60000 }, () => {
  const cwd = mkdtempSync(join(tmpdir(), 'author-game-'))
  try {
    cpSync(join(figures, 'content'), join(cwd, 'public/content'), { recursive: true })
    const file = join(cwd, 'public/automata.json')
    const { name: _name, ...manifest } = JSON.parse(readFileSync(join(figures, 'automata.json'), 'utf8'))
    const content = manifest.content.filter((row: { id: string }) => row.id === 'keeper')
    writeFileSync(file, JSON.stringify({ ...manifest, content, assets: [] }))
    assert.deepEqual(authorGame3D({ cwd, say() {} }, 'keeper'), { ok: true, value: null })
    const text = readFileSync(file, 'utf8')
    const saved = JSON.parse(text)
    assert.deepEqual(
      saved.content.map((row: { id: string }) => row.id),
      ['keeper', 'keeper-figure'],
    )
    assert.equal(text, JSON.stringify(saved, null, 2) + '\n')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
