import { expect, test } from 'bun:test'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildEnvironment3D, checkBuiltEnvironment3D } from '../src/index.ts'

test('sector plans reject dot segments and never read through a linked public folder', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'sector-source-'))
  const root = join(cwd, 'public')
  const entry = { id: 'yard', kind: 'sectors3D', path: 'content/yard.json' }
  try {
    mkdirSync(join(root, 'content'), { recursive: true })
    copyFileSync(join(import.meta.dirname, '../../../docs/examples/sectors3D.json'), join(root, entry.path))
    const content = [{ ...entry, path: 'content/./yard.json' }]
    writeFileSync(join(root, 'automata.json'), JSON.stringify({ content }))
    expect(buildEnvironment3D(cwd).ok).toBe(false)
    expect(existsSync(join(root, 'built'))).toBe(false)
    const external = join(cwd, 'external')
    renameSync(root, external)
    symlinkSync(external, root)
    expect(checkBuiltEnvironment3D(cwd, [entry]).map((problem) => problem.file)).toEqual([entry.path])
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
