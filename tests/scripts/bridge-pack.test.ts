import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bridgePack, checkDeclarations } from '../../scripts/bridge-pack.ts'

test('packed declarations are checked even below an entry and runtime imports are allowed', () => {
  const folder = mkdtempSync(join(tmpdir(), 'archive-'))
  try {
    const nested = join(folder, 'package/dist/nested')
    mkdirSync(nested, { recursive: true })
    const archive = join(folder, 'archive.tgz')
    const pack = () => execFileSync('tar', ['-czf', archive, '-C', folder, 'package'])
    writeFileSync(join(nested, 'draw.js'), "import 'three/webgpu'")
    writeFileSync(join(nested, '../index.d.ts'), 'export {}')
    pack()
    expect(() => checkDeclarations(archive)).not.toThrow()
    writeFileSync(join(nested, 'draw.d.ts'), "import type { Node } from 'three/webgpu'")
    pack()
    expect(() => checkDeclarations(archive)).toThrow('GPU entry')
    expect(() => bridgePack(folder)).toThrow('empty folder')
    expect(() => bridgePack(import.meta.dirname)).toThrow('outside the repository')
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
