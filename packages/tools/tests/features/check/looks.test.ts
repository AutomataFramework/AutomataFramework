import { expect, test } from 'bun:test'
import { mkdirSync, symlinkSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
test('automata check accepts all built-in looks with 3D and requires custom look packages', async () => {
  const root = templateGame()
  try {
    const file = join(root, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    const path = join(root, 'package.json')
    const game = JSON.parse(readFileSync(path, 'utf8'))
    async function check(look3D: string | { preset: string; mood: string }) {
      writeFileSync(file, JSON.stringify({ ...manifest, look3D }))
      writeFileSync(path, JSON.stringify(game))
      return cli(root, ['check'])
    }
    expect((await check('plain')).said).toContain('needs @automataframework/3d')
    game.dependencies['@automataframework/3d'] = '*'
    expect((await check('plain')).code).toBe(0)
    expect((await check('automata')).code).toBe(0)
    expect((await check('vintage')).code).toBe(0)
    expect((await check('modern')).code).toBe(0)
    expect((await check({ preset: 'modern', mood: 'night' })).code).toBe(0)
    expect((await check('test-look')).said).toContain('needs test-look')
    game.dependencies['test-look'] = '*'
    expect((await check('test-look')).code).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('automata check explains only authored 3D cells without failing the game', async () => {
  const root = templateGame()
  try {
    const file = join(root, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    const path = join(root, 'package.json')
    const game = JSON.parse(readFileSync(path, 'utf8'))
    game.dependencies['@automataframework/3d'] = '*'
    writeFileSync(path, JSON.stringify(game))
    const modules = join(root, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(resolve('packages/3d'), join(modules, '3d'), 'junction')
    const preset = JSON.parse(readFileSync('packages/3d/src/look-presets/vintage.json', 'utf8'))
    manifest.content.push({ id: preset.id, kind: preset.kind, path: 'vintage.json' })
    writeFileSync(file, JSON.stringify(manifest))
    const look = join(root, 'public/vintage.json')
    writeFileSync(look, JSON.stringify(preset, null, 2) + '\n')
    const stock = await cli(root, ['check'])
    expect(stock.said).not.toContain('is unread')
    expect(stock.code, stock.said).toBe(0)
    preset.passes.low.ambientOcclusion = 'half'
    writeFileSync(look, JSON.stringify(preset, null, 2) + '\n')
    const changed = await cli(root, ['check'])
    expect(changed.said).toContain('passes.low.ambientOcclusion is unread')
    expect(changed.said).toContain('missing input "normal"')
    expect(changed.said).not.toContain('passes.high')
    expect(changed.code, changed.said).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
