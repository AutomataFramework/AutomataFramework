import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { main } from '../../../../tools/src/features/commands/registry.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { glb } from '../../lib/glb.ts'

const asset = { id: 'crate', kind: 'model3D', path: 'crate.glb' }
const success = ['All good. The game is ready to play.']
for (const scenario of ['missing', 'broken', 'valid', '2D', '2D with reader']) {
  const flat = scenario.startsWith('2D')
  test((flat ? '3D-19' : '3D-18') + ' automata check, ' + scenario, { timeout: 15000 }, async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'models-'))
    try {
      const folder = join(cwd, 'public')
      mkdirSync(folder)
      const text = JSON.stringify({ ...manifest, assets: flat ? [] : [asset] }, null, 2)
      writeFileSync(join(folder, 'automata.json'), text)
      if (scenario !== '2D' && scenario !== 'missing') {
        const modules = join(cwd, 'node_modules/@automataframework')
        mkdirSync(modules, { recursive: true })
        symlinkSync(resolve(import.meta.dirname, '../../..'), join(modules, '3d'), 'junction')
      }
      if (scenario === 'broken' || scenario === 'valid') {
        const bytes = glb()
        writeFileSync(join(folder, asset.path), scenario === 'broken' ? bytes.subarray(0, 20) : bytes)
      }
      const lines: string[] = []
      const status = await main(['check'], { cwd, env: {}, say: (line) => lines.push(line) })
      if (flat || scenario === 'valid') {
        expect(status).toBe(0)
        expect(lines).toEqual(success)
      } else {
        const pathLine = text.split('\n').findIndex((line) => line.includes(asset.path)) + 1
        const reason = scenario === 'missing' ? 'is missing' : 'has the wrong file length'
        expect(status).toBe(1)
        expect(lines).toHaveLength(1)
        expect(lines[0]).toStartWith('public/automata.json, line ' + pathLine + ': crate.glb ' + reason)
      }
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })
}
