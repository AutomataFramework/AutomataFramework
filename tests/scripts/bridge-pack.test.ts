import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bridgePack, checkDeclarations, declarationPaths } from '../../scripts/bridge-pack.ts'

test('declaration paths include nested declarations in both LF and CRLF listings', () => {
  const listing = 'package/dist/index.d.ts\npackage/dist/index.js\npackage/dist/nested/draw.d.ts\n'
  const expected = ['package/dist/index.d.ts', 'package/dist/nested/draw.d.ts']
  expect(declarationPaths(listing)).toEqual(expected)
  expect(declarationPaths(listing.replaceAll('\n', '\r\n'))).toEqual(expected)
})

test('rejecting an output inside the repository leaves missing folders untouched', () => {
  const folder = mkdtempSync(join(import.meta.dirname, 'bridge-'))
  const outside = mkdtempSync(join(tmpdir(), 'bridge-'))
  try {
    const link = join(outside, 'link')
    symlinkSync(folder, link, 'junction')
    for (const parent of [folder, link]) {
      expect(() => bridgePack(join(parent, 'missing', 'output'))).toThrow('outside the repository')
      expect(existsSync(join(folder, 'missing'))).toBe(false)
    }
  } finally {
    rmSync(outside, { recursive: true, force: true })
    rmSync(folder, { recursive: true, force: true })
  }
})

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
