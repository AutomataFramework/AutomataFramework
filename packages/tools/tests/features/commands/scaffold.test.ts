import { expect, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, symlinkSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs'
import { create } from '../../../../create-automata/src/index.ts'
import { asWritten, mcp, templateGame } from '../../lib/tools.ts'
import { install3D } from '../../lib/install-3d.ts'

for (const starter of ['template', 'template-3d'])
  test(
    'new: command line wires all three files and compiles ' + starter,
    async () => {
      const root = resolve(import.meta.dirname, '../../../../..')
      const cwd = mkdtempSync(join(tmpdir(), 'scaffold-'))
      try {
        create(cwd, join(root, 'packages/create-automata', starter), '0.0.1')
        const modules = join(cwd, 'node_modules/@automataframework')
        mkdirSync(modules, { recursive: true })
        for (const name of ['core', '2d', 'shell'])
          symlinkSync(join(root, 'packages', name), join(modules, name), 'junction')
        if (starter === 'template-3d') await install3D(cwd)
        for (const kind of ['module', 'system', 'shader']) {
          // oxlint-disable-next-line no-await-in-loop -- each edit reads the previous game
          const added = await asWritten(cwd, ['new', kind, 'glow'])
          expect(added.code, added.said).toBe(0)
          const entry = readFileSync(join(cwd, 'src/game.ts'), 'utf8')
          expect(entry.split(kind + '_glow')).toHaveLength(3)
        }
        const file = join(cwd, 'src/systems/glow.ts')
        const original = readFileSync(file, 'utf8') + '\nexport const keep = 1\n'
        writeFileSync(file, original)
        expect((await asWritten(cwd, ['new', 'system', 'glow'])).code).toBe(1)
        expect(readFileSync(file, 'utf8')).toBe(original)
        execFileSync('node', [join(root, 'node_modules/typescript/bin/tsc'), '-p', cwd], { stdio: 'inherit' })
        execFileSync('node', [join(root, 'packages/tools/dist/bin.js'), 'check'], { cwd, stdio: 'inherit' })
      } finally {
        rmSync(cwd, { recursive: true, force: true })
      }
    },
    120000,
  )

test('new: MCP leaves custom entry code alone and shows both lines', async () => {
  const cwd = templateGame()
  try {
    const main = join(cwd, 'src/main.ts')
    writeFileSync(main, 'startCustomGame()')
    const result = await mcp(cwd, 'scaffold_code', { kind: 'module', name: 'sky' })
    expect(result.error).toBe(false)
    expect(result.said).toContain("import { module_sky } from './modules/sky.ts'\nmodules: [module_sky],")
    expect(readFileSync(main, 'utf8')).toBe('startCustomGame()')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('new: glow-up and glow both join the starter', async () => {
  const cwd = templateGame()
  try {
    expect((await asWritten(cwd, ['new', 'system', 'glow-up'])).code).toBe(0)
    expect((await asWritten(cwd, ['new', 'system', 'glow'])).code).toBe(0)
    const game = readFileSync(join(cwd, 'src/game.ts'), 'utf8')
    expect(game).toContain("import { system_glow } from './systems/glow.ts'")
    expect(game).toContain('onTick: [system_glow, system_glow_up, ')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
