import { coarseBakeProfile } from '../src/environment/build.ts'
import { expect, test } from 'bun:test'
import {
  readFileSync,
  readdirSync,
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
import { readRgba } from '@automataframework/3d/bake'
import { buildEnvironment, checkBuiltEnvironment } from '../src/index.ts'

test('sector plans reject dot segments and never read through a linked public folder', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'sector-source-'))
  const root = join(cwd, 'public')
  const entry = { id: 'yard', kind: 'sectors3D', path: 'content/yard.json' }
  try {
    mkdirSync(join(root, 'content'), { recursive: true })
    copyFileSync(join(import.meta.dirname, '../../../docs/examples/sectors3D.json'), join(root, entry.path))
    const content = [{ ...entry, path: 'content/./yard.json' }]
    writeFileSync(join(root, 'automata.json'), JSON.stringify({ content }))
    expect(buildEnvironment(cwd).ok).toBe(false)
    expect(existsSync(join(root, 'built'))).toBe(false)
    const external = join(cwd, 'external')
    renameSync(root, external)
    symlinkSync(external, root, 'junction')
    expect(checkBuiltEnvironment(cwd, [entry]).map((problem) => problem.file)).toEqual([entry.path])
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('RF-8 environment build tracks palette changes, writes used materials once and retires old copies', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'paint-'))
  const root = join(cwd, 'public')
  try {
    mkdirSync(root)
    const plan = JSON.parse(
      readFileSync(join(import.meta.dirname, '../../examples-3d/looks/public/content/courtyard.json'), 'utf8'),
    )
    const content = [{ path: 'plan.json', kind: 'sectors3D', id: plan.id }]
    writeFileSync(join(root, 'automata.json'), JSON.stringify({ content }))
    plan.palette = 'ink.json'
    const build = () => buildEnvironment(cwd, plan.id, coarseBakeProfile)
    const write = () => writeFileSync(join(root, 'plan.json'), JSON.stringify(plan))
    write()
    const copies = join(root, 'built', plan.id, 'materials')
    function paint(hex: string) {
      writeFileSync(join(root, plan.palette), JSON.stringify([hex]))
      expect(build()).toEqual({ ok: true, value: [plan.id] })
      expect(build()).toEqual({ ok: true, value: [] })
      const names = readdirSync(copies).toSorted()
      expect(names).toEqual(
        ['brick', 'cobble', 'glow', 'iron', 'plaster', 'stone', 'wood'].map((name) => name + '.palette.png'),
      )
      for (const name of names) {
        const { pixels } = readRgba(readFileSync(join(copies, name)))
        const colour = Buffer.from(hex.slice(1) + 'ff', 'hex')
        expect(pixels.every((byte, i) => byte === colour[i % 4])).toBe(true)
      }
    }
    paint('#123456')
    paint('#fe0123')
    delete plan.palette
    write()
    expect(build()).toEqual({ ok: true, value: [plan.id] })
    expect(readdirSync(copies)).toEqual([])
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
